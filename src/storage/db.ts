import { composeFullBundle, extractEditorialBundle, SEED_BUNDLE } from "../data/seedBundle";
import { migrateBundleToV11 } from "../domain/exportImport";
import type {
  DailyFlashState,
  EditorialBundle,
  FocusPriority,
  LumenBundle,
  PersonalHighlight,
  PersonalNote,
  PolePreference,
  SourceSnapshot,
  ThemeMode,
  UserCourseEnrollment,
  UserItemState,
} from "../domain/types";

const DB_NAME = "lumen_v1";
const DB_VERSION = 2;
export const APP_SCHEMA_VERSION = "1.1.0";

const STORES = {
  editorial: "editorial_bundle",
  highlights: "personal_highlights",
  notes: "personal_notes",
  itemStates: "user_item_states",
  enrollments: "user_course_enrollments",
  polePrefs: "pole_preferences",
  snapshots: "source_snapshots",
  uiPrefs: "ui_preferences",
  topicFocus: "topic_focus",
  dailyFlashState: "daily_flash_state",
} as const;

export interface PersistedAppState {
  bundle: LumenBundle;
  theme: ThemeMode;
  topicFocusOverrides: Record<string, FocusPriority>;
  dailyFlashState: DailyFlashState | null;
  schemaVersion: string;
}

function itemStateKey(drawer: string, id: string): string {
  return `${drawer}:${id}`;
}

function canUseIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.editorial)) {
        db.createObjectStore(STORES.editorial);
      }
      if (!db.objectStoreNames.contains(STORES.highlights)) {
        db.createObjectStore(STORES.highlights, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.notes)) {
        db.createObjectStore(STORES.notes, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.itemStates)) {
        db.createObjectStore(STORES.itemStates, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORES.enrollments)) {
        db.createObjectStore(STORES.enrollments, { keyPath: "course_id" });
      }
      if (!db.objectStoreNames.contains(STORES.polePrefs)) {
        db.createObjectStore(STORES.polePrefs, { keyPath: "pole_id" });
      }
      if (!db.objectStoreNames.contains(STORES.snapshots)) {
        db.createObjectStore(STORES.snapshots, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.uiPrefs)) {
        db.createObjectStore(STORES.uiPrefs);
      }
      if (!db.objectStoreNames.contains(STORES.topicFocus)) {
        db.createObjectStore(STORES.topicFocus, { keyPath: "topic_id" });
      }
      if (!db.objectStoreNames.contains(STORES.dailyFlashState)) {
        db.createObjectStore(STORES.dailyFlashState);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function idbGet<T>(db: IDBDatabase, store: string, key: IDBValidKey): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

function idbGetAll<T>(db: IDBDatabase, store: string): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readonly");
    const req = tx.objectStore(store).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

function idbPut(db: IDBDatabase, store: string, value: unknown, key?: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    if (key !== undefined) {
      os.put(value, key);
    } else {
      os.put(value);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function idbDelete(db: IDBDatabase, store: string, key: IDBValidKey): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    tx.objectStore(store).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function idbReplaceAll(db: IDBDatabase, store: string, values: unknown[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, "readwrite");
    const os = tx.objectStore(store);
    os.clear();
    for (const val of values) {
      os.put(val);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

let memoryState: PersistedAppState | null = null;

function cloneBundle(bundle: LumenBundle): LumenBundle {
  return JSON.parse(JSON.stringify(bundle)) as LumenBundle;
}

/** v1.1 (@laruche) : sombre par défaut, clair seulement si prefers-color-scheme: light. */
function detectInitialTheme(): ThemeMode {
  if (typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: light)").matches) {
    return "light";
  }
  return "dark";
}

export async function loadAppState(): Promise<PersistedAppState> {
  if (!canUseIndexedDb()) {
    if (!memoryState) {
      memoryState = {
        bundle: cloneBundle(SEED_BUNDLE),
        theme: "dark",
        topicFocusOverrides: {},
        dailyFlashState: null,
        schemaVersion: APP_SCHEMA_VERSION,
      };
    }
    return memoryState;
  }

  const db = await openDb();
  const editorial = await idbGet<EditorialBundle>(db, STORES.editorial, "current");
  const savedTheme = await idbGet<ThemeMode>(db, STORES.uiPrefs, "theme");
  const savedDaily = await idbGet<DailyFlashState>(db, STORES.dailyFlashState, "current");
  const focusRows = await idbGetAll<{ topic_id: string; priority: FocusPriority }>(
    db,
    STORES.topicFocus,
  );
  const topicFocusOverrides: Record<string, FocusPriority> = {};
  for (const row of focusRows) {
    topicFocusOverrides[row.topic_id] = row.priority;
  }

  if (!editorial) {
    const theme = savedTheme ?? detectInitialTheme();
    await importFullBundle(SEED_BUNDLE);
    await Promise.all([
      idbPut(db, STORES.uiPrefs, theme, "theme"),
      idbPut(db, STORES.uiPrefs, APP_SCHEMA_VERSION, "schemaVersion"),
    ]);
    return {
      bundle: cloneBundle(SEED_BUNDLE),
      theme,
      topicFocusOverrides,
      dailyFlashState: savedDaily ?? null,
      schemaVersion: APP_SCHEMA_VERSION,
    };
  }

  const [
    personal_highlights,
    personal_notes,
    rawItemStates,
    user_course_enrollments,
    pole_preferences,
    source_snapshots,
  ] = await Promise.all([
    idbGetAll<PersonalHighlight>(db, STORES.highlights),
    idbGetAll<PersonalNote>(db, STORES.notes),
    idbGetAll<UserItemState & { key: string }>(db, STORES.itemStates),
    idbGetAll<UserCourseEnrollment>(db, STORES.enrollments),
    idbGetAll<PolePreference>(db, STORES.polePrefs),
    idbGetAll<SourceSnapshot>(db, STORES.snapshots),
  ]);

  const user_item_states: UserItemState[] = rawItemStates.map(({ key: _k, ...rest }) => rest);

  const composed = composeFullBundle(editorial, {
    pole_preferences,
    personal_highlights,
    personal_notes,
    user_item_states,
    user_course_enrollments,
    source_snapshots,
  });

  // Migration douce 1.0.0 -> 1.1.0 sans perte de données personnelles
  const { bundle, migrated } = migrateBundleToV11(composed);
  if (migrated) {
    await Promise.all([
      idbPut(db, STORES.editorial, extractEditorialBundle(bundle), "current"),
      idbPut(db, STORES.uiPrefs, APP_SCHEMA_VERSION, "schemaVersion"),
    ]);
  }

  return {
    bundle,
    theme: savedTheme ?? detectInitialTheme(),
    topicFocusOverrides,
    dailyFlashState: savedDaily ?? null,
    schemaVersion: APP_SCHEMA_VERSION,
  };
}

export async function importFullBundle(bundle: LumenBundle): Promise<void> {
  if (!canUseIndexedDb()) {
    memoryState = {
      bundle: cloneBundle(bundle),
      theme: memoryState?.theme ?? "dark",
      topicFocusOverrides: memoryState?.topicFocusOverrides ?? {},
      dailyFlashState: null,
      schemaVersion: APP_SCHEMA_VERSION,
    };
    return;
  }
  const db = await openDb();
  const editorial = extractEditorialBundle(bundle);
  await Promise.all([
    idbPut(db, STORES.editorial, editorial, "current"),
    idbPut(db, STORES.uiPrefs, APP_SCHEMA_VERSION, "schemaVersion"),
    idbReplaceAll(db, STORES.highlights, bundle.personal_highlights),
    idbReplaceAll(db, STORES.notes, bundle.personal_notes),
    idbReplaceAll(
      db,
      STORES.itemStates,
      bundle.user_item_states.map((st) => ({ ...st, key: itemStateKey(st.target_drawer, st.target_id) })),
    ),
    idbReplaceAll(db, STORES.enrollments, bundle.user_course_enrollments),
    idbReplaceAll(db, STORES.polePrefs, bundle.pole_preferences),
    idbReplaceAll(db, STORES.snapshots, bundle.source_snapshots),
  ]);
}

export async function saveEditorialMerge(bundle: LumenBundle): Promise<void> {
  if (!canUseIndexedDb()) {
    if (memoryState) memoryState.bundle = cloneBundle(bundle);
    return;
  }
  const db = await openDb();
  const editorial = extractEditorialBundle(bundle);
  await Promise.all([
    idbPut(db, STORES.editorial, editorial, "current"),
    idbPut(db, STORES.uiPrefs, APP_SCHEMA_VERSION, "schemaVersion"),
    idbReplaceAll(db, STORES.polePrefs, bundle.pole_preferences),
    idbReplaceAll(db, STORES.snapshots, bundle.source_snapshots),
  ]);
}

export async function resetToSeed(): Promise<LumenBundle> {
  const cloned = cloneBundle(SEED_BUNDLE);
  await importFullBundle(cloned);
  if (canUseIndexedDb()) {
    const db = await openDb();
    await Promise.all([
      idbReplaceAll(db, STORES.topicFocus, []),
      idbDelete(db, STORES.dailyFlashState, "current"),
    ]);
  }
  return cloned;
}

export async function saveTopicFocusPriority(
  topicId: string,
  priority: FocusPriority,
): Promise<void> {
  if (!canUseIndexedDb()) {
    if (memoryState) memoryState.topicFocusOverrides[topicId] = priority;
    return;
  }
  const db = await openDb();
  await idbPut(db, STORES.topicFocus, { topic_id: topicId, priority });
}

export async function saveDailyFlashState(state: DailyFlashState): Promise<void> {
  if (!canUseIndexedDb()) {
    if (memoryState) memoryState.dailyFlashState = state;
    return;
  }
  const db = await openDb();
  await idbPut(db, STORES.dailyFlashState, state, "current");
}

export async function saveUserItemState(state: UserItemState): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbPut(db, STORES.itemStates, {
    ...state,
    key: itemStateKey(state.target_drawer, state.target_id),
  });
}

export async function addPersonalHighlight(highlight: PersonalHighlight): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbPut(db, STORES.highlights, highlight);
}

export async function deletePersonalHighlight(highlightId: string): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbDelete(db, STORES.highlights, highlightId);
}

export async function savePersonalNote(note: PersonalNote): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbPut(db, STORES.notes, note);
}

export async function deletePersonalNote(noteId: string): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbDelete(db, STORES.notes, noteId);
}

export async function saveCourseEnrollment(enrollment: UserCourseEnrollment): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbPut(db, STORES.enrollments, enrollment);
}

export async function savePolePreference(pref: PolePreference): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbPut(db, STORES.polePrefs, pref);
}

export async function saveSourceSnapshots(snapshots: SourceSnapshot[]): Promise<void> {
  if (!canUseIndexedDb()) return;
  const db = await openDb();
  await idbReplaceAll(db, STORES.snapshots, snapshots);
}

export async function setThemePreference(theme: ThemeMode): Promise<void> {
  if (!canUseIndexedDb()) {
    if (memoryState) memoryState.theme = theme;
    return;
  }
  const db = await openDb();
  await idbPut(db, STORES.uiPrefs, theme, "theme");
}
