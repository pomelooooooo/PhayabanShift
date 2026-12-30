export type ViewMode = 'calendar' | 'agenda' | 'annual' | 'settings';

export type ShiftColorKey = 'morning' | 'afternoon' | 'night' | 'ot' | 'off' | 'leave' | 'custom';

export type ShiftIconName = 'sun' | 'cloudSun' | 'moon' | 'sparkle' | 'cup' | 'flower' | 'star' | string;

export interface ShiftItem {
  type: string;
  colorKey?: string;
  icon?: ShiftIconName;
  label: string;
  short: string;
  start: string;
  end: string;
  hasTime?: boolean;
  ward?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export type DayReminderValue = 'default' | number;

export interface DailyExtraItem {
  id: string;
  label: string;
  amount: number;
}

export type LoopDurationMode = 'endOfMonth' | '14days' | '30days' | '90days';

export interface DayRecord {
  shifts: ShiftItem[];
  note: string;
  checklist: ChecklistItem[];
  reminder?: DayReminderValue;
  dailyExtras?: DailyExtraItem[];
}

export type ScheduleMap = Record<string, DayRecord>;

export interface ShiftPreset {
  id: string;
  colorKey: string;
  icon: ShiftIconName;
  label: string;
  short: string;
  start: string;
  end: string;
  hasTime: boolean;
  builtin?: boolean;
}

export type RateUnit = 'shift' | 'hour';

export interface CustomShiftRate {
  amount: number;
  unit: RateUnit;
}

export interface ExtraPayItem {
  id: string;
  label: string;
  amount: number;
  kind: 'income' | 'deduction';
  enabled: boolean;
}

export interface PayRates {
  baseSalary: number;
  fixedAllowance: number;
  morning?: number;
  afternoon: number;
  night: number;
  ot: number;
  otUnit?: RateUnit;
  customShifts?: Record<string, CustomShiftRate>;
  extraItems?: ExtraPayItem[];
}

export interface AvatarConfig {
  type: 'preset' | 'gallery' | 'custom';
  value: string;
}

export interface UserProfile {
  name: string;
  ward: string;
  position?: string;
  avatar: AvatarConfig;
}

export type BgPosition = 'top' | 'center' | 'bottom';

export type BgFitMode = 'cover' | 'contain';

export interface BgConfig {
  type: 'none' | 'preset' | 'gallery' | 'image';
  value: string;
  position: BgPosition;
  opacity: number;
  blur: number;
  fit?: BgFitMode;
  scale?: number; // 40 - 250 (%)
  posX?: number;  // 0 - 100 (%)
  posY?: number;  // 0 - 100 (%)
}

export type ThemePresetId = 'peach' | 'sakura' | 'matcha' | 'lilac' | 'sky' | 'butter' | 'custom';

export interface ThemeConfig {
  preset: ThemePresetId;
  custom: string;
  mode: 'light' | 'dark';
}

export interface AvatarAdjustState {
  scale: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
}

export interface MediaGalleryItem {
  id: string;
  dataUrl: string;
  originalDataUrl?: string;
  adjust?: AvatarAdjustState;
  createdAt: number;
}

export interface AppState {
  profile: UserProfile;
  schedule: ScheduleMap;
  rates: PayRates;
  alarmOffset: number;
  hideIncome: boolean;
  presets: ShiftPreset[];
  bg: BgConfig;
}

export interface FatigueWarningItem {
  dateStr: string;
  day: number;
  text: string;
}

export interface MonthStats {
  m: number;
  a: number;
  n: number;
  ot: number;
  off: number;
  offOnly: number;
  leave: number;
  hrs: number;
  otHrs: number;
  payBase: number;
  payMorning: number;
  payCustomShifts: number;
  payShift: number;
  payOT: number;
  payDailyExtra: number;
  payExtraIncome: number;
  payDeduction: number;
  payTotal: number;
  warnDates: Set<string>;
  warnMsgs: string[];
  warnItems: FatigueWarningItem[];
}

export interface AnnualMonthRow {
  monthIndex: number;
  name: string;
  short: string;
  morning: number;
  afternoon: number;
  night: number;
  ot: number;
  offLeave: number;
  workShifts: number;
  hrs: number;
  otHrs: number;
  payBase: number;
  payShift: number;
  payOT: number;
  payDailyExtra: number;
  payExtraIncome: number;
  payDeduction: number;
  payTotal: number;
  payGrand: number;
  warns: number;
}

export interface AnnualStats {
  year: number;
  beYear: number;
  months: AnnualMonthRow[];
  activeMonths: number;
  baseCountedMonths: number;
  monthlyBaseFixed: number;
  totalMorning: number;
  totalAfternoon: number;
  totalNight: number;
  totalOT: number;
  totalOffLeave: number;
  totalWorkShifts: number;
  totalHrs: number;
  totalOtHrs: number;
  totalPayBase: number;
  totalPayShift: number;
  totalPayOT: number;
  totalPayDailyExtra: number;
  totalPayExtraIncome: number;
  totalPayDeduction: number;
  totalPay: number;
  totalGrandPay: number;
  totalWarns: number;
  busiestMonth: AnnualMonthRow | null;
}

export interface UpcomingShiftInfo {
  offset: number;
  dt: Date;
  dateStr: string;
  shift: ShiftItem;
}

export interface ParsedIcsItem {
  dateStr: string;
  shift: ShiftItem;
  note: string;
}

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}
