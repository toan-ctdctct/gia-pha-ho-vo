import { Member } from '../types/genealogy';
import { daysLeftLabel, upcomingAnniversaries, type UpcomingAnniversary } from './lunar';

const WEEKDAYS_VI = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatSolarDateVi(d: Date): string {
  const wd = WEEKDAYS_VI[d.getDay()] ?? '';
  return `${wd}, ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

export function buildZaloGioMessage(
  members: Member[],
  withinDays: number,
  tenHo = 'VÕ',
  today: Date = new Date(),
): { text: string; items: UpcomingAnniversary<Member>[] } {
  const items = upcomingAnniversaries(members, withinDays, today);
  const clan = tenHo.trim() ? `HỌ ${tenHo.trim().toLocaleUpperCase('vi-VN')}` : 'DÒNG TỘC';

  if (items.length === 0) {
    return {
      items,
      text: `🕯️ LỊCH GIỖ ${clan} (${withinDays} ngày tới)\nHiện không có ngày giỗ nào trong ${withinDays} ngày tới.`,
    };
  }

  const lines: string[] = [
    `🕯️ THÔNG BÁO LỊCH GIỖ ${clan} (${withinDays} ngày tới)`,
    '',
  ];

  items.forEach((it, idx) => {
    const m = it.member;
    const [ld, lm] = it.lunarText.split('/');
    const lunarPadded = `${pad2(Number(ld))}/${pad2(Number(lm))}`;
    const solarText = formatSolarDateVi(it.solarDate);
    const countdown = daysLeftLabel(it.daysLeft);
    lines.push(
      `${idx + 1}. ${m.ho_ten} (Đời ${m.doi}) — Giỗ ${lunarPadded} ÂL`,
      `   • Ngày dương: ${solarText} (${countdown})`,
    );
  });

  lines.push(
    '',
    'Kính báo con cháu trong họ sắp xếp thời gian về thắp hương tưởng nhớ tiên tổ. 🙏',
  );

  return { items, text: lines.join('\n') };
}
