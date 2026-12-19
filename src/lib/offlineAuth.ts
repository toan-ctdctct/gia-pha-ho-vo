import type { UserRole } from '../types/genealogy';

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {};
const offlineMemberPass = (env.VITE_OFFLINE_MEMBER_PASS ?? '').trim();
const offlineAdminPass = (env.VITE_OFFLINE_ADMIN_PASS ?? '').trim();
const offlineDefaultRoleEnv = (env.VITE_OFFLINE_DEFAULT_ROLE ?? '').trim().toLowerCase();

/** Có đặt mật khẩu bảo vệ cho bản Offline hay không. */
export const hasOfflineMemberLock = Boolean(offlineMemberPass);
export const hasOfflineAdminLock = Boolean(offlineAdminPass);

/**
 * Vai trò khởi tạo khi chạy Offline-first (không cấu hình Supabase):
 * - Nếu đặt VITE_OFFLINE_MEMBER_PASS: khóa mặc định ('guest') cho tới khi nhập mật khẩu.
 * - Nếu đặt VITE_OFFLINE_DEFAULT_ROLE=member hoặc đặt VITE_OFFLINE_ADMIN_PASS: vào thẳng 'member'.
 * - Mặc định bản mẫu Offline mở sẵn: vào thẳng 'admin' để người dùng xem, chỉnh sửa và xuất/nhập ngay.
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
  if (offlineMemberPass) return 'guest';
  if (offlineDefaultRoleEnv === 'guest') return 'guest';
  if (offlineDefaultRoleEnv === 'member' || offlineAdminPass) return 'member';
  return 'admin';
}

/**
 * Xác thực mật khẩu cục bộ cho bản Offline-first (không dùng Supabase).
 * - Nếu đã đặt VITE_OFFLINE_MEMBER_PASS / VITE_OFFLINE_ADMIN_PASS: so khớp đúng mật khẩu đó.
 * - Nếu chưa đặt biến môi trường: chấp nhận mật khẩu mẫu nhẹ ('hovo' -> member, 'adminhovo' -> admin)
 *   hoặc người dùng có thể dùng nút chuyển nhanh chế độ Offline trong hộp phân quyền.
 */
export function matchOfflinePassword(password: string, asAdmin?: boolean): UserRole | null {
  const pw = password.trim();
  if (!pw) return null;

  const effectiveAdminPass = offlineAdminPass || 'adminhovo';
  const effectiveMemberPass = offlineMemberPass || 'hovo';

  if (asAdmin) {
    return pw === effectiveAdminPass ? 'admin' : null;
  }
  if (pw === effectiveMemberPass && effectiveMemberPass !== effectiveAdminPass) {
    return 'member';
  }
  if (pw === effectiveAdminPass) {
    return 'admin';
  }
  if (pw === effectiveMemberPass) {
    return 'member';
  }
  return null;
}

export function verifyOfflineAdminPassword(password?: string): boolean {
  if (!offlineAdminPass) return true;
  return (password ?? '').trim() === offlineAdminPass;
}

/** Hash FNV-1a gọn nhẹ để nhận biết khi file CSV đóng gói có phiên bản dữ liệu mới. */
export function hashText(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
