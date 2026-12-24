import { initializeApp, getApps } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  setDoc,
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import type {
  CreativePreferencesState,
  FavoriteShayariItem,
  GlobalCreativeIntelligence,
  IndividualCreativeMemory,
  LearningSessionEvent,
  ReelProject,
  SavedAudioItem,
  SavedMusicTrackItem,
  UserFeedbackItem,
  UserProfileRecord,
} from '../types/reel';
import {
  ASSISTANT_RULE_VERSION,
  applyLearningEventToGlobalIntelligence,
  createDefaultGlobalIntelligence,
  isVerifiedOwnerAccount,
  validateAndNormalizeGlobalIntelligence,
  validateAndNormalizeIndividualMemory,
} from './learningEngine';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const REELSUNO_FIREBASE_DEFAULTS = {
  projectId: 'reelsuno-e37d8',
  projectNumber: '1009004648950',
  authDomain: 'reelsuno-e37d8.firebaseapp.com',
  storageBucket: 'reelsuno-e37d8.firebasestorage.app',
  messagingSenderId: '1009004648950',
  appId: '1:1009004648950:web:bd6c2e7174ad45bccc8fd7',
  hostingSite: 'reelsuno-e37d8',
} as const;

const firebaseEnvConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY?.trim() || '',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || REELSUNO_FIREBASE_DEFAULTS.authDomain,
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID?.trim() || REELSUNO_FIREBASE_DEFAULTS.projectId,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || REELSUNO_FIREBASE_DEFAULTS.storageBucket,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    REELSUNO_FIREBASE_DEFAULTS.messagingSenderId,
  appId: import.meta.env.VITE_FIREBASE_APP_ID?.trim() || REELSUNO_FIREBASE_DEFAULTS.appId,
};

export function isStandaloneFirebaseConfigured(): boolean {
  return Boolean(
    firebaseEnvConfig.apiKey &&
      firebaseEnvConfig.projectId &&
      firebaseEnvConfig.appId &&
      !firebaseEnvConfig.apiKey.startsWith('YOUR_') &&
      !firebaseEnvConfig.apiKey.startsWith('MY_')
  );
}

export function getConfiguredFirebaseProjectId(): string | null {
  return firebaseEnvConfig.projectId || null;
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let connectionTested = false;

function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const authUser = authInstance?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: authUser?.uid,
      email: authUser?.email,
      emailVerified: authUser?.emailVerified,
      isAnonymous: authUser?.isAnonymous,
      tenantId: authUser?.tenantId,
      providerInfo:
        authUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testFirestoreConnectionOnBoot(db: Firestore): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

function ensureFirebaseServices(): { auth: Auth; db: Firestore } | null {
  if (!isStandaloneFirebaseConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseEnvConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    void testFirestoreConnectionOnBoot(dbInstance);
  }
  return authInstance && dbInstance ? { auth: authInstance, db: dbInstance } : null;
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  const services = ensureFirebaseServices();
  if (!services) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(services.auth, callback);
}

export async function signInWithGoogleNewFirebase(): Promise<User> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase Web API Key is missing. Set VITE_FIREBASE_API_KEY in .env.local for project reelsuno-e37d8 before signing in.'
    );
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(services.auth, provider);
  return cred.user;
}

export async function signInWithEmailNewFirebase(email: string, password: string): Promise<User> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase Web API Key is missing. Set VITE_FIREBASE_API_KEY for project reelsuno-e37d8 before signing in.'
    );
  }
  const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
  return cred.user;
}

export async function registerWithEmailNewFirebase(
  email: string,
  password: string,
  displayName?: string
): Promise<User> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase Web API Key is missing. Set VITE_FIREBASE_API_KEY for project reelsuno-e37d8 before creating an account.'
    );
  }
  const cred = await createUserWithEmailAndPassword(services.auth, email.trim(), password);
  if (displayName?.trim()) {
    await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) }).catch(
      () => undefined
    );
  }
  return cred.user;
}

export async function sendPasswordResetNewFirebase(email: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) {
    throw new Error('Firebase Web API Key is missing.');
  }
  await sendPasswordResetEmail(services.auth, email.trim());
}

