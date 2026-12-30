# PhayabanShift — Project Knowledge Base & Engineering Reference

> เอกสารอ้างอิงกลางสำหรับโปรเจกต์ **PhayabanShift** (Personal Nurse Shift Scheduler PWA)  
> ใช้สำหรับอ้างอิงโครงสร้างโค้ด, Data Schema, Design System, กฎเหล็กห้ามทำพัง (Critical Invariants) และขั้นตอน Release ในทุกรอบที่มีการอัปเดต  
> **Last Updated**: 2026-12-30 (PhayabanShift v5 Redesign)

---

## 1. ข้อมูลโปรเจกต์ & สภาพแวดล้อม (Project Metadata)

| หัวข้อ | รายละเอียด |
| :--- | :--- |
| **ชื่อแอป** | **PhayabanShift** (`phayabanshift` v5.0.0) |
| **โฟลเดอร์โค้ด** | `/Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler` |
| **GitHub Repo** | `https://github.com/pomelooooooo/PhayabanShift` (branch: `main`) |
| **Production URL** | `https://phayabanshift.vercel.app/` (Auto-deploy เมื่อ push ขึ้น `main`) |
| **Tech Stack** | React 18.3 + TypeScript 5.7 + Vite 5.4 + `lucide-react` + `motion` (`motion/react`) + `@supabase/supabase-js` |
| **Design System** | PhayabanShift v5 — 2-Tier Apple iOS 26 Pastel Liquid Glass (90–94% crisp data surfaces + frosted floating chrome, `IBM Plex Sans Thai` + `tabular-nums`, Light + Dark Mode, 6 Pastel Themes + Custom WCAG Color) |
| **PWA & Offline** | Service Worker (`public/sw.js` — `nurseshift-cache-v7`), Web Manifest, LocalStorage + IndexedDB v2 + Supabase Offline-First Cloud Sync |

### คำสั่งหลัก (macOS Environment)
> **หมายเหตุ**: `node`/`npm` อยู่ที่ `/usr/local/bin` และ `git` อยู่ที่ `/opt/homebrew/bin` — ในบาง shell session ต้อง export PATH ก่อนรัน

```bash
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd /Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler

# รัน Local Dev Server (เข้าจากมือถือใน Wi-Fi เดียวกันได้)
npm run dev -- --host

# ตรวจสอบ TypeScript + Build Production
npx tsc --noEmit && npm run build

# Commit & Deploy ขึ้น Vercel (ผ่าน GitHub main)
git add src/ public/ index.html package.json package-lock.json
git commit -m "feat: <description>"
git push origin main
```

---

## 2. สถาปัตยกรรมไฟล์ (Codebase Architecture)

