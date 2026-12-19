// Sinh file Excel mẫu nhập liệu cho Gia Phả Họ Võ: public/mau/mau-nhap-gia-pha-ho-vo.xlsx
import writeXlsxFile from 'write-excel-file/node';
import { mkdirSync } from 'node:fs';

const HEADERS = [
  ['STT *', true, 8],
  ['Họ và tên *', true, 26],
  ['Giới tính *', true, 11],
  ['Đời', false, 7],
  ['Bố (STT)', false, 10],
  ['Tên bố (nếu không biết STT)', false, 26],
  ['Mẹ (STT)', false, 10],
  ['Chồng (STT)', false, 11],
  ['Năm sinh', false, 12],
  ['Trạng thái', false, 12],
  ['Năm mất', false, 12],
  ['Ngày giỗ âm', false, 12],
  ['Biệt danh', false, 16],
  ['Nơi an táng', false, 30],
  ['Ghi chú', false, 34],
];

const head = HEADERS.map(([t, req]) => ({
  value: t,
  fontWeight: 'bold',
  backgroundColor: req ? '#FDE68A' : '#E7E5E4',
  wrap: true,
}));
const txt = (v) => ({ value: v === undefined || v === null ? '' : String(v), type: String, format: '@' });
const columns = HEADERS.map(([, , w]) => ({ width: w }));

const VI_DU = [
  [1, 'VÕ VĂN TỔ', 'Nam', 1, '', '', '', '', 1780, 'Đã mất', 1852, '01/01', '', 'Nghĩa trang quê nhà, khu A', 'Cụ Thủy Tổ họ Võ (ví dụ)'],
  [2, 'NGUYỄN THỊ MAI', 'Nữ', '', '', '', '', 1, 1783, 'Đã mất', 1855, '02/02', '', 'Nghĩa trang quê nhà, khu A', 'Vợ cụ Tổ: ghi cột Chồng'],
  [3, 'VÕ VĂN AN KHANG', 'Nam', '', 1, '', 2, '', 1805, 'Đã mất', 1877, '01/01', '', 'Nghĩa trang quê nhà, khu B', 'Chi trưởng'],
  [4, 'VÕ VĂN CƯỜNG', 'Nam', '', 1, '', 2, '', 1808, 'Đã mất', 1880, '04/04', 'Cụ Đồ', '', 'Chi hai'],
  [5, 'VÕ THỊ BÌNH', 'Nữ', '', 1, '', 2, '', 1811, 'Đã mất', 1883, '03/03', '', '', 'Lấy chồng ngoài họ Võ'],
  [6, 'TRẦN THỊ ĐÀO', 'Nữ', '', '', '', '', 3, 1808, 'Đã mất', 1880, '02/02', '', '', 'Vợ ông An Khang'],
  [7, 'VÕ VĂN DŨNG', 'Nam', '', 3, '', 6, '', 1833, 'Đã mất', 1905, '01/01', '', '', 'Con ông An Khang'],
  [8, 'VÕ VĂN ĐỨC', 'Nam', '', 4, '', '', '', 1833, 'Đã mất', 1898, '06/06', '', '', 'Con ông Cường'],
];

const HUONG_DAN = [
  ['HƯỚNG DẪN NHẬP GIA PHẢ HỌ VÕ: Ghi danh sách từng nhà và điền cột Bố (STT) hoặc Tên bố — app sẽ tự xếp đời và thứ tự.'],
  ['1. Nhập dữ liệu thật vào trang NhapGiaPha (mỗi người 1 dòng). Xem trang ViDu để làm theo.'],
  ['2. Cột có dấu * là bắt buộc: STT, Họ và tên, Giới tính (Nam hoặc Nữ).'],
  ['3. STT là số nguyên duy nhất cho mỗi người.'],
  ['4. Cột Bố ghi STT của bố. Vợ/dâu ghi STT của chồng ở cột Chồng.'],
  ['5. Nhà nhiều vợ: mỗi vợ một dòng; con điền thêm cột Mẹ (STT của mẹ).'],
  ['6. Con ghi từ lớn đến bé. Không nhớ ngày thì chỉ ghi năm, ví dụ 1958.'],
  ['7. Ngày giỗ âm ghi ngày/tháng (ví dụ 24/01). Người đã mất ghi Trạng thái: Đã mất.'],
  ['8. Con gái lấy chồng ngoài họ: ghi tên chồng vào Ghi chú.'],
  ['9. Lưu file .xlsx rồi mở mục Sao lưu / Nhập xuất trong app Gia Phả Họ Võ để nạp và kiểm tra so sánh trước khi lưu.'],
];

mkdirSync('public/mau', { recursive: true });
await writeXlsxFile([
  { sheet: 'NhapGiaPha', data: [head, ...Array.from({ length: 50 }, () => HEADERS.map(() => txt('')))], columns, stickyRowsCount: 1 },
  { sheet: 'HuongDan', data: HUONG_DAN.map((r, i) => [{ value: r[0], fontWeight: i === 0 ? 'bold' : undefined, wrap: true }]), columns: [{ width: 110 }] },
  { sheet: 'ViDu', data: [head, ...VI_DU.map((r) => r.map(txt))], columns, stickyRowsCount: 1 },
]).toFile('public/mau/mau-nhap-gia-pha-ho-vo.xlsx');
console.log('Đã tạo public/mau/mau-nhap-gia-pha-ho-vo.xlsx');
