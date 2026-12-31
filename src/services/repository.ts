import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { createSafeId } from '../lib/format.ts';
import {
  BATCH_2026_DEMO_DOCUMENTS,
  DEFAULT_LLM_CONFIGS,
  DEFAULT_TEMPLATE_META,
  DEFAULT_TEMPLATE_SECTIONS,
  DEMO_DOCUMENTS_SEED,
  type DemoDocumentSeed,
} from '../lib/seedData.ts';
import {
  syncDeleteDocument,
  syncDeleteUser,
  syncPatchUser,
  syncSaveDocument,
} from '../utils/supabaseSyncClient.ts';
import type {
  AuditLogRecord,
  BatchSaveMode,
  DocumentRecord,
  DocumentSectionRecord,
  DocumentStatus,
  DocumentVersionRecord,
  LlmConfigRecord,
  LlmProvider,
  SectionCitation,
  SourceType,
  TemplateRecord,
  TemplateSectionRecord,
  TemplateStatus,
  UserProfile,
  UserRole,
  UserStatus,
  VersionSectionSnapshot,
} from '../types.ts';

const BOOTSTRAP_ADMIN_EMAIL = 'yunkimseo0@gmail.com';

// --- Audit Logging (Immutable Append-Only) ---
export async function logAuditEvent(params: {
  actor: UserProfile;
  action: string;
  entityType: string;
  entityId: string;
  entityName?: string;
  details: string;
  modelName?: string;
  processingMs?: number;
  tokenCount?: number;
}): Promise<void> {
  const logId = createSafeId('log');
  const path = `auditLogs/${logId}`;
  try {
    const payload: Record<string, unknown> = {
      action: params.action.slice(0, 80),
      entityType: params.entityType.slice(0, 50),
      entityId: params.entityId.slice(0, 128),
      actorId: params.actor.uid,
      actorEmail: params.actor.email.slice(0, 200),
      actorName: params.actor.displayName.slice(0, 120),
      actorRole: params.actor.role,
      details: params.details.slice(0, 1000),
      createdAt: serverTimestamp(),
    };
    if (params.entityName) payload.entityName = params.entityName.slice(0, 200);
    if (params.modelName) payload.modelName = params.modelName.slice(0, 120);
    if (typeof params.processingMs === 'number') payload.processingMs = Math.max(0, Math.round(params.processingMs));
    if (typeof params.tokenCount === 'number') payload.tokenCount = Math.max(0, Math.round(params.tokenCount));

    await setDoc(doc(db, 'auditLogs', logId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listAuditLogs(maxCount = 80): Promise<AuditLogRecord[]> {
  try {
    const q = query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

// --- Users & RBAC ---
export async function syncUserProfileOnSignIn(authUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<UserProfile> {
  const email = (authUser.email || '').trim();
  const ref = doc(db, 'users', authUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return { ...data, uid: snap.id };
    }

    const isBootstrap = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const profilePayload: Record<string, unknown> = {
      uid: authUser.uid,
      email,
      displayName: (authUser.displayName || email.split('@')[0] || 'Người dùng').slice(0, 120),
      role: isBootstrap ? 'admin' : 'editor',
      status: 'active',
      department: isBootstrap ? 'Ban Quản trị Hệ thống' : 'Phòng Nghiệp vụ',
      createdAt: serverTimestamp(),
      createdBy: authUser.uid,
      updatedAt: serverTimestamp(),
      updatedBy: authUser.uid,
    };

    await setDoc(ref, profilePayload);
    const createdSnap = await getDoc(ref);
    const profile = { ...(createdSnap.data() as UserProfile), uid: createdSnap.id };

    await logAuditEvent({
      actor: profile,
      action: 'LOGIN_REGISTER',
      entityType: 'user',
      entityId: profile.uid,
      entityName: profile.email,
      details: `Khởi tạo tài khoản lần đầu với vai trò ${profile.role}`,
    });

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${authUser.uid}`);
  }
}

export async function listAllUsers(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'users'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function updateUserRoleOrStatus(params: {
  actor: UserProfile;
  targetUid: string;
  targetEmail: string;
  updates: { role?: UserRole; status?: UserStatus; department?: string; displayName?: string };
}): Promise<void> {
  const path = `users/${params.targetUid}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    };
    if (params.updates.role !== undefined) payload.role = params.updates.role;
    if (params.updates.status !== undefined) payload.status = params.updates.status;
    if (params.updates.department !== undefined) payload.department = params.updates.department.slice(0, 100);
    if (params.updates.displayName !== undefined) payload.displayName = params.updates.displayName.slice(0, 120);

    await updateDoc(doc(db, 'users', params.targetUid), payload);

    const supaPatch = await syncPatchUser(params.targetUid, {
      ...(params.updates.role !== undefined ? { role: params.updates.role } : {}),
      ...(params.updates.status !== undefined ? { status: params.updates.status } : {}),
      ...(params.updates.department !== undefined ? { department: params.updates.department } : {}),
    });
    if (supaPatch.configured && !supaPatch.ok && supaPatch.error) {
      throw new Error(supaPatch.error);
    }

    await logAuditEvent({
      actor: params.actor,
      action: params.updates.role ? 'USER_ROLE_UPDATED' : 'USER_STATUS_UPDATED',
      entityType: 'user',
      entityId: params.targetUid,
      entityName: params.targetEmail,
      details: `Cập nhật tài khoản: ${JSON.stringify(params.updates)}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createOrInviteUser(params: {
  actor: UserProfile;
  email: string;
  displayName: string;
  role: UserRole;
  department: string;
}): Promise<UserProfile> {
  const email = params.email.trim().toLowerCase().slice(0, 200);
  const displayName = params.displayName.trim().slice(0, 120);
  const department = params.department.trim().slice(0, 100);

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Địa chỉ email không hợp lệ.');
  }
  if (!displayName) {
    throw new Error('Vui lòng nhập họ và tên người dùng.');
  }

  const existingSnap = await getDocs(
    query(collection(db, 'users'), where('email', '==', email), limit(1))
  );
  if (!existingSnap.empty) {
    throw new Error(`Email ${email} đã tồn tại trong danh sách người dùng.`);
  }

  const newUid = createSafeId('usr');
  const path = `users/${newUid}`;
  try {
    await setDoc(doc(db, 'users', newUid), {
      uid: newUid,
      email,
      displayName,
      role: params.role,
      status: 'active',
      department,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    });

    await logAuditEvent({
      actor: params.actor,
      action: 'USER_INVITED',
      entityType: 'user',
      entityId: newUid,
      entityName: email,
      details: `Mời/thêm tài khoản ${displayName} (${email}) với vai trò ${params.role}${department ? `, phòng ban ${department}` : ''}`,
    });

    const createdSnap = await getDoc(doc(db, 'users', newUid));
    return { ...(createdSnap.data() as UserProfile), uid: createdSnap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserAccount(params: {
  actor: UserProfile;
  targetUid: string;
  targetEmail: string;
}): Promise<void> {
  if (params.targetUid === params.actor.uid) {
    throw new Error('Không thể tự xóa tài khoản đang đăng nhập.');
  }
  const path = `users/${params.targetUid}`;
  try {
    const supaDel = await syncDeleteUser(params.targetUid);
    if (supaDel.configured && !supaDel.ok && supaDel.error) {
      throw new Error(supaDel.error);
    }
    await deleteDoc(doc(db, 'users', params.targetUid));

    await logAuditEvent({
      actor: params.actor,
      action: 'USER_DELETED',
      entityType: 'user',
      entityId: params.targetUid,
      entityName: params.targetEmail,
      details: `Xóa tài khoản ${params.targetEmail} khỏi hệ thống`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateOwnProfile(params: {
  actor: UserProfile;
  displayName: string;
  department: string;
}): Promise<{ displayName: string; department: string }> {
  const path = `users/${params.actor.uid}`;
  const cleanName = params.displayName.trim().slice(0, 120);
  const cleanDepartment = params.department.trim().slice(0, 100);
  if (!cleanName) {
    throw new Error('Họ và tên hiển thị không được để trống.');
  }
  try {
    await updateDoc(doc(db, 'users', params.actor.uid), {
      displayName: cleanName,
      department: cleanDepartment,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    });

    await logAuditEvent({
      actor: { ...params.actor, displayName: cleanName, department: cleanDepartment },
      action: 'USER_PROFILE_UPDATED',
      entityType: 'user',
      entityId: params.actor.uid,
      entityName: params.actor.email,
      details: `Cập nhật hồ sơ cá nhân: ${cleanName}${cleanDepartment ? ` (${cleanDepartment})` : ''}`,
    });

    return { displayName: cleanName, department: cleanDepartment };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Templates & Fixed Sections ---
export async function listTemplates(): Promise<TemplateRecord[]> {
  try {
    const q = query(collection(db, 'templates'), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TemplateRecord, 'id'>) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'templates');
  }
}

export async function listTemplateSections(templateId: string): Promise<TemplateSectionRecord[]> {
  const path = `templates/${templateId}/sections`;
  try {
    const q = query(collection(db, 'templates', templateId, 'sections'), orderBy('order', 'asc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TemplateSectionRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTemplate(params: {
  actor: UserProfile;
  name: string;
  description: string;
  category: string;
  status: TemplateStatus;
  sections: Array<{
    title: string;
    order: number;
    promptGuide: string;
    isRequired: boolean;
    suggestedMaxLength: number;
  }>;
}): Promise<string> {
  const templateId = createSafeId('tmpl');
  const path = `templates/${templateId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'templates', templateId), {
      name: params.name.trim().slice(0, 160),
      description: params.description.trim().slice(0, 1000),
      category: params.category.trim().slice(0, 80) || 'Tổng hợp',
      status: params.status,
      version: 1,
      sectionCount: params.sections.length,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      createdByName: params.actor.displayName,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    });

    for (const sec of params.sections) {
      const secId = createSafeId('sec');
      batch.set(doc(db, 'templates', templateId, 'sections', secId), {
        title: sec.title.trim().slice(0, 160),
        order: Math.max(1, Math.round(sec.order)),
        promptGuide: sec.promptGuide.trim().slice(0, 1500),
        isRequired: Boolean(sec.isRequired),
        suggestedMaxLength: Math.min(10000, Math.max(50, Math.round(sec.suggestedMaxLength || 600))),
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
    }

    await batch.commit();

    await logAuditEvent({
      actor: params.actor,
      action: 'TEMPLATE_CREATED',
      entityType: 'template',
      entityId: templateId,
      entityName: params.name,
      details: `Tạo đề cương mẫu mới gồm ${params.sections.length} mục cố định.`,
    });

    return templateId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTemplateMeta(params: {
  actor: UserProfile;
  templateId: string;
  templateName: string;
  updates: {
    name?: string;
    description?: string;
    category?: string;
    status?: TemplateStatus;
    version?: number;
    sectionCount?: number;
  };
}): Promise<void> {
  const path = `templates/${params.templateId}`;
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    };
    if (params.updates.name !== undefined) payload.name = params.updates.name.trim().slice(0, 160);
    if (params.updates.description !== undefined) payload.description = params.updates.description.trim().slice(0, 1000);
    if (params.updates.category !== undefined) payload.category = params.updates.category.trim().slice(0, 80);
    if (params.updates.status !== undefined) payload.status = params.updates.status;
    if (params.updates.version !== undefined) payload.version = Math.max(1, Math.round(params.updates.version));
    if (params.updates.sectionCount !== undefined) payload.sectionCount = Math.max(0, Math.round(params.updates.sectionCount));

    await updateDoc(doc(db, 'templates', params.templateId), payload);

    await logAuditEvent({
      actor: params.actor,
      action: params.updates.status ? 'TEMPLATE_STATUS_CHANGED' : 'TEMPLATE_UPDATED',
      entityType: 'template',
      entityId: params.templateId,
      entityName: params.updates.name || params.templateName,
      details: `Cập nhật đề cương mẫu: ${JSON.stringify(params.updates)}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertTemplateSection(params: {
  actor: UserProfile;
  templateId: string;
  templateName: string;
  sectionId?: string;
  section: {
    title: string;
    order: number;
    promptGuide: string;
    isRequired: boolean;
    suggestedMaxLength: number;
  };
  newTotalCount?: number;
}): Promise<void> {
  const secId = params.sectionId || createSafeId('sec');
  const path = `templates/${params.templateId}/sections/${secId}`;
  try {
    if (params.sectionId) {
      await updateDoc(doc(db, 'templates', params.templateId, 'sections', secId), {
        title: params.section.title.trim().slice(0, 160),
        order: Math.max(1, Math.round(params.section.order)),
        promptGuide: params.section.promptGuide.trim().slice(0, 1500),
        isRequired: Boolean(params.section.isRequired),
        suggestedMaxLength: Math.min(10000, Math.max(50, Math.round(params.section.suggestedMaxLength))),
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
    } else {
      await setDoc(doc(db, 'templates', params.templateId, 'sections', secId), {
        title: params.section.title.trim().slice(0, 160),
        order: Math.max(1, Math.round(params.section.order)),
        promptGuide: params.section.promptGuide.trim().slice(0, 1500),
        isRequired: Boolean(params.section.isRequired),
        suggestedMaxLength: Math.min(10000, Math.max(50, Math.round(params.section.suggestedMaxLength))),
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
      });
    }

    if (typeof params.newTotalCount === 'number') {
      await updateDoc(doc(db, 'templates', params.templateId), {
        sectionCount: params.newTotalCount,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
        updatedByName: params.actor.displayName,
      });
    }

    await logAuditEvent({
      actor: params.actor,
      action: params.sectionId ? 'TEMPLATE_SECTION_UPDATED' : 'TEMPLATE_SECTION_ADDED',
      entityType: 'template',
      entityId: params.templateId,
      entityName: params.templateName,
      details: `${params.sectionId ? 'Chỉnh sửa' : 'Thêm'} mục cố định: "${params.section.title}"`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteTemplateSection(params: {
  actor: UserProfile;
  templateId: string;
  templateName: string;
  sectionId: string;
  sectionTitle: string;
  newTotalCount: number;
}): Promise<void> {
  const path = `templates/${params.templateId}/sections/${params.sectionId}`;
  try {
    await deleteDoc(doc(db, 'templates', params.templateId, 'sections', params.sectionId));
    await updateDoc(doc(db, 'templates', params.templateId), {
      sectionCount: Math.max(0, params.newTotalCount),
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    });
    await logAuditEvent({
      actor: params.actor,
      action: 'TEMPLATE_SECTION_DELETED',
      entityType: 'template',
      entityId: params.templateId,
      entityName: params.templateName,
      details: `Xóa mục "${params.sectionTitle}" khỏi đề cương mẫu.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Documents, Filled Sections & Version Snapshots ---
export async function listDocuments(user: UserProfile): Promise<DocumentRecord[]> {
  try {
    // Viewers strictly query approved documents to satisfy security rules
    const q =
      user.role === 'viewer'
        ? query(collection(db, 'documents'), where('status', '==', 'approved'), limit(100))
        : query(collection(db, 'documents'), orderBy('updatedAt', 'desc'), limit(100));

    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DocumentRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'documents');
  }
}

export async function getDocumentDetails(documentId: string): Promise<{
  document: DocumentRecord;
  sections: DocumentSectionRecord[];
  versions: DocumentVersionRecord[];
} | null> {
  try {
    const docSnap = await getDoc(doc(db, 'documents', documentId));
    if (!docSnap.exists()) return null;

    const [secSnap, verSnap] = await Promise.all([
      getDocs(query(collection(db, 'documents', documentId, 'sections'), orderBy('order', 'asc'), limit(50))),
      getDocs(
        query(collection(db, 'documents', documentId, 'versions'), orderBy('versionNumber', 'desc'), limit(40))
      ),
    ]);

    return {
      document: { id: docSnap.id, ...(docSnap.data() as Omit<DocumentRecord, 'id'>) },
      sections: secSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DocumentSectionRecord, 'id'>),
      })),
      versions: verSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DocumentVersionRecord, 'id'>),
      })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `documents/${documentId}`);
  }
}

export async function saveAutofillDocument(params: {
  actor: UserProfile;
  existingDocumentId?: string;
  currentVersion?: number;
  title: string;
  docCode?: string;
  templateId: string;
  templateName: string;
  sourceType: SourceType;
  sourceFileName?: string;
  sourceFiles?: string[];
  sourceExcerpt: string;
  modelUsed: string;
  processingMs: number;
  tokenCount: number;
  sections: Array<{
    sectionId: string;
    order: number;
    title: string;
    status: 'filled' | 'missing';
    content: string;
    missingHint: string;
    missingQuestions?: string[];
    citations: SectionCitation[];
    isRequired?: boolean;
    suggestedMaxLength?: number;
  }>;
}): Promise<{ documentId: string; versionNumber: number }> {
  const isNew = !params.existingDocumentId;
  const documentId = params.existingDocumentId || createSafeId('doc');
  const nextVersion = (params.currentVersion || 0) + 1;
  const filledCount = params.sections.filter((s) => s.status === 'filled').length;
  const missingSections = params.sections.filter((s) => s.status === 'missing');
  const missingCount = missingSections.length;
  const missingSectionTitles = missingSections.map((s) => s.title.slice(0, 160));
  const path = `documents/${documentId}`;

  try {
    const batch = writeBatch(db);
    const docRef = doc(db, 'documents', documentId);

    const commonFields: Record<string, unknown> = {
      title: params.title.trim().slice(0, 200),
      sourceType: params.sourceType,
      sourceFileName: (params.sourceFileName || '').slice(0, 500),
      sourceFiles: (params.sourceFiles || []).slice(0, 20),
      sourceExcerpt: params.sourceExcerpt.slice(0, 59000),
      modelUsed: params.modelUsed.slice(0, 120),
      currentVersion: nextVersion,
      filledCount,
      missingCount,
      totalSections: params.sections.length,
      missingSectionTitles,
      totalTokens: Math.max(0, Math.round(params.tokenCount)),
      processingMs: Math.max(0, Math.round(params.processingMs)),
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    };

    if (isNew) {
      const codeYear = new Date().getFullYear();
      const shortRand = documentId.slice(-3).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      batch.set(docRef, {
        ...commonFields,
        docCode: params.docCode || `DF-${codeYear}-${shortRand}`,
        templateId: params.templateId,
        templateName: params.templateName.slice(0, 160),
        status: 'draft',
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
        createdByName: params.actor.displayName,
      });
    } else {
      batch.update(docRef, commonFields);
    }

    const snapshot: VersionSectionSnapshot[] = [];

    for (const sec of params.sections) {
      const secRef = doc(db, 'documents', documentId, 'sections', sec.sectionId);
      const safeCitations = (sec.citations || []).slice(0, 12);
      const safeQuestions = (sec.missingQuestions || []).slice(0, 10);
      const secData = {
        order: sec.order,
        title: sec.title.slice(0, 160),
        content: sec.content.slice(0, 19500),
        status: sec.status,
        missingHint: (sec.missingHint || '').slice(0, 950),
        missingQuestions: safeQuestions,
        citations: safeCitations,
        isRequired: Boolean(sec.isRequired),
        suggestedMaxLength: sec.suggestedMaxLength || 600,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
        updatedByName: params.actor.displayName,
      };
      batch.set(secRef, secData);
      snapshot.push({
        id: sec.sectionId,
        order: sec.order,
        title: sec.title.slice(0, 160),
        content: sec.content.slice(0, 19500),
        status: sec.status,
        missingHint: (sec.missingHint || '').slice(0, 950),
        missingQuestions: safeQuestions,
        citations: safeCitations,
      });
    }

    const verId = `v${nextVersion}_${createSafeId('ver')}`;
    batch.set(doc(db, 'documents', documentId, 'versions', verId), {
      versionNumber: nextVersion,
      label: `v${nextVersion}`,
      changeNote: `AI (${params.modelUsed}) điền tự động ${filledCount}/${params.sections.length} mục từ ${
        params.sourceFileName || 'văn bản nguồn'
      }.`,
      sourceAction: 'ai_autofill',
      modelUsed: params.modelUsed.slice(0, 120),
      sectionsSnapshot: snapshot,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      createdByName: params.actor.displayName,
    });

    await batch.commit();

    await logAuditEvent({
      actor: params.actor,
      action: 'LLM_AUTOFILL',
      entityType: 'document',
      entityId: documentId,
      entityName: params.title,
      details: `Điền tự động phiên bản v${nextVersion}: ${filledCount} đã điền, ${missingCount} cần bổ sung.`,
      modelName: params.modelUsed,
      processingMs: params.processingMs,
      tokenCount: params.tokenCount,
    });

    void syncSaveDocument({
      id: documentId,
      template_id: params.templateId,
      title: params.title,
      status: 'draft',
      version_number: nextVersion,
      payload: {
        sections: snapshot,
        sourceFileName: params.sourceFileName || '',
        modelUsed: params.modelUsed,
      },
    });

    return { documentId, versionNumber: nextVersion };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBatchCycleUpdateDocument(params: {
  actor: UserProfile;
  saveMode: BatchSaveMode;
  sourceKind: 'document' | 'template';
  sourceDocumentId?: string;
  currentVersion?: number;
  title: string;
  originalTitle?: string;
  templateId: string;
  templateName: string;
  oldCycle: string;
  newCycle: string;
  sourceType: SourceType;
  sourceFileName: string;
  sourceFiles: string[];
  sourceExcerpt: string;
  modelUsed: string;
  processingMs: number;
  tokenCount: number;
  oldSections: VersionSectionSnapshot[];
  updatedSections: Array<{
    sectionId: string;
    order: number;
    title: string;
    status: 'filled' | 'missing' | 'edited';
    content: string;
    missingHint: string;
    missingQuestions: string[];
    citations: SectionCitation[];
    isRequired?: boolean;
    suggestedMaxLength?: number;
  }>;
}): Promise<{ documentId: string; versionNumber: number; backupVersionNumber?: number }> {
  const shouldOverwrite =
    params.saveMode === 'overwrite' &&
    params.sourceKind === 'document' &&
    Boolean(params.sourceDocumentId);

  const documentId = shouldOverwrite ? (params.sourceDocumentId as string) : createSafeId('doc');
  const baseVersion = shouldOverwrite ? Math.max(1, params.currentVersion || 1) : 0;
  const backupVersionNumber = shouldOverwrite ? baseVersion : undefined;
  const nextVersion = shouldOverwrite ? baseVersion + 1 : 1;

  const filledCount = params.updatedSections.filter((s) => s.status !== 'missing').length;
  const missingSections = params.updatedSections.filter((s) => s.status === 'missing');
  const missingCount = missingSections.length;
  const missingSectionTitles = missingSections.map((s) => s.title.slice(0, 160));
  const path = `documents/${documentId}`;

  const cycleLabel =
    params.oldCycle && params.newCycle
      ? `${params.oldCycle} → ${params.newCycle}`
      : params.newCycle || params.oldCycle || 'chu kỳ mới';

  try {
    const batch = writeBatch(db);
    const docRef = doc(db, 'documents', documentId);

    const commonFields: Record<string, unknown> = {
      title: params.title.trim().slice(0, 200),
      sourceType: params.sourceType,
      sourceFileName: (params.sourceFileName || '').slice(0, 500),
      sourceFiles: (params.sourceFiles || []).slice(0, 20),
      sourceExcerpt: params.sourceExcerpt.slice(0, 59000),
      modelUsed: params.modelUsed.slice(0, 120),
      currentVersion: nextVersion,
      filledCount,
      missingCount,
      totalSections: params.updatedSections.length,
      missingSectionTitles,
      totalTokens: Math.max(0, Math.round(params.tokenCount)),
      processingMs: Math.max(0, Math.round(params.processingMs)),
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    };

    if (!shouldOverwrite) {
      const codeYearMatch = (params.newCycle || '').match(/\b(20\d{2})\b/);
      const codeYear = codeYearMatch ? codeYearMatch[1] : String(new Date().getFullYear());
      const shortRand = documentId.slice(-3).toUpperCase().replace(/[^A-Z0-9]/g, 'X');
      batch.set(docRef, {
        ...commonFields,
        docCode: `DF-${codeYear}-${shortRand}`,
        templateId: params.templateId,
        templateName: params.templateName.slice(0, 160),
        status: 'draft',
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
        createdByName: params.actor.displayName,
      });
    } else {
      batch.update(docRef, commonFields);

      // Tự động tạo bản sao lưu trước khi ghi đè trong Lịch sử Phiên bản
      const backupVerId = `v${baseVersion}_${createSafeId('bak')}`;
      const backupNote = `Bản sao lưu tự động trước khi ghi đè chu kỳ ${cycleLabel} (${params.originalTitle || params.title}).`.slice(
        0,
        390
      );
      batch.set(doc(db, 'documents', documentId, 'versions', backupVerId), {
        versionNumber: baseVersion,
        label: `v${baseVersion}-sao-luu`.slice(0, 24),
        changeNote: backupNote,
        sourceAction: 'manual_save',
        modelUsed: params.modelUsed.slice(0, 120),
        sectionsSnapshot: params.oldSections.slice(0, 50),
        createdAt: serverTimestamp(),
        createdBy: params.actor.uid,
        createdByName: params.actor.displayName,
      });
    }

    const newSnapshot: VersionSectionSnapshot[] = [];
    for (const sec of params.updatedSections) {
      const secRef = doc(db, 'documents', documentId, 'sections', sec.sectionId);
      const safeCitations = (sec.citations || []).slice(0, 12);
      const safeQuestions = (sec.missingQuestions || []).slice(0, 10);
      batch.set(secRef, {
        order: sec.order,
        title: sec.title.slice(0, 160),
        content: sec.content.slice(0, 19500),
        status: sec.status,
        missingHint: (sec.missingHint || '').slice(0, 950),
        missingQuestions: safeQuestions,
        citations: safeCitations,
        isRequired: Boolean(sec.isRequired),
        suggestedMaxLength: sec.suggestedMaxLength || 600,
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
        updatedByName: params.actor.displayName,
      });
      newSnapshot.push({
        id: sec.sectionId,
        order: sec.order,
        title: sec.title.slice(0, 160),
        content: sec.content.slice(0, 19500),
        status: sec.status,
        missingHint: (sec.missingHint || '').slice(0, 950),
        missingQuestions: safeQuestions,
        citations: safeCitations,
      });
    }

    const verId = `v${nextVersion}_${createSafeId('ver')}`;
    const verNote = shouldOverwrite
      ? `Cập nhật hàng loạt chu kỳ ${cycleLabel} (ghi đè có sao lưu tự động v${baseVersion}): ${filledCount}/${params.updatedSections.length} mục đạt, ${missingCount} cần rà soát bổ sung.`
      : `Bản sao chu kỳ ${cycleLabel}${params.originalTitle ? ` từ "${params.originalTitle}"` : ''}: ${filledCount}/${params.updatedSections.length} mục đạt, ${missingCount} cần rà soát bổ sung.`;

    batch.set(doc(db, 'documents', documentId, 'versions', verId), {
      versionNumber: nextVersion,
      label: `v${nextVersion}`,
      changeNote: verNote.slice(0, 390),
      sourceAction: 'ai_autofill',
      modelUsed: params.modelUsed.slice(0, 120),
      sectionsSnapshot: newSnapshot,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      createdByName: params.actor.displayName,
    });

    await batch.commit();

    await logAuditEvent({
      actor: params.actor,
      action: shouldOverwrite ? 'BATCH_CYCLE_OVERWRITE' : 'BATCH_CYCLE_COPY',
      entityType: 'document',
      entityId: documentId,
      entityName: params.title,
      details: `${shouldOverwrite ? 'Ghi đè có sao lưu' : 'Tạo bản sao phiên bản mới'} chu kỳ ${cycleLabel} (v${nextVersion}): ${filledCount} đã điền, ${missingCount} cần rà soát bổ sung.`,
      modelName: params.modelUsed,
      processingMs: params.processingMs,
      tokenCount: params.tokenCount,
    });

    return { documentId, versionNumber: nextVersion, backupVersionNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveManualSectionEdit(params: {
  actor: UserProfile;
  documentId: string;
  documentTitle: string;
  currentVersion: number;
  allSections: DocumentSectionRecord[];
  editedSectionId: string;
  newContent: string;
  sourceAction: 'manual_save' | 'ai_rewrite';
  changeNote: string;
  modelUsed?: string;
  processingMs?: number;
  tokenCount?: number;
}): Promise<number> {
  const nextVersion = params.currentVersion + 1;
  const isMissing = params.newContent.trim().startsWith('[Cần bổ sung thông tin]');
  const updatedStatus = params.sourceAction === 'manual_save' ? (isMissing ? 'missing' : 'edited') : isMissing ? 'missing' : 'filled';

  const updatedList = params.allSections.map((s) =>
    s.id === params.editedSectionId
      ? { ...s, content: params.newContent.trim(), status: updatedStatus as DocumentSectionRecord['status'] }
      : s
  );

  const filledCount = updatedList.filter((s) => s.status !== 'missing').length;
  const missingSections = updatedList.filter((s) => s.status === 'missing');
  const missingCount = missingSections.length;
  const missingSectionTitles = missingSections.map((s) => s.title.slice(0, 160));
  const path = `documents/${params.documentId}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'documents', params.documentId, 'sections', params.editedSectionId), {
      content: params.newContent.trim().slice(0, 19500),
      status: updatedStatus,
      missingHint: isMissing ? 'Nội dung vẫn đang đánh dấu cần bổ sung thông tin.' : '',
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    });

    batch.update(doc(db, 'documents', params.documentId), {
      currentVersion: nextVersion,
      filledCount,
      missingCount,
      missingSectionTitles,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    });

    const snapshot: VersionSectionSnapshot[] = updatedList.map((s) => ({
      id: s.id,
      order: s.order,
      title: s.title,
      content: s.content,
      status: s.status,
      missingHint: s.missingHint || '',
      missingQuestions: s.missingQuestions || [],
      citations: s.citations || [],
    }));

    const verId = `v${nextVersion}_${createSafeId('ver')}`;
    const verPayload: Record<string, unknown> = {
      versionNumber: nextVersion,
      label: `v${nextVersion}`,
      changeNote: params.changeNote.slice(0, 400),
      sourceAction: params.sourceAction,
      sectionsSnapshot: snapshot,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      createdByName: params.actor.displayName,
    };
    if (params.modelUsed) verPayload.modelUsed = params.modelUsed.slice(0, 120);

    batch.set(doc(db, 'documents', params.documentId, 'versions', verId), verPayload);
    await batch.commit();

    await logAuditEvent({
      actor: params.actor,
      action: params.sourceAction === 'ai_rewrite' ? 'LLM_REWRITE_SECTION' : 'SECTION_MANUAL_SAVE',
      entityType: 'document',
      entityId: params.documentId,
      entityName: params.documentTitle,
      details: `${params.changeNote} (tạo bản chụp v${nextVersion}).`,
      modelName: params.modelUsed,
      processingMs: params.processingMs,
      tokenCount: params.tokenCount,
    });

    return nextVersion;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateDocumentStatus(params: {
  actor: UserProfile;
  documentId: string;
  documentTitle: string;
  newStatus: DocumentStatus;
  newTitle?: string;
}): Promise<void> {
  const path = `documents/${params.documentId}`;
  try {
    const nowIso = new Date().toISOString();
    const payload: Record<string, unknown> = {
      status: params.newStatus,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    };
    if (params.newTitle) payload.title = params.newTitle.trim().slice(0, 200);
    if (params.newStatus === 'review') {
      payload.reviewRequestedAt = nowIso;
    } else if (params.newStatus === 'approved') {
      payload.approvedAt = nowIso;
      payload.approvedByName = params.actor.displayName.slice(0, 120);
    }

    await updateDoc(doc(db, 'documents', params.documentId), payload);
    const statusLabelMap: Record<DocumentStatus, string> = {
      draft: 'Bản nháp AI',
      review: 'Đang kiểm duyệt',
      approved: 'Đã phê duyệt',
      archived: 'Đã lưu trữ',
    };
    await logAuditEvent({
      actor: params.actor,
      action: params.newStatus === 'approved' ? 'DOCUMENT_APPROVED' : 'DOCUMENT_STATUS_UPDATED',
      entityType: 'document',
      entityId: params.documentId,
      entityName: params.newTitle || params.documentTitle,
      details: `Chuyển trạng thái đề cương sang "${statusLabelMap[params.newStatus]}".`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDocumentByAdmin(params: {
  actor: UserProfile;
  documentId: string;
  documentTitle: string;
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'documents', params.documentId));
    void syncDeleteDocument(params.documentId);
    await logAuditEvent({
      actor: params.actor,
      action: 'DOCUMENT_DELETED',
      entityType: 'document',
      entityId: params.documentId,
      entityName: params.documentTitle,
      details: `Xóa đề cương "${params.documentTitle}".`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documents/${params.documentId}`);
  }
}

export async function rollbackDocumentVersion(params: {
  actor: UserProfile;
  documentId: string;
  documentTitle: string;
  currentVersion: number;
  targetVersion: DocumentVersionRecord;
}): Promise<number> {
  const nextVersion = params.currentVersion + 1;
  const filledCount = params.targetVersion.sectionsSnapshot.filter((s) => s.status !== 'missing').length;
  const missingCount = params.targetVersion.sectionsSnapshot.filter((s) => s.status === 'missing').length;
  const path = `documents/${params.documentId}`;

  try {
    const batch = writeBatch(db);

    for (const snapSec of params.targetVersion.sectionsSnapshot) {
      batch.set(doc(db, 'documents', params.documentId, 'sections', snapSec.id), {
        order: snapSec.order,
        title: snapSec.title.slice(0, 160),
        content: snapSec.content.slice(0, 19500),
        status: snapSec.status,
        missingHint: (snapSec.missingHint || '').slice(0, 950),
        citations: (snapSec.citations || []).slice(0, 10),
        updatedAt: serverTimestamp(),
        updatedBy: params.actor.uid,
        updatedByName: params.actor.displayName,
      });
    }

    batch.update(doc(db, 'documents', params.documentId), {
      currentVersion: nextVersion,
      filledCount,
      missingCount,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
      updatedByName: params.actor.displayName,
    });

    const verId = `v${nextVersion}_${createSafeId('rb')}`;
    batch.set(doc(db, 'documents', params.documentId, 'versions', verId), {
      versionNumber: nextVersion,
      label: `v${nextVersion}`,
      changeNote: `Khôi phục nội dung từ phiên bản ${params.targetVersion.label}.`,
      sourceAction: 'rollback',
      sectionsSnapshot: params.targetVersion.sectionsSnapshot,
      createdAt: serverTimestamp(),
      createdBy: params.actor.uid,
      createdByName: params.actor.displayName,
    });

    await batch.commit();

    await logAuditEvent({
      actor: params.actor,
      action: 'DOCUMENT_ROLLBACK',
      entityType: 'document',
      entityId: params.documentId,
      entityName: params.documentTitle,
      details: `Khôi phục từ ${params.targetVersion.label} sang bản chụp mới v${nextVersion}.`,
    });

    return nextVersion;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- LLM Configs (non-secret metadata only) ---
export async function listLlmConfigs(): Promise<LlmConfigRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'llmConfigs'), limit(20)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LlmConfigRecord, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'llmConfigs');
  }
}

export async function saveLlmConfig(params: {
  actor: UserProfile;
  id: string;
  provider: LlmProvider;
  displayName: string;
  modelName: string;
  endpointUrl: string;
  isEnabled: boolean;
  isDefault: boolean;
}): Promise<void> {
  const path = `llmConfigs/${params.id}`;
  try {
    await setDoc(doc(db, 'llmConfigs', params.id), {
      provider: params.provider,
      displayName: params.displayName.trim().slice(0, 120),
      modelName: params.modelName.trim().slice(0, 120),
      endpointUrl: params.endpointUrl.trim().slice(0, 300),
      isEnabled: params.isEnabled,
      isDefault: params.isDefault,
      updatedAt: serverTimestamp(),
      updatedBy: params.actor.uid,
    });

    await logAuditEvent({
      actor: params.actor,
      action: 'LLM_CONFIG_UPDATED',
      entityType: 'llmConfig',
      entityId: params.id,
      entityName: params.displayName,
      details: `Cập nhật cấu hình model ${params.provider} / ${params.modelName} (bật: ${params.isEnabled}).`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Seed Initial 6-Section Enterprise Template, Demo Documents & Default LLM Configs ---
async function writeDemoDocumentList(
  actor: UserProfile,
  seeds: DemoDocumentSeed[],
  overwriteExisting: boolean
): Promise<number> {
  let written = 0;
  for (const seed of seeds) {
    const docRef = doc(db, 'documents', seed.id);
    if (!overwriteExisting) {
      const exists = await getDoc(docRef);
      if (exists.exists()) continue;
    }

    const filledCount = seed.sections.filter((s) => s.status !== 'missing').length;
    const missingSections = seed.sections.filter((s) => s.status === 'missing');
    const batch = writeBatch(db);

    const docPayload: Record<string, unknown> = {
      docCode: seed.docCode,
      title: seed.title,
      templateId: DEFAULT_TEMPLATE_META.id,
      templateName: DEFAULT_TEMPLATE_META.name,
      status: seed.status,
      sourceType: seed.sourceType,
      sourceFileName: seed.sourceFileName,
      sourceFiles: seed.sourceFiles,
      sourceExcerpt: seed.sourceExcerpt,
      modelUsed: seed.modelUsed,
      currentVersion: seed.currentVersion,
      filledCount,
      missingCount: missingSections.length,
      totalSections: seed.sections.length,
      missingSectionTitles: missingSections.map((s) => s.title),
      totalTokens: seed.totalTokens,
      processingMs: seed.processingMs,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      createdByName: actor.displayName,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
      updatedByName: actor.displayName,
    };
    if (seed.reviewRequestedAt) docPayload.reviewRequestedAt = seed.reviewRequestedAt;
    if (seed.approvedAt) docPayload.approvedAt = seed.approvedAt;
    if (seed.approvedByName) docPayload.approvedByName = seed.approvedByName;

    batch.set(docRef, docPayload);

    const snapshot: VersionSectionSnapshot[] = [];
    for (const sec of seed.sections) {
      batch.set(doc(db, 'documents', seed.id, 'sections', sec.id), {
        order: sec.order,
        title: sec.title,
        content: sec.content,
        status: sec.status,
        missingHint: sec.missingHint,
        missingQuestions: sec.missingQuestions,
        citations: sec.citations,
        isRequired: sec.isRequired,
        suggestedMaxLength: sec.suggestedMaxLength,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
        updatedByName: actor.displayName,
      });
      snapshot.push({
        id: sec.id,
        order: sec.order,
        title: sec.title,
        content: sec.content,
        status: sec.status,
        missingHint: sec.missingHint,
        missingQuestions: sec.missingQuestions,
        citations: sec.citations,
      });
    }

    const verId = `v${seed.currentVersion}_demo_seed`;
    batch.set(doc(db, 'documents', seed.id, 'versions', verId), {
      versionNumber: seed.currentVersion,
      label: `v${seed.currentVersion}`,
      changeNote: `Khởi tạo dữ liệu mẫu (${seed.docCode}) gồm ${filledCount}/${seed.sections.length} mục đã điền.`,
      sourceAction: 'ai_autofill',
      modelUsed: seed.modelUsed,
      sectionsSnapshot: snapshot,
      createdAt: serverTimestamp(),
      createdBy: actor.uid,
      createdByName: actor.displayName,
    });

    await batch.commit();
    written += 1;
  }
  return written;
}

async function writeDemoDocuments(actor: UserProfile, overwriteExisting: boolean): Promise<number> {
  return writeDemoDocumentList(
    actor,
    [...DEMO_DOCUMENTS_SEED, ...BATCH_2026_DEMO_DOCUMENTS],
    overwriteExisting
  );
}

/**
 * Bổ sung 4 bộ đề cương mẫu chu kỳ năm 2026 mà không ghi đè dữ liệu hiện có của người dùng.
 */
export async function ensureBatch2026DemoDocuments(actor: UserProfile): Promise<number> {
  try {
    const existingTmpl = await getDoc(doc(db, 'templates', DEFAULT_TEMPLATE_META.id));
    if (!existingTmpl.exists()) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'templates', DEFAULT_TEMPLATE_META.id), {
        name: DEFAULT_TEMPLATE_META.name,
        description: DEFAULT_TEMPLATE_META.description,
        category: DEFAULT_TEMPLATE_META.category,
        status: DEFAULT_TEMPLATE_META.status,
        version: DEFAULT_TEMPLATE_META.version,
        sectionCount: DEFAULT_TEMPLATE_SECTIONS.length,
        createdAt: serverTimestamp(),
        createdBy: actor.uid,
        createdByName: actor.displayName,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
        updatedByName: actor.displayName,
      });
      for (const sec of DEFAULT_TEMPLATE_SECTIONS) {
        batch.set(doc(db, 'templates', DEFAULT_TEMPLATE_META.id, 'sections', sec.id), {
          title: sec.title,
          order: sec.order,
          promptGuide: sec.promptGuide,
          isRequired: sec.isRequired,
          suggestedMaxLength: sec.suggestedMaxLength,
          createdAt: serverTimestamp(),
          createdBy: actor.uid,
          updatedAt: serverTimestamp(),
          updatedBy: actor.uid,
        });
      }
      await batch.commit();
    }

    const written = await writeDemoDocumentList(actor, BATCH_2026_DEMO_DOCUMENTS, false);
    if (written > 0) {
      await logAuditEvent({
        actor,
        action: 'SYSTEM_SEED_BATCH_2026',
        entityType: 'document',
        entityId: DEFAULT_TEMPLATE_META.id,
        entityName: 'Bộ đề cương mẫu năm 2026',
        details: `Nạp bổ sung ${written} bộ đề cương mẫu chu kỳ năm 2026 để chạy thử cập nhật hàng loạt.`,
      });
    }
    return written;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'documents');
  }
}

export async function seedEnterpriseDefaults(
  actor: UserProfile,
  options?: { forceRestore?: boolean }
): Promise<void> {
  const forceRestore = Boolean(options?.forceRestore);
  try {
    const existingTmpl = await getDoc(doc(db, 'templates', DEFAULT_TEMPLATE_META.id));
    if (!existingTmpl.exists() || (forceRestore && actor.role === 'admin')) {
      const batch = writeBatch(db);
      batch.set(doc(db, 'templates', DEFAULT_TEMPLATE_META.id), {
        name: DEFAULT_TEMPLATE_META.name,
        description: DEFAULT_TEMPLATE_META.description,
        category: DEFAULT_TEMPLATE_META.category,
        status: DEFAULT_TEMPLATE_META.status,
        version: DEFAULT_TEMPLATE_META.version,
        sectionCount: DEFAULT_TEMPLATE_SECTIONS.length,
        createdAt: serverTimestamp(),
        createdBy: actor.uid,
        createdByName: actor.displayName,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
        updatedByName: actor.displayName,
      });
      for (const sec of DEFAULT_TEMPLATE_SECTIONS) {
        batch.set(doc(db, 'templates', DEFAULT_TEMPLATE_META.id, 'sections', sec.id), {
          title: sec.title,
          order: sec.order,
          promptGuide: sec.promptGuide,
          isRequired: sec.isRequired,
          suggestedMaxLength: sec.suggestedMaxLength,
          createdAt: serverTimestamp(),
          createdBy: actor.uid,
          updatedAt: serverTimestamp(),
          updatedBy: actor.uid,
        });
      }
      await batch.commit();
    }

    if (actor.role === 'admin') {
      const cfgSnap = await getDocs(query(collection(db, 'llmConfigs'), limit(5)));
      if (cfgSnap.empty) {
        const batch = writeBatch(db);
        for (const cfg of DEFAULT_LLM_CONFIGS) {
          batch.set(doc(db, 'llmConfigs', cfg.id), {
            provider: cfg.provider,
            displayName: cfg.displayName,
            modelName: cfg.modelName,
            endpointUrl: cfg.endpointUrl,
            isEnabled: cfg.isEnabled,
            isDefault: cfg.isDefault,
            updatedAt: serverTimestamp(),
            updatedBy: actor.uid,
          });
        }
        await batch.commit();
      }
    }

    let docsWritten = 0;
    if (actor.role === 'admin' || actor.role === 'editor') {
      if (forceRestore) {
        docsWritten = await writeDemoDocuments(actor, true);
      } else {
        const docsSnap = await getDocs(query(collection(db, 'documents'), limit(1)));
        if (docsSnap.empty) {
          docsWritten = await writeDemoDocuments(actor, false);
        }
      }
    }

    await logAuditEvent({
      actor,
      action: 'SYSTEM_SEED_DEFAULTS',
      entityType: 'template',
      entityId: DEFAULT_TEMPLATE_META.id,
      entityName: DEFAULT_TEMPLATE_META.name,
      details: forceRestore
        ? `Khôi phục dữ liệu mẫu: 1 biểu mẫu chuẩn 6 mục và ${docsWritten} đề cương minh họa.`
        : `Khởi tạo mặc định: 1 biểu mẫu chuẩn 6 mục${docsWritten > 0 ? ` và ${docsWritten} đề cương mẫu` : ''}.`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'templates');
  }
}