```text
nurse-shift-scheduler/
├── index.html                        # PWA meta, black-translucent status bar, viewport-fit=cover, inline bg anti-flash
├── package.json                      # react 18, vite 5, typescript, lucide-react, motion
├── public/
│   ├── manifest.webmanifest          # PWA manifest (standalone, theme_color #fce8ec)
│   ├── sw.js                         # Service Worker (CACHE_NAME = 'nurseshift-cache-v7')
│   ├── apple-touch-icon.png          # 180×180 PNG (จำเป็นสำหรับ iOS Home Screen — 3D Liquid Glass Heart + Nurse Cap)
│   └── icons/
│       ├── icon-192.png / 512.png    # PNG app icons (3D Liquid Glass Heart + Nurse Cap ใช้ใน Favicon, LoadingSplash, Notifications & PWA)
│       ├── icon-maskable-512.png     # 512×512 Opaque Maskable PNG สำหรับ Android Adaptive Icons
│       └── avatars/                  # 6 Studio Kawaii Avatars (220×220 JPG)
│           ├── kitty.jpg             # Ribbon Kitty
│           ├── melody.jpg            # Pink Bunny
│           ├── cinnamo.jpg           # Fluffy Pup
│           ├── kuromi.jpg            # Lilac Bunny
│           ├── purin.jpg             # Pudding Pup
│           └── keroppi.jpg           # Mint Froggy
└── src/
    ├── main.tsx                      # เรียก applyThemeToDom(loadThemeConfig()) แบบ sync ก่อน createRoot
    ├── App.tsx                       # Root state, Undo stack (30), MotionConfig, IndexedDB/font appReady, LoadingSplash
    ├── types.ts                      # Data types ทั้งหมด (AppState, PayRates, ExtraPayItem, MonthStats, AnnualStats)
    ├── data/
    │   ├── avatars.ts                # KAWAII_AVATARS, resolveAvatarSrc(), cropAvatarFile() (256×256)
    │   └── themes.ts                 # 6 Pastel Themes, BG_PRESETS, WCAG contrast solver, dynamic <meta theme-color>
    ├── lib/
    │   └── supabase.ts               # Supabase client (VITE_SUPABASE_URL + VITE_SUPABASE_PUBLISHABLE_KEY, optional cloud mode)
    ├── utils/
    │   ├── schedule.ts               # DEFAULT_PRESETS, computeMonthStats(), computeAnnualStats(), CSV/ICS/Google Cal
    │   ├── storage.ts                # LocalStorage, sanitizePayRates(), sanitizeBgConfig(), JSON Backup/Restore, IndexedDB v2 MediaDB
    │   ├── cloudSync.ts              # Offline-first Supabase sync engine, legacy data detection, smart merge, Storage media sync
    │   └── pwa.ts                    # SW registration, offline detector, Web Notifications scheduler
    ├── styles/
    │   ├── liquid-glass.css          # Design tokens, responsive layout (Phone/iPad/Desktop), controls, GlassSelect, Splash
    │   └── animations.css            # Spring tokens, view/calendar/modal transitions, Orbital Splash, Circular Reveal, Motion CSS
    └── components/
        ├── LoadingSplash.tsx         # 1.6s Zero-Text Orbital 6-Avatar Cascade + Center App Icon + Circular Portal Reveal
        ├── HeaderNav.tsx             # Floating Topbar + Mobile Bottom Tab Bar (layoutId="nav-active-capsule") + Overflow (⋯) + Theme Popover
        ├── CalendarView.tsx          # Monthly grid, Fatigue Risk Top Banner (1-tap jump), swipe month (drag="x"), sliding brush pill, quick-paint, +฿ indicator, BgLayer
        ├── AgendaView.tsx            # รายการเวรและรายได้: Monthly Income Slip + Annual Comparison + 6-type shift count grid + daily list with per-day +฿ earnings + BgLayer
        ├── AnnualView.tsx            # Compact year switcher, hero annual income card, interactive 12-month bar chart, collapsible formula, annual shift ratio list
        ├── SidePanel.tsx             # 2-card compact summary: Next shift countdown + 1-tap reminder drawer, Monthly Net Income hero with link to Tab 2
        ├── SettingsView.tsx          # Clean Settings Hub: Profile summary -> ThemeCustomizeView, Cloud Sync, compact Shift/Salary lists with Portal Edit Sheets, expandable Notif/ICS/Backup drawers
        ├── ThemeCustomizeView.tsx    # Dedicated Sub-View (auto-save): 6 Pastel Themes + Dark Mode + Custom WCAG Color, Kawaii Avatar Studio + Name/Ward/Position, full Background Studio
        ├── BgLayer.tsx               # Reusable responsive background renderer (cover/contain, 40–250% scale, posX/posY)
        ├── ImageAdjustModal.tsx      # Liquid Glass image resize/zoom/pan/rotate modal (drag, pinch-to-zoom, wheel, slider)
        ├── AuthModal.tsx             # Liquid Glass Login / Sign Up / Google OAuth / Reset Password modal (Supabase Auth)
        ├── SyncConflictModal.tsx     # Zero-data-loss Merge / Cloud / Local conflict resolver modal
        ├── DayDetailModal.tsx        # iOS pull-to-dismiss bottom sheet, 3-col shift toggle, TimePicker + quick time chips, Daily Extra Income (+฿), Note, Reminder, Fluid Checklist
        ├── PatternModal.tsx          # Repeating shift pattern filler with Multi-Duration Loop (endOfMonth / 14 / 30 / 90 days across month boundaries), preserves notes/checklists/dailyExtras/reminders
        ├── GlassSelect.tsx           # Reusable 2026 Liquid Glass Select (Desktop Popover + Mobile Pull-to-Dismiss Sheet)
        ├── TimePicker.tsx            # Custom Liquid Glass 15-min time selector (00/15/30/45 + quick times + custom minute)
        ├── AnimatedNumber.tsx        # Spring rolling number ticker (useSpring + useTransform) + privacy mask
        └── ShiftIcon.tsx             # Lucide icon mapper for shift presets
```

