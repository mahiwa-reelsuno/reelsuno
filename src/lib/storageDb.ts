import type {
  DesignedVoicePersona,
  DirectorChatMessage,
  EmotionProfile,
  FavoriteShayariItem,
  FavoriteVoiceEntry,
  LearningMemoryState,
  NarrationProjectItem,
  ReelProject,
  RenderedDownloadItem,
  SavedAudioItem,
  StudioPreferences,
} from '../types/reel';
import { createDefaultLearningMemory } from './localAssistant';

const DB_NAME = 'reelsuno_studio_db_v1';
const DB_VERSION = 4;
const STORE_PROJECTS = 'projects';
const STORE_DOWNLOADS = 'downloads';
const STORE_AUDIO = 'savedAudio';
const STORE_FAVORITES = 'favoriteShayari';
const STORE_PERSONAS = 'voicePersonas';
const STORE_NARRATIONS = 'narrationProjects';
const STORE_LEARNING = 'learningMemory';
const STORE_FAV_VOICES = 'favoriteVoices';
const STORE_DIRECTOR_HISTORY = 'directorHistory';
const STORE_EMOTIONS = 'emotionProfiles';
const PREFS_KEY = 'reelsuno_preferences_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DOWNLOADS)) {
        db.createObjectStore(STORE_DOWNLOADS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_AUDIO)) {
        db.createObjectStore(STORE_AUDIO, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FAVORITES)) {
        db.createObjectStore(STORE_FAVORITES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PERSONAS)) {
        db.createObjectStore(STORE_PERSONAS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_NARRATIONS)) {
        db.createObjectStore(STORE_NARRATIONS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_LEARNING)) {
        db.createObjectStore(STORE_LEARNING, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FAV_VOICES)) {
        db.createObjectStore(STORE_FAV_VOICES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_DIRECTOR_HISTORY)) {
        db.createObjectStore(STORE_DIRECTOR_HISTORY, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_EMOTIONS)) {
        db.createObjectStore(STORE_EMOTIONS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open IndexedDB.'));
  });
}

export async function saveProjectLocal(project: ReelProject): Promise<void> {
  const db = await openDatabase();
  const updated: ReelProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(updated);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save project locally.'));
    };
  });
}

export async function listProjectsLocal(): Promise<ReelProject[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const req = tx.objectStore(STORE_PROJECTS).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as ReelProject[]) || [];
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load saved projects.'));
    };
  });
}

export async function deleteProjectLocal(projectId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).delete(projectId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete project.'));
    };
  });
}

export async function saveRenderedDownload(item: RenderedDownloadItem): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
    tx.objectStore(STORE_DOWNLOADS).put(item);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save rendered MP4 in browser storage.'));
    };
  });
}

export async function listRenderedDownloads(): Promise<RenderedDownloadItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOWNLOADS, 'readonly');
    const req = tx.objectStore(STORE_DOWNLOADS).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as RenderedDownloadItem[]) || [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load downloads history.'));
    };
  });
}

export async function deleteRenderedDownload(downloadId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DOWNLOADS, 'readwrite');
    tx.objectStore(STORE_DOWNLOADS).delete(downloadId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete download item.'));
    };
  });
}

// Saved Audio tracks (My Audio)
export async function saveAudioLocal(item: SavedAudioItem): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).put(item);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save audio clip locally.'));
    };
  });
}

export async function listSavedAudioLocal(): Promise<SavedAudioItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readonly');
    const req = tx.objectStore(STORE_AUDIO).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as SavedAudioItem[]) || [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load saved audio tracks.'));
    };
  });
}

export async function deleteSavedAudioLocal(audioId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_AUDIO, 'readwrite');
    tx.objectStore(STORE_AUDIO).delete(audioId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete saved audio track.'));
    };
  });
}

// Favourite Shayari library
export async function saveFavoriteShayariLocal(item: FavoriteShayariItem): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVORITES, 'readwrite');
    tx.objectStore(STORE_FAVORITES).put(item);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save favourite Shayari locally.'));
    };
  });
}

