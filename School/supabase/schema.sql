-- VacciPass Kids - PostgreSQL / Supabase Schema & Seed Data (supabase/schema.sql)
-- Run this in Supabase SQL Editor to enable real cloud database persistence across roles/devices.

create table if not exists public.children (
  id text primary key,
  full_name text not null,
  nickname text not null,
  dob date not null,
  age_text text not null,
  blood_type text not null,
  allergies text not null,
  school_target text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.vaccine_schedule_master (
  code text primary key,
  name text not null,
  age_group text not null,
  due_months int not null default 0,
  mandatory boolean not null default true,
  sort_order int not null default 0
);

create table if not exists public.vaccination_records (
  id text primary key,
  child_id text not null references public.children(id) on delete cascade,
  code text not null,
  vaccine_name text not null,
  age_group text not null,
  administered_date date not null,
  lot_number text not null,
  status text not null check (status in ('VERIFIED_HOSPITAL', 'VERIFIED_RETROACTIVE', 'SELF_REPORTED')),
  image_key text not null default 'pinkBook',
  doctor_name text not null,
  license_no text not null,
  hospital_name text not null,
  verified_by text,
  verified_at text,
  created_at timestamptz not null default now()
);

create table if not exists public.school_requests (
  request_code text primary key,
  school_name text not null,
  purpose text not null,
  requested_by text not null,
  requested_scopes jsonb not null default '[]'::jsonb,
  created_at text not null
);

create table if not exists public.parent_consents (
  child_id text primary key references public.children(id) on delete cascade,
  is_granted boolean not null default false,
  request_code text not null,
  school_name text not null,
  purpose text not null,
  duration_label text not null,
  expires_at text not null,
  granted_at text not null,
  profile_fields jsonb not null default '{}'::jsonb,
  vaccine_options jsonb not null default '{}'::jsonb,
  allowed_record_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- Seed initial child
insert into public.children (id, full_name, nickname, dob, age_text, blood_type, allergies, school_target)
values (
  'CHILD-001',
  'ด.ช. ภูมิพัฒน์ สุขใจ',
  'น้องภูมิ',
  '2026-05-18',
  '6 เดือน 15 วัน',
  'O Rh+',
  'ไม่แพ้ยา / ไม่แพ้อาหาร',
  'โรงเรียนสาธิตพัฒนา (เตรียมอนุบาล)'
)
on conflict (id) do nothing;

-- Seed schedule master
insert into public.vaccine_schedule_master (code, name, age_group, due_months, mandatory, sort_order)
values
  ('BCG', 'วัคซีนป้องกันวัณโรค (BCG)', 'แรกเกิด', 0, true, 1),
  ('HB1', 'วัคซีนตับอักเสบบี เข็มที่ 1', 'แรกเกิด', 0, true, 2),
  ('DTP1', 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 1', '2 เดือน', 2, true, 3),
  ('IPV1', 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 1', '2 เดือน', 2, true, 4),
  ('ROTA1', 'วัคซีนโรต้า (Rota) ครั้งที่ 1', '2 เดือน', 2, true, 5),
  ('PCV1', 'วัคซีนนิวโมคอคคัส (PCV) เข็มที่ 1 (เสริม)', '2 เดือน', 2, false, 6),
  ('DTP2', 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 2', '4 เดือน', 4, true, 7),
  ('IPV2', 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 2', '4 เดือน', 4, true, 8),
  ('ROTA2', 'วัคซีนโรต้า (Rota) ครั้งที่ 2', '4 เดือน', 4, true, 9),
  ('DTP3', 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 3', '6 เดือน', 6, true, 10),
  ('OPV3', 'วัคซีนโปลิโอชนิดหยอด (OPV) ครั้งที่ 3', '6 เดือน', 6, true, 11),
  ('MMR1', 'วัคซีนหัด-คางทูม-หัดเยอรมัน (MMR) เข็มที่ 1', '9-12 เดือน', 9, true, 12)
on conflict (code) do nothing;

-- Seed initial vaccination records
insert into public.vaccination_records (
  id, child_id, code, vaccine_name, age_group, administered_date, lot_number,
  status, image_key, doctor_name, license_no, hospital_name, verified_by, verified_at
)
values
  ('REC-101', 'CHILD-001', 'BCG', 'วัคซีนป้องกันวัณโรค (BCG)', 'แรกเกิด', '2026-05-18', 'LOT-BCG26-019', 'VERIFIED_HOSPITAL', 'lotSticker', 'พญ. สุดารัตน์ วัฒนากูล', 'ว.45892', 'รพ.จุฬาลงกรณ์ สภากาชาดไทย', 'พญ. สุดารัตน์ วัฒนากูล (ว.45892)', '2026-05-18 10:20'),
  ('REC-102', 'CHILD-001', 'HB1', 'วัคซีนตับอักเสบบี เข็มที่ 1', 'แรกเกิด', '2026-05-18', 'LOT-HB26-104', 'VERIFIED_HOSPITAL', 'lotSticker', 'พญ. สุดารัตน์ วัฒนากูล', 'ว.45892', 'รพ.จุฬาลงกรณ์ สภากาชาดไทย', 'พญ. สุดารัตน์ วัฒนากูล (ว.45892)', '2026-05-18 10:25'),
  ('REC-103', 'CHILD-001', 'DTP1', 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 1', '2 เดือน', '2026-07-20', 'LOT-DTP26-552', 'VERIFIED_HOSPITAL', 'pinkBook', 'นพ. ธีรพล มั่นคง', 'ว.39104', 'รพ.จุฬาลงกรณ์ สภากาชาดไทย', 'นพ. ธีรพล มั่นคง (ว.39104)', '2026-07-20 14:10'),
  ('REC-104', 'CHILD-001', 'IPV1', 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 1', '2 เดือน', '2026-07-20', 'LOT-IPV26-310', 'VERIFIED_HOSPITAL', 'lotSticker', 'นพ. ธีรพล มั่นคง', 'ว.39104', 'รพ.จุฬาลงกรณ์ สภากาชาดไทย', 'นพ. ธีรพล มั่นคง (ว.39104)', '2026-07-20 14:12'),
  ('REC-105', 'CHILD-001', 'ROTA1', 'วัคซีนโรต้า (Rota) ครั้งที่ 1', '2 เดือน', '2026-07-20', 'LOT-ROT26-771', 'VERIFIED_HOSPITAL', 'lotSticker', 'นพ. ธีรพล มั่นคง', 'ว.39104', 'รพ.จุฬาลงกรณ์ สภากาชาดไทย', 'นพ. ธีรพล มั่นคง (ว.39104)', '2026-07-20 14:15'),
  ('REC-106', 'CHILD-001', 'DTP2', 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 2', '4 เดือน', '2026-09-22', 'LOT-DT2026-884A', 'SELF_REPORTED', 'pinkBook', 'พญ. อรุณี แสงทอง', 'ไม่ระบุเลขที่ใบประกอบฯ', 'คลินิกเด็กสุขภาพดี (นอกเครือข่าย)', null, null)
on conflict (id) do nothing;

-- Seed school requests
insert into public.school_requests (request_code, school_name, purpose, requested_by, requested_scopes, created_at)
values
  ('REQ-SCH-2026-409', 'โรงเรียนสาธิตพัฒนา', 'ตรวจคัดกรองสุขภาพและประวัติวัคซีนก่อนเข้าเรียนภาคเรียนที่ 1', 'พว. นิภาวรรณ เจริญสุข (ห้องพยาบาล)', '["basic_info","age_summary","vaccine_list"]'::jsonb, '2026-12-03 09:30'),
  ('REQ-SCH-2026-712', 'โรงเรียนสาธิตพัฒนา', 'ตรวจความพร้อมก่อนทัศนศึกษาและกิจกรรมกลางแจ้ง', 'ฝ่ายอนามัยนักเรียน', '["basic_info","age_summary","vaccine_list","lot_details","doctor_info"]'::jsonb, '2026-12-03 10:15')
on conflict (request_code) do nothing;

-- Seed parent consent
insert into public.parent_consents (
  child_id, is_granted, request_code, school_name, purpose, duration_label,
  expires_at, granted_at, profile_fields, vaccine_options, allowed_record_ids
)
values (
  'CHILD-001',
  true,
  'REQ-SCH-2026-409',
  'โรงเรียนสาธิตพัฒนา',
  'ตรวจคัดกรองสุขภาพและประวัติวัคซีนก่อนเข้าเรียนภาคเรียนที่ 1',
  '24 ชั่วโมง',
  '2026-12-04 12:00',
  '2026-12-03 10:05',
  '{"fullName":true,"ageText":true,"dob":false,"bloodType":true,"allergies":true,"missingSummary":true}'::jsonb,
  '{"includeLotNumber":true,"includeDoctorInfo":false,"includeVerificationBadge":true}'::jsonb,
  '["REC-101","REC-102","REC-103","REC-104","REC-105","REC-106"]'::jsonb
)
on conflict (child_id) do nothing;

-- Enable RLS & prototype policies (restrict in production with custom JWT/auth claims)
alter table public.children enable row level security;
alter table public.vaccine_schedule_master enable row level security;
alter table public.vaccination_records enable row level security;
alter table public.school_requests enable row level security;
alter table public.parent_consents enable row level security;

drop policy if exists "prototype_all_children" on public.children;
create policy "prototype_all_children" on public.children for all using (true) with check (true);

drop policy if exists "prototype_all_schedule" on public.vaccine_schedule_master;
create policy "prototype_all_schedule" on public.vaccine_schedule_master for all using (true) with check (true);

drop policy if exists "prototype_all_records" on public.vaccination_records;
create policy "prototype_all_records" on public.vaccination_records for all using (true) with check (true);

drop policy if exists "prototype_all_school_req" on public.school_requests;
create policy "prototype_all_school_req" on public.school_requests for all using (true) with check (true);

drop policy if exists "prototype_all_consents" on public.parent_consents;
create policy "prototype_all_consents" on public.parent_consents for all using (true) with check (true);
