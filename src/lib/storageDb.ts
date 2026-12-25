import type {
  AssistantChatMessage,
  AssistantConversation,
  CreativePreferencesState,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningSessionEvent,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  SavedMusicTrackItem,
  StudioPreferences,
  UserFeedbackItem,
} from '../types/reel';
import { createDefaultCreativePreferences } from './assistantEngine';
import {
  createDefaultGlobalIntelligence,
  createDefaultIndividualMemory,
  validateAndNormalizeGlobalIntelligence,
  validateAndNormalizeIndividualMemory,
} from './learningEngine';

const DB_NAME = 'reelsuno_studio_db_v2';
const DB_VERSION = 4;
const STORE_PROJECTS = 'projects';
const STORE_DOWNLOADS = 'downloads';
const STORE_AUDIO = 'savedAudio';
const STORE_FAVORITES = 'favoriteShayari';
const STORE_CREATIVE_PREFS = 'creativePreferences';
const STORE_ASSISTANT_HISTORY = 'assistantHistory';
const STORE_ASSISTANT_CONVERSATIONS = 'assistantConversations';
const STORE_FEEDBACK = 'userFeedback';
const STORE_SAVED_MUSIC = 'savedMusicLibrary';
const STORE_LEARNING_MODELS = 'learningModels';
const STORE_PENDING_LEARNING = 'pendingLearningQueue';
const PREFS_KEY = 'reelsuno_preferences_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const name of [
        STORE_PROJECTS,
        STORE_DOWNLOADS,
        STORE_AUDIO,
        STORE_FAVORITES,
        STORE_CREATIVE_PREFS,
        STORE_ASSISTANT_HISTORY,
        STORE_ASSISTANT_CONVERSATIONS,
        STORE_FEEDBACK,
        STORE_SAVED_MUSIC,
        STORE_LEARNING_MODELS,
        STORE_PENDING_LEARNING,
      ]) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open IndexedDB.'));
  });
}

function scopedKey(uid: string | null | undefined, base = 'default'): string {
  return uid ? `uid:${uid}:${base}` : `guest:${base}`;
}

async function putRecord<T extends { id: string }>(storeName: string, record: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error(`Failed saving to ${storeName}.`));
    };
  });
}

async function getAllRecords<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as T[]) || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error(`Failed loading from ${storeName}.`));
    };
  });
}

async function deleteRecord(storeName: string, id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error(`Failed deleting from ${storeName}.`));
    };
  });
}

export function matchesOwnerScope(
  recordScope: string | undefined,
  uid: string | null | undefined,
  kind: string
): boolean {
  const expected = scopedKey(uid, kind);
  if (uid) {
    return recordScope === expected;
  }
  return !recordScope || recordScope === expected;
}

// ── Projects (UID-scoped) ──
export async function saveProjectLocal(
  project: ReelProject,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_PROJECTS, {
    ...project,
    ownerScope: scopedKey(uid, 'project'),
    updatedAt: new Date().toISOString(),
  });
}

export async function listProjectsLocal(uid?: string | null): Promise<ReelProject[]> {
  const items = await getAllRecords<ReelProject>(STORE_PROJECTS);
  return items
    .filter((item) => matchesOwnerScope(item.ownerScope, uid, 'project'))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteProjectLocal(projectId: string): Promise<void> {
  await deleteRecord(STORE_PROJECTS, projectId);
}

// ── Rendered Downloads (UID-scoped) ──
export async function saveRenderedDownload(
  item: RenderedDownloadItem,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_DOWNLOADS, {
    ...item,
    ownerScope: item.ownerScope || scopedKey(uid, 'download'),
  });
}

