import { createHash } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { tooManyRequests } from '../common/errors/coded-errors';
import { safeErrorCode } from '../queue/safe-error-code';
import { ThrottledErrorLogger } from '../queue/throttled-error-logger';
import { SECURITY_REDIS } from '../rate-limit/security-redis';
import {
  LOGIN_LOCK_MS,
  LOGIN_MAX_FAILURES,
  LOGIN_WINDOW_MS,
  MSG_LOGIN_LOCKED,
} from './auth.constants';

// Đang khóa thì trả số mili giây còn lại. Chưa khóa thì tính LUÔN lần thử này và trả 0; lần chạm mức tối đa đặt khóa
// cho các lần SAU. Chạy nguyên khối trong Redis nên nhiều request đồng thời không lọt quá mức.
const RESERVE_SCRIPT = `
local ttl = redis.call('PTTL', KEYS[2])
if ttl > 0 then return ttl end
local n = redis.call('INCR', KEYS[1])
if n == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
if n >= tonumber(ARGV[2]) then
  redis.call('SET', KEYS[2], '1', 'PX', ARGV[3])
  redis.call('DEL', KEYS[1])
end
return 0
`;

// Trần số mục trong bộ nhớ (chỉ dùng khi Redis lỗi)
const MEMORY_MAX_ENTRIES = 10_000;

interface MemoryEntry {
  count: number;
  windowEndsAt: number;
  lockedUntil: number;
}

// Khóa tạm khi đăng nhập sai nhiều lần, theo cặp email + IP. KHÔNG đụng User.isActive (đó là khóa của admin).
// Đếm cả email không tồn tại để không lộ email nào có thật.
@Injectable()
export class LoginAttemptsService {
  private readonly logger = new Logger(LoginAttemptsService.name);
  private readonly memory = new Map<string, MemoryEntry>();
  private readonly fallbackLog = new ThrottledErrorLogger(
    (code) =>
      this.logger.warn(
        `Không đếm được lần đăng nhập trên Redis (${code}), đang đếm tạm trong bộ nhớ`,
      ),
    30_000,
  );

  constructor(@Inject(SECURITY_REDIS) private readonly redis: Redis | null) {}

  // Gọi TRƯỚC khi kiểm mật khẩu. Đang bị khóa thì ném 429.
  async reserve(email: string, ip: string): Promise<void> {
    const key = this.key(email, ip);
    const waitMs = await this.reserveMs(key);
    if (waitMs > 0) {
      throw tooManyRequests(
        'LOGIN_LOCKED',
        MSG_LOGIN_LOCKED,
        Math.ceil(waitMs / 1000),
      );
    }
  }

  // Đúng mật khẩu: xóa số lần sai và khóa
  async clear(email: string, ip: string): Promise<void> {
    const key = this.key(email, ip);
    this.memory.delete(key);
    if (!this.redis) return;
    try {
      await this.redis.del(`${key}:count`, `${key}:lock`);
    } catch (error) {
      this.fallbackLog.report(new Error(safeErrorCode(error)));
    }
  }

  // Email được băm để Redis không chứa dữ liệu cá nhân. Email đứng trước IP để sau này (quên mật khẩu)
  // quét xóa được mọi khóa của một email.
  private key(email: string, ip: string) {
    const hash = createHash('sha256').update(email).digest('hex');
    return `login:${hash}:${ip}`;
  }

  private async reserveMs(key: string): Promise<number> {
    if (this.redis) {
      try {
        return Number(
          await this.redis.eval(
            RESERVE_SCRIPT,
            2,
            `${key}:count`,
            `${key}:lock`,
            LOGIN_WINDOW_MS,
            LOGIN_MAX_FAILURES,
            LOGIN_LOCK_MS,
          ),
        );
      } catch (error) {
        this.fallbackLog.report(new Error(safeErrorCode(error)));
      }
    }
    return this.reserveInMemory(key);
  }

  private reserveInMemory(key: string): number {
    const now = Date.now();
    let entry = this.memory.get(key);
    if (entry && entry.lockedUntil > now) return entry.lockedUntil - now;
    if (!entry || entry.windowEndsAt <= now) {
      this.prune(now);
      entry = { count: 0, windowEndsAt: now + LOGIN_WINDOW_MS, lockedUntil: 0 };
      this.memory.set(key, entry);
    }
    entry.count += 1;
    if (entry.count >= LOGIN_MAX_FAILURES) {
      entry.lockedUntil = now + LOGIN_LOCK_MS;
      entry.count = 0;
      entry.windowEndsAt = entry.lockedUntil;
    }
    return 0;
  }

  // Dọn mục hết hạn khi đầy; vẫn đầy thì bỏ mục cũ nhất để bộ nhớ không phình mãi
  private prune(now: number) {
    if (this.memory.size < MEMORY_MAX_ENTRIES) return;
    for (const [key, entry] of this.memory) {
      if (entry.windowEndsAt <= now) this.memory.delete(key);
    }
    for (const key of this.memory.keys()) {
      if (this.memory.size < MEMORY_MAX_ENTRIES) break;
      this.memory.delete(key);
    }
  }
}
