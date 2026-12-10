# HUST ĐRL Optimizer (Kỳ 2026-1)

**Live Demo:** https://hust-drl-optimizer-2026.netlify.app

Công cụ tối ưu hóa Điểm Rèn Luyện cho sinh viên Đại học Bách khoa Hà Nội (HUST) dựa trên khung tiêu chí kỳ **2026-1** (5 nhóm · 13 mục con · 58 tiêu chí · thang 100 điểm) từ `ctsv.hust.edu.vn`.

## Tính năng chính

- **Tối ưu từ Sự kiện đã tham gia (Branch-and-Bound):** Chọn hoặc dán danh sách mã ID sự kiện đã tham gia; thuật toán tự động ghép mỗi sự kiện vào đúng 1 tiêu chí tuân thủ trần 2 cấp (trần mục con + trần nhóm chính) để tổng điểm đạt cực đại.
- **Bảng điểm chi tiết TC1–TC5:** Hiển thị đầy đủ 58 tiêu chí (đã đạt / chưa đạt), sự kiện gắn vào từng mục, cảnh báo sự kiện dư minh chứng, và gợi ý sự kiện phù hợp để săn điểm.
- **Đồng bộ sự kiện mới (`Reset sự kiện`):** Quét nối tiếp từ ID sự kiện mới nhất, rút gọn tên tối đa 10 từ và lưu vào **Supabase Cloud DB** (hỗ trợ SQLite cục bộ dự phòng).
- **Chế độ nhập điểm thủ công:** Cho phép nhập điểm trực tiếp theo 58 tiêu chí và xếp hạng lộ trình ưu tiên theo tỷ suất điểm / công sức.

## Cài đặt & Chạy cục bộ

```bash
npm install
npm run server   # API đồng bộ sự kiện + Supabase/SQLite (cổng 3001)
npm run dev      # Frontend Vite (cổng 5173)
```

### Biến môi trường (`.env`)

```env
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SECRET_KEY=<your-service-role-or-secret-key>
API_PORT=3001
```

## Kiểm thử & Build

```bash
npm test
npm run build
```

## Deploy

Dự án đã cấu hình sẵn `netlify.toml` và Netlify Function (`netlify/functions/events.mjs`). Chỉ cần thiết lập `SUPABASE_URL` và `SUPABASE_SECRET_KEY` trong **Environment Variables** của Netlify rồi chạy:

```bash
npx netlify-cli deploy --prod
```
