// ============================================================
// FINAL RC (v2.0.0)
// GardenDiagnostics + GardenAppDataBridge + GardenUXController
//
// - Visible developer diagnostics ring buffer (no silently swallowed integration errors)
// - Operation-based, STRICT expectedRevision-guarded Undo across planner.tasks & play.dailyTasks
// - Minute-capacity redistribution via GardenYKSEngine (aborts cleanly if no capacity found)
// - Single unified task service feeding Today & Plan screens
// - Compact collapsible Personal Study Analytics renderer for Bahçem
// ============================================================
(function(global){
 'use strict';

 const BRIDGE_VERSION = '2.0.0';
 const MAX_UNDO_STACK = 25;
 const MAX_DIAG_ENTRIES = 60;
 const FROZEN_FEATURE_IDS = Object.freeze([
  'dopamineOpen',
  'careDopamine',
  'soundscapeCard',
  'songOpen',
  'capsuleSection',
  'letterOpen',
  'greenhouseSection'
 ]);

 // Developer Diagnostics Ring Buffer (never swallows integration errors silently!)
 const GardenDiagnostics = (function(){
  const entries = [];
  function recordError(scope, err, context){
   const item = {
    id: 'diag-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2, 6),
    scope: String(scope || 'unknown'),
    message: err && err.message ? String(err.message) : String(err || 'Unknown error'),
    context: context ? String(context) : null,
    at: new Date().toISOString()
   };
   entries.push(item);
   while(entries.length > MAX_DIAG_ENTRIES) entries.shift();
   try{
    if(typeof console !== 'undefined' && typeof console.warn === 'function'){
     console.warn('[GardenDiagnostics:' + item.scope + ']', item.message);
    }
   }catch(_){}
   return item;
  }
  function getErrors(){ return entries.slice(); }
  function getCount(){ return entries.length; }
  function clear(){ entries.length = 0; }
  return Object.freeze({ recordError, getErrors, getCount, clear });
 })();

 function addDaysIso(isoDate, deltaDays){
  const parts = String(isoDate || '').split('-').map(Number);
  if(parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + Number(deltaDays || 0)));
  return dt.toISOString().slice(0, 10);
 }

 function safeClone(v){
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
 }

 function getTaskListRef(rawState){
  const container = (rawState && rawState.state && typeof rawState.state === 'object') ? rawState.state : rawState;
  if(!container || !container.planner) return { container, list: null, listKey: null };
  if(Array.isArray(container.planner.tasks)) return { container, list: container.planner.tasks, listKey: 'tasks' };
  if(Array.isArray(container.planner.items)) return { container, list: container.planner.items, listKey: 'items' };
  return { container, list: null, listKey: null };
 }

 const GardenAppDataBridge = (function(){
  let initialized = false;
  let globalRevision = 1;
  let hooks = {
   getRawState: null,
   onApplyState: null,
   onSave: null,
   onRender: null,
   getCurrentDate: null,
   isLowEnergy: null,
   toggleLowEnergy: null
  };
  const undoStack = [];
  const extensions = new Map();

  function getRT(){
   return global.GardenTaskStoreRuntime || global.GardenTaskStore || null;
  }

  function init(config){
   if(config && typeof config === 'object'){
    for(const k of Object.keys(hooks)){
     if(typeof config[k] === 'function') hooks[k] = config[k];
    }
   }
   initialized = true;
   return {
    initialized,
    wired: Boolean(hooks.getRawState && hooks.onSave && hooks.onRender),
    version: BRIDGE_VERSION,
    authoritativeSource: 'legacy'
   };
  }

  function isWired(){
   return Boolean(initialized && hooks.getRawState && hooks.onSave && hooks.onRender);
  }

  function onLegacySaved(rawState, mutationHint){
   try{
    const meta = global.FIYONK_BUILD_META;
    const isPreview = Boolean(meta && (meta.channel === 'rc-preview' || meta.channel === 'alpha-preview') && meta.productionDeployAllowed === false);
    if(isPreview && global.GardenTaskShadowRunner && global.GardenTaskShadowRunner.isEnabled()){
     global.GardenTaskShadowRunner.notifyLegacySaved({
      mutationHint: mutationHint || null,
      stateProvider: function(){ return rawState; }
     });
    }
    for(const ext of extensions.values()){
     if(ext && typeof ext.onStateSaved === 'function'){
      try{ ext.onStateSaved(rawState, mutationHint); }catch(extErr){ GardenDiagnostics.recordError('bridge.extension', extErr); }
     }
    }
   }catch(err){
    GardenDiagnostics.recordError('bridge.onLegacySaved', err);
   }
   return { notified: true, authoritativeSource: 'legacy' };
  }

  function getUnifiedDaySummary(isoDate, rawState, opts){
   const state = rawState || (typeof hooks.getRawState === 'function' ? hooks.getRawState() : null);
   const o = opts || {};
   const RT = getRT();
   let items = Array.isArray(o.tasks) ? o.tasks.slice() : [];
   if(items.length === 0 && RT && state){
    try{
     const uw = RT.unwrapRawState ? RT.unwrapRawState(state) : { state: state };
     const store = RT.normalizeReadOnly(uw.state || state);
     const sel = RT.createSelectors(store);
     items = sel.getDayRowsParity(isoDate) || [];
    }catch(err){
     GardenDiagnostics.recordError('bridge.getUnifiedDaySummary.parity', err);
     items = [];
    }
   }
   if(items.length === 0 && state){
    const ref = getTaskListRef(state);
    if(ref.list){
     items = ref.list.filter(t => t && t.date === isoDate).map(t => ({
      id: t.id,
      title: t.title || t.t || '',
      date: t.date,
      status: t.status || (t.done ? 'done' : 'todo'),
      durationMin: t.durationMin || t.dur || 25,
      anchor: Boolean(t.anchor || t.isAnchor || t.prio)
     }));
    }
   }

   const active = items.filter(it => it && it.status !== 'skipped' && it.status !== 'cancelled');
   const done = active.filter(it => it.status === 'done');
   const pending = active.filter(it => it.status !== 'done');
   const lowEnergy = o.lowEnergy !== undefined ? Boolean(o.lowEnergy) : Boolean(typeof hooks.isLowEnergy === 'function' && hooks.isLowEnergy());
   const playRef = (state && state.state && state.state.play) ? state.state.play : (state && state.play ? state.play : null);
   const effectiveEnergy = lowEnergy ? 'low' : (o.energy || (playRef && playRef.energy) || 'medium');

   const smartPlan = (global.GardenYKSEngine && state)
    ? global.GardenYKSEngine.buildSmartDailyPlan(state, {
       dateIso: isoDate,
       tasks: active,
       energy: effectiveEnergy,
       availableMinutes: o.availableMinutes
      })
    : null;

   const capacity = global.GardenAdaptiveADHD
    ? global.GardenAdaptiveADHD.computeDailyCapacity(state, {
       tasks: active,
       energy: effectiveEnergy,
       availableMinutes: o.availableMinutes
      })
    : null;

   let dayState = 'normal';
   if(active.length === 0) dayState = 'empty';
   else if(pending.length === 0) dayState = 'completed';
   else if(lowEnergy) dayState = 'low-energy';
   else if((smartPlan && smartPlan.overloaded) || (capacity && capacity.overplanned)) dayState = 'busy';

   let nextMeaningfulTask = null;
   if(pending.length > 0){
    const anchors = pending.filter(it => it.anchor || it.isAnchor || it.prio);
    if(anchors.length > 0){
     nextMeaningfulTask = anchors[0];
    }else if(lowEnergy){
     nextMeaningfulTask = pending.slice().sort((a, b) => Number(a.durationMin || a.dur || 25) - Number(b.durationMin || b.dur || 25))[0];
    }else{
     nextMeaningfulTask = pending[0];
    }
   }

   const container = (state && state.state && typeof state.state === 'object') ? state.state : (state || {});
   const hist = (container.play && container.play.taskFocusHistory && typeof container.play.taskFocusHistory === 'object')
    ? container.play.taskFocusHistory : {};
   let focusMinutesToday = 0;
   for(const it of active){
    const arr = Array.isArray(hist[it.id]) ? hist[it.id] : [];
    for(const s of arr){
     if(s && s.date === isoDate) focusMinutesToday += Number(s.minutes || 0);
    }
   }

   return {
    date: isoDate,
    authoritativeSource: 'legacy',
    dayState,
    totalCount: active.length,
    doneCount: done.length,
    pendingCount: pending.length,
    progressPct: active.length > 0 ? Math.round((done.length / active.length) * 100) : 0,
    focusMinutesToday,
    nextMeaningfulTask,
    capacity,
    smartPlan,
    items: active
   };
  }

  function recordUndoableAction(label, opSpec){
   globalRevision += 1;
   const entry = {
    id: 'op-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2, 6),
    revision: globalRevision,
    label: String(label || 'İşlem'),
    op: safeClone(opSpec),
    createdAt: new Date().toISOString()
   };
   undoStack.push(entry);
   while(undoStack.length > MAX_UNDO_STACK) undoStack.shift();
   return entry;
  }

  function peekUndo(){
   return undoStack.length ? undoStack[undoStack.length - 1] : null;
  }

  function undoLastAction(targetState){
   if(!undoStack.length) return { ok: false, reason: 'EMPTY_UNDO_STACK' };
   const entry = undoStack.pop();
   const liveState = targetState || (typeof hooks.getRawState === 'function' ? hooks.getRawState() : null);
   const op = entry.op || {};
   const affectedIds = [];
   const skippedConflictIds = [];

   if(liveState && op.kind === 'date_moves' && Array.isArray(op.moves)){
    const ref = getTaskListRef(liveState);
    const c = ref.container;
    for(const mv of op.moves){
     // 1. Check canonical planner.tasks / items
     let t = ref.list ? ref.list.find(x => x && x.id === mv.taskId) : null;
     if(t){
      const curRev = Number(t.revision || 0);
      if(mv.expectedRevision !== undefined && curRev !== Number(mv.expectedRevision)){
       skippedConflictIds.push(mv.taskId);
       continue;
      }
      t.date = mv.fromDate;
      t.revision = curRev + 1;
      affectedIds.push(mv.taskId);
      continue;
     }
     // 2. Check play.dailyTasks[toDate]
     if(c && c.play && c.play.dailyTasks && Array.isArray(c.play.dailyTasks[mv.toDate])){
      const idx = c.play.dailyTasks[mv.toDate].findIndex(x => x && x.id === mv.taskId);
      if(idx >= 0){
       const dtObj = c.play.dailyTasks[mv.toDate][idx];
       const curRev = Number(dtObj.revision || 0);
       if(mv.expectedRevision !== undefined && curRev !== Number(mv.expectedRevision)){
        skippedConflictIds.push(mv.taskId);
        continue;
       }
       c.play.dailyTasks[mv.toDate].splice(idx, 1);
       if(!Array.isArray(c.play.dailyTasks[mv.fromDate])) c.play.dailyTasks[mv.fromDate] = [];
       dtObj.revision = curRev + 1;
       c.play.dailyTasks[mv.fromDate].push(dtObj);
       affectedIds.push(mv.taskId);
      }
     }
    }
   }else if(liveState && op.kind === 'field_edit' && op.taskId){
    const ref = getTaskListRef(liveState);
    if(ref.list){
     const t = ref.list.find(x => x && x.id === op.taskId);
     if(t){
      const curRev = Number(t.revision || 0);
      if(op.expectedRevision !== undefined && curRev !== Number(op.expectedRevision)){
       skippedConflictIds.push(op.taskId);
      }else{
       t[op.field] = op.prevValue;
       t.revision = curRev + 1;
       affectedIds.push(op.taskId);
      }
     }
    }
   }else if(liveState && op.kind === 'delete_task' && op.deletedTask){
    const ref = getTaskListRef(liveState);
    if(ref.list && !ref.list.some(x => x && x.id === op.deletedTask.id)){
     ref.list.push(safeClone(op.deletedTask));
     affectedIds.push(op.deletedTask.id);
    }
   }else if(liveState && op.kind === 'create_task' && op.taskId){
    const ref = getTaskListRef(liveState);
    if(ref.list){
     const idx = ref.list.findIndex(x => x && x.id === op.taskId);
     if(idx >= 0){
      const curRev = Number(ref.list[idx].revision || 0);
      if(op.expectedRevision !== undefined && curRev !== Number(op.expectedRevision)){
       skippedConflictIds.push(op.taskId);
      }else{
       ref.list.splice(idx, 1);
       affectedIds.push(op.taskId);
      }
     }
    }
   }else if(typeof op.inverseFn === 'function'){
    op.inverseFn(liveState);
   }

   if(!targetState){
    if(typeof hooks.onSave === 'function') hooks.onSave();
    if(typeof hooks.onRender === 'function') hooks.onRender();
   }
   return {
    ok: true,
    undoneLabel: entry.label,
    revision: entry.revision,
    affectedIds,
    skippedConflictIds,
    state: liveState
   };
  }

  function redistributeExcessTasks(rawState, fromDateIso, maxPerDayOrOpts){
   if(maxPerDayOrOpts && typeof maxPerDayOrOpts === 'object' && global.GardenYKSEngine){
    const res = global.GardenYKSEngine.applyMinuteCapacityRedistribution(rawState, fromDateIso, maxPerDayOrOpts);
    return Object.assign({}, res, { state: rawState });
   }
   if(maxPerDayOrOpts === undefined && global.GardenYKSEngine){
    const res = global.GardenYKSEngine.applyMinuteCapacityRedistribution(rawState, fromDateIso, {});
    return Object.assign({}, res, { state: rawState });
   }

   const cap = Math.max(1, Number(maxPerDayOrOpts) || 4);
   const ref = getTaskListRef(rawState);
   if(!ref.list) return { ok: false, movedCount: 0, movedIds: [], state: rawState };

   const dayPending = ref.list.filter(t => t && t.date === fromDateIso && !t.done && t.status !== 'done' && t.status !== 'skipped');
   if(dayPending.length <= cap){
    return { ok: true, movedCount: 0, movedIds: [], state: rawState };
   }

   const excess = dayPending.slice(cap);
   const movedIds = [];
   const moves = [];
   const dateCounts = {};
   for(const t of ref.list){
    if(t && t.date && !t.done && t.status !== 'done') dateCounts[t.date] = (dateCounts[t.date] || 0) + 1;
   }

   let dayOffset = 1;
   for(const t of excess){
    let targetDate = addDaysIso(fromDateIso, dayOffset);
    while((dateCounts[targetDate] || 0) >= cap && dayOffset < 30){
     dayOffset++;
     targetDate = addDaysIso(fromDateIso, dayOffset);
    }
    const prevRev = Number(t.revision || 0);
    const nextRev = prevRev + 1;
    moves.push({
     taskId: t.id,
     fromDate: t.date,
     toDate: targetDate,
     prevRevision: prevRev,
     expectedRevision: nextRev
    });
    t.date = targetDate;
    t.revision = nextRev;
    dateCounts[targetDate] = (dateCounts[targetDate] || 0) + 1;
    movedIds.push(t.id);
   }

   const undoEntry = recordUndoableAction(movedIds.length + ' görev sonraki günlere dağıtıldı', { kind: 'date_moves', moves });
   return { ok: true, movedCount: movedIds.length, movedIds, undoEntry, state: rawState };
  }

  function recordTaskFocusSession(rawState, session){
   const s = session || {};
   if(!s.taskId) return { ok: false, reason: 'MISSING_TASK_ID' };
   const container = (rawState && rawState.state && typeof rawState.state === 'object') ? rawState.state : (rawState || {});
   if(!container.play || typeof container.play !== 'object') container.play = {};
   if(!container.play.taskFocusHistory || typeof container.play.taskFocusHistory !== 'object') container.play.taskFocusHistory = {};
   if(!Array.isArray(container.play.taskFocusHistory[s.taskId])) container.play.taskFocusHistory[s.taskId] = [];
   const sid = s.id || ('fses-' + Date.now().toString(36) + '-' + Math.random().toString(16).slice(2, 6));
   if(container.play.taskFocusHistory[s.taskId].some(x => x && x.id === sid)){
    return { ok: false, duplicate: true, reason: 'ALREADY_RECORDED', state: rawState };
   }
   const entry = {
    id: sid,
    taskId: String(s.taskId),
    date: s.date || new Date().toISOString().slice(0, 10),
    minutes: Math.max(1, Math.round(Number(s.minutes) || 2)),
    estimatedMin: s.estimatedMin ? Number(s.estimatedMin) : null,
    pausedMin: Number(s.pausedMin || 0),
    completed: Boolean(s.completed),
    recordedAt: new Date().toISOString()
   };
   container.play.taskFocusHistory[s.taskId].push(entry);
   return { ok: true, entry, state: rawState };
  }

  function splitTaskIntoMicroSteps(taskTitle){
   const clean = String(taskTitle || 'Bu görev').trim();
   return [
    { step: 1, minutes: 2, text: 'Sadece malzemeyi / sayfayı aç: ' + clean },
    { step: 2, minutes: 5, text: 'İlk küçük parçayı (ör. ilk 3 soru veya 1 paragraf) bitir' },
    { step: 3, minutes: 5, text: 'Kısa kontrol yap ve ilerlemeni işaretle' }
   ];
  }

  function registerExtension(name, plugin){
   if(!name || typeof name !== 'string' || !plugin || typeof plugin !== 'object') throw new Error('Invalid extension');
   extensions.set(name, plugin);
   return { registered: true, name, count: extensions.size };
  }

  function getCognitiveContext(rawState, isoDate, opts){
   const summary = getUnifiedDaySummary(isoDate, rawState, opts);
   return Object.freeze({
    bridgeVersion: BRIDGE_VERSION,
    wired: isWired(),
    date: isoDate,
    dayState: summary.dayState,
    pendingCount: summary.pendingCount,
    doneCount: summary.doneCount,
    focusMinutesToday: summary.focusMinutesToday,
    activeExtensions: Array.from(extensions.keys()),
    frozenFeatureCount: FROZEN_FEATURE_IDS.length,
    diagnosticErrorCount: GardenDiagnostics.getCount()
   });
  }

  return Object.freeze({
   BRIDGE_VERSION,
   FROZEN_FEATURE_IDS,
   init,
   isWired,
   onLegacySaved,
   getUnifiedDaySummary,
   recordUndoableAction,
   peekUndo,
   undoLastAction,
   redistributeExcessTasks,
   recordTaskFocusSession,
   splitTaskIntoMicroSteps,
   registerExtension,
   getCognitiveContext
  });
 })();

 // ============================================================
 // GardenUXController — Real DOM Renderer for Day States, Undo, Timeline & Analytics
 // ============================================================
 const GardenUXController = (function(){
  function markFrozenFeatures(){
   if(typeof document === 'undefined') return 0;
   let marked = 0;
   for(const id of FROZEN_FEATURE_IDS){
    const el = document.getElementById(id);
    if(el){
     el.setAttribute('data-frozen-feature', 'true');
     marked++;
    }
   }
   return marked;
  }

  function renderDayStateBanner(summary, callbacks){
   if(typeof document === 'undefined') return null;
   const el = document.getElementById('fbDayStateBanner');
   if(!el || !summary) return null;
   const cb = callbacks || {};
   el.setAttribute('data-day-state', summary.dayState);

   if(summary.dayState === 'normal' || summary.dayState === 'empty'){
    el.hidden = true;
    el.innerHTML = '';
    return summary.dayState;
   }

   el.hidden = false;
   if(summary.dayState === 'busy'){
    const overloadMin = (summary.smartPlan && summary.smartPlan.overloaded)
     ? summary.smartPlan.overloadMinutes
     : ((summary.capacity && summary.capacity.overplanned) ? summary.capacity.overloadMinutes : 0);
    const capNote = overloadMin > 0 ? (' · Tahmini +' + overloadMin + ' dk kapasite aşımı') : '';
    el.innerHTML =
     '<div class="fbStateRow"><span class="fbStateIcon">🧺</span>' +
     '<div class="fbStateCopy"><strong>Yoğun gün (' + summary.pendingCount + ' bekleyen' + capNote + ')</strong><span>Onaylarsan dakika kapasiteni aşan görevleri uygun sonraki günlere dağıtabiliriz.</span></div>' +
     '<button type="button" class="fbStateBtn" id="fbStateRedistBtn">⚖️ Fazlasını dağıt</button></div>';
    const b = document.getElementById('fbStateRedistBtn');
    if(b && typeof cb.onRedistribute === 'function') b.onclick = cb.onRedistribute;
   }else if(summary.dayState === 'completed'){
    el.innerHTML =
     '<div class="fbStateRow"><span class="fbStateIcon">🎀</span>' +
     '<div class="fbStateCopy"><strong>Bugünkü tüm görevler tamamlandı!</strong><span>' + summary.doneCount + ' görev bitti · Kalplerin ve fiyonk ilerlemen güvende.</span></div>' +
     '<button type="button" class="fbStateBtn" id="fbStateBonusBtn">＋ Bonus ekle</button></div>';
    const b = document.getElementById('fbStateBonusBtn');
    if(b && typeof cb.onFocusQuickAdd === 'function') b.onclick = cb.onFocusQuickAdd;
   }else if(summary.dayState === 'low-energy'){
    el.innerHTML =
     '<div class="fbStateRow"><span class="fbStateIcon">🫧</span>' +
     '<div class="fbStateCopy"><strong>Düşük enerji modu aktif</strong><span>Sadece en kısa görevler öne çıkarıldı; planın bozulmaz, kalp/XP kaybı olmaz.</span></div>' +
     '<button type="button" class="fbStateBtn" id="fbStateExitLowBtn">Normal görünüme dön</button></div>';
    const b = document.getElementById('fbStateExitLowBtn');
    if(b && typeof cb.onToggleLowEnergy === 'function') b.onclick = cb.onToggleLowEnergy;
   }
   return summary.dayState;
  }

  function renderTimelineSummaryIntoCompass(timeline){
   if(typeof document === 'undefined' || !timeline) return false;
   const bar = document.getElementById('timeBlindBar');
   if(!bar) return false;
   let strip = document.getElementById('fbTimelineStrip');
   if(!strip){
    strip = document.createElement('div');
    strip.id = 'fbTimelineStrip';
    strip.className = 'fbTimelineStrip';
    bar.appendChild(strip);
   }
   const cur = timeline.currentTask ? timeline.currentTask.title : 'Bekleyen görev yok';
   const nxt = timeline.nextActivity ? (' → Sonraki: ' + timeline.nextActivity.title) : '';
   strip.innerHTML =
    '<div class="fbTlRow"><span><b>Şimdi:</b> ' + cur + (timeline.remainingTaskMin ? ' (~' + timeline.remainingTaskMin + ' dk)' : '') + nxt + '</span>' +
    '<span><b>Tahmini bitiş:</b> ' + timeline.estimatedFinishTime + ' · <b>Plan/Gerçek:</b> ' + timeline.plannedMin + '/' + timeline.actualMinToday + ' dk</span></div>';
   return true;
  }

  function renderPersonalAnalyticsCard(rawState){
   if(typeof document === 'undefined' || !global.GardenAdaptiveADHD) return false;
   const box = document.getElementById('personalAnalyticsBox');
   if(!box) return false;
   const a = global.GardenAdaptiveADHD.computePersonalAnalytics(rawState);
   const subjRows = Object.entries(a.subjectAverages || {}).slice(0, 5).map(([subj, info]) =>
    '<div class="paRow"><span>' + subj + '</span><b>' + info.avgActiveMin + ' dk (' + info.sessions + ' oturum)</b></div>'
   ).join('');
   box.innerHTML =
    '<div class="paGrid">' +
     '<div class="paStat"><small>Tamamlanan oturum</small><strong>' + a.totalSessions + '</strong></div>' +
     '<div class="paStat"><small>Süre kalibrasyonu</small><strong>' + a.calibrationMultiplier + 'x</strong></div>' +
     '<div class="paStat"><small>Ort. başlama gecikmesi</small><strong>' + (a.avgStartDelayMin !== null ? (a.avgStartDelayMin + ' dk') : '—') + '</strong></div>' +
     '<div class="paStat"><small>Ort. mola / duraklama</small><strong>' + (a.avgPausedMin !== null ? (a.avgPausedMin + ' dk') : '—') + '</strong></div>' +
    '</div>' +
    (a.uncertaintyNote ? ('<p class="small paNote">🌷 ' + a.uncertaintyNote + '</p>') : '') +
    (subjRows ? ('<div class="paSubjList">' + subjRows + '</div>') : '') +
    '<div class="paExList">' +
     (a.weeklyExercises || []).map(ex => '<div class="paExItem"><strong>' + ex.title + '</strong><span>' + ex.desc + '</span></div>').join('') +
    '</div>';
   return true;
  }

  function showUndoBar(label, onUndo){
   if(typeof document === 'undefined') return false;
   const bar = document.getElementById('fbUndoBar');
   if(!bar) return false;
   bar.hidden = false;
   bar.innerHTML =
    '<span class="fbUndoText">' + String(label || 'Değişiklik uygulandı') + '</span>' +
    '<button type="button" id="fbUndoActionBtn" class="fbUndoBtn">↩ Geri al</button>';
   const btn = document.getElementById('fbUndoActionBtn');
   if(btn){
    btn.onclick = function(){
     bar.hidden = true;
     if(typeof onUndo === 'function') onUndo();
    };
   }
   return true;
  }

  function wireIntegratedStuckOptions(){
   if(typeof document === 'undefined') return false;
   const twoMinBtn = document.getElementById('stuckTwoMinBtn');
   const splitBtn = document.getElementById('stuckSplitBtn');
   const bdBtn = document.getElementById('stuckBodyDoubleBtn');
   if(twoMinBtn && !twoMinBtn.__fbWired){
    twoMinBtn.__fbWired = true;
    twoMinBtn.addEventListener('click', function(){
     const tiny = document.getElementById('tiny');
     const drawer = document.getElementById('stuckDrawer');
     if(drawer) drawer.open = false;
     if(tiny) tiny.click();
    });
   }
   if(splitBtn && !splitBtn.__fbWired){
    splitBtn.__fbWired = true;
    splitBtn.addEventListener('click', function(){
     const nativeSplit = document.getElementById('splitBtn');
     const drawer = document.getElementById('stuckDrawer');
     if(drawer) drawer.open = false;
     if(nativeSplit && !nativeSplit.hidden){
      nativeSplit.click();
     }else{
      const microBox = document.getElementById('microBox');
      const titleEl = document.getElementById('name');
      if(microBox){
       const steps = GardenAppDataBridge.splitTaskIntoMicroSteps(titleEl ? titleEl.textContent : '');
       microBox.hidden = false;
       microBox.innerHTML = '<div class="fbMicroList">' + steps.map(s =>
        '<label class="fbMicroItem"><input type="checkbox"> <span><b>' + s.minutes + ' dk</b> · ' + s.text + '</span></label>'
       ).join('') + '</div>';
      }
     }
    });
   }
   return Boolean(twoMinBtn && splitBtn && bdBtn);
  }

  return Object.freeze({
   markFrozenFeatures,
   renderDayStateBanner,
   renderTimelineSummaryIntoCompass,
   renderPersonalAnalyticsCard,
   showUndoBar,
   wireIntegratedStuckOptions
  });
 })();

 global.GardenDiagnostics = GardenDiagnostics;
 global.GardenAppDataBridge = GardenAppDataBridge;
 global.GardenUXController = GardenUXController;
})(typeof window !== 'undefined' ? window : globalThis);
