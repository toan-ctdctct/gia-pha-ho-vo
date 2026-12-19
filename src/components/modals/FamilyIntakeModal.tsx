import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  Copy,
  Download,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../../utils/csv';

interface SpouseEntry {
  hoTen: string;
  namSinh: string;
  trangThai: 'con_song' | 'da_mat';
  namMat: string;
  ngayGioAm: string;
  ghiChu: string;
}

interface ChildEntry {
  hoTen: string;
  gioiTinh: 'Nam' | 'Nữ';
  namSinh: string;
  trangThai: 'con_song' | 'da_mat';
  ngayGioAm: string;
  voChongVaGhiChu: string;
}

interface FamilyIntakeModalProps {
  open: boolean;
  tenHo?: string;
  onClose: () => void;
  showToast?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const emptySpouse = (): SpouseEntry => ({
  hoTen: '',
  namSinh: '',
  trangThai: 'con_song',
  namMat: '',
  ngayGioAm: '',
  ghiChu: '',
});

const emptyChild = (): ChildEntry => ({
  hoTen: '',
  gioiTinh: 'Nam',
  namSinh: '',
  trangThai: 'con_song',
  ngayGioAm: '',
  voChongVaGhiChu: '',
});

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export const FamilyIntakeModal: React.FC<FamilyIntakeModalProps> = ({
  open,
  tenHo = 'VÕ',
  onClose,
  showToast,
}) => {
  const [nguoiKhai, setNguoiKhai] = useState('');
  const [sdtNguoiKhai, setSdtNguoiKhai] = useState('');

  // Kết nối nhánh
  const [tenBo, setTenBo] = useState('');
  const [tenMe, setTenMe] = useState('');
  const [doiThu, setDoiThu] = useState('');
  const [chiNhanh, setChiNhanh] = useState('');

  // Chủ hộ
  const [hoTen, setHoTen] = useState('');
  const [bietDanh, setBietDanh] = useState('');
  const [gioiTinh, setGioiTinh] = useState<'Nam' | 'Nữ'>('Nam');
  const [trangThai, setTrangThai] = useState<'con_song' | 'da_mat'>('con_song');
  const [namSinh, setNamSinh] = useState('');
  const [namMat, setNamMat] = useState('');
  const [ngayGioAm, setNgayGioAm] = useState('');
  const [noiAnTang, setNoiAnTang] = useState('');
  const [ngheNghiep, setNgheNghiep] = useState('');
  const [diaChi, setDiaChi] = useState('');

  // Vợ/chồng và các con
  const [spouses, setSpouses] = useState<SpouseEntry[]>([emptySpouse()]);
  const [children, setChildren] = useState<ChildEntry[]>([emptyChild(), emptyChild()]);
  const [ghiChuChung, setGhiChuChung] = useState('');

  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const clanName = tenHo.trim() ? `HỌ ${tenHo.trim().toLocaleUpperCase('vi-VN')}` : 'DÒNG TỘC';

  const summaryText = useMemo(() => {
    const lines: string[] = [
      `📋 PHIẾU KHAI THÔNG TIN GIA PHẢ ${clanName}`,
      `Ngày khai: ${new Date().toLocaleDateString('vi-VN')}`,
    ];
    if (nguoiKhai.trim() || sdtNguoiKhai.trim()) {
      lines.push(
        `Người cung cấp: ${nguoiKhai.trim() || '—'}${sdtNguoiKhai.trim() ? ` (SĐT/Zalo: ${sdtNguoiKhai.trim()})` : ''}`
      );
    }

    lines.push('', '1. KẾT NỐI DÒNG HỌ:');
    lines.push(`- Bố đẻ: ${tenBo.trim() || '—'}`);
    lines.push(`- Mẹ đẻ: ${tenMe.trim() || '—'}`);
    if (doiThu.trim()) lines.push(`- Đời thứ: ${doiThu.trim()}`);
    if (chiNhanh.trim()) lines.push(`- Chi / Nhánh: ${chiNhanh.trim()}`);

    lines.push('', '2. CHỦ HỘ (NGƯỜI TRONG HỌ):');
    lines.push(
      `- Họ và tên: ${hoTen.trim() || '—'}${bietDanh.trim() ? ` (Tên gọi khác: ${bietDanh.trim()})` : ''}`
    );
    lines.push(`- Giới tính: ${gioiTinh} | Trạng thái: ${trangThai === 'con_song' ? 'Còn sống' : 'Đã mất'}`);
    if (namSinh.trim()) lines.push(`- Năm sinh: ${namSinh.trim()}`);
    if (trangThai === 'da_mat') {
      if (namMat.trim()) lines.push(`- Năm mất: ${namMat.trim()}`);
      if (ngayGioAm.trim()) lines.push(`- Ngày giỗ Âm lịch: ${ngayGioAm.trim()}`);
      if (noiAnTang.trim()) lines.push(`- Nơi an táng: ${noiAnTang.trim()}`);
    }
    if (ngheNghiep.trim()) lines.push(`- Nghề nghiệp / Học vị: ${ngheNghiep.trim()}`);
    if (diaChi.trim()) lines.push(`- Địa chỉ / Nơi ở: ${diaChi.trim()}`);

    const validSpouses = spouses.filter((s) => s.hoTen.trim());
    lines.push('', `3. VỢ / CHỒNG (${validSpouses.length}):`);
    if (validSpouses.length === 0) {
      lines.push('- Chưa ghi / Chưa lập gia đình');
    } else {
      validSpouses.forEach((s, idx) => {
        const parts = [
          `${idx + 1}. ${s.hoTen.trim()}`,
          s.namSinh.trim() ? `SN ${s.namSinh.trim()}` : '',
          s.trangThai === 'da_mat' ? 'Đã mất' : 'Còn sống',
          s.trangThai === 'da_mat' && s.namMat.trim() ? `Mất ${s.namMat.trim()}` : '',
          s.trangThai === 'da_mat' && s.ngayGioAm.trim() ? `Giỗ ${s.ngayGioAm.trim()} ÂL` : '',
          s.ghiChu.trim() ? `(${s.ghiChu.trim()})` : '',
        ].filter(Boolean);
        lines.push(`- ${parts.join(' | ')}`);
      });
    }

    const validChildren = children.filter((c) => c.hoTen.trim());
    lines.push('', `4. CÁC CON TỪ LỚN ĐẾN BÉ (${validChildren.length}):`);
    if (validChildren.length === 0) {
      lines.push('- Chưa ghi');
    } else {
      validChildren.forEach((c, idx) => {
        const parts = [
          `Con thứ ${idx + 1}: ${c.hoTen.trim()} (${c.gioiTinh})`,
          c.namSinh.trim() ? `SN ${c.namSinh.trim()}` : '',
          c.trangThai === 'da_mat' ? 'Đã mất' : 'Còn sống',
          c.trangThai === 'da_mat' && c.ngayGioAm.trim() ? `Giỗ ${c.ngayGioAm.trim()} ÂL` : '',
          c.voChongVaGhiChu.trim() ? `— ${c.voChongVaGhiChu.trim()}` : '',
        ].filter(Boolean);
        lines.push(`- ${parts.join(' | ')}`);
      });
    }

    if (ghiChuChung.trim()) {
      lines.push('', '5. GHI CHÚ THÊM:', ghiChuChung.trim());
    }

    return lines.join('\n');
  }, [
    bietDanh,
    chiNhanh,
    children,
    clanName,
    diaChi,
    doiThu,
    ghiChuChung,
    gioiTinh,
    hoTen,
    namMat,
    namSinh,
    ngayGioAm,
    ngheNghiep,
    nguoiKhai,
    noiAnTang,
    sdtNguoiKhai,
    spouses,
    tenBo,
    tenMe,
    trangThai,
  ]);

  if (!open) return null;

  const handleCopy = async () => {
    if (!hoTen.trim()) {
      showToast?.('Vui lòng điền ít nhất "Họ và tên Chủ hộ" trước khi sao chép.', 'error');
      return;
    }
    const ok = await copyTextSafe(summaryText);
    if (ok) {
      setCopied(true);
      showToast?.('Đã sao chép phiếu khai! Mở Zalo và bấm Dán gửi cho trưởng họ.', 'success');
      window.setTimeout(() => setCopied(false), 3000);
    } else {
      setShowPreview(true);
      showToast?.('Hãy bấm giữ khung xem trước để sao chép gửi Zalo.', 'info');
    }
  };

  const handleCopyShareLink = async () => {
    const url =
      window.location.protocol === 'file:'
        ? 'https://toan-ctdctct.github.io/gia-pha-ho-vo/?phieu=1'
        : `${window.location.origin}${window.location.pathname}?phieu=1`;
    const ok = await copyTextSafe(url);
    if (ok) {
      setLinkCopied(true);
      showToast?.('Đã sao chép đường link Phiếu khai — gửi link này vào nhóm Zalo để các nhà tự điền!', 'success');
      window.setTimeout(() => setLinkCopied(false), 3000);
    }
  };

  const handleDownloadTxt = () => {
    if (!hoTen.trim()) {
      showToast?.('Vui lòng điền ít nhất "Họ và tên Chủ hộ" trước khi tải file.', 'error');
      return;
    }
    const slug = hoTen
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    triggerFileDownload(summaryText, `phieu-gia-pha-${slug || 'ho-vo'}.txt`, 'text/plain;charset=utf-8;');
    showToast?.('Đã tải file phiếu khai (.txt).', 'success');
  };

  const handleReset = () => {
    if (!window.confirm('Xóa trắng toàn bộ các ô đang điền để khai cho hộ gia đình mới?')) return;
    setTenBo('');
    setTenMe('');
    setDoiThu('');
    setChiNhanh('');
    setHoTen('');
    setBietDanh('');
    setGioiTinh('Nam');
    setTrangThai('con_song');
    setNamSinh('');
    setNamMat('');
    setNgayGioAm('');
    setNoiAnTang('');
    setNgheNghiep('');
    setDiaChi('');
    setSpouses([emptySpouse()]);
    setChildren([emptyChild(), emptyChild()]);
    setGhiChuChung('');
    setShowPreview(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-5 backdrop-blur-[1px]">
      <div className="bg-[#fdfaf3] w-full max-w-3xl max-h-[92vh] rounded-2xl shadow-2xl border border-amber-900/25 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-red-900 via-red-800 to-amber-900 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ClipboardList className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold truncate">
                Phiếu Khai Thông Tin Hộ Gia Đình ({clanName})
              </h2>
              <p className="text-[11px] sm:text-xs text-amber-100/90">
                Điền nhanh trên điện thoại rồi bấm Sao chép gửi Zalo cho trưởng họ tổng hợp
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer shrink-0"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Share Link Bar */}
        <div className="px-4 sm:px-5 py-2.5 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-amber-950">
            💡 Cần gửi phiếu này cho nhiều gia đình cùng điền?
          </span>
          <button
            type="button"
            onClick={() => void handleCopyShareLink()}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 border border-amber-400 text-amber-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {linkCopied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Link2 className="w-3.5 h-3.5" />}
            {linkCopied ? 'Đã copy link phiếu!' : 'Sao chép link gửi các nhà'}
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs sm:text-sm">
          {/* Người cung cấp */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="font-bold text-red-900">Thông tin người điền phiếu</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Họ tên người điền
                </label>
                <input
                  type="text"
                  value={nguoiKhai}
                  onChange={(e) => setNguoiKhai(e.target.value)}
                  placeholder="VD: Võ Văn Minh"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Số điện thoại / Zalo (để đối chiếu khi cần)
                </label>
                <input
                  type="tel"
                  value={sdtNguoiKhai}
                  onChange={(e) => setSdtNguoiKhai(e.target.value)}
                  placeholder="VD: 09xx xxx xxx"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
            </div>
          </section>

          {/* 1. Kết nối dòng họ */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="font-bold text-red-900">
              1. Kết nối với dòng họ (rất quan trọng để ghép đúng nhánh)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Họ tên Bố đẻ của Chủ hộ
                </label>
                <input
                  type="text"
                  value={tenBo}
                  onChange={(e) => setTenBo(e.target.value)}
                  placeholder="VD: Võ Văn Bách"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Họ tên Mẹ đẻ của Chủ hộ
                </label>
                <input
                  type="text"
                  value={tenMe}
                  onChange={(e) => setTenMe(e.target.value)}
                  placeholder="VD: Nguyễn Thị Ngọc"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Đời thứ (nếu nhớ)
                </label>
                <input
                  type="text"
                  value={doiThu}
                  onChange={(e) => setDoiThu(e.target.value)}
                  placeholder="VD: Đời 8"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Chi / Nhánh (nếu biết)
                </label>
                <input
                  type="text"
                  value={chiNhanh}
                  onChange={(e) => setChiNhanh(e.target.value)}
                  placeholder="VD: Chi trưởng / Chi hai"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
            </div>
          </section>

          {/* 2. Thông tin Chủ hộ */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="font-bold text-red-900">2. Thông tin Chủ hộ (Người họ Võ)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Họ và tên <span className="text-red-700">*</span>
                </label>
                <input
                  type="text"
                  value={hoTen}
                  onChange={(e) => setHoTen(e.target.value)}
                  placeholder="VD: Võ Văn An"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Biệt danh / Tên gọi ở nhà
                </label>
                <input
                  type="text"
                  value={bietDanh}
                  onChange={(e) => setBietDanh(e.target.value)}
                  placeholder="Nếu có"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Giới tính</label>
                <select
                  value={gioiTinh}
                  onChange={(e) => setGioiTinh(e.target.value as 'Nam' | 'Nữ')}
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                >
                  <option value="Nam">Nam</option>
                  <option value="Nữ">Nữ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Trạng thái</label>
                <select
                  value={trangThai}
                  onChange={(e) => setTrangThai(e.target.value as 'con_song' | 'da_mat')}
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                >
                  <option value="con_song">Còn sống</option>
                  <option value="da_mat">Đã mất</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Năm sinh (hoặc ngày/tháng/năm)
                </label>
                <input
                  type="text"
                  value={namSinh}
                  onChange={(e) => setNamSinh(e.target.value)}
                  placeholder="VD: 1960"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nghề nghiệp / Học vị (nếu có)
                </label>
                <input
                  type="text"
                  value={ngheNghiep}
                  onChange={(e) => setNgheNghiep(e.target.value)}
                  placeholder="VD: Giáo viên, Kỹ sư..."
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                />
              </div>
            </div>

            {trangThai === 'da_mat' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Năm mất</label>
                  <input
                    type="text"
                    value={namMat}
                    onChange={(e) => setNamMat(e.target.value)}
                    placeholder="VD: 2018"
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Ngày giỗ Âm lịch (ngày/tháng)
                  </label>
                  <input
                    type="text"
                    value={ngayGioAm}
                    onChange={(e) => setNgayGioAm(e.target.value)}
                    placeholder="VD: 15/08"
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Nơi an táng
                  </label>
                  <input
                    type="text"
                    value={noiAnTang}
                    onChange={(e) => setNoiAnTang(e.target.value)}
                    placeholder="Nghĩa trang, khu..."
                    className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Địa chỉ / Nơi sinh sống hiện nay
              </label>
              <input
                type="text"
                value={diaChi}
                onChange={(e) => setDiaChi(e.target.value)}
                placeholder="Thôn/Xã/Tỉnh hoặc Quận/Thành phố"
                className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
              />
            </div>
          </section>

          {/* 3. Vợ / Chồng */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-red-900">3. Vợ / Chồng</div>
              <button
                type="button"
                onClick={() => setSpouses((prev) => [...prev, emptySpouse()])}
                className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm vợ/chồng
              </button>
            </div>
            {spouses.map((s, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>Vợ / Chồng thứ {idx + 1}</span>
                  {spouses.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSpouses((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={s.hoTen}
                    onChange={(e) =>
                      setSpouses((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, hoTen: e.target.value } : it))
                      )
                    }
                    placeholder="Họ và tên vợ/chồng"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  />
                  <input
                    type="text"
                    value={s.namSinh}
                    onChange={(e) =>
                      setSpouses((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, namSinh: e.target.value } : it))
                      )
                    }
                    placeholder="Năm sinh"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  />
                  <select
                    value={s.trangThai}
                    onChange={(e) =>
                      setSpouses((prev) =>
                        prev.map((it, i) =>
                          i === idx
                            ? { ...it, trangThai: e.target.value as 'con_song' | 'da_mat' }
                            : it
                        )
                      )
                    }
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="con_song">Còn sống</option>
                    <option value="da_mat">Đã mất</option>
                  </select>
                </div>
                {s.trangThai === 'da_mat' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={s.namMat}
                      onChange={(e) =>
                        setSpouses((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, namMat: e.target.value } : it))
                        )
                      }
                      placeholder="Năm mất"
                      className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                    />
                    <input
                      type="text"
                      value={s.ngayGioAm}
                      onChange={(e) =>
                        setSpouses((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, ngayGioAm: e.target.value } : it))
                        )
                      }
                      placeholder="Ngày giỗ Âm (VD: 12/05)"
                      className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                )}
                <input
                  type="text"
                  value={s.ghiChu}
                  onChange={(e) =>
                    setSpouses((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, ghiChu: e.target.value } : it))
                    )
                  }
                  placeholder="Ghi chú (quê quán, nơi an táng...)"
                  className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
              </div>
            ))}
          </section>

