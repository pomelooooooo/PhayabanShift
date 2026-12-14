# PhayabanShift — Project Rules & Critical Invariants

เอกสารกฎหลักสำหรับ Agent เมื่อทำงานในโปรเจกต์ **PhayabanShift** (Personal Nurse Shift Scheduler PWA)  
สำหรับรายละเอียดโครงสร้างไฟล์และ Data Schema เต็มรูปแบบ ให้อ้างอิงเพิ่มเติมที่ [PROJECT_KNOWLEDGE.md](./PROJECT_KNOWLEDGE.md)

## 1. Product Identity & UX Principles
- **Personal Single-Nurse App**: แอปนี้สำหรับพยาบาลใช้งานส่วนตัวคนเดียวเท่านั้น **ห้าม**เพิ่มมุมมองตารางทีม/จัดเวรหลายคนกลับมา เว้นแต่ผู้ใช้สั่งโดยตรง
- **Design Language**: สไตล์ **Apple iOS 26 Pastel Liquid Glass** โทนน่ารักเหมาะกับผู้หญิง ภาษาไทย รองรับ Light + Dark Mode, 6 Pastel Themes (`peach`, `sakura`, `matcha`, `lilac`, `sky`, `butter`) และ Custom WCAG Color
- **Custom Controls Only**:
  - **ห้ามใช้ native `<select>`** — ใช้ `GlassSelect` ([src/components/GlassSelect.tsx](./src/components/GlassSelect.tsx)) เสมอ เพื่อคุมดีไซน์ Dark Mode และ Mobile Bottom Sheet
  - **ห้ามใช้ raw `<input type="time">` หรือให้พิมพ์เวลาเอง** — ใช้ `TimePicker` ([src/components/TimePicker.tsx](./src/components/TimePicker.tsx)) เสมอ
- **Avatars & Loading Splash**:
  - ใช้ไฟล์อวาตาร์จริง 6 ตัวใน `public/icons/avatars/` (`kitty`, `melody`, `cinnamo`, `kuromi`, `purin`, `keroppi`) หรือรูปอัปโหลดใน IndexedDB — **ห้าม**วาด SVG หยาบๆ แทนอวาตาร์
  - `LoadingSplash` ([src/components/LoadingSplash.tsx](./src/components/LoadingSplash.tsx)) ต้องคงรูปแบบ **Zero-Text** (~1.6s) Orbital 6-Avatar Cascade + Center App Icon + Circular Portal Reveal (พร้อม `prefers-reduced-motion` และ fallback)

## 2. User Workflow & Deployment Guardrails
- **Local Test Before Deploy (บังคับ)**: ห้ามรัน `git push origin main` เพื่อ Deploy เองโดยพลการ ให้รันตรวจสอบ `npx tsc --noEmit && npm run build` และเปิด Local Dev Server (`npm run dev -- --host`) ให้ผู้ใช้ทดสอบบนเครื่อง/มือถือก่อน แล้วจึง Deploy เมื่อผู้ใช้ยืนยันชัดเจน (เช่น "โอเค deploy เลย")
- **Production Target**: Production อยู่ที่ **Vercel** (`https://phayabanshift.vercel.app/`) ซึ่ง auto-deploy จาก GitHub `https://github.com/pomelooooooo/PhayabanShift` branch `main` (ไฟล์ `netlify.toml` เป็นไฟล์เก่าที่ค้างไว้ — อย่าถือว่า Netlify คือ production)
- **Major UI / Animation Changes**: สำหรับการออกแบบ UI หรือ Animation ใหม่ขนาดใหญ่ ให้เสนอแผนการออกแบบ (และ HTML preview mockup เมื่อเหมาะสม) ให้ผู้ใช้พิจารณาก่อนแก้ไขโค้ดจริง
- **Multi-Track Requests**: หากผู้ใช้สั่งหลายงาน/หลายหัวข้อ ให้ติดตามและส่งมอบให้ครบทุกหัวข้อ ห้ามตกหล่น
- **Keep Knowledge Synced**: ทุกครั้งที่มีการเพิ่ม Feature, Data Field, Storage Key, Z-Index Layer หรือเปลี่ยนแนวทางสำคัญ ต้องอัปเดต [PROJECT_KNOWLEDGE.md](./PROJECT_KNOWLEDGE.md) ด้วยเสมอ
- **Language**: สื่อสารกับผู้ใช้เป็นภาษาไทยที่กระชับและชัดเจน

