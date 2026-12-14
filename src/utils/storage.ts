import type { AppState, AvatarConfig, BgConfig, CustomShiftRate, ExtraPayItem, MediaGalleryItem, PayRates, ScheduleMap } from '../types';
import { DEFAULT_PRESETS, makeShiftFromPreset, toDateStr } from './schedule';

export const DATA_KEY = 'nurseshift_personal_v3';

export function createSeedSchedule(ward = 'ICU'): ScheduleMap {
  const schedule: ScheduleMap = {};
  const today = new Date();
  const y = today.getFullYear();
  const m = today.getMonth();
  const dim = new Date(y, m + 1, 0).getDate();
  const pat = ['morning', 'morning', 'afternoon', 'afternoon', 'night', 'off', 'off'];
  for (let d = 1; d <= Math.min(dim, 24); d++) {
    const id = pat[(d - 1) % 7];
    const shifts = [makeShiftFromPreset(DEFAULT_PRESETS, id, ward)];
    if (d === Math.min(dim, today.getDate() + 2)) {
      shifts.push(makeShiftFromPreset(DEFAULT_PRESETS, 'ot', ward));
    }
    const isToday = d === today.getDate();
    schedule[toDateStr(y, m, d)] = {
      shifts,
      note: isToday ? 'ประชุมส่งเวร 15:45 น.' : '',
      checklist: isToday
        ? [
            { id: 'chk_seed_1', text: 'เตรียมชุดสครับ & บัตรพนักงาน', done: true },
            { id: 'chk_seed_2', text: 'เช็กตารางส่งเวรวอร์ด', done: false },
          ]
        : [],
      reminder: 'default',
    };
  }
  return schedule;
}

export function sanitizePayRates(raw: unknown, defaults: PayRates): PayRates {
  if (!raw || typeof raw !== 'object') return { ...defaults, customShifts: {}, extraItems: [] };
  const r = raw as Record<string, unknown>;
  const customShifts: Record<string, CustomShiftRate> = {};
  if (r.customShifts && typeof r.customShifts === 'object' && !Array.isArray(r.customShifts)) {
    for (const [k, v] of Object.entries(r.customShifts as Record<string, unknown>)) {
      if (v && typeof v === 'object') {
        const obj = v as Record<string, unknown>;
        customShifts[k] = {
          amount: Math.max(0, Number(obj.amount) || 0),
          unit: obj.unit === 'hour' ? 'hour' : 'shift',
        };
      }
    }
  }
  const extraItems: ExtraPayItem[] = [];
  if (Array.isArray(r.extraItems)) {
    for (const item of r.extraItems) {
      if (item && typeof item === 'object') {
        const it = item as Record<string, unknown>;
        const label = String(it.label || '').trim();
        if (!label) continue;
        extraItems.push({
          id: typeof it.id === 'string' && it.id ? it.id : `ext_${Date.now()}_${extraItems.length}`,
          label,
          amount: Math.max(0, Number(it.amount) || 0),
          kind: it.kind === 'deduction' ? 'deduction' : 'income',
          enabled: it.enabled !== false,
        });
      }
    }
  }
  return {
    baseSalary: Math.max(0, Number(r.baseSalary) || 0),
    fixedAllowance: Math.max(0, Number(r.fixedAllowance) || 0),
    morning: Math.max(0, Number(r.morning) || 0),
    afternoon: r.afternoon !== undefined ? Math.max(0, Number(r.afternoon) || 0) : defaults.afternoon,
    night: r.night !== undefined ? Math.max(0, Number(r.night) || 0) : defaults.night,
    ot: r.ot !== undefined ? Math.max(0, Number(r.ot) || 0) : defaults.ot,
    otUnit: r.otUnit === 'shift' ? 'shift' : 'hour',
    customShifts,
    extraItems,
  };
}

