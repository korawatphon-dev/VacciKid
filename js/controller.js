// VacciPass Kids - Application Controller & Real Database Sync (js/controller.js)
(function (global) {
  'use strict';

  const Store = global.VacciPassStore;
  const DB = global.VacciPassDB;

  let state = Store.loadState();
  let onChangeCallback = null;

  function commit() {
    Store.saveState(state);
    if (typeof onChangeCallback === 'function') {
      onChangeCallback(getSnapshot());
    }
  }

  function subscribe(listener) {
    onChangeCallback = listener;
  }

  function getSnapshot() {
    return state;
  }

  function formatNowShort() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  // =========================================================================
  // 0. DATABASE CONNECTION & SYNC CONTROLLER
  // =========================================================================
  const database = {
    getConfig() {
      return DB.getConfig();
    },

    isConnected() {
      return DB.isConfigured() && state.dbStatus && state.dbStatus.mode === 'supabase';
    },

    async connectAndSync(cfgInput) {
      const cleanCfg = DB.saveConfig(cfgInput || {});
      if (!cleanCfg.url || !cleanCfg.anonKey) {
        state.dbStatus = {
          mode: 'local',
          lastSyncAt: null,
          lastError: null
        };
        commit();
        return { ok: true, mode: 'local', message: 'กลับสู่โหมดบันทึกในเครื่อง (LocalStorage)' };
      }

      try {
        const res = await DB.pullAllState(state);
        if (res.ok && res.state) {
          const prevSession = state.session;
          state = Object.assign({}, res.state, {
            session: prevSession,
            dbStatus: {
              mode: 'supabase',
              lastSyncAt: formatNowShort(),
              lastError: null
            }
          });
          commit();
          return { ok: true, mode: 'supabase', message: 'เชื่อมต่อ Supabase Database และซิงก์ข้อมูลสำเร็จ' };
        }
        throw new Error('ไม่สามารถดึงข้อมูลจากฐานข้อมูลได้');
      } catch (err) {
        state.dbStatus = {
          mode: 'error',
          lastSyncAt: state.dbStatus ? state.dbStatus.lastSyncAt : null,
          lastError: err.message
        };
        commit();
        return { ok: false, mode: 'error', message: err.message };
      }
    },

    async pullNow() {
      if (!DB.isConfigured()) {
        return { ok: false, message: 'ยังไม่ได้ตั้งค่า Supabase URL และ Anon Key' };
      }
      try {
        const res = await DB.pullAllState(state);
        if (res.ok && res.state) {
          const prevSession = state.session;
          state = Object.assign({}, res.state, {
            session: prevSession,
            dbStatus: {
              mode: 'supabase',
              lastSyncAt: formatNowShort(),
              lastError: null
            }
          });
          commit();
          return { ok: true, message: 'อัปเดตข้อมูลล่าสุดจากฐานข้อมูลแล้ว' };
        }
        return { ok: false, message: 'ซิงก์ไม่สำเร็จ' };
      } catch (err) {
        state.dbStatus.mode = 'error';
        state.dbStatus.lastError = err.message;
        commit();
        return { ok: false, message: err.message };
      }
    },

    async disconnectToLocal() {
      DB.clearConfig();
      state.dbStatus = {
        mode: 'local',
        lastSyncAt: null,
        lastError: null
      };
      commit();
      return { ok: true, message: 'ยกเลิกการเชื่อมต่อ Database และใช้ LocalStorage แทน' };
    }
  };

  // =========================================================================
  // 1. AUTH & ROLE-BASED ACCESS CONTROL (RBAC) CONTROLLER
  // =========================================================================
  const auth = {
    login(role, identifier) {
      const account = Store.DEMO_ACCOUNTS[role];
      if (!account) {
        return { ok: false, message: 'ไม่พบบทบาทผู้ใช้งานที่เลือก' };
      }

      const trimmedId = (identifier || '').trim() || account.idLabel;
      state.session = {
        isAuthenticated: true,
        role: account.role,
        userName: account.userName,
        userMeta: account.userMeta,
        idLabel: trimmedId
      };
      commit();
      return { ok: true, role: account.role, userName: account.userName };
    },

    quickDemoLogin(role) {
      const account = Store.DEMO_ACCOUNTS[role];
      if (!account) return { ok: false };
      return this.login(role, account.idLabel);
    },

    logout() {
      state.session = {
        isAuthenticated: false,
        role: null,
        userName: '',
        userMeta: '',
        idLabel: ''
      };
      state.pendingScannedRequest = null;
      commit();
      return { ok: true };
    },

    hasRole(expectedRole) {
      return state.session.isAuthenticated && state.session.role === expectedRole;
    }
  };

  // =========================================================================
  // 2. VACCINATION SCHEDULE & MISSING VACCINES ANALYTICS
  // =========================================================================
  const schedule = {
    getStatusByCode(code) {
      const matched = state.records.filter((r) => r.code === code);
      if (matched.length > 0) {
        const hasVerified = matched.some(
          (r) => r.status === 'VERIFIED_HOSPITAL' || r.status === 'VERIFIED_RETROACTIVE'
        );
        return {
          code,
          completed: true,
          verified: hasVerified,
          record: matched[matched.length - 1]
        };
      }
      return {
        code,
        completed: false,
        verified: false,
        record: null
      };
    },

    getSummary(currentAgeMonths = 6) {
      const dueMandatory = state.scheduleMaster.filter(
        (item) => item.mandatory && item.dueMonths <= currentAgeMonths
      );
      const upcomingItems = state.scheduleMaster.filter(
        (item) => item.mandatory && item.dueMonths > currentAgeMonths
      );
      const optionalItems = state.scheduleMaster.filter((item) => !item.mandatory);

      const missingMandatory = dueMandatory.filter((item) => !this.getStatusByCode(item.code).completed);
      const completedMandatoryCount = dueMandatory.length - missingMandatory.length;
      const completionPercent =
        dueMandatory.length > 0 ? Math.round((completedMandatoryCount / dueMandatory.length) * 100) : 100;

      const pendingVerificationCount = state.records.filter(
        (r) => r.status === 'SELF_REPORTED'
      ).length;

      return {
        currentAgeMonths,
        totalDueMandatory: dueMandatory.length,
        completedMandatoryCount,
        completionPercent,
        missingMandatory,
        upcomingItems,
        optionalItems,
        pendingVerificationCount
      };
    }
  };

  // =========================================================================
  // 3. PARENT CONTROLLER (SELF RECORD + REVERSE QR CONSENT + GRANULAR DATA)
  // =========================================================================
  const parent = {
    async addSelfRecord(payload) {
      if (!auth.hasRole('parent')) {
        return { ok: false, message: 'ต้องเข้าสู่ระบบในฐานะผู้ปกครองก่อนบันทึกข้อมูล' };
      }

      const masterItem = state.scheduleMaster.find((m) => m.code === payload.code);
      const vaccineName = masterItem
        ? masterItem.name
        : (payload.vaccineName || '').trim() || 'วัคซีนเพิ่มเติม';
      const ageGroup = masterItem ? masterItem.ageGroup : (payload.ageGroup || 'ตามช่วงอายุ');

      const newRecord = {
        id: 'REC-' + Date.now().toString().slice(-5),
        code: payload.code || 'CUSTOM',
        vaccineName,
        ageGroup,
        administeredDate: payload.administeredDate || '2026-11-20',
        lotNumber: (payload.lotNumber || '').trim() || 'LOT-MANUAL-001',
        status: 'SELF_REPORTED',
        imageKey: payload.imageKey === 'lotSticker' ? 'lotSticker' : 'pinkBook',
        doctorName: (payload.doctorName || '').trim() || 'ไม่ระบุชื่อแพทย์',
        licenseNo: (payload.licenseNo || '').trim() || 'รอแพทย์ตรวจสอบ',
        hospitalName: (payload.hospitalName || '').trim() || 'คลินิก/สถานพยาบาลนอกระบบ',
        verifiedBy: null,
        verifiedAt: null
      };

      state.records.push(newRecord);
      if (!state.consent.allowedRecordIds.includes(newRecord.id)) {
        state.consent.allowedRecordIds.push(newRecord.id);
      }

      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertVaccinationRecord(state.child.id, newRecord);
          await DB.upsertParentConsent(state.child.id, state.consent);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
          return { ok: true, synced: true, record: newRecord };
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
          return { ok: true, synced: false, dbError: err.message, record: newRecord };
        }
      }

      return { ok: true, synced: false, record: newRecord };
    },

    scanSchoolQr(rawCode) {
      if (!auth.hasRole('parent')) {
        return { ok: false, message: 'ต้องเข้าสู่ระบบในฐานะผู้ปกครองก่อนสแกน QR ของโรงเรียน' };
      }

      const cleanCode = (rawCode || '').trim().toUpperCase();
      const matchedReq = state.schoolRequests[cleanCode];

      if (!matchedReq) {
        return {
          ok: false,
          message: 'ไม่พบรหัสคำขอจาก QR ของโรงเรียน ลองใช้ REQ-SCH-2026-409 หรือ REQ-SCH-2026-712'
        };
      }

      state.pendingScannedRequest = Object.assign({}, matchedReq);
      commit();
      return { ok: true, request: state.pendingScannedRequest };
    },

    cancelScannedRequest() {
      state.pendingScannedRequest = null;
      commit();
    },

    async saveGranularConsent(consentInput) {
      if (!auth.hasRole('parent')) {
        return { ok: false, message: 'ต้องเข้าสู่ระบบในฐานะผู้ปกครองก่อนกำหนดสิทธิ์การเปิดเผยข้อมูล' };
      }

      const reqInfo =
        state.pendingScannedRequest ||
        state.schoolRequests[consentInput.requestCode] || {
          requestCode: state.consent.requestCode,
          schoolName: state.consent.schoolName,
          purpose: state.consent.purpose
        };

      state.consent = {
        isGranted: true,
        requestCode: reqInfo.requestCode,
        schoolName: reqInfo.schoolName,
        purpose: reqInfo.purpose,
        durationLabel: consentInput.durationLabel || '24 ชั่วโมง',
        expiresAt: consentInput.expiresAt || '2026-12-04 12:00',
        grantedAt: formatNowShort(),
        profileFields: {
          fullName: Boolean(consentInput.profileFields && consentInput.profileFields.fullName),
          ageText: Boolean(consentInput.profileFields && consentInput.profileFields.ageText),
          dob: Boolean(consentInput.profileFields && consentInput.profileFields.dob),
          bloodType: Boolean(consentInput.profileFields && consentInput.profileFields.bloodType),
          allergies: Boolean(consentInput.profileFields && consentInput.profileFields.allergies),
          missingSummary: Boolean(consentInput.profileFields && consentInput.profileFields.missingSummary)
        },
        vaccineOptions: {
          includeLotNumber: Boolean(consentInput.vaccineOptions && consentInput.vaccineOptions.includeLotNumber),
          includeDoctorInfo: Boolean(consentInput.vaccineOptions && consentInput.vaccineOptions.includeDoctorInfo),
          includeVerificationBadge: Boolean(
            consentInput.vaccineOptions && consentInput.vaccineOptions.includeVerificationBadge
          )
        },
        allowedRecordIds: Array.isArray(consentInput.allowedRecordIds)
          ? consentInput.allowedRecordIds.slice()
          : []
      };

      state.pendingScannedRequest = null;
      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertParentConsent(state.child.id, state.consent);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
          return { ok: true, synced: true, consent: state.consent };
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
          return { ok: true, synced: false, dbError: err.message, consent: state.consent };
        }
      }

      return { ok: true, synced: false, consent: state.consent };
    },

    async revokeConsent() {
      if (!auth.hasRole('parent')) {
        return { ok: false, message: 'ต้องเข้าสู่ระบบในฐานะผู้ปกครอง' };
      }
      state.consent.isGranted = false;
      state.consent.allowedRecordIds = [];
      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertParentConsent(state.child.id, state.consent);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
        }
      }
      return { ok: true };
    }
  };

  // =========================================================================
  // 4. HOSPITAL CONTROLLER (VERIFY PARENT RECORDS & ADD HOSPITAL RECORDS)
  // =========================================================================
  const hospital = {
    async verifyRecord(recordId) {
      if (!auth.hasRole('hospital')) {
        return { ok: false, message: 'เฉพาะบัญชีแพทย์/โรงพยาบาลเท่านั้นที่กด Verify รับรองข้อมูลได้' };
      }

      const target = state.records.find((r) => r.id === recordId);
      if (!target) {
        return { ok: false, message: 'ไม่พบรายการบันทึกวัคซีนที่ต้องการตรวจสอบ' };
      }

      target.status = 'VERIFIED_RETROACTIVE';
      target.verifiedBy = `${state.session.userName} (${state.session.idLabel})`;
      target.verifiedAt = formatNowShort();
      if (!target.licenseNo || target.licenseNo === 'ไม่ระบุเลขที่ใบประกอบฯ') {
        target.licenseNo = 'ตรวจสอบ Lot แล้ว';
      }

      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertVaccinationRecord(state.child.id, target);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
          return { ok: true, synced: true, record: target };
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
          return { ok: true, synced: false, dbError: err.message, record: target };
        }
      }

      return { ok: true, synced: false, record: target };
    },

    async addHospitalRecord(payload) {
      if (!auth.hasRole('hospital')) {
        return { ok: false, message: 'เฉพาะบัญชีแพทย์/โรงพยาบาลเท่านั้นที่บันทึกการฉีดวัคซีนฝั่งโรงพยาบาลได้' };
      }

      const masterItem = state.scheduleMaster.find((m) => m.code === payload.code);
      const vaccineName = masterItem
        ? masterItem.name
        : (payload.vaccineName || '').trim() || 'วัคซีนเด็กตามเกณฑ์';
      const ageGroup = masterItem ? masterItem.ageGroup : (payload.ageGroup || '6 เดือน');

      const newRecord = {
        id: 'REC-' + Date.now().toString().slice(-5),
        code: payload.code || 'CUSTOM',
        vaccineName,
        ageGroup,
        administeredDate: payload.administeredDate || '2026-12-03',
        lotNumber: (payload.lotNumber || '').trim() || 'LOT-HOSP-2026-99',
        status: 'VERIFIED_HOSPITAL',
        imageKey: 'lotSticker',
        doctorName: (payload.doctorName || '').trim() || state.session.userName,
        licenseNo: (payload.licenseNo || '').trim() || state.session.idLabel,
        hospitalName: (payload.hospitalName || '').trim() || 'รพ.จุฬาลงกรณ์ สภากาชาดไทย',
        verifiedBy: `${state.session.userName} (${state.session.idLabel})`,
        verifiedAt: formatNowShort()
      };

      state.records.push(newRecord);
      if (!state.consent.allowedRecordIds.includes(newRecord.id)) {
        state.consent.allowedRecordIds.push(newRecord.id);
      }

      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertVaccinationRecord(state.child.id, newRecord);
          await DB.upsertParentConsent(state.child.id, state.consent);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
          return { ok: true, synced: true, record: newRecord };
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
          return { ok: true, synced: false, dbError: err.message, record: newRecord };
        }
      }

      return { ok: true, synced: false, record: newRecord };
    }
  };

  // =========================================================================
  // 5. SCHOOL CONTROLLER (GENERATE REQUEST QR & READ GRANULAR DISCLOSED DATA)
  // =========================================================================
  const school = {
    async createRequestQr(payload) {
      if (!auth.hasRole('school')) {
        return { ok: false, message: 'เฉพาะบัญชีโรงเรียนเท่านั้นที่สร้าง QR คำขอได้' };
      }

      const randomNum = Math.floor(100 + Math.random() * 899);
      const requestCode = `REQ-SCH-2026-${randomNum}`;
      const requestedScopes = ['basic_info', 'age_summary', 'vaccine_list'];
      if (payload.includeLot) requestedScopes.push('lot_details');
      if (payload.includeDoctor) requestedScopes.push('doctor_info');

      const reqObj = {
        requestCode,
        schoolName: (payload.schoolName || '').trim() || 'โรงเรียนสาธิตพัฒนา',
        purpose:
          (payload.purpose || '').trim() ||
          'ตรวจคัดกรองสุขภาพและประวัติการรับวัคซีนนักเรียน',
        requestedBy: `${state.session.userName}`,
        requestedScopes,
        createdAt: formatNowShort()
      };

      state.schoolRequests[requestCode] = reqObj;
      state.activeSchoolRequestCode = requestCode;
      commit();

      if (DB.isConfigured()) {
        try {
          await DB.upsertSchoolRequest(reqObj);
          state.dbStatus = { mode: 'supabase', lastSyncAt: formatNowShort(), lastError: null };
          commit();
          return { ok: true, synced: true, request: reqObj };
        } catch (err) {
          state.dbStatus = { mode: 'error', lastSyncAt: state.dbStatus.lastSyncAt, lastError: err.message };
          commit();
          return { ok: true, synced: false, dbError: err.message, request: reqObj };
        }
      }

      return { ok: true, synced: false, request: reqObj };
    },

    selectActiveRequest(requestCode) {
      if (state.schoolRequests[requestCode]) {
        state.activeSchoolRequestCode = requestCode;
        commit();
        return { ok: true };
      }
      return { ok: false };
    },

    getDisclosedView() {
      const c = state.consent;
      const summary = schedule.getSummary(6);

      if (!c.isGranted) {
        return {
          isGranted: false,
          schoolName: c.schoolName,
          requestCode: c.requestCode,
          expiresAt: c.expiresAt,
          profile: {},
          vaccines: [],
          missingMandatory: summary.missingMandatory
        };
      }

      const profile = {};
      if (c.profileFields.fullName) profile.fullName = state.child.fullName;
      if (c.profileFields.ageText) profile.ageText = state.child.ageText;
      if (c.profileFields.dob) profile.dob = state.child.dob;
      if (c.profileFields.bloodType) profile.bloodType = state.child.bloodType;
      if (c.profileFields.allergies) profile.allergies = state.child.allergies;
      if (c.profileFields.missingSummary) {
        profile.missingMandatory = summary.missingMandatory;
        profile.completionPercent = summary.completionPercent;
      }

      const allowedSet = new Set(c.allowedRecordIds || []);
      const vaccines = state.records
        .filter((rec) => allowedSet.has(rec.id))
        .map((rec) => {
          const item = {
            id: rec.id,
            vaccineName: rec.vaccineName,
            ageGroup: rec.ageGroup,
            administeredDate: rec.administeredDate,
            status: rec.status,
            verifiedBy: rec.verifiedBy
          };
          if (c.vaccineOptions.includeLotNumber) {
            item.lotNumber = rec.lotNumber;
          }
          if (c.vaccineOptions.includeDoctorInfo) {
            item.doctorName = rec.doctorName;
            item.hospitalName = rec.hospitalName;
          }
          if (c.vaccineOptions.includeVerificationBadge) {
            item.isVerified =
              rec.status === 'VERIFIED_HOSPITAL' || rec.status === 'VERIFIED_RETROACTIVE';
          }
          return item;
        });

      return {
        isGranted: true,
        schoolName: c.schoolName,
        purpose: c.purpose,
        requestCode: c.requestCode,
        grantedAt: c.grantedAt,
        durationLabel: c.durationLabel,
        expiresAt: c.expiresAt,
        profileFields: Object.assign({}, c.profileFields),
        vaccineOptions: Object.assign({}, c.vaccineOptions),
        profile,
        vaccines
      };
    }
  };

  function resetAllDemoData() {
    const prevDbStatus = state.dbStatus;
    state = Store.resetState();
    state.dbStatus = prevDbStatus;
    commit();
  }

  // Initial background pull if Supabase is already configured
  if (DB.isConfigured()) {
    database.pullNow().catch(() => {});
  }

  global.VacciPassController = {
    getSnapshot,
    subscribe,
    database,
    auth,
    schedule,
    parent,
    hospital,
    school,
    resetAllDemoData
  };
})(window);
