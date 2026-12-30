<div align="center">
  <img src="./public/icons/icon-192.png" alt="PhayabanShift App Icon" width="88" height="88" />
  <h1>PhayabanShift — แอปตารางเวรพยาบาลส่วนตัว (PWA + Cloud Sync)</h1>
  <p>
    แอปจัดการตารางเวรพยาบาลส่วนตัว สไตล์ <strong>Apple iOS 26 Pastel Liquid Glass</strong><br />
    ลงเวรไว คำนวณรายได้อัตโนมัติ เช็กลิสต์ก่อนขึ้นเวร แจ้งเตือนล่วงหน้า ใช้งานออฟไลน์ได้ และซิงค์คลาวด์ข้ามเครื่องด้วย Google / Email
  </p>
  <p>
    <a href="https://phayabanshift.vercel.app/"><strong>เปิดใช้งานออนไลน์ (Live App)</strong></a>
    ·
    <a href="#สถาปัตยกรรมและ-flow-การทำงานหลัก">ภาพรวมระบบ</a>
    ·
    <a href="#เจาะลึกทุกหน้าจอ-และ-flow-การทำงานแต่ละฟังก์ชัน">ดูทุกหน้าจอ &amp; Flow</a>
    ·
    <a href="#การติดตั้งเป็นแอปบนมือถือ-pwa">ติดตั้งลงมือถือ</a>
    ·
    <a href="#การรันโปรเจกต์ในเครื่อง-local-development">รันในเครื่อง</a>
  </p>
</div>

---

## สถาปัตยกรรมและ Flow การทำงานหลัก

PhayabanShift ถูกออกแบบแบบ **Offline-First** ข้อมูลทุกอย่างบันทึกทันทีลงเครื่อง (`localStorage` + `IndexedDB`) เพื่อให้ใช้งานได้แม้ไม่มีอินเทอร์เน็ต และเมื่อผู้ใช้เข้าสู่ระบบ (Google / Email) จะซิงค์อัตโนมัติขึ้น **Supabase (Postgres + Private Storage)** แบบ **Zero-Data-Loss** (ข้อมูลเดิมในเครื่องไม่หาย)

```mermaid
flowchart LR
    U["ผู้ใช้ (iPhone / iPad / Desktop)"] --> UI["PhayabanShift UI\n(React 18 + Motion + Liquid Glass)"]
    UI --> LS["Local Persistence (0ms)\nlocalStorage + IndexedDB v2"]
    LS -->|"ออฟไลน์ใช้งานได้ 100%"| UI
    LS -->|"ออนไลน์ + ล็อกอินแล้ว\n(Debounced Auto-Sync 1.5s)"| SB["Supabase Cloud\n(Auth + Postgres RLS + Private Storage)"]
    SB -->|"เปิดบนเครื่องใหม่ / หลายเครื่อง"| LS
```

---

## เจาะลึกทุกหน้าจอ และ Flow การทำงานแต่ละฟังก์ชัน

### 1. ปฏิทินรายเดือน & ลงเวรเร็ว (`CalendarView` + `SidePanel`)

<table>
  <tr>
    <td width="50%" align="center">
      <strong>โหมดสว่าง (Peach Milk Light Mode)</strong><br />
      <img src="./docs/screenshots/calendar-light.png" alt="Calendar Light Mode" />
    </td>
    <td width="50%" align="center">
      <strong>โหมดมืด (WCAG Dark Mode)</strong><br />
      <img src="./docs/screenshots/calendar-dark.png" alt="Calendar Dark Mode" />
    </td>
  </tr>
</table>

**Flow การทำงาน:**
1. **เลือกโหมดแปรง (Brush Pill)** ด้านบนปฏิทิน:
   - โหมด **`เลือก / แก้เวลา`**: แตะที่วันที่ใดก็ได้เพื่อเปิดหน้าต่างแก้ไขละเอียด (`DayDetailModal`) และสามารถ **ปัดซ้าย–ขวาเพื่อเปลี่ยนเดือน** บนมือถือได้
   - โหมด **ลงเวรเร็ว (`เช้า`, `บ่าย`, `ดึก`, `OT`, `หยุด`, `ลา`, `ลบ`)**: แตะหรือ **ลากนิ้วผ่านหลายวันติดกัน (Drag-Paint)** เพื่อลงเวรทันที พร้อมเอฟเฟกต์เด้งและวงแสงพาสเทล
