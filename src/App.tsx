import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type {
  AppState,
  BgConfig,
  CustomShiftRate,
  DayRecord,
  LoopDurationMode,
  MediaGalleryItem,
  PayRates,
  ScheduleMap,
  ShiftIconName,
  ShiftPreset,
  ThemeConfig,
  UserProfile,
  ViewMode,
} from './types';
import { applyThemeToDom, loadThemeConfig } from './data/themes';
import { cropAvatarFile, renderAdjustedAvatar } from './data/avatars';
import {
  compressBgImage,
  compressOriginalAvatar,
  createDefaultAppState,
  exportBackupJson,
  loadAppState,
  MediaDB,
  parseBackupFile,
  sanitizeAvatar,
  saveAppState,
} from './utils/storage';
import {
  computeMonthStats,
  DEFAULT_PRESETS,
  exportCsv,
  exportIcs,
  findUpcomingShift,
  getDayRecord,
  makeShiftFromPreset,
  pad2,
  parseDate,
  parseIcsFile,
  THAI_MONTHS,
  THAI_MONTHS_SHORT,
  toDateStr,
} from './utils/schedule';
import {
  getNotificationPermission,
  isOnline as checkIsOnline,
  type NotificationPermissionState,
  promptInstallPWA,
  registerPWA,
  requestNotificationPermission,
  scheduleNextShiftNotification,
  sendTestNotification,
} from './utils/pwa';
import { HeaderNav } from './components/HeaderNav';
import { CalendarView } from './components/CalendarView';
import { AgendaView } from './components/AgendaView';
import { SidePanel } from './components/SidePanel';
import { DayDetailModal } from './components/DayDetailModal';
import { PatternModal } from './components/PatternModal';
import { AnnualView } from './components/AnnualView';
import { SettingsView } from './components/SettingsView';
import { LoadingSplash } from './components/LoadingSplash';
import { ImageAdjustModal, type WallpaperAdjustResult } from './components/ImageAdjustModal';
import { resolveBgImageSrc } from './components/BgLayer';
import { AuthModal } from './components/AuthModal';
import { SyncConflictModal, type SyncConflictChoice } from './components/SyncConflictModal';
import { isCloudEnabled, supabase } from './lib/supabase';
import {
  type CloudSnapshot,
  type CloudSyncStatus,
  countScheduleDays,
  deleteCloudMediaItem,
  detectHasRealLocalData,
  fetchCloudSnapshot,
  loadSyncMeta,
  mergeAppStates,
  pushCloudSnapshot,
  savePreSyncBackup,
  saveSyncMeta,
  syncMediaWithCloud,
  uploadCloudMediaItem,
} from './utils/cloudSync';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type { AvatarAdjustState } from './types';

const MAX_UNDO = 30;

function cloneSchedule(schedule: ScheduleMap): ScheduleMap {
  return JSON.parse(JSON.stringify(schedule)) as ScheduleMap;
}

function propagatePresetToSchedule(
  schedule: ScheduleMap,
  oldPreset: ShiftPreset,
  nextPreset: ShiftPreset
): ScheduleMap {
  let changed = false;
  const nextSchedule: ScheduleMap = { ...schedule };
  for (const ds of Object.keys(nextSchedule)) {
    const rec = nextSchedule[ds];
    if (!rec || !Array.isArray(rec.shifts) || rec.shifts.length === 0) continue;
    if (!rec.shifts.some((s) => s.type === nextPreset.id)) continue;

    changed = true;
    nextSchedule[ds] = {
      ...rec,
      shifts: rec.shifts.map((s) => {
        if (s.type !== nextPreset.id) return s;
        let nextStart = s.start;
        let nextEnd = s.end;
        if (!nextPreset.hasTime) {
          nextStart = '';
          nextEnd = '';
        } else if (!oldPreset.hasTime) {
          nextStart = nextPreset.start;
          nextEnd = nextPreset.end;
        } else {
          if (!s.start || s.start === oldPreset.start) nextStart = nextPreset.start;
          if (!s.end || s.end === oldPreset.end) nextEnd = nextPreset.end;
        }
        return {
          ...s,
          label: nextPreset.label,
          short: nextPreset.short,
          colorKey: nextPreset.colorKey,
          icon: nextPreset.icon,
          hasTime: nextPreset.hasTime,
          start: nextStart,
          end: nextEnd,
        };
      }),
    };
  }
  return changed ? nextSchedule : schedule;
}

