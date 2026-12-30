import { supabase } from '../lib/supabase';
import type { AppState, DayRecord, MediaGalleryItem, ScheduleMap, ThemeConfig } from '../types';
import {
  createDefaultAppState,
  MediaDB,
  sanitizeBgConfig,
  sanitizePayRates,
} from './storage';

const SYNC_META_KEY = 'nurseshift_sync_meta_v1';
const PRE_SYNC_BACKUP_KEY = 'nurseshift_pre_sync_backup_v1';
const MEDIA_BUCKET = 'user-media';

export type CloudSyncStatus = 'local' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SyncMeta {
  userModified: boolean;
  dirty: boolean;
  lastModifiedAt: number;
  lastSyncedAt: number;
  syncedUserId: string | null;
}

export interface CloudSnapshot {
  appState: AppState;
  themeConfig: ThemeConfig;
  clientUpdatedAt: number;
  updatedAt: number;
}

const DEFAULT_SYNC_META: SyncMeta = {
  userModified: false,
  dirty: false,
  lastModifiedAt: 0,
  lastSyncedAt: 0,
  syncedUserId: null,
};

export function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return { ...DEFAULT_SYNC_META };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SYNC_META };
    return {
      userModified: Boolean(parsed.userModified),
      dirty: Boolean(parsed.dirty),
      lastModifiedAt: Number(parsed.lastModifiedAt) || 0,
      lastSyncedAt: Number(parsed.lastSyncedAt) || 0,
      syncedUserId: typeof parsed.syncedUserId === 'string' ? parsed.syncedUserId : null,
    };
  } catch {
    return { ...DEFAULT_SYNC_META };
  }
}