export async function listRenderedDownloads(
  uid?: string | null
): Promise<RenderedDownloadItem[]> {
  const items = await getAllRecords<RenderedDownloadItem>(STORE_DOWNLOADS);
  return items
    .filter((item) => matchesOwnerScope(item.ownerScope, uid, 'download'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteRenderedDownload(downloadId: string): Promise<void> {
  await deleteRecord(STORE_DOWNLOADS, downloadId);
}

// ── Saved Audio (UID-scoped) ──
export async function saveAudioLocal(
  item: SavedAudioItem,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_AUDIO, {
    ...item,
    ownerScope: scopedKey(uid, 'audio'),
  });
}

export async function listSavedAudioLocal(uid?: string | null): Promise<SavedAudioItem[]> {
  const items = await getAllRecords<SavedAudioItem>(STORE_AUDIO);
  return items
    .filter((item) => matchesOwnerScope(item.ownerScope, uid, 'audio'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteSavedAudioLocal(audioId: string): Promise<void> {
  await deleteRecord(STORE_AUDIO, audioId);
}

// ── Saved Private Music Library (UID-scoped) ──
export async function saveMusicTrackLocal(
  item: SavedMusicTrackItem,
  uid?: string | null
): Promise<SavedMusicTrackItem> {
  const record: SavedMusicTrackItem = {
    ...item,
    ownerScope: scopedKey(uid, 'music'),
  };
  await putRecord(STORE_SAVED_MUSIC, record);
  return record;
}

export async function listSavedMusicTracksLocal(
  uid?: string | null
): Promise<SavedMusicTrackItem[]> {
  const all = await getAllRecords<SavedMusicTrackItem>(STORE_SAVED_MUSIC);
  return all
    .filter((m) => matchesOwnerScope(m.ownerScope, uid, 'music'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteSavedMusicTrackLocal(trackId: string): Promise<void> {
  await deleteRecord(STORE_SAVED_MUSIC, trackId);
}

export async function toggleFavoriteMusicTrackLocal(
  track: SavedMusicTrackItem,
  uid?: string | null
): Promise<SavedMusicTrackItem> {
  const updated: SavedMusicTrackItem = {
    ...track,
    ownerScope: scopedKey(uid, 'music'),
    isFavorite: !track.isFavorite,
  };
  await putRecord(STORE_SAVED_MUSIC, updated);
  return updated;
}

export async function markMusicTrackUsedLocal(
  track: SavedMusicTrackItem,
  uid?: string | null
): Promise<SavedMusicTrackItem> {
  const updated: SavedMusicTrackItem = {
    ...track,
    ownerScope: scopedKey(uid, 'music'),
    lastUsedAt: new Date().toISOString(),
  };
  await putRecord(STORE_SAVED_MUSIC, updated);
  return updated;
}

// ── Favourite Shayari (UID-scoped) ──
export async function saveFavoriteShayariLocal(
  item: FavoriteShayariItem,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_FAVORITES, {
    ...item,
    ownerScope: scopedKey(uid, 'favorite'),
  });
}

export async function listFavoriteShayariLocal(
  uid?: string | null
): Promise<FavoriteShayariItem[]> {
  const items = await getAllRecords<FavoriteShayariItem>(STORE_FAVORITES);
  return items
    .filter((item) => matchesOwnerScope(item.ownerScope, uid, 'favorite'))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteFavoriteShayariLocal(favId: string): Promise<void> {
  await deleteRecord(STORE_FAVORITES, favId);
}

// ── User-Isolated Creative Preferences & Learning Memory ──
const PENDING_PREFS_SYNC_PREFIX = 'reelsuno_prefs_pending_sync_v1:';

export function markPrefsPendingSyncLocal(uid: string | null | undefined, pending: boolean): void {
  if (!uid) return;
  try {
    if (pending) {
      localStorage.setItem(`${PENDING_PREFS_SYNC_PREFIX}${uid}`, new Date().toISOString());
    } else {
      localStorage.removeItem(`${PENDING_PREFS_SYNC_PREFIX}${uid}`);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function hasPrefsPendingSyncLocal(uid: string | null | undefined): boolean {
  if (!uid) return false;
  try {
    return Boolean(localStorage.getItem(`${PENDING_PREFS_SYNC_PREFIX}${uid}`));
  } catch {
    return false;
  }
}

export async function loadCreativePreferencesRecordLocal(uid?: string | null): Promise<{
  prefs: CreativePreferencesState;
  hasStoredLocal: boolean;
}> {
  const key = scopedKey(uid, 'prefs');
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_CREATIVE_PREFS, 'readonly');
      const req = tx.objectStore(STORE_CREATIVE_PREFS).get(key);
      req.onsuccess = () => {
        db.close();
        const found = req.result as (CreativePreferencesState & { id: string }) | undefined;
        if (!found) {
          resolve({ prefs: createDefaultCreativePreferences(), hasStoredLocal: false });
          return;
        }
        resolve({
          prefs: {
            ...createDefaultCreativePreferences(),
            ...found,
            id: 'default',
            savedEntries: Array.isArray(found.savedEntries) ? found.savedEntries : [],
          },
          hasStoredLocal: true,
        });
      };
      req.onerror = () => {
        db.close();
        resolve({ prefs: createDefaultCreativePreferences(), hasStoredLocal: false });
      };
    });
  } catch {
    return { prefs: createDefaultCreativePreferences(), hasStoredLocal: false };
  }
}

export async function loadCreativePreferencesLocal(uid?: string | null): Promise<CreativePreferencesState> {
  const { prefs } = await loadCreativePreferencesRecordLocal(uid);
  return prefs;
}

export async function saveCreativePreferencesLocal(
  prefs: CreativePreferencesState,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_CREATIVE_PREFS, {
    ...prefs,
    id: scopedKey(uid, 'prefs'),
    updatedAt: prefs.updatedAt || new Date().toISOString(),
  });
}

export async function resetCreativePreferencesLocal(uid?: string | null): Promise<CreativePreferencesState> {
  const fresh = createDefaultCreativePreferences();
  await saveCreativePreferencesLocal(fresh, uid);
  return fresh;
}

// ── Assistant Chat History (scoped per UID) ──
export async function loadAssistantHistoryLocal(uid?: string | null): Promise<AssistantChatMessage[]> {
  const key = scopedKey(uid, 'history');
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_ASSISTANT_HISTORY, 'readonly');
      const req = tx.objectStore(STORE_ASSISTANT_HISTORY).get(key);
      req.onsuccess = () => {
        db.close();
        const rec = req.result as { id: string; messages: AssistantChatMessage[] } | undefined;
        resolve(Array.isArray(rec?.messages) ? rec.messages : []);
      };
      req.onerror = () => {
        db.close();
        resolve([]);
      };
    });
  } catch {
    return [];
  }
}

export async function saveAssistantHistoryLocal(
  messages: AssistantChatMessage[],
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_ASSISTANT_HISTORY, {
    id: scopedKey(uid, 'history'),
    messages: messages.slice(-60),
  });
}

// ── Multi-Thread Assistant Conversations (UID-scoped) ──
export async function listAssistantConversationsLocal(
  uid?: string | null
): Promise<AssistantConversation[]> {
  try {
    const all = await getAllRecords<AssistantConversation>(STORE_ASSISTANT_CONVERSATIONS);
    const filtered = all
      .filter((c) => matchesOwnerScope(c.ownerScope, uid, 'conv'))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (filtered.length > 0) return filtered;

    // Migrate legacy single-thread chat history once if present
    const legacyMessages = await loadAssistantHistoryLocal(uid);
    if (legacyMessages.length > 0) {
      const firstUserMsg = legacyMessages.find((m) => m.role === 'user')?.text || 'Saved Chat';
      const migrated: AssistantConversation = {
        id: `conv-${Date.now()}`,
        ownerScope: scopedKey(uid, 'conv'),
        title: firstUserMsg.slice(0, 60),
        messages: legacyMessages.slice(-60),
        createdAt: legacyMessages[0]?.createdAt || new Date().toISOString(),
        updatedAt: legacyMessages[legacyMessages.length - 1]?.createdAt || new Date().toISOString(),
      };
      await putRecord(STORE_ASSISTANT_CONVERSATIONS, migrated).catch(() => undefined);
      return [migrated];
    }
    return [];
  } catch {
    return [];
  }
}

export async function saveAssistantConversationLocal(
  conv: AssistantConversation,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_ASSISTANT_CONVERSATIONS, {
    ...conv,
    ownerScope: scopedKey(uid, 'conv'),
    messages: conv.messages.slice(-60),
    updatedAt: conv.updatedAt || new Date().toISOString(),
  });
}

