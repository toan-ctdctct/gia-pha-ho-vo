// Đóng gói bản Gia Phả Họ Võ Offline 100% thành 1 file HTML duy nhất (chạy cả khi mở file:// không cần mạng/server).
// Chạy: node scripts/build-singlefile.mjs
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const tmpDir = join(root, 'dist-single');
const outDir = join(root, 'dist-offline');
const outHtml = join(outDir, 'gia-pha-ho-vo-offline.html');

console.log('1/3 Đang build bản đơn tệp bằng Vite...');
execSync('npx vite build', {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, SINGLEFILE: '1' },
});

console.log('2/3 Đang nhúng CSS, JS, font cục bộ và ảnh giao diện/khung in...');
let html = readFileSync(join(tmpDir, 'index.html'), 'utf8');

function toDataUri(filePath, mime) {
  const b64 = readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

// Bỏ thẻ link manifest ngoài (không cần cho file://) và nhúng icon thành data URI
html = html.replace(/<link\s+rel="manifest"[^>]*>\s*/gi, '');
const icon192 = toDataUri(join(root, 'public/icon-192.png'), 'image/png');
html = html.replace(/href="\.\/icon-192\.png"/g, `href="${icon192}"`);

// Nhúng toàn bộ font cục bộ trong <style> của index.html thành data URI
html = html.replace(/url\(['"]\.\/fonts\/([^'"]+)['"]\)/g, (_m, fileName) => {
  const mime = fileName.endsWith('.woff2') ? 'font/woff2' : 'font/ttf';
  return `url('${toDataUri(join(root, 'public/fonts', fileName), mime)}')`;
});

// Nhúng ảnh banner & khung in 120x240 vào window.__INLINE_ASSETS__
const inlineAssets = {
  'images/ui-title-banner.png': toDataUri(join(root, 'public/images/ui-title-banner.png'), 'image/png'),
  'images/print-frame.webp': toDataUri(join(root, 'public/images/print-frame.webp'), 'image/webp'),
  'mau/mau-nhap-gia-pha-ho-vo.xlsx': toDataUri(
    join(root, 'public/mau/mau-nhap-gia-pha-ho-vo.xlsx'),
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ),
};
const inlineAssetsScript = `<script>window.__INLINE_ASSETS__=${JSON.stringify(inlineAssets)};</script>`;

// Nhúng CSS đã build (dùng hàm thay thế để không bị $& / $' làm hỏng mã CSS)
html = html.replace(
  /<link\s+rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/gi,
  (_m, cssRel) => {
    const css = readFileSync(join(tmpDir, cssRel), 'utf8');
    return `<style>${css.replace(/<\/style>/gi, '<\\/style>')}</style>`;
  }
);

// Nhúng JS đã build (dùng hàm thay thế để giữ nguyên mọi chuỗi $&, $', $$ trong mã JS nén)
const scriptMatches = [...html.matchAll(/<script\s+type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/gi)];
let bundledJs = '';
for (const m of scriptMatches) {
  bundledJs += readFileSync(join(tmpDir, m[1]), 'utf8') + '\n';
  html = html.replace(m[0], () => '');
}
// Bỏ modulepreload nếu còn
html = html.replace(/<link\s+rel="modulepreload"[^>]*>\s*/gi, '');

const safeJs = bundledJs.replace(/<\/script>/gi, '<\\/script>');
html = html.replace('</head>', () => `${inlineAssetsScript}\n</head>`);
html = html.replace('</body>', () => `<script type="module">\n${safeJs}\n</script>\n</body>`);

mkdirSync(outDir, { recursive: true });
writeFileSync(outHtml, html, 'utf8');
rmSync(tmpDir, { recursive: true, force: true });

const sizeMb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
console.log(`3/3 Hoàn tất: ${outHtml} (${sizeMb} MB)`);