---

## 3. โครงสร้างข้อมูล & การจัดเก็บ (Data Schema & Persistence)

### Storage Keys
- **App State (`localStorage`)**: `nurseshift_personal_v3`
- **Theme Config (`localStorage`)**: `nurseshift_personal_theme_v3`
- **Cloud Sync Meta (`localStorage`)**: `nurseshift_sync_meta_v1`, `nurseshift_pre_sync_backup_v1`, `phayabanshift_auth_v1`
- **Media Gallery (`IndexedDB`)**: DB `nurseshift_media_db` (v2) → Stores: `wallpapers`, `avatars` (เก็บรูปอัปโหลดขนาดใหญ่แยกจาก LocalStorage เพื่อไม่ให้เต็ม 5MB)
- **Cloud Sync (`Supabase`)**: Project `PhayabanShift` (`aafhymfixpjlkukyyizy`, region `ap-southeast-1`) → ตาราง `public.user_schedules` (RLS) + Private Storage Bucket `user-media` (RLS)

### โครงสร้างรายได้ (`PayRates`) — Backward Compatible 100%
```ts
export type RateUnit = 'shift' | 'hour';

export interface CustomShiftRate {
  amount: number;
  unit: RateUnit; // 'shift' = บาท/เวร, 'hour' = บาท/ชม.
}

export interface ExtraPayItem {
  id: string;
  label: string;
  amount: number;
  kind: 'income' | 'deduction'; // '+ รับ' หรือ '− หัก'
  enabled: boolean;             // เปิด/ปิดการนำมาคำนวณชั่วคราว
}

export interface PayRates {
  baseSalary: number;
  fixedAllowance: number;
  morning?: number;                               // ค่าเวรเช้า (บาท/เวร)
  afternoon: number;                              // ค่าเวรบ่าย (บาท/เวร)
  night: number;                                  // ค่าเวรดึก (บาท/เวร)
  ot: number;                                     // ค่า OT
  otUnit?: RateUnit;                              // 'hour' (default) หรือ 'shift'
  customShifts?: Record<string, CustomShiftRate>; // key = preset.id ของเวรที่สร้างเอง
  extraItems?: ExtraPayItem[];                    // ค่าอื่นๆ รายเดือน (+ รายรับ / - รายหัก)
}
```
- **สูตรคำนวณสุทธิ (`computeMonthStats` & `computeAnnualStats`)**:
  - `payBase = baseSalary + fixedAllowance`
  - `payShift = (morningCount × morning) + (afternoonCount × afternoon) + (nightCount × night) + sum(customShiftPay)`
  - `payOT = otUnit === 'shift' ? (otCount × ot) : (otHrs × ot)`
  - `payTotal = payBase + payShift + payOT + payDailyExtra + payExtraIncome - payDeduction`
- **ฟิลด์ใหม่ใน v5 (Optional & Backward-Compatible)**:
  - `DayRecord.dailyExtras?: DailyExtraItem[]` — รายได้อื่นๆ รายวัน (`{ id, label, amount }`) เช่น ขึ้นเวรแทน, รับจ๊อบนอก, ค่าเดินทาง (รวมเข้าทั้งสลิปรายเดือน สถิติรายปี และแสดง `+฿` บนปฏิทิน/รายการ)
  - `UserProfile.position?: string` — ตำแหน่งงาน (เช่น พยาบาลวิชาชีพ)
  - `LoopDurationMode = 'endOfMonth' | '14days' | '30days' | '90days'` — วนลูปเวรข้ามเดือนได้สูงสุด 90 วัน
