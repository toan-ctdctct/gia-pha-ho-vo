import React, { useMemo, useState } from 'react';
import {
  Baby,
  Bell,
  ChevronDown,
  ChevronUp,
  Flame,
  Megaphone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Member } from '../../types/genealogy';
import { daysLeftLabel, upcomingAnniversaries } from '../../utils/lunar';
import { formatSolarDateVi } from '../../utils/zaloGioMessage';
import type { AnnouncementType, CloudAnnouncement } from '../../lib/cloudSync';

interface FamilyNoticeBannerProps {
  members: Member[];
  announcements: CloudAnnouncement[];
  isAdmin: boolean;
  onSelectMember: (member: Member) => void;
  onCreateAnnouncement?: (input: {
    type: AnnouncementType;
    title: string;
    content: string;
    familyName?: string;
    eventDate?: string;
  }) => Promise<void>;
  onDeleteAnnouncement?: (id: string) => Promise<void>;
}

const TYPE_META: Record<
  AnnouncementType,
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  moi_sinh: {
    label: 'Tin vui — Mới sinh',
    badgeClass: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    icon: <Baby className="w-3.5 h-3.5 text-emerald-700" />,
  },
  moi_mat: {
    label: 'Tin buồn — Mới mất',
    badgeClass: 'bg-stone-200 text-stone-900 border-stone-400',
    icon: <Flame className="w-3.5 h-3.5 text-stone-700" />,
  },
  tin_ho: {
    label: 'Thông báo dòng họ',
    badgeClass: 'bg-amber-100 text-amber-950 border-amber-300',
    icon: <Megaphone className="w-3.5 h-3.5 text-amber-800" />,
  },
};