export async function signOutNewFirebase(): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

export async function ensureUserProfileInFirestore(user: User): Promise<UserProfileRecord> {
  const now = new Date().toISOString();
  const providerId = user.providerData[0]?.providerId;
  const fallbackProfile: UserProfileRecord = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'ReelSuno Creator'),
    authProvider: providerId === 'google.com' ? 'google' : 'password',
    setupCompleted: true,
    createdAt: now,
    lastLoginAt: now,
    updatedAt: now,
  };

  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== user.uid) {
    return fallbackProfile;
  }

  const ref = doc(services.db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const existing = snap.data() as Partial<UserProfileRecord>;
    const merged: UserProfileRecord = {
      ...fallbackProfile,
      ...existing,
      uid: user.uid,
      email: user.email || existing.email || '',
      displayName: user.displayName || existing.displayName || fallbackProfile.displayName,
      lastLoginAt: now,
      updatedAt: now,
    };
    await setDoc(ref, merged, { merge: true });
    return merged;
  }

  await setDoc(ref, fallbackProfile);
  return fallbackProfile;
}

// ── Reel Projects ──
export async function syncProjectToCloudFirestore(project: ReelProject): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
    throw new Error('Sign in with your reelsuno-e37d8 account before syncing to Firestore.');
  }
  const uid = services.auth.currentUser.uid;
  const docRef = doc(services.db, 'users', uid, 'reelProjects', project.id);

  const cloudSafeSlides = project.slides.map((s) => ({
    ...s,
    imageUrl: s.imageUrl.length > 120_000 ? '' : s.imageUrl,
  }));
  const cloudSafeVoice = {
    ...project.voiceover,
    audioDataUrl: project.voiceover.audioDataUrl.length > 150_000 ? '' : project.voiceover.audioDataUrl,
  };
  const cloudSafeMusic = {
    ...project.music,
    uploadedDataUrl:
      project.music.uploadedDataUrl && project.music.uploadedDataUrl.length > 150_000
        ? ''
        : project.music.uploadedDataUrl,
  };

  await setDoc(docRef, {
    ...project,
    slides: cloudSafeSlides,
    voiceover: cloudSafeVoice,
    music: cloudSafeMusic,
    ownerId: uid,
    title: project.title.slice(0, 200),
    shayariText: project.shayariText.slice(0, 5000),
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchProjectsFromCloudFirestore(): Promise<ReelProject[]> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return [];
  const uid = services.auth.currentUser.uid;
  const q = query(
    collection(services.db, 'users', uid, 'reelProjects'),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  const results: ReelProject[] = [];
  snap.forEach((docSnap) => results.push(docSnap.data() as ReelProject));
  return results;
}

export async function deleteProjectFromCloudFirestore(projectId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  await deleteDoc(doc(services.db, 'users', services.auth.currentUser.uid, 'reelProjects', projectId));
}

// ── Creative Preferences & Learning Memory (UID-isolated) ──
function formatFirestorePermissionError(err: unknown, path: string, operation: string): Error {
  const rawMsg = err instanceof Error ? err.message : String(err || 'Firestore request failed.');
  if (/permission[-_ ]denied|missing or insufficient permissions/i.test(rawMsg)) {
    return new Error(
      `Missing or insufficient permissions for ${operation} on "${path}". Deploy the updated rules to reelsuno-e37d8: firebase deploy --only firestore:rules --project reelsuno-e37d8`
    );
  }
  return new Error(`Firestore ${operation} failed on "${path}": ${rawMsg}`);
}

export async function syncCreativePreferencesToCloud(
  uid: string,
  prefs: CreativePreferencesState
): Promise<{ syncedAt: string }> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
    throw new Error('Sign in with your reelsuno-e37d8 account before syncing preferences.');
  }
  if (services.auth.currentUser.uid !== uid) {
    throw new Error('Account mismatch detected. Sign in again before syncing.');
  }

  const now = new Date().toISOString();
  const safeDuration =
    prefs.preferredDuration === 15 ||
    prefs.preferredDuration === 30 ||
    prefs.preferredDuration === 45 ||
    prefs.preferredDuration === 60
      ? prefs.preferredDuration
      : 30;
  const safeAlign =
    prefs.preferredTextAlign === 'left' || prefs.preferredTextAlign === 'right'
      ? prefs.preferredTextAlign
      : 'center';

  const prefsPath = `users/${uid}/creativePreferences/default`;
  try {
    await setDoc(doc(services.db, 'users', uid, 'creativePreferences', 'default'), {
      ownerId: uid,
      learningEnabled: Boolean(prefs.learningEnabled),
      preferredFont: String(prefs.preferredFont || 'Tiro Devanagari Hindi').slice(0, 60),
      preferredFontSize: Math.max(24, Math.min(100, Number(prefs.preferredFontSize) || 56)),
      preferredTextAlign: safeAlign,
      preferredTextColor: String(prefs.preferredTextColor || '#FFFFFF').slice(0, 32),
      preferredHighlightColor: String(prefs.preferredHighlightColor || '#FDE68A').slice(0, 32),
      preferredGlowColor: String(prefs.preferredGlowColor || '#F472B6').slice(0, 32),
      preferredAnimation: String(prefs.preferredAnimation || 'glow').slice(0, 40),
      preferredAnimationSpeed: Math.max(0.5, Math.min(2.5, Number(prefs.preferredAnimationSpeed) || 1)),
      preferredTransition: String(prefs.preferredTransition || 'crossfade').slice(0, 40),
      preferredMusicVolume: Math.max(0, Math.min(100, Number(prefs.preferredMusicVolume) || 0)),
      preferredVoiceVolume: Math.max(0, Math.min(150, Number(prefs.preferredVoiceVolume) || 100)),
      preferredDuration: safeDuration,
      preferredUseEmojis: prefs.preferredUseEmojis !== false,
      preferredEffectIntensity: Math.max(0, Math.min(100, Number(prefs.preferredEffectIntensity) || 0)),
      emotionEffects:
        prefs.emotionEffects && typeof prefs.emotionEffects === 'object' ? prefs.emotionEffects : {},
      updatedAt: now,
    });
  } catch (err) {
    throw formatFirestorePermissionError(err, prefsPath, 'write');
  }

  const memoryPath = `users/${uid}/learningMemory/default`;
  const sanitizedEntries = (Array.isArray(prefs.savedEntries) ? prefs.savedEntries : [])
    .slice(0, 80)
    .map((entry) => ({
      id: String(entry.id || '').slice(0, 80),
      key: String(entry.key || '').slice(0, 60),
      label: String(entry.label || '').slice(0, 140),
      value:
        typeof entry.value === 'string'
          ? entry.value.slice(0, 120)
          : typeof entry.value === 'number' || typeof entry.value === 'boolean'
            ? entry.value
            : String(entry.value ?? '').slice(0, 120),
      category: String(entry.category || 'general').slice(0, 24),
      ...(entry.sourceCommand ? { sourceCommand: String(entry.sourceCommand).slice(0, 200) } : {}),
      approvedAt: String(entry.approvedAt || now).slice(0, 64),
    }));

  try {
    await setDoc(doc(services.db, 'users', uid, 'learningMemory', 'default'), {
      ownerId: uid,
      learningEnabled: Boolean(prefs.learningEnabled),
      savedEntries: sanitizedEntries,
      updatedAt: now,
    });
  } catch (err) {
    throw formatFirestorePermissionError(err, memoryPath, 'write');
  }

  return { syncedAt: now };
}

