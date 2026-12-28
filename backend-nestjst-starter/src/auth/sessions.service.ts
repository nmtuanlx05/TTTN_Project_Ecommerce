import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { REVOKED_SESSION_KEEP_MS } from './auth.constants';

export type SessionRevokeReason =
  | 'LOGOUT'
  | 'LOGOUT_ALL'
  | 'TOKEN_REUSE'
  | 'USER_LOCKED'
  | 'REPLACED';

// Chỉ lưu bản băm. SHA-256 là đủ vì token là chuỗi ngẫu nhiên dài (không đoán/dò được như mật khẩu);
// KHÔNG dùng bcrypt: bcrypt chỉ đọc 72 byte đầu, mà phần đầu các JWT giống nhau.
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

// Nơi DUY NHẤT đọc/ghi bảng auth_sessions.
@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: {
    id: string;
    userId: number;
    tokenHash: string;
    userAgent: string | null;
    expiresAt: Date;
  }) {
    return this.prisma.authSession.create({ data, select: { id: true } });
  }

  findById(id: string) {
    return this.prisma.authSession.findUnique({ where: { id } });
  }

  // Phiên còn dùng được: đúng chủ, chưa bị hủy, chưa hết hạn
  async isActive(id: string, userId: number): Promise<boolean> {
    const session = await this.prisma.authSession.findUnique({
      where: { id },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    return (
      session !== null &&
      session.userId === userId &&
      session.revokedAt === null &&
      session.expiresAt > new Date()
    );
  }

  // Thay token CÓ ĐIỀU KIỆN (bản băm vẫn như lúc đọc): nhiều request cùng lúc thì chỉ MỘT request thay được.
  async rotate(
    id: string,
    currentHash: string,
    nextHash: string,
  ): Promise<boolean> {
    const now = new Date();
    const { count } = await this.prisma.authSession.updateMany({
      where: {
        id,
        tokenHash: currentHash,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        tokenHash: nextHash,
        previousTokenHash: currentHash,
        rotatedAt: now,
        lastUsedAt: now,
      },
    });
    return count === 1;
  }

  async revoke(id: string, reason: SessionRevokeReason): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  // Hủy MỌI phiên của một user. Truyền `db` là transaction khi cần cùng thành/bại với thay đổi khác
  // (khóa tài khoản; sau này là đặt lại mật khẩu).
  async revokeAllForUser(
    userId: number,
    reason: SessionRevokeReason,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<void> {
    await db.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  }

  // Xóa phiên đã hết hạn, và phiên đã hủy đủ lâu (giữ một thời gian để tra khi có sự cố)
  async deleteStale(now: Date = new Date()): Promise<number> {
    const { count } = await this.prisma.authSession.deleteMany({
      where: {
        OR: [
          { expiresAt: { lt: now } },
          {
            revokedAt: {
              lt: new Date(now.getTime() - REVOKED_SESSION_KEEP_MS),
            },
          },
        ],
      },
    });
    return count;
  }
}
