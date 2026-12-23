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
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import type {
  DesignedVoicePersona,
  EmotionProfile,
  FavoriteShayariItem,
  FavoriteVoiceEntry,
  NarrationProjectItem,
  ReelProject,
  SavedAudioItem,
  UserProfileRecord,
} from '../types/reel';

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

export function hasFirebaseWebApiKey(): boolean {
  return Boolean(
    firebaseEnvConfig.apiKey &&
      !firebaseEnvConfig.apiKey.startsWith('YOUR_') &&
      !firebaseEnvConfig.apiKey.startsWith('MY_')
  );
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

function ensureFirebaseServices(): { auth: Auth; db: Firestore } | null {
  if (!isStandaloneFirebaseConfigured()) return null;
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseEnvConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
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

export async function signOutNewFirebase(): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

export async function syncProjectToCloudFirestore(project: ReelProject): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
    throw new Error('Sign in with your reelsuno-e37d8 Google account before syncing to Firestore.');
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

  await setDoc(docRef, {
    ...project,
    slides: cloudSafeSlides,
    voiceover: cloudSafeVoice,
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
  const colRef = collection(services.db, 'users', uid, 'reelProjects');
  const q = query(colRef, orderBy('updatedAt', 'desc'), limit(50));
  const snap = await getDocs(q);
  const results: ReelProject[] = [];
  snap.forEach((docSnap) => {
    results.push(docSnap.data() as ReelProject);
  });
  return results;
}

export async function deleteProjectFromCloudFirestore(projectId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'reelProjects', projectId));
}

export async function syncFavoriteShayariToCloud(fav: FavoriteShayariItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
    throw new Error('Sign in with your reelsuno-e37d8 Google account before syncing favourites.');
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
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'favoriteShayari', favId));
}

export async function syncSavedAudioMetadataToCloud(item: SavedAudioItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  // Store metadata only (binary audio stays in IndexedDB to stay under Firestore 1MB limit)
  await setDoc(doc(services.db, 'users', uid, 'savedAudio', item.id), {
    id: item.id,
    ownerId: uid,
    title: item.title.slice(0, 200),
    shayariText: item.shayariText.slice(0, 2000),
    voiceId: item.voiceId,
    voiceLabel: item.voiceLabel.slice(0, 140),
    gender: item.gender,
    style: item.style,
    speed: item.speed,
    pitch: item.pitch,
    durationSec: item.durationSec,
    mimeType: item.mimeType,
    createdAt: item.createdAt,
  });
}

export async function deleteSavedAudioFromCloud(audioId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'savedAudio', audioId));
}

export async function syncVoicePersonaToCloud(persona: DesignedVoicePersona): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'voicePersonas', persona.id), {
    ...persona,
    ownerId: uid,
    name: persona.name.slice(0, 120),
    styleDescription: persona.styleDescription.slice(0, 600),
  });
}

export async function fetchVoicePersonasFromCloud(): Promise<DesignedVoicePersona[]> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return [];
  const uid = services.auth.currentUser.uid;
  const q = query(
    collection(services.db, 'users', uid, 'voicePersonas'),
    orderBy('createdAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  const items: DesignedVoicePersona[] = [];
  snap.forEach((d) => items.push(d.data() as DesignedVoicePersona));
  return items;
}

export async function deleteVoicePersonaFromCloud(personaId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'voicePersonas', personaId));
}

export async function syncNarrationProjectToCloud(item: NarrationProjectItem): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'narrationProjects', item.id), {
    ...item,
    ownerId: uid,
    title: item.title.slice(0, 200),
    scriptText: item.scriptText.slice(0, 5000),
    updatedAt: new Date().toISOString(),
  });
}

export async function fetchNarrationProjectsFromCloud(): Promise<NarrationProjectItem[]> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return [];
  const uid = services.auth.currentUser.uid;
  const q = query(
    collection(services.db, 'users', uid, 'narrationProjects'),
    orderBy('updatedAt', 'desc'),
    limit(50)
  );
  const snap = await getDocs(q);
  const items: NarrationProjectItem[] = [];
  snap.forEach((d) => items.push(d.data() as NarrationProjectItem));
  return items;
}

