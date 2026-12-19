import React, { useState } from 'react';
import { ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';
import type { CloudCoAdmin } from '../../lib/cloudSync';
import { PRIMARY_ADMIN_EMAIL } from '../../lib/firebase';

interface CoAdminsModalProps {
  open: boolean;
  coAdmins: CloudCoAdmin[];
  onClose: () => void;
  onAddCoAdmin: (email: string, displayName: string) => Promise<void>;
  onRemoveCoAdmin: (email: string) => Promise<void>;
}

export const CoAdminsModal: React.FC<CoAdminsModalProps> = ({
  open,
  coAdmins,
  onClose,
  onAddCoAdmin,
  onRemoveCoAdmin,
}) => {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Vui lòng nhập đúng địa chỉ Gmail (ví dụ: ten@gmail.com).');
      return;
    }
    setBusy(true);
    try {
      await onAddCoAdmin(trimmedEmail, displayName.trim());
      setEmail('');
      setDisplayName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thêm được đồng quản trị.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (targetEmail: string) => {
    if (!window.confirm(`Gỡ quyền đồng quản trị của ${targetEmail}?`)) return;
    setBusy(true);
    try {
      await onRemoveCoAdmin(targetEmail);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-3">
      <div className="bg-[#fffdf8] border-2 border-amber-400 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-4 py-3 bg-gradient-to-r from-red-950 via-red-900 to-red-950 text-amber-100 flex items-center justify-between border-b border-amber-500/50">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-extrabold text-sm sm:text-base">
                Quản lý Gmail Đồng quản trị
              </h2>
              <p className="text-[11px] text-amber-200/80">
                Chia sẻ quyền duyệt phiếu, cập nhật phả đồ & đăng thông báo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-100 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-sm">
          {/* Chủ sở hữu chính */}
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-amber-950">
                Chủ sở hữu chính (Toàn quyền)
              </div>
              <div className="text-xs text-stone-700 font-semibold break-all">
                {PRIMARY_ADMIN_EMAIL}
              </div>
              <p className="text-[11px] text-stone-600 mt-1">
                Chỉ tài khoản này mới có quyền thêm hoặc gỡ Gmail đồng quản trị.
              </p>
            </div>
          </div>

          {/* Form thêm Gmail đồng quản trị */}
          <form
            onSubmit={handleSubmit}
            className="p-3.5 rounded-xl bg-white border border-stone-200 space-y-2.5 shadow-2xs"
          >
            <div className="text-xs font-extrabold text-stone-800 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4 text-emerald-700" />
              Cấp quyền cho địa chỉ Gmail mới
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Địa chỉ Gmail (vd: nguoithan@gmail.com)"
                className="px-3 py-2 rounded-lg border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
                required
              />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Họ tên / Vai trò (vd: Võ Văn A - Chi 2)"
                className="px-3 py-2 rounded-lg border border-stone-300 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
            {error && (
              <div className="text-xs text-rose-700 font-semibold bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
                {error}
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {busy ? 'Đang lưu...' : '+ Cấp quyền đồng quản trị'}
            </button>
          </form>

          {/* Danh sách đồng quản trị */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-stone-700">
              Danh sách đang được cấp quyền ({coAdmins.length})
            </div>
            {coAdmins.length === 0 ? (
              <div className="p-4 rounded-xl bg-stone-50 border border-dashed border-stone-300 text-center text-xs text-stone-500">
                Chưa có Gmail đồng quản trị nào. Nhập địa chỉ Gmail ở trên để chia sẻ quyền quản lý gia phả cho người thân.
              </div>
            ) : (
              <div className="space-y-2">
                {coAdmins.map((item) => (
                  <div
                    key={item.email}
                    className="p-3 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-stone-900 truncate">
                        {item.displayName || item.email}
                      </div>
                      <div className="text-[11px] text-stone-600 break-all">
                        {item.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRemove(item.email)}
                      className="shrink-0 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      title="Thu hồi quyền quản trị"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Gỡ quyền
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-[11px] text-sky-900 leading-relaxed">
            <strong>Cách người được cấp quyền sử dụng:</strong> Chỉ cần mở link{' '}
            <span className="font-bold">gia-pha-ho-vo.cloud.run</span>, bấm{' '}
            <strong>Cập nhật thành viên → Đăng nhập bằng Google</strong> bằng đúng Gmail đã thêm ở trên là tự động có quyền duyệt phiếu, thêm/sửa thành viên và đăng tin dòng họ.
          </div>
        </div>
      </div>
    </div>
  );
};
