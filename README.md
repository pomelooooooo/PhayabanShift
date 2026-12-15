<div align="center">
  <img src="./public/icons/icon-192.png" alt="PhayabanShift App Icon" width="84" height="84" />
  <h1>PhayabanShift — ตารางเวรพยาบาลส่วนตัว (PWA)</h1>
  <p>
    แอปจัดการตารางเวรพยาบาลส่วนตัว สไตล์ <strong>Apple iOS 26 Pastel Liquid Glass</strong><br />
    ลงเวรไว คำนวณรายได้อัตโนมัติ เช็กลิสต์ก่อนขึ้นเวร แจ้งเตือนล่วงหน้า และใช้งานแบบออฟไลน์ได้เต็มรูปแบบ
  </p>
  <p>
    <a href="https://phayabanshift.vercel.app/"><strong>เปิดใช้งานออนไลน์ (Live App)</strong></a>
    ·
    <a href="#ภาพตัวอย่างหน้าจอ-screenshots">ดูภาพหน้าจอ</a>
    ·
    <a href="#คู่มือการใช้งานเบื้องต้น-how-to-use">วิธีใช้งาน</a>
    ·
    <a href="#การรันโปรเจกต์ในเครื่อง-local-development">รันในเครื่อง</a>
  </p>
</div>

---

## ภาพตัวอย่างหน้าจอ (Screenshots)

### ปฏิทินรายเดือน — โหมดสว่าง & โหมดมืด (Light / Dark Mode)
<table>
  <tr>
    <td width="50%" align="center">
      <strong>Peach Milk (Light Mode)</strong><br />
      <img src="./docs/screenshots/calendar-light.png" alt="PhayabanShift Calendar Light Mode" />
    </td>
    <td width="50%" align="center">
      <strong>Dark Mode (WCAG Contrast)</strong><br />
      <img src="./docs/screenshots/calendar-dark.png" alt="PhayabanShift Calendar Dark Mode" />
    </td>
  </tr>
</table>

### แก้ไขละเอียดรายวัน & การใช้งานบนมือถือ (Day Detail & Mobile PWA)
<table>
  <tr>
    <td width="64%" align="center">
      <strong>หน้าต่างแก้ไขเวร เวลา โน้ต และเช็กลิสต์</strong><br />
      <img src="./docs/screenshots/day-detail-modal.png" alt="Day Detail Modal" />
    </td>
    <td width="36%" align="center">
      <strong>มุมมองมือถือ (Bottom Tab Bar)</strong><br />
      <img src="./docs/screenshots/mobile-view.png" alt="Mobile Responsive View" />
    </td>
  </tr>
</table>

### รายการเวร สถิติรายปี และหน้าตั้งค่า (Agenda, Annual Stats & Studio)
<table>
  <tr>
    <td width="33.3%" align="center">
      <strong>รายการเวรเรียงวัน (Agenda)</strong><br />
      <img src="./docs/screenshots/agenda-view.png" alt="Agenda View" />
    </td>
    <td width="33.3%" align="center">
      <strong>สถิติรายปี & กราฟ 12 เดือน</strong><br />
      <img src="./docs/screenshots/annual-stats.png" alt="Annual Statistics View" />
    </td>
    <td width="33.3%" align="center">
      <strong>ตั้งค่าเวลาเวร & Background Studio</strong><br />
      <img src="./docs/screenshots/settings-studio.png" alt="Settings & Background Studio" />
    </td>
  </tr>
</table>

---

## ฟีเจอร์หลัก (Key Features)

- **ลงเวรเร็ว & วนลูปตารางทั้งเดือน**
  - **Quick Paint & Drag-Paint**: เลือกแปรงเวร (`เช้า`, `บ่าย`, `ดึก`, `OT`, `หยุด`, `ลา`, `ลบ`) แล้วแตะหรือลากนิ้วลงบนปฏิทินได้ทันที
  - **วนลูปแพทเทิร์นเวร**: กำหนดรอบเวร (เช่น `ช-ช-บ-บ-ด-X-X`) แล้วเติมลงทั้งเดือนอัตโนมัติ โดยไม่ทับโน้ตและเช็กลิสต์เดิม
  - **ปัดซ้าย–ขวาเปลี่ยนเดือน** บนมือถือ พร้อมปุ่ม **Undo (`Ctrl+Z` / `Cmd+Z`)** ย้อนกลับได้สูงสุด 30 ขั้น