export async function listFavoriteShayariLocal(): Promise<FavoriteShayariItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVORITES, 'readonly');
    const req = tx.objectStore(STORE_FAVORITES).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as FavoriteShayariItem[]) || [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load favourite Shayari.'));
    };
  });
}

export async function deleteFavoriteShayariLocal(favId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAVORITES, 'readwrite');
    tx.objectStore(STORE_FAVORITES).delete(favId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to remove favourite Shayari.'));
    };
  });
}

// Custom Voice Design personas
export async function saveVoicePersonaLocal(persona: DesignedVoicePersona): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PERSONAS, 'readwrite');
    tx.objectStore(STORE_PERSONAS).put(persona);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save voice persona locally.'));
    };
  });
}

export async function listVoicePersonasLocal(): Promise<DesignedVoicePersona[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PERSONAS, 'readonly');
    const req = tx.objectStore(STORE_PERSONAS).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as DesignedVoicePersona[]) || [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load voice personas.'));
    };
  });
}

export async function deleteVoicePersonaLocal(personaId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_PERSONAS, 'readwrite');
    tx.objectStore(STORE_PERSONAS).delete(personaId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete voice persona.'));
    };
  });
}

// AI Voice Studio & Video narration projects (metadata + script)
export async function saveNarrationProjectLocal(item: NarrationProjectItem): Promise<void> {
  const db = await openDatabase();
  const updated: NarrationProjectItem = {
    ...item,
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NARRATIONS, 'readwrite');
    tx.objectStore(STORE_NARRATIONS).put(updated);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save narration project locally.'));
    };
  });
}

export async function listNarrationProjectsLocal(): Promise<NarrationProjectItem[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NARRATIONS, 'readonly');
    const req = tx.objectStore(STORE_NARRATIONS).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as NarrationProjectItem[]) || [];
      items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load narration projects.'));
    };
  });
}

export async function deleteNarrationProjectLocal(projectId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NARRATIONS, 'readwrite');
    tx.objectStore(STORE_NARRATIONS).delete(projectId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete narration project.'));
    };
  });
}

