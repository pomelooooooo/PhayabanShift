# PhayabanShift — แอปตารางเวรพยาบาลส่วนตัว (PWA)

แอปจัดการตารางเวรพยาบาลส่วนตัว สไตล์ **Apple iOS 26 Pastel Liquid Glass** สร้างด้วย **React 18 + Vite 5 + TypeScript + Lucide Icons** รองรับการใช้งานทั้งบนมือถือ, iPad และ Desktop รวมถึงใช้งานแบบ **Offline (PWA)**

## ฟีเจอร์หลัก
- **ปฏิทินรายเดือน & รายการเวร**: แตะลงเวรเร็ว (Quick Paint), วนลูปแพทเทิร์นเวรอัตโนมัติทั้งเดือน, และ Popup รายละเอียดวัน (Bottom Sheet บนมือถือ) พร้อมตัวเลือกเวลา **Custom Liquid Glass Time Picker**
- **ตั้งค่าเวลาเวร & พื้นหลัง**: กำหนดเวลาเวรแต่ละประเภทด้วย Dropdown, เพิ่มประเภทเวรใหม่, อัปโหลดรูปภาพพื้นหลังจากคลังภาพเก็บใน IndexedDB พร้อมปรับ **Opacity / Blur / ตำแหน่งรูป**
- **Avatar โปรไฟล์น่ารัก**: ชุด Avatar คาวาอี้พาสเทล 6 ตัว + คลัง Avatar ส่วนตัว (อัปโหลดครอปวงกลมอัตโนมัติ)
- **คำนวณรายได้ & สถิติรายปี**: คำนวณฐานเงินเดือน + ค่าประจำ + ค่าเวรบ่าย/ดึก + ค่า OT, ปุ่มลูกตาซ่อน/แสดงรายได้, กราฟ 12 เดือน และแจ้งเตือนเวลาพักน้อยกว่า 8 ชม.
- **ซิงค์ปฏิทินภายนอก & สำรองข้อมูล**: ส่งออก/นำเข้า `.ics` (Apple Calendar / Google Calendar / Outlook), ปุ่มลัด Google Cal, ส่งออก CSV, และสำรอง/กู้คืนข้อมูล JSON
- **6 ธีมพาสเทล + กำหนดสีเอง + โหมดมืด**: Peach Milk, Sakura Pink, Matcha Latte, Lilac Dream, Baby Sky, Butter Cream พร้อมปรับคอนทราสต์ตัวอักษรอัตโนมัติ

## วิธีรันในเครื่อง
```bash
npm install
npm run dev
```

## Build สำหรับ Production
```bash
npm run build
npm run preview
```