export async function fetchCreativePreferencesFromCloud(
  uid: string
): Promise<Partial<CreativePreferencesState> | null> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return null;

  let prefData: Partial<CreativePreferencesState> = {};
  let hasPrefDoc = false;
  try {
    const prefSnap = await getDoc(doc(services.db, 'users', uid, 'creativePreferences', 'default'));
    if (prefSnap.exists()) {
      hasPrefDoc = true;
      prefData = prefSnap.data() as Partial<CreativePreferencesState>;
    }
  } catch (err) {
    throw formatFirestorePermissionError(err, `users/${uid}/creativePreferences/default`, 'read');
  }

  let memData: {
    savedEntries?: CreativePreferencesState['savedEntries'];
    learningEnabled?: boolean;
  } = {};
  let hasMemDoc = false;
  try {
    const memSnap = await getDoc(doc(services.db, 'users', uid, 'learningMemory', 'default'));
    if (memSnap.exists()) {
      hasMemDoc = true;
      memData = memSnap.data() as {
        savedEntries?: CreativePreferencesState['savedEntries'];
        learningEnabled?: boolean;
      };
    }
  } catch (err) {
    throw formatFirestorePermissionError(err, `users/${uid}/learningMemory/default`, 'read');
  }

  if (!hasPrefDoc && !hasMemDoc) return null;
  return {
    ...prefData,
    ...(Array.isArray(memData.savedEntries) ? { savedEntries: memData.savedEntries } : {}),
    ...(typeof memData.learningEnabled === 'boolean' ? { learningEnabled: memData.learningEnabled } : {}),
  };
}

