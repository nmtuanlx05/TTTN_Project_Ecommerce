import { HttpException } from '@nestjs/common';
import type Redis from 'ioredis';
import { LoginAttemptsService } from './login-attempts.service';

const EMAIL = 'a@example.com';
const IP = '203.0.113.1';
const MINUTE = 60_000;

const statuses = async (calls: Promise<void>[]) =>
  (await Promise.allSettled(calls)).map((result) =>
    result.status === 'fulfilled'
      ? 200
      : (result.reason as HttpException).getStatus(),
  );

const failTimes = async (service: LoginAttemptsService, times: number) => {
  for (let i = 0; i < times; i++) await service.reserve(EMAIL, IP);
};

describe('LoginAttemptsService (đếm trong bộ nhớ)', () => {
  let service: LoginAttemptsService;

  beforeEach(() => {
    jest.useFakeTimers();
    service = new LoginAttemptsService(null);
  });
  afterEach(() => jest.useRealTimers());

  it('cho 5 lần, lần thứ 6 bị khóa kèm số giây phải chờ', async () => {
    await failTimes(service, 5);
    const error = await service
      .reserve(EMAIL, IP)
      .then(() => null)
      .catch((e: HttpException) => e);
    expect(error?.getStatus()).toBe(429);
    expect(error?.getResponse()).toMatchObject({
      code: 'LOGIN_LOCKED',
      retryAfterSeconds: 900,
    });
  });

  it('khóa theo CẶP email + IP: IP khác hoặc email khác không bị ảnh hưởng', async () => {
    await failTimes(service, 5);
    await expect(
      service.reserve(EMAIL, '203.0.113.2'),
    ).resolves.toBeUndefined();
    await expect(service.reserve('b@example.com', IP)).resolves.toBeUndefined();
  });

  it('hết 15 phút thì mở khóa', async () => {
    await failTimes(service, 5);
    jest.advanceTimersByTime(15 * MINUTE + 1);
    await expect(service.reserve(EMAIL, IP)).resolves.toBeUndefined();
  });

  it('các lần sai cách nhau quá cửa sổ 15 phút không cộng dồn', async () => {
    await failTimes(service, 4);
    jest.advanceTimersByTime(15 * MINUTE + 1);
    await failTimes(service, 4);
    await expect(service.reserve(EMAIL, IP)).resolves.toBeUndefined();
  });

  it('đăng nhập đúng (clear) thì đếm lại từ đầu', async () => {
    await failTimes(service, 4);
    await service.clear(EMAIL, IP);
    await failTimes(service, 5);
  });

  it('50 request đồng thời chỉ lọt đúng 5', async () => {
    const result = await statuses(
      Array.from({ length: 50 }, () => service.reserve(EMAIL, IP)),
    );
    expect(result.filter((status) => status === 200)).toHaveLength(5);
    expect(result.filter((status) => status === 429)).toHaveLength(45);
  });
});

describe('LoginAttemptsService khi Redis lỗi', () => {
  const broken = {
    eval: jest.fn().mockRejectedValue(new Error('down')),
    del: jest.fn().mockRejectedValue(new Error('down')),
  } as unknown as Redis;

  it('vẫn đăng nhập được và vẫn khóa sau 5 lần (đếm trong bộ nhớ)', async () => {
    const service = new LoginAttemptsService(broken);
    await failTimes(service, 5);
    await expect(service.reserve(EMAIL, IP)).rejects.toMatchObject({
      status: 429,
    });
    await expect(service.clear(EMAIL, IP)).resolves.toBeUndefined();
    await expect(service.reserve(EMAIL, IP)).resolves.toBeUndefined();
  });
});
