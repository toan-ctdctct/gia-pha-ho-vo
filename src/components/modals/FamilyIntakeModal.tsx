import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ClipboardList,
  Copy,
  Download,
  ExternalLink,
  Link2,
  Plus,
  RotateCcw,
  Send,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { triggerFileDownload } from '../../utils/csv';
import type { IntakeStructuredPayload } from '../../lib/cloudSync';

interface PhotoPick {
  file: File;
  previewUrl: string;
  label: string;
}

interface SpouseEntry {
  hoTen: string;
  namSinh: string;
  trangThai: 'con_song' | 'da_mat';
  namMat: string;
  ngayGioAm: string;
  ghiChu: string;
  photo: PhotoPick | null;
}

interface ChildEntry {
  hoTen: string;
  gioiTinh: 'Nam' | 'Nữ';
  namSinh: string;
  trangThai: 'con_song' | 'da_mat';
  ngayGioAm: string;
  voChongVaGhiChu: string;
  photo: PhotoPick | null;
  // Con dâu / Con rể (nếu con đã lập gia đình)
  hasSpouse: boolean;
  spouseName: string;
  spouseBirth: string;
  spouseStatus: 'con_song' | 'da_mat';
  spouseGioAm: string;
  spouseNote: string;
  spousePhoto: PhotoPick | null;
}

