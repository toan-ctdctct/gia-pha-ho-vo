import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Tự động tạo dist/sw.js chứa danh sách đầy đủ mọi tệp JS/CSS/font/ảnh đã build
 * kèm mã băm phiên bản để ứng dụng PWA chạy Offline 100% trên iPhone/Android/PC.
 */
function offlinePrecachePlugin(): Plugin {
  return {
    name: 'offline-precache-sw',
    apply: 'build',
    closeBundle() {
      const distDir = join(process.cwd(), 'dist');
      const files: string[] = [];

      function walk(dir: string) {
        for (const entry of readdirSync(dir)) {
          const full = join(dir, entry);
          const st = statSync(full);
          if (st.isDirectory()) {
            walk(full);
          } else {
            const rel = relative(distDir, full).replace(/\\/g, '/');
            if (rel === 'sw.js' || rel === '_redirects' || rel.endsWith('.map')) continue;
            files.push(`./${rel}`);
          }
        }
      }

      walk(distDir);
      files.sort();

      const hash = createHash('sha256');
      for (const rel of files) {
        hash.update(rel);
        hash.update(readFileSync(join(distDir, rel.slice(2))));
      }
      const cacheName = `gia-pha-ho-vo-${hash.digest('hex').slice(0, 10)}`;
      const precacheUrls = ['./', ...files];

      const swSource = `// Tự động sinh lúc build — Gia Phả Dòng Tộc Họ Võ (Offline-first PWA)
const CACHE_NAME = ${JSON.stringify(cacheName)};
const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.hostname.includes('supabase') || url.hostname.includes('supabase.in')) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', clone));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./')))
    );
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(request, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((res) => {
          if (res && res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return res;
        });
      })
    );
  }
});
`;
      writeFileSync(join(distDir, 'sw.js'), swSource, 'utf8');
    },
  };
}

const isSingleFile = process.env.SINGLEFILE === '1';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), ...(isSingleFile ? [] : [offlinePrecachePlugin()])],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    outDir: isSingleFile ? 'dist-single' : 'dist',
    assetsInlineLimit: isSingleFile ? 100_000_000 : 4096,
    cssCodeSplit: !isSingleFile,
    rollupOptions: isSingleFile
      ? {
          output: {
            inlineDynamicImports: true,
          },
        }
      : {
          output: {
            manualChunks: {
              'vendor-react': ['react', 'react-dom'],
              'vendor-supabase': ['@supabase/supabase-js'],
              'vendor-icons': ['lucide-react'],
            },
          },
        },
  },
});
