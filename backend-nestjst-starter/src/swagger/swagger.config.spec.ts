import {
  assertSwaggerFlag,
  isSwaggerActive,
  isSwaggerEnabled,
} from './swagger.config';

describe('isSwaggerActive (cờ SWAGGER_ENABLED + NODE_ENV)', () => {
  it.each([
    ['development', 'true', true],
    ['development', 'false', false],
    ['development', '', false],
    ['production', 'true', false],
    ['production', 'false', false],
    ['production', '', false],
  ])('NODE_ENV=%s, SWAGGER_ENABLED=%j → %s', (nodeEnv, flag, expected) => {
    expect(isSwaggerActive(flag, nodeEnv)).toBe(expected);
  });

  it('NODE_ENV không đặt hoặc là test (Jest) vẫn bật khi cờ true', () => {
    expect(isSwaggerActive('true', undefined)).toBe(true);
    expect(isSwaggerActive('true', 'test')).toBe(true);
  });

  it('giữ cách kiểm cờ cũ: chỉ "true" đúng chữ thường mới bật', () => {
    for (const flag of [undefined, 'TRUE', '1', 'yes']) {
      expect(isSwaggerActive(flag, 'development')).toBe(false);
    }
    expect(isSwaggerEnabled(' true ')).toBe(true);
  });

  it('giá trị cờ sai kiểu vẫn bị assertSwaggerFlag từ chối', () => {
    expect(() => assertSwaggerFlag('TRUE')).toThrow(/SWAGGER_ENABLED/);
    expect(() => assertSwaggerFlag('true')).not.toThrow();
  });
});