2. **ตรวจสอบความปลอดภัย & ชั่วโมงทำงานอัตโนมัติ**:
   - คำนวณชั่วโมงทำงานรวม, จำนวนแต่ละกะ และตรวจจับความเสี่ยง เช่น **บ่ายต่อเช้า (เวลาพัก `< 8 ชม.`)** หรือทำงานเกิน `16 ชม./วัน`
3. **ย้อนกลับได้ตลอด (`Undo`)**: ทุกการแก้ไขเก็บประวัติย้อนหลังได้สูงสุด 30 ขั้น (`Ctrl+Z` / `Cmd+Z` หรือปุ่มลูกศรด้านบน)
4. **แถบด้านข้าง (`SidePanel`)**: นับถอยหลัง **เวรถัดไป**, ตั้งเวลา **แจ้งเตือนก่อนขึ้นเวร**, และดู **สรุปรายได้สุทธิประจำเดือน** พร้อมปุ่ม **ซ่อนรายได้**

---

### 2. การใช้งานบนมือถือ & หน้าต่างแก้ไขละเอียดรายวัน (`Mobile PWA` + `DayDetailModal`)

<table>
  <tr>
    <td width="64%" align="center">
      <strong>หน้าต่างแก้ไขเวร เวลา โน้ต และเช็กลิสต์ (DayDetailModal)</strong><br />
      <img src="./docs/screenshots/day-detail-modal.png" alt="Day Detail Modal" />
    </td>
    <td width="36%" align="center">
      <strong>มุมมองมือถือ (Floating Topbar + Bottom Tab Bar)</strong><br />
      <img src="./docs/screenshots/mobile-view.png" alt="Mobile Responsive View" />
    </td>
  </tr>
</table>

**Flow การทำงาน (`DayDetailModal`):**
1. แตะวันที่ต้องการ (ในโหมด `เลือก / แก้เวลา`) → เปิด Modal (หรือ **Bottom Sheet ลากปิดได้** บนมือถือ)
2. **เพิ่ม/แก้ไขเวร**: กดปุ่ม **เพิ่มเวรด่วน** เพื่อเพิ่มได้มากกว่า 1 เวรในวันเดียว (เช่น `บ่าย + OT`), ปรับเวลาเริ่ม–จบด้วย **Custom Liquid Glass TimePicker** (เลือกง่ายทุก 15 นาที + ปุ่มเวลาด่วน ไม่ต้องพิมพ์เอง), และระบุชื่อวอร์ด
3. **โน้ต, เช็กลิสต์ & แจ้งเตือนเฉพาะวัน**: จดหมายเหตุประจำวัน, เพิ่ม/ติ๊กเช็กลิสต์ก่อนขึ้นเวร, และเลือกตั้งเตือนล่วงหน้าเฉพาะวันนั้น (เช่น 30 นาที / 1 ชม. / 2 ชม.)
4. **เชื่อมต่อปฏิทินภายนอก**: กดปุ่ม **`Google Cal`** ด้านล่างเพื่อส่งเวรวันนั้นเข้า Google Calendar ทันที แล้วกด **`บันทึกเวลา`** (สามารถกด `<` / `>` ด้านบนเพื่อเลื่อนไปแก้ไขวันก่อนหน้า/ถัดไปได้ต่อเนื่อง)

---

### 3. วนลูปแพทเทิร์นเวรอัตโนมัติ (`PatternModal`)

<div align="center">
  <img src="./docs/screenshots/pattern-modal.png" alt="Pattern Repeater Modal" width="760" />
</div>

**Flow การทำงาน:**
1. กดปุ่ม **`วนลูปเวร`** บนแถบด้านบน
2. เลือกจาก **สูตรวนเวรยอดนิยม** (เช่น `ช-ช-บ-บ-ด-ด-X-X`, `ช-บ-ด-X-X`, `ช-ช-ช-ช-ช-X-X`) หรือแตะเพิ่ม/ลบเวรเพื่อจัดลำดับรอบเอง
3. เลือก **วันที่เริ่มต้น** ผ่าน `GlassSelect` (รูปแบบปฏิทิน 7 คอลัมน์)
4. กด **`ลงตารางอัตโนมัติ`** → ระบบเติมเวรวนซ้ำจนจบเดือนทันที โดย **เก็บหมายเหตุ, เช็กลิสต์ และการตั้งเตือนรายวันเดิมไว้ครบถ้วน**