- **Sanitization**: ทุกการโหลดและกู้คืน JSON Backup ผ่าน `sanitizePayRates()` ใน [storage.ts](file:///Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler/src/utils/storage.ts) และ `getDayRecord()` ใน [schedule.ts](file:///Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler/src/utils/schedule.ts) เพื่อให้ไฟล์สำรองเวอร์ชันเก่ากู้คืนได้โดยไม่พัง

---

## 4. กฎเหล็กห้ามทำพัง (Critical Invariants & Hard-Won Pitfalls)

> [!CAUTION]
> ก่อนแก้ไข CSS, Layout, Motion หรือ PWA ในรอบถัดไป **ต้องตรวจสอบข้อห้ามด้านล่างนี้ทุกครั้ง** เพราะเป็นปัญหาที่เคยเจอและแก้จบแล้วบนอุปกรณ์จริง (โดยเฉพาะ iOS Safari & iPhone PWA)

1. **Theme Token Scoping (Dark Mode Contrast)**:
   - ต้องเขียนตัวแปรธีมด้วย `:root[data-theme="..."]` และ `:root[data-mode="dark"]` เท่านั้น **ห้าม**เขียน `[data-theme="..."]` ลอยๆ เพราะปุ่มเลือกสีใน Theme Popover มี attribute `data-theme` ด้วย จะทำให้สีตัวอักษรกลืนกับพื้นหลังในโหมดมืด
2. **Mobile Floating Bottom Tab Bar บน iOS Safari**:
   - ใน `@media (max-width: 768px)` ตัว `.topbar` **ต้องคง `backdrop-filter: none`** และย้าย `backdrop-filter` ไปไว้ที่ `.topbar::before` เสมอ เพราะถ้าใส่ `backdrop-filter` หรือ `transform` บน `.topbar` จะสร้าง Containing Block ขัง `<nav class="segmented">` (`position: fixed`) ทำให้แถบเมนูด้านล่างพังบน iOS
3. **ห้ามใส่ `position: relative` บน `.glass-lensing`**:
   - `.glass-lensing` ใช้ร่วมกับ `.topbar` (`position: sticky`) และ `.segmented` (`position: fixed` บนมือถือ) หากประกาศ `position: relative` ใน `animations.css` (ซึ่งโหลดทีหลัง) จะทับ `sticky`/`fixed` ทันที
4. **Full-Bleed Background หลัง Dynamic Island / Notch บน iPhone PWA**:
   - ใช้ `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />` + `viewport-fit=cover` ใน [index.html](file:///Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler/index.html)
   - ใช้ `body::before { position: fixed; inset: 0; z-index: -1; }` แทน `background-attachment: fixed` (iOS Safari ไม่รองรับ `background-attachment: fixed`)
   - คงการเรียก `applyThemeToDom(loadThemeConfig())` แบบ synchronous ใน [main.tsx](file:///Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler/src/main.tsx) ก่อน render เฟรมแรก เพื่อกันจอกะพริบสีผิดใน Dark Mode
   - หมายเหตุ iOS: หากเปลี่ยน `apple-mobile-web-app-status-bar-style` ในอนาคต ไอคอนที่ติดตั้งบนหน้าจอโฮมเดิมจะแคชค่าเก่าไว้ ต้องลบและ Add to Home Screen ใหม่
5. **iOS Home Screen App Icon**:
   - iOS Safari ไม่รองรับ `.svg` สำหรับ `apple-touch-icon` ต้องคงไฟล์ PNG `/apple-touch-icon.png` (180×180) และ `./icons/icon-192.png` ไว้เสมอ
6. **ลำดับชั้น `z-index` ทั้งแอป (Z-Index Stack — ตรวจสอบจากโค้ดจริง)**:
   - `body::before` (Aurora Canvas): `-1`
   - `.app-shell::before` (Mobile Top Status-Bar Scrim): `35`
   - `.topbar`: `40`
   - `.segmented` (Mobile Floating Bottom Bar): `55`
   - `.popover` (Theme Picker): `60`
   - `.modal-backdrop` (`DayDetailModal` / `PatternModal`): `120`
   - `.toast`: `200`
   - `.gs-popover` / `.gs-backdrop` (`GlassSelect`): `320`
   - `.loading-splash`: `900`
   - `.splash-portal-outer` / `.splash-portal-inner`: `910`
   - `.tp-popover` (`TimePicker`): `1400` (inline style ใน `TimePicker.tsx` ทับ CSS `220`)
7. **Touch Gestures ห้ามชนกันบนมือถือ**:
   - `CalendarView`: เปิด `drag="x"` เปลี่ยนเดือน **เฉพาะเมื่อ `activeBrush === 'select'`** เท่านั้น เพื่อไม่ให้ชนกับการลากนิ้วระบายเวร
   - `DayDetailModal` / `PatternModal` / `GlassSelect`: เปิด `drag="y"` ลากปิด Bottom Sheet เฉพาะบนจอ `<= 768px` โดยใช้ `dragListener={false}` + `useDragControls()` ผูกเฉพาะที่ Grab Handle / Header เท่านั้น เพื่อไม่ให้ชนกับการเลื่อน Scroll เนื้อหาข้างใน
8. **ป้องกัน iOS Safari Auto-Zoom ตอนพิมพ์**:
   - ใน `@media (max-width: 768px)` ทุก Input (`.input-field`, `.select-field`, `.input-sm`, `.input-group-control`) ต้องมี `font-size: 16px`
9. **Circular Portal Reveal Compatibility**:
   - `LoadingSplash` ใช้ `@property --splash-hole` (`0vmax → 85vmax`) ควบคู่กับ `radial-gradient` mask บนตัว `.loading-splash` เอง (ไม่แตะ `clip-path` ของ `.app-shell`) และตรวจ `CSS.registerProperty` เพื่อ Fallback ไป `clip-path: circle(...)` บนเบราว์เซอร์เก่าอัตโนมัติ
10. **Mobile Layout Symmetry (`<= 768px`, `<= 640px`, `<= 480px`, `<= 430px`)**:
   - คู่ `TimePicker` เริ่ม–จบเวรทั้ง 3 จุด (`.preset-times-wrap`, `.add-shift-times`, `.shift-time-range`) ต้องใช้ 1-row CSS Grid `minmax(0, 1fr) auto minmax(0, 1fr)` (50/50 ไม่มีวันตกบรรทัด) และย้ายป้ายชั่วโมงไปอยู่แถวหัว `.preset-main`
   - แถวปุ่มท้าย Modal, แถว Upload/URL, ฟอร์ม Extra Pay, หัวปฏิทิน (`<= 430px`), และปุ่มแจ้งเตือนต้องจัด Grid สมมาตรความสูงเท่ากัน

---

## 5. Responsive Breakpoints

| Breakpoint | อุปกรณ์เป้าหมาย | พฤติกรรมหลัก |
| :--- | :--- | :--- |
| `> 1120px` | Desktop / iPad Pro 13" Landscape | 2 คอลัมน์ (`Calendar` + `SidePanel`), Topbar รวม Navigation |
| `769px – 1120px` | iPad Portrait | 1 คอลัมน์เต็มจอ (`SidePanel` เรียงด้านล่างแบบ 2 การ์ดคู่กัน) |
| `<= 768px` | Mobile & Narrow Tablet | Floating Topbar (`top: calc(env(safe-area-inset-top) + 10px)`) + Top Frosted Scrim + Floating Bottom Tab Bar + Modal/Select เป็น Bottom Sheet |
| `<= 640px` | Standard Phones | ปรับขนาด Orbital Splash (`--orbit-r: 74px`), ฟอร์ม Extra Pay เรียง wrap สวยงาม |
| `<= 380px` | Small Phones (iPhone SE / Fold) | ซ่อน subtitle/label เสริม, ลดขนาดช่องปฏิทินและ Splash (`--orbit-r: 62px`) |
| `max-height: 480px` | Mobile Landscape | ลดขนาด Splash (`--orbit-r: 60px`) และเคารพ `safe-area-inset-left/right` |

---

## 6. Checklist ทุกรอบก่อน Deploy

1. ทดสอบ Local ผ่าน `npm run dev -- --host` ทั้ง Desktop และมือถือ (`http://<LAN-IP>:5173/`)
2. ตรวจสอบทั้ง **Light Mode + Dark Mode** และสลับสีธีม (รวม Custom Color)
3. หากมีการแก้ไข `index.html`, `manifest.webmanifest` หรือ assets ใน `public/` → **เพิ่มเลขเวอร์ชัน `CACHE_NAME` ใน [sw.js](file:///Users/eb260901/.gemini/antigravity/scratch/nurse-shift-scheduler/public/sw.js)**
4. รัน `npx tsc --noEmit && npm run build` ต้องผ่าน **0 errors**
5. อัปเดตเอกสาร `PROJECT_KNOWLEDGE.md` นี้เมื่อมีการเพิ่ม Feature, Data Field, Storage Key หรือ Z-Index Layer ใหม่
6. `git commit` & `git push origin main` → รอ Vercel build ~20–30 วินาที แล้วเช็กที่ `https://phayabanshift.vercel.app/`

---

## 7. ประวัติการอัปเดตสำคัญ (Changelog Highlights)

- `529ef3c`: เพิ่ม PNG `apple-touch-icon.png` (180×180) และ PWA icons สำหรับ iOS Safari
- `03e075b`: เพิ่มระบบ Micro-Interactions (`animations.css`), ปรับ Mobile Topbar spacing & Scrim, เพิ่ม Loading Splash
- `13f9c8f`: เปลี่ยน Loading Splash เป็น Orbital 6-Avatar Cascade + Center App Icon + Circular Portal Reveal (Zero-Text)
- `bbfb65c`: ติดตั้ง `motion` (`motion/react`) — iOS 26 Sliding Tab Capsule, Specular Touch Glow, Swipe Month, Pull-to-Dismiss Sheets, Animated Number Ticker
- `80c6c30`: แก้แถบขาวหลัง iOS Dynamic Island (`black-translucent`, `body::before` fixed aurora, dynamic pastel `theme-color`, `sw.js` v5)
- `5b9963b`: ยกระดับ UI Controls ยุค 2026 — ปุ่ม Pill, Soft-Inset Inputs พร้อม `฿`/หน่วย, `GlassSelect` แทน Native `<select>` ทั้งหมด, iOS 26 Filled-Track Slider
- `a08ba54`: เพิ่มระบบแก้ไข/เพิ่มค่าเวรทุกประเภท (เวรเช้า, OT `/ชม.`|`/เวร`, เวรสร้างเอง) และค่าอื่นๆ รายเดือน (`+ รายรับ` / `− รายหัก` + Quick Chips + Toggle Switch)
- `f280d53`: ปรับความสมมาตร Mobile UI Layout ครบทั้ง 9 จุด (คู่เวลาเริ่ม–จบ 50/50 แถวเดียว, Grid ปุ่ม/ฟอร์มสมมาตร) และเพิ่มเอกสาร `PROJECT_KNOWLEDGE.md`
- `ec15681`: เพิ่มระบบปรับขนาด ย่อ–ขยาย จัดตำแหน่ง และหมุนรูปอัปโหลดจากอุปกรณ์ (`ImageAdjustModal.tsx`, `BgLayer.tsx`) ทั้งพื้นหลังปฏิทินและรูปโปรไฟล์
- `2b9b016`: อัปเดต `README.md` พร้อมภาพหน้าจอจริง 7 มุมมองและคู่มือการใช้งาน
- `fc638c4`: เพิ่มระบบ Login (Email/Password + Google OAuth) & Cloud Sync (Supabase Auth + `public.user_schedules` + Private Bucket `user-media` + Zero-Data-Loss Migration & `SyncConflictModal`)
- `be121c2`: อัปเดต `README.md` พร้อมภาพหน้าจอ 11 มุมมองและ Mermaid diagrams อธิบาย flow การใช้งาน
- **v5 Redesign**: ออกแบบ UI/UX ใหม่ทั้งแอปสไตล์ Editorial × 2-Tier iOS 26 Pastel Liquid Glass (`IBM Plex Sans Thai`, `sw.js` v7, ไอคอนแอป 3D Liquid Glass หัวใจ+หมวกพยาบาลใหม่ครบทุกขนาด) — เพิ่ม Top Fatigue Alert Banner, รายได้อื่นๆ รายวัน (`dailyExtras`), วนลูปเวรข้ามเดือน 14/30/90 วัน, หน้าสลิปและรายการเวรโฉมใหม่ (`AgendaView`), หน้าสถิติปีแบบ Interactive Bar Chart (`AnnualView`), หน้า Settings Hub + `ThemeCustomizeView` (แก้ไข/ลบเวรได้ครบทุกประเภท พร้อม 14 ไอคอน + Emoji/อัปโหลดไอคอนเอง), และปรับ animation ปิด Modal ทั้งแอปให้คุมด้วย `motion/react` ลื่น 60fps ไม่กระตุก
