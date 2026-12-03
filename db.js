// VacciPass Kids - Real Cloud Database Adapter (js/db.js)
// Supports Supabase REST API with automatic fallback to localStorage when unconfigured.
(function (global) {
  'use strict';

  const DB_CONFIG_KEY = 'vaccipass_supabase_config_v1';

  // You can also pre-fill SUPABASE_URL and SUPABASE_ANON_KEY here before deploying to Vercel
  const DEFAULT_CONFIG = {
    url: '',
    anonKey: '',
    childId: 'CHILD-001'
  };

  function getConfig() {
    try {
      const raw = global.localStorage.getItem(DB_CONFIG_KEY);
      if (!raw) return Object.assign({}, DEFAULT_CONFIG);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_CONFIG, parsed, {
        url: (parsed.url || DEFAULT_CONFIG.url || '').trim(),
        anonKey: (parsed.anonKey || DEFAULT_CONFIG.anonKey || '').trim()
      });
    } catch (_) {
      return Object.assign({}, DEFAULT_CONFIG);
    }
  }

  function saveConfig(cfg) {
    const clean = {
      url: (cfg.url || '').trim().replace(/\/+$/, ''),
      anonKey: (cfg.anonKey || '').trim(),
      childId: (cfg.childId || 'CHILD-001').trim() || 'CHILD-001'
    };
    global.localStorage.setItem(DB_CONFIG_KEY, JSON.stringify(clean));
    return clean;
  }

  function clearConfig() {
    global.localStorage.removeItem(DB_CONFIG_KEY);
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey);
  }

  async function restRequest(table, options = {}) {
    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey) {
      throw new Error('Supabase URL or Anon Key is not configured');
    }

    const query = options.query ? `?${options.query}` : '';
    const endpoint = `${cfg.url.replace(/\/+$/, '')}/rest/v1/${table}${query}`;
    const method = options.method || 'GET';

    const headers = {
      apikey: cfg.anonKey,
      Authorization: `Bearer ${cfg.anonKey}`,
      'Content-Type': 'application/json'
    };

    if (options.prefer) {
      headers['Prefer'] = options.prefer;
    }

    const res = await fetch(endpoint, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Supabase ${method} ${table} failed (${res.status}): ${errText}`);
    }

    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function pullAllState(fallbackState) {
    const cfg = getConfig();
    if (!isConfigured()) {
      return { ok: false, mode: 'local', reason: 'not_configured' };
    }

    const [childrenRows, scheduleRows, recordRows, reqRows, consentRows] = await Promise.all([
      restRequest('children', { query: `id=eq.${encodeURIComponent(cfg.childId)}&select=*` }),
      restRequest('vaccine_schedule_master', { query: 'select=*&order=sort_order.asc' }),
      restRequest('vaccination_records', {
        query: `child_id=eq.${encodeURIComponent(cfg.childId)}&select=*&order=created_at.asc`
      }),
      restRequest('school_requests', { query: 'select=*' }),
      restRequest('parent_consents', { query: `child_id=eq.${encodeURIComponent(cfg.childId)}&select=*` })
    ]);

    const nextState = Object.assign({}, fallbackState);

    if (Array.isArray(childrenRows) && childrenRows.length > 0) {
      const c = childrenRows[0];
      nextState.child = {
        id: c.id,
        fullName: c.full_name,
        nickname: c.nickname,
        dob: c.dob,
        ageText: c.age_text,
        bloodType: c.blood_type,
        allergies: c.allergies,
        schoolTarget: c.school_target
      };
    }

    if (Array.isArray(scheduleRows) && scheduleRows.length > 0) {
      nextState.scheduleMaster = scheduleRows.map((s) => ({
        code: s.code,
        name: s.name,
        ageGroup: s.age_group,
        dueMonths: Number(s.due_months || 0),
        mandatory: Boolean(s.mandatory)
      }));
    }

    if (Array.isArray(recordRows)) {
      nextState.records = recordRows.map((r) => ({
        id: r.id,
        code: r.code,
        vaccineName: r.vaccine_name,
        ageGroup: r.age_group,
        administeredDate: r.administered_date,
        lotNumber: r.lot_number,
        status: r.status,
        imageKey: r.image_key || 'pinkBook',
        doctorName: r.doctor_name,
        licenseNo: r.license_no,
        hospitalName: r.hospital_name,
        verifiedBy: r.verified_by || null,
        verifiedAt: r.verified_at || null
      }));
    }

    if (Array.isArray(reqRows) && reqRows.length > 0) {
      const map = {};
      reqRows.forEach((rq) => {
        map[rq.request_code] = {
          requestCode: rq.request_code,
          schoolName: rq.school_name,
          purpose: rq.purpose,
          requestedBy: rq.requested_by,
          requestedScopes: Array.isArray(rq.requested_scopes) ? rq.requested_scopes : [],
          createdAt: rq.created_at
        };
      });
      nextState.schoolRequests = map;
      if (!map[nextState.activeSchoolRequestCode]) {
        nextState.activeSchoolRequestCode = Object.keys(map)[0];
      }
    }

    if (Array.isArray(consentRows) && consentRows.length > 0) {
      const pc = consentRows[0];
      nextState.consent = {
        isGranted: Boolean(pc.is_granted),
        requestCode: pc.request_code,
        schoolName: pc.school_name,
        purpose: pc.purpose,
        durationLabel: pc.duration_label,
        expiresAt: pc.expires_at,
        grantedAt: pc.granted_at,
        profileFields: Object.assign(
          {
            fullName: true,
            ageText: true,
            dob: false,
            bloodType: true,
            allergies: true,
            missingSummary: true
          },
          pc.profile_fields || {}
        ),
        vaccineOptions: Object.assign(
          {
            includeLotNumber: true,
            includeDoctorInfo: false,
            includeVerificationBadge: true
          },
          pc.vaccine_options || {}
        ),
        allowedRecordIds: Array.isArray(pc.allowed_record_ids) ? pc.allowed_record_ids : []
      };
    }

    return { ok: true, mode: 'supabase', state: nextState };
  }

  async function upsertVaccinationRecord(childId, rec) {
    if (!isConfigured()) return { ok: false, mode: 'local' };
    const row = {
      id: rec.id,
      child_id: childId || 'CHILD-001',
      code: rec.code,
      vaccine_name: rec.vaccineName,
      age_group: rec.ageGroup,
      administered_date: rec.administeredDate,
      lot_number: rec.lotNumber,
      status: rec.status,
      image_key: rec.imageKey || 'pinkBook',
      doctor_name: rec.doctorName,
      license_no: rec.licenseNo,
      hospital_name: rec.hospitalName,
      verified_by: rec.verifiedBy || null,
      verified_at: rec.verifiedAt || null
    };
    await restRequest('vaccination_records', {
      method: 'POST',
      query: 'on_conflict=id',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: row
    });
    return { ok: true, mode: 'supabase' };
  }

  async function upsertSchoolRequest(reqObj) {
    if (!isConfigured()) return { ok: false, mode: 'local' };
    const row = {
      request_code: reqObj.requestCode,
      school_name: reqObj.schoolName,
      purpose: reqObj.purpose,
      requested_by: reqObj.requestedBy,
      requested_scopes: reqObj.requestedScopes || [],
      created_at: reqObj.createdAt
    };
    await restRequest('school_requests', {
      method: 'POST',
      query: 'on_conflict=request_code',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: row
    });
    return { ok: true, mode: 'supabase' };
  }

  async function upsertParentConsent(childId, consent) {
    if (!isConfigured()) return { ok: false, mode: 'local' };
    const row = {
      child_id: childId || 'CHILD-001',
      is_granted: Boolean(consent.isGranted),
      request_code: consent.requestCode,
      school_name: consent.schoolName,
      purpose: consent.purpose,
      duration_label: consent.durationLabel,
      expires_at: consent.expiresAt,
      granted_at: consent.grantedAt,
      profile_fields: consent.profileFields || {},
      vaccine_options: consent.vaccineOptions || {},
      allowed_record_ids: consent.allowedRecordIds || [],
      updated_at: new Date().toISOString()
    };
    await restRequest('parent_consents', {
      method: 'POST',
      query: 'on_conflict=child_id',
      prefer: 'resolution=merge-duplicates,return=representation',
      body: row
    });
    return { ok: true, mode: 'supabase' };
  }

  global.VacciPassDB = {
    getConfig,
    saveConfig,
    clearConfig,
    isConfigured,
    pullAllState,
    upsertVaccinationRecord,
    upsertSchoolRequest,
    upsertParentConsent
  };
})(window);
