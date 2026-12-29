import { renderPasswordReset } from './password-reset.template';

const INPUT = {
  name: '<b>Lan</b>',
  email: 'lan@example.com',
  shopUrl: 'http://localhost:5173',
  resetUrl: 'http://localhost:5173/reset-password#token=abc_-123',
  requestedAt: new Date('2026-12-29T03:00:00Z'),
  ttlMinutes: 15,
};

describe('renderPasswordReset', () => {
  it('có link, thời hạn theo giờ VN và escape giá trị chèn vào HTML', () => {
    const mail = renderPasswordReset(INPUT);

    expect(mail.html).toContain(`href="${INPUT.resetUrl}"`);
    expect(mail.text).toContain(INPUT.resetUrl);
    expect(mail.text).toContain('15 phút');
    expect(mail.text).toContain('29/12/2026 10:00');
    expect(mail.html).not.toContain('<b>Lan</b>');
    expect(mail.html).not.toContain('{{');
  });

  it('link không phải http/https thì ném lỗi', () => {
    expect(() =>
      renderPasswordReset({ ...INPUT, resetUrl: 'javascript:alert(1)' }),
    ).toThrow();
  });
});
