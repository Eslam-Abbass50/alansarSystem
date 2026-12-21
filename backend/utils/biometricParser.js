import XLSX from 'xlsx';
import { Employee } from '../models/Employee.js';
import { AttendanceLog } from '../models/AttendanceLog.js';

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Parse HH:mm into minutes since midnight.
 */
function parseTimeMinutes(hhmm, fallback) {
  const m = String(hhmm || fallback).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return parseTimeMinutes(fallback, '08:00');
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Compute daily attendance metrics given check-in, check-out, and employee shift settings.
 */
export function computeAttendanceMetrics(checkIn, checkOut, employee) {
  const shiftStartMins = parseTimeMinutes(employee?.shift_start, '08:00');
  let shiftEndMins = parseTimeMinutes(employee?.shift_end, '16:00');
  if (shiftEndMins <= shiftStartMins) shiftEndMins += 24 * 60; // Night shift
  const scheduledHours = Math.max(1, (shiftEndMins - shiftStartMins) / 60);
  const grace = Number(employee?.grace_minutes ?? 15);

  let late_minutes = 0;
  let early_leave_minutes = 0;
  let work_hours = 0;
  let overtime_hours = 0;

  if (checkIn) {
    const inMins = checkIn.getHours() * 60 + checkIn.getMinutes();
    const diffLate = inMins - shiftStartMins;
    if (diffLate > grace) {
      late_minutes = diffLate;
    }
  }

  if (checkIn && checkOut && checkOut > checkIn) {
    const diffMs = checkOut.getTime() - checkIn.getTime();
    work_hours = Number((diffMs / 3600000).toFixed(2));
    if (work_hours > scheduledHours + 0.25) {
      overtime_hours = Number((work_hours - scheduledHours).toFixed(2));
    } else if (work_hours < scheduledHours - 0.25) {
      early_leave_minutes = Math.round((scheduledHours - work_hours) * 60);
    }
  }

  const status = late_minutes > 0 ? 'LATE' : 'PRESENT';
  return { work_hours, late_minutes, early_leave_minutes, overtime_hours, status };
}

/**
 * Parse raw text (.dat, .txt, .csv, ZKTeco ADMS) into normalized punch events:
 * [{ pin, timestamp: Date, punch_type, verify_mode }]
 */
export function parseBiometricText(rawText = '') {
  const punches = [];
  const lines = String(rawText).split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // ZKTeco key=value format: PIN=101\tTime=2026-12-21 08:02:11\tStatus=0\tVerify=1
    if (line.includes('PIN=') || line.includes('Time=')) {
      const kv = {};
      for (const part of line.split(/[\t,]+/)) {
        const idx = part.indexOf('=');
        if (idx > 0) {
          kv[part.slice(0, idx).trim().toLowerCase()] = part.slice(idx + 1).trim();
        }
      }
      const pin = kv.pin || kv.userid || kv.enrollnumber;
      const dt = kv.time || kv.datetime || kv.timestamp;
      if (pin && dt) {
        const parsed = new Date(dt.replace(' ', 'T'));
        if (!isNaN(parsed.getTime())) {
          punches.push({
            pin: String(pin).trim(),
            timestamp: parsed,
            punch_type: kv.status === '1' ? 'OUT' : kv.status === '0' ? 'IN' : 'AUTO',
            verify_mode: kv.verify === '15' ? 'FACE' : 'FP',
          });
        }
      }
      continue;
    }

    // Tab/comma/semicolon/multi-space format: 101 \t 2026-12-21 08:05:12 \t 1 \t 0
    const dtMatch = line.match(/(\d{4}[-/]\d{1,2}[-/]\d{1,2}[\sT]\d{1,2}:\d{2}(?::\d{2})?)/);
    if (dtMatch) {
      const dtStr = dtMatch[1].replace(/\//g, '-').replace(' ', 'T');
      const parsed = new Date(dtStr);
      if (isNaN(parsed.getTime())) continue;

      const before = line.slice(0, dtMatch.index).split(/[\t,;]+/).map((s) => s.trim()).filter(Boolean);
      const after = line.slice(dtMatch.index + dtMatch[0].length).split(/[\t,;]+/).map((s) => s.trim()).filter(Boolean);
      const pin = before[0] || '';
      if (!pin || /^(pin|id|user|emp|رقم|كود)/i.test(pin)) continue;

      const statusFlag = after[1] ?? after[0];
      punches.push({
        pin,
        timestamp: parsed,
        punch_type: statusFlag === '1' || /out|خروج/i.test(String(statusFlag)) ? 'OUT' : statusFlag === '0' || /in|دخول/i.test(String(statusFlag)) ? 'IN' : 'AUTO',
        verify_mode: 'FP',
      });
    }
  }
  return punches;
}

/**
 * Parse Excel (.xlsx/.xls) buffer exported from ZKTeco / HR software into punches.
 */
export function parseBiometricExcelBuffer(buffer) {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) return [];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
  const punches = [];

  for (const row of rows) {
    const entries = Object.entries(row);
    const findVal = (patterns) => {
      for (const [k, v] of entries) {
        if (patterns.some((p) => p.test(k.trim()))) return v;
      }
      return '';
    };

    const pin = String(
      findVal([/pin/i, /user.?id/i, /ac.?no/i, /enroll/i, /badge/i, /رقم البصمة/, /كود/])
    ).trim();
    const dtVal = findVal([/time/i, /date.?time/i, /punch/i, /clock/i, /الوقت/, /التاريخ/]);
    const inVal = findVal([/^in$/i, /check.?in/i, /دخول/, /حضور/]);
    const outVal = findVal([/^out$/i, /check.?out/i, /خروج/, /انصراف/]);
    const dateOnly = findVal([/^date$/i, /^التاريخ$/]);

    if (!pin) continue;

    if (dtVal) {
      const dt = dtVal instanceof Date ? dtVal : new Date(String(dtVal).trim().replace(' ', 'T'));
      if (!isNaN(dt.getTime())) {
        punches.push({ pin, timestamp: dt, punch_type: 'AUTO', verify_mode: 'FP' });
      }
    } else if (dateOnly && (inVal || outVal)) {
      const baseDate = dateOnly instanceof Date ? formatLocalDate(dateOnly) : String(dateOnly).trim().slice(0, 10);
      if (inVal) {
        const tIn = inVal instanceof Date ? inVal : new Date(`${baseDate}T${String(inVal).trim()}`);
        if (!isNaN(tIn.getTime())) punches.push({ pin, timestamp: tIn, punch_type: 'IN', verify_mode: 'FP' });
      }
      if (outVal) {
        const tOut = outVal instanceof Date ? outVal : new Date(`${baseDate}T${String(outVal).trim()}`);
        if (!isNaN(tOut.getTime())) punches.push({ pin, timestamp: tOut, punch_type: 'OUT', verify_mode: 'FP' });
      }
    }
  }
  return punches;
}