- **แก้ไขละเอียดรายวัน (`DayDetailModal`)**
  - เพิ่ม/ลบ/สลับหลายเวรในวันเดียวได้ พร้อมตัวเลือกเวลา **Liquid Glass TimePicker** (เลือกง่ายทุก 15 นาที + ปุ่มเวลาด่วน ไม่ต้องพิมพ์เอง)
  - ใส่ **วอร์ด/สถานที่**, **หมายเหตุประจำวัน**, **เช็กลิสต์ก่อนขึ้นเวร**, และ **เวลาแจ้งเตือนเฉพาะวัน**
  - แจ้งเตือนอัตโนมัติเมื่อพบเวรที่ **เวลาพักน้อยกว่า 8 ชั่วโมง** (เช่น บ่ายต่อเช้า) หรือทำงานเกิน 16 ชม./วัน
- **คำนวณรายได้ & สถิติรายปี (`SidePanel` + `AnnualView`)**
  - คำนวณสรุปรายได้สุทธิ: `ฐานเงินเดือน + ค่าประจำตำแหน่ง + ค่าเวร (เช้า/บ่าย/ดึก/เวรสร้างเอง) + OT (/ชม. หรือ /เวร) + รายรับอื่นๆ - รายหัก`
  - มีปุ่ม **ซ่อน/แสดงรายได้ (Privacy Mask)**, กราฟแท่ง 12 เดือนแบบ Interactive, และสรุปเดือนที่งานหนักที่สุด
- **Background Studio & Kawaii Avatar Studio**
  - อัปโหลดรูปพื้นหลังปฏิทินและรูปโปรไฟล์จากเครื่อง เก็บลง **IndexedDB** แยกจาก LocalStorage (ไม่เต็ม 5MB)
  - รองรับหน้าต่าง **ย่อ–ขยาย จัดตำแหน่ง และหมุนรูป (`ImageAdjustModal`)** ทั้งการลากนิ้ว/เมาส์, **Pinch-to-Zoom 2 นิ้ว**, สไลเดอร์ (`40%–250%`), โหมด **เต็มกรอบ / พอดีรูป**, และปรับ `Opacity` / `Blur` สดๆ
  - มี **6 อวาตาร์คาวาอี้พาสเทล** (`Ribbon Kitty`, `Pink Bunny`, `Fluffy Pup`, `Lilac Bunny`, `Pudding Pup`, `Mint Froggy`) พร้อมหน้า Loading Splash แบบ Orbital 6-Avatar
- **6 ธีมพาสเทล + กำหนดสีเอง + โหมดมืด**
  - `Peach Milk`, `Sakura Pink`, `Matcha Latte`, `Lilac Dream`, `Baby Sky`, `Butter Cream` และ Color Picker ที่คำนวณความคมชัดตัวอักษร (WCAG Contrast) ให้อัตโนมัติทั้ง Light & Dark Mode
- **PWA ออฟไลน์ + แจ้งเตือน + ซิงค์ปฏิทิน**
  - ติดตั้งลงหน้าจอหลัก iPhone / Android / Desktop ใช้งานได้แม้ไม่มีอินเทอร์เน็ต
  - ส่งออก/นำเข้า **`.ics`** (Apple Calendar / Google Calendar / Outlook), ส่งข้อมูลไป **Google Calendar**, ส่งออก **CSV** (เปิดใน Excel ภาษาไทยไม่เพี้ยน), และ **สำรอง/กู้คืนข้อมูล JSON**

---

## คู่มือการใช้งานเบื้องต้น (How to Use)

### 1. การลงเวรและแก้ไขเวลา
1. **ลงเวรแบบเร็ว**: แตะปุ่มประเภทเวรด้านบนปฏิทิน (เช่น `เช้า`, `บ่าย`, `ดึก`) แล้วแตะหรือลากผ่านวันที่ต้องการ
2. **แก้ไขเวลาและโน้ต**: เลือกโหมด **`เลือก / แก้เวลา`** แล้วแตะที่วันที่ต้องการ เพื่อเปิดหน้าต่างแก้ไขเวลาเริ่ม–จบ, วอร์ด, โน้ต และเช็กลิสต์
3. **จัดเวรทั้งเดือนในคลิกเดียว**: กดปุ่ม **`วนลูปเวร`** บนแถบด้านบน กำหนดลำดับเวรและวันเริ่มต้น ระบบจะลงตารางให้ทั้งเดือน

### 2. การตั้งค่าเวลาเวรและคำนวณรายได้
1. ไปที่แท็บ **`ตั้งค่า`** → ปรับเวลาเริ่ม–จบมาตรฐานของแต่ละเวร หรือเพิ่ม **ประเภทเวรใหม่** พร้อมระบุค่าเวร (`/เวร` หรือ `/ชม.`)
2. เลื่อนลงมาที่ส่วน **ข้อมูลส่วนตัว & อัตราเงินเดือน/ค่าเวร** เพื่อกรอกเงินเดือนฐาน, พ.ต.ส., ค่าเวรแต่ละกะ, และ **ค่าอื่นๆ รายเดือน** (`+ รายรับ` หรือ `− รายหัก` เช่น ค่าใบประกอบวิชาชีพ, ประกันสังคม)
3. ดูสรุปสลิปรายเดือนได้ทันทีที่แถบด้านขวา (หรือด้านล่างบนมือถือ) และดูภาพรวมทั้งปีที่แท็บ **`สถิติรายปี`**