export function loadStudioPreferences(): StudioPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        defaultResolution: '720p',
        defaultDuration: 30,
        lowEndOptimization: false,
        showHindiTips: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StudioPreferences>;
    return {
      defaultResolution: parsed.defaultResolution === '1080p' ? '1080p' : '720p',
      defaultDuration:
        parsed.defaultDuration === 45 || parsed.defaultDuration === 60 ? parsed.defaultDuration : 30,
      lowEndOptimization: Boolean(parsed.lowEndOptimization),
      showHindiTips: parsed.showHindiTips !== false,
    };
  } catch {
    return {
      defaultResolution: '720p',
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
    // Ignore quota failures
  }
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(2)} MB`;
  const kb = bytes / 1024;
  return `${kb.toFixed(1)} KB`;
}

// ── Continuous Learning Memory (local-first IndexedDB) ──
export async function loadLearningMemoryLocal(): Promise<LearningMemoryState> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_LEARNING, 'readonly');
      const req = tx.objectStore(STORE_LEARNING).get('default');
      req.onsuccess = () => {
        db.close();
        const found = req.result as LearningMemoryState | undefined;
        if (!found) {
          resolve(createDefaultLearningMemory());
          return;
        }
        const defaults = createDefaultLearningMemory();
        resolve({
          ...defaults,
          ...found,
          id: 'default',
          pronunciationDictionary: Array.isArray(found.pronunciationDictionary)
            ? found.pronunciationDictionary
            : defaults.pronunciationDictionary,
          vocabulary: Array.isArray(found.vocabulary) ? found.vocabulary : defaults.vocabulary,
          sceneEmotionRules: Array.isArray(found.sceneEmotionRules)
            ? found.sceneEmotionRules
            : defaults.sceneEmotionRules,
          approvedTranscripts: Array.isArray(found.approvedTranscripts)
            ? found.approvedTranscripts
            : [],
          feedbackLog: Array.isArray(found.feedbackLog) ? found.feedbackLog : [],
          providerStats: {
            ...defaults.providerStats,
            ...(found.providerStats || {}),
          },
        });
      };
      req.onerror = () => {
        db.close();
        resolve(createDefaultLearningMemory());
      };
    });
  } catch {
    return createDefaultLearningMemory();
  }
}

export async function saveLearningMemoryLocal(memory: LearningMemoryState): Promise<void> {
  const db = await openDatabase();
  const payload: LearningMemoryState = {
    ...memory,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_LEARNING, 'readwrite');
    tx.objectStore(STORE_LEARNING).put(payload);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save learning memory locally.'));
    };
  });
}

export async function resetLearningMemoryLocal(): Promise<LearningMemoryState> {
  const fresh = createDefaultLearningMemory();
  await saveLearningMemoryLocal(fresh);
  return fresh;
}

// ── Favourite Voices ──
export async function saveFavoriteVoiceLocal(entry: FavoriteVoiceEntry): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAV_VOICES, 'readwrite');
    tx.objectStore(STORE_FAV_VOICES).put(entry);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save favourite voice.'));
    };
  });
}

export async function listFavoriteVoicesLocal(): Promise<FavoriteVoiceEntry[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAV_VOICES, 'readonly');
    const req = tx.objectStore(STORE_FAV_VOICES).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as FavoriteVoiceEntry[]) || [];
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to list favourite voices.'));
    };
  });
}

export async function deleteFavoriteVoiceLocal(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FAV_VOICES, 'readwrite');
    tx.objectStore(STORE_FAV_VOICES).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete favourite voice.'));
    };
  });
}

// ── Custom Emotion Profiles ──
export async function saveCustomEmotionLocal(profile: EmotionProfile): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EMOTIONS, 'readwrite');
    tx.objectStore(STORE_EMOTIONS).put({
      ...profile,
      isCustom: true,
      updatedAt: new Date().toISOString(),
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save custom emotion profile.'));
    };
  });
}

export async function listCustomEmotionsLocal(): Promise<EmotionProfile[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EMOTIONS, 'readonly');
    const req = tx.objectStore(STORE_EMOTIONS).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as EmotionProfile[]) || []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to list custom emotion profiles.'));
    };
  });
}

export async function deleteCustomEmotionLocal(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EMOTIONS, 'readwrite');
    tx.objectStore(STORE_EMOTIONS).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to delete custom emotion profile.'));
    };
  });
}

// ── Director Chat History ──
export async function saveDirectorHistoryLocal(messages: DirectorChatMessage[]): Promise<void> {
  const db = await openDatabase();
  const trimmed = messages.slice(-60);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DIRECTOR_HISTORY, 'readwrite');
    const store = tx.objectStore(STORE_DIRECTOR_HISTORY);
    store.clear();
    for (const msg of trimmed) {
      store.put(msg);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Failed to save director chat history.'));
    };
  });
}

export async function listDirectorHistoryLocal(): Promise<DirectorChatMessage[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_DIRECTOR_HISTORY, 'readonly');
    const req = tx.objectStore(STORE_DIRECTOR_HISTORY).getAll();
    req.onsuccess = () => {
      db.close();
      const items = (req.result as DirectorChatMessage[]) || [];
      items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      resolve(items);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Failed to load director history.'));
    };
  });
}

export async function exportLearningMemoryJson(): Promise<string> {
  const [memory, customEmotions, favoriteVoices] = await Promise.all([
    loadLearningMemoryLocal(),
    listCustomEmotionsLocal(),
    listFavoriteVoicesLocal(),
  ]);
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'ReelSuno AI Voice Director',
      schemaVersion: 1,
      learningMemory: memory,
      customEmotionProfiles: customEmotions,
      favoriteVoices,
    },
    null,
    2
  );
}
