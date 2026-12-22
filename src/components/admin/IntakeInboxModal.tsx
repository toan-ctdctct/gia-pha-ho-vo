import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Inbox,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CloudIntakeSubmission,
  CompressedPhoto,
  IntakeStructuredPayload,
  ProposalEditPayload,
} from '../../lib/cloudSync';

type AnyIntakePayload = IntakeStructuredPayload | ProposalEditPayload;

interface IntakeInboxModalProps {
  open: boolean;
  submissions: CloudIntakeSubmission[];
  onApprove: (submission: CloudIntakeSubmission, payload: AnyIntakePayload) => Promise<void>;
  onReapplyAllApproved?: () => Promise<void>;
  onReject: (submission: CloudIntakeSubmission, note: string) => Promise<void>;
  onClose: () => void;
}

function parsePhotos(photosJson?: string): CompressedPhoto[] {
  if (!photosJson) return [];
  try {
    const parsed = JSON.parse(photosJson);
    return Array.isArray(parsed) ? (parsed as CompressedPhoto[]) : [];
  } catch {
    return [];
  }
}

function parsePayload(payloadJson: string): AnyIntakePayload | null {
  try {
    return JSON.parse(payloadJson) as AnyIntakePayload;
  } catch {
    return null;
  }
}

export const IntakeInboxModal: React.FC<IntakeInboxModalProps> = ({
  open,
  submissions,
  onApprove,
  onReapplyAllApproved,
  onReject,
  onClose,
}) => {
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<CompressedPhoto | null>(null);

  const pendingList = useMemo(
    () => submissions.filter((s) => s.status === 'pending'),
    [submissions],
  );
  const doneList = useMemo(
    () => submissions.filter((s) => s.status !== 'pending'),
    [submissions],
  );

  if (!open) return null;

  const visible = tab === 'pending' ? pendingList : doneList;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-5 backdrop-blur-[1px]">
      <div className="bg-[#fdfaf3] w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl border border-amber-900/25 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-red-900 via-red-800 to-amber-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Inbox className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base sm:text-lg font-bold">
                Hộp Duyệt Phiếu Khai &amp; Đề Xuất Sửa
              </h2>
              <p className="text-xs text-amber-100/90">
                Bấm Chấp nhận để tự động ghép vào cây phả đồ và cập nhật ngay lên điện thoại cả họ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 py-2.5 bg-white border-b border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('pending')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                tab === 'pending'
                  ? 'bg-red-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              ⏳ Chờ duyệt ({pendingList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('done')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer ${
                tab === 'done'
                  ? 'bg-red-800 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              ✅ Đã xử lý ({doneList.length})
            </button>
          </div>
          {tab === 'done' &&
            onReapplyAllApproved &&
            doneList.some((s) => s.status === 'approved') && (
              <button
                type="button"
                disabled={busyId !== null}
                onClick={async () => {
                  setBusyId('__ALL__');
                  try {
                    await onReapplyAllApproved();
                  } catch (err) {
                    window.alert(
                      `Không đồng bộ lại được: ${err instanceof Error ? err.message : 'Lỗi kết nối'}`,
                    );
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {busyId === '__ALL__'
                  ? 'Đang đồng bộ...'
                  : '⚡ Áp dụng lại TẤT CẢ phiếu đã duyệt vào phả đồ'}
              </button>
            )}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 text-xs">
          {visible.length === 0 ? (
            <div className="text-center py-12 text-stone-500 text-sm">
              {tab === 'pending'
                ? 'Hiện chưa có phiếu khai nào đang chờ duyệt.'
                : 'Chưa có phiếu nào đã xử lý.'}
            </div>
          ) : (
            visible.map((sub) => {
              const photos = parsePhotos(sub.photosJson);
              const payload = parsePayload(sub.payloadJson);
              const isBusy = busyId === sub.id;
              return (
                <div
                  key={sub.id}
                  className="bg-white rounded-xl border border-stone-200 p-4 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="font-extrabold text-sm text-red-900">
                        Hộ: {sub.hoTenChuHo}
                        {sub.tenBo ? ` — Bố đẻ: ${sub.tenBo}` : ''}
                      </div>
                      <div className="text-stone-600 mt-0.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(sub.createdAt).toLocaleString('vi-VN')}
                        </span>
                        {sub.nguoiKhai && <span>• Người gửi: {sub.nguoiKhai}</span>}
                        {sub.sdtNguoiKhai && <span>• SĐT: {sub.sdtNguoiKhai}</span>}
                        {sub.ownerEmail && <span>• ({sub.ownerEmail})</span>}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                        sub.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-900'
                          : sub.status === 'rejected'
                            ? 'bg-rose-100 text-rose-900'
                            : 'bg-amber-100 text-amber-950'
                      }`}
                    >
                      {sub.status === 'approved'
                        ? 'Đã chấp nhận'
                        : sub.status === 'rejected'
                          ? 'Đã từ chối'
                          : 'Chờ duyệt'}
                    </span>
                  </div>

                  <pre className="p-3 rounded-lg bg-stone-50 border border-stone-200 whitespace-pre-wrap font-sans text-xs text-stone-800 leading-relaxed max-h-56 overflow-y-auto">
                    {sub.summaryText}
                  </pre>

                  {photos.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="font-bold text-stone-700 inline-flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5" /> Ảnh đính kèm ({photos.length}) — bấm
                        vào ảnh để phóng to:
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {photos.map((p, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setZoomPhoto(p)}
                            className="group border border-stone-200 rounded-lg p-1 bg-stone-50 hover:border-red-400 cursor-pointer text-left"
                          >
                            <img
                              src={p.dataUrl}
                              alt={p.label}
                              className="w-16 h-16 object-cover rounded"
                            />
                            <div className="text-[10px] text-stone-700 max-w-[72px] truncate mt-0.5">
                              {p.label}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {sub.status === 'pending' && payload && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(sub.id);
                          try {
                            await onApprove(sub, payload);
                          } catch (err) {
                            window.alert(
                              `Không cập nhật được phiếu: ${err instanceof Error ? err.message : 'Lỗi kết nối Firestore'}`,
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isBusy ? 'Đang cập nhật...' : 'Chấp nhận & Đưa lên phả đồ'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          const reason = window.prompt('Lý do từ chối (có thể để trống):') ?? '';
                          setBusyId(sub.id);
                          try {
                            await onReject(sub, reason);
                          } catch (err) {
                            window.alert(
                              `Không từ chối được phiếu: ${err instanceof Error ? err.message : 'Lỗi kết nối'}`,
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-800 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" /> Từ chối
                      </button>
                    </div>
                  )}
                  {sub.status === 'approved' && payload && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-stone-100">
                      <span className="text-[11px] text-emerald-800">
                        {sub.reviewNote || 'Đã chấp nhận.'}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyId(sub.id);
                          try {
                            await onApprove(sub, payload);
                          } catch (err) {
                            window.alert(
                              `Không áp dụng lại được: ${err instanceof Error ? err.message : 'Lỗi kết nối'}`,
                            );
                          } finally {
                            setBusyId(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-900 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? 'Đang cập nhật...' : '↻ Áp dụng lại vào phả đồ'}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Photo Lightbox */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-[60] bg-black/80 flex flex-col items-center justify-center p-4"
          onClick={() => setZoomPhoto(null)}
        >
          <img
            src={zoomPhoto.dataUrl}
            alt={zoomPhoto.label}
            className="max-w-[92vw] max-h-[80vh] rounded-xl shadow-2xl border-2 border-white/30"
          />
          <div className="mt-2 text-white text-sm font-bold">{zoomPhoto.label}</div>
          <a
            href={zoomPhoto.dataUrl}
            download={zoomPhoto.fileName || 'anh-gia-pha.jpg'}
            onClick={(e) => e.stopPropagation()}
            className="mt-2 px-4 py-1.5 rounded-lg bg-amber-400 text-amber-950 font-bold text-xs"
          >
            Tải ảnh này về máy
          </a>
        </div>
      )}
    </div>
  );
};
