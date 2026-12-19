# Gia Phả Dòng Tộc Họ Võ — Bản Offline-First (Phương án A)

Ứng dụng quản lý và tra cứu gia phả dòng tộc **Họ Võ**, xây dựng theo mô hình **Offline-first 100%** (dựa trên mã nguồn gốc `vnvanhan90/gia-pha-tree`, giấy phép PolyForm Noncommercial 1.0.0 — miễn phí dùng cho dòng họ, gia đình, phi thương mại).

## Ưu điểm của bản Phương án A
- **Không phụ thuộc Supabase / máy chủ database:** Không lo bị tạm dừng sau 7 ngày, không bao giờ hết hạn server miễn phí.
- **Chạy Offline 100% trên iPhone, Android và máy tính:** Toàn bộ giao diện, font tiếng Việt (`Be Vietnam Pro`, `Barlow`), khung in 120×240 và dữ liệu gia phả đều đóng gói cục bộ và được Service Worker tự động lưu sẵn vào máy.
- **Tách dữ liệu gốc khỏi web (không sợ web hỏng mất dữ liệu):**
  - Dữ liệu chuẩn nằm trong `data/gia-pha-mau.csv` (23–26 cột UTF-8) + file Excel nhập liệu `public/mau/mau-nhap-gia-pha-ho-vo.xlsx`.
  - Có thể xuất ra **1 file `.html` độc lập** (`npm run build:offline`) lưu trên Google Drive/USB/điện thoại để mở xem mãi mãi mà không cần internet.
- **Tự cập nhật khi có phiên bản gia phả mới:** Khi bạn đẩy dữ liệu mới lên web, máy con cháu mở lại lúc có mạng sẽ tự nhận bản gia phả mới nhất.

---

## Cách sử dụng & cập nhật dữ liệu Họ Võ

### 1. Chỉnh sửa hoặc nhập dữ liệu thật của Họ Võ
Có 2 cách tiện nhất:
- **Cách 1 — Nhập bằng Excel (nhanh nhất cho lần đầu):**
  1. Tải file mẫu `public/mau/mau-nhap-gia-pha-ho-vo.xlsx` (hoặc bấm nút **Tải file mẫu** ngay trong mục **Sao lưu / Nhập xuất** của app).
  2. Điền danh sách người nhà Họ Võ vào sheet `NhapGiaPha` (xem sheet `ViDu` và `HuongDan`).
  3. Mở app → mục **Sao lưu** → chọn file Excel đã điền → kiểm tra màn hình So sánh → Lưu.
- **Cách 2 — Sửa trực tiếp ngay trên app:**
  1. Ở chế độ Quản trị Offline, bấm trực tiếp vào từng thẻ người hoặc tab **Sửa & Nối** để thêm/sửa thông tin, đổi tên họ, câu đối.
  2. Bấm **Sao lưu → Xuất CSV 26 cột** để tải file CSV chuẩn về máy.

### 2. Kiểm tra dữ liệu và đóng gói
```bash
npm install
npm run validate       # Kiểm tra lỗi R1–R9 trên data/gia-pha-mau.csv
npm run build          # Đóng gói bản Web PWA Offline-first vào thư mục dist/
npm run build:offline  # Đóng gói 1 file HTML duy nhất vào dist-offline/gia-pha-ho-vo-offline.html
```

### 3. Bảo vệ bằng mật khẩu (tùy chọn khi phát hành cho cả họ)
Mặc định bản mẫu mở sẵn để bạn dễ dùng thử. Khi phát hành rộng rãi cho cả dòng họ, bạn có thể đặt biến môi trường (trong `.env` hoặc GitHub Actions Secrets / Vercel Environment Variables):
- `VITE_OFFLINE_DEFAULT_ROLE=member` — Con cháu mở app vào thẳng chế độ **Thành viên (chỉ xem & tra cứu)**, không sửa nhầm.
- `VITE_OFFLINE_ADMIN_PASS=mat-khau-quan-tri` — Chỉ người có mật khẩu này mới mở được quyền Quản trị.
- `VITE_OFFLINE_MEMBER_PASS=mat-khau-ca-ho` — (Tùy chọn) Bắt buộc nhập mật khẩu dòng họ trước khi xem cây gia phả.

### 4. Xuất bản web miễn phí trọn đời (cài lên iPhone / Android)
- **GitHub Pages (tự động sẵn qua `.github/workflows/deploy-pages.yml`):** Đẩy kho mã nguồn lên GitHub → vào **Settings → Pages → Source: GitHub Actions** → tự có đường link chạy PWA.
- **Vercel / Cloudflare Pages (giữ kho GitHub Riêng tư):** Import repo vào Vercel hoặc Cloudflare Pages, Build command: `npm run build`, Output directory: `dist`.

Sau khi có đường link:
- **iPhone (Safari):** Bấm **Chia sẻ ↑ → Thêm vào Màn hình chính**.
- **Android (Chrome):** Bấm **⋮ → Cài đặt ứng dụng**.

---
Bản quyền mã nguồn gốc © 2026 NGUYỄN VĂN HÁN — PolyForm Noncommercial License 1.0.0.
