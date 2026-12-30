import type {
  AnnualMonthRow,
  AnnualStats,
  DailyExtraItem,
  DayRecord,
  FatigueWarningItem,
  MonthStats,
  ParsedIcsItem,
  PayRates,
  ScheduleMap,
  ShiftItem,
  ShiftPreset,
  UpcomingShiftInfo,
  UserProfile,
} from '../types';

export const THAI_MONTHS: string[] = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export const THAI_MONTHS_SHORT: string[] = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

export const THAI_DAYS: string[] = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

export const DEFAULT_PRESETS: ShiftPreset[] = [
  { id: 'morning', colorKey: 'morning', icon: 'sun', label: 'เช้า', short: 'ช', start: '08:00', end: '16:00', hasTime: true, builtin: true },
  { id: 'afternoon', colorKey: 'afternoon', icon: 'cloudSun', label: 'บ่าย', short: 'บ', start: '16:00', end: '00:00', hasTime: true, builtin: true },
  { id: 'night', colorKey: 'night', icon: 'moon', label: 'ดึก', short: 'ด', start: '00:00', end: '08:00', hasTime: true, builtin: true },
  { id: 'ot', colorKey: 'ot', icon: 'sparkle', label: 'OT', short: 'OT', start: '16:00', end: '20:00', hasTime: true, builtin: true },
  { id: 'off', colorKey: 'off', icon: 'cup', label: 'หยุด', short: 'X', start: '', end: '', hasTime: false, builtin: true },
  { id: 'leave', colorKey: 'leave', icon: 'flower', label: 'ลา', short: 'ล', start: '', end: '', hasTime: false, builtin: true },
];

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export function toDateStr(y: number, m: number, d: number): string {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function calcShiftHours(s: Pick<ShiftItem, 'start' | 'end'> | null | undefined): number {
  if (!s || !s.start || !s.end) return 0;
  const [sh, sm] = String(s.start).split(':').map(Number);
  const [eh, em] = String(s.end).split(':').map(Number);
  if (Number.isNaN(sh) || Number.isNaN(eh)) return 0;
  const a = sh * 60 + (sm || 0);
  let b = eh * 60 + (em || 0);
  if (b <= a) b += 1440;
  return Math.round(((b - a) / 60) * 10) / 10;
}

export function calcDayHours(rec: Pick<DayRecord, 'shifts'> | null | undefined): number {
  if (!rec || !Array.isArray(rec.shifts)) return 0;
  return Math.round(rec.shifts.reduce((t, s) => t + calcShiftHours(s), 0) * 10) / 10;
}

export function fmtH(n: number): string {
  const val = Number(n) || 0;
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

export function fmtMoney(n: number): string {
  return '฿' + Math.round(Number(n) || 0).toLocaleString('th-TH');
}

export function getDayRecord(schedule: ScheduleMap, ds: string): DayRecord {
  const raw = schedule[ds];
  if (!raw || typeof raw !== 'object') {
    return { shifts: [], note: '', checklist: [], reminder: 'default', dailyExtras: [] };
  }
  const dailyExtras: DailyExtraItem[] = Array.isArray(raw.dailyExtras)
    ? raw.dailyExtras
        .filter((x) => x && typeof x === 'object' && String(x.label || '').trim())
        .map((x, i) => ({
          id: typeof x.id === 'string' && x.id ? x.id : `dex_${i}`,
          label: String(x.label || '').trim(),
          amount: Math.max(0, Number(x.amount) || 0),
        }))
    : [];
  return {
    shifts: Array.isArray(raw.shifts) ? raw.shifts : [],
    note: typeof raw.note === 'string' ? raw.note : '',
    checklist: Array.isArray(raw.checklist) ? raw.checklist : [],
    reminder: raw.reminder !== undefined ? raw.reminder : 'default',
    dailyExtras,
  };
}

export function calcDayDailyExtra(rec: Pick<DayRecord, 'dailyExtras'> | null | undefined): number {
  if (!rec || !Array.isArray(rec.dailyExtras)) return 0;
  return rec.dailyExtras.reduce((sum, item) => sum + Math.max(0, Number(item?.amount) || 0), 0);
}

export function calcDayEarnings(rec: DayRecord, rates: PayRates): number {
  const customRates = rates.customShifts || {};
  let total = calcDayDailyExtra(rec);
  for (const s of rec.shifts || []) {
    if (!s) continue;
    const sh = calcShiftHours(s);
    if (s.type === 'morning') total += Number(rates.morning) || 0;
    else if (s.type === 'afternoon') total += Number(rates.afternoon) || 0;
    else if (s.type === 'night') total += Number(rates.night) || 0;
    else if (s.type === 'ot') {
      const otRate = Number(rates.ot) || 0;
      total += rates.otUnit === 'shift' ? otRate : sh * otRate;
    } else if (s.type !== 'off' && s.type !== 'leave') {
      const cr = customRates[s.type];
      if (cr && (Number(cr.amount) || 0) > 0) {
        const amt = Number(cr.amount) || 0;
        total += cr.unit === 'hour' ? sh * amt : amt;
      }
    }
  }
  return Math.round(total);
}

export function makeShiftFromPreset(
  presets: ShiftPreset[],
  presetId: string,
  ward = ''
): ShiftItem {
  const p = presets.find((x) => x.id === presetId) || presets[0] || DEFAULT_PRESETS[0];
  return {
    type: p.id,
    colorKey: p.colorKey || 'custom',
    icon: p.icon || 'sparkle',
    label: p.label,
    short: p.short,
    start: p.hasTime ? p.start : '',
    end: p.hasTime ? p.end : '',
    hasTime: p.hasTime,
    ward: p.hasTime ? ward : '',
  };
}

export function computeMonthStats(
  year: number,
  month: number,
  schedule: ScheduleMap,
  rates: PayRates
): MonthStats {
  const dim = new Date(year, month + 1, 0).getDate();
  let m = 0;
  let a = 0;
  let n = 0;
  let ot = 0;
  let otOnlyCount = 0;
  let off = 0;
  let offOnly = 0;
  let leave = 0;
  let hrs = 0;
  let otHrs = 0;
  let payCustomShifts = 0;
  let payDailyExtra = 0;
  const warnDates = new Set<string>();
  const warnMsgs: string[] = [];
  const warnItems: FatigueWarningItem[] = [];
  const customRates = rates.customShifts || {};

  for (let d = 1; d <= dim; d++) {
    const ds = toDateStr(year, month, d);
    const rec = getDayRecord(schedule, ds);
    const dh = calcDayHours(rec);
    hrs += dh;
    payDailyExtra += calcDayDailyExtra(rec);
    const types = new Set<string>();

    rec.shifts.forEach((s) => {
      types.add(s.type);
      const sh = calcShiftHours(s);
      if (s.type === 'morning') m++;
      else if (s.type === 'afternoon') a++;
      else if (s.type === 'night') n++;
      else if (s.type === 'off') {
        off++;
        offOnly++;
      } else if (s.type === 'leave') {
        off++;
        leave++;
      } else if (s.type === 'ot') {
        ot++;
        otOnlyCount++;
        otHrs += sh;
      } else {
        ot++;
        const cr = customRates[s.type];
        if (cr && (Number(cr.amount) || 0) > 0) {
          const amt = Number(cr.amount) || 0;
          payCustomShifts += cr.unit === 'hour' ? sh * amt : amt;
        }
      }
    });

    if (dh > 16) {
      warnDates.add(ds);
      const msg = `${d} ${THAI_MONTHS_SHORT[month]} ทำงาน ${fmtH(dh)} ชม. (> 16 ชม./วัน)`;
      warnMsgs.push(`วันที่ ${d} ทำงาน ${fmtH(dh)} ชม.`);
      warnItems.push({ dateStr: ds, day: d, text: msg });
    }

    if (d < dim) {
      const ns = toDateStr(year, month, d + 1);
      const nt = new Set(getDayRecord(schedule, ns).shifts.map((s) => s.type));
      if (types.has('afternoon') && nt.has('morning')) {
        warnDates.add(ns);
        const msg = `${d + 1} ${THAI_MONTHS_SHORT[month]} บ่ายต่อเช้า พัก < 8 ชม.`;
        warnMsgs.push(`บ่ายวันที่ ${d} ต่อเช้าวันที่ ${d + 1} (พัก < 8 ชม.)`);
        warnItems.push({ dateStr: ns, day: d + 1, text: msg });
      }
    }
  }

  const payBase = (Number(rates.baseSalary) || 0) + (Number(rates.fixedAllowance) || 0);
  const payMorning = m * (Number(rates.morning) || 0);
  const payShift =
    payMorning +
    a * (Number(rates.afternoon) || 0) +
    n * (Number(rates.night) || 0) +
    Math.round(payCustomShifts);
  const otRate = Number(rates.ot) || 0;
  const payOT = rates.otUnit === 'shift' ? otOnlyCount * otRate : otHrs * otRate;

  let payExtraIncome = 0;
  let payDeduction = 0;
  for (const item of rates.extraItems || []) {
    if (!item || !item.enabled) continue;
    const amt = Math.max(0, Number(item.amount) || 0);
    if (item.kind === 'deduction') payDeduction += amt;
    else payExtraIncome += amt;
  }

  return {
    m,
    a,
    n,
    ot,
    off,
    offOnly,
    leave,
    hrs: Math.round(hrs * 10) / 10,
    otHrs: Math.round(otHrs * 10) / 10,
    payBase,
    payMorning,
    payCustomShifts: Math.round(payCustomShifts),
    payShift,
    payOT: Math.round(payOT),
    payDailyExtra: Math.round(payDailyExtra),
    payExtraIncome,
    payDeduction,
    payTotal:
      payBase +
      payShift +
      Math.round(payOT) +
      Math.round(payDailyExtra) +
      payExtraIncome -
      payDeduction,
    warnDates,
    warnMsgs,
    warnItems,
  };
}

export function computeAnnualStats(
  year: number,
  schedule: ScheduleMap,
  rates: PayRates
): AnnualStats {
  const safeRates: PayRates = {
    baseSalary: Number(rates?.baseSalary) || 0,
    fixedAllowance: Number(rates?.fixedAllowance) || 0,
    morning: Number(rates?.morning) || 0,
    afternoon: Number(rates?.afternoon) || 0,
    night: Number(rates?.night) || 0,
    ot: Number(rates?.ot) || 0,
    otUnit: rates?.otUnit === 'shift' ? 'shift' : 'hour',
    customShifts: rates?.customShifts || {},
    extraItems: Array.isArray(rates?.extraItems) ? rates.extraItems : [],
  };
  const customRates = safeRates.customShifts || {};
  let monthlyExtraIncome = 0;
  let monthlyDeduction = 0;
  for (const item of safeRates.extraItems || []) {
    if (!item || !item.enabled) continue;
    const amt = Math.max(0, Number(item.amount) || 0);
    if (item.kind === 'deduction') monthlyDeduction += amt;
    else monthlyExtraIncome += amt;
  }
  const monthlyBaseFixed = safeRates.baseSalary + safeRates.fixedAllowance;
  const now = new Date();
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();

  const months: AnnualMonthRow[] = [];
  let totalMorning = 0;
  let totalAfternoon = 0;
  let totalNight = 0;
  let totalOT = 0;
  let totalOffLeave = 0;
  let totalHrs = 0;
  let totalOtHrs = 0;
  let totalPayBase = 0;
  let totalPayShift = 0;
  let totalPayOT = 0;
  let totalPayDailyExtra = 0;
  let totalPayExtraIncome = 0;
  let totalPayDeduction = 0;
  let totalWarns = 0;
  let activeMonths = 0;
  let baseCountedMonths = 0;

  for (let m = 0; m < 12; m++) {
    const dim = new Date(year, m + 1, 0).getDate();
    let morning = 0;
    let afternoon = 0;
    let night = 0;
    let ot = 0;
    let otOnlyCount = 0;
    let offLeave = 0;
    let hrs = 0;
    let otHrs = 0;
    let payCustom = 0;
    let payDailyExtra = 0;
    let warns = 0;

    for (let d = 1; d <= dim; d++) {
      const ds = toDateStr(year, m, d);
      const dayRec = getDayRecord(schedule, ds);
      payDailyExtra += calcDayDailyExtra(dayRec);
      const shifts = dayRec.shifts;
      if (!shifts.length) continue;

      let dh = 0;
      const types = new Set<string>();

      for (const s of shifts) {
        if (!s) continue;
        const sh = calcShiftHours(s);
        dh += sh;
        types.add(s.type);

        if (s.type === 'morning') morning++;
        else if (s.type === 'afternoon') afternoon++;
        else if (s.type === 'night') night++;
        else if (s.type === 'off' || s.type === 'leave') offLeave++;
        else if (s.type === 'ot') {
          ot++;
          otOnlyCount++;
          otHrs += sh;
        } else {
          ot++;
          const cr = customRates[s.type];
          if (cr && (Number(cr.amount) || 0) > 0) {
            const amt = Number(cr.amount) || 0;
            payCustom += cr.unit === 'hour' ? sh * amt : amt;
          }
        }
      }

      dh = Math.round(dh * 10) / 10;
      hrs += dh;

      if (dh > 16) warns++;

      if (types.has('afternoon')) {
        const nextDt = new Date(year, m, d + 1);
        const nextDs = toDateStr(nextDt.getFullYear(), nextDt.getMonth(), nextDt.getDate());
        const nextShifts = getDayRecord(schedule, nextDs).shifts;
        if (nextShifts.some((ns) => ns && ns.type === 'morning')) {
          warns++;
        }
      }
    }

    hrs = Math.round(hrs * 10) / 10;
    otHrs = Math.round(otHrs * 10) / 10;
    const payShift =
      morning * (safeRates.morning || 0) +
      afternoon * safeRates.afternoon +
      night * safeRates.night +
      Math.round(payCustom);
    const payOT = Math.round(
      safeRates.otUnit === 'shift' ? otOnlyCount * safeRates.ot : otHrs * safeRates.ot
    );
    const payTotal = payShift + payOT + Math.round(payDailyExtra);
    const workShifts = morning + afternoon + night + ot;
    const hasActivity = workShifts > 0 || offLeave > 0 || hrs > 0 || payDailyExtra > 0;
    const isElapsed = year < nowYear || (year === nowYear && m <= nowMonth);
    const includeBase = (monthlyBaseFixed > 0 || monthlyExtraIncome > 0 || monthlyDeduction > 0) && (hasActivity || isElapsed);
    const payBase = includeBase ? monthlyBaseFixed : 0;
    const payExtraIncome = includeBase ? monthlyExtraIncome : 0;
    const payDeduction = includeBase ? monthlyDeduction : 0;
    const payGrand = payBase + payTotal + payExtraIncome - payDeduction;

    if (hasActivity) activeMonths++;
    if (includeBase) baseCountedMonths++;

    months.push({
      monthIndex: m,
      name: THAI_MONTHS[m],
      short: THAI_MONTHS_SHORT[m],
      morning,
      afternoon,
      night,
      ot,
      offLeave,
      workShifts,
      hrs,
      otHrs,
      payBase,
      payShift,
      payOT,
      payDailyExtra: Math.round(payDailyExtra),
      payExtraIncome,
      payDeduction,
      payTotal,
      payGrand,
      warns,
    });

    totalMorning += morning;
    totalAfternoon += afternoon;
    totalNight += night;
    totalOT += ot;
    totalOffLeave += offLeave;
    totalHrs += hrs;
    totalOtHrs += otHrs;
    totalPayBase += payBase;
    totalPayShift += payShift;
    totalPayOT += payOT;
    totalPayDailyExtra += Math.round(payDailyExtra);
    totalPayExtraIncome += payExtraIncome;
    totalPayDeduction += payDeduction;
    totalWarns += warns;
  }

  totalHrs = Math.round(totalHrs * 10) / 10;
  const totalPay = totalPayShift + totalPayOT + totalPayDailyExtra;
  const totalGrandPay = totalPayBase + totalPay + totalPayExtraIncome - totalPayDeduction;
  const totalWorkShifts = totalMorning + totalAfternoon + totalNight + totalOT;

  let busiestMonth: AnnualMonthRow | null = null;
  for (const row of months) {
    if (row.hrs > 0 && (!busiestMonth || row.hrs > busiestMonth.hrs)) {
      busiestMonth = row;
    }
  }

  return {
    year,
    beYear: year + 543,
    months,
    activeMonths,
    baseCountedMonths,
    monthlyBaseFixed,
    totalMorning,
    totalAfternoon,
    totalNight,
    totalOT,
    totalOffLeave,
    totalWorkShifts,
    totalHrs,
    totalOtHrs: Math.round(totalOtHrs * 10) / 10,
    totalPayBase,
    totalPayShift,
    totalPayOT,
    totalPayDailyExtra,
    totalPayExtraIncome,
    totalPayDeduction,
    totalPay,
    totalGrandPay,
    totalWarns,
    busiestMonth,
  };
}

export function findUpcomingShift(schedule: ScheduleMap): UpcomingShiftInfo | null {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let offset = 0; offset < 30; offset++) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + offset);
    const dateStr = toDateStr(dt.getFullYear(), dt.getMonth(), dt.getDate());
    const rec = getDayRecord(schedule, dateStr);
    const workShifts = rec.shifts.filter(
      (s) => s.hasTime !== false && s.type !== 'off' && s.type !== 'leave' && s.start
    );
    for (const work of workShifts) {
      if (offset === 0) {
        const [sh, sm] = work.start.split(':').map(Number);
        const shiftStart = new Date(
          dt.getFullYear(),
          dt.getMonth(),
          dt.getDate(),
          sh || 0,
          sm || 0,
          0
        );
        if (shiftStart.getTime() <= now.getTime()) continue;
      }
      return { offset, dt, dateStr, shift: work };
    }
  }
  return null;
}