/**
 * Ingest normalized punch events into AttendanceLog, matching Employees by biometric_user_id or employee_code.
 */
export async function ingestBiometricPunches(punches, { source = 'DEVICE_PUSH', device = null } = {}) {
  if (!Array.isArray(punches) || punches.length === 0) {
    return { total_punches: 0, days_updated: 0, matched_pins: 0, unmatched_pins: [] };
  }

  const employees = await Employee.find().lean();
  const byPin = new Map();
  for (const emp of employees) {
    if (emp.biometric_user_id) byPin.set(String(emp.biometric_user_id).trim(), emp);
    if (emp.employee_code) byPin.set(String(emp.employee_code).trim().toUpperCase(), emp);
  }

  const grouped = new Map();
  for (const p of punches) {
    const pin = String(p.pin || '').trim();
    const ts = p.timestamp instanceof Date ? p.timestamp : new Date(p.timestamp);
    if (!pin || isNaN(ts.getTime())) continue;
    const dateKey = formatLocalDate(ts);
    const key = `${pin}__${dateKey}`;
    if (!grouped.has(key)) grouped.set(key, { pin, date: dateKey, events: [] });
    grouped.get(key).events.push({
      time: ts,
      punch_type: p.punch_type || 'AUTO',
      verify_mode: p.verify_mode || 'FP',
      device_name: device?.name || '',
    });
  }

  let days_updated = 0;
  const matchedPinsSet = new Set();
  const unmatchedPinsSet = new Set();

  for (const { pin, date, events } of grouped.values()) {
    const emp = byPin.get(pin) || byPin.get(pin.toUpperCase()) || null;
    if (emp) matchedPinsSet.add(pin);
    else unmatchedPinsSet.add(pin);

    const filter = emp
      ? { date, employee_id: emp._id }
      : { date, biometric_user_id: pin, employee_id: null };

    let log = await AttendanceLog.findOne(filter);
    const existingPunches = log?.raw_punches || [];
    const seenIso = new Set(existingPunches.map((x) => new Date(x.time).toISOString()));
    const merged = [...existingPunches];

    for (const ev of events) {
      const iso = ev.time.toISOString();
      if (!seenIso.has(iso)) {
        seenIso.add(iso);
        merged.push(ev);
      }
    }

    merged.sort((a, b) => new Date(a.time) - new Date(b.time));
    const checkIn = merged[0] ? new Date(merged[0].time) : null;
    const lastTs = merged.length > 1 ? new Date(merged[merged.length - 1].time) : null;
    const checkOut = lastTs && checkIn && lastTs.getTime() - checkIn.getTime() > 60000 ? lastTs : null;
    const metrics = computeAttendanceMetrics(checkIn, checkOut, emp);

    if (!log) {
      log = new AttendanceLog({
        date,
        employee_id: emp ? emp._id : null,
        biometric_user_id: pin,
        employee_name_snapshot: emp ? emp.full_name : `بصمة غير مربوطة #${pin}`,
        department_snapshot: emp ? emp.department : 'غير محدد',
        device_id: device?._id || null,
        source,
      });
    }

    log.raw_punches = merged;
    log.check_in = checkIn;
    log.check_out = checkOut;
    log.work_hours = metrics.work_hours;
    log.late_minutes = metrics.late_minutes;
    log.early_leave_minutes = metrics.early_leave_minutes;
    log.overtime_hours = metrics.overtime_hours;
    log.status = metrics.status;
    if (device?._id) log.device_id = device._id;
    log.source = source;
    await log.save();
    days_updated++;
  }

  return {
    total_punches: punches.length,
    days_updated,
    matched_pins: matchedPinsSet.size,
    unmatched_pins: Array.from(unmatchedPinsSet),
  };
}
