import Redis from 'ioredis';
import { ResilientThrottlerStorage } from './resilient-throttler.storage';

// Thư viện chỉ nhận đúng instance của Redis; object thường sẽ bị coi là TÙY CHỌN KẾT NỐI và mở kết nối thật
// tới localhost:6379. Bản giả phải kế thừa prototype của Redis.
const brokenRedis = () =>
  Object.assign(Object.create(Redis.prototype) as Redis, {
    call: jest.fn().mockRejectedValue(new Error('down')),
  });

const hit = (storage: ResilientThrottlerStorage) =>
  storage.increment('key', 60_000, 2, 60_000, 'default');

describe('ResilientThrottlerStorage', () => {
  it.each([
    ['không có Redis', null],
    ['Redis lỗi', brokenRedis()],
  ])('%s → đếm trong bộ nhớ và vẫn chặn khi quá mức', async (_label, redis) => {
    const storage = new ResilientThrottlerStorage(redis);
    expect((await hit(storage)).isBlocked).toBe(false);
    expect((await hit(storage)).isBlocked).toBe(false);
    expect((await hit(storage)).isBlocked).toBe(true);
    if (redis) expect(redis.call).toHaveBeenCalled();
    storage.onApplicationShutdown();
  });
});