          {/* 4. Danh sách các con */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-red-900">4. Các con (ghi từ lớn đến bé)</div>
              <button
                type="button"
                onClick={() => setChildren((prev) => [...prev, emptyChild()])}
                className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm con
              </button>
            </div>
            {children.map((c, idx) => (
              <div key={idx} className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-stone-700">
                  <span>Con thứ {idx + 1}</span>
                  {children.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setChildren((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-700 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xóa
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    value={c.hoTen}
                    onChange={(e) =>
                      setChildren((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, hoTen: e.target.value } : it))
                      )
                    }
                    placeholder="Họ và tên con"
                    className="sm:col-span-2 px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  />
                  <select
                    value={c.gioiTinh}
                    onChange={(e) =>
                      setChildren((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, gioiTinh: e.target.value as 'Nam' | 'Nữ' } : it
                        )
                      )
                    }
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                  <input
                    type="text"
                    value={c.namSinh}
                    onChange={(e) =>
                      setChildren((prev) =>
                        prev.map((it, i) => (i === idx ? { ...it, namSinh: e.target.value } : it))
                      )
                    }
                    placeholder="Năm sinh"
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={c.trangThai}
                    onChange={(e) =>
                      setChildren((prev) =>
                        prev.map((it, i) =>
                          i === idx
                            ? { ...it, trangThai: e.target.value as 'con_song' | 'da_mat' }
                            : it
                        )
                      )
                    }
                    className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                  >
                    <option value="con_song">Còn sống</option>
                    <option value="da_mat">Đã mất</option>
                  </select>
                  {c.trangThai === 'da_mat' && (
                    <input
                      type="text"
                      value={c.ngayGioAm}
                      onChange={(e) =>
                        setChildren((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, ngayGioAm: e.target.value } : it))
                        )
                      }
                      placeholder="Ngày giỗ Âm (VD: 03/04)"
                      className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                    />
                  )}
                  <input
                    type="text"
                    value={c.voChongVaGhiChu}
                    onChange={(e) =>
                      setChildren((prev) =>
                        prev.map((it, i) =>
                          i === idx ? { ...it, voChongVaGhiChu: e.target.value } : it
                        )
                      )
                    }
                    placeholder="Vợ/chồng của con, con nuôi, liệt sỹ, ghi chú..."
                    className={`${c.trangThai === 'da_mat' ? '' : 'sm:col-span-2'} px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white`}
                  />
                </div>
              </div>
            ))}
          </section>

          {/* 5. Ghi chú thêm */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2">
            <div className="font-bold text-red-900">5. Ghi chú thêm (tùy chọn)</div>
            <textarea
              value={ghiChuChung}
              onChange={(e) => setGhiChuChung(e.target.value)}
              rows={2}
              placeholder="Thông tin mộ phần, liệt sỹ, con nối theo mẹ, hoặc thông tin các cháu..."
              className="w-full px-3 py-2 border border-stone-300 rounded-lg text-sm"
            />
          </section>

          {showPreview && (
            <section className="bg-sky-50 rounded-xl border border-sky-300 p-3.5 space-y-1.5">
              <div className="font-bold text-sky-950 text-xs">Xem trước nội dung gửi Zalo:</div>
              <textarea
                readOnly
                value={summaryText}
                rows={12}
                onFocus={(e) => e.currentTarget.select()}
                className="w-full rounded-lg border border-sky-200 bg-white p-2.5 text-xs text-stone-800 leading-relaxed"
              />
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Đã sao chép! Mở Zalo bấm Dán' : 'Sao chép gửi Zalo cho trưởng họ'}
            </button>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="px-3 py-2.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Tải file (.txt)
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold cursor-pointer"
            >
              {showPreview ? 'Ẩn xem trước' : 'Xem trước'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3 py-2 rounded-xl border border-stone-300 bg-white hover:bg-rose-50 text-stone-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              title="Xóa trắng để khai hộ mới"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Làm mới
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