export function exportCsv(year: number, month: number, schedule: ScheduleMap): void {
  const dim = new Date(year, month + 1, 0).getDate();
  const rows: (string | number)[][] = [
    ['วันที่', 'วัน', 'เวร', 'เวลา', 'หอผู้ป่วย/รพ.', 'ชั่วโมง', 'หมายเหตุ', 'เช็กลิสต์'],
  ];
  for (let d = 1; d <= dim; d++) {
    const ds = toDateStr(year, month, d);
    const dt = parseDate(ds);
    const rec = getDayRecord(schedule, ds);
    rows.push([
      `${d}/${month + 1}/${year + 543}`,
      THAI_DAYS[dt.getDay()],
      rec.shifts.map((s) => s.label).join(' + '),
      rec.shifts
        .map((s) => (s.start && s.end ? `${s.start}-${s.end}` : ''))
        .filter(Boolean)
        .join(' / '),
      rec.shifts
        .map((s) => s.ward)
        .filter(Boolean)
        .join(', '),
      calcDayHours(rec) || '',
      rec.note || '',
      rec.checklist.map((c) => `${c.done ? '[x]' : '[ ]'} ${c.text}`).join('; '),
    ]);
  }
  const csvContent =
    '\uFEFF' +
    rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ตารางเวรส่วนตัว_${year + 543}-${pad2(month + 1)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* =======================================================
   RFC 5545 .ics Export / Import & Google Calendar Deep Link
   ======================================================= */
function formatIcsLocal(dateObj: Date): string {
  return (
    dateObj.getFullYear() +
    pad2(dateObj.getMonth() + 1) +
    pad2(dateObj.getDate()) +
    'T' +
    pad2(dateObj.getHours()) +
    pad2(dateObj.getMinutes()) +
    '00'
  );
}

function formatIcsDateOnly(dateObj: Date): string {
  return dateObj.getFullYear() + pad2(dateObj.getMonth() + 1) + pad2(dateObj.getDate());
}

function escapeIcsText(str: string): string {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function unescapeIcsText(str: string): string {
  return String(str || '')
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim();
}

function computeShiftDateRange(dateStr: string, startStr?: string, endStr?: string) {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!startStr || !endStr) {
    const startDt = new Date(y, m - 1, d);
    const endDt = new Date(y, m - 1, d + 1);
    return { allDay: true, startDt, endDt };
  }
  const [sh, sm] = startStr.split(':').map(Number);
  const [eh, em] = endStr.split(':').map(Number);
  const startDt = new Date(y, m - 1, d, sh || 0, sm || 0, 0);
  const endDt = new Date(y, m - 1, d, eh || 0, em || 0, 0);
  if (endDt.getTime() <= startDt.getTime()) {
    endDt.setDate(endDt.getDate() + 1);
  }
  return { allDay: false, startDt, endDt };
}

export interface ExportIcsOptions {
  schedule: ScheduleMap;
  profile?: UserProfile;
  defaultAlarmOffset?: number;
  filterPrefix?: string;
  filename?: string;
}

export function buildIcsContent({
  schedule,
  profile,
  defaultAlarmOffset = 120,
  filterPrefix = '',
}: ExportIcsOptions): { content: string; eventCount: number } {
  const nowStamp = formatIcsLocal(new Date()) + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PhayabanShift//Personal Shift Schedule//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(profile?.name ? `ตารางเวร ${profile.name}` : 'PhayabanShift ตารางเวรพยาบาล')}`,
    'X-WR-TIMEZONE:Asia/Bangkok',
  ];

  let eventCount = 0;
  const dates = Object.keys(schedule || {}).sort();

  dates.forEach((ds) => {
    if (filterPrefix && !ds.startsWith(filterPrefix)) return;
    const rec = schedule[ds];
    if (!rec || !Array.isArray(rec.shifts) || !rec.shifts.length) return;

    const alarmMin =
      rec.reminder !== undefined && rec.reminder !== 'default'
        ? Number(rec.reminder) || 0
        : Number(defaultAlarmOffset) || 0;

    const checklistText =
      Array.isArray(rec.checklist) && rec.checklist.length
        ? '\nเช็กลิสต์:\n' +
          rec.checklist.map((c) => `${c.done ? '[x]' : '[ ]'} ${c.text}`).join('\n')
        : '';

    rec.shifts.forEach((s, idx) => {
      const range = computeShiftDateRange(ds, s.start, s.end);
      const summary = `เวร${s.label}${s.ward ? ` · ${s.ward}` : ''}`;
      const descParts: string[] = [];
      if (s.start && s.end) descParts.push(`เวลา: ${s.start}–${s.end} น.`);
      if (rec.note) descParts.push(`หมายเหตุ: ${rec.note}`);
      if (checklistText) descParts.push(checklistText.trim());
      const description = descParts.join('\n');

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:nurseshift-${ds}-${idx}-${s.type || 'shift'}@nurseshift.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      if (range.allDay) {
        lines.push(`DTSTART;VALUE=DATE:${formatIcsDateOnly(range.startDt)}`);
        lines.push(`DTEND;VALUE=DATE:${formatIcsDateOnly(range.endDt)}`);
      } else {
        lines.push(`DTSTART;TZID=Asia/Bangkok:${formatIcsLocal(range.startDt)}`);
        lines.push(`DTEND;TZID=Asia/Bangkok:${formatIcsLocal(range.endDt)}`);
      }
      lines.push(`SUMMARY:${escapeIcsText(summary)}`);
      if (s.ward) lines.push(`LOCATION:${escapeIcsText(s.ward)}`);
      if (description) lines.push(`DESCRIPTION:${escapeIcsText(description)}`);

      if (!range.allDay && alarmMin > 0) {
        lines.push('BEGIN:VALARM');
        lines.push('ACTION:DISPLAY');
        lines.push(`DESCRIPTION:${escapeIcsText(`เตรียมขึ้น${summary} ในอีก ${alarmMin} นาที`)}`);
        lines.push(`TRIGGER:-PT${alarmMin}M`);
        lines.push('END:VALARM');
      }
      lines.push('END:VEVENT');
      eventCount++;
    });
  });

  lines.push('END:VCALENDAR');
  return { content: lines.join('\r\n'), eventCount };
}

export function exportIcs(
  options: ExportIcsOptions
): { ok: boolean; eventCount: number; error?: string } {
  const { content, eventCount } = buildIcsContent(options);
  if (eventCount === 0) {
    return { ok: false, eventCount: 0, error: 'ไม่มีรายการเวรในช่วงเวลาที่เลือก' };
  }
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = options.filename || 'nurseshift-calendar.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, eventCount };
}

export function openGoogleCalendarForDay(
  dateStr: string,
  rec: Pick<DayRecord, 'shifts' | 'note'>,
  fallbackWard = ''
): { ok: boolean; error?: string } {
  if (!rec || !Array.isArray(rec.shifts) || !rec.shifts.length) {
    return { ok: false, error: 'กรุณาเพิ่มเวรในวันนี้ก่อนส่งไป Google Calendar' };
  }
  const shift = rec.shifts.find((s) => s.start && s.end) || rec.shifts[0];
  const range = computeShiftDateRange(dateStr, shift.start, shift.end);
  const title =
    rec.shifts.map((s) => `เวร${s.label}`).join(' + ') + (shift.ward ? ` · ${shift.ward}` : '');
  const datesParam = range.allDay
    ? `${formatIcsDateOnly(range.startDt)}/${formatIcsDateOnly(range.endDt)}`
    : `${formatIcsLocal(range.startDt)}/${formatIcsLocal(range.endDt)}`;

  const detailsParts = rec.shifts.map((s) =>
    s.start && s.end
      ? `• เวร${s.label}: ${s.start}–${s.end} น.${s.ward ? ` (${s.ward})` : ''}`
      : `• ${s.label}`
  );
  if (rec.note) detailsParts.push(`\nหมายเหตุ: ${rec.note}`);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: datesParam,
    details: detailsParts.join('\n'),
    location: shift.ward || fallbackWard || '',
    ctz: 'Asia/Bangkok',
  });

  window.open(
    `https://calendar.google.com/calendar/render?${params.toString()}`,
    '_blank',
    'noopener,noreferrer'
  );
  return { ok: true };
}

