// Thêm 8 sản phẩm mẫu vào danh mục Phụ kiện và Quà tặng (hai danh mục phải có sẵn).
// Chạy lại an toàn: slug đã có thì bỏ qua, không cập nhật. KHÔNG chạy ở production. Chạy: npm run db:seed:extra
import { config } from 'dotenv';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma/client';
import { ENV_FILE } from '../src/config/env-file';
import { runSeedExtra } from './extra-products.runner';

config({ path: ENV_FILE, quiet: true });

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Script này chỉ dùng cho môi trường dev');
  }
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(`Thiếu DATABASE_URL trong ${ENV_FILE}`);
  }

  // Cùng cấu hình adapter với seed.ts
  const url = new URL(databaseUrl);
  const port = Number(url.port) || 3306;
  const database = url.pathname.slice(1);
  console.log(`Database đích: ${url.hostname}:${port}/${database}`);
  const prisma = new PrismaClient({
    adapter: new PrismaMariaDb({
      host: url.hostname,
      port,
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database,
      connectionLimit: 2,
      allowPublicKeyRetrieval: true,
    }),
  });

  try {
    const done = await runSeedExtra(prisma, (line) => console.log(line));
    if (!done) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
