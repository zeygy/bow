// ============================================================
// FINAL RC (v0.39.0-rc.5-final-release-readiness)
// GardenAdaptiveADHD — Single-Source Focus Session Lifecycle (Start/Pause/Resume/Finish/Reload),
// Personal Time Perception Training, Adaptive Capacity, Visual Timeline & Analytics.
// ============================================================
(function(global){
 'use strict';

 const ENGINE_VERSION = '0.39.0-rc.5-final-release-readiness';
 const MIN_CONFIDENT_SAMPLES = 3;
 const MAX_SAFE_BACKGROUND_MS = 90 * 60 * 1000;

 function clamp(n, lo, hi){
  return Math.max(lo, Math.min(hi, Number(n) || 0));
 }

 function formatClockHHMM(totalMin){
  const m = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return hh + ':' + mm;
 }

 function ensureAdhdState(rawState){
  const container = (rawState && rawState.state && typeof rawState.state === 'object') ? rawState.state : (rawState || {});
  if(!container.play || typeof container.play !== 'object') container.play = {};
  if(!container.play.adhdModel || typeof container.play.adhdModel !== 'object'){
   container.play.adhdModel = {
    schemaVersion: 2,
    sessions: [],
    recordedSessionIds: [],
    activeSession: null,
    notificationPrefs: {
     quietMode: false,
     hyperfocusAlertMin: 45,
     alertFrequency: 'gentle',
     breakReturnGentle: true
    },
    weeklyExercisesCompleted: []
   };
  }
  const m = container.play.adhdModel;
  if(!Array.isArray(m.sessions)) m.sessions = [];
  if(!Array.isArray(m.recordedSessionIds)) m.recordedSessionIds = m.sessions.map(s => s && s.id).filter(Boolean);
  if(!m.notificationPrefs) m.notificationPrefs = { quietMode: false, hyperfocusAlertMin: 45, alertFrequency: 'gentle', breakReturnGentle: true };
  if(!Array.isArray(m.weeklyExercisesCompleted)) m.weeklyExercisesCompleted = [];
  return m;
 }

 function getSessionState(rawState){
  const m = ensureAdhdState(rawState);
  return m.activeSession ? JSON.parse(JSON.stringify(m.activeSession)) : null;
 }

 // 1. Focus Session Lifecycle (Single Session Source + Unique Session ID)
 function startFocusSession(rawState, opts){
  const o = opts || {};
  const m = ensureAdhdState(rawState);
  const nowMs = Number(o.nowMs) || Date.now();
  const plannedStartMs = Number(o.plannedStartMs) || nowMs;
  const startDelayMin = Math.max(0, Math.round((nowMs - plannedStartMs) / 60000));
  const sessionId = String(o.sessionId || ('adhd-ses-' + nowMs.toString(36) + '-' + Math.random().toString(16).slice(2, 6)));

  if(m.activeSession && m.activeSession.id === sessionId){
   if(m.activeSession.status === 'paused'){
    return resumeFocusSession(rawState, { sessionId, nowMs });
   }
   return { ok: true, reused: true, session: JSON.parse(JSON.stringify(m.activeSession)) };
  }

  m.activeSession = {
   id: sessionId,
   taskId: String(o.taskId || 'unassigned'),
   title: String(o.title || ''),
   subject: String(o.subject || 'genel').toLowerCase(),
   taskType: String(o.taskType || 'study').toLowerCase(),
   source: String(o.source || 'manual').toLowerCase(),
   date: o.date || new Date(nowMs).toISOString().slice(0, 10),
   estimatedMin: (o.estimatedMin !== undefined && o.estimatedMin !== null && Number(o.estimatedMin) > 0) ? Number(o.estimatedMin) : null,
   startedAtMs: nowMs,
   lastResumedAtMs: nowMs,
   lastHeartbeatMs: nowMs,
   pausedAtMs: null,
   activeMs: 0,
   pausedMs: 0,
   breakMs: 0,
   pauseCount: 0,
   resumeCount: 0,
   interruptionCount: 0,
   startDelayMin,
   rewardGranted: false,
   status: 'running'
  };
  return { ok: true, session: JSON.parse(JSON.stringify(m.activeSession)) };
 }

 function pauseFocusSession(rawState, opts){
  const o = opts || {};
  const m = ensureAdhdState(rawState);
  const s = m.activeSession;
  if(!s || s.status !== 'running') return { ok: false, reason: 'NO_RUNNING_SESSION' };
  if(o.sessionId && s.id !== o.sessionId) return { ok: false, reason: 'SESSION_ID_MISMATCH' };
  const nowMs = Number(o.nowMs) || Date.now();
  s.activeMs += Math.max(0, nowMs - s.lastResumedAtMs);
  s.pausedAtMs = nowMs;
  s.lastHeartbeatMs = nowMs;
  s.pauseCount += 1;
  if(o.isInterruption) s.interruptionCount += 1;
  s.isBreak = Boolean(o.isBreak);
  s.status = 'paused';
  return { ok: true, session: JSON.parse(JSON.stringify(s)) };
 }

 function resumeFocusSession(rawState, opts){
  const o = opts || {};
  const m = ensureAdhdState(rawState);
  const s = m.activeSession;
  if(!s || s.status !== 'paused') return { ok: false, reason: 'NO_PAUSED_SESSION' };
  if(o.sessionId && s.id !== o.sessionId) return { ok: false, reason: 'SESSION_ID_MISMATCH' };
  const nowMs = Number(o.nowMs) || Date.now();
  const delta = Math.max(0, nowMs - (s.pausedAtMs || nowMs));
  if(s.isBreak) s.breakMs += delta;
  else s.pausedMs += delta;
  s.pausedAtMs = null;
  s.lastResumedAtMs = nowMs;
  s.lastHeartbeatMs = nowMs;
  s.resumeCount = (Number(s.resumeCount) || 0) + 1;
  s.isBreak = false;
  s.status = 'running';
  return { ok: true, resumed: true, session: JSON.parse(JSON.stringify(s)) };
 }

 function recoverHalfFinishedSession(rawState, opts){
  const o = opts || {};
  const m = ensureAdhdState(rawState);
  const s = m.activeSession;
  if(!s) return { recovered: false, reason: 'NO_ACTIVE_SESSION' };
  const nowMs = Number(o.nowMs) || Date.now();
  if(s.status === 'running'){
   const rawDelta = Math.max(0, nowMs - (s.lastResumedAtMs || s.startedAtMs || nowMs));
   const cappedDelta = Math.min(rawDelta, MAX_SAFE_BACKGROUND_MS);
   s.activeMs += cappedDelta;
   s.pausedAtMs = nowMs;
   s.lastHeartbeatMs = nowMs;
   s.status = 'paused';
   s.recoveredAfterReload = true;
   return {
    recovered: true,
    wasCapped: rawDelta > MAX_SAFE_BACKGROUND_MS,
    session: JSON.parse(JSON.stringify(s))
   };
  }
  s.recoveredAfterReload = true;
  return { recovered: true, wasCapped: false, session: JSON.parse(JSON.stringify(s)) };
 }

 function finishFocusSession(rawState, opts){
  const o = opts || {};
  const m = ensureAdhdState(rawState);
  const s = m.activeSession;
  const targetId = o.sessionId || (s && s.id) || null;

  if(targetId && (m.recordedSessionIds.includes(targetId) || m.sessions.some(x => x && x.id === targetId))){
   m.activeSession = null;
   return { ok: false, duplicate: true, rewardGranted: false, reason: 'ALREADY_RECORDED' };
  }
  if(!s) return { ok: false, reason: 'NO_ACTIVE_SESSION' };

  const nowMs = Number(o.nowMs) || Date.now();
  if(s.status === 'running'){
   s.activeMs += Math.max(0, nowMs - s.lastResumedAtMs);
  }else if(s.status === 'paused' && s.pausedAtMs){
   const delta = Math.max(0, nowMs - s.pausedAtMs);
   if(s.isBreak) s.breakMs += delta;
   else s.pausedMs += delta;
  }

  const completed = o.completed !== false;
  const completionReason = String(o.completionReason || (completed ? 'timer_completed' : 'stopped'));
  const actualActiveMin = o.overrideActiveMin !== undefined
   ? Math.max(1, Number(o.overrideActiveMin))
   : Math.max(1, Math.round(s.activeMs / 60000));
  const pausedMin = Math.round(s.pausedMs / 60000);
  const breakMin = Math.round(s.breakMs / 60000);
  const ratio = (s.estimatedMin && s.estimatedMin > 0) ? Number((actualActiveMin / s.estimatedMin).toFixed(2)) : null;

  const eligibleForCalibration = Boolean(completed && completionReason !== 'stopped' && completionReason !== 'discarded' && actualActiveMin >= 1);
  const rewardEligible = Boolean(completed && !s.rewardGranted);

  const record = {
   id: s.id,
   taskId: s.taskId,
   title: s.title,
   subject: s.subject,
   taskType: s.taskType,
   source: s.source,
   date: s.date,
   estimatedMin: s.estimatedMin,
   actualActiveMin,
   pausedMin,
   breakMin,
   pauseCount: s.pauseCount,
   resumeCount: Number(s.resumeCount || 0),
   interruptionCount: s.interruptionCount,
   startDelayMin: s.startDelayMin,
   estimateToActualRatio: ratio,
   completed,
   completionReason,
   eligibleForCalibration,
   rewardGranted: rewardEligible,
   finishedAt: new Date(nowMs).toISOString()
  };

  m.sessions.push(record);
  m.recordedSessionIds.push(record.id);
  if(m.sessions.length > 500) m.sessions = m.sessions.slice(-500);
  if(m.recordedSessionIds.length > 1000) m.recordedSessionIds = m.recordedSessionIds.slice(-1000);
  m.activeSession = null;

  const container = (rawState && rawState.state && typeof rawState.state === 'object') ? rawState.state : (rawState || {});
  if(!container.play.taskFocusHistory) container.play.taskFocusHistory = {};
  if(!Array.isArray(container.play.taskFocusHistory[record.taskId])) container.play.taskFocusHistory[record.taskId] = [];
  if(!container.play.taskFocusHistory[record.taskId].some(x => x && x.id === record.id)){
   container.play.taskFocusHistory[record.taskId].push({
    id: record.id,
    taskId: record.taskId,
    date: record.date,
    minutes: record.actualActiveMin,
    estimatedMin: record.estimatedMin,
    pausedMin: record.pausedMin,
    breakMin: record.breakMin,
    completed: record.completed,
    eligibleForCalibration: record.eligibleForCalibration,
    recordedAt: record.finishedAt
   });
  }

  return {
   ok: true,
   duplicate: false,
   rewardGranted: rewardEligible,
   record,
   transitionRoutine: getTransitionRoutine(record)
  };
 }

 // 2. Personal Duration Calibration Model
 function getCalibrationModel(rawState, filter){
  const f = filter || {};
  const m = ensureAdhdState(rawState);
  const matching = m.sessions.filter(s => {
   if(!s || !s.estimatedMin || !s.actualActiveMin) return false;
   if(s.completed === false || s.eligibleForCalibration === false) return false;
   if(f.subject && s.subject !== String(f.subject).toLowerCase()) return false;
   if(f.taskType && s.taskType !== String(f.taskType).toLowerCase()) return false;
   if(f.source && s.source !== String(f.source).toLowerCase()) return false;
   return true;
  });

  const sampleCount = matching.length;
  const confident = sampleCount >= MIN_CONFIDENT_SAMPLES;
  if(sampleCount === 0){
   return {
    sampleCount: 0,
    confident: false,
    multiplier: 1.0,
    avgEstimatedMin: null,
    avgActualMin: null,
    uncertaintyNote: 'Henüz kalibrasyon verisi yok (en az 3 tamamlanmış tahminli oturum gerekir).'
   };
  }
  const sumEst = matching.reduce((a, s) => a + s.estimatedMin, 0);
  const sumAct = matching.reduce((a, s) => a + s.actualActiveMin, 0);
  const rawMult = sumEst > 0 ? (sumAct / sumEst) : 1.0;
  const weight = Math.min(1, sampleCount / 5);
  const multiplier = Number((1 + (rawMult - 1) * weight).toFixed(2));
  return {
   sampleCount,
   confident,
   multiplier,
   avgEstimatedMin: Number((sumEst / sampleCount).toFixed(1)),
   avgActualMin: Number((sumAct / sampleCount).toFixed(1)),
   uncertaintyNote: confident
    ? null
    : ('Veri henüz sınırlı (' + sampleCount + '/' + MIN_CONFIDENT_SAMPLES + ' oturum); tahmin katsayısı temkinli uygulanıyor.')
  };
 }

 // 3. Adaptive Daily Capacity
 function computeDailyCapacity(rawState, opts){
  const o = opts || {};
  const tasks = Array.isArray(o.tasks) ? o.tasks : [];
  const pending = tasks.filter(t => t && t.status !== 'done' && t.status !== 'skipped' && !t.done);
  const availableMinutes = clamp(o.availableMinutes !== undefined ? o.availableMinutes : 180, 15, 960);
  const energy = o.energy || 'medium';
  const energyFactor = energy === 'low' ? 0.6 : (energy === 'high' ? 1.1 : 1.0);
  const bufferPerTaskMin = clamp(o.bufferPerTaskMin !== undefined ? o.bufferPerTaskMin : 7, 0, 30);

  const cal = getCalibrationModel(rawState);
  const effectiveAvailableMin = Math.round(availableMinutes * energyFactor);
  let plannedTaskMin = 0;
  let calibratedTaskMin = 0;
  for(const t of pending){
   const base = Number(t.durationMin || t.dur || 25);
   plannedTaskMin += base;
   calibratedTaskMin += Math.round(base * cal.multiplier);
  }
  const bufferTotalMin = pending.length * bufferPerTaskMin;
  const totalNeededMin = calibratedTaskMin + bufferTotalMin;
  const overplanned = totalNeededMin > effectiveAvailableMin;
  const overloadMinutes = Math.max(0, totalNeededMin - effectiveAvailableMin);

  let acc = 0;
  let recommendedCount = 0;
  for(const t of pending){
   const cost = Math.round(Number(t.durationMin || t.dur || 25) * cal.multiplier) + bufferPerTaskMin;
   if(acc + cost <= effectiveAvailableMin){
    acc += cost;
    recommendedCount++;
   }else break;
  }

  return {
   availableMinutes,
   effectiveAvailableMin,
   energy,
   calibrationMultiplier: cal.multiplier,
   calibrationConfident: cal.confident,
   uncertaintyNote: cal.uncertaintyNote,
   pendingCount: pending.length,
   plannedTaskMin,
   calibratedTaskMin,
   bufferTotalMin,
   totalNeededMin,
   overplanned,
   overloadMinutes,
   recommendedCount,
   requiresUserApprovalToReschedule: true
  };
 }

 // 4. Visual Timeline
 function computeVisualTimeline(rawState, opts){
  const o = opts || {};
  const nowMin = o.nowMin !== undefined ? Number(o.nowMin) : (new Date().getHours() * 60 + new Date().getMinutes());
  const sleepMin = o.sleepMin !== undefined ? Number(o.sleepMin) : (23 * 60);
  const remainingAvailableMin = Math.max(0, sleepMin - nowMin);
  const tasks = Array.isArray(o.tasks) ? o.tasks : [];
  const pending = tasks.filter(t => t && t.status !== 'done' && t.status !== 'skipped' && !t.done);
  const done = tasks.filter(t => t && (t.status === 'done' || t.done));

  const currentTask = pending[0] || null;
  const nextActivity = pending[1] || null;
  const cal = getCalibrationModel(rawState);
  const remainingTaskMin = currentTask ? Math.round(Number(currentTask.durationMin || currentTask.dur || 25) * cal.multiplier) : 0;
  const plannedMin = tasks.reduce((a, t) => a + Number(t.durationMin || t.dur || 25), 0);
  const remainingAllMin = pending.reduce((a, t) => a + Math.round(Number(t.durationMin || t.dur || 25) * cal.multiplier) + 5, 0);
  const estimatedFinishMin = nowMin + remainingAllMin;

  const m = ensureAdhdState(rawState);
  const todayIso = o.date || new Date().toISOString().slice(0, 10);
  const actualMinToday = m.sessions.filter(s => s.date === todayIso).reduce((a, s) => a + Number(s.actualActiveMin || 0), 0);

  return {
   currentTask: currentTask ? { id: currentTask.id, title: currentTask.title || currentTask.t || '' } : null,
   remainingTaskMin,
   nextActivity: nextActivity ? { id: nextActivity.id, title: nextActivity.title || nextActivity.t || '' } : null,
   remainingAvailableMin,
   estimatedFinishTime: formatClockHHMM(estimatedFinishMin),
   plannedMin,
   actualMinToday,
   doneCount: done.length,
   pendingCount: pending.length,
   fitsBeforeSleep: remainingAllMin <= remainingAvailableMin
  };
 }

 // 5. Transition Routine, Hyperfocus Alerts, Tiny Start & Low-Energy Plan
 function getTransitionRoutine(finishedRecord){
  return {
   title: 'Nazik Geçiş Rutini',
   steps: [
    'Derin bir nefes al ve omuzlarını bırak (15 sn).',
    'Bir yudum su iç veya kısa esneme yap.',
    finishedRecord && finishedRecord.title
     ? ('"' + finishedRecord.title + '" bitti — sıradaki adıma hazır olduğunda geç.')
     : 'Hazır olduğunda sıradaki göreve geç.'
   ]
  };
 }

 function checkHyperfocusAlert(rawState, elapsedActiveMin){
  const m = ensureAdhdState(rawState);
  const prefs = m.notificationPrefs;
  if(prefs.quietMode || prefs.alertFrequency === 'off') return { shouldAlert: false, reason: 'QUIET_OR_OFF' };
  const threshold = Number(prefs.hyperfocusAlertMin) || 45;
  if(Number(elapsedActiveMin) >= threshold){
   return {
    shouldAlert: true,
    thresholdMin: threshold,
    message: elapsedActiveMin + ' dakikadır kesintisiz odaktasın. Kısa bir su/göz molası vermek ister misin?'
   };
  }
  return { shouldAlert: false, reason: 'BELOW_THRESHOLD' };
 }

 function getAlternativeTinyStart(task){
  const title = (task && (task.title || task.t)) || 'Bu görev';
  return {
   durationMin: 2,
   prompt: '"' + title + '" için sadece başlığı/sayfayı aç ve 2 dakikalık sayacı başlat. Devam etmek zorunda değilsin.'
  };
 }

 function buildLowEnergyPlan(tasks, opts){
  const o = opts || {};
  const list = Array.isArray(tasks) ? tasks : [];
  const pending = list.filter(t => t && t.status !== 'done' && t.status !== 'skipped' && !t.done);
  const maxVisible = clamp(o.maxVisible !== undefined ? o.maxVisible : 2, 1, 3);
  const sorted = pending.slice().sort((a, b) => Number(a.durationMin || a.dur || 25) - Number(b.durationMin || b.dur || 25));
  const suggested = sorted.slice(0, maxVisible);
  const hiddenTemporarily = sorted.slice(maxVisible);
  return {
   suggested,
   hiddenTemporarily,
   planMutated: false,
   heartPenalty: 0,
   xpPenalty: 0,
   guiltFreeNote: 'Dinlendiğin veya düşük enerjili günlerde kalp ve XP kaybı olmaz; diğer görevler yalnızca geçici olarak gizlenir.'
  };
 }

 // 6. Personal Study Analytics
 function computePersonalAnalytics(rawState){
  const m = ensureAdhdState(rawState);
  const completedSessions = m.sessions.filter(s => s && s.completed !== false && s.eligibleForCalibration !== false);
  const incompleteSessions = m.sessions.length - completedSessions.length;
  const totalSessions = completedSessions.length;
  const sufficientData = totalSessions >= MIN_CONFIDENT_SAMPLES;
  const cal = getCalibrationModel(rawState);

  const bySubject = {};
  const byTaskType = {};
  let totalStartDelay = 0;
  let totalPausedMin = 0;
  let totalBreakMin = 0;
  let hyperfocusCount = 0;

  for(const s of completedSessions){
   const subj = s.subject || 'genel';
   if(!bySubject[subj]) bySubject[subj] = { count: 0, totalActiveMin: 0 };
   bySubject[subj].count++;
   bySubject[subj].totalActiveMin += Number(s.actualActiveMin || 0);

   const tt = s.taskType || 'study';
   if(!byTaskType[tt]) byTaskType[tt] = { count: 0, estSum: 0, actSum: 0 };
   byTaskType[tt].count++;
   if(s.estimatedMin){
    byTaskType[tt].estSum += Number(s.estimatedMin);
    byTaskType[tt].actSum += Number(s.actualActiveMin || 0);
   }
   totalStartDelay += Number(s.startDelayMin || 0);
   totalPausedMin += Number(s.pausedMin || 0);
   totalBreakMin += Number(s.breakMin || 0);
   if(Number(s.actualActiveMin || 0) >= (Number(m.notificationPrefs.hyperfocusAlertMin) || 45)) hyperfocusCount++;
  }

  const subjectAverages = {};
  for(const [k, v] of Object.entries(bySubject)){
   subjectAverages[k] = { sessions: v.count, avgActiveMin: Number((v.totalActiveMin / v.count).toFixed(1)), confident: v.count >= MIN_CONFIDENT_SAMPLES };
  }
  const taskTypeAccuracy = {};
  for(const [k, v] of Object.entries(byTaskType)){
   taskTypeAccuracy[k] = {
    sessions: v.count,
    ratio: v.estSum > 0 ? Number((v.actSum / v.estSum).toFixed(2)) : null,
    confident: v.count >= MIN_CONFIDENT_SAMPLES
   };
  }

  return {
   totalSessions,
   incompleteSessionsExcluded: incompleteSessions,
   sufficientData,
   calibrationMultiplier: cal.multiplier,
   hyperfocusSessions: hyperfocusCount,
   uncertaintyNote: sufficientData ? null : ('Kesin kişisel çıkarımlar için en az ' + MIN_CONFIDENT_SAMPLES + ' tamamlanmış çalışma oturumu gerekir (şu an: ' + totalSessions + ').'),
   subjectAverages,
   taskTypeAccuracy,
   avgStartDelayMin: totalSessions ? Number((totalStartDelay / totalSessions).toFixed(1)) : null,
   avgPausedMin: totalSessions ? Number((totalPausedMin / totalSessions).toFixed(1)) : null,
   avgBreakMin: totalSessions ? Number((totalBreakMin / totalSessions).toFixed(1)) : null,
   weeklyExercises: [
    { id: 'ex-5min-sense', title: '5 Dakika İç Saat Egzersizi', desc: 'Saate bakmadan 5 dakika geçtiğini hissettiğinde durdur ve farkı gör.' },
    { id: 'ex-est-reflect', title: 'Tahmin vs Gerçek Kıyaslama', desc: 'Bu hafta en çok sapan 1 görev türünü seçip tampon süresini güncelle.' }
   ]
  };
 }

 function setNotificationPrefs(rawState, patch){
  const m = ensureAdhdState(rawState);
  Object.assign(m.notificationPrefs, patch || {});
  return Object.assign({}, m.notificationPrefs);
 }

 global.GardenAdaptiveADHD = Object.freeze({
  ENGINE_VERSION,
  MIN_CONFIDENT_SAMPLES,
  ensureAdhdState,
  getSessionState,
  startFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  recoverHalfFinishedSession,
  finishFocusSession,
  getCalibrationModel,
  computeDailyCapacity,
  computeVisualTimeline,
  getTransitionRoutine,
  checkHyperfocusAlert,
  getAlternativeTinyStart,
  buildLowEnergyPlan,
  computePersonalAnalytics,
  setNotificationPrefs
 });
})(typeof window !== 'undefined' ? window : globalThis);