---

### 4. รายการเวรเรียงวัน (`AgendaView`) & สถิติรายปี (`AnnualView`)

<table>
  <tr>
    <td width="50%" align="center">
      <strong>รายการเวรแบบเรียงวัน (Agenda View)</strong><br />
      <img src="./docs/screenshots/agenda-view.png" alt="Agenda View" />
    </td>
    <td width="50%" align="center">
      <strong>สถิติรายปี &amp; กราฟแท่ง 12 เดือน (Annual View)</strong><br />
      <img src="./docs/screenshots/annual-stats.png" alt="Annual Statistics View" />
    </td>
  </tr>
</table>

**Flow การทำงาน:**
- **รายการเวร (`AgendaView`)**: แสดงเฉพาะวันที่มีเวร/โน้ต/เช็กลิสต์เรียงตามลำดับวันที่ พร้อมช่วงเวลา วอร์ด และชั่วโมงรวมต่อวัน แตะที่แถวใดก็ได้เพื่อเปิดแก้ไขทันที
- **สถิติรายปี (`AnnualView`)**:
  1. สรุป KPI ตลอดปี พ.ศ. ที่เลือก: **ชั่วโมงทำงานรวม**, **จำนวนเวรแยกกะ**, **ประมาณการรายได้ทั้งปี** (พร้อมปุ่ม **ซ่อนรายได้**), และ **เดือนที่งานหนักที่สุด**
  2. **กราฟแท่ง 12 เดือนแบบ Interactive**: แตะหรือวางเมาส์เพื่อดูสรุปรายเดือน และกดข้ามไปยังเดือนนั้นในปฏิทินได้ทันที
  3. **สูตรคำนวณรายได้สุทธิ**:
     `รายได้สุทธิ = (เงินเดือนฐาน + พ.ต.ส.) + (ค่าเวรเช้า + บ่าย + ดึก + เวรสร้างเอง) + ค่า OT (/ชม. หรือ /เวร) + รายรับอื่นๆ − รายหัก`

---

### 5. ตั้งค่าเวลาเวร, Background Studio & ปรับขนาดรูป (`SettingsView` + `ImageAdjustModal`)

<div align="center">
  <img src="./docs/screenshots/settings-studio.png" alt="Settings Cloud Sync, Shift Presets & Background Studio" width="840" />
</div>

**Flow การทำงาน:**
1. **ตั้งค่าเวลาเวรมาตรฐาน**: แก้เวลาเริ่ม–จบของแต่ละกะด้วย `TimePicker`, กด **`อัปเดตเวลาให้เวรเดิมในเดือนนี้ด้วย`** เพื่อซิงค์เวรที่ลงไปแล้ว, หรือสร้าง **ประเภทเวรใหม่** (เช่น `ควงบ่าย`, `On-call`) พร้อมระบุค่าเวร (`/เวร` หรือ `/ชม.`)
2. **Background Studio (พื้นหลังปฏิทิน)**:
   - กด **`อัปโหลดรูปจากคลังภาพ`** หรือลากรูปมาวาง → หากอัปโหลด 1 รูปจะเปิดหน้าต่าง **`ImageAdjustModal`** ทันที
   - ปรับ **ย่อ–ขยาย (`40%–250%`)**, **Pinch-to-Zoom 2 นิ้ว**, **ลากจัดตำแหน่ง 2 มิติ**, สลับโหมด **เต็มกรอบ (`Cover`) / พอดีรูป (`Contain`)**, **หมุน 90°**, และปรับ **ความชัด (`Opacity`) / ความเบลอ (`Blur`)**
   - บันทึกรูปลง **IndexedDB** (และซิงค์ขึ้น Supabase Private Storage เมื่อล็อกอิน) สามารถลากขยับบนกล่องพรีวิวสดหรือกด **`ปรับขนาด / จัดตำแหน่ง`** ซ้ำได้ตลอดเวลา

---

### 6. รูปโปรไฟล์คาวาอี้, เรทค่าตอบแทน, รายรับ–รายหัก & ซิงค์ปฏิทิน/สำรองข้อมูล

