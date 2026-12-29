import { escapeHtml, toSafeHttpUrl } from '../escape-html';
import { resolveGreetingName } from './greeting-name';
import { formatVnDateTime } from './mail-format';
import type { RenderedMail } from './welcome.template';

// Thư đặt lại mật khẩu: hàm thuần. Bản thiết kế gốc: docs/mail-templates/password-reset.design.html.
// Bỏ so với thiết kế vì hệ thống không có: link "Xem trên trình duyệt" và địa chỉ công ty.
// Thư bảo mật: không quảng cáo, không link hủy nhận. Mọi giá trị chèn vào HTML đều qua escapeHtml.

export const PASSWORD_RESET_SUBJECT = 'Đặt lại mật khẩu MONO STUDIO của bạn';
const PREHEADER = 'Yêu cầu đặt lại mật khẩu cho tài khoản MONO STUDIO của bạn.';
const BRAND = 'MONO STUDIO';
const TAGLINE = 'Thời trang tối giản cho cuộc sống hiện đại.';
const IGNORE_TITLE = 'Không phải bạn yêu cầu?';
const IGNORE_TEXT =
  'Bạn có thể bỏ qua email này, mật khẩu hiện tại sẽ không thay đổi. Vì lý do bảo mật, vui lòng không chuyển tiếp email này cho bất kỳ ai.';
const REASON_TEXT = `Bạn nhận email này vì có yêu cầu đặt lại mật khẩu cho tài khoản tại ${BRAND}.`;

const FONT_BODY =
  "'Be Vietnam Pro','Helvetica Neue',Helvetica,Arial,sans-serif";
const FONT_HEAD = "'Archivo','Helvetica Neue',Helvetica,Arial,sans-serif";
const FONT_SERIF = "'Newsreader',Georgia,'Times New Roman',serif";

export interface PasswordResetInput {
  name: string | null | undefined;
  email: string;
  shopUrl: string;
  resetUrl: string;
  requestedAt: Date;
  ttlMinutes: number;
}

const spacer = (height: number) =>
  `<tr><td height="${height}" style="height:${height}px;font-size:0;line-height:0">&nbsp;</td></tr>`;

