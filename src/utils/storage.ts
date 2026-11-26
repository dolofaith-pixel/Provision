import { AppSettings, Artwork } from '../types';
import { DEFAULT_SETTINGS } from '../data/curatedArtworks';

const SETTINGS_KEY = 'hoabich_settings_v1';
const DB_NAME = 'HoaBichLibraryDB';
const DB_VERSION = 1;
const STORE_NAME = 'custom_artworks';

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      aquarium: {
        ...DEFAULT_SETTINGS.aquarium,
        ...(parsed.aquarium ?? {}),
      },
      koi: {
        ...DEFAULT_SETTINGS.koi,
        ...(parsed.koi ?? {}),
      },
      dog: {
        ...DEFAULT_SETTINGS.dog,
        ...(parsed.dog ?? {}),
      },
      display: {
        ...DEFAULT_SETTINGS.display,
        ...(parsed.display ?? {}),
      },
      clock: {
        ...DEFAULT_SETTINGS.clock,
        ...(parsed.clock ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota issues
  }
}

function openLibraryDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadCustomArtworks(): Promise<Artwork[]> {
  try {
    const db = await openLibraryDB();
    return await new Promise<Artwork[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as Artwork[]) || [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveCustomArtwork(artwork: Artwork): Promise<void> {
  try {
    const db = await openLibraryDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(artwork);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if private browsing blocks IndexedDB
  }
}

export async function deleteCustomArtwork(id: string): Promise<void> {
  try {
    const db = await openLibraryDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
