import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { AppSettings, Member } from '../types/genealogy';
import {
  db,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from './firebase';

export type AnnouncementType = 'moi_sinh' | 'moi_mat' | 'tin_ho';

export interface CloudAnnouncement {
  id: string;
  type: AnnouncementType;
  title: string;
  content: string;
  familyName?: string;
  eventDate?: string;
  createdAt: string;
  createdBy: string;
}

export interface CompressedPhoto {
  label: string;
  fileName: string;
  dataUrl: string;
}

export interface IntakeStructuredPayload {
  nguoiKhai: string;
  sdtNguoiKhai: string;
  tenBo: string;
  boNgaySinh: string;
  boNgayMat: string;
  tenMe: string;
  meNgaySinh: string;
  meNgayMat: string;
  doiThu: string;
  chiNhanh: string;
  hoTen: string;
  gioiTinh: 'Nam' | 'Nữ';
  trangThai: 'con_song' | 'da_mat';
  namSinh: string;
  namMat: string;
  ngayGioAm: string;
  noiAnTang: string;
  ngheNghiep: string;
  diaChi: string;
  spouses: Array<{
    hoTen: string;
    namSinh: string;
    trangThai: 'con_song' | 'da_mat';
    namMat: string;
    ngayGioAm: string;
    ghiChu: string;
  }>;
  children: Array<{
    hoTen: string;
    gioiTinh: 'Nam' | 'Nữ';
    namSinh: string;
    trangThai: 'con_song' | 'da_mat';
    ngayGioAm: string;
    voChongVaGhiChu: string;
    hasSpouse: boolean;
    spouseName: string;
    spouseBirth: string;
    spouseStatus: 'con_song' | 'da_mat';
    spouseGioAm: string;
    spouseNote: string;
  }>;
  ghiChuChung: string;
}

export interface CloudIntakeSubmission {
  id: string;
  ownerId: string;
  ownerEmail?: string;
  status: 'pending' | 'approved' | 'rejected';
  nguoiKhai?: string;
  sdtNguoiKhai?: string;
  hoTenChuHo: string;
  tenBo?: string;
  summaryText: string;
  payloadJson: string;
  photosJson?: string;
  photoCount: number;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNote?: string;
}

export interface CloudFamilyState {
  members: Member[];
  settings: Partial<AppSettings>;
  updatedAt: string;
  updatedBy: string;
}

export interface CloudCoAdmin {
  email: string;
  displayName: string;
  addedAt: string;
  addedBy: string;
}

/** Kiểm tra có phải Chủ sở hữu chính (Võ Song Toàn) không. */
export function isPrimaryAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.email &&
      user.emailVerified &&
      user.email.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase(),
  );
}

/** Kiểm tra tài khoản Google hiện tại có quyền Quản trị (Võ Song Toàn hoặc Gmail đồng quản trị). */
export async function checkIsCloudAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.email || !user.emailVerified) return false;
  if (isPrimaryAdminUser(user)) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.email.toLowerCase()));
    return snap.exists();
  } catch {
    return false;
  }
}

/** Lắng nghe danh sách Gmail đồng quản trị (chỉ Chủ sở hữu chính có quyền list). */
export function subscribeCoAdmins(onData: (admins: CloudCoAdmin[]) => void): Unsubscribe {
  const q = query(collection(db, 'admins'), orderBy('addedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudCoAdmin[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          email: String(data.email ?? d.id).toLowerCase(),
          displayName: String(data.displayName ?? ''),
          addedAt: String(data.addedAt ?? ''),
          addedBy: String(data.addedBy ?? ''),
        };
      });
      onData(items);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'admins');
    },
  );
}

/** Thêm hoặc cập nhật 1 Gmail đồng quản trị (chỉ Chủ sở hữu chính). */
export async function addCoAdmin(input: {
  email: string;
  displayName: string;
  addedBy: string;
}): Promise<void> {
  const normalizedEmail = input.email.trim().toLowerCase();
  if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(normalizedEmail)) {
    throw new Error('Địa chỉ Gmail không hợp lệ.');
  }
  if (normalizedEmail === PRIMARY_ADMIN_EMAIL.toLowerCase()) {
    throw new Error('Đây đã là tài khoản Chủ sở hữu chính.');
  }
  const cleanName = input.displayName.trim() || normalizedEmail.split('@')[0];
  try {
    await setDoc(doc(db, 'admins', normalizedEmail), {
      email: normalizedEmail,
      displayName: cleanName.slice(0, 120),
      addedAt: new Date().toISOString(),
      addedBy: input.addedBy.trim().toLowerCase(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `admins/${normalizedEmail}`);
  }
}

/** Gỡ quyền đồng quản trị của 1 Gmail (chỉ Chủ sở hữu chính). */
export async function removeCoAdmin(email: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'admins', normalizedEmail));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `admins/${normalizedEmail}`);
  }
}