<div align="center">
  <img src="./docs/screenshots/settings-profile-rates.png" alt="Avatar Studio, Pay Rates, Extra Allowances and Backup" width="840" />
</div>

**Flow การทำงาน:**
1. **Kawaii Avatar Studio**: เลือกอวาตาร์พาสเทล 6 ตัว (`Ribbon Kitty`, `Pink Bunny`, `Fluffy Pup`, `Lilac Bunny`, `Pudding Pup`, `Mint Froggy`) หรืออัปโหลดรูปตัวเองพร้อมหน้าต่าง **ครอปวงกลม + ย่อ–ขยาย (`50%–300%`) + หมุน 90°** (เก็บต้นฉบับใน IndexedDB เพื่อให้กดกลับมาปรับขนาดซ้ำได้ไม่เสียขอบ)
2. **อัตราเงินเดือน/ค่าเวร & ค่าอื่นๆ รายเดือน**:
   - กรอกเงินเดือนฐาน, พ.ต.ส., ค่าเวรเช้า/บ่าย/ดึก/OT (สลับหน่วย `/ชม.` หรือ `/เวร` ได้) และเรทของเวรที่สร้างเอง
   - เพิ่ม **ค่าอื่นๆ รายเดือน** ทั้งฝั่ง **`+ รายรับ`** (เช่น ค่าใบประกอบวิชาชีพ, ค่าหอพิเศษ, ไม่ทำเวชปฏิบัติ) และ **`− รายหัก`** (เช่น ประกันสังคม, กบข.) พร้อมสวิตช์เปิด/ปิดแต่ละรายการชั่วคราว
3. **เชื่อมต่อปฏิทินภายนอก & สำรองข้อมูล**:
   - ส่งออก/นำเข้าไฟล์ **`.ics`** (ใช้ได้กับ Apple Calendar, Google Calendar, Outlook) ทั้งแบบรายเดือนและทั้งปี
   - ส่งออก **CSV** (UTF-8 BOM เปิดใน Excel ภาษาไทยไม่เพี้ยน) และ **ดาวน์โหลด/กู้คืนไฟล์สำรอง JSON (`.json`)**

---

### 7. ระบบบัญชีผู้ใช้, Google Login & Cloud Sync ข้ามเครื่อง (`AuthModal` + `SyncConflictModal`)

<div align="center">
  <img src="./docs/screenshots/auth-modal.png" alt="Cloud Sync Login & Google Sign-In Modal" width="760" />
</div>

**Flow การทำงาน (Zero-Data-Loss Migration):**
```mermaid
flowchart TD
    A["กด เข้าสู่ระบบ (Google หรือ Email/Password)"] --> B{"ตรวจสอบข้อมูลบน Cloud\n(Supabase user_schedules)"}
    B -- "บัญชีใหม่ (ยังไม่มีข้อมูลบน Cloud)" --> C["อัปโหลดข้อมูลเดิมทั้งหมดจากเครื่องนี้ขึ้น Cloud อัตโนมัติ\n(ข้อมูลเดิมอยู่ครบ 100%)"]
    B -- "มีข้อมูลบน Cloud แล้ว + เครื่องนี้ยังว่าง" --> D["ดึงตารางเวร เรทค่าเวร ธีม และรูปภาพจาก Cloud ลงเครื่อง"]
    B -- "มีข้อมูลจริงทั้ง 2 ฝั่ง" --> E["เปิด SyncConflictModal ให้เลือก:\n1. รวมข้อมูลทั้ง 2 ฝั่ง (Merge - แนะนำ)\n2. ใช้ข้อมูลจากคลาวด์\n3. ใช้ข้อมูลจากเครื่องนี้"]
    C --> F["เปิด Auto-Sync (ซิงค์อัตโนมัติทุกการแก้ไข + เมื่อกลับมาออนไลน์)"]
    D --> F
    E --> F
```
- **ความปลอดภัย**: ใช้ Supabase Row-Level Security (RLS) แยกสิทธิ์ข้อมูลและโฟลเดอร์รูปภาพเฉพาะบัญชีเจ้าของเท่านั้น
- **ออกจากระบบอย่างปลอดภัย**: เมื่อกดออกจากระบบสามารถเลือกได้ว่าจะ **เก็บข้อมูลไว้ในเครื่องนี้ต่อ** หรือ **ล้างข้อมูลออกจากเครื่องนี้**

