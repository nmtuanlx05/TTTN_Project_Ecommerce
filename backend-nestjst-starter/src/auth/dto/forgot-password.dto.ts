import { IsEmail } from 'class-validator';
import { NormalizeEmail } from '../../common/transforms/normalize-email';

export class ForgotPasswordDto {
  @NormalizeEmail()
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  email: string;
}