// ── User Feedback ──
export async function syncFeedbackToCloud(uid: string, item: UserFeedbackItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) {
    throw new Error('Sign in with your reelsuno-e37d8 account before syncing feedback.');
  }
  const safeId = (item.id || `fb-${Date.now()}`).slice(0, 100);
  const path = `users/${uid}/feedback/${safeId}`;
  const validRating: UserFeedbackItem['rating'] =
    item.rating === 'love' || item.rating === 'good' || item.rating === 'adjust'
      ? item.rating
      : 'good';

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    rating: validRating,
    note: typeof item.note === 'string' ? item.note.slice(0, 600) : '',
    tags: Array.isArray(item.tags)
      ? item.tags.filter((t): t is string => typeof t === 'string').map((t) => t.slice(0, 40)).slice(0, 20)
      : [],
    createdAt: typeof item.createdAt === 'string' && item.createdAt.length > 0
      ? item.createdAt.slice(0, 64)
      : new Date().toISOString(),
  };
  if (typeof item.projectId === 'string' && item.projectId.length > 0) {
    payload.projectId = item.projectId.slice(0, 120);
  }
  if (typeof item.projectTitle === 'string' && item.projectTitle.length > 0) {
    payload.projectTitle = item.projectTitle.slice(0, 200);
  }

  try {
    await setDoc(doc(services.db, 'users', uid, 'feedback', safeId), payload);
  } catch (err) {
    throw formatFirestorePermissionError(err, path, 'write');
  }
}

export async function fetchFeedbackFromCloud(uid: string): Promise<UserFeedbackItem[]> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return [];
  const path = `users/${uid}/feedback`;
  try {
    const q = query(
      collection(services.db, 'users', uid, 'feedback'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    const items: UserFeedbackItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Partial<UserFeedbackItem>;
      if (data && (data.rating === 'love' || data.rating === 'good' || data.rating === 'adjust')) {
        items.push({
          id: typeof data.id === 'string' ? data.id : d.id,
          projectId: typeof data.projectId === 'string' ? data.projectId : '',
          projectTitle: typeof data.projectTitle === 'string' ? data.projectTitle : 'Untitled Reel',
          rating: data.rating,
          note: typeof data.note === 'string' ? data.note : '',
          tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
          createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
        });
      }
    });
    return items;
  } catch (err) {
    throw formatFirestorePermissionError(err, path, 'read');
  }
}

export async function deleteFeedbackFromCloud(uid: string, feedbackId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return;
  const safeId = feedbackId.slice(0, 100);
  const path = `users/${uid}/feedback/${safeId}`;
  try {
    await deleteDoc(doc(services.db, 'users', uid, 'feedback', safeId));
  } catch (err) {
    throw formatFirestorePermissionError(err, path, 'delete');
  }
}

// ── Favourite Shayari ──
export async function syncFavoriteShayariToCloud(fav: FavoriteShayariItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
    throw new Error('Sign in with your reelsuno-e37d8 account before syncing favourites.');
  }
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'favoriteShayari', fav.id), {
    ...fav,
    ownerId: uid,
    title: fav.title.slice(0, 200),
    shayariText: fav.shayariText.slice(0, 5000),
    theme: fav.theme.slice(0, 40),
  });
}