export async function deleteAssistantConversationLocal(conversationId: string): Promise<void> {
  await deleteRecord(STORE_ASSISTANT_CONVERSATIONS, conversationId);
}

// ── User Feedback Log (scoped per UID) ──
export async function saveFeedbackLocal(item: UserFeedbackItem, uid?: string | null): Promise<void> {
  await putRecord(STORE_FEEDBACK, {
    ...item,
    id: item.id,
    _ownerScope: scopedKey(uid, 'fb'),
  } as UserFeedbackItem & { _ownerScope: string });
}

export async function listFeedbackLocal(uid?: string | null): Promise<UserFeedbackItem[]> {
  const scope = scopedKey(uid, 'fb');
  const all = await getAllRecords<UserFeedbackItem & { _ownerScope?: string }>(STORE_FEEDBACK);
  return all
    .filter((f) => f._ownerScope === scope)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteFeedbackLocal(id: string): Promise<void> {
  await deleteRecord(STORE_FEEDBACK, id);
}

// ── Studio Preferences (resolution, duration, low-end optimization) ──
export function loadStudioPreferences(): StudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        defaultResolution: '1080p',
        defaultDuration: 30,
        lowEndOptimization: false,
        showHindiTips: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return {
      defaultResolution: parsed.defaultResolution === '720p' ? '720p' : '1080p',
      defaultDuration:
        parsed.defaultDuration === 15 || parsed.defaultDuration === 45 || parsed.defaultDuration === 60
          ? parsed.defaultDuration
          : 30,
      lowEndOptimization: Boolean(parsed.lowEndOptimization),
      showHindiTips: parsed.showHindiTips !== false,
    };
  } catch {
    return {
      defaultResolution: '1080p',
      defaultDuration: 30,
      lowEndOptimization: false,
      showHindiTips: true,
    };
  }
}

