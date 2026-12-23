import { initializeApp, getApps } from 'firebase/app';
import type { FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import type { Auth, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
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
