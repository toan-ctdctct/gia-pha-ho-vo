import type { UserRole } from '../types/genealogy';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const offlineMemberPass = (env.VITE_OFFLINE_MEMBER_PASS ?? '').trim();
const offlineAdminPass = (env.VITE_OFFLINE_ADMIN_PASS ?? '').trim();
const offlineDefaultRoleEnv = (env.VITE_OFFLINE_DEFAULT_ROLE ?? '').trim().toLowerCase();

/** Hash FNV-1a gọn nhẹ dùng cho kiểm tra phiên bản CSV và mật khẩu cập nhật cục bộ. */
export function hashText(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

// Mã băm mật khẩu mặc định nút "Cập nhật thành viên" (chuẩn hóa chữ hoa tiếng Việt + bỏ khoảng trắng thừa).
const DEFAULT_ADMIN_PASS_HASH = '1k2jwdk';

function normalizePass(input: string): string {
  return input.trim().replace(/\s+/g, ' ').toLocaleUpperCase('vi-VN');
}

/** Có đặt mật khẩu khóa xem cho bản Offline hay không. */
export const hasOfflineMemberLock = Boolean(offlineMemberPass);
/** Luôn yêu cầu mật khẩu khi bấm nút "Cập nhật thành viên" để tránh tùy tiện sửa dữ liệu. */
export const hasOfflineAdminLock = true;

/**
 * Vai trò khởi tạo khi chạy Offline-first (không cấu hình Supabase):
 * - Nếu đặt VITE_OFFLINE_MEMBER_PASS: khóa mặc định ('guest') cho tới khi nhập mật khẩu.
 * - Mặc định mọi người mở app vào thẳng chế độ Thành viên ('member' — Chỉ xem & tra cứu).
 * - Muốn cập nhật thành viên phải bấm nút "Cập nhật thành viên" và nhập đúng mật khẩu.
 */
export function getInitialOfflineRole(roleStorageKey: string): UserRole {
  try {
    const saved = sessionStorage.getItem(roleStorageKey);
    if (saved === 'admin' || saved === 'member' || saved === 'guest') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  if (offlineMemberPass || offlineDefaultRoleEnv === 'guest') return 'guest';
  if (offlineDefaultRoleEnv === 'admin') return 'admin';
  return 'member';
}

function isOfflineAdminPasswordMatch(password: string): boolean {
  const trimmed = password.trim();
  if (!trimmed) return false;
  if (offlineAdminPass) {
    return trimmed === offlineAdminPass;
  }
  return hashText(normalizePass(trimmed)) === DEFAULT_ADMIN_PASS_HASH;
}

/**
 * Xác thực mật khẩu cục bộ cho bản Offline-first (không dùng Supabase).
 */
export function matchOfflinePassword(password: string, asAdmin?: boolean): UserRole | null {
  const pw = password.trim();
  if (!pw) return null;

  if (isOfflineAdminPasswordMatch(pw)) {
    return 'admin';
  }
  if (!asAdmin && offlineMemberPass && pw === offlineMemberPass) {
    return 'member';
  }
  return null;
}

export function verifyOfflineAdminPassword(password?: string): boolean {
  return isOfflineAdminPasswordMatch(password ?? '');
}