### 3. การตกแต่งพื้นหลัง รูปโปรไฟล์ และปรับขนาดรูป
1. ที่แท็บ **`ตั้งค่า`** → **Background Studio**: กด **`อัปโหลดรูปจากคลังภาพ`** (หรือลากรูปมาวาง)
   - เมื่ออัปโหลด 1 รูป หน้าต่างปรับขนาดจะเปิดขึ้นทันที สามารถ **ลากเพื่อจัดตำแหน่ง**, **ถ่างนิ้ว/เลื่อนเมาส์เพื่อย่อ–ขยาย (`40%–250%`)**, สลับ **เต็มกรอบ / พอดีรูป**, หรือ **หมุน 90°**
   - หลังบันทึกแล้ว ยังสามารถลากขยับรูปบนกล่องพรีวิวสด หรือกด **`ปรับขนาด / จัดตำแหน่ง`** เพื่อแก้ซ้ำได้ตลอด
2. ที่ **Avatar Studio**: เลือกตัวละครพาสเทล 6 แบบ หรืออัปโหลดรูปตัวเองพร้อมครอปวงกลมและปรับซูมได้ตามใจ
3. เปลี่ยนธีมสีและโหมดมืด/สว่างได้ที่ปุ่ม **`ธีม`** มุมขวาบน

### 4. การติดตั้งเป็นแอปบนมือถือ (PWA) & ซิงค์ข้อมูล
- **iPhone / iPad (Safari)**: เปิด https://phayabanshift.vercel.app/ → กดปุ่ม **Share (แชร์)** → เลือก **Add to Home Screen (เพิ่มไปยังหน้าจอโฮม)**
- **Android (Chrome)**: กดเมนู **`⋮`** → เลือก **Install app (ติดตั้งแอป)** หรือกดปุ่ม **ติดตั้งแอป** บนแถบด้านบน
- **สำรองข้อมูล**: แนะนำให้กด **ส่งออกสำรองข้อมูล (.json)** ในหน้าตั้งค่าเป็นระยะ เพื่อเก็บตารางเวรและเรทค่าเวรไว้ย้ายเครื่องหรือกู้คืนได้ทุกเมื่อ

---

## การรันโปรเจกต์ในเครื่อง (Local Development)

### เทคโนโลยีที่ใช้ (Tech Stack)
- **Framework**: React 18.3 + TypeScript 5.7 + Vite 5.4
- **Animation & Icons**: `motion` (`motion/react`) + `lucide-react`
- **Storage & Offline**: `localStorage` + IndexedDB v2 (`nurseshift_media_db`) + Service Worker (`public/sw.js`)

### คำสั่งติดตั้งและรัน
```bash
# 1. ติดตั้ง dependencies
npm install

# 2. รัน Local Dev Server (รองรับเปิดทดสอบจากมือถือใน Wi-Fi เดียวกัน)
npm run dev -- --host

# 3. ตรวจสอบ TypeScript และ Build สำหรับ Production
npm run build

# 4. พรีวิวไฟล์ Production Build
npm run preview
```

---

## โครงสร้างไฟล์หลัก (Project Structure)

```text
nurse-shift-scheduler/
├── index.html                  # PWA meta, iOS full-bleed status bar, anti-flash theme init
├── public/
│   ├── manifest.webmanifest    # Web App Manifest
│   ├── sw.js                   # Service Worker (Offline cache & notification click)
│   └── icons/avatars/          # 6 Kawaii Avatars + PWA PNG/SVG Icons
├── docs/screenshots/           # ภาพตัวอย่างหน้าจอสำหรับ README
└── src/
    ├── App.tsx                 # Root state, Undo stack (30), Views & Modals orchestration
    ├── types.ts                # Data schemas (AppState, PayRates, BgConfig, Stats)
    ├── components/             # CalendarView, AgendaView, AnnualView, SettingsView, SidePanel,
    │                           # DayDetailModal, PatternModal, ImageAdjustModal, BgLayer,
    │                           # GlassSelect, TimePicker, AnimatedNumber, LoadingSplash
    ├── data/                   # themes.ts (6 Pastel Themes + WCAG contrast), avatars.ts
    ├── utils/                  # schedule.ts (Stats, CSV/ICS), storage.ts (LocalStorage/IDB), pwa.ts
    └── styles/                 # liquid-glass.css, animations.css
```
