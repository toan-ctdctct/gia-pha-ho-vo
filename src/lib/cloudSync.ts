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

function normName(s: string): string {
  return s
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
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
 * Chuyển một Phiếu khai gia đình đã duyệt thành danh sách Member mới để ghép ngay vào phả đồ.
 * Tự tìm Bố đẻ trong cây hiện có theo tên (không dấu); nếu chưa thấy vẫn tạo ở đời phù hợp để Admin nối nhánh.
 */
export function buildMembersFromIntake(
  currentMembers: Member[],
  payload: IntakeStructuredPayload,
): { newMembers: Member[]; matchedFatherName: string | null } {
  const existingIds = new Set(currentMembers.map((m) => m.id));
  const fatherNorm = normName(payload.tenBo || '');
  const matchedFather = fatherNorm
    ? currentMembers.find(
        (m) => m.vai_tro === 'xuat_dinh' && normName(m.ho_ten) === fatherNorm,
      ) ?? null
    : null;

  const parsedDoi = Number(String(payload.doiThu || '').replace(/\D+/g, ''));
  const headDoi = matchedFather
    ? matchedFather.doi + 1
    : Number.isInteger(parsedDoi) && parsedDoi >= 1 && parsedDoi <= 30
      ? parsedDoi
      : 1;

  const siblingsCount = matchedFather
    ? currentMembers.filter((m) => m.id_bo === matchedFather.id).length
    : 0;

  const headIsMale = payload.gioiTinh !== 'Nữ';
  const headId = nextIdForDoi(existingIds, headDoi);
  const headNameUpper = payload.hoTen.trim().toLocaleUpperCase('vi-VN');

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

  const newMembers: Member[] = [];
  const headMember: Member = {
    ...baseExtra,
    id: headId,
    ho_ten: headNameUpper,
    vai_tro: headIsMale ? 'xuat_dinh' : 'con_gai',
    gioi_tinh: headIsMale ? 'Nam' : 'Nu',
    doi: headDoi,
    id_bo: matchedFather ? matchedFather.id : '',
    id_chong: '',
    id_me: '',
    thu_tu: siblingsCount + 1,
    trang_thai: payload.trangThai === 'da_mat' ? 'da_mat' : 'con_song',
    nam_sinh: payload.namSinh.trim(),
    ngay_mat: payload.trangThai === 'da_mat' ? payload.namMat.trim() : '',
    ngay_gio_am: payload.trangThai === 'da_mat' ? payload.ngayGioAm.trim() : '',
    thong_tin_chong: !headIsMale && payload.spouses[0]?.hoTen ? `Chồng: ${payload.spouses[0].hoTen.trim()}` : '',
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
  newMembers.push(headMember);

  // Vợ của Chủ hộ (nếu Chủ hộ là Nam)
  let firstWifeId = '';
  if (headIsMale) {
    const validSpouses = payload.spouses.filter((s) => s.hoTen.trim());
    validSpouses.forEach((s, idx) => {
      const wifeId = `${headId}_V${idx + 1}`;
      existingIds.add(wifeId);
      if (idx === 0) firstWifeId = wifeId;
      newMembers.push({
        ...baseExtra,
        id: wifeId,
        ho_ten: s.hoTen.trim().toLocaleUpperCase('vi-VN'),
        vai_tro: 'vo_dau',
        gioi_tinh: 'Nu',
        doi: headDoi,
        id_bo: '',
        id_chong: headId,
        id_me: '',
        thu_tu: idx + 1,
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
    });
  }

  // Các con & Con dâu / Con rể
  const validChildren = payload.children.filter((c) => c.hoTen.trim());
  validChildren.forEach((c, idx) => {
    const childDoi = headDoi + 1;
    const childIsMale = c.gioiTinh !== 'Nữ';
    const childId = nextIdForDoi(existingIds, childDoi);
    const childNameUpper = c.hoTen.trim().toLocaleUpperCase('vi-VN');
    newMembers.push({
      ...baseExtra,
      id: childId,
      ho_ten: childNameUpper,
      vai_tro: childIsMale ? 'xuat_dinh' : 'con_gai',
      gioi_tinh: childIsMale ? 'Nam' : 'Nu',
      doi: childDoi,
      id_bo: headId,
      id_chong: '',
      id_me: firstWifeId,
      thu_tu: idx + 1,
      trang_thai: c.trangThai === 'da_mat' ? 'da_mat' : 'con_song',
      nam_sinh: c.namSinh.trim(),
      ngay_mat: '',
      ngay_gio_am: c.trangThai === 'da_mat' ? c.ngayGioAm.trim() : '',
      thong_tin_chong:
        !childIsMale && c.hasSpouse && c.spouseName.trim()
          ? `Chồng: ${c.spouseName.trim()}${c.spouseBirth.trim() ? ` (${c.spouseBirth.trim()})` : ''}`
          : '',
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

    // Nếu con trai đã lập gia đình -> thêm Con dâu nối vào con trai
    if (childIsMale && c.hasSpouse && c.spouseName.trim()) {
      const wifeId = `${childId}_V1`;
      existingIds.add(wifeId);
      newMembers.push({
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
    }
  });

  return { newMembers, matchedFatherName: matchedFather?.ho_ten ?? null };
}