export function saveSyncMeta(patch: Partial<SyncMeta>): SyncMeta {
  const next: SyncMeta = { ...loadSyncMeta(), ...patch };
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function savePreSyncBackup(state: AppState, theme: ThemeConfig): void {
  try {
    localStorage.setItem(
      PRE_SYNC_BACKUP_KEY,
      JSON.stringify({ savedAt: Date.now(), state, theme })
    );
  } catch {
    // Ignore storage errors
  }
}

export function countScheduleDays(schedule: ScheduleMap): number {
  return Object.values(schedule || {}).filter(
    (rec) =>
      rec &&
      ((Array.isArray(rec.shifts) && rec.shifts.length > 0) ||
        Boolean(rec.note?.trim()) ||
        (Array.isArray(rec.checklist) && rec.checklist.length > 0))
  ).length;
}

export function detectHasRealLocalData(
  state: AppState,
  wallpapers: MediaGalleryItem[],
  avatars: MediaGalleryItem[]
): boolean {
  const meta = loadSyncMeta();
  if (meta.userModified) return true;
  if (wallpapers.length > 0 || avatars.length > 0) return true;

  if (state.profile.name.trim() !== '') return true;
  if (state.profile.ward.trim() !== '' && state.profile.ward.trim() !== 'ICU') return true;
  if (
    state.profile.avatar?.type !== 'preset' ||
    (state.profile.avatar?.value && state.profile.avatar.value !== 'kitty')
  ) {
    return true;
  }

  const r = state.rates;
  if (
    (r.baseSalary || 0) > 0 ||
    (r.fixedAllowance || 0) > 0 ||
    (r.morning || 0) > 0 ||
    r.afternoon !== 240 ||
    r.night !== 240 ||
    r.ot !== 110 ||
    (r.otUnit && r.otUnit !== 'hour') ||
    (r.extraItems && r.extraItems.length > 0) ||
    (r.customShifts && Object.keys(r.customShifts).length > 0)
  ) {
    return true;
  }

  if (state.presets.some((p) => !p.builtin)) return true;
  if (state.bg.type !== 'none') return true;

  const entries = Object.entries(state.schedule || {});
  const now = new Date();
  const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-`;
  for (const [dateStr, rec] of entries) {
    if (!dateStr.startsWith(curPrefix)) return true;
    const dayNum = Number(dateStr.slice(8, 10));
    if (dayNum > 24 && rec.shifts?.length > 0) return true;
    if (rec.note && rec.note.trim() !== '' && rec.note.trim() !== 'ประชุมส่งเวร 15:45 น.') {
      return true;
    }
    if (
      rec.checklist?.some(
        (c) =>
          c.id !== 'chk_seed_1' &&
          c.id !== 'chk_seed_2'
      )
    ) {
      return true;
    }
  }

  return false;
}

function hydrateAppState(raw: unknown): AppState {
  const defaults = createDefaultAppState();
  if (!raw || typeof raw !== 'object') return defaults;
  const p = raw as Partial<AppState>;
  return {
    profile: p.profile
      ? {
          ...defaults.profile,
          ...p.profile,
          avatar:
            p.profile.avatar && typeof p.profile.avatar === 'object'
              ? p.profile.avatar
              : defaults.profile.avatar,
        }
      : defaults.profile,
    schedule: p.schedule && typeof p.schedule === 'object' ? p.schedule : {},
    rates: sanitizePayRates(p.rates, defaults.rates),
    alarmOffset:
      p.alarmOffset !== undefined ? Number(p.alarmOffset) || 0 : defaults.alarmOffset,
    hideIncome: p.hideIncome !== undefined ? Boolean(p.hideIncome) : defaults.hideIncome,
    presets: Array.isArray(p.presets) && p.presets.length ? p.presets : defaults.presets,
    bg: sanitizeBgConfig(p.bg, defaults.bg),
  };
}

function hydrateThemeConfig(raw: unknown): ThemeConfig {
  if (!raw || typeof raw !== 'object') {
    return { preset: 'peach', custom: '#ec7d8d', mode: 'light' };
  }
  const t = raw as Partial<ThemeConfig>;
  return {
    preset: t.preset || 'peach',
    custom: typeof t.custom === 'string' ? t.custom : '#ec7d8d',
    mode: t.mode === 'dark' ? 'dark' : 'light',
  };
}

export async function fetchCloudSnapshot(userId: string): Promise<CloudSnapshot | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_schedules')
    .select('app_state, theme_config, client_updated_at, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw error;
  }
  if (!data) return null;

  return {
    appState: hydrateAppState(data.app_state),
    themeConfig: hydrateThemeConfig(data.theme_config),
    clientUpdatedAt: data.client_updated_at ? Date.parse(data.client_updated_at) : 0,
    updatedAt: data.updated_at ? Date.parse(data.updated_at) : 0,
  };
}

export async function pushCloudSnapshot(
  userId: string,
  appState: AppState,
  themeConfig: ThemeConfig,
  clientUpdatedAtMs?: number
): Promise<number> {
  if (!supabase) return Date.now();
  const ts = clientUpdatedAtMs || Date.now();
  const { error } = await supabase.from('user_schedules').upsert(
    {
      user_id: userId,
      app_state: appState,
      theme_config: themeConfig,
      schema_version: 3,
      client_updated_at: new Date(ts).toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw error;
  }
  return ts;
}

export function mergeAppStates(localState: AppState, cloudState: AppState): AppState {
  const mergedSchedule: ScheduleMap = { ...cloudState.schedule };
  for (const [dateStr, localRec] of Object.entries(localState.schedule || {})) {
    const cloudRec = mergedSchedule[dateStr];
    if (!cloudRec) {
      mergedSchedule[dateStr] = localRec;
      continue;
    }

    const shifts =
      (localRec.shifts?.length || 0) > (cloudRec.shifts?.length || 0)
        ? localRec.shifts
        : cloudRec.shifts?.length
          ? cloudRec.shifts
          : localRec.shifts || [];

    const localNote = (localRec.note || '').trim();
    const cloudNote = (cloudRec.note || '').trim();
    const note =
      cloudNote && localNote && cloudNote !== localNote
        ? `${cloudNote}\n${localNote}`
        : cloudNote || localNote;

    const seenChecklist = new Set<string>();
    const checklist = [...(cloudRec.checklist || []), ...(localRec.checklist || [])].filter(
      (item) => {
        const key = (item.text || '').trim().toLowerCase();
        if (!key || seenChecklist.has(key)) return false;
        seenChecklist.add(key);
        return true;
      }
    );

  const seenExtras = new Set<string>();
    const dailyExtras = [...(cloudRec.dailyExtras || []), ...(localRec.dailyExtras || [])].filter(
      (item) => {
        const key = `${(item.label || '').trim().toLowerCase()}__${item.amount}`;
        if (!item.label?.trim() || seenExtras.has(key)) return false;
        seenExtras.add(key);
        return true;
      }
    );

    const mergedDay: DayRecord = {
      shifts,
      note,
      checklist,
      reminder:
        cloudRec.reminder !== undefined && cloudRec.reminder !== 'default'
          ? cloudRec.reminder
          : localRec.reminder ?? 'default',
      dailyExtras,
    };
    mergedSchedule[dateStr] = mergedDay;
  }

  // Merge presets (keep cloud order + append any local custom presets missing in cloud)
  const presetIds = new Set(cloudState.presets.map((p) => p.id));
  const mergedPresets = [
    ...cloudState.presets,
    ...localState.presets.filter((p) => !presetIds.has(p.id)),
  ];

  // Merge extra pay items & custom shift rates
  const extraIds = new Set((cloudState.rates.extraItems || []).map((x) => x.id));
  const mergedExtras = [
    ...(cloudState.rates.extraItems || []),
    ...(localState.rates.extraItems || []).filter((x) => !extraIds.has(x.id)),
  ];
  const mergedCustomShifts = {
    ...(localState.rates.customShifts || {}),
    ...(cloudState.rates.customShifts || {}),
  };

  return {
    profile: {
      name: cloudState.profile.name || localState.profile.name,
      ward: cloudState.profile.ward || localState.profile.ward,
      position: cloudState.profile.position || localState.profile.position,
      avatar:
        cloudState.profile.avatar?.type !== 'preset' || cloudState.profile.avatar?.value !== 'kitty'
          ? cloudState.profile.avatar
          : localState.profile.avatar,
    },
    schedule: mergedSchedule,
    rates: {
      ...cloudState.rates,
      baseSalary: cloudState.rates.baseSalary || localState.rates.baseSalary,
      fixedAllowance: cloudState.rates.fixedAllowance || localState.rates.fixedAllowance,
      morning: cloudState.rates.morning || localState.rates.morning,
      customShifts: mergedCustomShifts,
      extraItems: mergedExtras,
    },
    alarmOffset: cloudState.alarmOffset ?? localState.alarmOffset,
    hideIncome: cloudState.hideIncome,
    presets: mergedPresets,
    bg: cloudState.bg.type !== 'none' ? cloudState.bg : localState.bg,
  };
}

function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const mimeMatch = parts[0]?.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(parts[1] || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('blob_read_failed'));
    reader.readAsDataURL(blob);
  });
}

export async function uploadCloudMediaItem(
  userId: string,
  kind: 'wallpapers' | 'avatars',
  item: MediaGalleryItem
): Promise<void> {
  if (!supabase || !item.dataUrl?.startsWith('data:image/')) return;
  const path = `${userId}/${kind}/${item.id}.jpg`;
  const blob = dataUrlToBlob(item.dataUrl);
  await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
    upsert: true,
    contentType: blob.type || 'image/jpeg',
  });
}

export async function deleteCloudMediaItem(
  userId: string,
  kind: 'wallpapers' | 'avatars',
  id: string
): Promise<void> {
  if (!supabase) return;
  const path = `${userId}/${kind}/${id}.jpg`;
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
}

async function syncSingleMediaKind(
  userId: string,
  kind: 'wallpapers' | 'avatars',
  localItems: MediaGalleryItem[]
): Promise<MediaGalleryItem[]> {
  if (!supabase) return localItems;
  const folder = `${userId}/${kind}`;
  const { data: remoteList, error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .list(folder, { limit: 50 });

  if (error) return localItems;

  const remoteNames = new Set((remoteList || []).map((f) => f.name));
  const localIds = new Set(localItems.map((i) => i.id));

  // Upload local items missing on cloud (cap to avoid massive initial bursts)
  for (const item of localItems.slice(0, 20)) {
    const fileName = `${item.id}.jpg`;
    if (!remoteNames.has(fileName) && item.dataUrl?.startsWith('data:image/')) {
      try {
        await uploadCloudMediaItem(userId, kind, item);
      } catch {
        // Ignore individual upload errors
      }
    }
  }

  // Download cloud items missing locally into IndexedDB
  const store = kind === 'wallpapers' ? MediaDB.wallpapers : MediaDB.avatars;
  let downloadedAny = false;
  for (const remote of remoteList || []) {
    if (!remote.name.endsWith('.jpg')) continue;
    const id = remote.name.replace(/\.jpg$/, '');
    if (localIds.has(id)) continue;
    try {
      const { data: blob, error: dlErr } = await supabase.storage
        .from(MEDIA_BUCKET)
        .download(`${folder}/${remote.name}`);
      if (dlErr || !blob) continue;
      const dataUrl = await blobToDataUrl(blob);
      await store.add({
        id,
        dataUrl,
        createdAt: remote.created_at ? Date.parse(remote.created_at) : Date.now(),
      });
      downloadedAny = true;
    } catch {
      // Ignore individual download errors
    }
  }

  return downloadedAny ? store.getAll() : localItems;
}

export async function syncMediaWithCloud(
  userId: string,
  localWallpapers: MediaGalleryItem[],
  localAvatars: MediaGalleryItem[]
): Promise<{ wallpapers: MediaGalleryItem[]; avatars: MediaGalleryItem[] }> {
  const [wallpapers, avatars] = await Promise.all([
    syncSingleMediaKind(userId, 'wallpapers', localWallpapers),
    syncSingleMediaKind(userId, 'avatars', localAvatars),
  ]);
  return { wallpapers, avatars };
}