export function saveStudioPreferences(prefs: StudioPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore quota errors
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(1)} KB`;
}

// ── Self-Learning Creative Memory (UID-scoped Local + Offline Fallback) ──
export async function loadIndividualCreativeMemoryLocal(
  uid?: string | null
): Promise<IndividualCreativeMemory> {
  const scope = scopedKey(uid, 'creativeModel');
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_LEARNING_MODELS, 'readonly');
      const req = tx.objectStore(STORE_LEARNING_MODELS).get(scope);
      req.onsuccess = () => {
        db.close();
        const found = req.result as (IndividualCreativeMemory & { id: string }) | undefined;
        if (!found) {
          resolve(createDefaultIndividualMemory(uid || 'guest'));
          return;
        }
        resolve(validateAndNormalizeIndividualMemory(found, uid || 'guest'));
      };
      req.onerror = () => {
        db.close();
        resolve(createDefaultIndividualMemory(uid || 'guest'));
      };
    });
  } catch {
    return createDefaultIndividualMemory(uid || 'guest');
  }
}

export async function saveIndividualCreativeMemoryLocal(
  memory: IndividualCreativeMemory,
  uid?: string | null
): Promise<void> {
  const normalized = validateAndNormalizeIndividualMemory(memory, uid || 'guest');
  await putRecord(STORE_LEARNING_MODELS, {
    ...normalized,
    id: scopedKey(uid, 'creativeModel'),
  });
}

export async function loadGlobalIntelligenceCacheLocal(): Promise<GlobalCreativeIntelligence> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_LEARNING_MODELS, 'readonly');
      const req = tx.objectStore(STORE_LEARNING_MODELS).get('global:aggregate');
      req.onsuccess = () => {
        db.close();
        const found = req.result as (GlobalCreativeIntelligence & { id: string }) | undefined;
        if (!found) {
          resolve(createDefaultGlobalIntelligence());
          return;
        }
        resolve(validateAndNormalizeGlobalIntelligence(found));
      };
      req.onerror = () => {
        db.close();
        resolve(createDefaultGlobalIntelligence());
      };
    });
  } catch {
    return createDefaultGlobalIntelligence();
  }
}

export async function saveGlobalIntelligenceCacheLocal(
  globalMem: GlobalCreativeIntelligence
): Promise<void> {
  const normalized = validateAndNormalizeGlobalIntelligence(globalMem);
  await putRecord(STORE_LEARNING_MODELS, {
    ...normalized,
    id: 'global:aggregate',
  });
}

export interface QueuedLearningRecord {
  id: string;
  uidScope: string;
  event: LearningSessionEvent;
  queuedAt: string;
}

export async function enqueuePendingLearningEventLocal(
  event: LearningSessionEvent,
  uid?: string | null
): Promise<void> {
  await putRecord(STORE_PENDING_LEARNING, {
    id: event.id,
    uidScope: uid || 'guest',
    event,
    queuedAt: new Date().toISOString(),
  });
}

export async function listPendingLearningEventsLocal(
  uid: string
): Promise<QueuedLearningRecord[]> {
  try {
    const all = await getAllRecords<QueuedLearningRecord>(STORE_PENDING_LEARNING);
    return all
      .filter((item) => item.uidScope === uid)
      .sort((a, b) => a.queuedAt.localeCompare(b.queuedAt))
      .slice(0, 25);
  } catch {
    return [];
  }
}

export async function removePendingLearningEventLocal(eventId: string): Promise<void> {
  await deleteRecord(STORE_PENDING_LEARNING, eventId).catch(() => undefined);
}