## 3. Critical Technical Invariants (ห้ามทำพัง)
1. **Theme Token Scoping**: เขียน CSS variables ของธีมด้วย `:root[data-theme="..."]` และ `:root[data-mode="dark"]` เท่านั้น **ห้าม**เขียน `[data-theme="..."]` ลอยๆ เพราะจะทำให้สีตัวอักษรในปุ่ม Swatch กลืนกับพื้นหลังใน Dark Mode
2. **iOS Safari Floating Bottom Bar**: ใน `@media (max-width: 768px)` ตัว `.topbar` **ต้องคง `backdrop-filter: none`** และใส่ blur ไว้ที่ `.topbar::before` เสมอ (ห้ามใส่ `backdrop-filter` หรือ `transform` บน `.topbar` โดยตรง เพราะจะสร้าง Containing Block ขัง `<nav class="segmented">` ที่เป็น `position: fixed`)
3. **ห้ามใส่ `position: relative` บน `.glass-lensing`**: คลาสนี้ใช้ร่วมกับ `.topbar` (`position: sticky`) และ `.segmented` (`position: fixed` บนมือถือ) และ `animations.css` โหลดทีหลัง `liquid-glass.css`
4. **Full-Bleed หลัง Dynamic Island (iOS PWA)**:
   - คง `apple-mobile-web-app-status-bar-style="black-translucent"` และ `viewport-fit=cover` ใน [index.html](./index.html)
   - ใช้ `body::before { position: fixed; inset: 0; z-index: -1; }` สำหรับพื้นหลัง Aurora (ห้ามใช้ `background-attachment: fixed` บน iOS)
   - คงการอัปเดต `<meta name="theme-color">` แบบ dynamic ใน [src/data/themes.ts](./src/data/themes.ts) และการเรียก `applyThemeToDom(loadThemeConfig())` แบบ synchronous ใน [src/main.tsx](./src/main.tsx) ก่อน `createRoot`
5. **iOS Home Screen Icon**: คงไฟล์ PNG `public/apple-touch-icon.png` (180×180) และ `public/icons/icon-192.png` ไว้เสมอ (iOS Safari ไม่รองรับ SVG สำหรับ `apple-touch-icon`)
6. **Mobile Layout Symmetry & Auto-Zoom Prevention**:
   - Responsive ต้องรองรับครบตั้งแต่ Mobile (`<= 380px`, `430px`, `480px`, `640px`, `768px`), iPad Portrait (`769px–1120px`), จนถึง Desktop / iPad Pro 13" Landscape (`> 1120px`)
   - คู่ `TimePicker` เริ่ม–จบเวรทุกตำแหน่ง (`.preset-times-wrap`, `.add-shift-times`, `.shift-time-range`) บนมือถือ (`<= 768px`) **ต้องอยู่บรรทัดเดียวกันแบบ 50/50** ด้วย CSS Grid `minmax(0, 1fr) auto minmax(0, 1fr)` ห้ามปล่อยให้ `flex-wrap` ตกบรรทัด
   - ปุ่มชุดท้าย Modal, แถว Input + ปุ่ม และฟอร์มตั้งค่าต้องจัด Grid สมมาตรความสูงเท่ากัน
   - บน `<= 768px` คง `font-size: 16px` บน `.input-field`, `.select-field`, `.input-sm`, `.input-group-control` เพื่อกัน iOS Safari ซูมหน้าจออัตโนมัติ
7. **Non-Conflicting Mobile Touch Gestures**:
   - `CalendarView`: เปิด `drag="x"` ปัดเปลี่ยนเดือน **เฉพาะเมื่อ `activeBrush === 'select'`** เท่านั้น เพื่อไม่ให้ชนกับการลากนิ้วระบายเวร
   - `DayDetailModal`, `PatternModal`, `GlassSelect`: เปิด `drag="y"` ลากปิด Bottom Sheet เฉพาะ `<= 768px` โดยใช้ `dragListener={false}` + `useDragControls()` ผูกที่ Grab Handle / Header เท่านั้น
8. **Verified Z-Index Stack**:
   - `body::before` (`-1`) < `.app-shell::before` Top Scrim (`35`) < `.topbar` (`40`) < `.segmented` Mobile Bottom Bar (`55`) < `.popover` Theme Picker (`60`) < `.modal-backdrop` (`120`) < `.toast` (`200`) < `.gs-popover` / `.gs-backdrop` GlassSelect (`320`) < `.loading-splash` (`900`) < `.splash-portal-outer/inner` (`910`) < `.tp-popover` TimePicker (`1400` inline)
9. **Backward-Compatible Persistence**:
   - คง Storage Keys: `nurseshift_personal_v3`, `nurseshift_personal_theme_v3`, และ IndexedDB v2 `nurseshift_media_db` (`wallpapers`, `avatars`)
   - ทุกการโหลดและกู้คืน JSON Backup ต้องผ่าน `sanitizePayRates()` ใน [src/utils/storage.ts](./src/utils/storage.ts) และรองรับทั้ง `app: 'PhayabanShift'` และ `'NurseShift'`
10. **PWA Service Worker Cache Busting**: เมื่อมีการแก้ไข `index.html`, `manifest.webmanifest`, หรือไฟล์ใน `public/` ต้องเพิ่มเลขเวอร์ชัน `CACHE_NAME` ใน [public/sw.js](./public/sw.js) เสมอ (ปัจจุบัน `nurseshift-cache-v5`)
