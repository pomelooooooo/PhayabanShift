const NOTIFIED_STORAGE_KEY = 'nurseshift_notified_keys_v1';
const CHECK_INTERVAL_MS = 60 * 1000;
const MAX_TIMEOUT_MS = 2147483647;

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NextShiftPayload {
  dateStr: string;
  start: string;
  label: string;
  ward?: string;
}

export interface ScheduleNotificationResult {
  scheduled: boolean;
  triggerAt?: Date;
  message: string;
}

export interface RegisterPWAOptions {
  getNextShift: () => NextShiftPayload | null;
  getAlarmOffset: () => number;
  onStatusChange?: (online: boolean) => void;
  onInstallReady?: (ready: boolean) => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let initialized = false;
let swRegistration: ServiceWorkerRegistration | null = null;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let scheduledTimerId: ReturnType<typeof setTimeout> | null = null;
let periodicIntervalId: ReturnType<typeof setInterval> | null = null;

const callbacks: {
  getNextShift: (() => NextShiftPayload | null) | null;
  getAlarmOffset: (() => number) | null;
  onStatusChange: ((online: boolean) => void) | null;
  onInstallReady: ((ready: boolean) => void) | null;
} = {
  getNextShift: null,
  getAlarmOffset: null,
  onStatusChange: null,
  onInstallReady: null,
};

export function isOnline(): boolean {
  return typeof navigator !== 'undefined' ? Boolean(navigator.onLine) : true;
}

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as NotificationPermissionState;
}

export function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof Notification === 'undefined') {
    return Promise.resolve('unsupported');
  }
  try {
    const result = Notification.requestPermission();
    const promise: Promise<NotificationPermission> =
      result && typeof result.then === 'function'
        ? result
        : new Promise((resolve) => Notification.requestPermission(resolve));

    return promise
      .then((permission) => {
        if (permission === 'granted') {
          scheduleNextShiftNotification();
        }
        return permission as NotificationPermissionState;
      })
      .catch(() => (Notification.permission as NotificationPermissionState) || 'default');
  } catch {
    return Promise.resolve('denied');
  }
}