export const FamilyNoticeBanner: React.FC<FamilyNoticeBannerProps> = ({
  members,
  announcements,
  isAdmin,
  onSelectMember,
  onCreateAnnouncement,
  onDeleteAnnouncement,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formType, setFormType] = useState<AnnouncementType>('moi_sinh');
  const [formTitle, setFormTitle] = useState('');
  const [formFamily, setFormFamily] = useState('');
  const [formDate, setFormDate] = useState('');
  const [formContent, setFormContent] = useState('');
  const [busy, setBusy] = useState(false);

  // Tính toàn bộ giỗ trong 90 ngày (3 tháng) tới từ thời điểm mở app, chia đúng 4 mốc:
  // 1 ngày (0..1), 1 tuần (2..7), 1 tháng (8..30), 3 tháng (31..90).
  const gioBuckets = useMemo(() => {
    const all90 = upcomingAnniversaries(members, 90);
    return {
      total: all90.length,
      within1Day: all90.filter((x) => x.daysLeft <= 1),
      within1Week: all90.filter((x) => x.daysLeft >= 2 && x.daysLeft <= 7),
      within1Month: all90.filter((x) => x.daysLeft >= 8 && x.daysLeft <= 30),
      within3Months: all90.filter((x) => x.daysLeft >= 31 && x.daysLeft <= 90),
      nearest: all90[0] ?? null,
    };
  }, [members]);

  const latestNews = announcements[0] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onCreateAnnouncement || !formTitle.trim() || !formContent.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateAnnouncement({
        type: formType,
        title: formTitle.trim(),
        content: formContent.trim(),
        familyName: formFamily.trim(),
        eventDate: formDate.trim(),
      });
      setFormTitle('');
      setFormFamily('');
      setFormDate('');
      setFormContent('');
      setShowCreateForm(false);
    } finally {
      setBusy(false);
    }
  };

  if (gioBuckets.total === 0 && announcements.length === 0 && !isAdmin) {
    return null;
  }

  return (
    <div className="bg-amber-50/95 border-b border-amber-300/80 text-stone-900 shrink-0 z-20">
      {/* Compact Always-Visible Summary Strip */}
      <div className="px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-800 text-amber-100 font-bold shrink-0">
            <Bell className="w-3 h-3" />
            Thông báo ({announcements.length + gioBuckets.total})
          </span>

          <span className="truncate text-stone-800 font-medium">
            {latestNews ? (
              <>
                <strong className="text-red-900">[{TYPE_META[latestNews.type].label}]</strong>{' '}
                {latestNews.title}
                {gioBuckets.nearest ? ' • ' : ''}
              </>
            ) : null}
            {gioBuckets.nearest ? (
              <>
                🕯️ Giỗ tới: <strong>{gioBuckets.nearest.member.ho_ten}</strong> (
                {gioBuckets.nearest.lunarText} ÂL —{' '}
                <span className="text-red-800 font-bold">
                  {daysLeftLabel(gioBuckets.nearest.daysLeft)}
                </span>
                )
              </>
            ) : !latestNews ? (
              'Bấm để xem lịch giỗ 3 tháng tới & thông báo dòng họ'
            ) : null}
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setExpanded(true);
                setShowCreateForm((v) => !v);
              }}
              className="px-2.5 py-1 rounded-lg bg-red-800 hover:bg-red-900 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Đăng tin Mới sinh / Mới mất
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="px-2 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer"
          >
            {expanded ? (
              <>
                Thu gọn <ChevronUp className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                Chi tiết <ChevronDown className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expanded Notice Board + 4-Milestone Anniversaries */}
      {expanded && (
        <div className="px-3 sm:px-5 pb-3 pt-1 max-h-[60vh] overflow-y-auto space-y-3 border-t border-amber-200/80 bg-[#fdfaf3]">
          {/* Admin Create Announcement Form */}
          {isAdmin && showCreateForm && (
            <form
              onSubmit={handleSubmit}
              className="p-3.5 rounded-xl bg-white border border-red-200 shadow-xs space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-red-900 text-sm">
                  📢 Đăng thông báo tới toàn thể dòng họ
                </span>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="p-1 rounded hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as AnnouncementType)}
                  className="px-2.5 py-2 rounded-lg border border-stone-300 bg-white font-semibold"
                >
                  <option value="moi_sinh">👶 Tin vui — Mới sinh</option>
                  <option value="moi_mat">🕯️ Tin buồn — Mới mất</option>
                  <option value="tin_ho">📢 Thông báo dòng họ</option>
                </select>
                <input
                  type="text"
                  value={formFamily}
                  onChange={(e) => setFormFamily(e.target.value)}
                  placeholder="Gia đình / Chi (VD: Nhà anh Võ Văn Minh)"
                  className="px-2.5 py-2 rounded-lg border border-stone-300"
                />
                <input
                  type="text"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  placeholder="Ngày sự kiện (VD: 19/12/2026)"
                  className="px-2.5 py-2 rounded-lg border border-stone-300"
                />
              </div>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="Tiêu đề ngắn (VD: Gia đình anh Võ Văn Minh mới sinh cháu trai)"
                className="w-full px-2.5 py-2 rounded-lg border border-stone-300"
              />
              <textarea
                required
                rows={2}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                placeholder="Nội dung chi tiết gửi con cháu trong họ..."
                className="w-full px-2.5 py-2 rounded-lg border border-stone-300"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-xl bg-red-800 hover:bg-red-900 text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Đang đăng...' : 'Đăng thông báo ngay'}
              </button>
            </form>
          )}

          {/* Section 1: Family Announcements (Mới sinh / Mới mất / Tin họ) */}
          <div className="space-y-1.5">
            <div className="font-bold text-xs text-red-900 uppercase tracking-wide">
              📢 Tin tức dòng họ (Mới sinh • Mới mất • Việc họ)
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-stone-500 italic">
                Chưa có thông báo mới sinh / mới mất nào.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {announcements.slice(0, 8).map((a) => {
                  const meta = TYPE_META[a.type];
                  return (
                    <div
                      key={a.id}
                      className="p-3 rounded-xl bg-white border border-stone-200 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${meta.badgeClass}`}
                        >
                          {meta.icon}
                          {meta.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {a.eventDate && (
                            <span className="text-[11px] text-stone-500">{a.eventDate}</span>
                          )}
                          {isAdmin && onDeleteAnnouncement && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Xóa thông báo này?')) {
                                  void onDeleteAnnouncement(a.id);
                                }
                              }}
                              className="p-1 text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                              title="Xóa thông báo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="font-bold text-stone-900">{a.title}</div>
                      {a.familyName && (
                        <div className="text-[11px] font-semibold text-amber-900">
                          Gia đình: {a.familyName}
                        </div>
                      )}
                      <p className="text-stone-700 leading-relaxed whitespace-pre-line">
                        {a.content}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Upcoming Anniversaries across 4 Milestones (1 ngày / 1 tuần / 1 tháng / 3 tháng) */}
          <div className="space-y-2">
            <div className="font-bold text-xs text-red-900 uppercase tracking-wide">
              🕯️ Lịch giỗ sắp tới tính từ hôm nay (4 mốc: 1 ngày • 1 tuần • 1 tháng • 3 tháng)
            </div>
            {gioBuckets.total === 0 ? (
              <p className="text-xs text-stone-500 italic">
                Không có ngày giỗ nào trong 3 tháng (90 ngày) tới.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {[
                  {
                    key: '1d',
                    title: '🔴 Trước 1 ngày (Hôm nay / Ngày mai)',
                    border: 'border-rose-300 bg-rose-50/70',
                    items: gioBuckets.within1Day,
                  },
                  {
                    key: '1w',
                    title: '🟠 Trong 1 tuần tới (2 – 7 ngày)',
                    border: 'border-orange-300 bg-orange-50/70',
                    items: gioBuckets.within1Week,
                  },
                  {
                    key: '1m',
                    title: '🟡 Trong 1 tháng tới (8 – 30 ngày)',
                    border: 'border-amber-300 bg-amber-50/70',
                    items: gioBuckets.within1Month,
                  },
                  {
                    key: '3m',
                    title: '🔵 Trong 3 tháng tới (31 – 90 ngày)',
                    border: 'border-sky-300 bg-sky-50/70',
                    items: gioBuckets.within3Months,
                  },
                ].map((group) => (
                  <div key={group.key} className={`rounded-xl border p-2.5 space-y-1.5 ${group.border}`}>
                    <div className="font-bold text-stone-900 flex items-center justify-between">
                      <span>{group.title}</span>
                      <span className="px-1.5 py-0.5 rounded-full bg-white/80 text-[11px]">
                        {group.items.length}
                      </span>
                    </div>
                    {group.items.length === 0 ? (
                      <div className="text-[11px] text-stone-500">Không có ngày giỗ ở mốc này</div>
                    ) : (
                      <ul className="space-y-1">
                        {group.items.map((it) => (
                          <li key={it.member.id}>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectMember(it.member);
                                setExpanded(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100/70 border border-stone-200/80 flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-stone-900 truncate">
                                  {it.member.ho_ten}{' '}
                                  <span className="font-normal text-stone-500">
                                    (Đời {it.member.doi})
                                  </span>
                                </div>
                                <div className="text-[11px] text-stone-600">
                                  Giỗ <strong>{it.lunarText} ÂL</strong> •{' '}
                                  {formatSolarDateVi(it.solarDate)}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-900 font-bold text-[11px] shrink-0">
                                {daysLeftLabel(it.daysLeft)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