export function renderPasswordReset(input: PasswordResetInput): RenderedMail {
  const homeUrl = toSafeHttpUrl(input.shopUrl);
  const resetUrl = toSafeHttpUrl(input.resetUrl);
  if (!homeUrl || !resetUrl) {
    throw new Error(
      'Địa chỉ trang web không hợp lệ để dựng liên kết trong mail.',
    );
  }
  const name = resolveGreetingName(input.name, input.email) ?? 'bạn';
  const validity = `Liên kết có hiệu lực trong ${input.ttlMinutes} phút kể từ lúc yêu cầu (${formatVnDateTime(input.requestedAt)}).`;
  const link = escapeHtml(resetUrl);

  const html = `<!doctype html>
<html lang="vi" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<title>${escapeHtml(PASSWORD_RESET_SUBJECT)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&family=Be+Vietnam+Pro:wght@300;400;500;600&family=Newsreader:ital,wght@1,400&display=swap">
<style>
body { margin: 0; padding: 0; background: #EFEBE3; -webkit-text-size-adjust: 100%; }
table { border-spacing: 0; }
.em-btn:hover { opacity: 0.86; }
@media only screen and (max-width: 620px) {
  .em-wrap { width: 100% !important; }
  .em-px { padding-left: 22px !important; padding-right: 22px !important; }
  .em-h1 { font-size: 28px !important; }
}
</style>
</head>
<body style="margin:0;padding:0;background:#EFEBE3">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#EFEBE3">${escapeHtml(PREHEADER)}${'&zwnj;&nbsp;'.repeat(70)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#EFEBE3" style="background:#EFEBE3"><tr><td align="center" style="padding:24px 12px 44px">
<table role="presentation" class="em-wrap" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF9F5" style="width:600px;max-width:600px;background:#FBF9F5;border-collapse:separate;border-radius:24px;overflow:hidden">
<tr><td align="center" style="padding:40px 40px 34px"><a href="${escapeHtml(homeUrl)}" style="font-family:${FONT_HEAD};font-weight:800;font-size:19px;line-height:1;letter-spacing:0.28em;color:#1A1A1A;text-decoration:none">${BRAND}</a></td></tr>
<tr><td class="em-px" style="padding:6px 40px 0"><p style="margin:0 0 14px;font-family:${FONT_SERIF};font-style:italic;font-size:17px;line-height:1.4;color:#8C6A45">Đặt lại mật khẩu</p><h1 class="em-h1" style="margin:0;font-family:${FONT_HEAD};font-weight:800;font-size:40px;line-height:1.15;letter-spacing:-0.02em;text-transform:uppercase;color:#1A1A1A">Quên mật khẩu?<br>Không sao.</h1></td></tr>
${spacer(22)}
<tr><td class="em-px" style="padding:0 40px"><p style="margin:0;font-family:${FONT_BODY};font-size:15px;line-height:1.75;color:#4A4742">Xin chào ${escapeHtml(name)}, chúng mình nhận được yêu cầu đặt lại mật khẩu cho tài khoản dùng email <strong style="font-weight:600;color:#1A1A1A">${escapeHtml(input.email)}</strong>. Bấm nút bên dưới để tạo mật khẩu mới.</p></td></tr>
${spacer(28)}
<tr><td class="em-px" style="padding:0 40px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate"><tr>
<td align="center" bgcolor="#242120" style="border-radius:999px;border:1.5px solid #242120">
<a class="em-btn" href="${link}" style="display:inline-block;padding:17px 34px;font-family:${FONT_HEAD};font-weight:700;font-size:12.5px;line-height:1;letter-spacing:0.14em;text-transform:uppercase;color:#FBF9F5;text-decoration:none;border-radius:999px">Đặt lại mật khẩu</a>
</td></tr></table></td></tr>
${spacer(18)}
<tr><td class="em-px" style="padding:0 40px"><p style="margin:0;font-family:${FONT_BODY};font-size:13px;line-height:1.7;color:#6B6760">${escapeHtml(validity)}</p></td></tr>
${spacer(36)}
<tr><td class="em-px" style="padding:0 40px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F3EFE8" style="background:#F3EFE8;border-radius:22px;border-collapse:separate"><tr><td style="padding:28px 30px">
<p style="margin:0;font-family:${FONT_HEAD};font-weight:700;font-size:13px;line-height:1.4;letter-spacing:0.04em;text-transform:uppercase;color:#1A1A1A">${IGNORE_TITLE}</p>
<p style="margin:8px 0 0;font-family:${FONT_BODY};font-size:13.5px;line-height:1.7;color:#4A4742">${IGNORE_TEXT}</p>
</td></tr></table></td></tr>
${spacer(28)}
<tr><td class="em-px" style="padding:0 40px"><p style="margin:0 0 6px;font-family:${FONT_BODY};font-size:12px;line-height:1.7;color:#6B6760">Nếu nút không bấm được, hãy sao chép liên kết dưới đây và dán vào trình duyệt:</p><p style="margin:0;font-family:${FONT_BODY};font-size:12px;line-height:1.7;word-break:break-all"><a href="${link}" style="color:#8C6A45;text-decoration:underline">${link}</a></p></td></tr>
${spacer(48)}
<tr><td class="em-px" align="center" bgcolor="#242120" style="padding:44px 40px 36px">
<p style="margin:0;font-family:${FONT_HEAD};font-weight:800;font-size:16px;line-height:1;letter-spacing:0.28em;color:#FBF9F5">${BRAND}</p>
<p style="margin:14px 0 0;font-family:${FONT_SERIF};font-style:italic;font-size:17px;line-height:1.5;color:#C9B79C">${TAGLINE}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:28px"><tr><td height="1" style="height:1px;font-size:0;line-height:0;background:#3A3532">&nbsp;</td></tr></table>
<p style="margin:24px 0 0;font-family:${FONT_BODY};font-size:12px;line-height:1.8;color:#A8A196">${escapeHtml(REASON_TEXT)}</p>
<p style="margin:10px 0 0;font-family:${FONT_BODY};font-size:12px;line-height:1.8;color:#A8A196">Bản quyền &copy; ${BRAND}.</p>
</td></tr>
</table>
</td></tr></table>
</body>
</html>
`;

  const text = [
    `Xin chào ${name},`,
    '',
    `Chúng mình nhận được yêu cầu đặt lại mật khẩu cho tài khoản dùng email ${input.email}.`,
    `Mở liên kết sau để tạo mật khẩu mới: ${resetUrl}`,
    validity,
    '',
    `${IGNORE_TITLE} ${IGNORE_TEXT}`,
    '',
    REASON_TEXT,
    `Bản quyền © ${BRAND}.`,
  ].join('\n');

  return { subject: PASSWORD_RESET_SUBJECT, html, text };
}
