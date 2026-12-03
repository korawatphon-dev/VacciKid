# VacciPass Kids — ระบบบันทึกและติดตามวัคซีนเด็กตามช่วงอายุ

โปรเจกต์ระบบบันทึกและตรวจสอบประวัติการรับวัคซีนเด็กแบบแยกสิทธิ์ผู้ใช้งาน (RBAC) เชื่อมโยงการทำงานระหว่าง **ผู้ปกครอง**, **แพทย์/โรงพยาบาล**, และ **โรงเรียน** พร้อมรองรับการบันทึกข้อมูลจริงผ่าน **Supabase PostgreSQL** และ Fallback เป็น **LocalStorage**

## โครงสร้างไฟล์

```text
.
├── index.html            # หน้าเว็บแอปพลิเคชันและส่วนแสดงผล UI + ปุ่มตั้งค่า DB
├── js/
│   ├── db.js             # ตัวเชื่อมต่อฐานข้อมูลจริง (Supabase REST API)
│   ├── store.js          # ข้อมูลตั้งต้น บัญชี Demo และจัดการสถานะในเครื่อง
│   └── controller.js     # Controller Layer จัดการ DB Sync, Auth, Schedule, Parent, Hospital และ School
├── supabase/
│   └── schema.sql        # สคริปต์สร้างตารางและข้อมูลเริ่มต้นบน Supabase PostgreSQL
└── README.md
```

## วิธีเปิดใช้งานฐานข้อมูลจริง (Supabase)

1. สร้างโปรเจกต์ใหม่บน [Supabase](https://supabase.com)
2. เปิดเมนู **SQL Editor** แล้วนำโค้ดจาก `supabase/schema.sql` ไปรัน (Run)
3. คัดลอก **Project URL** และ **anon public key** จาก **Project Settings > API**
4. เปิดเว็บแอปพลิเคชัน กดปุ่ม **ตั้งค่า DB** ที่แถบด้านบน วาง URL และ Anon Key แล้วกด **บันทึกและเชื่อมต่อ DB**