export async function deleteNarrationProjectFromCloud(projectId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'narrationProjects', projectId));
}

export async function syncFavoriteVoiceToCloud(entry: FavoriteVoiceEntry): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'favoriteVoices', entry.id), {
    ...entry,
    ownerId: uid,
    name: entry.name.slice(0, 120),
  });
}

export async function deleteFavoriteVoiceFromCloud(entryId: string): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await deleteDoc(doc(services.db, 'users', uid, 'favoriteVoices', entryId));
}

export async function syncCustomEmotionToCloud(profile: EmotionProfile): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return;
  const uid = services.auth.currentUser.uid;
  await setDoc(doc(services.db, 'users', uid, 'customEmotionProfiles', profile.id), {
    ...profile,
    ownerId: uid,
    name: profile.name.slice(0, 120),
    updatedAt: new Date().toISOString(),
  });
}

// ── Email/Password Auth, ID Token & Connection Center Profile Helpers ──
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

export async function getCurrentUserIdToken(forceRefresh = false): Promise<string | null> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) return null;
  try {
    return await services.auth.currentUser.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function ensureUserProfileInFirestore(user: User): Promise<UserProfileRecord> {
  const now = new Date().toISOString();
  const providerId = user.providerData[0]?.providerId;
  const fallbackProfile: UserProfileRecord = {
    uid: user.uid,
    email: user.email || '',
    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'ReelSuno Creator'),
    authProvider: providerId === 'google.com' ? 'google' : 'password',
    setupCompleted: false,
    dailyVoiceCharTarget: 5000,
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

export async function markUserSetupCompletedInFirestore(
  uid: string,
  completed: boolean
): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return;
  const now = new Date().toISOString();
  await setDoc(
    doc(services.db, 'users', uid),
    {
      uid,
      setupCompleted: completed,
      ...(completed ? { setupCompletedAt: now } : {}),
      updatedAt: now,
    },
    { merge: true }
  );
}

export async function syncConnectionMetaToFirestore(
  uid: string,
  provider: 'gemini' | 'openai',
  meta: { status: string; source: string; maskedKeyHint?: string; verifiedAt?: string }
): Promise<void> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser || services.auth.currentUser.uid !== uid) return;
  // Strictly non-secret metadata only — raw API keys never enter Firestore
  await setDoc(doc(services.db, 'users', uid, 'connectionMeta', provider), {
    ownerId: uid,
    provider,
    status: meta.status,
    source: meta.source,
    maskedKeyHint: meta.maskedKeyHint || '',
    verifiedAt: meta.verifiedAt || '',
    updatedAt: new Date().toISOString(),
  });
}

export async function verifyFirebaseConnectivity(uid: string): Promise<{
  authOk: boolean;
  firestoreOk: boolean;
  firestoreMessage: string;
  storageConfigured: boolean;
  storageMessage: string;
}> {
  const services = ensureFirebaseServices();
  if (!services || !services.auth.currentUser) {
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

  if (services.auth.currentUser.uid !== uid) {
    return {
      authOk: false,
      firestoreOk: false,
      firestoreMessage: 'Signed-in account UID does not match requested profile.',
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
    const rawMsg =
      err instanceof Error ? err.message : 'Firestore read permission denied or API disabled.';
    if (/permission[-_ ]denied|missing or insufficient permissions/i.test(rawMsg)) {
      firestoreMessage =
        'Missing or insufficient permissions on reelsuno-e37d8. Deploy updated firestore.rules using: firebase deploy --only firestore:rules --project reelsuno-e37d8';
    } else {
      firestoreMessage = rawMsg;
    }
  }

  return {
    authOk: services.auth.currentUser.uid === uid,
    firestoreOk,
    firestoreMessage,
    storageConfigured: Boolean(firebaseEnvConfig.storageBucket),
    storageMessage: firebaseEnvConfig.storageBucket
      ? `Storage bucket configured (${firebaseEnvConfig.storageBucket}). Audio/video blobs stay local unless Storage rules are enabled.`
      : 'Storage bucket not configured.',
  };
}