export default function App() {
  const now = new Date();
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [theme, setTheme] = useState<ThemeConfig>(() => loadThemeConfig());
  const [view, setView] = useState<ViewMode>('calendar');
  const [settingsResetKey, setSettingsResetKey] = useState<number>(0);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth());
  const [monthDir, setMonthDir] = useState<'next' | 'prev' | 'none'>('none');
  const [annualYear, setAnnualYear] = useState<number>(now.getFullYear());

  const [activeBrush, setActiveBrush] = useState<string>('select');
  const [dayModalDate, setDayModalDate] = useState<string | null>(null);
  const [patternOpen, setPatternOpen] = useState<boolean>(false);

  const [undoStack, setUndoStack] = useState<ScheduleMap[]>([]);
  const [wallpaperGallery, setWallpaperGallery] = useState<MediaGalleryItem[]>([]);
  const [avatarGallery, setAvatarGallery] = useState<MediaGalleryItem[]>([]);
  const [appReady, setAppReady] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(true);

  const [online, setOnline] = useState<boolean>(() => checkIsOnline());
  const [installReady, setInstallReady] = useState<boolean>(false);
  const [notifPerm, setNotifPerm] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );
  const [notifStatusText, setNotifStatusText] = useState<string>('');
  const [backupStatus, setBackupStatus] = useState<{
    text: string;
    tone: 'idle' | 'ok' | 'err';
  }>({ text: '', tone: 'idle' });
  const [adjustSession, setAdjustSession] = useState<{
    mode: 'wallpaper' | 'avatar';
    imageSrc: string;
    pendingFile?: File;
    editingId?: string;
    title?: string;
    initialWallpaper?: Partial<WallpaperAdjustResult>;
    initialAvatar?: Partial<AvatarAdjustState>;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cloud Auth & Sync state
  const [authUser, setAuthUser] = useState<SupabaseUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<number>(() => loadSyncMeta().lastSyncedAt);
  const [syncConflict, setSyncConflict] = useState<{
    userId: string;
    cloud: CloudSnapshot;
  } | null>(null);
  const [syncConflictBusy, setSyncConflictBusy] = useState<boolean>(false);

  // Refs so PWA & cloud sync always read fresh state without stale closures
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;
  const themeRef = useRef<ThemeConfig>(theme);
  themeRef.current = theme;
  const wallpaperRef = useRef<MediaGalleryItem[]>(wallpaperGallery);
  wallpaperRef.current = wallpaperGallery;
  const avatarRef = useRef<MediaGalleryItem[]>(avatarGallery);
  avatarRef.current = avatarGallery;
  const authUserRef = useRef<SupabaseUser | null>(authUser);
  authUserRef.current = authUser;
  const hasMountedRef = useRef<boolean>(false);
  const suppressNextSyncRef = useRef<boolean>(false);
  const syncedUidRef = useRef<string | null>(null);
  const syncDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  const pushCurrentToCloud = useCallback(
    async (userId: string, silent = true) => {
      if (!isCloudEnabled || !supabase) return;
      if (!checkIsOnline()) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      try {
        const ts = await pushCloudSnapshot(
          userId,
          stateRef.current,
          themeRef.current,
          Date.now()
        );
        saveSyncMeta({
          dirty: false,
          lastSyncedAt: ts,
          lastModifiedAt: ts,
          syncedUserId: userId,
        });
        setLastSyncedAt(ts);
        setSyncStatus('synced');
        if (!silent) showToast('ซิงค์ข้อมูลขึ้นคลาวด์เรียบร้อย');
      } catch {
        setSyncStatus('error');
        if (!silent) showToast('ซิงค์ไม่สำเร็จ ข้อมูลยังปลอดภัยในเครื่องนี้');
      }
    },
    [showToast]
  );

  const runInitialCloudSync = useCallback(
    async (user: SupabaseUser) => {
      if (!isCloudEnabled || !supabase) return;
      if (!checkIsOnline()) {
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('syncing');
      try {
        const [localWps, localAvs] = await Promise.all([
          MediaDB.wallpapers.getAll(),
          MediaDB.avatars.getAll(),
        ]);
        const cloud = await fetchCloudSnapshot(user.id);
        const meta = loadSyncMeta();
        const localState = stateRef.current;
        const localTheme = themeRef.current;

        // Case A: Brand-new cloud account -> upload existing device data automatically
        if (!cloud) {
          const ts = await pushCloudSnapshot(user.id, localState, localTheme, Date.now());
          const syncedMedia = await syncMediaWithCloud(user.id, localWps, localAvs);
          setWallpaperGallery(syncedMedia.wallpapers);
          setAvatarGallery(syncedMedia.avatars);
          saveSyncMeta({
            dirty: false,
            lastSyncedAt: ts,
            lastModifiedAt: ts,
            syncedUserId: user.id,
          });
          setLastSyncedAt(ts);
          setSyncStatus('synced');
          showToast('ซิงค์ข้อมูลจากเครื่องนี้ขึ้นคลาวด์เรียบร้อยแล้ว');
          return;
        }

        // Case B: Returning session for same user on this device
        if (meta.syncedUserId === user.id) {
          if (meta.dirty && meta.lastModifiedAt > cloud.clientUpdatedAt) {
            const ts = await pushCloudSnapshot(
              user.id,
              localState,
              localTheme,
              meta.lastModifiedAt
            );
            saveSyncMeta({ dirty: false, lastSyncedAt: ts, syncedUserId: user.id });
            setLastSyncedAt(ts);
          } else if (cloud.clientUpdatedAt > meta.lastModifiedAt) {
            savePreSyncBackup(localState, localTheme);
            suppressNextSyncRef.current = true;
            setState(cloud.appState);
            setTheme(cloud.themeConfig);
            saveSyncMeta({
              dirty: false,
              lastModifiedAt: cloud.clientUpdatedAt,
              lastSyncedAt: Date.now(),
              syncedUserId: user.id,
            });
            setLastSyncedAt(Date.now());
          } else {
            saveSyncMeta({ dirty: false, lastSyncedAt: Date.now(), syncedUserId: user.id });
            setLastSyncedAt(Date.now());
          }
          const syncedMedia = await syncMediaWithCloud(user.id, localWps, localAvs);
          setWallpaperGallery(syncedMedia.wallpapers);
          setAvatarGallery(syncedMedia.avatars);
          setSyncStatus('synced');
          return;
        }

        // Case C: First login of this account on this device
        const hasRealLocal = detectHasRealLocalData(localState, localWps, localAvs);
        if (!hasRealLocal) {
          savePreSyncBackup(localState, localTheme);
          suppressNextSyncRef.current = true;
          setState(cloud.appState);
          setTheme(cloud.themeConfig);
          const syncedMedia = await syncMediaWithCloud(user.id, localWps, localAvs);
          setWallpaperGallery(syncedMedia.wallpapers);
          setAvatarGallery(syncedMedia.avatars);
          const nowTs = Date.now();
          saveSyncMeta({
            dirty: false,
            lastModifiedAt: cloud.clientUpdatedAt || nowTs,
            lastSyncedAt: nowTs,
            syncedUserId: user.id,
          });
          setLastSyncedAt(nowTs);
          setSyncStatus('synced');
          showToast('ดึงข้อมูลจากคลาวด์ลงเครื่องนี้เรียบร้อยแล้ว');
          return;
        }

        // Both device and cloud have real user data -> ask user safely!
        setSyncConflict({ userId: user.id, cloud });
        setSyncStatus('local');
      } catch {
        setSyncStatus('error');
      }
    },
    [showToast]
  );

  const handleResolveSyncConflict = useCallback(
    async (choice: SyncConflictChoice) => {
      if (!syncConflict) return;
      setSyncConflictBusy(true);
      setSyncStatus('syncing');
      try {
        const { userId, cloud } = syncConflict;
        const localState = stateRef.current;
        const localTheme = themeRef.current;
        const [localWps, localAvs] = await Promise.all([
          MediaDB.wallpapers.getAll(),
          MediaDB.avatars.getAll(),
        ]);

        savePreSyncBackup(localState, localTheme);

        let finalState: AppState;
        let finalTheme: ThemeConfig;
        if (choice === 'merge') {
          finalState = mergeAppStates(localState, cloud.appState);
          finalTheme = cloud.themeConfig;
        } else if (choice === 'cloud') {
          finalState = cloud.appState;
          finalTheme = cloud.themeConfig;
        } else {
          finalState = localState;
          finalTheme = localTheme;
        }

        suppressNextSyncRef.current = true;
        setState(finalState);
        setTheme(finalTheme);

        const ts = await pushCloudSnapshot(userId, finalState, finalTheme, Date.now());
        const syncedMedia = await syncMediaWithCloud(userId, localWps, localAvs);
        setWallpaperGallery(syncedMedia.wallpapers);
        setAvatarGallery(syncedMedia.avatars);

        saveSyncMeta({
          userModified: true,
          dirty: false,
          lastModifiedAt: ts,
          lastSyncedAt: ts,
          syncedUserId: userId,
        });
        setLastSyncedAt(ts);
        setSyncStatus('synced');
        setSyncConflict(null);
        showToast(
          choice === 'merge'
            ? 'รวมข้อมูลทั้ง 2 ฝั่งและซิงค์เรียบร้อยแล้ว'
            : choice === 'cloud'
              ? 'ดึงข้อมูลจากคลาวด์ลงเครื่องนี้เรียบร้อยแล้ว'
              : 'อัปโหลดข้อมูลจากเครื่องนี้ขึ้นคลาวด์เรียบร้อยแล้ว'
        );
      } catch {
        setSyncStatus('error');
        showToast('เกิดข้อผิดพลาดระหว่างซิงค์ กรุณาลองใหม่อีกครั้ง');
      } finally {
        setSyncConflictBusy(false);
      }
    },
    [syncConflict, showToast]
  );

  const handleManualSync = useCallback(async () => {
    const user = authUserRef.current;
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    await pushCurrentToCloud(user.id, false);
    try {
      const syncedMedia = await syncMediaWithCloud(
        user.id,
        wallpaperRef.current,
        avatarRef.current
      );
      setWallpaperGallery(syncedMedia.wallpapers);
      setAvatarGallery(syncedMedia.avatars);
    } catch {
      // Ignore media sync error
    }
  }, [pushCurrentToCloud]);

  const handleSignOut = useCallback(
    async (clearLocalData: boolean) => {
      if (supabase) {
        await supabase.auth.signOut();
      }
      syncedUidRef.current = null;
      setAuthUser(null);
      setSyncStatus('local');
      setSyncConflict(null);
      saveSyncMeta({ syncedUserId: null, dirty: false });

      if (clearLocalData) {
        const fresh = createDefaultAppState();
        suppressNextSyncRef.current = true;
        setState(fresh);
        const [wps, avs] = await Promise.all([
          MediaDB.wallpapers.getAll(),
          MediaDB.avatars.getAll(),
        ]);
        await Promise.all([
          ...wps.map((w) => MediaDB.wallpapers.remove(w.id)),
          ...avs.map((a) => MediaDB.avatars.remove(a.id)),
        ]);
        setWallpaperGallery([]);
        setAvatarGallery([]);
        saveSyncMeta({ userModified: false, dirty: false, lastModifiedAt: 0, syncedUserId: null });
        showToast('ออกจากระบบและล้างข้อมูลในเครื่องนี้แล้ว');
      } else {
        showToast('ออกจากระบบแล้ว (ข้อมูลยังเก็บไว้ในเครื่องนี้)');
      }
    },
    [showToast]
  );

  // Listen to Supabase Auth session & run initial zero-data-loss sync
  useEffect(() => {
    if (!isCloudEnabled || !supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user ?? null;
      setAuthUser(user);
      if (user && syncedUidRef.current !== user.id) {
        syncedUidRef.current = user.id;
        runInitialCloudSync(user);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      const user = session?.user ?? null;
      setAuthUser(user);
      if (user && syncedUidRef.current !== user.id) {
        syncedUidRef.current = user.id;
        runInitialCloudSync(user);
      } else if (!user) {
        syncedUidRef.current = null;
        setSyncStatus('local');
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [runInitialCloudSync]);

  // Auto-sync when coming back online or returning to the app tab
  useEffect(() => {
    if (!isCloudEnabled || !supabase) return;
    const onOnline = () => {
      const user = authUserRef.current;
      if (!user) return;
      const meta = loadSyncMeta();
      if (meta.dirty) {
        pushCurrentToCloud(user.id, true);
      } else {
        runInitialCloudSync(user);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const user = authUserRef.current;
        if (user && checkIsOnline() && !syncConflict) {
          runInitialCloudSync(user);
        }
      }
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [pushCurrentToCloud, runInitialCloudSync, syncConflict]);

  // Apply theme to DOM whenever theme changes
  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Reset scroll to top when switching main navigation tabs
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view]);

  // One-time startup reconciliation: align existing shifts' display identity
  // (label/short/colorKey/icon/hasTime) with their current preset definitions
  useEffect(() => {
    setState((prev) => {
      const presetMap = new Map(prev.presets.map((p) => [p.id, p]));
      let changed = false;
      const nextSchedule: ScheduleMap = { ...prev.schedule };
      for (const ds of Object.keys(nextSchedule)) {
        const rec = nextSchedule[ds];
        if (!rec || !Array.isArray(rec.shifts) || rec.shifts.length === 0) continue;
        let rowChanged = false;
        const nextShifts = rec.shifts.map((s) => {
          const p = presetMap.get(s.type);
          if (!p) return s;
          const needUpdate =
            s.label !== p.label ||
            s.short !== p.short ||
            s.colorKey !== p.colorKey ||
            s.icon !== p.icon ||
            Boolean(s.hasTime !== false) !== p.hasTime;
          if (!needUpdate) return s;
          rowChanged = true;
          return {
            ...s,
            label: p.label,
            short: p.short,
            colorKey: p.colorKey,
            icon: p.icon,
            hasTime: p.hasTime,
            start: p.hasTime ? s.start || p.start : '',
            end: p.hasTime ? s.end || p.end : '',
          };
        });
        if (rowChanged) {
          changed = true;
          nextSchedule[ds] = { ...rec, shifts: nextShifts };
        }
      }
      return changed ? { ...prev, schedule: nextSchedule } : prev;
    });
  }, []);

  // Persist AppState to localStorage, refresh shift notification, and debounced cloud sync
  useEffect(() => {
    saveAppState(state);
    const res = scheduleNextShiftNotification();
    setNotifStatusText(res.message || '');

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    if (suppressNextSyncRef.current) {
      suppressNextSyncRef.current = false;
      return;
    }

    const nowTs = Date.now();
    saveSyncMeta({ userModified: true, dirty: true, lastModifiedAt: nowTs });

    const user = authUserRef.current;
    if (!isCloudEnabled || !user || syncConflict) return;
    if (!checkIsOnline()) {
      setSyncStatus('offline');
      return;
    }

    if (syncDebounceRef.current) clearTimeout(syncDebounceRef.current);
    syncDebounceRef.current = setTimeout(() => {
      pushCurrentToCloud(user.id, true);
    }, 1500);
  }, [state, theme, pushCurrentToCloud, syncConflict]);

  // Load IndexedDB media galleries + fonts on mount and signal splash readiness
  useEffect(() => {
    let active = true;
    const mediaTask = Promise.allSettled([MediaDB.wallpapers.getAll(), MediaDB.avatars.getAll()]);
    const fontTask =
      typeof document !== 'undefined' && document.fonts?.ready
        ? document.fonts.ready.catch(() => undefined)
        : Promise.resolve();

    Promise.all([mediaTask, fontTask]).then(([results]) => {
      if (!active) return;
      const [wallpapersRes, avatarsRes] = results;
      if (wallpapersRes.status === 'fulfilled') {
        setWallpaperGallery(wallpapersRes.value);
      }
      if (avatarsRes.status === 'fulfilled') {
        setAvatarGallery(avatarsRes.value);
      }
      setAppReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Register PWA hooks once on mount
  useEffect(() => {
    registerPWA({
      getNextShift: () => {
        const up = findUpcomingShift(stateRef.current.schedule);
        if (!up) return null;
        return {
          dateStr: up.dateStr,
          start: up.shift.start,
          label: up.shift.label,
          ward: up.shift.ward || stateRef.current.profile.ward,
        };
      },
      getAlarmOffset: () => {
        const up = findUpcomingShift(stateRef.current.schedule);
        if (up) {
          const rec = getDayRecord(stateRef.current.schedule, up.dateStr);
          if (rec.reminder !== undefined && rec.reminder !== 'default') {
            return Number(rec.reminder) || 0;
          }
        }
        return stateRef.current.alarmOffset;
      },
      onStatusChange: (isOn) => setOnline(isOn),
      onInstallReady: (ready) => setInstallReady(ready),
    });
    const res = scheduleNextShiftNotification();
    setNotifStatusText(res.message || '');
  }, []);

  // Push schedule snapshot to undo stack before mutating schedule
  const pushUndo = useCallback((prevSchedule: ScheduleMap) => {
    setUndoStack((stack) => {
      const next = [...stack, cloneSchedule(prevSchedule)];
      return next.length > MAX_UNDO ? next.slice(next.length - MAX_UNDO) : next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const last = stack[stack.length - 1];
      setState((prev) => ({ ...prev, schedule: last }));
      showToast('ย้อนกลับตารางเวรแล้ว');
      return stack.slice(0, -1);
    });
  }, [showToast]);

  // Ctrl+Z / Cmd+Z undo shortcut (when not focused in an input/textarea)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (undoStack.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undoStack.length, handleUndo]);

  const monthStats = useMemo(
    () => computeMonthStats(year, month, state.schedule, state.rates),
    [year, month, state.schedule, state.rates]
  );

  // Month navigation
  const handlePrevMonth = () => {
    setMonthDir('prev');
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setMonthDir('next');
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const t = new Date();
    const targetKey = t.getFullYear() * 12 + t.getMonth();
    const currentKey = year * 12 + month;
    setMonthDir(targetKey > currentKey ? 'next' : targetKey < currentKey ? 'prev' : 'none');
    setYear(t.getFullYear());
    setMonth(t.getMonth());
    showToast(`ไปที่เดือน${THAI_MONTHS[t.getMonth()]} ${t.getFullYear() + 543}`);
  };

  const handleClearMonth = () => {
    const prefix = `${year}-${pad2(month + 1)}-`;
    const hasAny = Object.keys(state.schedule).some(
      (k) => k.startsWith(prefix) && state.schedule[k]?.shifts?.length
    );
    if (!hasAny) {
      showToast('เดือนนี้ยังไม่มีรายการเวร');
      return;
    }
    if (!window.confirm(`ต้องการล้างเวรทั้งหมดในเดือน${THAI_MONTHS[month]} พ.ศ. ${year + 543} ใช่หรือไม่?`)) {
      return;
    }
    pushUndo(state.schedule);
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      Object.keys(nextSchedule).forEach((k) => {
        if (k.startsWith(prefix)) delete nextSchedule[k];
      });
      return { ...prev, schedule: nextSchedule };
    });
    showToast(`ล้างเวรเดือน${THAI_MONTHS[month]}แล้ว (กดย้อนกลับได้)`);
  };

  // Paint single day in brush mode (supports stacking multiple shifts/day & tap-again toggle)
  const handlePaintDay = useCallback(
    (dateStr: string, brushId: string, mode: 'toggle' | 'add' | 'remove' = 'toggle') => {
      const current = stateRef.current;
      const existingNow = getDayRecord(current.schedule, dateStr);

      if (brushId === 'erase') {
        if (existingNow.shifts.length === 0) return;
        pushUndo(current.schedule);
        setState((prev) => {
          const nextSchedule = { ...prev.schedule };
          const existing = getDayRecord(nextSchedule, dateStr);
          if (
            existing.note ||
            existing.checklist.length ||
            (existing.dailyExtras && existing.dailyExtras.length) ||
            (existing.reminder !== undefined && existing.reminder !== 'default')
          ) {
            nextSchedule[dateStr] = { ...existing, shifts: [] };
          } else {
            delete nextSchedule[dateStr];
          }
          return { ...prev, schedule: nextSchedule };
        });
        return;
      }

      const alreadyHasNow = existingNow.shifts.some((s) => s.type === brushId);
      const shouldRemove = mode === 'remove' || (mode === 'toggle' && alreadyHasNow);
      if (shouldRemove && !alreadyHasNow) return;
      if (!shouldRemove && alreadyHasNow) return;

      pushUndo(current.schedule);
      setState((prev) => {
        const nextSchedule = { ...prev.schedule };
        const existing = getDayRecord(nextSchedule, dateStr);
        const alreadyIdx = existing.shifts.findIndex((s) => s.type === brushId);

        let nextShifts = existing.shifts;
        if (shouldRemove) {
          nextShifts = existing.shifts.filter((_, i) => i !== alreadyIdx);
        } else {
          const shift = makeShiftFromPreset(prev.presets, brushId, prev.profile.ward);
          if (shift.hasTime === false) {
            nextShifts = [shift];
          } else {
            const cleaned = existing.shifts.filter(
              (s) => s.hasTime !== false && s.type !== 'off' && s.type !== 'leave'
            );
            nextShifts = [...cleaned, shift];
          }
        }

        const isEmpty =
          nextShifts.length === 0 &&
          !existing.note.trim() &&
          existing.checklist.length === 0 &&
          (!existing.dailyExtras || existing.dailyExtras.length === 0) &&
          (existing.reminder === undefined || existing.reminder === 'default');

        if (isEmpty) {
          delete nextSchedule[dateStr];
        } else {
          nextSchedule[dateStr] = {
            ...existing,
            shifts: nextShifts,
          };
        }
        return { ...prev, schedule: nextSchedule };
      });
    },
    [pushUndo]
  );

  // Day Detail Modal handlers
  const handleNavigateDay = (nextDateStr: string) => {
    const dt = parseDate(nextDateStr);
    setDayModalDate(nextDateStr);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };

  const handleSaveDayRecord = (
    dateStr: string,
    record: DayRecord,
    options?: { silent?: boolean; skipUndo?: boolean }
  ) => {
    if (!options?.skipUndo) {
      pushUndo(stateRef.current.schedule);
    }
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      const isEmpty =
        record.shifts.length === 0 &&
        !record.note.trim() &&
        record.checklist.length === 0 &&
        (!record.dailyExtras || record.dailyExtras.length === 0) &&
        (record.reminder === undefined || record.reminder === 'default');
      if (isEmpty) {
        delete nextSchedule[dateStr];
      } else {
        nextSchedule[dateStr] = record;
      }
      return { ...prev, schedule: nextSchedule };
    });
    if (!options?.silent) {
      showToast('บันทึกข้อมูลวันเรียบร้อยแล้ว');
    }
  };

  const handleClearDay = (dateStr: string) => {
    pushUndo(state.schedule);
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      delete nextSchedule[dateStr];
      return { ...prev, schedule: nextSchedule };
    });
    showToast('ล้างรายการของวันนี้แล้ว');
  };

  // Pattern Repeater handler (supports multi-duration loops across month boundaries;
  // preserves notes, checklists, daily extra income, and per-day reminders)
  const handleApplyPattern = (
    patternIds: string[],
    startDay: number,
    duration: LoopDurationMode = 'endOfMonth'
  ) => {
    if (!patternIds.length) return;
    pushUndo(state.schedule);
    const dim = new Date(year, month + 1, 0).getDate();
    const totalDays =
      duration === '14days'
        ? 14
        : duration === '30days'
          ? 30
          : duration === '90days'
            ? 90
            : Math.max(0, dim - startDay + 1);
    if (totalDays <= 0) return;

    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      for (let i = 0; i < totalDays; i++) {
        const dt = new Date(year, month, startDay + i);
        const ds = toDateStr(dt.getFullYear(), dt.getMonth(), dt.getDate());
        const existing = getDayRecord(nextSchedule, ds);
        const presetId = patternIds[i % patternIds.length];
        const shift = makeShiftFromPreset(prev.presets, presetId, prev.profile.ward);
        nextSchedule[ds] = {
          ...existing,
          shifts: [shift],
        };
      }
      return { ...prev, schedule: nextSchedule };
    });
    setPatternOpen(false);
    showToast(
      duration === 'endOfMonth'
        ? `วนลูปเวรตั้งแต่วันที่ ${startDay} จนถึงสิ้นเดือนแล้ว`
        : `วนลูปเวรอัตโนมัติ ${totalDays} วัน (เริ่ม ${startDay} ${THAI_MONTHS_SHORT[month]}) แล้ว`
    );
  };

  // Notification handlers
  const handleRequestNotification = async () => {
    const perm = await requestNotificationPermission();
    setNotifPerm(perm);
    const res = scheduleNextShiftNotification();
    setNotifStatusText(res.message || '');
    if (perm === 'granted') {
      showToast('เปิดการแจ้งเตือนก่อนขึ้นเวรแล้ว');
    } else if (perm === 'denied') {
      showToast('เบราว์เซอร์บล็อกการแจ้งเตือน กรุณาอนุญาตในการตั้งค่า');
    }
  };

  const handleTestNotification = async () => {
    const ok = await sendTestNotification();
    setNotifPerm(getNotificationPermission());
    showToast(ok ? 'ส่งการแจ้งเตือนทดสอบแล้ว' : 'ไม่สามารถส่งการแจ้งเตือนได้');
  };

  const handleInstallClick = async () => {
    const accepted = await promptInstallPWA();
    if (accepted) showToast('กำลังติดตั้ง PhayabanShift ลงอุปกรณ์ของคุณ');
  };

  // Settings handlers
  const handleUpdatePresetTime = (
    presetId: string,
    field: 'start' | 'end',
    value: string
  ) => {
    setState((prev) => {
      const oldPreset = prev.presets.find((p) => p.id === presetId);
      if (!oldPreset) return prev;
      const nextPreset: ShiftPreset = { ...oldPreset, [field]: value };
      return {
        ...prev,
        presets: prev.presets.map((p) => (p.id === presetId ? nextPreset : p)),
        schedule: propagatePresetToSchedule(prev.schedule, oldPreset, nextPreset),
      };
    });
  };

  const handleUpdatePreset = (
    presetId: string,
    patch: Partial<
      Pick<ShiftPreset, 'label' | 'short' | 'start' | 'end' | 'hasTime' | 'colorKey' | 'icon'>
    >
  ) => {
    setState((prev) => {
      const oldPreset = prev.presets.find((p) => p.id === presetId);
      if (!oldPreset) return prev;
      const nextHasTime = patch.hasTime !== undefined ? patch.hasTime : oldPreset.hasTime;
      const nextPreset: ShiftPreset = {
        ...oldPreset,
        ...patch,
        hasTime: nextHasTime,
        start: nextHasTime ? (patch.start ?? (oldPreset.start || '08:00')) : '',
        end: nextHasTime ? (patch.end ?? (oldPreset.end || '16:00')) : '',
      };
      return {
        ...prev,
        presets: prev.presets.map((p) => (p.id === presetId ? nextPreset : p)),
        schedule: propagatePresetToSchedule(prev.schedule, oldPreset, nextPreset),
      };
    });
  };

  const handleAddPreset = (
    label: string,
    short: string,
    start: string,
    end: string,
    rate?: CustomShiftRate,
    options?: { hasTime?: boolean; colorKey?: string; icon?: ShiftIconName }
  ) => {
    const id = `custom_${Date.now()}`;
    const hasTime = options?.hasTime !== false;
    const colorKey = options?.colorKey || 'custom';
    const icon = options?.icon || (hasTime ? 'star' : 'cup');
    setState((prev) => {
      const nextCustomShifts = { ...(prev.rates.customShifts || {}) };
      if (hasTime && rate && rate.amount > 0) {
        nextCustomShifts[id] = { amount: rate.amount, unit: rate.unit };
      }
      return {
        ...prev,
        presets: [
          ...prev.presets,
          {
            id,
            colorKey,
            icon,
            label,
            short,
            start: hasTime ? start : '',
            end: hasTime ? end : '',
            hasTime,
            builtin: false,
          },
        ],
        rates: {
          ...prev.rates,
          customShifts: nextCustomShifts,
        },
      };
    });
    showToast(`เพิ่มเวร "${label}" แล้ว`);
  };

  const handleDeletePreset = (presetId: string) => {
    if (state.presets.length <= 1) {
      showToast('ต้องมีประเภทเวรอย่างน้อย 1 รายการ');
      return;
    }
    const target = state.presets.find((p) => p.id === presetId);
    if (!target) return;
    if (
      !window.confirm(
        `ต้องการลบประเภทเวร "${target.label}" ออกจากรายการใช่หรือไม่?\n(สามารถกด "รีเซ็ตค่าเริ่มต้น" เพื่อคืนค่าได้ตลอดเวลา)`
      )
    ) {
      return;
    }
    setState((prev) => {
      const nextCustomShifts = { ...(prev.rates.customShifts || {}) };
      delete nextCustomShifts[presetId];
      return {
        ...prev,
        presets: prev.presets.filter((p) => p.id !== presetId),
        rates: {
          ...prev.rates,
          customShifts: nextCustomShifts,
        },
      };
    });
    if (activeBrush === presetId) setActiveBrush('select');
    showToast(`ลบเวร "${target.label}" แล้ว`);
  };

  const handleSyncPresetsToMonth = () => {
    const prefix = `${year}-${pad2(month + 1)}-`;
    pushUndo(state.schedule);
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      Object.keys(nextSchedule).forEach((ds) => {
        if (!ds.startsWith(prefix)) return;
        const rec = getDayRecord(nextSchedule, ds);
        nextSchedule[ds] = {
          ...rec,
          shifts: rec.shifts.map((s) => {
            const p = prev.presets.find((x) => x.id === s.type);
            if (!p) return s;
            return {
              ...s,
              label: p.label,
              short: p.short,
              colorKey: p.colorKey,
              icon: p.icon,
              hasTime: p.hasTime,
              start: p.hasTime ? p.start : '',
              end: p.hasTime ? p.end : '',
            };
          }),
        };
      });
      return { ...prev, schedule: nextSchedule };
    });
    showToast(`อัปเดตข้อมูลเวรเดิมในเดือน${THAI_MONTHS[month]}แล้ว`);
  };

  const handleResetPresets = () => {
    if (!window.confirm('รีเซ็ตประเภทเวรทั้งหมดกลับเป็นค่าเริ่มต้น?')) return;
    setState((prev) => ({
      ...prev,
      presets: DEFAULT_PRESETS.map((p) => ({ ...p })),
    }));
    showToast('รีเซ็ตเวลาเวรมาตรฐานเรียบร้อย');
  };

  const closeAdjustModal = useCallback(() => {
    setAdjustSession((prev) => {
      if (prev?.imageSrc?.startsWith('blob:')) {
        URL.revokeObjectURL(prev.imageSrc);
      }
      return null;
    });
  }, []);

  // Wallpaper Gallery (IndexedDB)
  const handleUploadWallpapers = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      showToast('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)');
      return;
    }
    if (list.length === 1) {
      const file = list[0];
      const objectUrl = URL.createObjectURL(file);
      setAdjustSession({
        mode: 'wallpaper',
        imageSrc: objectUrl,
        pendingFile: file,
        title: 'ปรับขนาดและตำแหน่งรูปพื้นหลัง',
        initialWallpaper: { fit: 'cover', scale: 100, posX: 50, posY: 50, rotation: 0 },
      });
      return;
    }
    let lastAddedId = '';
    for (const file of list) {
      try {
        const dataUrl = await compressBgImage(file);
        const item: MediaGalleryItem = {
          id: `bg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          createdAt: Date.now(),
        };
        await MediaDB.wallpapers.add(item);
        if (authUserRef.current) {
          uploadCloudMediaItem(authUserRef.current.id, 'wallpapers', item).catch(() => {});
        }
        lastAddedId = item.id;
      } catch {
        // Skip invalid image
      }
    }
    const updated = await MediaDB.wallpapers.getAll();
    setWallpaperGallery(updated);
    if (lastAddedId) {
      setState((prev) => ({
        ...prev,
        bg: {
          ...prev.bg,
          type: 'gallery',
          value: lastAddedId,
          fit: 'cover',
          scale: 100,
          posX: 50,
          posY: 50,
        },
      }));
      showToast(`เพิ่มรูปพื้นหลัง ${list.length} รูปแล้ว`);
    }
  };

  const handleOpenWallpaperAdjust = () => {
    const src = resolveBgImageSrc(state.bg, wallpaperGallery);
    if (!src) {
      showToast('กรุณาเลือกรูปพื้นหลังก่อนปรับขนาด');
      return;
    }
    setAdjustSession({
      mode: 'wallpaper',
      imageSrc: src,
      editingId: state.bg.type === 'gallery' ? state.bg.value : undefined,
      title: 'ปรับขนาดและตำแหน่งพื้นหลัง',
      initialWallpaper: {
        fit: state.bg.fit || 'cover',
        scale: state.bg.scale ?? 100,
        posX: state.bg.posX ?? 50,
        posY:
          state.bg.posY ??
          (state.bg.position === 'top' ? 0 : state.bg.position === 'bottom' ? 100 : 50),
        rotation: 0,
      },
    });
  };

  const handleDeleteWallpaper = async (id: string) => {
    await MediaDB.wallpapers.remove(id);
    if (authUserRef.current) {
      deleteCloudMediaItem(authUserRef.current.id, 'wallpapers', id).catch(() => {});
    }
    const updated = await MediaDB.wallpapers.getAll();
    setWallpaperGallery(updated);
    setState((prev) =>
      prev.bg.type === 'gallery' && prev.bg.value === id
        ? { ...prev, bg: { ...prev.bg, type: 'none', value: '' } }
        : prev
    );
    showToast('ลบรูปพื้นหลังแล้ว');
  };

  // Avatar Gallery (IndexedDB)
  const handleUploadAvatars = async (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (!list.length) {
      showToast('กรุณาเลือกไฟล์รูปภาพ (JPG, PNG, WebP)');
      return;
    }
    if (list.length === 1) {
      try {
        const originalDataUrl = await compressOriginalAvatar(list[0]);
        setAdjustSession({
          mode: 'avatar',
          imageSrc: originalDataUrl,
          pendingFile: list[0],
          title: 'ปรับขนาดและตำแหน่งรูปโปรไฟล์',
          initialAvatar: { scale: 1, offsetX: 0, offsetY: 0, rotation: 0 },
        });
      } catch {
        showToast('ไม่สามารถเปิดไฟล์รูปภาพได้');
      }
      return;
    }
    let lastAddedId = '';
    for (const file of list) {
      try {
        const [dataUrl, originalDataUrl] = await Promise.all([
          cropAvatarFile(file),
          compressOriginalAvatar(file),
        ]);
        const item: MediaGalleryItem = {
          id: `av_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          originalDataUrl,
          adjust: { scale: 1, offsetX: 0, offsetY: 0, rotation: 0 },
          createdAt: Date.now(),
        };
        await MediaDB.avatars.add(item);
        if (authUserRef.current) {
          uploadCloudMediaItem(authUserRef.current.id, 'avatars', item).catch(() => {});
        }
        lastAddedId = item.id;
      } catch {
        // Skip invalid image
      }
    }
    const updated = await MediaDB.avatars.getAll();
    setAvatarGallery(updated);
    if (lastAddedId) {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, avatar: { type: 'gallery', value: lastAddedId } },
      }));
      showToast(`อัปโหลดรูปโปรไฟล์ ${list.length} รูปแล้ว`);
    }
  };

  const handleOpenAvatarAdjust = () => {
    if (state.profile.avatar?.type !== 'gallery' || !state.profile.avatar.value) {
      showToast('สามารถปรับขนาดได้กับรูปโปรไฟล์ที่อัปโหลดเอง');
      return;
    }
    const found = avatarGallery.find((x) => x.id === state.profile.avatar.value);
    if (!found) return;
    setAdjustSession({
      mode: 'avatar',
      imageSrc: found.originalDataUrl || found.dataUrl,
      editingId: found.id,
      title: 'ปรับขนาดรูปโปรไฟล์',
      initialAvatar: found.adjust || { scale: 1, offsetX: 0, offsetY: 0, rotation: 0 },
    });
  };

  const handleSaveWallpaperAdjust = async (res: WallpaperAdjustResult) => {
    if (!adjustSession) return;
    try {
      const nextPos: BgConfig['position'] =
        res.posY <= 25 ? 'top' : res.posY >= 75 ? 'bottom' : 'center';

      if (adjustSession.pendingFile) {
        const dataUrl = await compressBgImage(adjustSession.pendingFile, res.rotation);
        const item: MediaGalleryItem = {
          id: `bg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          createdAt: Date.now(),
        };
        await MediaDB.wallpapers.add(item);
        if (authUserRef.current) {
          uploadCloudMediaItem(authUserRef.current.id, 'wallpapers', item).catch(() => {});
        }
        const updated = await MediaDB.wallpapers.getAll();
        setWallpaperGallery(updated);
        setState((prev) => ({
          ...prev,
          bg: {
            ...prev.bg,
            type: 'gallery',
            value: item.id,
            position: nextPos,
            fit: res.fit,
            scale: res.scale,
            posX: res.posX,
            posY: res.posY,
          },
        }));
        showToast('บันทึกรูปพื้นหลังและขนาดเรียบร้อย');
      } else {
        if (adjustSession.editingId && res.rotation !== 0) {
          const existing = wallpaperGallery.find((x) => x.id === adjustSession.editingId);
          if (existing) {
            const resp = await fetch(existing.dataUrl);
            const blob = await resp.blob();
            const file = new File([blob], 'wallpaper.jpg', { type: blob.type || 'image/jpeg' });
            const rotatedUrl = await compressBgImage(file, res.rotation);
            await MediaDB.wallpapers.add({ ...existing, dataUrl: rotatedUrl });
            setWallpaperGallery(await MediaDB.wallpapers.getAll());
          }
        }
        setState((prev) => ({
          ...prev,
          bg: {
            ...prev.bg,
            position: nextPos,
            fit: res.fit,
            scale: res.scale,
            posX: res.posX,
            posY: res.posY,
          },
        }));
        showToast('บันทึกขนาดและตำแหน่งพื้นหลังแล้ว');
      }
    } catch {
      showToast('ไม่สามารถบันทึกรูปพื้นหลังได้');
    } finally {
      closeAdjustModal();
    }
  };

  const handleSaveAvatarAdjust = async (res: AvatarAdjustState) => {
    if (!adjustSession) return;
    try {
      const rootBg =
        typeof window !== 'undefined'
          ? getComputedStyle(document.documentElement).getPropertyValue('--accent-soft').trim() ||
            '#fce8ec'
          : '#fce8ec';
      const dataUrl = await renderAdjustedAvatar(adjustSession.imageSrc, res, rootBg);
      const existing = adjustSession.editingId
        ? avatarGallery.find((x) => x.id === adjustSession.editingId)
        : undefined;
      const item: MediaGalleryItem = {
        id: existing ? existing.id : `av_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        dataUrl,
        originalDataUrl: existing ? existing.originalDataUrl || adjustSession.imageSrc : adjustSession.imageSrc,
        adjust: res,
        createdAt: existing ? existing.createdAt : Date.now(),
      };
      await MediaDB.avatars.add(item);
      if (authUserRef.current) {
        uploadCloudMediaItem(authUserRef.current.id, 'avatars', item).catch(() => {});
      }
      const updated = await MediaDB.avatars.getAll();
      setAvatarGallery(updated);
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, avatar: { type: 'gallery', value: item.id } },
      }));
      showToast('บันทึกรูปโปรไฟล์เรียบร้อย');
    } catch {
      showToast('ไม่สามารถบันทึกรูปโปรไฟล์ได้');
    } finally {
      closeAdjustModal();
    }
  };

  const handleDeleteAvatar = async (id: string) => {
    await MediaDB.avatars.remove(id);
    if (authUserRef.current) {
      deleteCloudMediaItem(authUserRef.current.id, 'avatars', id).catch(() => {});
    }
    const updated = await MediaDB.avatars.getAll();
    setAvatarGallery(updated);
    setState((prev) =>
      prev.profile.avatar?.type === 'gallery' && prev.profile.avatar?.value === id
        ? {
            ...prev,
            profile: { ...prev.profile, avatar: { type: 'preset', value: 'kitty' } },
          }
        : prev
    );
    showToast('ลบรูปโปรไฟล์แล้ว');
  };

  // External Calendar Sync (.ics)
  const handleExportIcsMonth = () => {
    const prefix = `${year}-${pad2(month + 1)}-`;
    const res = exportIcs({
      schedule: state.schedule,
      profile: state.profile,
      defaultAlarmOffset: state.alarmOffset,
      filterPrefix: prefix,
      filename: `nurseshift-${year + 543}-${pad2(month + 1)}.ics`,
    });
    showToast(
      res.ok
        ? `ส่งออกปฏิทิน .ics เดือน${THAI_MONTHS[month]} (${res.eventCount} รายการ)`
        : res.error || 'ไม่มีรายการเวรในเดือนนี้'
    );
  };

  const handleExportIcsYear = () => {
    const res = exportIcs({
      schedule: state.schedule,
      profile: state.profile,
      defaultAlarmOffset: state.alarmOffset,
      filterPrefix: `${year}-`,
      filename: `nurseshift-${year + 543}.ics`,
    });
    showToast(
      res.ok
        ? `ส่งออกปฏิทิน .ics ปี พ.ศ. ${year + 543} (${res.eventCount} รายการ)`
        : res.error || 'ไม่มีรายการเวรในปีนี้'
    );
  };

  const handleImportIcs = async (file: File) => {
    const res = await parseIcsFile(file, state.presets);
    if (!res.ok || !res.items?.length) {
      showToast(res.error || 'ไม่พบรายการเวรในไฟล์ .ics');
      return;
    }
    pushUndo(state.schedule);
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      res.items!.forEach(({ dateStr, shift, note }) => {
        const rec = getDayRecord(nextSchedule, dateStr);
        nextSchedule[dateStr] = {
          ...rec,
          shifts: [...rec.shifts, shift],
          note: rec.note || note,
        };
      });
      return { ...prev, schedule: nextSchedule };
    });
    showToast(`นำเข้าตารางเวรจาก .ics สำเร็จ ${res.items.length} รายการ`);
  };

  // JSON Backup & Restore
  const handleExportBackup = () => {
    const res = exportBackupJson(state);
    setBackupStatus({
      text: `ดาวน์โหลดไฟล์ ${res.filename} เรียบร้อยแล้ว`,
      tone: 'ok',
    });
    showToast('สำรองข้อมูลเรียบร้อย');
  };

  const handleImportBackup = async (file: File) => {
    const res = await parseBackupFile(file);
    if (!res.ok || !res.data) {
      setBackupStatus({ text: res.error || 'ไม่สามารถกู้คืนไฟล์ได้', tone: 'err' });
      showToast(res.error || 'ไฟล์สำรองไม่ถูกต้อง');
      return;
    }
    pushUndo(state.schedule);
    const d = res.data;
    setState((prev) => ({
      ...prev,
      profile: d.profile
        ? {
            ...prev.profile,
            ...d.profile,
            avatar: sanitizeAvatar(d.profile.avatar, avatarGallery),
          }
        : prev.profile,
      schedule: d.schedule || prev.schedule,
      rates: d.rates ? { ...prev.rates, ...d.rates } : prev.rates,
      alarmOffset: d.alarmOffset !== undefined ? Number(d.alarmOffset) || 0 : prev.alarmOffset,
      hideIncome: d.hideIncome !== undefined ? Boolean(d.hideIncome) : prev.hideIncome,
      presets: Array.isArray(d.presets) && d.presets.length ? d.presets : prev.presets,
      bg: d.bg ? { ...prev.bg, ...d.bg } : prev.bg,
    }));
    setBackupStatus({ text: 'กู้คืนข้อมูลจากไฟล์สำรองเรียบร้อยแล้ว', tone: 'ok' });
    showToast('กู้คืนข้อมูลสำเร็จ');
  };

  const isFullWidthView = view === 'agenda' || view === 'annual' || view === 'settings';

  const handleExportCsvClick = () => {
    exportCsv(year, month, state.schedule);
    showToast(`ส่งออกไฟล์ CSV เดือน${THAI_MONTHS[month]}แล้ว`);
  };

  return (
    <MotionConfig reducedMotion="user">
      {showSplash && (
        <LoadingSplash
          appReady={appReady}
          profileAvatar={state.profile.avatar}
          avatarGallery={avatarGallery}
          onDone={() => setShowSplash(false)}
        />
      )}
      <div className="app-shell">
      <HeaderNav
        view={view}
        onViewChange={(nextView) => {
          if (nextView === 'settings' && view === 'settings') {
            setSettingsResetKey((k) => k + 1);
          }
          setView(nextView);
        }}
        profile={state.profile}
        avatarGallery={avatarGallery}
        theme={theme}
        onThemeChange={setTheme}
        isOnline={online}
        installReady={installReady}
        onInstallClick={handleInstallClick}
        canUndo={undoStack.length > 0}
        onUndo={handleUndo}
        onOpenPattern={() => setPatternOpen(true)}
        onGoToday={handleGoToday}
        onClearMonth={handleClearMonth}
        onExportCsv={handleExportCsvClick}
        onPrint={() => window.print()}
        cloudEnabled={isCloudEnabled}
        authEmail={authUser?.email ?? null}
        syncStatus={syncStatus}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <main className={`main-layout${isFullWidthView ? ' full-mode' : ''}`}>
        {view === 'calendar' && (
          <React.Fragment key="view-calendar">
            <div className="primary-col view-enter">
              <CalendarView
                year={year}
                month={month}
                monthDir={monthDir}
                schedule={state.schedule}
                presets={state.presets}
                stats={monthStats}
                bg={state.bg}
                wallpaperGallery={wallpaperGallery}
                activeBrush={activeBrush}
                onBrushChange={setActiveBrush}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onGoToday={handleGoToday}
                onClearMonth={handleClearMonth}
                onOpenDay={(ds) => setDayModalDate(ds)}
                onPaintDay={handlePaintDay}
              />
            </div>

            <div className="side-col view-enter">
              <SidePanel
                year={year}
                month={month}
                profile={state.profile}
                avatarGallery={avatarGallery}
                schedule={state.schedule}
                stats={monthStats}
                rates={state.rates}
                alarmOffset={state.alarmOffset}
                hideIncome={state.hideIncome}
                notifPermission={notifPerm}
                notifStatusText={notifStatusText}
                onAlarmOffsetChange={(minutes) =>
                  setState((prev) => ({ ...prev, alarmOffset: minutes }))
                }
                onToggleHideIncome={() =>
                  setState((prev) => ({ ...prev, hideIncome: !prev.hideIncome }))
                }
                onRequestNotification={handleRequestNotification}
                onTestNotification={handleTestNotification}
                onOpenDay={(ds) => setDayModalDate(ds)}
                onOpenIncomeView={() => setView('agenda')}
              />
            </div>
          </React.Fragment>
        )}

        {view === 'agenda' && (
          <div key="view-agenda" className="view-enter" style={{ width: '100%' }}>
            <AgendaView
              year={year}
              month={month}
              monthDir={monthDir}
              schedule={state.schedule}
              stats={monthStats}
              rates={state.rates}
              hideIncome={state.hideIncome}
              bg={state.bg}
              wallpaperGallery={wallpaperGallery}
              onToggleHideIncome={() =>
                setState((prev) => ({ ...prev, hideIncome: !prev.hideIncome }))
              }
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onGoToday={handleGoToday}
              onClearMonth={handleClearMonth}
              onOpenDay={(ds) => setDayModalDate(ds)}
            />
          </div>
        )}

        {view === 'annual' && (
          <div key="view-annual" className="view-enter" style={{ width: '100%' }}>
            <AnnualView
            year={annualYear}
            onYearChange={setAnnualYear}
            schedule={state.schedule}
            rates={state.rates}
            hideIncome={state.hideIncome}
            onToggleHideIncome={() =>
              setState((prev) => ({ ...prev, hideIncome: !prev.hideIncome }))
            }
            onJumpToMonth={(targetYear, targetMonth) => {
              setYear(targetYear);
              setMonth(targetMonth);
              setMonthDir('none');
              setView('calendar');
            }}
          />
          </div>
        )}

        {view === 'settings' && (
          <div key="view-settings" className="view-enter" style={{ width: '100%' }}>
            <SettingsView
            year={year}
            month={month}
            resetSubViewSignal={settingsResetKey}
            theme={theme}
            onThemeChange={setTheme}
            presets={state.presets}
            onUpdatePresetTime={handleUpdatePresetTime}
            onUpdatePreset={handleUpdatePreset}
            onAddPreset={handleAddPreset}
            onDeletePreset={handleDeletePreset}
            onSyncPresetsToMonth={handleSyncPresetsToMonth}
            onResetPresets={handleResetPresets}
            bg={state.bg}
            wallpaperGallery={wallpaperGallery}
            onBgChange={(next: BgConfig) =>
              setState((prev) => ({ ...prev, bg: next }))
            }
            onUploadWallpapers={handleUploadWallpapers}
            onAdjustWallpaper={handleOpenWallpaperAdjust}
            onDeleteWallpaper={handleDeleteWallpaper}
            profile={state.profile}
            avatarGallery={avatarGallery}
            onProfileChange={(next: UserProfile) =>
              setState((prev) => ({ ...prev, profile: next }))
            }
            onUploadAvatars={handleUploadAvatars}
            onAdjustAvatar={handleOpenAvatarAdjust}
            onDeleteAvatar={handleDeleteAvatar}
            rates={state.rates}
            onRatesChange={(next: PayRates) =>
              setState((prev) => ({ ...prev, rates: next }))
            }
            alarmOffset={state.alarmOffset}
            notifPermission={notifPerm}
            notifStatusText={notifStatusText}
            onAlarmOffsetChange={(minutes) =>
              setState((prev) => ({ ...prev, alarmOffset: minutes }))
            }
            onRequestNotification={handleRequestNotification}
            onTestNotification={handleTestNotification}
            onExportCsv={handleExportCsvClick}
            onExportIcsMonth={handleExportIcsMonth}
            onExportIcsYear={handleExportIcsYear}
            onImportIcs={handleImportIcs}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            backupStatus={backupStatus}
            cloudEnabled={isCloudEnabled}
            authEmail={authUser?.email ?? null}
            syncStatus={syncStatus}
            lastSyncedAt={lastSyncedAt}
            onOpenAuth={() => setAuthModalOpen(true)}
            onManualSync={handleManualSync}
            onSignOut={handleSignOut}
          />
          </div>
        )}
      </main>

      {/* Day Detail Modal */}
      <DayDetailModal
        isOpen={Boolean(dayModalDate)}
        dateStr={dayModalDate}
        record={
          dayModalDate
            ? getDayRecord(state.schedule, dayModalDate)
            : { shifts: [], note: '', checklist: [], reminder: 'default', dailyExtras: [] }
        }
        presets={state.presets}
        defaultWard={state.profile.ward}
        defaultAlarmOffset={state.alarmOffset}
        onClose={() => setDayModalDate(null)}
        onNavigateDay={handleNavigateDay}
        onSave={handleSaveDayRecord}
        onClearDay={handleClearDay}
        onOpenSettings={() => {
          setDayModalDate(null);
          setView('settings');
        }}
        onToast={showToast}
      />

      {/* Pattern Repeater Modal */}
      <PatternModal
        isOpen={patternOpen}
        year={year}
        month={month}
        presets={state.presets}
        onClose={() => setPatternOpen(false)}
        onApply={handleApplyPattern}
      />

      {/* Image Resize / Crop / Zoom Modal */}
      <ImageAdjustModal
        isOpen={Boolean(adjustSession)}
        mode={adjustSession?.mode || 'wallpaper'}
        imageSrc={adjustSession?.imageSrc || ''}
        title={adjustSession?.title}
        initialWallpaper={adjustSession?.initialWallpaper}
        initialAvatar={adjustSession?.initialAvatar}
        onClose={closeAdjustModal}
        onSaveWallpaper={handleSaveWallpaperAdjust}
        onSaveAvatar={handleSaveAvatarAdjust}
      />

      {/* Cloud Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(msg) => showToast(msg)}
      />

      {/* Cloud Sync Conflict Resolution Modal */}
      <SyncConflictModal
        isOpen={Boolean(syncConflict)}
        localDaysCount={countScheduleDays(state.schedule)}
        cloudDaysCount={syncConflict ? countScheduleDays(syncConflict.cloud.appState.schedule) : 0}
        cloudUpdatedAt={syncConflict?.cloud.clientUpdatedAt || syncConflict?.cloud.updatedAt || 0}
        busy={syncConflictBusy}
        onResolve={handleResolveSyncConflict}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div key={toastMsg} className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
    </MotionConfig>
  );
}
