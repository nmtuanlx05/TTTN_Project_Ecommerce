import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString({ message: 'Mã đặt lại phải là chuỗi' })
  @IsNotEmpty({ message: 'Thiếu mã đặt lại mật khẩu' })
  @MaxLength(100, { message: 'Mã đặt lại không hợp lệ' })
  token: string;

  // Cùng quy tắc với đăng ký (RegisterDto)
  @IsString({ message: 'Mật khẩu phải là chuỗi' })
  @MinLength(6, { message: 'Mật khẩu phải có ít nhất 6 ký tự' })
  password: string;
}
