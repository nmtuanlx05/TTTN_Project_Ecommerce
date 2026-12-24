import { HttpException, Logger } from '@nestjs/common';
import { safeErrorCode } from '../queue/safe-error-code';
import {
  DB_TIMEOUT_CODE,
  HealthService,
  NOT_READY_CODE,
  NOT_READY_MESSAGE,
  READY_TIMEOUT_MS,
} from './health.service';

// PrismaService thật kéo theo @nestjs/config (chỉ có bản ESM, Jest không nạp được); spec chỉ cần class làm token DI
jest.mock('../prisma/prisma.service', () => ({ PrismaService: class {} }));

function createService(queryRaw: jest.Mock) {
  return new HealthService({ $queryRaw: queryRaw } as never);
}

// Bắt lỗi 503 và kiểm tra body gửi cho client luôn chung chung
async function expectNotReady(promise: Promise<unknown>) {
  const error = (await promise.then(
    () => {
      throw new Error('Lẽ ra phải ném lỗi 503');
    },
    (e: unknown) => e,
  )) as HttpException;
  expect(error).toBeInstanceOf(HttpException);
  expect(error.getStatus()).toBe(503);
  expect(error.getResponse()).toEqual({
    message: NOT_READY_MESSAGE,
    code: NOT_READY_CODE,
  });
}

describe('safeErrorCode với lỗi quá hạn', () => {
  it('in ra đúng mã DB_TIMEOUT', () => {
    expect(
      safeErrorCode(Object.assign(new Error('x'), { code: DB_TIMEOUT_CODE })),
    ).toBe('DB_TIMEOUT');
  });
});

describe('HealthService.assertDatabaseReady', () => {
  let warn: jest.SpyInstance;
  const firstLog = () => String((warn.mock.calls as unknown[][])[0][0]);

  beforeEach(() => {
    // Không giả setImmediate/nextTick để còn chờ các microtask bằng tay
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] });
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('DB trả lời: không ném lỗi và đã dọn timer', async () => {
    const service = createService(jest.fn().mockResolvedValue([{ 1: 1 }]));
    await expect(service.assertDatabaseReady()).resolves.toBeUndefined();
    expect(jest.getTimerCount()).toBe(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it('DB báo lỗi: 503 chung, log chỉ có mã, không có lỗi gốc, đã dọn timer', async () => {
    const raw = Object.assign(new Error('mysql://u:SECRET@db-host/shop'), {
      code: 'ECONNREFUSED',
    });
    const service = createService(jest.fn().mockRejectedValue(raw));
    await expectNotReady(service.assertDatabaseReady());
    expect(jest.getTimerCount()).toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = firstLog();
    expect(logged).toContain('ECONNREFUSED');
    expect(logged).not.toContain('SECRET');
  });

  it('DB không trả lời trong 3 giây: 503 chung, log mã DB_TIMEOUT, đã dọn timer', async () => {
    const service = createService(
      jest.fn().mockReturnValue(new Promise(() => {})),
    );
    const result = service.assertDatabaseReady();
    const assertion = expectNotReady(result);
    await jest.advanceTimersByTimeAsync(READY_TIMEOUT_MS);
    await assertion;
    expect(jest.getTimerCount()).toBe(0);
    expect(firstLog()).toContain('DB_TIMEOUT');
  });

  it('chưa đủ 3 giây thì chưa báo lỗi', async () => {
    const service = createService(
      jest.fn().mockReturnValue(new Promise(() => {})),
    );
    let settled = false;
    void service.assertDatabaseReady().then(
      () => (settled = true),
      () => (settled = true),
    );
    await jest.advanceTimersByTimeAsync(READY_TIMEOUT_MS - 1);
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    expect(settled).toBe(true);
  });

  it('truy vấn báo lỗi SAU khi đã quá hạn: vẫn 503 và không có unhandled rejection', async () => {
    const unhandled: unknown[] = [];
    const listener = (reason: unknown) => unhandled.push(reason);
    process.on('unhandledRejection', listener);

    let rejectLate!: (reason: unknown) => void;
    const late = new Promise((_, reject) => {
      rejectLate = reject;
    });
    // Bằng chứng chắc chắn: Promise.race đã gắn xử lý lỗi vào truy vấn thua cuộc
    const thenSpy = jest.spyOn(late, 'then');
    const service = createService(jest.fn().mockReturnValue(late));

    const assertion = expectNotReady(service.assertDatabaseReady());
    await jest.advanceTimersByTimeAsync(READY_TIMEOUT_MS);
    await assertion;
    expect(thenSpy).toHaveBeenCalled();

    // Lỗi muộn xảy ra sau khi đã trả 503
    rejectLate(new Error('lỗi muộn'));
    await new Promise((resolve) => setImmediate(resolve));
    await new Promise((resolve) => setImmediate(resolve));

    process.off('unhandledRejection', listener);
    expect(unhandled).toEqual([]);
    expect(jest.getTimerCount()).toBe(0);
  });
});