export async function fetchFavoriteShayariFromCloud(): Promise<FavoriteShayariItem[]> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return [];
  const uid = services.auth.currentUser.uid;
  const q = query(
    collection(services.db, 'users', uid, 'favoriteShayari'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  const snap = await getDocs(q);
  const items: FavoriteShayariItem[] = [];
  snap.forEach((d) => items.push(d.data() as FavoriteShayariItem));
  return items;
}

export async function deleteFavoriteShayariFromCloud(favId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  await deleteDoc(doc(services.db, 'users', services.auth.currentUser.uid, 'favoriteShayari', favId));
}

// ── Saved Audio & Private Music Metadata (safely complies with users/{uid}/savedAudio rules) ──
export async function syncSavedAudioMetadataToCloud(item: SavedAudioItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'savedAudio', item.id), {
    id: item.id,
    ownerId: uid,
    title: item.title.slice(0, 200),
    shayariText: item.shayariText.slice(0, 2000),
    voiceLabel: item.voiceLabel.slice(0, 140),
    speed: item.speed,
    durationSec: item.durationSec,
    mimeType: item.mimeType,
    createdAt: item.createdAt,
  });
}

export async function syncSavedMusicMetadataToCloud(item: SavedMusicTrackItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'savedAudio', `music-${item.id}`.slice(0, 100)), {
    id: item.id,
    ownerId: uid,
    kind: 'music',
    title: item.title.slice(0, 200),
    voiceLabel: `Music · ${item.mood}`.slice(0, 140),
    mood: item.mood,
    durationSec: item.durationSec,
    sourceLabel: item.sourceLabel.slice(0, 200),
    licenseInfo: item.licenseInfo.slice(0, 240),
    attribution: item.attribution.slice(0, 200),
    verifiedSafe: Boolean(item.verifiedSafe),
    isFavorite: Boolean(item.isFavorite),
    detectedBpm: item.detectedBpm || 0,
    mimeType: item.mimeType,
    createdAt: item.createdAt,
  });
}

export async function deleteSavedAudioFromCloud(audioId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  await deleteDoc(doc(services.db, 'users', services.auth.currentUser.uid, 'savedAudio', audioId));
}

export async function verifyFirebaseConnectivity(uid: string): Promise<{
  authOk: boolean;
  firestoreOk: boolean;
  firestoreMessage: string;
  storageConfigured: boolean;
  storageMessage: string;
}> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) {
    return {
      authOk: false,
      firestoreOk: false,
      firestoreMessage: 'Sign in first to verify database access.',
      storageConfigured: Boolean(firebaseEnvConfig.storageBucket),
      storageMessage: firebaseEnvConfig.storageBucket
        ? `Bucket configured: ${firebaseEnvConfig.storageBucket}`
        : 'Storage bucket not configured.',
    };
  }

  let firestoreOk = false;
  let firestoreMessage = '';
  try {
    const snap = await getDoc(doc(services.db, 'users', uid));
    firestoreOk = true;
    firestoreMessage = snap.exists()
      ? 'Owner-only Firestore profile read succeeded.'
      : 'Firestore reachable — profile will be created on first save.';
  } catch (err) {
    firestoreOk = false;
    const rawMsg = err instanceof Error ? err.message : 'Firestore read permission denied.';
    if (/permission[-_ ]denied|missing or insufficient permissions/i.test(rawMsg)) {
      firestoreMessage =
        'Missing or insufficient permissions on reelsuno-e37d8. Deploy rules: firebase deploy --only firestore:rules --project reelsuno-e37d8';
    } else {
      firestoreMessage = rawMsg;
    }
  }

  return {
    authOk: true,
    firestoreOk,
    firestoreMessage,
    storageConfigured: Boolean(firebaseEnvConfig.storageBucket),
    storageMessage: firebaseEnvConfig.storageBucket
      ? `Storage bucket configured (${firebaseEnvConfig.storageBucket}). Media stays local unless Storage rules are enabled.`
      : 'Storage bucket not configured.',
  };
}