---

### 8. 6 ธีมพาสเทล + กำหนดสีเอง + โหมดมืด (`Theme Picker`)

<div align="center">
  <img src="./docs/screenshots/theme-popover.png" alt="Pastel Theme Picker Popover" width="840" />
</div>

**Flow การทำงาน:**
- กดปุ่ม **`ธีม`** มุมขวาบน → เลือก 6 ชุดสีพาสเทล (`Peach Milk`, `Sakura Pink`, `Matcha Latte`, `Lilac Dream`, `Baby Sky`, `Butter Cream`) หรือเลือก **สีที่กำหนดเอง** ด้วย Color Picker (ระบบคำนวณ WCAG Contrast ให้ตัวอักษรอ่านชัดอัตโนมัติ) พร้อมสลับ **โหมดสว่าง / โหมดมืด** และปรับสีแถบสถานะ iOS Dynamic Island แบบเรียลไทม์

---

## การติดตั้งเป็นแอปบนมือถือ (PWA)

- **iPhone / iPad (Safari)**: เปิด https://phayabanshift.vercel.app/ → กดปุ่ม **Share (แชร์)** → เลือก **Add to Home Screen (เพิ่มไปยังหน้าจอโฮม)** → จะได้ไอคอนแอปเต็มจอไร้ขอบหลัง Dynamic Island และใช้งานแบบออฟไลน์ได้
- **Android (Chrome)**: กดเมนู **`⋮`** → เลือก **Install app (ติดตั้งแอป)** หรือกดปุ่ม **ติดตั้งแอป** บนแถบด้านบน

---

## การรันโปรเจกต์ในเครื่อง (Local Development)

### Tech Stack
- **Frontend**: React 18.3 + TypeScript 5.7 + Vite 5.4 + `motion` (`motion/react`) + `lucide-react`
- **Local Storage & Offline**: `localStorage` + IndexedDB v2 (`nurseshift_media_db`) + Service Worker (`public/sw.js`)
- **Cloud Auth & Sync**: Supabase (`@supabase/supabase-js`, Auth + Postgres RLS + Private Storage Bucket)

### คำสั่งติดตั้งและรัน
```bash
# 1. ติดตั้ง dependencies
npm install

# 2. (ตัวเลือกเสริมสำหรับ Cloud Sync) คัดลอกไฟล์ .env.example เป็น .env.local แล้วใส่ค่า Supabase
cp .env.example .env.local

# 3. รัน Local Dev Server (เข้าจากมือถือใน Wi-Fi เดียวกันได้)
npm run dev -- --host

# 4. ตรวจสอบ TypeScript และ Build สำหรับ Production
npm run build
```

---

## โครงสร้างไฟล์หลัก (Project Structure)

```text
nurse-shift-scheduler/
├── index.html                        # PWA meta, iOS full-bleed status bar, anti-flash theme init
├── .env.example                      # ตัวอย่างตัวแปรสภาพแวดล้อม Supabase
├── public/
│   ├── manifest.webmanifest          # Web App Manifest
│   ├── sw.js                         # Service Worker (Offline cache & notification click)
│   ├── apple-touch-icon.png          # 180×180 PNG สำหรับ iOS Home Screen
│   └── icons/avatars/                # 6 Kawaii Avatars + PWA PNG/SVG Icons
├── docs/screenshots/                 # ภาพหน้าจอจริงทั้ง 11 มุมมองสำหรับ README
└── src/
    ├── App.tsx                       # Root state, Undo stack (30), Cloud Auto-Sync & Modals
    ├── types.ts                      # Data schemas (AppState, PayRates, BgConfig, Stats)
    ├── lib/supabase.ts               # Supabase client initialization
    ├── components/                   # CalendarView, AgendaView, AnnualView, SettingsView, SidePanel,
    │                                 # DayDetailModal, PatternModal, ImageAdjustModal, BgLayer,
    │                                 # AuthModal, SyncConflictModal, GlassSelect, TimePicker,
    │                                 # AnimatedNumber, LoadingSplash
    ├── data/                         # themes.ts (6 Pastel Themes + WCAG), avatars.ts (512×512 crop)
    ├── utils/                        # schedule.ts, storage.ts, cloudSync.ts, pwa.ts
    └── styles/                       # liquid-glass.css, animations.css
```
