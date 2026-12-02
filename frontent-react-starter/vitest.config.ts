import path from "node:path"
import { defineConfig } from "vitest/config"

// Chạy bằng Node (không DOM). Tách khỏi vite.config.ts để khỏi nạp plugin React/Tailwind.
// - `*.test.ts`: logic thuần.
// - `*.test.tsx`: test hiển thị bằng `renderToStaticMarkup` (react-dom/server) rồi kiểm chuỗi HTML. Không chạy effect, không bấm,
//   không đo kích thước: chỉ dùng cho thành phần không gọi API (bọc `MemoryRouter` khi có liên kết).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    // `lib/utils.ts` đọc `global.css?raw` để lấy cỡ chữ cho `cn()`; mặc định vitest trả CSS rỗng nên phải cho file này qua.
    css: { include: [/global\.css/] },
    passWithNoTests: true,
  },
})
