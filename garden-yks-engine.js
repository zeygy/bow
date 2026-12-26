// ============================================================
// Production (v2.6.5)
// GardenYKSEngine — Canonical YKS Resource Management, Realistic Minute-Capacity
// Replanning (No Forced Overflow Placement), ADHD-Personalized Duration Planning,
// Deduplicated Archive/Flashcard Review Engine, Mock-Exam Gap Analysis & TR 24h Format.
//
// Core Guarantees:
//  - Single canonical resource model synchronized with planner.plans (no dual list)
//  - Replanning future resource tasks NEVER touches completed past tasks or rewards
//  - Minute-capacity redistribution considers availableMinutes, energy, subject/resource
//    calibrated pace, break/transition buffers, studyDays, targetEndDate, examDate & load
//  - If NO eligible day within capacity exists (up to 30 days / targetEndDate / examDate),
//    NEVER forces placement; leaves plan untouched (mutated: false) and returns reasoned options
//  - Archive (planner.questions / mistakes) + Flashcards reviews are strictly deduplicated
// ============================================================
(function(global){
 'use strict';

 const ENGINE_VERSION = '2.6.5';

 const RESOURCE_TYPES = Object.freeze(['kitap', 'fasikül', 'deneme', 'diğer']);
 const PROGRESS_UNITS = Object.freeze(['sayfa', 'test', 'soru', 'konu']);
 const EXAM_TRACKS = Object.freeze(['TYT', 'AYT', 'YDT', 'Genel']);
 const ERROR_TYPES = Object.freeze(['bilgi_eksigi', 'dikkat', 'zaman', 'yorum', 'diger']);

 const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
 ];
 const TR_MONTHS_SHORT = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'
 ];
 const TR_DAYS = [
  'Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'
 ];

 function clamp(n, lo, hi){
  return Math.max(lo, Math.min(hi, Number(n) || 0));
 }

 function parseIsoDate(iso){
  const parts = String(iso || '').slice(0, 10).split('-').map(Number);
  if(parts.length !== 3 || parts.some(isNaN)) return null;
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
 }

 function addDaysIso(isoDate, deltaDays){
  const dt = parseIsoDate(isoDate);
  if(!dt) return String(isoDate || '');
  dt.setUTCDate(dt.getUTCDate() + Number(deltaDays || 0));
  return dt.toISOString().slice(0, 10);
 }

 function diffDaysIso(fromIso, toIso){
  const a = parseIsoDate(fromIso);
  const b = parseIsoDate(toIso);
  if(!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86400000);
 }

 function formatTime24h(dateOrMs, lang){
  const dt = (dateOrMs instanceof Date) ? dateOrMs : new Date(Number(dateOrMs) || Date.now());
  if(isNaN(dt.getTime())) return '00:00';
  if(lang === 'en'){
   return dt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return hh + ':' + mm;
 }

 function formatDateTR(isoDate, opts){
  const o = opts || {};
  const dt = parseIsoDate(isoDate);
  if(!dt) return String(isoDate || '');
  const d = dt.getUTCDate();
  const m = dt.getUTCMonth();
  const y = dt.getUTCFullYear();
  const wd = dt.getUTCDay();
  if(o.compact) return d + ' ' + TR_MONTHS_SHORT[m];
  if(o.withYear) return d + ' ' + TR_MONTHS[m] + ' ' + y + (o.withWeekday ? (' ' + TR_DAYS[wd]) : '');
  return d + ' ' + TR_MONTHS[m] + (o.withWeekday !== false ? (' ' + TR_DAYS[wd]) : '');
 }

 function getContainer(rawState){
  return (rawState && rawState.state && typeof rawState.state === 'object') ? rawState.state : (rawState || {});
 }

 function getTaskList(rawState){
  const c = getContainer(rawState);
  if(!c || !c.planner) return [];
  if(Array.isArray(c.planner.tasks)) return c.planner.tasks;
  if(Array.isArray(c.planner.items)) return c.planner.items;
  return [];
 }

 function ensureYksState(rawState){
  const c = getContainer(rawState);
  if(!c.planner || typeof c.planner !== 'object') c.planner = {};
  if(!c.play || typeof c.play !== 'object') c.play = {};
  if(!c.play.yks || typeof c.play.yks !== 'object'){
   c.play.yks = { schemaVersion: 2, examDate: null, resources: [], mockExams: [] };
  }
  if(!Array.isArray(c.play.yks.resources)) c.play.yks.resources = [];
  if(!Array.isArray(c.play.yks.mockExams)) c.play.yks.mockExams = [];
  if(!c.play.yks.examDate && c.play.goal && c.play.goal.date){
   c.play.yks.examDate = String(c.play.goal.date).slice(0, 10);
  }
  return c.play.yks;
 }

 // ------------------------------------------------------------
 // 1. Canonical YKS Resource Model (Unified with planner.plans)
 // ------------------------------------------------------------
 function normalizeResource(raw){
  const r = raw || {};
  const pickNum = (...vals) => {
   for(const v of vals){
    if(v !== undefined && v !== null && v !== ''){
     const n = Number(v);
     if(Number.isFinite(n)) return n;
    }
   }
   return null;
  };
  const resolvedStart = pickNum(r.startNo, r.first, r.from, r.fromNo);
  const resolvedEnd = pickNum(r.endNo, r.last, r.to, r.toNo);
  const startNo = Math.max(1, resolvedStart !== null ? resolvedStart : 1);
  const endNo = Math.max(startNo, resolvedEnd !== null ? resolvedEnd : 120);
  const totalUnits = Math.max(1, (endNo - startNo) + 1);
  const completedUnits = clamp(r.completedUnits !== undefined ? r.completedUnits : 0, 0, totalUnits);
  const rawType = String(r.resourceType || (r.book === false ? 'diğer' : 'kitap')).toLowerCase();
  const resourceType = RESOURCE_TYPES.includes(rawType) ? rawType : 'kitap';
  const rawUnit = String(r.unit || 'sayfa').toLowerCase();
  const unit = PROGRESS_UNITS.includes(rawUnit) ? rawUnit : 'sayfa';
  const rawTrack = String(r.examTrack || 'TYT').toUpperCase();
  const examTrack = EXAM_TRACKS.includes(rawTrack) ? rawTrack : 'TYT';
  // planner.plans stores `week` as 0=Mon..6=Sun; convert to JS getUTCDay() (0=Sun..6=Sat)
  const rawDays = Array.isArray(r.studyDays) && r.studyDays.length
   ? r.studyDays
   : (Array.isArray(r.days) && r.days.length
      ? r.days
      : (Array.isArray(r.week) && r.week.length
         ? r.week.map(n => (Number(n) + 1) % 7)
         : [1, 2, 3, 4, 5]));
  const studyDays = rawDays.map(Number).filter(n => n >= 0 && n <= 6);
  if(!studyDays.length) studyDays.push(1, 2, 3, 4, 5);

  const defaultMinPerUnit = unit === 'test' ? 18 : (unit === 'konu' ? 40 : (unit === 'soru' ? 1.5 : 4));

  return {
   id: String(r.id || ('res-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2, 6))),
   title: String(r.title || r.name || 'Adsız Kaynak').trim(),
   examTrack,
   subject: String(r.subject || (String(r.title || r.name || '').split(/\s+/)[0]) || 'Genel').trim(),
   resourceType,
   unit,
   startNo,
   endNo,
   totalUnits,
   completedUnits,
   targetEndDate: String(r.end || r.targetEndDate || r.toDate || addDaysIso(new Date().toISOString().slice(0, 10), 30)).slice(0, 10),
   startDate: String(r.begin || r.startDate || r.fromDate || new Date().toISOString().slice(0, 10)).slice(0, 10),
   studyDays,
   estimatedMinPerUnit: Number(r.estimatedMinPerUnit) > 0 ? Number(r.estimatedMinPerUnit) : defaultMinPerUnit,
   actualMinPerUnit: Number(r.actualMinPerUnit) > 0 ? Number(r.actualMinPerUnit) : null,
   chapters: Array.isArray(r.chapters) ? r.chapters.slice() : [],
   updatedAt: r.updatedAt || new Date().toISOString()
  };
 }

 // Returns canonical resource list from planner.plans (books) + play.yks.resources deduplicated by id
 function getCanonicalResources(rawState){
  const c = getContainer(rawState);
  const yks = ensureYksState(rawState);
  const byId = new Map();
  if(c.planner && Array.isArray(c.planner.plans)){
   for(const p of c.planner.plans){
    if(p && p.book !== false){
     const nr = normalizeResource(p);
     byId.set(nr.id, nr);
    }
   }
  }
  for(const r of yks.resources){
   if(r && r.id && !byId.has(r.id)){
    byId.set(r.id, normalizeResource(r));
   }
  }
  return Array.from(byId.values());
 }

 function countStudyDaysBetween(fromIso, toIso, studyDays){
  const start = parseIsoDate(fromIso);
  const end = parseIsoDate(toIso);
  if(!start || !end || end < start) return 0;
  const set = new Set((Array.isArray(studyDays) && studyDays.length) ? studyDays : [0, 1, 2, 3, 4, 5, 6]);
  let count = 0;
  const cur = new Date(start.getTime());
  let guard = 0;
  while(cur <= end && guard < 1500){
   if(set.has(cur.getUTCDay())) count++;
   cur.setUTCDate(cur.getUTCDate() + 1);
   guard++;
  }
  return count;
 }

 function listStudyDatesBetween(fromIso, toIso, studyDays){
  const start = parseIsoDate(fromIso);
  const end = parseIsoDate(toIso);
  if(!start || !end || end < start) return [];
  const set = new Set((Array.isArray(studyDays) && studyDays.length) ? studyDays : [0, 1, 2, 3, 4, 5, 6]);
  const out = [];
  const cur = new Date(start.getTime());
  let guard = 0;
  while(cur <= end && guard < 1500){
   if(set.has(cur.getUTCDay())) out.push(cur.toISOString().slice(0, 10));
   cur.setUTCDate(cur.getUTCDate() + 1);
   guard++;
  }
  return out;
 }

 function computeResourceMetrics(resource, rawState, todayIso){
  const r = normalizeResource(resource);
  const today = String(todayIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const remainingUnits = Math.max(0, r.totalUnits - r.completedUnits);
  const progressPct = Math.round((r.completedUnits / Math.max(1, r.totalUnits)) * 100);
  const remainingStudyDays = countStudyDaysBetween(today, r.targetEndDate, r.studyDays);
  const totalPlannedStudyDays = Math.max(1, countStudyDaysBetween(r.startDate, r.targetEndDate, r.studyDays));
  const elapsedStudyDays = Math.max(0, totalPlannedStudyDays - remainingStudyDays);
  const expectedCompletedByToday = Math.round((elapsedStudyDays / totalPlannedStudyDays) * r.totalUnits);
  const delayUnits = Math.max(0, expectedCompletedByToday - r.completedUnits);

  const cal = (global.GardenAdaptiveADHD && rawState)
   ? global.GardenAdaptiveADHD.getCalibrationModel(rawState, { subject: r.subject, taskType: r.resourceType })
   : { multiplier: 1.0, confident: false, sampleCount: 0 };

  const effectiveMinPerUnit = Number(((r.actualMinPerUnit || r.estimatedMinPerUnit) * (cal.multiplier || 1.0)).toFixed(2));
  const dailyWorkloadUnits = remainingUnits === 0 ? 0 : Math.ceil(remainingUnits / Math.max(1, remainingStudyDays));
  const dailyWorkloadMin = Math.round(dailyWorkloadUnits * effectiveMinPerUnit);

  let capacityStatus = 'on_track';
  if(remainingUnits === 0) capacityStatus = 'completed';
  else if(remainingStudyDays === 0 || delayUnits >= Math.max(5, Math.round(r.totalUnits * 0.15))) capacityStatus = 'behind';
  else if(dailyWorkloadMin > 90 || delayUnits > 0) capacityStatus = 'tight';

  return {
   id: r.id,
   title: r.title,
   examTrack: r.examTrack,
   subject: r.subject,
   resourceType: r.resourceType,
   unit: r.unit,
   totalUnits: r.totalUnits,
   completedUnits: r.completedUnits,
   remainingUnits,
   progressPct,
   targetEndDate: r.targetEndDate,
   remainingStudyDays,
   dailyWorkloadUnits,
   estimatedMinPerUnit: r.estimatedMinPerUnit,
   effectiveMinPerUnit,
   calibrationMultiplier: cal.multiplier || 1.0,
   calibrationConfident: Boolean(cal.confident),
   dailyWorkloadMin,
   delayUnits,
   isBehindSchedule: delayUnits > 0,
   capacityStatus
  };
 }

 // Updates canonical resource (in planner.plans and/or play.yks.resources) and replans ONLY
 // future pending tasks. Completed past tasks and unrelated tasks are strictly preserved untouched.
 function replanFutureTasksForResource(rawState, resourceId, newCompletedUnits, opts){
  const o = opts || {};
  const todayIso = String(o.todayIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const c = getContainer(rawState);
  const yks = ensureYksState(rawState);

  let canonicalPlan = null;
  if(c.planner && Array.isArray(c.planner.plans)){
   canonicalPlan = c.planner.plans.find(p => p && p.id === resourceId) || null;
  }
  const yksIdx = yks.resources.findIndex(x => x && x.id === resourceId);
  const sourceObj = canonicalPlan || (yksIdx >= 0 ? yks.resources[yksIdx] : null);
  if(!sourceObj) return { ok: false, reason: 'RESOURCE_NOT_FOUND' };

  const res = normalizeResource(sourceObj);
  res.completedUnits = clamp(newCompletedUnits, 0, res.totalUnits);
  if(o.newTargetEndDate) res.targetEndDate = String(o.newTargetEndDate).slice(0, 10);

  // Finding 2 fix: Validate feasibility BEFORE mutating resource metadata or existing tasks!
  const remainingUnits = Math.max(0, res.totalUnits - res.completedUnits);
  const futureDates = listStudyDatesBetween(todayIso, res.targetEndDate, res.studyDays);
  if(remainingUnits > 0 && futureDates.length === 0){
   return {
    ok: false,
    mutated: false,
    reason: 'NO_FUTURE_STUDY_DAYS',
    remainingUnits,
    message: 'Kalan çalışma için hedef bitiş tarihine kadar uygun çalışma günü bulunamadı; mevcut görevler ve kaynak bilgileri değiştirilmedi.'
   };
  }

  res.updatedAt = new Date().toISOString();

  // Keep canonical planner.plans entry synchronized (single canonical source!)
  if(canonicalPlan){
   canonicalPlan.completedUnits = res.completedUnits;
   canonicalPlan.end = res.targetEndDate;
   canonicalPlan.targetEndDate = res.targetEndDate;
   canonicalPlan.updatedAt = res.updatedAt;
   canonicalPlan.revision = (Number(canonicalPlan.revision || 0) + 1);
  }
  if(yksIdx >= 0){
   yks.resources[yksIdx] = res;
  }

  const list = getTaskList(rawState);
  let preservedCompletedCount = 0;
  const keptTasks = [];
  for(const t of list){
   if(!t) continue;
   const belongs = (t.resourceId === resourceId || t.planId === resourceId);
   const isDone = Boolean(t.done || t.status === 'done');
   const isPast = Boolean(t.date && t.date < todayIso);
   if(belongs && (isDone || isPast)){
    preservedCompletedCount++;
    keptTasks.push(t);
   }else if(!belongs){
    keptTasks.push(t);
   }
  }
  const createdTasks = [];

  if(remainingUnits > 0 && futureDates.length > 0){
   let cursorUnit = res.startNo + res.completedUnits;
   const perDayBase = Math.floor(remainingUnits / futureDates.length);
   let extra = remainingUnits % futureDates.length;
   const metrics = computeResourceMetrics(res, rawState, todayIso);

   for(let i = 0; i < futureDates.length; i++){
    const chunk = perDayBase + (extra > 0 ? 1 : 0);
    if(extra > 0) extra--;
    if(chunk <= 0) continue;
    const fromU = cursorUnit;
    const toU = cursorUnit + chunk - 1;
    cursorUnit += chunk;
    const estMin = Math.max(10, Math.round(chunk * metrics.effectiveMinPerUnit));
    const taskObj = {
     id: 'yks-' + res.id + '-' + futureDates[i] + '-' + fromU,
     resourceId: res.id,
     planId: res.id,
     examTrack: res.examTrack,
     subject: res.subject,
     taskType: res.resourceType,
     title: res.title + ' · ' + fromU + '-' + toU + ' ' + res.unit,
     date: futureDates[i],
     durationMin: estMin,
     estimatedMin: estMin,
     unitCount: chunk,
     unit: res.unit,
     status: 'todo',
     done: false,
     revision: 1
    };
    createdTasks.push(taskObj);
    keptTasks.push(taskObj);
   }
  }

  if(c.planner && Array.isArray(c.planner.tasks)){
   c.planner.tasks.length = 0;
   for(const t of keptTasks) c.planner.tasks.push(t);
  }else if(c.planner && Array.isArray(c.planner.items)){
   c.planner.items.length = 0;
   for(const t of keptTasks) c.planner.items.push(t);
  }

  return {
   ok: true,
   resource: res,
   preservedCompletedCount,
   updatedFutureCount: createdTasks.length,
   remainingUnits,
   metrics: computeResourceMetrics(res, rawState, todayIso)
  };
 }

 // ------------------------------------------------------------
 // 2. Realistic ADHD-Personalized Smart Daily Planning & Replanning
 // ------------------------------------------------------------
 function estimateTaskCalibratedMin(rawState, task){
  const baseMin = Math.max(5, Number((task && (task.durationMin || task.dur || task.mins || task.estimatedMin)) || 25));
  if(!global.GardenAdaptiveADHD || !rawState){
   return { baseMin, calibratedMin: baseMin, multiplier: 1.0, confident: false, sampleCount: 0, startDelayBufferMin: 0 };
  }
  const subject = task && task.subject ? String(task.subject).toLowerCase() : undefined;
  const taskType = task && task.taskType ? String(task.taskType).toLowerCase() : undefined;
  let cal = global.GardenAdaptiveADHD.getCalibrationModel(rawState, { subject, taskType });
  if(!cal.confident && subject){
   const subjCal = global.GardenAdaptiveADHD.getCalibrationModel(rawState, { subject });
   if(subjCal.sampleCount > cal.sampleCount) cal = subjCal;
  }
  if(!cal.confident){
   const globalCal = global.GardenAdaptiveADHD.getCalibrationModel(rawState);
   if(globalCal.sampleCount > cal.sampleCount) cal = globalCal;
  }
  const an = global.GardenAdaptiveADHD.computePersonalAnalytics(rawState);
  // Only add learned start-delay & pause buffer when sufficient personal data exists (n >= 3)
  const startDelayBufferMin = (an && an.sufficientData && an.avgStartDelayMin > 0)
   ? Math.min(10, Math.round(an.avgStartDelayMin * 0.5))
   : 0;
  return {
   baseMin,
   calibratedMin: Math.max(5, Math.round(baseMin * (cal.multiplier || 1.0))),
   multiplier: cal.multiplier || 1.0,
   confident: Boolean(cal.confident),
   sampleCount: cal.sampleCount || 0,
   startDelayBufferMin
  };
 }

 // Finding 3 fix: Single canonical daily capacity source across Today, Daily Planner & Redistribution
 function getCanonicalDailyCapacityMin(rawState, opts){
  const o = opts || {};
  if(o.availableMinutes !== undefined && o.availableMinutes !== null && Number(o.availableMinutes) > 0){
   return clamp(o.availableMinutes, 15, 720);
  }
  const c = getContainer(rawState);
  const customMin = (c.play && Number(c.play.dailyCapacityMin) > 0)
   ? Number(c.play.dailyCapacityMin)
   : ((c.play && c.play.yks && Number(c.play.yks.dailyCapacityMin) > 0)
      ? Number(c.play.yks.dailyCapacityMin)
      : ((c.planner && Number(c.planner.dailyCapacityMin) > 0) ? Number(c.planner.dailyCapacityMin) : null));
  if(customMin !== null) return clamp(customMin, 15, 720);
  const energy = o.energy || (c.play && c.play.energy) || 'medium';
  return energy === 'high' ? 180 : (energy === 'low' ? 60 : 120);
 }

 function buildSmartDailyPlan(rawState, opts){
  const o = opts || {};
  const todayIso = String(o.dateIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const energy = o.energy || 'medium';
  const energyFactor = energy === 'low' ? 0.65 : (energy === 'high' ? 1.1 : 1.0);
  const availableMinutes = getCanonicalDailyCapacityMin(rawState, o);
  const effectiveAvailableMin = Math.round(availableMinutes * energyFactor);

  // Pull personal analytics for honest ADHD-aware buffer & duration decisions
  const personalAnalytics = (global.GardenAdaptiveADHD && rawState)
   ? global.GardenAdaptiveADHD.computePersonalAnalytics(rawState)
   : null;
  const learnedPauseBuffer = (personalAnalytics && personalAnalytics.sufficientData && personalAnalytics.avgPausedMin)
   ? clamp(Math.round(personalAnalytics.avgPausedMin), 5, 15)
   : 7;
  const bufferPerTaskMin = clamp(o.bufferPerTaskMin !== undefined ? o.bufferPerTaskMin : learnedPauseBuffer, 0, 25);

  const tasks = Array.isArray(o.tasks) ? o.tasks : getTaskList(rawState).filter(t => t && t.date === todayIso);
  const pending = tasks.filter(t => t && !t.done && t.status !== 'done' && t.status !== 'skipped');
  const done = tasks.filter(t => t && (t.done || t.status === 'done'));

  const yks = ensureYksState(rawState);
  const examDate = o.examDateIso || yks.examDate || null;
  const daysToExam = examDate ? Math.max(0, diffDaysIso(todayIso, examDate)) : null;

  const mockGaps = analyzeMockExamGaps(o.mockExams || yks.mockExams);
  const gapTopicSet = new Set(mockGaps.priorityTopics.map(g => g.topic.toLowerCase()));

  const scored = pending.map((t, idx) => {
   const est = estimateTaskCalibratedMin(rawState, t);
   let priorityScore = 10;
   if(t.anchor || t.isAnchor || t.prio || t.priority === 'high') priorityScore += 40;
   if(t.isReview || t.reviewKey) priorityScore += 20;
   const titleLow = String(t.title || t.name || t.t || '').toLowerCase();
   for(const gt of gapTopicSet){
    if(gt && titleLow.includes(gt)){ priorityScore += 25; break; }
   }
   const taskBuffer = bufferPerTaskMin + (est.startDelayBufferMin || 0);
   return {
    task: t,
    originalIndex: idx,
    priorityScore,
    baseMin: est.baseMin,
    calibratedMin: est.calibratedMin,
    bufferMin: taskBuffer,
    totalCostMin: est.calibratedMin + taskBuffer,
    multiplier: est.multiplier,
    calibrationConfident: est.confident
   };
  });

  scored.sort((a, b) => (b.priorityScore - a.priorityScore) || (a.originalIndex - b.originalIndex));

  const fitting = [];
  const overflow = [];
  let accMin = 0;
  for(const item of scored){
   if(accMin + item.totalCostMin <= effectiveAvailableMin){
    accMin += item.totalCostMin;
    fitting.push(item);
   }else{
    overflow.push(item);
   }
  }

  const totalNeededMin = scored.reduce((a, x) => a + x.totalCostMin, 0);
  const overloadMinutes = Math.max(0, totalNeededMin - effectiveAvailableMin);
  const overloaded = overloadMinutes > 0 && overflow.length > 0;

  const userApprovalOptions = overloaded ? [
   {
    id: 'redistribute_overflow_to_future',
    label: overflow.length + ' taşan görevi kapasitesi uygun sonraki günlere dağıt',
    impact: overloadMinutes + ' dk yük uygun günlere dengelenir; uygun gün yoksa hiçbir kayıt zorla taşınmaz.'
   },
   {
    id: 'switch_low_energy_subset',
    label: 'Düşük enerji görünümüne geç (en önemli ' + Math.min(2, fitting.length) + ' görev)',
    impact: 'Diğer görevler silinmez, yalnızca geçici olarak gizlenir.'
   },
   {
    id: 'extend_target_dates',
    label: 'Kaynak bitiş tarihlerini esnet',
    impact: 'Günlük çalışma dakikası kapasitene uyarlanır.'
   },
   {
    id: 'split_oversized_task',
    label: 'Büyük görevi daha küçük parçalara böl',
    impact: 'Tek seferde sığmayan görev birden fazla kısa oturuma ayrılır; onaylamadan bölünmez.'
   },
   {
    id: 'keep_as_is',
    label: 'Planı değiştirmeden bırak',
    impact: 'Hiçbir görev taşınmaz veya silinmez.'
   }
  ] : [];

  return {
   dateIso: todayIso,
   daysToExam,
   energy,
   availableMinutes,
   effectiveAvailableMin,
   bufferPerTaskMin,
   personalizationConfident: Boolean(personalAnalytics && personalAnalytics.sufficientData),
   personalizationNote: personalAnalytics ? personalAnalytics.uncertaintyNote : null,
   doneCount: done.length,
   pendingCount: pending.length,
   totalNeededMin,
   overloadMinutes,
   overloaded,
   fittingTasks: fitting.map(x => x.task),
   overflowTasks: overflow.map(x => x.task),
   scoredItems: scored,
   mockExamGaps: mockGaps,
   userApprovalOptions,
   mutatedSilently: false
  };
 }

 // Realistic minute-capacity redistribution respecting availableMinutes, energy, calibration,
 // buffers, resource studyDays, resource targetEndDate, examDate, and existing day load.
 // CRITICAL: If NO eligible day within capacity exists within maxSearchDays (default 30),
 // NEVER forces placement onto an overloaded day — aborts with mutated: false & reasoned options!
 function applyMinuteCapacityRedistribution(rawState, fromDateIso, opts){
  const o = opts || {};
  const list = getTaskList(rawState);
  if(!list.length) return { ok: true, movedCount: 0, movedIds: [], moves: [], mutated: false };

  const energy = o.energy || 'medium';
  const availableMinutes = getCanonicalDailyCapacityMin(rawState, { availableMinutes: o.availableMinutes, energy });
  const maxSearchDays = clamp(o.maxSearchDays !== undefined ? o.maxSearchDays : 30, 1, 60);
  const yks = ensureYksState(rawState);
  const examDate = o.examDateIso || yks.examDate || null;

  const resourcesById = new Map();
  for(const r of getCanonicalResources(rawState)) resourcesById.set(r.id, r);

  const plan = buildSmartDailyPlan(rawState, {
   dateIso: fromDateIso,
   availableMinutes,
   energy,
   bufferPerTaskMin: o.bufferPerTaskMin,
   examDateIso: examDate
  });
  // Consistent learned/explicit buffer used for BOTH today and future-day capacity checks
  const effectiveBufferMin = plan.bufferPerTaskMin;

  if(!plan.overloaded || plan.overflowTasks.length === 0){
   return { ok: true, movedCount: 0, movedIds: [], moves: [], mutated: false, effectiveAvailableMin: plan.effectiveAvailableMin };
  }

  // Compute existing minute load per future date using the exact same buffer & calibration
  const dateMinLoad = {};
  for(const t of list){
   if(!t || !t.date || t.done || t.status === 'done' || t.status === 'skipped') continue;
   const est = estimateTaskCalibratedMin(rawState, t);
   dateMinLoad[t.date] = (dateMinLoad[t.date] || 0) + est.calibratedMin + effectiveBufferMin + (est.startDelayBufferMin || 0);
  }

  // First pass: validate ALL overflow placements in memory BEFORE mutating any task!
  const tentativeLoad = Object.assign({}, dateMinLoad);
  const plannedMoves = [];
  const unplacedTasks = [];
  const futureDayCap = getCanonicalDailyCapacityMin(rawState, { availableMinutes: o.availableMinutes, energy: 'medium' });

  for(const task of plan.overflowTasks){
   const est = estimateTaskCalibratedMin(rawState, task);
   const costMin = est.calibratedMin + effectiveBufferMin + (est.startDelayBufferMin || 0);
   const res = (task.resourceId || task.planId) ? resourcesById.get(task.resourceId || task.planId) : null;
   const allowedStudyDays = (res && Array.isArray(res.studyDays) && res.studyDays.length) ? new Set(res.studyDays) : null;
   const hardDeadline = [res && res.targetEndDate, examDate].filter(Boolean).sort()[0] || null;

   let chosenDate = null;
   for(let dayOffset = 1; dayOffset <= maxSearchDays; dayOffset++){
    const cand = addDaysIso(fromDateIso, dayOffset);
    if(hardDeadline && cand > hardDeadline) break;
    if(allowedStudyDays){
     const dt = parseIsoDate(cand);
     if(dt && !allowedStudyDays.has(dt.getUTCDay())) continue;
    }
    if(((tentativeLoad[cand] || 0) + costMin) <= futureDayCap){
     chosenDate = cand;
     break;
    }
   }

   if(!chosenDate){
    unplacedTasks.push({
     taskId: task.id,
     title: task.title || task.name || '',
     costMin,
     hardDeadline
    });
   }else{
    tentativeLoad[chosenDate] = (tentativeLoad[chosenDate] || 0) + costMin;
    plannedMoves.push({ task, targetDate: chosenDate });
   }
  }

  // If ANY overflow task cannot fit within capacity/constraints, DO NOT force-place or mutate silently!
  if(unplacedTasks.length > 0){
   return {
    ok: false,
    noCapacityFound: true,
    mutated: false,
    movedCount: 0,
    movedIds: [],
    moves: [],
    unplacedTasks,
    reason: 'NO_ELIGIBLE_DAY_WITHIN_CAPACITY',
    message: unplacedTasks.length + ' görev için sonraki ' + maxSearchDays + ' gün içinde kapasite ve hedef tarih sınırlarına uyan boş gün bulunamadı. Plan değiştirilmedi.',
    options: [
     { id: 'extend_target_date', label: 'Kaynak bitiş tarihini uzat', impact: 'Daha fazla çalışma günü açılır.' },
     { id: 'increase_daily_minutes', label: 'Günlük çalışma süresini geçici artır', impact: 'Uygun gün kapasitesi yükselir.' },
     { id: 'switch_low_energy', label: 'Düşük enerji görünümüne geç', impact: 'Plan bozulmadan yalnızca temel görevler gösterilir.' },
     { id: 'keep_as_is', label: 'Planı olduğu gibi koru', impact: 'Hiçbir görev silinmez veya taşınmaz.' }
    ]
   };
  }

  // All placements valid — commit atomically and record expectedRevision for safe Undo
  const moves = [];
  const movedIds = [];
  for(const pm of plannedMoves){
   const task = pm.task;
   const prevRevision = Number(task.revision || 0);
   const nextRevision = prevRevision + 1;
   moves.push({
    taskId: task.id,
    fromDate: task.date,
    toDate: pm.targetDate,
    prevRevision,
    expectedRevision: nextRevision
   });
   task.date = pm.targetDate;
   task.revision = nextRevision;
   movedIds.push(task.id);
  }

  let undoEntry = null;
  if(global.GardenAppDataBridge && typeof global.GardenAppDataBridge.recordUndoableAction === 'function'){
   undoEntry = global.GardenAppDataBridge.recordUndoableAction(
    movedIds.length + ' taşan görev dakika kapasitesine göre dağıtıldı',
    { kind: 'date_moves', moves }
   );
  }

  return {
   ok: true,
   noCapacityFound: false,
   mutated: true,
   movedCount: movedIds.length,
   movedIds,
   moves,
   effectiveAvailableMin: plan.effectiveAvailableMin,
   undoEntry
  };
 }

 // ------------------------------------------------------------
 // 3. Archive (Wrong/Blank Questions) + Flashcards + Mock Exams
 // ------------------------------------------------------------
 function filterMistakes(mistakes, filters){
  const list = Array.isArray(mistakes) ? mistakes : [];
  const f = filters || {};
  const todayIso = String(f.todayIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const search = String(f.search || '').trim().toLocaleLowerCase('tr');
  const subject = String(f.subject || '').trim().toLocaleLowerCase('tr');
  const topic = String(f.topic || '').trim().toLocaleLowerCase('tr');
  const source = String(f.source || '').trim().toLocaleLowerCase('tr');
  const errorType = String(f.errorType || '').trim().toLowerCase();
  const status = String(f.reviewStatus || f.status || 'all').trim().toLowerCase();

  return list.map(q => {
   if(!q) return null;
   const dueDate = String(q.due || '').slice(0, 10);
   const solved = Boolean(q.solved);
   const isDue = Boolean(!solved && dueDate && dueDate <= todayIso);
   return Object.assign({}, q, {
    subject: q.subject || (String(q.topic || '').split(/[-:·]/)[0] || '').trim() || 'Genel',
    errorType: q.errorType || 'bilgi_eksigi',
    isDue
   });
  }).filter(q => {
   if(!q) return false;
   if(subject && String(q.subject || '').toLocaleLowerCase('tr') !== subject) return false;
   if(topic && !String(q.topic || '').toLocaleLowerCase('tr').includes(topic)) return false;
   if(source && !String(q.source || '').toLocaleLowerCase('tr').includes(source)) return false;
   if(errorType && errorType !== 'all' && String(q.errorType || '').toLowerCase() !== errorType) return false;
   if(status === 'due' && !q.isDue) return false;
   if(status === 'solved' && !q.solved) return false;
   if(status === 'wrong' && (q.solved || String(q.type || '').toLowerCase() !== 'yanlış')) return false;
   if(status === 'blank' && (q.solved || String(q.type || '').toLowerCase() !== 'boş')) return false;
   if(search){
    const hay = [q.subject, q.topic, q.source, q.note, q.solution, q.errorType].join(' ').toLocaleLowerCase('tr');
    if(!hay.includes(search)) return false;
   }
   return true;
  }).sort((a, b) => (Number(b.isDue) - Number(a.isDue)) || String(a.due || '').localeCompare(String(b.due || '')));
 }

 // Generates deduplicated daily review tasks from Archive (planner.questions OR mistakes) + Flashcards.
 // Deduplicates against planner.tasks/items AND play.dailyTasks[today] so ZERO duplicate reviews occur.
 function buildDeduplicatedReviewTasks(rawState, todayIso, opts){
  const o = opts || {};
  const today = String(todayIso || new Date().toISOString().slice(0, 10)).slice(0, 10);
  const c = getContainer(rawState);
  const existingTasks = getTaskList(rawState).filter(t => t && t.date === today);
  const existingDaily = (c.play && c.play.dailyTasks && Array.isArray(c.play.dailyTasks[today])) ? c.play.dailyTasks[today] : [];
  const existingKeys = new Set();
  const coveredQuestionIds = new Set();
  const coveredCardIds = new Set();
  const scheduledRowIds = new Set(Array.isArray(o.scheduledRowIds) ? o.scheduledRowIds.map(String) : []);
  for(const t of existingTasks.concat(existingDaily)){
   if(!t) continue;
   if(t.reviewKey) existingKeys.add(String(t.reviewKey));
   if(t.id) existingKeys.add(String(t.id));
   if(Array.isArray(t.itemIds)){
    if(t.sourceSystem === 'archive') t.itemIds.forEach(qid => coveredQuestionIds.add(String(qid)));
    else if(t.sourceSystem === 'cards') t.itemIds.forEach(cid => coveredCardIds.add(String(cid)));
   }
  }

  const mistakes = (c.planner && Array.isArray(c.planner.questions) && c.planner.questions.length)
   ? c.planner.questions
   : ((c.planner && Array.isArray(c.planner.mistakes))
      ? c.planner.mistakes
      : (Array.isArray(c.mistakes) ? c.mistakes : []));
  const cards = (c.tools && Array.isArray(c.tools.cards))
   ? c.tools.cards
   : (Array.isArray(c.cards) ? c.cards : []);

  const generated = [];
  const seenKeys = new Set(existingKeys);

  const dueMistakes = filterMistakes(mistakes, { reviewStatus: 'due', todayIso: today }).filter(m => {
   if(!m) return false;
   if(m.id && scheduledRowIds.has('q/' + m.id)) return false;
   if(m.id && coveredQuestionIds.has(String(m.id))) return false;
   return true;
  });
  const bySubj = {};
  for(const m of dueMistakes){
   const subj = m.subject || 'Genel';
   if(!bySubj[subj]) bySubj[subj] = [];
   bySubj[subj].push(m);
  }
  for(const [subj, items] of Object.entries(bySubj)){
   const key = 'review:archive:' + subj.toLocaleLowerCase('tr') + ':' + today;
   if(seenKeys.has(key)) continue;
   seenKeys.add(key);
   generated.push({
    id: key,
    reviewKey: key,
    sourceSystem: 'archive',
    subject: subj,
    taskType: 'tekrar',
    isReview: true,
    date: today,
    title: subj + ' arşiv tekrarı (' + items.length + ' soru)',
    durationMin: clamp(items.length * 4, 10, 35),
    itemIds: items.map(x => x.id),
    status: 'todo',
    done: false
   });
  }

  const dueCards = cards.filter(card => {
   if(!card) return false;
   if(card.id && coveredCardIds.has(String(card.id))) return false;
   const dueDate = card.nextDue || card.due;
   return Boolean(card.hard || card.missed || (dueDate && String(dueDate).slice(0, 10) <= today));
  });
  const cardsBySubj = {};
  for(const card of dueCards){
   const subj = (card.subject || 'Genel').trim();
   if(!cardsBySubj[subj]) cardsBySubj[subj] = [];
   cardsBySubj[subj].push(card);
  }
  for(const [subj, items] of Object.entries(cardsBySubj)){
   const key = 'review:cards:' + subj.toLocaleLowerCase('tr') + ':' + today;
   if(seenKeys.has(key)) continue;
   seenKeys.add(key);
   generated.push({
    id: key,
    reviewKey: key,
    sourceSystem: 'cards',
    subject: subj,
    taskType: 'kart',
    isReview: true,
    date: today,
    title: subj + ' kart tekrarı (' + items.length + ' kart)',
    durationMin: clamp(items.length * 2, 5, 20),
    itemIds: items.map(x => x.id),
    status: 'todo',
    done: false
   });
  }

  return {
   dateIso: today,
   dueMistakeCount: dueMistakes.length,
   dueCardCount: dueCards.length,
   reviewTasks: generated,
   deduplicated: true
  };
 }

 function analyzeMockExamGaps(mockExams){
  const list = Array.isArray(mockExams) ? mockExams : [];
  const topicCounts = {};
  let latestExam = null;

  for(const ex of list){
   if(!ex) continue;
   if(!latestExam || String(ex.date || '') >= String(latestExam.date || '')) latestExam = ex;
   const weak = Array.isArray(ex.weakTopics) ? ex.weakTopics : [];
   for(const w of weak){
    const label = String(w || '').trim();
    if(!label) continue;
    topicCounts[label] = (topicCounts[label] || 0) + 1;
   }
  }

  const priorityTopics = Object.entries(topicCounts)
   .map(([topic, frequency]) => ({
    topic,
    frequency,
    recommendedAction: '"' + topic + '" için 20 dk konu tekrarı + 15 soru çözümü ekle'
   }))
   .sort((a, b) => b.frequency - a.frequency);

  return {
   examCount: list.length,
   latestExam,
   priorityTopics
  };
 }

 global.GardenYKSEngine = Object.freeze({
  ENGINE_VERSION,
  RESOURCE_TYPES,
  PROGRESS_UNITS,
  EXAM_TRACKS,
  ERROR_TYPES,
  formatTime24h,
  formatDateTR,
  ensureYksState,
  normalizeResource,
  getCanonicalResources,
  computeResourceMetrics,
  replanFutureTasksForResource,
  estimateTaskCalibratedMin,
  getCanonicalDailyCapacityMin,
  buildSmartDailyPlan,
  applyMinuteCapacityRedistribution,
  filterMistakes,
  buildDeduplicatedReviewTasks,
  analyzeMockExamGaps
 });
})(typeof window !== 'undefined' ? window : globalThis);