export function sanitizeBgConfig(raw: unknown, defaults: BgConfig): BgConfig {
  if (!raw || typeof raw !== 'object') return { ...defaults };
  const b = raw as Record<string, unknown>;
  const position = b.position === 'top' || b.position === 'bottom' ? b.position : 'center';
  const fit = b.fit === 'contain' ? 'contain' : 'cover';
  const rawScale = Number(b.scale);
  const scale = Number.isFinite(rawScale) ? Math.max(40, Math.min(250, Math.round(rawScale))) : 100;
  const rawPosX = Number(b.posX);
  const posX = Number.isFinite(rawPosX) ? Math.max(0, Math.min(100, Math.round(rawPosX * 10) / 10)) : 50;
  const defaultPosY = position === 'top' ? 0 : position === 'bottom' ? 100 : 50;
  const rawPosY = b.posY !== undefined ? Number(b.posY) : defaultPosY;
  const posY = Number.isFinite(rawPosY)
    ? Math.max(0, Math.min(100, Math.round(rawPosY * 10) / 10))
    : defaultPosY;

  return {
    type:
      b.type === 'preset' || b.type === 'gallery' || b.type === 'image' || b.type === 'none'
        ? b.type
        : defaults.type,
    value: typeof b.value === 'string' ? b.value : defaults.value,
    position,
    opacity: b.opacity !== undefined && Number.isFinite(Number(b.opacity)) ? Number(b.opacity) : defaults.opacity,
    blur: b.blur !== undefined && Number.isFinite(Number(b.blur)) ? Number(b.blur) : defaults.blur,
    fit,
    scale,
    posX,
    posY,
  };
}

export function createDefaultAppState(): AppState {
  return {
    profile: { name: '', ward: 'ICU', avatar: { type: 'preset', value: 'kitty' } },
    schedule: createSeedSchedule('ICU'),
    rates: {
      baseSalary: 0,
      fixedAllowance: 0,
      morning: 0,
      afternoon: 240,
      night: 240,
      ot: 110,
      otUnit: 'hour',
      customShifts: {},
      extraItems: [],
    },
    alarmOffset: 120,
    hideIncome: false,
    presets: DEFAULT_PRESETS.map((p) => ({ ...p })),
    bg: {
      type: 'none',
      value: '',
      position: 'center',
      opacity: 35,
      blur: 0,
      fit: 'cover',
      scale: 100,
      posX: 50,
      posY: 50,
    },
  };
}

export function loadAppState(): AppState {
  const defaults = createDefaultAppState();
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object' && p.schedule && typeof p.schedule === 'object') {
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
          schedule: p.schedule,
          rates: sanitizePayRates(p.rates, defaults.rates),
          alarmOffset: p.alarmOffset !== undefined ? Number(p.alarmOffset) || 0 : defaults.alarmOffset,
          hideIncome: p.hideIncome !== undefined ? Boolean(p.hideIncome) : defaults.hideIncome,
          presets: Array.isArray(p.presets) && p.presets.length ? p.presets : defaults.presets,
          bg: sanitizeBgConfig(p.bg, defaults.bg),
        };
      }
    }
  } catch {
    // Ignore corrupt localStorage and fall back to seed
  }
  saveAppState(defaults);
  return defaults;
}