interface FamilyIntakeModalProps {
  open: boolean;
  tenHo?: string;
  onClose: () => void;
  onSubmitDirect?: (
    payload: IntakeStructuredPayload,
    summaryText: string,
    photos: Array<{ label: string; file: File }>,
  ) => Promise<boolean>;
  showToast?: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const CONTACT_NAME = 'Võ Song Toàn';
const CONTACT_FULL = 'Võ Song Toàn (con ông Võ Văn Hoàn)';
const CONTACT_ZALO = '0983570785';
const CONTACT_ZALO_URL = `https://zalo.me/${CONTACT_ZALO}`;

const emptySpouse = (): SpouseEntry => ({
  hoTen: '',
  namSinh: '',
  trangThai: 'con_song',
  namMat: '',
  ngayGioAm: '',
  ghiChu: '',
  photo: null,
});

const emptyChild = (): ChildEntry => ({
  hoTen: '',
  gioiTinh: 'Nam',
  namSinh: '',
  trangThai: 'con_song',
  ngayGioAm: '',
  voChongVaGhiChu: '',
  photo: null,
  hasSpouse: false,
  spouseName: '',
  spouseBirth: '',
  spouseStatus: 'con_song',
  spouseGioAm: '',
  spouseNote: '',
  spousePhoto: null,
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

function PhotoUploadControl({
  label,
  photo,
  onPick,
  onRemove,
}: {
  label: string;
  photo: PhotoPick | null;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2.5 pt-1">
      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold cursor-pointer">
        <Camera className="w-3.5 h-3.5" />
        {photo ? 'Đổi ảnh' : label}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) onPick(f);
          }}
        />
      </label>
      {photo && (
        <div className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-white border border-stone-200">
          <img
            src={photo.previewUrl}
            alt={photo.label}
            className="w-9 h-9 rounded object-cover border border-stone-200"
          />
          <span className="text-[11px] text-stone-600 max-w-[140px] truncate">{photo.file.name}</span>
          <button
            type="button"
            onClick={onRemove}
            className="p-1 text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
            title="Gỡ ảnh này"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export const FamilyIntakeModal: React.FC<FamilyIntakeModalProps> = ({
  open,
  tenHo = 'VÕ',
  onClose,
  onSubmitDirect,
  showToast,
}) => {
  const [nguoiKhai, setNguoiKhai] = useState('');
  const [sdtNguoiKhai, setSdtNguoiKhai] = useState('');

  // 1. Kết nối nhánh (Bố đẻ & Mẹ đẻ kèm ngày tháng năm sinh/mất & ảnh)
  const [tenBo, setTenBo] = useState('');
  const [boNgaySinh, setBoNgaySinh] = useState('');
  const [boNgayMat, setBoNgayMat] = useState('');
  const [boPhoto, setBoPhoto] = useState<PhotoPick | null>(null);

  const [tenMe, setTenMe] = useState('');
  const [meNgaySinh, setMeNgaySinh] = useState('');
  const [meNgayMat, setMeNgayMat] = useState('');
  const [mePhoto, setMePhoto] = useState<PhotoPick | null>(null);

  const [doiThu, setDoiThu] = useState('');
  const [chiNhanh, setChiNhanh] = useState('');

  // 2. Chủ hộ (đã bỏ Biệt danh / Tên gọi ở nhà, thêm Ảnh)
  const [hoTen, setHoTen] = useState('');
  const [gioiTinh, setGioiTinh] = useState<'Nam' | 'Nữ'>('Nam');
  const [trangThai, setTrangThai] = useState<'con_song' | 'da_mat'>('con_song');
  const [namSinh, setNamSinh] = useState('');
  const [namMat, setNamMat] = useState('');
  const [ngayGioAm, setNgayGioAm] = useState('');
  const [noiAnTang, setNoiAnTang] = useState('');
  const [ngheNghiep, setNgheNghiep] = useState('');
  const [diaChi, setDiaChi] = useState('');
  const [chuHoPhoto, setChuHoPhoto] = useState<PhotoPick | null>(null);

  // 3 & 4. Vợ/chồng và các con (mỗi người đều có thể chọn ảnh)
  const [spouses, setSpouses] = useState<SpouseEntry[]>([emptySpouse()]);
  const [children, setChildren] = useState<ChildEntry[]>([emptyChild(), emptyChild()]);
  const [ghiChuChung, setGhiChuChung] = useState('');

  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [submittingDirect, setSubmittingDirect] = useState(false);
  const [submittedDirect, setSubmittedDirect] = useState(false);

  const clanName = tenHo.trim() ? `HỌ ${tenHo.trim().toLocaleUpperCase('vi-VN')}` : 'DÒNG TỘC';

  const makePhotoPick = (file: File, label: string): PhotoPick => ({
    file,
    previewUrl: URL.createObjectURL(file),
    label,
  });

  const allPhotos = useMemo(() => {
    const list: PhotoPick[] = [];
    if (boPhoto) list.push(boPhoto);
    if (mePhoto) list.push(mePhoto);
    if (chuHoPhoto) list.push(chuHoPhoto);
    spouses.forEach((s) => {
      if (s.photo) list.push(s.photo);
    });
    children.forEach((c) => {
      if (c.photo) list.push(c.photo);
      if (c.spousePhoto) list.push(c.spousePhoto);
    });
    return list;
  }, [boPhoto, mePhoto, chuHoPhoto, spouses, children]);

  const summaryText = useMemo(() => {
    const lines: string[] = [
      `📋 PHIẾU KHAI THÔNG TIN GIA PHẢ ${clanName}`,
      `Gửi cho: ${CONTACT_FULL} — Zalo: ${CONTACT_ZALO}`,
      `Ngày khai: ${new Date().toLocaleDateString('vi-VN')}`,
    ];
    if (nguoiKhai.trim() || sdtNguoiKhai.trim()) {
      lines.push(
        `Người cung cấp: ${nguoiKhai.trim() || '—'}${sdtNguoiKhai.trim() ? ` (SĐT/Zalo: ${sdtNguoiKhai.trim()})` : ''}`
      );
    }

    lines.push('', '1. KẾT NỐI DÒNG HỌ:');
    const boParts = [
      tenBo.trim() || '—',
      boNgaySinh.trim() ? `Sinh: ${boNgaySinh.trim()}` : '',
      boNgayMat.trim() ? `Mất: ${boNgayMat.trim()}` : '',
      boPhoto ? `[Có ảnh: ${boPhoto.file.name}]` : '',
    ].filter(Boolean);
    lines.push(`- Bố đẻ chủ hộ: ${boParts.join(' | ')}`);

    const meParts = [
      tenMe.trim() || '—',
      meNgaySinh.trim() ? `Sinh: ${meNgaySinh.trim()}` : '',
      meNgayMat.trim() ? `Mất: ${meNgayMat.trim()}` : '',
      mePhoto ? `[Có ảnh: ${mePhoto.file.name}]` : '',
    ].filter(Boolean);
    lines.push(`- Mẹ đẻ chủ hộ: ${meParts.join(' | ')}`);

    if (doiThu.trim()) lines.push(`- Đời thứ: ${doiThu.trim()}`);
    if (chiNhanh.trim()) lines.push(`- Chi / Nhánh: ${chiNhanh.trim()}`);

    lines.push('', '2. CHỦ HỘ (NGƯỜI TRONG HỌ):');
    lines.push(
      `- Họ và tên: ${hoTen.trim() || '—'}${chuHoPhoto ? ` [Có ảnh: ${chuHoPhoto.file.name}]` : ''}`
    );
    lines.push(`- Giới tính: ${gioiTinh} | Trạng thái: ${trangThai === 'con_song' ? 'Còn sống' : 'Đã mất'}`);
    if (namSinh.trim()) lines.push(`- Ngày tháng năm sinh: ${namSinh.trim()}`);
    if (trangThai === 'da_mat') {
      if (namMat.trim()) lines.push(`- Ngày tháng năm mất: ${namMat.trim()}`);
      if (ngayGioAm.trim()) lines.push(`- Ngày giỗ Âm lịch: ${ngayGioAm.trim()}`);
      if (noiAnTang.trim()) lines.push(`- Nơi an táng: ${noiAnTang.trim()}`);
    }
    if (ngheNghiep.trim()) lines.push(`- Nghề nghiệp / Học vị: ${ngheNghiep.trim()}`);
    if (diaChi.trim()) lines.push(`- Địa chỉ / Nơi ở: ${diaChi.trim()}`);

    const validSpouses = spouses.filter((s) => s.hoTen.trim() || s.photo);
    lines.push('', `3. VỢ / CHỒNG (${validSpouses.length}):`);
    if (validSpouses.length === 0) {
      lines.push('- Chưa ghi / Chưa lập gia đình');
    } else {
      validSpouses.forEach((s, idx) => {
        const parts = [
          `${idx + 1}. ${s.hoTen.trim() || '—'}`,
          s.namSinh.trim() ? `Sinh: ${s.namSinh.trim()}` : '',
          s.trangThai === 'da_mat' ? 'Đã mất' : 'Còn sống',
          s.trangThai === 'da_mat' && s.namMat.trim() ? `Mất: ${s.namMat.trim()}` : '',
          s.trangThai === 'da_mat' && s.ngayGioAm.trim() ? `Giỗ ${s.ngayGioAm.trim()} ÂL` : '',
          s.ghiChu.trim() ? `(${s.ghiChu.trim()})` : '',
          s.photo ? `[Có ảnh: ${s.photo.file.name}]` : '',
        ].filter(Boolean);
        lines.push(`- ${parts.join(' | ')}`);
      });
    }

    const validChildren = children.filter((c) => c.hoTen.trim() || c.photo || c.spouseName.trim());
    lines.push('', `4. CÁC CON TỪ LỚN ĐẾN BÉ & CON DÂU / CON RỂ (${validChildren.length}):`);
    if (validChildren.length === 0) {
      lines.push('- Chưa ghi');
    } else {
      validChildren.forEach((c, idx) => {
        const parts = [
          `Con thứ ${idx + 1}: ${c.hoTen.trim() || '—'} (${c.gioiTinh})`,
          c.namSinh.trim() ? `Sinh: ${c.namSinh.trim()}` : '',
          c.trangThai === 'da_mat' ? 'Đã mất' : 'Còn sống',
          c.trangThai === 'da_mat' && c.ngayGioAm.trim() ? `Giỗ ${c.ngayGioAm.trim()} ÂL` : '',
          c.voChongVaGhiChu.trim() ? `— ${c.voChongVaGhiChu.trim()}` : '',
          c.photo ? `[Có ảnh: ${c.photo.file.name}]` : '',
        ].filter(Boolean);
        lines.push(`- ${parts.join(' | ')}`);

        if (c.hasSpouse && (c.spouseName.trim() || c.spousePhoto)) {
          const roleLabel = c.gioiTinh === 'Nam' ? 'Con dâu (vợ)' : 'Con rể (chồng)';
          const spParts = [
            `${roleLabel}: ${c.spouseName.trim() || '—'}`,
            c.spouseBirth.trim() ? `Sinh: ${c.spouseBirth.trim()}` : '',
            c.spouseStatus === 'da_mat' ? 'Đã mất' : 'Còn sống',
            c.spouseStatus === 'da_mat' && c.spouseGioAm.trim() ? `Giỗ ${c.spouseGioAm.trim()} ÂL` : '',
            c.spouseNote.trim() ? `(${c.spouseNote.trim()})` : '',
            c.spousePhoto ? `[Có ảnh: ${c.spousePhoto.file.name}]` : '',
          ].filter(Boolean);
          lines.push(`    + ${spParts.join(' | ')}`);
        }
      });
    }

    if (allPhotos.length > 0) {
      lines.push(
        '',
        `📷 ẢNH ĐÍNH KÈM (${allPhotos.length} ảnh — gửi kèm qua Zalo ${CONTACT_ZALO}):`,
        ...allPhotos.map((p, i) => `  ${i + 1}. ${p.label}: ${p.file.name}`)
      );
    }

    if (ghiChuChung.trim()) {
      lines.push('', '5. GHI CHÚ THÊM:', ghiChuChung.trim());
    }

    return lines.join('\n');
  }, [
    allPhotos,
    boNgayMat,
    boNgaySinh,
    boPhoto,
    chiNhanh,
    children,
    chuHoPhoto,
    clanName,
    diaChi,
    doiThu,
    ghiChuChung,
    gioiTinh,
    hoTen,
    meNgayMat,
    meNgaySinh,
    mePhoto,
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

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  const handleCopy = async () => {
    if (!hoTen.trim()) {
      showToast?.('Vui lòng điền ít nhất "Họ và tên Chủ hộ" trước khi sao chép.', 'error');
      return;
    }
    const ok = await copyTextSafe(summaryText);
    if (ok) {
      setCopied(true);
      showToast?.(
        allPhotos.length > 0
          ? `Đã sao chép! Sang Zalo gửi cho ${CONTACT_NAME} (${CONTACT_ZALO}) và gửi kèm ${allPhotos.length} ảnh đã chọn.`
          : `Đã sao chép! Sang Zalo gửi cho ${CONTACT_NAME} (${CONTACT_ZALO}).`,
        'success'
      );
      window.setTimeout(() => setCopied(false), 3500);
    } else {
      setShowPreview(true);
      showToast?.('Hãy bấm giữ khung xem trước để sao chép rồi gửi Zalo.', 'info');
    }
  };

  const handleShareWithPhotos = async () => {
    if (!hoTen.trim()) {
      showToast?.('Vui lòng điền ít nhất "Họ và tên Chủ hộ" trước khi chia sẻ.', 'error');
      return;
    }
    try {
      const files = allPhotos.map((p) => p.file);
      if (files.length > 0 && navigator.canShare?.({ files })) {
        await navigator.share({
          title: `Phiếu gia phả ${clanName} — ${hoTen.trim()}`,
          text: summaryText,
          files,
        });
        showToast?.('Đã mở bảng chia sẻ kèm ảnh — chọn Zalo và gửi cho Võ Song Toàn!', 'success');
      } else {
        await navigator.share({
          title: `Phiếu gia phả ${clanName} — ${hoTen.trim()}`,
          text: summaryText,
        });
      }
    } catch {
      // Người dùng hủy bảng chia sẻ hoặc trình duyệt không cho chia sẻ nhiều file
      await handleCopy();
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
    allPhotos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setTenBo('');
    setBoNgaySinh('');
    setBoNgayMat('');
    setBoPhoto(null);
    setTenMe('');
    setMeNgaySinh('');
    setMeNgayMat('');
    setMePhoto(null);
    setDoiThu('');
    setChiNhanh('');
    setHoTen('');
    setGioiTinh('Nam');
    setTrangThai('con_song');
    setNamSinh('');
    setNamMat('');
    setNgayGioAm('');
    setNoiAnTang('');
    setNgheNghiep('');
    setDiaChi('');
    setChuHoPhoto(null);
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
                Điền nhanh trên điện thoại rồi gửi cho {CONTACT_FULL} — Zalo: {CONTACT_ZALO}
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
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-3">
            <div className="font-bold text-red-900">
              1. Kết nối với dòng họ (rất quan trọng để ghép đúng nhánh)
            </div>

            {/* Bố đẻ */}
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-800">Bố đẻ của Chủ hộ</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={tenBo}
                  onChange={(e) => setTenBo(e.target.value)}
                  placeholder="Họ tên Bố đẻ (VD: Võ Văn Bách)"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
                <input
                  type="text"
                  value={boNgaySinh}
                  onChange={(e) => setBoNgaySinh(e.target.value)}
                  placeholder="Ngày tháng năm sinh"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
                <input
                  type="text"
                  value={boNgayMat}
                  onChange={(e) => setBoNgayMat(e.target.value)}
                  placeholder="Ngày tháng năm mất (nếu đã mất)"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
              </div>
              <PhotoUploadControl
                label="Tải ảnh Bố đẻ (nếu có)"
                photo={boPhoto}
                onPick={(f) => {
                  if (boPhoto) URL.revokeObjectURL(boPhoto.previewUrl);
                  setBoPhoto(makePhotoPick(f, `Bố đẻ (${tenBo.trim() || 'chủ hộ'})`));
                }}
                onRemove={() => {
                  if (boPhoto) URL.revokeObjectURL(boPhoto.previewUrl);
                  setBoPhoto(null);
                }}
              />
            </div>

            {/* Mẹ đẻ */}
            <div className="p-3 rounded-lg bg-stone-50 border border-stone-200 space-y-2">
              <div className="text-xs font-bold text-stone-800">Mẹ đẻ của Chủ hộ</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={tenMe}
                  onChange={(e) => setTenMe(e.target.value)}
                  placeholder="Họ tên Mẹ đẻ"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
                <input
                  type="text"
                  value={meNgaySinh}
                  onChange={(e) => setMeNgaySinh(e.target.value)}
                  placeholder="Ngày tháng năm sinh"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
                <input
                  type="text"
                  value={meNgayMat}
                  onChange={(e) => setMeNgayMat(e.target.value)}
                  placeholder="Ngày tháng năm mất (nếu đã mất)"
                  className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                />
              </div>
              <PhotoUploadControl
                label="Tải ảnh Mẹ đẻ (nếu có)"
                photo={mePhoto}
                onPick={(f) => {
                  if (mePhoto) URL.revokeObjectURL(mePhoto.previewUrl);
                  setMePhoto(makePhotoPick(f, `Mẹ đẻ (${tenMe.trim() || 'chủ hộ'})`));
                }}
                onRemove={() => {
                  if (mePhoto) URL.revokeObjectURL(mePhoto.previewUrl);
                  setMePhoto(null);
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                  Ngày tháng năm sinh
                </label>
                <input
                  type="text"
                  value={namSinh}
                  onChange={(e) => setNamSinh(e.target.value)}
                  placeholder="VD: 15/08/1960 hoặc 1960"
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
            </div>

            {trangThai === 'da_mat' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Ngày tháng năm mất
                  </label>
                  <input
                    type="text"
                    value={namMat}
                    onChange={(e) => setNamMat(e.target.value)}
                    placeholder="VD: 20/10/2018"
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

            <PhotoUploadControl
              label="Chọn ảnh Chủ hộ từ điện thoại (nếu có)"
              photo={chuHoPhoto}
              onPick={(f) => {
                if (chuHoPhoto) URL.revokeObjectURL(chuHoPhoto.previewUrl);
                setChuHoPhoto(makePhotoPick(f, `Chủ hộ (${hoTen.trim() || 'chưa ghi tên'})`));
              }}
              onRemove={() => {
                if (chuHoPhoto) URL.revokeObjectURL(chuHoPhoto.previewUrl);
                setChuHoPhoto(null);
              }}
            />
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
                      onClick={() => {
                        if (s.photo) URL.revokeObjectURL(s.photo.previewUrl);
                        setSpouses((prev) => prev.filter((_, i) => i !== idx));
                      }}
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
                    placeholder="Ngày tháng năm sinh"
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
                      placeholder="Ngày tháng năm mất"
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
                <PhotoUploadControl
                  label="Chọn ảnh Vợ/Chồng (nếu có)"
                  photo={s.photo}
                  onPick={(f) => {
                    if (s.photo) URL.revokeObjectURL(s.photo.previewUrl);
                    const pick = makePhotoPick(f, `Vợ/Chồng ${idx + 1} (${s.hoTen.trim() || 'chưa ghi tên'})`);
                    setSpouses((prev) => prev.map((it, i) => (i === idx ? { ...it, photo: pick } : it)));
                  }}
                  onRemove={() => {
                    if (s.photo) URL.revokeObjectURL(s.photo.previewUrl);
                    setSpouses((prev) => prev.map((it, i) => (i === idx ? { ...it, photo: null } : it)));
                  }}
                />
              </div>
            ))}
          </section>

          {/* 4. Danh sách các con & Con dâu / Con rể */}
          <section className="bg-white rounded-xl border border-stone-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-red-900">
                4. Các con (từ lớn đến bé) &amp; Con dâu / Con rể
              </div>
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
                      onClick={() => {
                        if (c.photo) URL.revokeObjectURL(c.photo.previewUrl);
                        if (c.spousePhoto) URL.revokeObjectURL(c.spousePhoto.previewUrl);
                        setChildren((prev) => prev.filter((_, i) => i !== idx));
                      }}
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
                    placeholder="Ngày tháng năm sinh"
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
                    placeholder="Ghi chú (con nuôi, liệt sỹ, nghề nghiệp...)"
                    className={`${c.trangThai === 'da_mat' ? '' : 'sm:col-span-2'} px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white`}
                  />
                </div>
                <PhotoUploadControl
                  label="Chọn ảnh con (nếu có)"
                  photo={c.photo}
                  onPick={(f) => {
                    if (c.photo) URL.revokeObjectURL(c.photo.previewUrl);
                    const pick = makePhotoPick(f, `Con thứ ${idx + 1} (${c.hoTen.trim() || 'chưa ghi tên'})`);
                    setChildren((prev) => prev.map((it, i) => (i === idx ? { ...it, photo: pick } : it)));
                  }}
                  onRemove={() => {
                    if (c.photo) URL.revokeObjectURL(c.photo.previewUrl);
                    setChildren((prev) => prev.map((it, i) => (i === idx ? { ...it, photo: null } : it)));
                  }}
                />

                {/* Khai Con dâu / Con rể (tích khi con đã lập gia đình) */}
                <div className="pt-1 border-t border-stone-200/80">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-red-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={c.hasSpouse}
                      onChange={(e) =>
                        setChildren((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, hasSpouse: e.target.checked } : it
                          )
                        )
                      }
                      className="w-4 h-4 accent-red-800 cursor-pointer"
                    />
                    Đã lập gia đình — khai thêm{' '}
                    {c.gioiTinh === 'Nam' ? 'Con dâu (vợ)' : 'Con rể (chồng)'}
                  </label>

                  {c.hasSpouse && (
                    <div className="mt-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={c.spouseName}
                          onChange={(e) =>
                            setChildren((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, spouseName: e.target.value } : it
                              )
                            )
                          }
                          placeholder={
                            c.gioiTinh === 'Nam' ? 'Họ và tên Con dâu' : 'Họ và tên Con rể'
                          }
                          className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                        />
                        <input
                          type="text"
                          value={c.spouseBirth}
                          onChange={(e) =>
                            setChildren((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, spouseBirth: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Ngày tháng năm sinh"
                          className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                        />
                        <select
                          value={c.spouseStatus}
                          onChange={(e) =>
                            setChildren((prev) =>
                              prev.map((it, i) =>
                                i === idx
                                  ? { ...it, spouseStatus: e.target.value as 'con_song' | 'da_mat' }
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {c.spouseStatus === 'da_mat' && (
                          <input
                            type="text"
                            value={c.spouseGioAm}
                            onChange={(e) =>
                              setChildren((prev) =>
                                prev.map((it, i) =>
                                  i === idx ? { ...it, spouseGioAm: e.target.value } : it
                                )
                              )
                            }
                            placeholder="Ngày giỗ Âm (VD: 15/08)"
                            className="px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white"
                          />
                        )}
                        <input
                          type="text"
                          value={c.spouseNote}
                          onChange={(e) =>
                            setChildren((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, spouseNote: e.target.value } : it
                              )
                            )
                          }
                          placeholder="Quê quán / Ghi chú (nếu có)"
                          className={`${c.spouseStatus === 'da_mat' ? '' : 'sm:col-span-2'} px-3 py-2 border border-stone-300 rounded-lg text-sm bg-white`}
                        />
                      </div>
                      <PhotoUploadControl
                        label={
                          c.gioiTinh === 'Nam'
                            ? 'Chọn ảnh Con dâu (nếu có)'
                            : 'Chọn ảnh Con rể (nếu có)'
                        }
                        photo={c.spousePhoto}
                        onPick={(f) => {
                          if (c.spousePhoto) URL.revokeObjectURL(c.spousePhoto.previewUrl);
                          const roleLabel = c.gioiTinh === 'Nam' ? 'Con dâu' : 'Con rể';
                          const pick = makePhotoPick(
                            f,
                            `${roleLabel} (${c.spouseName.trim() || `của con thứ ${idx + 1}`})`
                          );
                          setChildren((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, spousePhoto: pick } : it))
                          );
                        }}
                        onRemove={() => {
                          if (c.spousePhoto) URL.revokeObjectURL(c.spousePhoto.previewUrl);
                          setChildren((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, spousePhoto: null } : it))
                          );
                        }}
                      />
                    </div>
                  )}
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

          {allPhotos.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 leading-relaxed">
              📷 Đã chọn <strong>{allPhotos.length} ảnh</strong> từ điện thoại. Trên điện thoại có thể
              bấm <strong>Gửi kèm ảnh qua Zalo</strong>, hoặc bấm <strong>Sao chép</strong> rồi mở
              Zalo <strong>{CONTACT_NAME} ({CONTACT_ZALO})</strong> dán chữ và gửi kèm các ảnh vừa chọn.
            </div>
          )}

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
        <div className="px-4 sm:px-5 py-3 bg-white border-t border-stone-200 space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            {onSubmitDirect && (
              <button
                type="button"
                disabled={submittingDirect}
                onClick={async () => {
                  if (!hoTen.trim()) {
                    showToast?.('Vui lòng điền ít nhất "Họ và tên Chủ hộ" trước khi gửi.', 'error');
                    return;
                  }
                  setSubmittingDirect(true);
                  try {
                    const payload: IntakeStructuredPayload = {
                      nguoiKhai,
                      sdtNguoiKhai,
                      tenBo,
                      boNgaySinh,
                      boNgayMat,
                      tenMe,
                      meNgaySinh,
                      meNgayMat,
                      doiThu,
                      chiNhanh,
                      hoTen,
                      gioiTinh,
                      trangThai,
                      namSinh,
                      namMat,
                      ngayGioAm,
                      noiAnTang,
                      ngheNghiep,
                      diaChi,
                      spouses: spouses.map(({ photo: _p, ...rest }) => rest),
                      children: children.map(({ photo: _p, spousePhoto: _sp, ...rest }) => rest),
                      ghiChuChung,
                    };
                    const ok = await onSubmitDirect(
                      payload,
                      summaryText,
                      allPhotos.map((p) => ({ label: p.label, file: p.file })),
                    );
                    if (ok) {
                      setSubmittedDirect(true);
                      window.setTimeout(() => setSubmittedDirect(false), 5000);
                    }
                  } finally {
                    setSubmittingDirect(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow disabled:opacity-50"
              >
                {submittedDirect ? <Check className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                {submittingDirect
                  ? 'Đang gửi phiếu & ảnh...'
                  : submittedDirect
                    ? 'Đã gửi thành công về cho Võ Song Toàn!'
                    : `Gửi trực tiếp về cho ${CONTACT_NAME}${allPhotos.length > 0 ? ` (${allPhotos.length} ảnh)` : ''}`}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopy()}
              className="px-4 py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Đã sao chép!' : 'Sao chép'}
            </button>

            <a
              href={CONTACT_ZALO_URL}
              target="_blank"
              rel="noreferrer"
              className="text-xs sm:text-sm font-bold text-sky-900 hover:text-sky-700 bg-sky-50 border border-sky-200 px-3 py-2 rounded-xl inline-flex items-center gap-1.5"
              title={`Mở Zalo nhắn cho ${CONTACT_NAME} (${CONTACT_ZALO})`}
            >
              <span>
                Sang Zalo gửi cho <strong>{CONTACT_NAME}</strong> — Zalo:{' '}
                <strong className="underline">{CONTACT_ZALO}</strong>
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {canShareFiles && allPhotos.length > 0 && (
                <button
                  type="button"
                  onClick={() => void handleShareWithPhotos()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" /> Gửi kèm {allPhotos.length} ảnh qua Zalo
                </button>
              )}
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Tải file (.txt)
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold cursor-pointer"
              >
                {showPreview ? 'Ẩn xem trước' : 'Xem trước'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="px-3 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-rose-50 text-stone-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                title="Xóa trắng để khai hộ mới"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Làm mới
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
