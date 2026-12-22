import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { AppSettings, Member } from '../types/genealogy';
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOutFirebase,
} from '../lib/firebase';
import {
  addCoAdmin,
  buildMembersFromIntake,
  checkIsCloudAdmin,
  createAnnouncement,
  deduplicateSameHouseMembers,
  isPrimaryAdminUser,
  publishFamilyState,
  removeAnnouncement,
  removeCoAdmin,
  submitIntakeToCloud,
  submitProposalToCloud,
  subscribeAnnouncements,
  subscribeCoAdmins,
  subscribeFamilyState,
  subscribeIntakeSubmissions,
  updateIntakeStatus,
  type AnnouncementType,
  type CloudAnnouncement,
  type CloudCoAdmin,
  type CloudIntakeSubmission,
  type IntakeStructuredPayload,
  type ProposalEditPayload,
} from '../lib/cloudSync';

interface UseCloudGenealogyOptions {
  members: Member[];
  settings: AppSettings;
  applyCloudMembers: (members: Member[], settingsPatch?: Partial<AppSettings>) => void;
  setAdminRoleFromCloud: (isAdmin: boolean) => void;
  showToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export function useCloudGenealogy({
  members,
  settings,
  applyCloudMembers,
  setAdminRoleFromCloud,
  showToast,
}: UseCloudGenealogyOptions) {
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [isPrimaryAdmin, setIsPrimaryAdmin] = useState(false);
  const [coAdmins, setCoAdmins] = useState<CloudCoAdmin[]>([]);
  const [cloudConnected, setCloudConnected] = useState(false);
  const [announcements, setAnnouncements] = useState<CloudAnnouncement[]>([]);
  const [submissions, setSubmissions] = useState<CloudIntakeSubmission[]>([]);
  const prevPendingCountRef = useRef<number | null>(null);
  const lastAutoDedupKeyRef = useRef<string>('');
  const latestAdminRef = useRef<{ isAdmin: boolean; email: string }>({
    isAdmin: false,
    email: '',
  });
  const latestSettingsRef = useRef<AppSettings>(settings);
  latestSettingsRef.current = settings;
  latestAdminRef.current = {
    isAdmin: isCloudAdmin,
    email: cloudUser?.email || cloudUser?.displayName || 'Võ Song Toàn',
  };

  // 1. Lắng nghe trạng thái đăng nhập Google (Firebase Auth)
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let unsubSubs: (() => void) | null = null;
    let unsubCoAdmins: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      unsubSubs?.();
      unsubSubs = null;
      unsubCoAdmins?.();
      unsubCoAdmins = null;
      setCloudUser(user);
      if (!user) {
        setIsCloudAdmin(false);
        setIsPrimaryAdmin(false);
        setCoAdmins([]);
        setSubmissions([]);
        prevPendingCountRef.current = null;
        return;
      }
      const primaryOk = isPrimaryAdminUser(user);
      const adminOk = primaryOk || (await checkIsCloudAdmin(user));
      setIsPrimaryAdmin(primaryOk);
      setIsCloudAdmin(adminOk);
      if (adminOk) {
        setAdminRoleFromCloud(true);
      }
      if (primaryOk) {
        unsubCoAdmins = subscribeCoAdmins((items) => setCoAdmins(items));
      } else {
        setCoAdmins([]);
      }
      unsubSubs = subscribeIntakeSubmissions(user, adminOk, (items) => {
        setSubmissions(items);
        if (adminOk) {
          const pendingNow = items.filter((s) => s.status === 'pending').length;
          if (
            prevPendingCountRef.current !== null &&
            pendingNow > prevPendingCountRef.current
          ) {
            showToast(
              `📥 Có phiếu khai gia đình mới gửi về! Hiện có ${pendingNow} phiếu chờ duyệt.`,
              'info',
            );
          }
          prevPendingCountRef.current = pendingNow;
        }
      });
    });
    return () => {
      unsubSubs?.();
      unsubCoAdmins?.();
      unsubAuth();
    };
  }, [setAdminRoleFromCloud, showToast]);

  // 2. Lắng nghe dữ liệu gia phả chung & bảng tin dòng họ (public read)
  const pendingAutoDedupRef = useRef<{
    key: string;
    members: Member[];
    names: string[];
  } | null>(null);
  const lastCloudJsonRef = useRef<string>('');
  const hasLoadedCloudOnceRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsubState = subscribeFamilyState(
      (state) => {
        setCloudConnected(true);
        hasLoadedCloudOnceRef.current = true;
        if (state && state.members.length > 0) {
          const { members: deduped, mergedNames } = deduplicateSameHouseMembers(state.members);
          lastCloudJsonRef.current = JSON.stringify(deduped);
          applyCloudMembers(deduped, state.settings);
          if (mergedNames.length > 0) {
            const key = `${state.updatedAt}:${mergedNames.join('|')}`;
            if (lastAutoDedupKeyRef.current !== key) {
              if (latestAdminRef.current.isAdmin) {
                lastAutoDedupKeyRef.current = key;
                pendingAutoDedupRef.current = null;
                void publishFamilyState(
                  deduped,
                  latestSettingsRef.current,
                  latestAdminRef.current.email,
                ).then(() => {
                  showToast(
                    `✅ Đã tự động hợp nhất thẻ trùng tên trong cùng nhà: ${mergedNames.join(', ')}!`,
                    'success',
                  );
                });
              } else {
                pendingAutoDedupRef.current = { key, members: deduped, names: mergedNames };
              }
            }
          }
        }
      },
      () => setCloudConnected(false),
    );
    const unsubNews = subscribeAnnouncements((items) => {
      setAnnouncements(items);
    });
    return () => {
      unsubState();
      unsubNews();
    };
  }, [applyCloudMembers, showToast]);

  // Nếu Firestore tải trước Auth: ngay khi Admin đăng nhập xong thì tự lưu bản đã hợp nhất lên đám mây
  useEffect(() => {
    if (!isCloudAdmin || !pendingAutoDedupRef.current) return;
    const pending = pendingAutoDedupRef.current;
    if (lastAutoDedupKeyRef.current === pending.key) return;
    lastAutoDedupKeyRef.current = pending.key;
    pendingAutoDedupRef.current = null;
    lastCloudJsonRef.current = JSON.stringify(pending.members);
    void publishFamilyState(
      pending.members,
      latestSettingsRef.current,
      latestAdminRef.current.email,
    ).then(() => {
      showToast(
        `✅ Đã tự động hợp nhất thẻ trùng tên trong cùng nhà: ${pending.names.join(', ')}!`,
        'success',
      );
    });
  }, [isCloudAdmin, showToast]);

  // Tự động đồng bộ mọi thay đổi của Admin (Sửa trực tiếp, Xóa, Duyệt cục bộ, Sửa & Nối...) lên Firestore
  useEffect(() => {
    if (!isFirebaseConfigured || !isCloudAdmin || !hasLoadedCloudOnceRef.current) return;
    if (members.length === 0) return;
    const serialized = JSON.stringify(members);
    if (serialized === lastCloudJsonRef.current) return;
    const timer = window.setTimeout(() => {
      lastCloudJsonRef.current = serialized;
      void publishFamilyState(
        members,
        latestSettingsRef.current,
        latestAdminRef.current.email,
      ).catch((err) => {
        console.warn('Auto-sync to Firestore failed:', err);
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [isCloudAdmin, members]);

  const handleGoogleSignIn = useCallback(async () => {
    const res = await signInWithGoogle();
    if (!res.user) {
      return {
        ok: false,
        needsExternalBrowser: res.needsExternalBrowser,
        error: res.errorMessage,
      };
    }
    const adminOk = await checkIsCloudAdmin(res.user);
    setIsCloudAdmin(adminOk);
    if (adminOk) {
      setAdminRoleFromCloud(true);
      showToast(
        `Đã đăng nhập Quản trị Google (${res.user.email}). Mọi thay đổi sẽ đồng bộ lên cả dòng họ!`,
        'success',
      );
      return { ok: true };
    }
    showToast(
      `Đã đăng nhập Google (${res.user.email}). Tài khoản này chỉ có quyền xem & gửi phiếu khai (không có quyền sửa trực tiếp).`,
      'info',
    );
    return { ok: true };
  }, [setAdminRoleFromCloud, showToast]);

  const handleCloudSignOut = useCallback(async () => {
    await signOutFirebase();
    setCloudUser(null);
    setIsCloudAdmin(false);
    setAdminRoleFromCloud(false);
  }, [setAdminRoleFromCloud]);

  const publishNow = useCallback(
    async (nextMembers: Member[], nextSettings?: AppSettings) => {
      if (!isFirebaseConfigured || !isCloudAdmin || !cloudUser) return;
      await publishFamilyState(
        nextMembers,
        nextSettings ?? settings,
        cloudUser.email || cloudUser.displayName || 'Võ Song Toàn',
      );
    },
    [cloudUser, isCloudAdmin, settings],
  );

  const handleSubmitDirectIntake = useCallback(
    async (
      payload: IntakeStructuredPayload,
      summaryText: string,
      photos: Array<{ label: string; file: File }>,
    ): Promise<boolean> => {
      let user = cloudUser ?? auth.currentUser;
      if (!user) {
        const res = await signInWithGoogle();
        if (!res.user) {
          showToast(
            res.errorMessage ||
              'Cần đăng nhập Google (1 chạm) để xác nhận người gửi phiếu trực tiếp. Bạn vẫn có thể bấm Sao chép gửi Zalo.',
            'error',
          );
          return false;
        }
        user = res.user;
      }
      try {
        await submitIntakeToCloud({ user, payload, summaryText, photos });
        showToast(
          '✅ Đã gửi phiếu khai kèm ảnh trực tiếp về cho Võ Song Toàn! Khi được chấp nhận, phả đồ sẽ tự cập nhật.',
          'success',
        );
        return true;
      } catch (err) {
        showToast(
          `Không gửi được trực tiếp (${err instanceof Error ? err.message : 'lỗi mạng'}). Bạn có thể bấm Sao chép gửi Zalo.`,
          'error',
        );
        return false;
      }
    },
    [cloudUser, showToast],
  );

  const handleSubmitCloudProposal = useCallback(
    async (input: {
      targetId: string;
      targetName: string;
      by: string;
      note: string;
      changes: Record<string, { old: string; new: string }>;
    }): Promise<boolean> => {
      if (!isFirebaseConfigured) return false;
      let user = cloudUser ?? auth.currentUser;
      if (!user) {
        const res = await signInWithGoogle();
        if (!res.user) {
          showToast(
            res.errorMessage ||
              'Cần đăng nhập Google (1 chạm) để gửi đề xuất sửa trực tiếp về cho Admin.',
            'error',
          );
          return false;
        }
        user = res.user;
      }
      try {
        await submitProposalToCloud({ user, ...input });
        showToast(
          '✅ Đã gửi đề xuất sửa trực tiếp về Hộp duyệt của Admin Võ Song Toàn!',
          'success',
        );
        return true;
      } catch (err) {
        showToast(
          `Không gửi được đề xuất lên đám mây (${err instanceof Error ? err.message : 'lỗi mạng'}).`,
          'error',
        );
        return false;
      }
    },
    [cloudUser, showToast],
  );

  const handleApproveSubmission = useCallback(
    async (
      sub: CloudIntakeSubmission,
      payload: IntakeStructuredPayload | ProposalEditPayload,
    ) => {
      if (!isCloudAdmin || !cloudUser) {
        throw new Error('Vui lòng đăng nhập Google bằng tài khoản Quản trị trước khi duyệt.');
      }
      const { mergedMembers, addedCount, updatedExistingName, matchedFatherName } =
        buildMembersFromIntake(members, payload);
      await publishFamilyState(
        mergedMembers,
        settings,
        cloudUser.email || 'Võ Song Toàn',
      );
      const summaryMsg = updatedExistingName
        ? addedCount > 0
          ? `Đã cập nhật vào thẻ ${updatedExistingName} & thêm ${addedCount} thành viên mới.`
          : `Đã cập nhật thông tin mới vào thẻ ${updatedExistingName} cho cả dòng họ.`
        : matchedFatherName
          ? `Đã ghép ${addedCount} người dưới nhánh bố ${matchedFatherName}.`
          : `Đã thêm ${addedCount} người (chưa khớp tên bố sẵn có — có thể nối nhánh trong Sửa & Nối).`;
      await updateIntakeStatus(
        sub.id,
        'approved',
        cloudUser.email || 'Võ Song Toàn',
        summaryMsg,
      );
      applyCloudMembers(mergedMembers);
      showToast(`✅ ${summaryMsg}`, 'success');
    },
    [applyCloudMembers, cloudUser, isCloudAdmin, members, settings, showToast],
  );

  const handleRejectSubmission = useCallback(
    async (sub: CloudIntakeSubmission, note: string) => {
      if (!isCloudAdmin || !cloudUser) return;
      await updateIntakeStatus(sub.id, 'rejected', cloudUser.email || 'Võ Song Toàn', note);
      showToast('Đã từ chối phiếu khai.', 'info');
    },
    [cloudUser, isCloudAdmin, showToast],
  );

  const handleCreateAnnouncement = useCallback(
    async (input: {
      type: AnnouncementType;
      title: string;
      content: string;
      familyName?: string;
      eventDate?: string;
    }) => {
      if (!isCloudAdmin || !cloudUser) return;
      await createAnnouncement({
        ...input,
        createdBy: cloudUser.displayName || cloudUser.email || 'Võ Song Toàn',
      });
      showToast('✅ Đã đăng thông báo tới toàn bộ điện thoại trong dòng họ!', 'success');
    },
    [cloudUser, isCloudAdmin, showToast],
  );

  const handleDeleteAnnouncement = useCallback(
    async (id: string) => {
      if (!isCloudAdmin) return;
      await removeAnnouncement(id);
      showToast('Đã xóa thông báo.', 'info');
    },
    [isCloudAdmin, showToast],
  );

  const handleAddCoAdmin = useCallback(
    async (email: string, displayName: string) => {
      if (!isPrimaryAdmin || !cloudUser?.email) return;
      await addCoAdmin({
        email,
        displayName,
        addedBy: cloudUser.email,
      });
      showToast(`✅ Đã cấp quyền đồng quản trị cho ${email.trim().toLowerCase()}!`, 'success');
    },
    [cloudUser, isPrimaryAdmin, showToast],
  );

  const handleRemoveCoAdmin = useCallback(
    async (email: string) => {
      if (!isPrimaryAdmin) return;
      await removeCoAdmin(email);
      showToast(`Đã gỡ quyền đồng quản trị của ${email}.`, 'info');
    },
    [isPrimaryAdmin, showToast],
  );

  const handleReapplyAllApproved = useCallback(async () => {
    if (!isCloudAdmin || !cloudUser) {
      throw new Error('Vui lòng đăng nhập Google bằng tài khoản Quản trị trước.');
    }
    const approved = submissions
      .filter((s) => s.status === 'approved')
      .slice()
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (approved.length === 0) {
      showToast('Chưa có phiếu đã duyệt nào để áp dụng lại.', 'info');
      return;
    }
    let current = members;
    let appliedCount = 0;
    for (const sub of approved) {
      try {
        const parsed = JSON.parse(sub.payloadJson) as IntakeStructuredPayload | ProposalEditPayload;
        const { mergedMembers } = buildMembersFromIntake(current, parsed);
        current = mergedMembers;
        appliedCount += 1;
      } catch {
        // Bỏ qua phiếu không parse được JSON
      }
    }
    lastCloudJsonRef.current = JSON.stringify(current);
    await publishFamilyState(current, settings, cloudUser.email || 'Võ Song Toàn');
    applyCloudMembers(current);
    showToast(
      `✅ Đã áp dụng đồng bộ lại toàn bộ ${appliedCount} phiếu đã duyệt lên phả đồ cho cả họ!`,
      'success',
    );
  }, [applyCloudMembers, cloudUser, isCloudAdmin, members, settings, showToast, submissions]);

  const pendingSubmissionCount = submissions.filter((s) => s.status === 'pending').length;

  return {
    cloudUser,
    isCloudAdmin,
    isPrimaryAdmin,
    coAdmins,
    cloudConnected,
    announcements,
    submissions,
    pendingSubmissionCount,
    handleGoogleSignIn,
    handleCloudSignOut,
    publishNow,
    handleSubmitDirectIntake,
    handleSubmitCloudProposal,
    handleApproveSubmission,
    handleReapplyAllApproved,
    handleRejectSubmission,
    handleCreateAnnouncement,
    handleDeleteAnnouncement,
    handleAddCoAdmin,
    handleRemoveCoAdmin,
  };
}
