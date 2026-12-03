// VacciPass Kids - Data Store & Initial State (js/store.js)
(function (global) {
  'use strict';

  const STORAGE_KEY = 'vaccipass_kids_state_v2';

  const DEMO_ACCOUNTS = {
    parent: {
      role: 'parent',
      roleLabel: 'ผู้ปกครอง (Parent)',
      userName: 'คุณกนกวรรณ สุขใจ',
      userMeta: 'ผู้ปกครองของ ด.ช. ภูมิพัฒน์ สุขใจ (น้องภูมิ)',
      idLabel: '089-123-4567',
      passwordHint: 'demo123'
    },
    hospital: {
      role: 'hospital',
      roleLabel: 'แพทย์ / โรงพยาบาล (Hospital)',
      userName: 'พญ. สุดารัตน์ วัฒนากูล',
      userMeta: 'กุมารแพทย์ • รพ.จุฬาลงกรณ์ สภากาชาดไทย',
      idLabel: 'MD-45892',
      passwordHint: 'hospital123'
    },
    school: {
      role: 'school',
      roleLabel: 'โรงเรียน / เจ้าหน้าที่อนามัย (School)',
      userName: 'พว. นิภาวรรณ เจริญสุข',
      userMeta: 'พยาบาลวิชาชีพประจำโรงเรียน • โรงเรียนสาธิตพัฒนา',
      idLabel: 'nurse@sathit-school.ac.th',
      passwordHint: 'school123'
    }
  };

  const SAMPLE_IMAGES = {
    pinkBook: {
      label: 'หน้าสมุดบันทึกสุขภาพแม่และเด็ก (สมุดสีชมพู)',
      badge: 'PINK BOOK PHOTO',
      vaccineText: 'DTP-HB-Hib เข็มที่ 2 • วันที่ 12 พ.ย. 2569',
      lotText: 'Lot No: LOT-DT2026-884A • Exp: 08/2028',
      clinicText: 'คลินิกเด็กสุขภาพดี รพ.เอกชน / บันทึกโดย พญ.อรุณี'
    },
    lotSticker: {
      label: 'สติกเกอร์ข้างขวดวัคซีน (Lot & Expiry Barcode)',
      badge: 'VACCINE VIAL STICKER',
      vaccineText: 'IPV (วัคซีนโปลิโอชนิดฉีด) เข็มที่ 2',
      lotText: 'Lot No: LOT-IPV902-TH • Exp: 11/2027',
      clinicText: 'หน่วยสร้างเสริมภูมิคุ้มกันโรค • ตรวจสอบ Lot แล้ว'
    }
  };

  function createInitialState() {
    return {
      dbStatus: {
        mode: 'local', // 'local' | 'supabase' | 'error'
        lastSyncAt: null,
        lastError: null
      },
      session: {
        isAuthenticated: false,
        role: null,
        userName: '',
        userMeta: '',
        idLabel: ''
      },
      child: {
        id: 'CHILD-001',
        fullName: 'ด.ช. ภูมิพัฒน์ สุขใจ',
        nickname: 'น้องภูมิ',
        dob: '2026-05-18',
        ageText: '6 เดือน 15 วัน',
        bloodType: 'O Rh+',
        allergies: 'ไม่แพ้ยา / ไม่แพ้อาหาร',
        schoolTarget: 'โรงเรียนสาธิตพัฒนา (เตรียมอนุบาล)'
      },
      scheduleMaster: [
        { code: 'BCG', name: 'วัคซีนป้องกันวัณโรค (BCG)', ageGroup: 'แรกเกิด', dueMonths: 0, mandatory: true },
        { code: 'HB1', name: 'วัคซีนตับอักเสบบี เข็มที่ 1', ageGroup: 'แรกเกิด', dueMonths: 0, mandatory: true },
        { code: 'DTP1', name: 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 1', ageGroup: '2 เดือน', dueMonths: 2, mandatory: true },
        { code: 'IPV1', name: 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 1', ageGroup: '2 เดือน', dueMonths: 2, mandatory: true },
        { code: 'ROTA1', name: 'วัคซีนโรต้า (Rota) ครั้งที่ 1', ageGroup: '2 เดือน', dueMonths: 2, mandatory: true },
        { code: 'PCV1', name: 'วัคซีนนิวโมคอคคัส (PCV) เข็มที่ 1 (เสริม)', ageGroup: '2 เดือน', dueMonths: 2, mandatory: false },
        { code: 'DTP2', name: 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 2', ageGroup: '4 เดือน', dueMonths: 4, mandatory: true },
        { code: 'IPV2', name: 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 2', ageGroup: '4 เดือน', dueMonths: 4, mandatory: true },
        { code: 'ROTA2', name: 'วัคซีนโรต้า (Rota) ครั้งที่ 2', ageGroup: '4 เดือน', dueMonths: 4, mandatory: true },
        { code: 'DTP3', name: 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 3', ageGroup: '6 เดือน', dueMonths: 6, mandatory: true },
        { code: 'OPV3', name: 'วัคซีนโปลิโอชนิดหยอด (OPV) ครั้งที่ 3', ageGroup: '6 เดือน', dueMonths: 6, mandatory: true },
        { code: 'MMR1', name: 'วัคซีนหัด-คางทูม-หัดเยอรมัน (MMR) เข็มที่ 1', ageGroup: '9-12 เดือน', dueMonths: 9, mandatory: true }
      ],
      records: [
        {
          id: 'REC-101',
          code: 'BCG',
          vaccineName: 'วัคซีนป้องกันวัณโรค (BCG)',
          ageGroup: 'แรกเกิด',
          administeredDate: '2026-05-18',
          lotNumber: 'LOT-BCG26-019',
          status: 'VERIFIED_HOSPITAL',
          imageKey: 'lotSticker',
          doctorName: 'พญ. สุดารัตน์ วัฒนากูล',
          licenseNo: 'ว.45892',
          hospitalName: 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
          verifiedBy: 'พญ. สุดารัตน์ วัฒนากูล (ว.45892)',
          verifiedAt: '2026-05-18 10:20'
        },
        {
          id: 'REC-102',
          code: 'HB1',
          vaccineName: 'วัคซีนตับอักเสบบี เข็มที่ 1',
          ageGroup: 'แรกเกิด',
          administeredDate: '2026-05-18',
          lotNumber: 'LOT-HB26-104',
          status: 'VERIFIED_HOSPITAL',
          imageKey: 'lotSticker',
          doctorName: 'พญ. สุดารัตน์ วัฒนากูล',
          licenseNo: 'ว.45892',
          hospitalName: 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
          verifiedBy: 'พญ. สุดารัตน์ วัฒนากูล (ว.45892)',
          verifiedAt: '2026-05-18 10:25'
        },
        {
          id: 'REC-103',
          code: 'DTP1',
          vaccineName: 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 1',
          ageGroup: '2 เดือน',
          administeredDate: '2026-07-20',
          lotNumber: 'LOT-DTP26-552',
          status: 'VERIFIED_HOSPITAL',
          imageKey: 'pinkBook',
          doctorName: 'นพ. ธีรพล มั่นคง',
          licenseNo: 'ว.39104',
          hospitalName: 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
          verifiedBy: 'นพ. ธีรพล มั่นคง (ว.39104)',
          verifiedAt: '2026-07-20 14:10'
        },
        {
          id: 'REC-104',
          code: 'IPV1',
          vaccineName: 'วัคซีนโปลิโอชนิดฉีด (IPV) เข็มที่ 1',
          ageGroup: '2 เดือน',
          administeredDate: '2026-07-20',
          lotNumber: 'LOT-IPV26-310',
          status: 'VERIFIED_HOSPITAL',
          imageKey: 'lotSticker',
          doctorName: 'นพ. ธีรพล มั่นคง',
          licenseNo: 'ว.39104',
          hospitalName: 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
          verifiedBy: 'นพ. ธีรพล มั่นคง (ว.39104)',
          verifiedAt: '2026-07-20 14:12'
        },
        {
          id: 'REC-105',
          code: 'ROTA1',
          vaccineName: 'วัคซีนโรต้า (Rota) ครั้งที่ 1',
          ageGroup: '2 เดือน',
          administeredDate: '2026-07-20',
          lotNumber: 'LOT-ROT26-771',
          status: 'VERIFIED_HOSPITAL',
          imageKey: 'lotSticker',
          doctorName: 'นพ. ธีรพล มั่นคง',
          licenseNo: 'ว.39104',
          hospitalName: 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
          verifiedBy: 'นพ. ธีรพล มั่นคง (ว.39104)',
          verifiedAt: '2026-07-20 14:15'
        },
        {
          id: 'REC-106',
          code: 'DTP2',
          vaccineName: 'คอตีบ-บาดทะยัก-ไอกรน-ตับอักเสบบี-ฮิบ เข็มที่ 2',
          ageGroup: '4 เดือน',
          administeredDate: '2026-09-22',
          lotNumber: 'LOT-DT2026-884A',
          status: 'SELF_REPORTED',
          imageKey: 'pinkBook',
          doctorName: 'พญ. อรุณี แสงทอง',
          licenseNo: 'ไม่ระบุเลขที่ใบประกอบฯ',
          hospitalName: 'คลินิกเด็กสุขภาพดี (นอกเครือข่าย)',
          verifiedBy: null,
          verifiedAt: null
        }
      ],
      schoolRequests: {
        'REQ-SCH-2026-409': {
          requestCode: 'REQ-SCH-2026-409',
          schoolName: 'โรงเรียนสาธิตพัฒนา',
          purpose: 'ตรวจคัดกรองสุขภาพและประวัติวัคซีนก่อนเข้าเรียนภาคเรียนที่ 1',
          requestedBy: 'พว. นิภาวรรณ เจริญสุข (ห้องพยาบาล)',
          requestedScopes: ['basic_info', 'age_summary', 'vaccine_list'],
          createdAt: '2026-12-03 09:30'
        },
        'REQ-SCH-2026-712': {
          requestCode: 'REQ-SCH-2026-712',
          schoolName: 'โรงเรียนสาธิตพัฒนา',
          purpose: 'ตรวจความพร้อมก่อนทัศนศึกษาและกิจกรรมกลางแจ้ง',
          requestedBy: 'ฝ่ายอนามัยนักเรียน',
          requestedScopes: ['basic_info', 'age_summary', 'vaccine_list', 'lot_details', 'doctor_info'],
          createdAt: '2026-12-03 10:15'
        }
      },
      activeSchoolRequestCode: 'REQ-SCH-2026-409',
      pendingScannedRequest: null,
      consent: {
        isGranted: true,
        requestCode: 'REQ-SCH-2026-409',
        schoolName: 'โรงเรียนสาธิตพัฒนา',
        purpose: 'ตรวจคัดกรองสุขภาพและประวัติวัคซีนก่อนเข้าเรียนภาคเรียนที่ 1',
        durationLabel: '24 ชั่วโมง',
        expiresAt: '2026-12-04 12:00',
        grantedAt: '2026-12-03 10:05',
        profileFields: {
          fullName: true,
          ageText: true,
          dob: false,
          bloodType: true,
          allergies: true,
          missingSummary: true
        },
        vaccineOptions: {
          includeLotNumber: true,
          includeDoctorInfo: false,
          includeVerificationBadge: true
        },
        allowedRecordIds: ['REC-101', 'REC-102', 'REC-103', 'REC-104', 'REC-105', 'REC-106']
      }
    };
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      return Object.assign(createInitialState(), parsed);
    } catch (err) {
      console.warn('VacciPassStore: fallback to initial state', err);
      return createInitialState();
    }
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('VacciPassStore: failed to persist state', err);
    }
  }

  function resetState() {
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  global.VacciPassStore = {
    STORAGE_KEY,
    DEMO_ACCOUNTS,
    SAMPLE_IMAGES,
    createInitialState,
    loadState,
    saveState,
    resetState
  };
})(window);