function loadNotifiedKeys(): Record<string, number> {
  try {
    const raw = localStorage.getItem(NOTIFIED_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function markNotified(key: string): void {
  try {
    const map = loadNotifiedKeys();
    const now = Date.now();
    map[key] = now;
    const cutoff = now - 7 * 24 * 60 * 60 * 1000;
    Object.keys(map).forEach((k) => {
      if (map[k] < cutoff) delete map[k];
    });
    localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

function hasBeenNotified(key: string): boolean {
  const map = loadNotifiedKeys();
  return Boolean(map[key]);
}

function parseShiftDate(dateStr: string, startTime: string): Date | null {
  if (!dateStr || !startTime) return null;
  const dateParts = String(dateStr).split('-').map(Number);
  const timeParts = String(startTime).split(':').map(Number);
  if (dateParts.length !== 3 || timeParts.length < 2) return null;

  const [year, month, day] = dateParts;
  const [hour, minute] = timeParts;
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hour) ||
    !Number.isFinite(minute)
  ) {
    return null;
  }

  const dt = new Date(year, month - 1, day, hour, minute, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatTimeHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatOffsetLabel(offsetMin: number): string {
  if (offsetMin >= 60 && offsetMin % 60 === 0) {
    return `${offsetMin / 60} ชม.`;
  }
  if (offsetMin === 90) {
    return '1.5 ชม.';
  }
  return `${offsetMin} นาที`;
}

function showNotification(
  title: string,
  options?: NotificationOptions & { renotify?: boolean; vibrate?: number[] }
): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') {
    return Promise.resolve(false);
  }

  const notifOptions: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
    icon: './icons/icon-192.png?v=7',
    badge: './icons/icon-192.png?v=7',
    vibrate: [180, 90, 180],
    data: { url: './' },
    ...(options || {}),
  };

  const tryServiceWorker = (): Promise<boolean> => {
    if (swRegistration && typeof swRegistration.showNotification === 'function') {
      return swRegistration.showNotification(title, notifOptions).then(() => true);
    }
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      return navigator.serviceWorker.ready
        .then((reg) => {
          swRegistration = reg;
          if (reg && typeof reg.showNotification === 'function') {
            return reg.showNotification(title, notifOptions).then(() => true);
          }
          return false;
        })
        .catch(() => false);
    }
    return Promise.resolve(false);
  };

  return tryServiceWorker().then((shownViaSw) => {
    if (shownViaSw) return true;
    try {
      const n = new Notification(title, notifOptions);
      n.onclick = () => {
        try {
          window.focus();
        } catch {
          // Ignore focus errors
        }
        n.close();
      };
      return true;
    } catch {
      return false;
    }
  });
}

function fireShiftNotification(shift: NextShiftPayload, offsetMin: number, key: string): void {
  if (hasBeenNotified(key)) return;
  markNotified(key);

  const wardText = shift.ward ? ` · วอร์ด ${shift.ward}` : '';
  const title = `PhayabanShift — เตรียมตัวขึ้นเวร${shift.label || ''}`;
  const body = `เวร${shift.label || ''} เริ่ม ${shift.start} น.${wardText} (แจ้งเตือนล่วงหน้า ${formatOffsetLabel(offsetMin)})`;

  void showNotification(title, {
    body,
    tag: `nurseshift-${shift.dateStr}-${shift.start}`,
    renotify: true,
  });
}

function clearScheduledTimer(): void {
  if (scheduledTimerId !== null) {
    clearTimeout(scheduledTimerId);
    scheduledTimerId = null;
  }
}

export function scheduleNextShiftNotification(): ScheduleNotificationResult {
  clearScheduledTimer();

  if (typeof callbacks.getNextShift !== 'function') {
    return { scheduled: false, message: 'ยังไม่ได้เชื่อมต่อข้อมูลตารางเวร' };
  }

  const offsetRaw = typeof callbacks.getAlarmOffset === 'function' ? callbacks.getAlarmOffset() : 0;
  const offsetMin = Number(offsetRaw);

  if (!Number.isFinite(offsetMin) || offsetMin <= 0) {
    return { scheduled: false, message: 'ปิดการแจ้งเตือนไว้' };
  }

  const shift = callbacks.getNextShift();
  if (!shift || !shift.dateStr || !shift.start) {
    return { scheduled: false, message: 'ยังไม่มีเวรถัดไปที่ต้องแจ้งเตือน' };
  }

  const shiftDate = parseShiftDate(shift.dateStr, shift.start);
  if (!shiftDate) {
    return { scheduled: false, message: 'รูปแบบวันเวลาเวรไม่ถูกต้อง' };
  }

  const triggerAt = new Date(shiftDate.getTime() - offsetMin * 60 * 1000);
  const permission = getNotificationPermission();

  if (permission === 'unsupported') {
    return { scheduled: false, triggerAt, message: 'เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน' };
  }
  if (permission !== 'granted') {
    return { scheduled: false, triggerAt, message: 'ยังไม่ได้อนุญาตการแจ้งเตือน' };
  }

  const key = `${shift.dateStr}|${shift.start}|${offsetMin}`;
  const now = Date.now();
  const delay = triggerAt.getTime() - now;

  if (now >= shiftDate.getTime()) {
    return { scheduled: false, triggerAt, message: 'เลยเวลาขึ้นเวรแล้ว' };
  }

  if (delay <= 0) {
    if (!hasBeenNotified(key)) {
      fireShiftNotification(shift, offsetMin, key);
    }
    return {
      scheduled: true,
      triggerAt,
      message: `แจ้งเตือนเวร${shift.label || ''} แล้ว (${formatTimeHHMM(triggerAt)} น.)`,
    };
  }

  const waitMs = Math.min(delay, MAX_TIMEOUT_MS);
  scheduledTimerId = setTimeout(() => {
    scheduledTimerId = null;
    if (Date.now() >= triggerAt.getTime() - 1000) {
      fireShiftNotification(shift, offsetMin, key);
    } else {
      scheduleNextShiftNotification();
    }
  }, waitMs);

  return {
    scheduled: true,
    triggerAt,
    message: `ตั้งเตือนเวร${shift.label || ''} เวลา ${formatTimeHHMM(triggerAt)} น.`,
  };
}

export function sendTestNotification(): Promise<boolean> {
  const permission = getNotificationPermission();
  if (permission === 'unsupported') {
    return Promise.resolve(false);
  }

  const showTest = () =>
    showNotification('PhayabanShift — ทดสอบแจ้งเตือนเวร', {
      body: 'ระบบแจ้งเตือนพร้อมใช้งานแล้วค่ะ เตรียมตัวก่อนขึ้นเวรได้อย่างสบายใจ',
      tag: 'nurseshift-test-notification',
      renotify: true,
    });

  if (permission === 'granted') {
    return showTest();
  }

  return requestNotificationPermission().then((nextPerm) => {
    if (nextPerm === 'granted') {
      return showTest();
    }
    return false;
  });
}

export function promptInstallPWA(): Promise<boolean> {
  if (!deferredPrompt) {
    return Promise.resolve(false);
  }

  const promptEvent = deferredPrompt;
  deferredPrompt = null;

  if (typeof callbacks.onInstallReady === 'function') {
    callbacks.onInstallReady(false);
  }

  try {
    void promptEvent.prompt();
    return Promise.resolve(promptEvent.userChoice)
      .then((choice) => Boolean(choice && choice.outcome === 'accepted'))
      .catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}

function registerServiceWorker(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  const doRegister = () => {
    navigator.serviceWorker
      .register('./sw.js', { scope: './' })
      .then((reg) => {
        swRegistration = reg;
      })
      .catch(() => {
        // Ignore on unsupported origins
      });
  };

  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

export function registerPWA(options: RegisterPWAOptions): void {
  callbacks.getNextShift = options.getNextShift || null;
  callbacks.getAlarmOffset = options.getAlarmOffset || null;
  callbacks.onStatusChange = options.onStatusChange || null;
  callbacks.onInstallReady = options.onInstallReady || null;

  if (!initialized) {
    initialized = true;
    registerServiceWorker();

    window.addEventListener('online', () => {
      callbacks.onStatusChange?.(true);
    });

    window.addEventListener('offline', () => {
      callbacks.onStatusChange?.(false);
    });

    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      deferredPrompt = event as BeforeInstallPromptEvent;
      callbacks.onInstallReady?.(true);
    });

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      callbacks.onInstallReady?.(false);
    });

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          scheduleNextShiftNotification();
        }
      });
    }

    if (periodicIntervalId !== null) {
      clearInterval(periodicIntervalId);
    }
    periodicIntervalId = setInterval(() => {
      scheduleNextShiftNotification();
    }, CHECK_INTERVAL_MS);
  }

  callbacks.onStatusChange?.(isOnline());
  if (deferredPrompt) {
    callbacks.onInstallReady?.(true);
  }

  scheduleNextShiftNotification();
}