function parseIcsDateTime(rawVal: string) {
  const val = String(rawVal || '').trim();
  const mDate = /^(\d{4})(\d{2})(\d{2})$/.exec(val);
  if (mDate) {
    return {
      dateStr: `${mDate[1]}-${mDate[2]}-${mDate[3]}`,
      timeStr: '',
      allDay: true,
    };
  }
  const mDt = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/.exec(val);
  if (mDt) {
    const dt =
      mDt[7] === 'Z'
        ? new Date(
            Date.UTC(
              Number(mDt[1]),
              Number(mDt[2]) - 1,
              Number(mDt[3]),
              Number(mDt[4]),
              Number(mDt[5]),
              Number(mDt[6] || 0)
            )
          )
        : new Date(
            Number(mDt[1]),
            Number(mDt[2]) - 1,
            Number(mDt[3]),
            Number(mDt[4]),
            Number(mDt[5]),
            Number(mDt[6] || 0)
          );
    return {
      dateStr: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
      timeStr: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`,
      allDay: false,
    };
  }
  return null;
}

function detectShiftType(
  summary: string,
  startStr: string,
  presets: ShiftPreset[]
): ShiftPreset | null {
  const lower = String(summary || '').toLowerCase();
  const list = Array.isArray(presets) ? presets : [];

  for (const p of list) {
    if (p.label && lower.includes(p.label.toLowerCase())) return p;
  }
  if (/(เช้า|morning|\bday\b|\bam\b)/.test(lower)) return list.find((p) => p.id === 'morning') || null;
  if (/(บ่าย|afternoon|evening|\bpm\b)/.test(lower)) return list.find((p) => p.id === 'afternoon') || null;
  if (/(ดึก|night)/.test(lower)) return list.find((p) => p.id === 'night') || null;
  if (/(ot|overtime|โอที|ควง)/.test(lower)) return list.find((p) => p.id === 'ot') || null;
  if (/(หยุด|off|day off)/.test(lower)) return list.find((p) => p.id === 'off') || null;
  if (/(ลา|leave|vac|vacation|พักร้อน)/.test(lower)) return list.find((p) => p.id === 'leave') || null;

  if (startStr) {
    const h = Number(startStr.split(':')[0]);
    if (h >= 5 && h < 12) return list.find((p) => p.id === 'morning') || null;
    if (h >= 12 && h < 20) return list.find((p) => p.id === 'afternoon') || null;
    return list.find((p) => p.id === 'night') || null;
  }
  return null;
}

interface RawIcsEvent {
  dtstart?: string;
  dtend?: string;
  summary?: string;
  location?: string;
  description?: string;
}

export function parseIcsText(icsText: string, presets: ShiftPreset[]): ParsedIcsItem[] {
  const unfolded = String(icsText || '').replace(/\r?\n[ \t]/g, '');
  const lines = unfolded.split(/\r?\n/);
  const events: RawIcsEvent[] = [];
  let cur: RawIcsEvent | null = null;
  let inAlarm = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === 'BEGIN:VEVENT') {
      cur = {};
      inAlarm = false;
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur && cur.dtstart) events.push(cur);
      cur = null;
      inAlarm = false;
      continue;
    }
    if (line === 'BEGIN:VALARM') {
      inAlarm = true;
      continue;
    }
    if (line === 'END:VALARM') {
      inAlarm = false;
      continue;
    }
    if (!cur || inAlarm) continue;

    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const keyPart = line.slice(0, colonIdx).toUpperCase();
    const valPart = line.slice(colonIdx + 1);
    const baseKey = keyPart.split(';')[0];

    if (baseKey === 'DTSTART') cur.dtstart = valPart;
    else if (baseKey === 'DTEND') cur.dtend = valPart;
    else if (baseKey === 'SUMMARY') cur.summary = unescapeIcsText(valPart);
    else if (baseKey === 'LOCATION') cur.location = unescapeIcsText(valPart);
    else if (baseKey === 'DESCRIPTION') cur.description = unescapeIcsText(valPart);
  }

  const imported: ParsedIcsItem[] = [];
  events.forEach((ev) => {
    if (!ev.dtstart) return;
    const startInfo = parseIcsDateTime(ev.dtstart);
    if (!startInfo) return;
    const endInfo = ev.dtend ? parseIcsDateTime(ev.dtend) : null;
    const summary = ev.summary || 'นัดหมายปฏิทิน';
    const matched = detectShiftType(summary, startInfo.timeStr, presets);

    const shift: ShiftItem = matched
      ? {
          type: matched.id,
          colorKey: matched.colorKey || 'custom',
          icon: matched.icon || 'sparkle',
          label: matched.label,
          short: matched.short,
          start: startInfo.allDay ? (matched.hasTime ? matched.start : '') : startInfo.timeStr,
          end: startInfo.allDay
            ? matched.hasTime
              ? matched.end
              : ''
            : endInfo?.timeStr || matched.end || '16:00',
          hasTime: !startInfo.allDay || matched.hasTime,
          ward: ev.location || '',
        }
      : {
          type: 'custom_ics',
          colorKey: 'custom',
          icon: 'star',
          label: summary.slice(0, 14),
          short: summary.slice(0, 2).toUpperCase(),
          start: startInfo.allDay ? '' : startInfo.timeStr,
          end: startInfo.allDay ? '' : endInfo?.timeStr || '',
          hasTime: !startInfo.allDay,
          ward: ev.location || '',
        };

    imported.push({
      dateStr: startInfo.dateStr,
      shift,
      note: ev.description
        ? ev.description.split('\n')[0].slice(0, 120)
        : matched
          ? ''
          : summary,
    });
  });

  return imported;
}

export function parseIcsFile(
  file: File | null | undefined,
  presets: ShiftPreset[]
): Promise<{ ok: boolean; items?: ParsedIcsItem[]; error?: string }> {
  return new Promise((resolve) => {
    if (!file) {
      resolve({ ok: false, error: 'ไม่ได้เลือกไฟล์ปฏิทิน (.ics)' });
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'ไม่สามารถอ่านไฟล์ .ics ได้' });
    reader.onload = () => {
      try {
        const text = String(reader.result || '');
        if (!text.includes('BEGIN:VCALENDAR')) {
          resolve({ ok: false, error: 'ไฟล์นี้ไม่ใช่รูปแบบปฏิทินมาตรฐาน (.ics)' });
          return;
        }
        const items = parseIcsText(text, presets);
        if (!items.length) {
          resolve({ ok: false, error: 'ไม่พบรายการเวรหรือกิจกรรมในไฟล์ .ics นี้' });
          return;
        }
        resolve({ ok: true, items });
      } catch {
        resolve({ ok: false, error: 'เกิดข้อผิดพลาดในการอ่านไฟล์ปฏิทิน' });
      }
    };
    reader.readAsText(file, 'utf-8');
  });
}