/** Nén ảnh từ điện thoại sang JPEG nhẹ (max 480px, ~30–50KB) để gửi thẳng kèm phiếu lên Firestore. */
export async function compressImageToDataUrl(
  file: File,
  maxDim = 480,
  quality = 0.72,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải ảnh hợp lệ.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ nén ảnh.'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Lắng nghe bản gia phả chính thức trên Firestore theo thời gian thực. */
export function subscribeFamilyState(
  onUpdate: (state: CloudFamilyState | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const ref = doc(db, 'family_state', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      try {
        const parsed = JSON.parse(String(d.membersJson ?? '[]'));
        if (!Array.isArray(parsed)) {
          onUpdate(null);
          return;
        }
        onUpdate({
          members: parsed as Member[],
          settings: {
            ten_ho: typeof d.ten_ho === 'string' ? d.ten_ho : undefined,
            cau_doi_trai: typeof d.cau_doi_trai === 'string' ? d.cau_doi_trai : undefined,
            cau_doi_phai: typeof d.cau_doi_phai === 'string' ? d.cau_doi_phai : undefined,
          },
          updatedAt: String(d.updatedAt ?? ''),
          updatedBy: String(d.updatedBy ?? ''),
        });
      } catch {
        onUpdate(null);
      }
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeFamilyState error:', err);
    },
  );
}

/** Xuất bản bản gia phả mới nhất lên Firestore (chỉ Admin). */
export async function publishFamilyState(
  members: Member[],
  settings: AppSettings,
  updatedBy: string,
): Promise<void> {
  const path = 'family_state/main';
  try {
    const membersJson = JSON.stringify(members);
    if (membersJson.length > 890000) {
      throw new Error('Dung lượng dữ liệu vượt giới hạn 900KB của bản ghi chính.');
    }
    await setDoc(doc(db, 'family_state', 'main'), {
      membersJson,
      memberCount: members.length,
      ten_ho: (settings.ten_ho || 'VÕ').slice(0, 60),
      cau_doi_trai: (settings.cau_doi_trai || '').slice(0, 200),
      cau_doi_phai: (settings.cau_doi_phai || '').slice(0, 200),
      updatedAt: new Date().toISOString(),
      updatedBy: updatedBy.slice(0, 150),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/** Lắng nghe bảng tin dòng họ (Mới sinh / Mới mất / Tin họ). */
export function subscribeAnnouncements(
  onUpdate: (items: CloudAnnouncement[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(collection(db, 'announcements'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudAnnouncement[] = snap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          type: (['moi_sinh', 'moi_mat', 'tin_ho'].includes(x.type) ? x.type : 'tin_ho') as AnnouncementType,
          title: String(x.title ?? ''),
          content: String(x.content ?? ''),
          familyName: typeof x.familyName === 'string' ? x.familyName : '',
          eventDate: typeof x.eventDate === 'string' ? x.eventDate : '',
          createdAt: String(x.createdAt ?? ''),
          createdBy: String(x.createdBy ?? ''),
        };
      });
      onUpdate(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeAnnouncements error:', err);
    },
  );
}

/** Đăng thông báo dòng họ (Mới sinh / Mới mất / Tin họ) — chỉ Admin. */
export async function createAnnouncement(input: {
  type: AnnouncementType;
  title: string;
  content: string;
  familyName?: string;
  eventDate?: string;
  createdBy: string;
}): Promise<void> {
  const path = 'announcements';
  try {
    await addDoc(collection(db, 'announcements'), {
      type: input.type,
      title: input.title.trim().slice(0, 160),
      content: input.content.trim().slice(0, 2000),
      familyName: (input.familyName ?? '').trim().slice(0, 120),
      eventDate: (input.eventDate ?? '').trim().slice(0, 60),
      createdAt: new Date().toISOString(),
      createdBy: input.createdBy.trim().slice(0, 150),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function removeAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/** Lắng nghe phiếu khai gia đình gửi về (Admin thấy tất cả; người gửi thấy phiếu của mình). */
export function subscribeIntakeSubmissions(
  user: User,
  isAdmin: boolean,
  onUpdate: (items: CloudIntakeSubmission[]) => void,
): Unsubscribe {
  const col = collection(db, 'intake_submissions');
  const q = isAdmin ? query(col) : query(col, where('ownerId', '==', user.uid));
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudIntakeSubmission[] = snap.docs
        .map((d) => {
          const x = d.data();
          return {
            id: d.id,
            ownerId: String(x.ownerId ?? ''),
            ownerEmail: typeof x.ownerEmail === 'string' ? x.ownerEmail : '',
            status: (['pending', 'approved', 'rejected'].includes(x.status)
              ? x.status
              : 'pending') as CloudIntakeSubmission['status'],
            nguoiKhai: typeof x.nguoiKhai === 'string' ? x.nguoiKhai : '',
            sdtNguoiKhai: typeof x.sdtNguoiKhai === 'string' ? x.sdtNguoiKhai : '',
            hoTenChuHo: String(x.hoTenChuHo ?? ''),
            tenBo: typeof x.tenBo === 'string' ? x.tenBo : '',
            summaryText: String(x.summaryText ?? ''),
            payloadJson: String(x.payloadJson ?? '{}'),
            photosJson: typeof x.photosJson === 'string' ? x.photosJson : '[]',
            photoCount: Number(x.photoCount ?? 0),
            createdAt: String(x.createdAt ?? ''),
            reviewedAt: typeof x.reviewedAt === 'string' ? x.reviewedAt : undefined,
            reviewedBy: typeof x.reviewedBy === 'string' ? x.reviewedBy : undefined,
            reviewNote: typeof x.reviewNote === 'string' ? x.reviewNote : undefined,
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'intake_submissions'),
  );
}

/** Gửi phiếu khai gia đình + ảnh nén trực tiếp lên Firestore cho Võ Song Toàn duyệt. */
export async function submitIntakeToCloud(input: {
  user: User;
  payload: IntakeStructuredPayload;
  summaryText: string;
  photos: Array<{ label: string; file: File }>;
}): Promise<string> {
  const path = 'intake_submissions';
  try {
    const selectedPhotos = input.photos.slice(0, 6);
    const compressed: CompressedPhoto[] = [];
    for (const p of selectedPhotos) {
      const dataUrl = await compressImageToDataUrl(p.file, 460, 0.7);
      compressed.push({
        label: p.label.slice(0, 80),
        fileName: p.file.name.slice(0, 120),
        dataUrl,
      });
    }
    let photosJson = JSON.stringify(compressed);
    if (photosJson.length > 540000) {
      // Nếu vẫn lớn, nén nhỏ hơn nữa để bảo đảm luôn gửi được
      const smaller: CompressedPhoto[] = [];
      for (const p of selectedPhotos) {
        const dataUrl = await compressImageToDataUrl(p.file, 320, 0.58);
        smaller.push({ label: p.label.slice(0, 80), fileName: p.file.name.slice(0, 120), dataUrl });
      }
      photosJson = JSON.stringify(smaller);
    }

    const docRef = await addDoc(collection(db, 'intake_submissions'), {
      ownerId: input.user.uid,
      ownerEmail: (input.user.email ?? '').slice(0, 254),
      status: 'pending',
      nguoiKhai: input.payload.nguoiKhai.trim().slice(0, 120),
      sdtNguoiKhai: input.payload.sdtNguoiKhai.trim().slice(0, 40),
      hoTenChuHo: input.payload.hoTen.trim().slice(0, 120),
      tenBo: input.payload.tenBo.trim().slice(0, 120),
      summaryText: input.summaryText.slice(0, 15000),
      payloadJson: JSON.stringify(input.payload).slice(0, 100000),
      photosJson: photosJson.slice(0, 550000),
      photoCount: compressed.length,
      createdAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateIntakeStatus(
  submissionId: string,
  status: 'approved' | 'rejected',
  reviewedBy: string,
  reviewNote = '',
): Promise<void> {
  const path = `intake_submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'intake_submissions', submissionId), {
      status,
      reviewedAt: new Date().toISOString(),
      reviewedBy: reviewedBy.trim().slice(0, 150),
      reviewNote: reviewNote.trim().slice(0, 500),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export interface ProposalEditPayload {
  kind: 'proposal_edit';
  targetId: string;
  targetName: string;
  by: string;
  note: string;
  changes: Record<string, { old: string; new: string }>;
}

/** Gửi Đề xuất sửa thông tin 1 thành viên trực tiếp lên Firestore vào Hộp duyệt của Admin. */
export async function submitProposalToCloud(input: {
  user: User;
  targetId: string;
  targetName: string;
  by: string;
  note: string;
  changes: Record<string, { old: string; new: string }>;
}): Promise<string> {
  const path = 'intake_submissions';
  const lines = [
    `ĐỀ XUẤT SỬA THÔNG TIN: ${input.targetName} (${input.targetId})`,
    `Người đề xuất: ${input.by.trim()}`,
    input.note.trim() ? `Ghi chú: ${input.note.trim()}` : '',
    '--- Chi tiết thay đổi ---',
    ...Object.entries(input.changes).map(
      ([field, delta]) => `• ${field}: "${delta.old || '(trống)'}" → "${delta.new || '(trống)'}"`,
    ),
  ].filter(Boolean);

  const payload: ProposalEditPayload = {
    kind: 'proposal_edit',
    targetId: input.targetId,
    targetName: input.targetName,
    by: input.by.trim(),
    note: input.note.trim(),
    changes: input.changes,
  };

  try {
    const docRef = await addDoc(collection(db, 'intake_submissions'), {
      ownerId: input.user.uid,
      ownerEmail: (input.user.email ?? '').slice(0, 254),
      status: 'pending',
      nguoiKhai: input.by.trim().slice(0, 120),
      sdtNguoiKhai: '',
      hoTenChuHo: input.targetName.trim().slice(0, 120),
      tenBo: '',
      summaryText: lines.join('\n').slice(0, 15000),
      payloadJson: JSON.stringify(payload).slice(0, 100000),
      photosJson: '[]',
      photoCount: 0,
      createdAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function normName(s: string): string {
  return s
    .trim()
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/^(?:cu|ong|ba|bac|chu|co|o|duong|anh|chi|em)\s+/i, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function nextIdForDoi(existingIds: Set<string>, doi: number): string {
  let maxNum = 0;
  const prefix = `D${doi}_`;
  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const m = id.slice(prefix.length).match(/^(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  const candidate = `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
  existingIds.add(candidate);
  return candidate;
}

/**
 * Chuyển một Phiếu khai gia đình (hoặc Đề xuất sửa) đã duyệt thành danh sách Member đã gộp vào phả đồ.
 * Nếu Chủ hộ đã có sẵn trên cây, sẽ TỰ GỘP cập nhật toàn bộ thông tin mới (kể cả ghi đè ô đã có sẵn)
 * và nối thêm con/vợ mới — tránh tạo 2 thẻ trùng nhau.
 */
function isProposalEditPayload(
  p: IntakeStructuredPayload | ProposalEditPayload,
): p is ProposalEditPayload {
  return 'kind' in p && p.kind === 'proposal_edit';
}

export function buildMembersFromIntake(
  currentMembers: Member[],
  payload: IntakeStructuredPayload | ProposalEditPayload,
): {
  mergedMembers: Member[];
  addedCount: number;
  updatedExistingName: string | null;
  matchedFatherName: string | null;
} {
  const working = currentMembers.map((m) => ({ ...m }));

  // Trường hợp 1: Phiếu Đề xuất sửa / thêm 1 thành viên (từ nút "Đề xuất sửa" trên thẻ)
  if (isProposalEditPayload(payload)) {
    const target =
      working.find((m) => m.id === payload.targetId) ??
      working.find((m) => normName(m.ho_ten) === normName(payload.targetName));
    if (target) {
      for (const [field, delta] of Object.entries(payload.changes || {})) {
        const val = String(delta?.new ?? '').trim();
        if (field === 'doi' || field === 'thu_tu') {
          const n = Number(val);
          if (Number.isFinite(n) && n >= 1) {
            (target as unknown as Record<string, unknown>)[field] = n;
          }
        } else if (field === 'chua_xac_minh') {
          target.chua_xac_minh = val === '1' || val === 'true';
        } else if (field === 'ho_ten' && val) {
          target.ho_ten = val.toLocaleUpperCase('vi-VN');
        } else if (field in target) {
          (target as unknown as Record<string, unknown>)[field] = val;
        }
      }
      target.version = (target.version || 1) + 1;
      return {
        mergedMembers: deduplicateSameHouseMembers(working).members,
        addedCount: 0,
        updatedExistingName: target.ho_ten,
        matchedFatherName: null,
      };
    }
    // Nếu chưa có sẵn trên cây (đề xuất thêm mới), tạo thẻ mới từ payload.changes
    const c = payload.changes || {};
    const newName = String(c.ho_ten?.new ?? payload.targetName ?? '').trim().toLocaleUpperCase('vi-VN');
    if (newName) {
      const existingIds = new Set(working.map((m) => m.id));
      const newDoi = Math.max(1, Number(c.doi?.new ?? 1) || 1);
      const newId =
        payload.targetId && !existingIds.has(payload.targetId)
          ? payload.targetId
          : nextIdForDoi(existingIds, newDoi);
      const vaiTro = (['xuat_dinh', 'vo_dau', 'con_gai'].includes(String(c.vai_tro?.new ?? ''))
        ? String(c.vai_tro?.new)
        : 'xuat_dinh') as Member['vai_tro'];
      const gioiTinh = (String(c.gioi_tinh?.new ?? '') === 'Nu' || vaiTro !== 'xuat_dinh'
        ? 'Nu'
        : 'Nam') as Member['gioi_tinh'];
      working.push({
        id: newId,
        ho_ten: newName,
        vai_tro: vaiTro,
        gioi_tinh: gioiTinh,
        doi: newDoi,
        id_bo: String(c.id_bo?.new ?? '').trim(),
        id_chong: String(c.id_chong?.new ?? '').trim(),
        id_me: String(c.id_me?.new ?? '').trim(),
        thu_tu: Math.max(1, Number(c.thu_tu?.new ?? 1) || 1),
        trang_thai: String(c.trang_thai?.new ?? '') === 'da_mat' ? 'da_mat' : 'con_song',
        nam_sinh: String(c.nam_sinh?.new ?? '').trim(),
        ngay_mat: String(c.ngay_mat?.new ?? '').trim(),
        ngay_gio_am: String(c.ngay_gio_am?.new ?? '').trim(),
        thong_tin_chong: String(c.thong_tin_chong?.new ?? '').trim(),
        nghe_nghiep: String(c.nghe_nghiep?.new ?? '').trim(),
        noi_cong_tac: String(c.noi_cong_tac?.new ?? '').trim(),
        hoc_vi: String(c.hoc_vi?.new ?? '').trim(),
        hoc_ham: String(c.hoc_ham?.new ?? '').trim(),
        giai_thuong: String(c.giai_thuong?.new ?? '').trim(),
        so_dien_thoai: String(c.so_dien_thoai?.new ?? '').trim(),
        dia_chi: String(c.dia_chi?.new ?? '').trim(),
        ghi_chu: String(c.ghi_chu?.new ?? payload.note ?? '').trim(),
        chua_xac_minh: false,
        biet_danh: String(c.biet_danh?.new ?? '').trim(),
        noi_an_tang: String(c.noi_an_tang?.new ?? '').trim(),
        link_ban_do: String(c.link_ban_do?.new ?? '').trim(),
        xac_nhan: 'chua',
        xac_nhan_boi: '',
        xac_nhan_luc: '',
        hien_thi_in: true,
        version: 1,
      });
      return {
        mergedMembers: deduplicateSameHouseMembers(working).members,
        addedCount: 1,
        updatedExistingName: newName,
        matchedFatherName: null,
      };
    }
    return {
      mergedMembers: working,
      addedCount: 0,
      updatedExistingName: null,
      matchedFatherName: null,
    };
  }

  const existingIds = new Set(working.map((m) => m.id));
  const fatherNorm = normName(payload.tenBo || '');
  const motherNorm = normName(payload.tenMe || '');
  const matchedFather =
    (fatherNorm
      ? working.find(
          (m) =>
            (m.vai_tro === 'xuat_dinh' || m.vai_tro === 'con_gai') &&
            normName(m.ho_ten) === fatherNorm,
        )
      : null) ??
    (motherNorm
      ? working.find((m) => m.vai_tro === 'con_gai' && normName(m.ho_ten) === motherNorm)
      : null) ??
    (fatherNorm
      ? working.find(
          (m) =>
            m.vai_tro === 'con_gai' &&
            m.thong_tin_chong &&
            normName(m.thong_tin_chong.split(/\s*(?:\(|—|-|,)\s*/)[0] || '').includes(fatherNorm),
        )
      : null) ??
    null;

  // Cập nhật ngày sinh/mất của Bố/Mẹ đẻ nếu phiếu khai có bổ sung
  if (matchedFather) {
    if (matchedFather.vai_tro === 'xuat_dinh') {
      if (payload.boNgaySinh?.trim()) matchedFather.nam_sinh = payload.boNgaySinh.trim();
      if (payload.boNgayMat?.trim()) {
        matchedFather.trang_thai = 'da_mat';
        matchedFather.ngay_mat = payload.boNgayMat.trim();
      }
    } else if (matchedFather.vai_tro === 'con_gai') {
      if (payload.meNgaySinh?.trim()) matchedFather.nam_sinh = payload.meNgaySinh.trim();
      if (payload.meNgayMat?.trim()) {
        matchedFather.trang_thai = 'da_mat';
        matchedFather.ngay_mat = payload.meNgayMat.trim();
      }
    }
  }

  const headNorm = normName(payload.hoTen || '');
  const matchedExistingHead = headNorm
    ? (matchedFather
        ? working.find((m) => m.id_bo === matchedFather.id && normName(m.ho_ten) === headNorm)
        : null) ??
      (() => {
        const sameName = working.filter((m) => normName(m.ho_ten) === headNorm);
        return sameName.length === 1 ? sameName[0] : null;
      })()
    : null;

  const parsedDoi = Number(String(payload.doiThu || '').replace(/\D+/g, ''));
  const headDoi = matchedExistingHead
    ? matchedExistingHead.doi
    : matchedFather
      ? matchedFather.doi + 1
      : Number.isInteger(parsedDoi) && parsedDoi >= 1 && parsedDoi <= 30
        ? parsedDoi
        : 1;

  const siblingsCount = matchedFather
    ? working.filter((m) => m.id_bo === matchedFather.id).length
    : 0;

  const headIsMale = matchedExistingHead
    ? matchedExistingHead.gioi_tinh !== 'Nu'
    : payload.gioiTinh !== 'Nữ';
  const headNameUpper = payload.hoTen.trim().toLocaleUpperCase('vi-VN');

  const formatHusbandInfo = (): string => {
    const sp = (payload.spouses || []).find((s) => s.hoTen.trim());
    if (!sp) return '';
    const parts = [sp.hoTen.trim().toLocaleUpperCase('vi-VN')];
    if (sp.namSinh.trim()) parts.push(`(sinh ${sp.namSinh.trim()})`);
    if (sp.ghiChu.trim()) parts.push(`— ${sp.ghiChu.trim()}`);
    return parts.join(' ');
  };

  const baseExtra = {
    biet_danh: '',
    noi_an_tang: '',
    link_ban_do: '',
    xac_nhan: 'chua' as const,
    xac_nhan_boi: '',
    xac_nhan_luc: '',
    hien_thi_in: true,
    version: 1,
  };

  let headId: string;
  let addedCount = 0;

  if (matchedExistingHead) {
    headId = matchedExistingHead.id;
    const husbandStr = !headIsMale ? formatHusbandInfo() : '';
    if (husbandStr) matchedExistingHead.thong_tin_chong = husbandStr;
    if (payload.namSinh.trim()) {
      matchedExistingHead.nam_sinh = payload.namSinh.trim();
    }
    if (payload.trangThai === 'da_mat') {
      matchedExistingHead.trang_thai = 'da_mat';
      if (payload.namMat.trim()) matchedExistingHead.ngay_mat = payload.namMat.trim();
      if (payload.ngayGioAm.trim()) matchedExistingHead.ngay_gio_am = payload.ngayGioAm.trim();
      if (payload.noiAnTang.trim()) matchedExistingHead.noi_an_tang = payload.noiAnTang.trim();
    }
    if (payload.ngheNghiep.trim()) matchedExistingHead.nghe_nghiep = payload.ngheNghiep.trim();
    if (payload.diaChi.trim()) matchedExistingHead.dia_chi = payload.diaChi.trim();
    if (payload.sdtNguoiKhai.trim()) {
      matchedExistingHead.so_dien_thoai = payload.sdtNguoiKhai.trim();
    }
    if (payload.ghiChuChung.trim()) {
      const note = payload.ghiChuChung.trim();
      if (!matchedExistingHead.ghi_chu) {
        matchedExistingHead.ghi_chu = note;
      } else if (!matchedExistingHead.ghi_chu.toLowerCase().includes(note.toLowerCase())) {
        matchedExistingHead.ghi_chu = `${matchedExistingHead.ghi_chu} | ${note}`;
      }
    }
    matchedExistingHead.version = (matchedExistingHead.version || 1) + 1;
  } else {
    headId = nextIdForDoi(existingIds, headDoi);
    const headMember: Member = {
      ...baseExtra,
      id: headId,
      ho_ten: headNameUpper,
      vai_tro: headIsMale ? 'xuat_dinh' : 'con_gai',
      gioi_tinh: headIsMale ? 'Nam' : 'Nu',
      doi: headDoi,
      id_bo: matchedFather ? matchedFather.id : '',
      id_chong: '',
      id_me: matchedFather?.vai_tro === 'con_gai' ? matchedFather.id : '',
      thu_tu: siblingsCount + 1,
      trang_thai: payload.trangThai === 'da_mat' ? 'da_mat' : 'con_song',
      nam_sinh: payload.namSinh.trim(),
      ngay_mat: payload.trangThai === 'da_mat' ? payload.namMat.trim() : '',
      ngay_gio_am: payload.trangThai === 'da_mat' ? payload.ngayGioAm.trim() : '',
      thong_tin_chong: !headIsMale ? formatHusbandInfo() : '',
      nghe_nghiep: payload.ngheNghiep.trim(),
      noi_cong_tac: '',
      hoc_vi: '',
      hoc_ham: '',
      giai_thuong: '',
      so_dien_thoai: payload.sdtNguoiKhai.trim(),
      dia_chi: payload.diaChi.trim(),
      ghi_chu: [
        !matchedFather && payload.tenBo.trim() ? `Bố: ${payload.tenBo.trim()}` : '',
        payload.ghiChuChung.trim(),
      ]
        .filter(Boolean)
        .join(' | '),
      chua_xac_minh: false,
      noi_an_tang: payload.trangThai === 'da_mat' ? payload.noiAnTang.trim() : '',
    };
    working.push(headMember);
    addedCount += 1;
  }

  // Vợ của Chủ hộ (nếu Chủ hộ là Nam)
  let firstWifeId =
    working.find((m) => m.vai_tro === 'vo_dau' && m.id_chong === headId)?.id ?? '';
  if (headIsMale) {
    const validSpouses = payload.spouses.filter((s) => s.hoTen.trim());
    const existingWivesCount = working.filter(
      (m) => m.vai_tro === 'vo_dau' && m.id_chong === headId,
    ).length;
    let nextWifeIdx = existingWivesCount;
    validSpouses.forEach((s) => {
      const sNorm = normName(s.hoTen);
      const existingWife = working.find(
        (m) => m.vai_tro === 'vo_dau' && m.id_chong === headId && normName(m.ho_ten) === sNorm,
      );
      if (existingWife) {
        if (s.namSinh.trim()) existingWife.nam_sinh = s.namSinh.trim();
        if (s.trangThai === 'da_mat') {
          existingWife.trang_thai = 'da_mat';
          if (s.namMat.trim()) existingWife.ngay_mat = s.namMat.trim();
          if (s.ngayGioAm.trim()) existingWife.ngay_gio_am = s.ngayGioAm.trim();
        }
        if (s.ghiChu.trim()) existingWife.ghi_chu = s.ghiChu.trim();
        if (!firstWifeId) firstWifeId = existingWife.id;
        return;
      }
      nextWifeIdx += 1;
      const wifeId = `${headId}_V${nextWifeIdx}`;
      existingIds.add(wifeId);
      if (!firstWifeId) firstWifeId = wifeId;
      working.push({
        ...baseExtra,
        id: wifeId,
        ho_ten: s.hoTen.trim().toLocaleUpperCase('vi-VN'),
        vai_tro: 'vo_dau',
        gioi_tinh: 'Nu',
        doi: headDoi,
        id_bo: '',
        id_chong: headId,
        id_me: '',
        thu_tu: nextWifeIdx,
        trang_thai: s.trangThai === 'da_mat' ? 'da_mat' : 'con_song',
        nam_sinh: s.namSinh.trim(),
        ngay_mat: s.trangThai === 'da_mat' ? s.namMat.trim() : '',
        ngay_gio_am: s.trangThai === 'da_mat' ? s.ngayGioAm.trim() : '',
        thong_tin_chong: '',
        nghe_nghiep: '',
        noi_cong_tac: '',
        hoc_vi: '',
        hoc_ham: '',
        giai_thuong: '',
        so_dien_thoai: '',
        dia_chi: payload.diaChi.trim(),
        ghi_chu: s.ghiChu.trim(),
        chua_xac_minh: false,
      });
      addedCount += 1;
    });
  }

  // Các con & Con dâu / Con rể
  const validChildren = (payload.children || []).filter((c) => c.hoTen.trim());
  let existingChildCount = working.filter((m) => m.id_bo === headId).length;
  validChildren.forEach((c) => {
    const childDoi = headDoi + 1;
    const childIsMale = c.gioiTinh !== 'Nữ';
    const childNorm = normName(c.hoTen);
    const existingChild = working.find(
      (m) => m.id_bo === headId && normName(m.ho_ten) === childNorm,
    );
    const childHusbandStr =
      !childIsMale && c.hasSpouse && c.spouseName.trim()
        ? `${c.spouseName.trim().toLocaleUpperCase('vi-VN')}${c.spouseBirth.trim() ? ` (sinh ${c.spouseBirth.trim()})` : ''}`
        : '';

    let childId: string;
    if (existingChild) {
      childId = existingChild.id;
      if (c.namSinh.trim()) existingChild.nam_sinh = c.namSinh.trim();
      if (c.trangThai === 'da_mat') {
        existingChild.trang_thai = 'da_mat';
        if (c.ngayGioAm.trim()) existingChild.ngay_gio_am = c.ngayGioAm.trim();
      }
      if (childHusbandStr) existingChild.thong_tin_chong = childHusbandStr;
      if (c.voChongVaGhiChu.trim()) {
        existingChild.ghi_chu = c.voChongVaGhiChu.trim();
      }
    } else {
      existingChildCount += 1;
      childId = nextIdForDoi(existingIds, childDoi);
      const childNameUpper = c.hoTen.trim().toLocaleUpperCase('vi-VN');
      working.push({
        ...baseExtra,
        id: childId,
        ho_ten: childNameUpper,
        vai_tro: childIsMale ? 'xuat_dinh' : 'con_gai',
        gioi_tinh: childIsMale ? 'Nam' : 'Nu',
        doi: childDoi,
        id_bo: headId,
        id_chong: '',
        id_me: headIsMale ? firstWifeId : headId,
        thu_tu: existingChildCount,
        trang_thai: c.trangThai === 'da_mat' ? 'da_mat' : 'con_song',
        nam_sinh: c.namSinh.trim(),
        ngay_mat: '',
        ngay_gio_am: c.trangThai === 'da_mat' ? c.ngayGioAm.trim() : '',
        thong_tin_chong: childHusbandStr,
        nghe_nghiep: '',
        noi_cong_tac: '',
        hoc_vi: '',
        hoc_ham: '',
        giai_thuong: '',
        so_dien_thoai: '',
        dia_chi: '',
        ghi_chu: c.voChongVaGhiChu.trim(),
        chua_xac_minh: false,
      });
      addedCount += 1;
    }

    // Nếu con trai đã lập gia đình -> thêm Con dâu nối vào con trai (tránh trùng)
    if (childIsMale && c.hasSpouse && c.spouseName.trim()) {
      const spNorm = normName(c.spouseName);
      const hasSpouseAlready = working.some(
        (m) => m.vai_tro === 'vo_dau' && m.id_chong === childId && normName(m.ho_ten) === spNorm,
      );
      if (!hasSpouseAlready) {
        const wifeId = `${childId}_V1`;
        existingIds.add(wifeId);
        working.push({
          ...baseExtra,
          id: wifeId,
          ho_ten: c.spouseName.trim().toLocaleUpperCase('vi-VN'),
          vai_tro: 'vo_dau',
          gioi_tinh: 'Nu',
          doi: childDoi,
          id_bo: '',
          id_chong: childId,
          id_me: '',
          thu_tu: 1,
          trang_thai: c.spouseStatus === 'da_mat' ? 'da_mat' : 'con_song',
          nam_sinh: c.spouseBirth.trim(),
          ngay_mat: '',
          ngay_gio_am: c.spouseStatus === 'da_mat' ? c.spouseGioAm.trim() : '',
          thong_tin_chong: '',
          nghe_nghiep: '',
          noi_cong_tac: '',
          hoc_vi: '',
          hoc_ham: '',
          giai_thuong: '',
          so_dien_thoai: '',
          dia_chi: '',
          ghi_chu: c.spouseNote.trim(),
          chua_xac_minh: false,
        });
        addedCount += 1;
      }
    }
  });

  const deduped = deduplicateSameHouseMembers(working);
  return {
    mergedMembers: deduped.members,
    addedCount,
    updatedExistingName: matchedExistingHead?.ho_ten ?? null,
    matchedFatherName: matchedFather?.ho_ten ?? null,
  };
}

/**
 * Tự động phát hiện và hợp nhất các thẻ trùng tên trong cùng một nhà (cùng bố `id_bo` và cùng `ho_ten` không dấu).
 * - Giữ lại thẻ có trước (theo thứ tự/ID), gộp toàn bộ thông tin chồng/vợ/nghề nghiệp/địa chỉ/ghi chú từ thẻ trùng.
 * - Tự động chuyển toàn bộ con cái (`id_bo`, `id_me`) và vợ (`id_chong`) của thẻ trùng sang thẻ giữ lại.
 * - Đánh lại `thu_tu` anh chị em trong nhà bị ảnh hưởng cho gọn 1, 2, 3...
 */
export function deduplicateSameHouseMembers(input: Member[]): {
  members: Member[];
  mergedNames: string[];
} {
  const working = input.map((m) => ({ ...m }));
  const groups = new Map<string, Member[]>();
  for (const m of working) {
    if (m.vai_tro === 'vo_dau' || !m.id_bo || !m.ho_ten.trim()) continue;
    const key = `${m.id_bo}::${normName(m.ho_ten)}`;
    const list = groups.get(key) ?? [];
    list.push(m);
    groups.set(key, list);
  }

  const idRedirect = new Map<string, string>();
  const droppedIds = new Set<string>();
  const affectedFathers = new Set<string>();
  const mergedNames: string[] = [];

  const textFields: Array<keyof Member> = [
    'nam_sinh',
    'ngay_mat',
    'ngay_gio_am',
    'thong_tin_chong',
    'nghe_nghiep',
    'noi_cong_tac',
    'hoc_vi',
    'hoc_ham',
    'giai_thuong',
    'so_dien_thoai',
    'dia_chi',
    'biet_danh',
    'noi_an_tang',
    'link_ban_do',
  ];

  for (const list of groups.values()) {
    if (list.length < 2) continue;
    list.sort((a, b) => (a.thu_tu - b.thu_tu) || a.id.localeCompare(b.id));
    const canonical = list[0];
    affectedFathers.add(canonical.id_bo);
    mergedNames.push(canonical.ho_ten);

    for (let i = 1; i < list.length; i++) {
      const dup = list[i];
      idRedirect.set(dup.id, canonical.id);
      droppedIds.add(dup.id);

      if (dup.trang_thai === 'da_mat') canonical.trang_thai = 'da_mat';
      for (const field of textFields) {
        const curVal = String(canonical[field] ?? '').trim();
        const dupVal = String(dup[field] ?? '').trim();
        if (dupVal && (!curVal || dupVal.length > curVal.length)) {
          (canonical as unknown as Record<string, unknown>)[field] = dupVal;
        }
      }
      if (dup.ghi_chu.trim()) {
        const curNote = canonical.ghi_chu.trim();
        if (!curNote) {
          canonical.ghi_chu = dup.ghi_chu.trim();
        } else if (!curNote.toLowerCase().includes(dup.ghi_chu.trim().toLowerCase())) {
          canonical.ghi_chu = `${curNote} | ${dup.ghi_chu.trim()}`;
        }
      }
      canonical.version = Math.max(canonical.version || 1, dup.version || 1) + 1;
    }
  }

  if (droppedIds.size === 0) {
    return { members: input, mergedNames: [] };
  }

  const cleaned = working
    .filter((m) => !droppedIds.has(m.id))
    .map((m) => {
      const next = { ...m };
      if (next.id_bo && idRedirect.has(next.id_bo)) next.id_bo = idRedirect.get(next.id_bo)!;
      if (next.id_me && idRedirect.has(next.id_me)) next.id_me = idRedirect.get(next.id_me)!;
      if (next.id_chong && idRedirect.has(next.id_chong)) {
        next.id_chong = idRedirect.get(next.id_chong)!;
      }
      return next;
    });

  // Chuẩn hóa lại thứ tự anh chị em trong các nhà vừa hợp nhất
  for (const fatherId of affectedFathers) {
    const siblings = cleaned
      .filter((m) => m.vai_tro !== 'vo_dau' && m.id_bo === fatherId)
      .sort((a, b) => (a.thu_tu - b.thu_tu) || a.id.localeCompare(b.id));
    siblings.forEach((sib, idx) => {
      sib.thu_tu = idx + 1;
    });
  }

  return { members: cleaned, mergedNames };
}
