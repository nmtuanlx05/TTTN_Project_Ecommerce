import { errorStatuses } from './apply-access-docs';

describe('errorStatuses', () => {
  const access = {
    isPublic: true,
    roles: [],
    successStatus: 200,
    strictRateLimit: false,
  };

  it('chỉ ghi 429 cho đường dẫn có mức rate limit riêng', () => {
    const operation = { responses: {} };
    expect(errorStatuses(operation, access)).toEqual([]);
    expect(
      errorStatuses(operation, { ...access, strictRateLimit: true }),
    ).toEqual([429]);
  });
});
