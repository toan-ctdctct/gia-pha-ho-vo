# Hướng Dẫn Sử Dụng — Gia Phả Dòng Tộc Họ Võ

Ứng dụng quản lý và tra cứu gia phả dòng tộc **Họ Võ**, kết hợp **trực tuyến thời gian thực (Google Cloud)** và **Offline-First 100%** (cài trực tiếp lên màn hình chính iPhone/Android/Máy tính, xem được cả khi mất mạng).

- **Đường link chính (cài lên điện thoại & xem phả đồ):** https://gia-pha-ho-vo.cloud.run
- **Link mở thẳng Phiếu khai hộ gia đình (gửi vào nhóm Zalo):** https://gia-pha-ho-vo.cloud.run/?phieu=1
- **Link dự phòng (GitHub Pages):** https://toan-ctdctct.github.io/gia-pha-ho-vo/
- **Người tổng hợp & Quản trị:** Võ Song Toàn (con ông Võ Văn Hoàn) — Zalo: 0983570785

---

## Cơ chế hoạt động (Online + Offline song song)

1. **Khi có mạng (Online):**
   - Mọi người mở app tự động tải phả đồ mới nhất, **Bảng tin dòng họ** (Mới sinh / Mới mất / Tin họ) và **Nhắc giỗ 4 mốc** (Trước 1 ngày / 1 tuần / 1 tháng / 3 tháng).
   - Người nhà điền **Phiếu khai hộ gia đình** (kèm ảnh chân dung từ điện thoại) và bấm **"Gửi trực tiếp về cho Võ Song Toàn"** — phiếu chạy thẳng lên máy chủ về hộp duyệt của Quản trị.
   - Anh Võ Song Toàn đăng nhập bằng Google (`vosongtoan1985st@gmail.com`) để mở **Hộp phiếu chờ duyệt**, bấm **"Chấp nhận & Đưa lên phả đồ"** hoặc đăng **Tin mới sinh / Mới mất** — toàn bộ dòng họ mở app sẽ thấy cập nhật ngay lập tức.
2. **Khi mất mạng (Offline):**
   - Sau lần mở đầu tiên, toàn bộ giao diện, phông chữ tiếng Việt, cây gia phả, lịch giỗ và bộ tra cứu xưng hô đã được lưu sẵn trong bộ nhớ điện thoại.
   - Dù về quê, ra nghĩa trang hay đi vùng không có sóng 4G/Wi-Fi, mọi người vẫn mở biểu tượng app trên màn hình chính để xem cây phả đồ, tìm tên, xem ngày giỗ và tính xưng hô bình thường.
   - Riêng nút **Gửi phiếu trực tiếp**, **Nhận cập nhật mới** và **Đăng nhập quản trị Google** cần có mạng; khi mất mạng vẫn có thể bấm **Sao chép** phiếu để gửi Zalo sau.
3. **Không bao giờ mất dữ liệu:**
   - Dữ liệu đồng thời được bảo vệ ở 3 nơi: **Google Cloud Firestore** (chạy trực tuyến), **Google Drive** (bản sao lưu CSV/Excel + file 1 tệp `gia-pha-ho-vo-offline.html` mở được mãi mãi không cần mạng), và **GitHub**.

---

## Bộ mẫu thu thập thông tin trong Google Drive
Thư mục Google Drive **Gia Pha Ho Vo (Offline-First)** gồm đầy đủ:
- **Gửi điện thoại / Zalo:** `Mau-Tin-Nhan-Zalo-Thu-Thap-Gia-Pha-Ho-Vo.txt` (chứa sẵn link `https://gia-pha-ho-vo.cloud.run/?phieu=1`).
- **In giấy A4 cho các cụ viết tay:** `Phieu-Khai-Gia-Pha-Ho-Gia-Dinh-Ho-Vo.docx`.
- **Trưởng chi nhập trên máy tính:** `mau-nhap-gia-pha-ho-vo.xlsx` và `gia-pha-ho-vo-mau.csv`.
- **Bản dự phòng 1 file chạy vĩnh viễn không cần mạng:** `gia-pha-ho-vo-offline.html`.
