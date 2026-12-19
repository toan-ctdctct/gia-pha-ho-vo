# Gia Phả Dòng Tộc Họ Võ

Ứng dụng quản lý, tra cứu và lưu truyền **Gia Phả Dòng Tộc Họ Võ** — hoạt động theo mô hình **Offline-first 100%**, cài đặt trực tiếp ra màn hình chính iPhone / Android / Máy tính mà không cần máy chủ cơ sở dữ liệu.

🌐 **Đường link ứng dụng:** https://toan-ctdctct.github.io/gia-pha-ho-vo/  
📋 **Link phiếu khai thông tin hộ gia đình (gửi qua Zalo):** https://toan-ctdctct.github.io/gia-pha-ho-vo/?phieu=1

## Tính năng chính
- **Cây phả đồ trực quan theo đời:** Hỗ trợ không giới hạn số đời, đường kim vàng chỉ về Cụ Thủy Tổ, nhiều vợ, con nuôi, con nối theo mẹ, nhánh phụ, ẩn/hiện từng người.
- **Tra cứu thông minh:** Tìm kiếm không dấu, tự động **tra xưng hô** giữa hai thành viên bất kỳ trong họ, thống kê theo đời/chi.
- **Lịch giỗ Âm lịch & Nhắc giỗ:** Tự quy đổi Âm → Dương lịch, tạo tin nhắn nhắc giỗ gửi nhóm Zalo 1 chạm, xuất file lịch `.ics` (5 năm) cài báo thức thẳng vào Lịch iPhone/Android, và lịch nhắc tự động qua Email lúc 7h sáng hằng ngày.
- **Thu thập thông tin từ các gia đình:** Phiếu khai trực tiếp trên điện thoại (`?phieu=1`), mẫu tin nhắn Zalo (`docs/Mau-Tin-Nhan-Zalo-Thu-Thap-Gia-Pha-Ho-Vo.txt`), phiếu Word khổ A4 in giấy (`docs/Phieu-Khai-Gia-Pha-Ho-Gia-Dinh-Ho-Vo.docx`) và file Excel chuẩn (`public/mau/mau-nhap-gia-pha-ho-vo.xlsx`).
- **Xuất bản in khổ lớn 120×240 cm:** Hỗ trợ cả kiểu hàng ngang nhà thờ họ và sơ đồ theo cành, xuất ảnh JPEG độ phân giải cao.
- **Chạy Offline 100% & Bản dự phòng 1 file HTML:** Toàn bộ font tiếng Việt, giao diện, khung in và dữ liệu đều đóng gói cục bộ; tách riêng dữ liệu gốc (`data/gia-pha-mau.csv`) giúp không bao giờ lo mất dữ liệu.

## Cài đặt ra màn hình chính điện thoại
- **iPhone (Safari):** Mở https://toan-ctdctct.github.io/gia-pha-ho-vo/ → bấm **Chia sẻ (↑)** → **Thêm vào MH chính** → **Thêm**.
- **Android (Chrome):** Mở đường link trên → bấm **⋮** → **Cài đặt ứng dụng**.

## Lệnh phát triển & đóng gói
```bash
npm install
npm run validate       # Kiểm tra lỗi R1–R9 trên dữ liệu CSV
npm run build          # Đóng gói bản Web PWA Offline-first vào dist/
npm run build:offline  # Đóng gói 1 file HTML duy nhất vào dist-offline/gia-pha-ho-vo-offline.html
npm test               # Chạy toàn bộ bộ kiểm thử tự động
```

Xem chi tiết hướng dẫn sử dụng, cập nhật dữ liệu và bật mật khẩu bảo vệ tại [HUONG-DAN-HO-VO.md](HUONG-DAN-HO-VO.md).  
Giấy phép sử dụng phi thương mại: xem tệp [LICENSE](LICENSE).