export function saveAppState(state: AppState): boolean {
  try {
    const snapshot: AppState = {
      profile: state.profile,
      schedule: state.schedule,
      rates: state.rates,
      alarmOffset: state.alarmOffset,
      hideIncome: state.hideIncome,
      presets: state.presets,
      bg: state.bg,
    };
    localStorage.setItem(DATA_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function sanitizeAvatar(
  av: unknown,
  galleryItems: MediaGalleryItem[] = []
): AvatarConfig {
  if (!av || typeof av !== 'object') return { type: 'preset', value: 'kitty' };
  const candidate = av as Partial<AvatarConfig>;
  if (candidate.type === 'preset' && typeof candidate.value === 'string' && candidate.value) {
    return { type: 'preset', value: candidate.value };
  }
  if (candidate.type === 'gallery' && typeof candidate.value === 'string' && candidate.value) {
    if (galleryItems.some((x) => x.id === candidate.value)) {
      return { type: 'gallery', value: candidate.value };
    }
    return { type: 'preset', value: 'kitty' };
  }
  if (
    candidate.type === 'custom' &&
    typeof candidate.value === 'string' &&
    candidate.value.startsWith('data:image/')
  ) {
    return { type: 'custom', value: candidate.value };
  }
  return { type: 'preset', value: 'kitty' };
}

export function getBackupSnapshot(state: AppState): AppState {
  const cleanBg: AppState['bg'] = {
    type: state.bg.type === 'gallery' ? 'none' : state.bg.type,
    value:
      state.bg.type === 'gallery' || String(state.bg.value || '').startsWith('data:')
        ? ''
        : state.bg.value,
    position: state.bg.position || 'center',
    opacity: state.bg.opacity ?? 35,
    blur: state.bg.blur ?? 0,
    fit: state.bg.fit || 'cover',
    scale: state.bg.scale ?? 100,
    posX: state.bg.posX ?? 50,
    posY: state.bg.posY ?? 50,
  };
  const rawAv = state.profile.avatar;
  const cleanAvatar: AvatarConfig =
    rawAv && typeof rawAv === 'object' && rawAv.type === 'preset' && rawAv.value
      ? { type: 'preset', value: String(rawAv.value) }
      : { type: 'preset', value: 'kitty' };
  return {
    profile: { ...state.profile, avatar: cleanAvatar },
    schedule: state.schedule,
    rates: state.rates,
    alarmOffset: state.alarmOffset,
    hideIncome: state.hideIncome,
    presets: state.presets,
    bg: cleanBg,
  };
}

export function exportBackupJson(stateSnapshot: AppState): { ok: boolean; filename: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const dateStamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const filename = `nurseshift-backup-${dateStamp}.json`;

  const payload = {
    app: 'PhayabanShift',
    version: 3,
    exportedAt: now.toISOString(),
    data: getBackupSnapshot(stateSnapshot),
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { ok: true, filename };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}

function readFileAsText(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsText(file, 'utf-8');
  });
}

export async function parseBackupFile(
  file: File | null | undefined
): Promise<{ ok: boolean; data?: Partial<AppState>; error?: string }> {
  if (!file) {
    return { ok: false, error: 'กรุณาเลือกไฟล์สำรองข้อมูล (.json)' };
  }

  let rawText = '';
  try {
    rawText = await readFileAsText(file);
  } catch {
    return { ok: false, error: 'ไม่สามารถอ่านไฟล์ได้ กรุณาลองใหม่อีกครั้ง' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'ไฟล์ไม่ถูกต้อง ไม่สามารถอ่านรูปแบบ JSON ได้' };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'โครงสร้างไฟล์สำรองข้อมูลไม่ถูกต้อง' };
  }

  if (parsed.app !== undefined && parsed.app !== 'PhayabanShift' && parsed.app !== 'NurseShift') {
    return { ok: false, error: 'ไฟล์นี้ไม่ใช่ไฟล์สำรองข้อมูลของ PhayabanShift' };
  }

  const data = isPlainObject(parsed.data) ? parsed.data : null;
  if (!data) {
    return { ok: false, error: 'ไม่พบชุดข้อมูล (data) ภายในไฟล์สำรอง' };
  }

  if (!isPlainObject(data.schedule)) {
    return { ok: false, error: 'ไม่พบข้อมูลตารางเวร (schedule) ที่ถูกต้องในไฟล์สำรอง' };
  }

  for (const key of Object.keys(data.schedule)) {
    const rec = (data.schedule as Record<string, unknown>)[key];
    if (!isPlainObject(rec)) {
      return { ok: false, error: `ข้อมูลตารางเวรวันที่ ${key} ไม่ถูกต้อง` };
    }
    if (rec.shifts !== undefined && !Array.isArray(rec.shifts)) {
      return { ok: false, error: `รายการเวรวันที่ ${key} ไม่ถูกต้อง` };
    }
    if (rec.checklist !== undefined && !Array.isArray(rec.checklist)) {
      return { ok: false, error: `รายการเช็กลิสต์วันที่ ${key} ไม่ถูกต้อง` };
    }
  }

  if (data.presets !== undefined) {
    if (!Array.isArray(data.presets) || !data.presets.length) {
      return { ok: false, error: 'ข้อมูลประเภทเวร (presets) ในไฟล์ไม่ถูกต้อง' };
    }
    const validPresets = data.presets.every(
      (p) => isPlainObject(p) && typeof p.id === 'string' && typeof p.label === 'string'
    );
    if (!validPresets) {
      return { ok: false, error: 'โครงสร้างประเภทเวร (presets) ในไฟล์ไม่ครบถ้วน' };
    }
  }

  if (data.rates !== undefined && !isPlainObject(data.rates)) {
    return { ok: false, error: 'ข้อมูลเรทค่าเวร (rates) ในไฟล์ไม่ถูกต้อง' };
  }
  if (data.rates !== undefined) {
    data.rates = sanitizePayRates(data.rates, createDefaultAppState().rates);
  }

  if (data.profile !== undefined && !isPlainObject(data.profile)) {
    return { ok: false, error: 'ข้อมูลโปรไฟล์ (profile) ในไฟล์ไม่ถูกต้อง' };
  }

  if (data.bg !== undefined && !isPlainObject(data.bg)) {
    return { ok: false, error: 'ข้อมูลพื้นหลัง (bg) ในไฟล์ไม่ถูกต้อง' };
  }
  if (data.bg !== undefined) {
    data.bg = sanitizeBgConfig(data.bg, createDefaultAppState().bg);
  }

  return { ok: true, data: data as Partial<AppState> };
}

/* =======================================================
   IndexedDB v2 Personal Media Gallery (wallpapers & avatars)
   ======================================================= */
const DB_NAME = 'nurseshift_media_db';
const DB_VER = 2;

let dbPromise: Promise<IDBDatabase | null> | null = null;
const bgFallbackMem: MediaGalleryItem[] = [];
const avatarFallbackMem: MediaGalleryItem[] = [];

function openMediaDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null);
      return;
    }
    try {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = (e) => {
        const db = (e.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains('wallpapers')) {
          db.createObjectStore('wallpapers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('avatars')) {
          db.createObjectStore('avatars', { keyPath: 'id' });
        }
      };
      req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return dbPromise;
}

export interface MediaStoreHandle {
  getAll: () => Promise<MediaGalleryItem[]>;
  add: (item: MediaGalleryItem) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

function makeMediaStore(storeName: 'wallpapers' | 'avatars', fallbackArr: MediaGalleryItem[]): MediaStoreHandle {
  return {
    async getAll(): Promise<MediaGalleryItem[]> {
      const db = await openMediaDb();
      if (!db) return fallbackArr.slice();
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).getAll();
          req.onsuccess = () => {
            const list = Array.isArray(req.result) ? (req.result as MediaGalleryItem[]) : [];
            list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
            resolve(list);
          };
          req.onerror = () => resolve(fallbackArr.slice());
        } catch {
          resolve(fallbackArr.slice());
        }
      });
    },
    async add(item: MediaGalleryItem): Promise<boolean> {
      const db = await openMediaDb();
      if (!db) {
        fallbackArr.unshift(item);
        return true;
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).put(item);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          fallbackArr.unshift(item);
          resolve(true);
        }
      });
    },
    async remove(id: string): Promise<boolean> {
      const db = await openMediaDb();
      if (!db) {
        const idx = fallbackArr.findIndex((x) => x.id === id);
        if (idx >= 0) fallbackArr.splice(idx, 1);
        return true;
      }
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).delete(id);
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    },
  };
}

export const MediaDB = {
  wallpapers: makeMediaStore('wallpapers', bgFallbackMem),
  avatars: makeMediaStore('avatars', avatarFallbackMem),
};

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('อ่านไฟล์รูปไม่สำเร็จ'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่รองรับ'));
      img.onload = () => resolve(img);
      img.src = String(e.target?.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function drawRotatedCompressedImage(
  img: HTMLImageElement,
  maxSide: number,
  rotation = 0,
  quality = 0.85
): string {
  const normRot = ((Math.round(rotation / 90) * 90) % 360 + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const srcW = swap ? img.height : img.width;
  const srcH = swap ? img.width : img.height;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH, 1));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการบีบอัดรูปภาพ');
  }
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  const drawW = Math.round(img.width * scale);
  const drawH = Math.round(img.height * scale);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressBgImage(file: File, rotation = 0): Promise<string> {
  const img = await loadImageFromFile(file);
  return drawRotatedCompressedImage(img, 1600, rotation, 0.85);
}

export async function compressOriginalAvatar(file: File): Promise<string> {
  const img = await loadImageFromFile(file);
  return drawRotatedCompressedImage(img, 1024, 0, 0.86);
}