// ── Self-Learning Individual & Global Firestore Memory ──

export async function fetchIndividualCreativeMemoryFromCloud(
  uid: string
): Promise<IndividualCreativeMemory | null> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) {
    return null;
  }
  const path = `users/${uid}/creativeMemory/model`;
  try {
    const snap = await getDoc(doc(services.db, 'users', uid, 'creativeMemory', 'model'));
    if (!snap.exists()) return null;
    return validateAndNormalizeIndividualMemory(snap.data(), uid);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function syncIndividualCreativeMemoryToCloud(
  uid: string,
  memory: IndividualCreativeMemory,
  options?: { allowEmptyReset?: boolean }
): Promise<{ syncedAt: string }> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) {
    throw new Error('Sign in with your ReelSuno account before syncing learning memory.');
  }
  const normalized = validateAndNormalizeIndividualMemory(memory, uid);
  if (normalized.totalEvents === 0 && !options?.allowEmptyReset) {
    // Refuse silent empty overwrite over valid existing cloud memory
    const existing = await fetchIndividualCreativeMemoryFromCloud(uid).catch(() => null);
    if (existing && existing.totalEvents > 0) {
      return { syncedAt: existing.updatedAt };
    }
  }

  const now = new Date().toISOString();
  const path = `users/${uid}/creativeMemory/model`;
  try {
    await setDoc(doc(services.db, 'users', uid, 'creativeMemory', 'model'), {
      ownerId: uid,
      uidScope: uid,
      assistantVersion: normalized.assistantVersion,
      totalEvents: normalized.totalEvents,
      creativeRules: normalized.creativeRules.slice(0, 24),
      templatePerformance: normalized.templatePerformance,
      effectPerformance: normalized.effectPerformance,
      musicPreferences: normalized.musicPreferences,
      emotionMapping: normalized.emotionMapping,
      textAnimationRules: normalized.textAnimationRules,
      voiceTimingLessons: normalized.voiceTimingLessons,
      moodCounts: normalized.moodCounts,
      improvementRequestCounts: normalized.improvementRequestCounts,
      recentEvents: normalized.recentEvents.slice(0, 30),
      learningHistory: normalized.learningHistory.slice(0, 40),
      updatedAt: now,
    });
    return { syncedAt: now };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recordSanitizedLearningEventToCloud(
  uid: string,
  event: LearningSessionEvent
): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return;
  const safeId = (event.id || `le-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeId) return;
  const path = `users/${uid}/learningEvents/${safeId}`;
  try {
    await setDoc(doc(services.db, 'users', uid, 'learningEvents', safeId), {
      id: safeId,
      ownerId: uid,
      sessionId: event.sessionId.slice(0, 64),
      eventType: event.eventType,
      templateId: event.templateId.slice(0, 50),
      emotion: event.emotion,
      appliedEffects: event.appliedEffects.slice(0, 16),
      removedEffects: event.removedEffects.slice(0, 12),
      addedEffects: event.addedEffects.slice(0, 12),
      musicCategory: event.musicCategory,
      musicVolume: event.musicVolume,
      hasVoice: event.hasVoice,
      voiceStartOffsetSec: event.voiceStartOffsetSec,
      voiceVolume: event.voiceVolume,
      animationStyle: event.animationStyle,
      kineticMotionsUsed: event.kineticMotionsUsed.slice(0, 14),
      transition: event.transition,
      duration: event.duration,
      regeneratedCount: event.regeneratedCount,
      ...(event.explicitRating ? { explicitRating: event.explicitRating } : {}),
      ...(event.feedbackTags ? { feedbackTags: event.feedbackTags.slice(0, 10) } : {}),
      source: event.source.slice(0, 48),
      assistantVersion: event.assistantVersion.slice(0, 40),
      createdAt: event.createdAt.slice(0, 64),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchGlobalCreativeIntelligenceFromCloud(): Promise<GlobalCreativeIntelligence | null> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return null;
  const path = 'globalCreativeMemory/aggregate';
  try {
    const snap = await getDoc(doc(services.db, 'globalCreativeMemory', 'aggregate'));
    if (!snap.exists()) return createDefaultGlobalIntelligence();
    return validateAndNormalizeGlobalIntelligence(snap.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function flushSanitizedEventsToGlobalIntelligenceCloud(
  uid: string,
  events: LearningSessionEvent[]
): Promise<GlobalCreativeIntelligence | null> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) {
    return null;
  }
  const batch = events.slice(0, 15);
  if (batch.length === 0) return null;

  const globalRef = doc(services.db, 'globalCreativeMemory', 'aggregate');
  const contribRef = doc(services.db, 'globalContributions', uid);
  const path = 'globalCreativeMemory/aggregate';

  try {
    const updated = await runTransaction(services.db, async (tx) => {
      const [globalSnap, contribSnap] = await Promise.all([
        tx.get(globalRef),
        tx.get(contribRef),
      ]);

      const currentGlobal = globalSnap.exists()
        ? validateAndNormalizeGlobalIntelligence(globalSnap.data())
        : createDefaultGlobalIntelligence();

      const isNewContributor = !contribSnap.exists();
      let nextGlobal = currentGlobal;
      for (let i = 0; i < batch.length; i += 1) {
        nextGlobal = applyLearningEventToGlobalIntelligence(nextGlobal, batch[i], {
          isNewContributor: i === 0 && isNewContributor,
        });
      }

      const prevContributed = contribSnap.exists()
        ? Number(contribSnap.data()?.contributedEvents || 0)
        : 0;

      const now = new Date().toISOString();
      tx.set(globalRef, {
        id: 'aggregate',
        assistantVersion: nextGlobal.assistantVersion,
        totalEvents: nextGlobal.totalEvents,
        contributorCount: nextGlobal.contributorCount,
        minSampleThreshold: nextGlobal.minSampleThreshold,
        minConfidenceThreshold: nextGlobal.minConfidenceThreshold,
        creativeRules: nextGlobal.creativeRules.slice(0, 24),
        templatePerformance: nextGlobal.templatePerformance,
        effectPerformance: nextGlobal.effectPerformance,
        musicPreferences: nextGlobal.musicPreferences,
        emotionMapping: nextGlobal.emotionMapping,
        textAnimationRules: nextGlobal.textAnimationRules,
        voiceTimingLessons: nextGlobal.voiceTimingLessons,
        moodCounts: nextGlobal.moodCounts,
        improvementRequestCounts: nextGlobal.improvementRequestCounts,
        detectedProblems: nextGlobal.detectedProblems.slice(0, 6),
        suggestedAdditions: nextGlobal.suggestedAdditions.slice(0, 6),
        learningHistory: nextGlobal.learningHistory.slice(0, 40),
        source: nextGlobal.source || 'reelsuno-aggregate',
        updatedAt: now,
      });

      tx.set(contribRef, {
        ownerId: uid,
        contributedEvents: prevContributed + batch.length,
        assistantVersion: ASSISTANT_RULE_VERSION,
        lastContributedAt: now,
      });

      return nextGlobal;
    });

    return updated;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishOwnerDashboardSnapshotCloud(
  globalMem: GlobalCreativeIntelligence
): Promise<void> {
  const services = ensureFirebaseServices();
  const user = services?.auth.currentUser;
  if (!services || !user || !isVerifiedOwnerAccount(user.email, user.emailVerified)) {
    throw new Error('Owner verification required to update ownerDashboard.');
  }
  const path = 'ownerDashboard/summary';
  const now = new Date().toISOString();
  try {
    await setDoc(doc(services.db, 'ownerDashboard', 'summary'), {
      assistantVersion: globalMem.assistantVersion,
      totalEvents: globalMem.totalEvents,
      contributorCount: globalMem.contributorCount,
      topTemplatesCount: Object.keys(globalMem.templatePerformance).length,
      promotedRuleCount: globalMem.creativeRules.length,
      detectedProblemsCount: globalMem.detectedProblems.length,
      suggestedAdditionsCount: globalMem.suggestedAdditions.length,
      updatedAt: now,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

