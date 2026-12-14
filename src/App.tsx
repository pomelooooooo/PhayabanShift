import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import type {
  AppState,
  BgConfig,
  CustomShiftRate,
  DayRecord,
  MediaGalleryItem,
  PayRates,
  ScheduleMap,
  ThemeConfig,
  UserProfile,
  ViewMode,
} from './types';
import { applyThemeToDom, loadThemeConfig } from './data/themes';
import { cropAvatarFile, renderAdjustedAvatar } from './data/avatars';
import {
  compressBgImage,
  compressOriginalAvatar,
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
import type { AvatarAdjustState } from './types';

const MAX_UNDO = 30;

function cloneSchedule(schedule: ScheduleMap): ScheduleMap {
  return JSON.parse(JSON.stringify(schedule)) as ScheduleMap;
}

export default function App() {
  const now = new Date();
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [theme, setTheme] = useState<ThemeConfig>(() => loadThemeConfig());
  const [view, setView] = useState<ViewMode>('calendar');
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

  // Refs so PWA background scheduler always reads fresh state
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, 2600);
  }, []);

  // Apply theme to DOM whenever theme changes
  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Persist AppState to localStorage & refresh shift notification schedule
  useEffect(() => {
    saveAppState(state);
    const res = scheduleNextShiftNotification();
    setNotifStatusText(res.message || '');
  }, [state]);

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

  // Paint single day in brush mode
  const handlePaintDay = useCallback(
    (dateStr: string, brushId: string) => {
      pushUndo(stateRef.current.schedule);
      setState((prev) => {
        const nextSchedule = { ...prev.schedule };
        const existing = getDayRecord(nextSchedule, dateStr);
        if (brushId === 'erase') {
          if (existing.note || existing.checklist.length) {
            nextSchedule[dateStr] = { ...existing, shifts: [] };
          } else {
            delete nextSchedule[dateStr];
          }
        } else {
          const shift = makeShiftFromPreset(prev.presets, brushId, prev.profile.ward);
          nextSchedule[dateStr] = {
            ...existing,
            shifts: [shift],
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

  const handleSaveDayRecord = (dateStr: string, record: DayRecord) => {
    pushUndo(state.schedule);
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      const isEmpty =
        record.shifts.length === 0 &&
        !record.note.trim() &&
        record.checklist.length === 0 &&
        (record.reminder === undefined || record.reminder === 'default');
      if (isEmpty) {
        delete nextSchedule[dateStr];
      } else {
        nextSchedule[dateStr] = record;
      }
      return { ...prev, schedule: nextSchedule };
    });
    showToast('บันทึกข้อมูลวันเรียบร้อยแล้ว');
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

  // Pattern Repeater handler (preserves notes, checklists, and per-day reminders)
  const handleApplyPattern = (patternIds: string[], startDay: number) => {
    if (!patternIds.length) return;
    pushUndo(state.schedule);
    const dim = new Date(year, month + 1, 0).getDate();
    setState((prev) => {
      const nextSchedule = { ...prev.schedule };
      let idx = 0;
      for (let d = startDay; d <= dim; d++) {
        const ds = toDateStr(year, month, d);
        const existing = getDayRecord(nextSchedule, ds);
        const presetId = patternIds[idx % patternIds.length];
        const shift = makeShiftFromPreset(prev.presets, presetId, prev.profile.ward);
        nextSchedule[ds] = {
          ...existing,
          shifts: [shift],
        };
        idx++;
      }
      return { ...prev, schedule: nextSchedule };
    });
    setPatternOpen(false);
    showToast(`วนลูปเวรตั้งแต่วันที่ ${startDay} จนถึงสิ้นเดือนแล้ว`);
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
    setState((prev) => ({
      ...prev,
      presets: prev.presets.map((p) =>
        p.id === presetId ? { ...p, [field]: value } : p
      ),
    }));
  };

  const handleAddPreset = (
    label: string,
    short: string,
    start: string,
    end: string,
    rate?: CustomShiftRate
  ) => {
    const id = `custom_${Date.now()}`;
    setState((prev) => {
      const nextCustomShifts = { ...(prev.rates.customShifts || {}) };
      if (rate && rate.amount > 0) {
        nextCustomShifts[id] = { amount: rate.amount, unit: rate.unit };
      }
      return {
        ...prev,
        presets: [
          ...prev.presets,
          {
            id,
            colorKey: 'custom',
            icon: 'star',
            label,
            short,
            start,
            end,
            hasTime: true,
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
    showToast('ลบประเภทเวรแล้ว');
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
            if (!p || !p.hasTime) return s;
            return { ...s, start: p.start, end: p.end, label: p.label, short: p.short };
          }),
        };
      });
      return { ...prev, schedule: nextSchedule };
    });
    showToast(`อัปเดตเวลาเวรเดิมในเดือน${THAI_MONTHS[month]}แล้ว`);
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

  const isFullWidthView = view === 'annual' || view === 'settings';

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
        onViewChange={setView}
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
        onExportCsv={() => {
          exportCsv(year, month, state.schedule);
          showToast(`ส่งออกไฟล์ CSV เดือน${THAI_MONTHS[month]}แล้ว`);
        }}
        onPrint={() => window.print()}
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
              />
            </div>
          </React.Fragment>
        )}

        {view === 'agenda' && (
          <React.Fragment key="view-agenda">
            <div className="primary-col view-enter">
              <AgendaView
                year={year}
                month={month}
                monthDir={monthDir}
                schedule={state.schedule}
                stats={monthStats}
                bg={state.bg}
                wallpaperGallery={wallpaperGallery}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onGoToday={handleGoToday}
                onClearMonth={handleClearMonth}
                onOpenDay={(ds) => setDayModalDate(ds)}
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
              />
            </div>
          </React.Fragment>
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
            presets={state.presets}
            onUpdatePresetTime={handleUpdatePresetTime}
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
            onExportIcsMonth={handleExportIcsMonth}
            onExportIcsYear={handleExportIcsYear}
            onImportIcs={handleImportIcs}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            backupStatus={backupStatus}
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
            : { shifts: [], note: '', checklist: [], reminder: 'default' }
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
