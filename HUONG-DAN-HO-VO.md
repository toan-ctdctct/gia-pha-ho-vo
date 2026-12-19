# Hướng Dẫn Sử Dụng — Gia Phả Dòng Tộc Họ Võ (Offline-First)

Ứng dụng quản lý và tra cứu gia phả dòng tộc **Họ Võ**, hoạt động theo mô hình **Offline-first 100%** (cài trực tiếp trên iPhone/Android/Máy tính, không cần máy chủ database).

- **Đường link ứng dụng:** https://toan-ctdctct.github.io/gia-pha-ho-vo/
- **Link phiếu khai hộ gia đình (gửi các nhà qua Zalo):** https://toan-ctdctct.github.io/gia-pha-ho-vo/?phieu=1

## Ưu điểm nổi bật
- **Chạy Offline 100% trên iPhone, Android và máy tính:** Toàn bộ giao diện, font tiếng Việt, khung in 120×240 và dữ liệu gia phả đều lưu sẵn trên thiết bị sau lần mở đầu tiên.
- **Không bao giờ mất dữ liệu:** Dữ liệu gốc luôn lưu riêng ở file CSV/Excel trên Google Drive và GitHub; có thêm bản dự phòng **1 file `.html` độc lập** (`gia-pha-ho-vo-offline.html`) mở xem được mãi mãi không cần internet.
- **Tự động cập nhật:** Khi cập nhật dữ liệu mới của Họ Võ lên web, máy con cháu mở lại lúc có mạng sẽ tự nhận bản mới nhất mà không cần cài lại app.

---

## Cách thu thập và cập nhật dữ liệu Họ Võ

### 1. Thu thập thông tin từ nhiều gia đình
Bộ mẫu đã có sẵn trong thư mục Google Drive **Gia Pha Ho Vo (Offline-First)**:
- **Cho người dùng điện thoại/Zalo:** Gửi link https://toan-ctdctct.github.io/gia-pha-ho-vo/?phieu=1 hoặc copy mẫu trong `Mau-Tin-Nhan-Zalo-Thu-Thap-Gia-Pha-Ho-Vo.txt`.
- **Cho các cụ viết tay:** In file Word `Phieu-Khai-Gia-Pha-Ho-Gia-Dinh-Ho-Vo.docx` (khổ A4).
- **Cho trưởng chi dùng máy tính:** Dùng file Excel `mau-nhap-gia-pha-ho-vo.xlsx`.

### 2. Nhập / chỉnh sửa và sao lưu
- Sửa trực tiếp trong app (chế độ Quản trị Offline) hoặc nạp file Excel qua mục **Sao lưu / Nhập xuất** (có màn hình So sánh trước khi lưu).
- Bấm **Xuất CSV 26 cột** hoặc **Xuất JSON Sao lưu** để cất giữ bản mới nhất lên Google Drive.

### 3. Bảo vệ bằng mật khẩu (tùy chọn khi phát hành rộng rãi)
Có thể đặt biến môi trường (trong GitHub Actions Secrets / Variables) để khóa quyền sửa hoặc khóa cả họ:
- `VITE_OFFLINE_DEFAULT_ROLE=member` — Con cháu mở app vào thẳng chế độ Thành viên (chỉ xem).
- `VITE_OFFLINE_ADMIN_PASS=...` — Mật khẩu mở quyền Quản trị.
- `VITE_OFFLINE_MEMBER_PASS=...` — (Tùy chọn) Bắt buộc nhập mật khẩu dòng họ mới xem được cây phả đồ.

### 4. Lệnh đóng gói cục bộ (nếu cần)
```bash
npm install
npm run validate       # Kiểm tra lỗi R1–R9 trên data/gia-pha-mau.csv
npm run build          # Đóng gói bản Web PWA Offline-first vào dist/
npm run build:offline  # Đóng gói 1 file HTML duy nhất vào dist-offline/gia-pha-ho-vo-offline.html
```
