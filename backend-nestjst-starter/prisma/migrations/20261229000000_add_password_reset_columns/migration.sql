-- Quên mật khẩu: hai cột nullable trên users (chỉ thêm, không đụng dữ liệu cũ)
-- AlterTable
ALTER TABLE `users` ADD COLUMN `passwordResetExpiresAt` DATETIME(3) NULL,
    ADD COLUMN `passwordResetTokenHash` CHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `users_passwordResetTokenHash_key` ON `users`(`passwordResetTokenHash`);

