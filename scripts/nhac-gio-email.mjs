// Script nhắc giỗ tự động hằng ngày (chạy trên GitHub Actions 07:00 sáng giờ VN, miễn phí 100%).
// Đọc data/gia-pha-mau.csv, quy đổi Âm → Dương lịch, nếu có ngày giỗ trùng mốc nhắc (mặc định: đúng ngày, trước 3 ngày, trước 7 ngày)
// thì gửi Email qua Resend API (kèm sẵn đoạn tin nhắn để chuyển tiếp sang nhóm Zalo Họ Võ).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { daysLeftLabel, upcomingAnniversaries } from '../src/utils/lunar.ts';

const WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const pad2 = (n) => String(n).padStart(2, '0');

function parseCSV(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c !== ''));
}

function todayInVietnam() {
  const nowUtc = new Date();
  const vnMs = nowUtc.getTime() + 7 * 3600 * 1000;
  const vn = new Date(vnMs);
  return new Date(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate());
}

function formatSolarVi(d) {
  const wd = WEEKDAYS_VI[d.getDay()] ?? '';
  return `${wd}, ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
}

const csvPath = resolve(process.cwd(), 'data/gia-pha-mau.csv');
const raw = readFileSync(csvPath, 'utf8');
const rows = parseCSV(raw);
const headers = rows[0] ?? [];
const members = rows.slice(1).map((cells) => {
  const obj = {};
  headers.forEach((h, i) => {
    obj[h] = (cells[i] ?? '').trim();
  });
  return obj;
});

const rawDays = (process.env.REMINDER_DAYS_LIST || '0,3,7')
  .split(',')
  .map((x) => Number(x.trim()))
  .filter((n) => Number.isInteger(n) && n >= 0 && n <= 60);
const triggerDays = new Set(rawDays.length > 0 ? rawDays : [0, 3, 7]);
const maxDay = Math.max(...triggerDays);
const tenHo = (process.env.TEN_HO || 'VÕ').trim().toUpperCase();
const forceTest = process.env.FORCE_PREVIEW === '1';

const today = todayInVietnam();
const allUpcoming = upcomingAnniversaries(members, forceTest ? 60 : maxDay, today);
const matched = forceTest ? allUpcoming : allUpcoming.filter((it) => triggerDays.has(it.daysLeft));

console.log(
  `Ngày kiểm tra (VN): ${formatSolarVi(today)} | Tổng thành viên: ${members.length} | Mốc nhắc: [${[...triggerDays].join(', ')}] ngày | Khớp: ${matched.length} giỗ.`,
);

if (matched.length === 0) {
  console.log('Hôm nay không có ngày giỗ nào đúng mốc nhắc.');
  process.exit(0);
}

const zaloLines = [
  `🕯️ THÔNG BÁO LỊCH GIỖ HỌ ${tenHo}`,
  '',
  ...matched.flatMap((it, idx) => {
    const [ld, lm] = it.lunarText.split('/');
    return [
      `${idx + 1}. ${it.member.ho_ten} (Đời ${it.member.doi}) — Giỗ ${pad2(Number(ld))}/${pad2(Number(lm))} ÂL`,
      `   • Ngày dương: ${formatSolarVi(it.solarDate)} (${daysLeftLabel(it.daysLeft)})`,
    ];
  }),
  '',
  'Kính báo con cháu trong họ sắp xếp thời gian về thắp hương tưởng nhớ tiên tổ. 🙏',
];
const zaloText = zaloLines.join('\n');

const apiKey = (process.env.RESEND_API_KEY || '').trim();
const toRaw = (process.env.REMINDER_TO_EMAIL || '').trim();
const fromEmail = (process.env.REMINDER_FROM_EMAIL || 'Gia Pha Ho Vo <onboarding@resend.dev>').trim();

if (!apiKey || !toRaw) {
  console.log('Chưa cấu hình RESEND_API_KEY hoặc REMINDER_TO_EMAIL trong GitHub Secrets — chỉ in xem trước:');
  console.log('---');
  console.log(zaloText);
  console.log('---');
  process.exit(0);
}

const toList = toRaw
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const subject = `[Gia Phả Họ ${tenHo}] Nhắc ${matched.length} ngày giỗ sắp tới (${formatSolarVi(today)})`;
const html = `
  <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1c1917; max-width: 640px;">
    <h2 style="color: #991b1b; margin-bottom: 8px;">🕯️ Nhắc Lịch Giỗ Dòng Tộc Họ ${tenHo}</h2>
    <p>Hôm nay là <strong>${formatSolarVi(today)}</strong>. Dưới đây là các ngày giỗ sắp tới trong dòng họ:</p>
    <ul>
      ${matched
        .map((it) => {
          const [ld, lm] = it.lunarText.split('/');
          return `<li><strong>${it.member.ho_ten}</strong> (Đời ${it.member.doi}) — Giỗ <strong>${pad2(Number(ld))}/${pad2(Number(lm))} ÂL</strong> → ${formatSolarVi(it.solarDate)} (<em>${daysLeftLabel(it.daysLeft)}</em>)</li>`;
        })
        .join('')}
    </ul>
    <hr style="border: none; border-top: 1px solid #e7e5e4; margin: 16px 0;" />
    <p style="font-weight: bold; color: #0369a1; margin-bottom: 6px;">💬 Mẫu tin sẵn để sao chép gửi nhóm Zalo Họ ${tenHo}:</p>
    <pre style="background: #f0f9ff; border: 1px solid #bae6fd; border-radius: 8px; padding: 12px; white-space: pre-wrap; font-family: Arial, sans-serif; font-size: 14px;">${zaloText}</pre>
  </div>
`;

const res = await fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    from: fromEmail,
    to: toList,
    subject,
    text: zaloText,
    html,
  }),
});

if (!res.ok) {
  const body = await res.text();
  console.error(`Gửi email thất bại (HTTP ${res.status}):`, body);
  process.exit(1);
}

const data = await res.json();
console.log(`Đã gửi email nhắc giỗ thành công tới ${toList.join(', ')} (id: ${data.id ?? 'ok'}).`);
