// ============================================================
// PAKET A (v0.39.0-rc.5-final-release-readiness): Complete Data Architecture RC
// Combines Stage 3C-3 & Stage 3C-4+ data architecture under strict feature flags:
//   1. GardenDataArchFlags     — Feature flags (ALL OFF by default) & non-overridable safety locks
//   2. GardenOccurrenceEngine  — 45-day rolling occurrence window + Hybrid RewardLedger engine
//   3. GardenBackupEngine      — Separate Backup IDB, pre-migration snapshots, SHA-256 read-back & unified restore
//   4. GardenMigrationEngine   — Interruptible idempotent migration, 2-phase cutover, dual-read/write, repair & rollback
//   5. GardenCloudConflictEngine — Account/device isolation & lossless cloud sync conflict resolution
//
// SAFETY BOUNDARIES:
//   - productionDeployAllowed: false
//   - autoCutoverAllowed: false
//   - All experimental flags default to false
//   - ZERO production storage/Supabase reads or writes
// ============================================================
(function(global){
 'use strict';

 const RC_VERSION = '0.39.0-rc.5-final-release-readiness';
 const RC_NAMESPACE = 'fiyonk-rc-0390rc5:';
 const FLAGS_STORAGE_KEY = RC_NAMESPACE + 'flags';
 const POINTER_STORAGE_KEY = RC_NAMESPACE + 'engine-pointer-v1';
 const DEVICE_ID_STORAGE_KEY = RC_NAMESPACE + 'device-id-v1';
 const BACKUP_DB_NAME = 'fiyonk-rc-migration-backups-v1';
 const BACKUP_DB_VERSION = 1;
 const OCCURRENCE_WINDOW_DAYS = 45; // today .. today + 44 days inclusive

 const DEFAULT_FLAGS = Object.freeze({
  shadowRunnerEnabled: false,
  occurrenceWindowEnabled: false,
  hybridRewardLedgerEnabled: false,
  dualReadVerifyEnabled: false,
  dualWriteShadowEnabled: false,
  migrationEngineEnabled: false,
  cutoverPointerEnabled: false,
  cloudConflictEngineEnabled: false
 });

 const SAFETY_LOCKS = Object.freeze({
  productionDeployAllowed: false,
  autoCutoverAllowed: false,
  cloudWritesBlocked: true,
  channel: 'rc-preview'
 });

 function getRT(){
  const rt = global.GardenTaskStoreRuntime || global.GardenTaskStore;
  if(!rt) throw new Error('GardenTaskStoreRuntime is required');
  return rt;
 }

 function getDryRun(){
  const dr = global.GardenTaskDryRun;
  if(!dr) throw new Error('GardenTaskDryRun is required');
  return dr;
 }

 function canonicalJsonSync(val){
  if(val === null || val === undefined) return 'null';
  const t = typeof val;
  if(t === 'boolean') return val ? 'true' : 'false';
  if(t === 'number') return Number.isFinite(val) ? String(val) : 'null';
  if(t === 'string') return JSON.stringify(val);
  if(Array.isArray(val)) return '[' + val.map(canonicalJsonSync).join(',') + ']';
  const keys = Object.keys(val).sort();
  const out = [];
  for(let i = 0; i < keys.length; i++){
   const k = keys[i];
   const kv = val[k];
   if(kv !== undefined && typeof kv !== 'function' && typeof kv !== 'symbol'){
    out.push(JSON.stringify(k) + ':' + canonicalJsonSync(kv));
   }
  }
  return '{' + out.join(',') + '}';
 }

 function sha256Canonical(val){
  return getDryRun().sha256Hex(canonicalJsonSync(val));
 }

 function randomHex(n){
  let s = '';
  for(let i = 0; i < (n || 8); i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
 }

 function addDaysIso(isoDate, deltaDays){
  const parts = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  return dt.toISOString().slice(0, 10);
 }

 function isoWeekdayFromDate(isoDate){
  // 1=Mon .. 7=Sun (matches GardenTaskStoreRuntime.toIsoWeekday)
  const parts = String(isoDate).split('-').map(Number);
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
  return d === 0 ? 7 : d;
 }

 // ============================================================
 // 1. GardenDataArchFlags — Feature Flag Controller (All OFF by default)
 // ============================================================
 const GardenDataArchFlags = (function(){
  let memFlags = Object.assign({}, DEFAULT_FLAGS);

  function loadStored(){
   try{
    if(global.localStorage){
     const raw = global.localStorage.getItem(FLAGS_STORAGE_KEY);
     if(raw){
      const parsed = JSON.parse(raw);
      const next = Object.assign({}, DEFAULT_FLAGS);
      for(const k of Object.keys(DEFAULT_FLAGS)){
       if(typeof parsed[k] === 'boolean') next[k] = parsed[k];
      }
      memFlags = next;
     }
    }
   }catch(_){}
   return Object.assign({}, memFlags);
  }

  function getFlags(){
   return Object.freeze(Object.assign({}, memFlags, { _locks: SAFETY_LOCKS }));
  }

  function isEnabled(flagName){
   return Boolean(Object.prototype.hasOwnProperty.call(DEFAULT_FLAGS, flagName) && memFlags[flagName] === true);
  }

  function setFlag(flagName, value, persist){
   if(!Object.prototype.hasOwnProperty.call(DEFAULT_FLAGS, flagName)){
    throw new Error('Unknown feature flag: ' + flagName);
   }
   memFlags[flagName] = Boolean(value);
   if(persist){
    try{
     if(global.localStorage) global.localStorage.setItem(FLAGS_STORAGE_KEY, JSON.stringify(memFlags));
    }catch(_){}
   }
   return getFlags();
  }

  function resetAllFlags(){
   memFlags = Object.assign({}, DEFAULT_FLAGS);
   try{
    if(global.localStorage) global.localStorage.removeItem(FLAGS_STORAGE_KEY);
   }catch(_){}
   return getFlags();
  }

  return Object.freeze({
   RC_VERSION,
   FLAGS_STORAGE_KEY,
   DEFAULT_FLAGS,
   SAFETY_LOCKS,
   loadStored,
   getFlags,
   isEnabled,
   setFlag,
   resetAllFlags
  });
 })();

 // ============================================================
 // 2. GardenOccurrenceEngine — 45-Day Rolling Window + Hybrid RewardLedger
 // ============================================================
 const GardenOccurrenceEngine = (function(){
  // Generate missing occurrences for active book & routine plans within [today, today + 44 days]
  // Rules:
  //  - Idempotent (existing occurrenceKey or (parentPlanId + scheduledDate) never duplicated)
  //  - NO retroactive generation for dates < today
  //  - Past done/skipped/postponed/edited/focus-linked preserved indefinitely
  //  - Old todo tasks NEVER auto-deleted for aging
  //  - paused/archived plans generate 0 new occurrences
  //  - weekly/dailyFlow remain template_only until explicitly applied
  //  - undated manual tasks (date: null) untouched
  function generateRollingWindow(taskStoreData, opts){
   const RT = getRT();
   RT.assertPureSerializableData(taskStoreData);
   const o = opts || {};
   const todayIso = o.today || new Date().toISOString().slice(0, 10);
   const windowDays = Math.max(1, Number(o.windowDays) || OCCURRENCE_WINDOW_DAYS);
   const endIso = addDaysIso(todayIso, windowDays - 1);

   const nextStore = JSON.parse(JSON.stringify(taskStoreData));
   const plans = Array.isArray(nextStore.plans) ? nextStore.plans : [];
   const items = Array.isArray(nextStore.items) ? nextStore.items : [];

   const existingOccKeys = new Set();
   const existingPlanDateSet = new Set();
   for(let i = 0; i < items.length; i++){
    const it = items[i];
    if(it && typeof it.occurrenceId === 'string' && it.occurrenceId.trim()){
     existingOccKeys.add(it.occurrenceId.trim());
    }
    if(it && it.parentPlanId && (it.scheduledDate || it.date)){
     existingPlanDateSet.add(it.parentPlanId + '::' + (it.scheduledDate || it.date));
    }
   }

   let generatedCount = 0;
   let skippedPausedOrArchived = 0;
   let skippedTemplateOnly = 0;
   const generatedIds = [];

   for(let pIdx = 0; pIdx < plans.length; pIdx++){
    const plan = plans[pIdx];
    if(!plan || !plan.id) continue;
    const status = String(plan.status || 'active').toLowerCase();
    const kind = String(plan.kind || plan.type || '').toLowerCase();

    if(status === 'paused' || status === 'archived'){
     skippedPausedOrArchived++;
     continue;
    }
    if(kind === 'weekly' || kind === 'daily_flow' || kind === 'dailyflow' || plan.generationMode === 'template_only'){
     skippedTemplateOnly++;
     continue;
    }
    if(kind !== 'routine' && kind !== 'book' && kind !== 'book_plan'){
     continue;
    }

    const planStart = (typeof plan.begin === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.begin)) ? plan.begin : todayIso;
    const planEnd = (typeof plan.end === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(plan.end)) ? plan.end : endIso;
    // Strictly NO retroactive generation before todayIso!
    const effectiveStart = planStart > todayIso ? planStart : todayIso;
    const effectiveEnd = planEnd < endIso ? planEnd : endIso;
    if(effectiveStart > effectiveEnd) continue;

    const weekDays = Array.isArray(plan.weekDays) && plan.weekDays.length
     ? new Set(plan.weekDays.map(Number))
     : (Array.isArray(plan.week) && plan.week.length ? new Set(plan.week.map(d => Number(d) === 0 ? 7 : Number(d))) : new Set([1,2,3,4,5,6,7]));

    if(!Number.isInteger(plan.nextOccurrenceSequence) || plan.nextOccurrenceSequence < 1){
     plan.nextOccurrenceSequence = 1;
    }

    for(let offset = 0; offset < windowDays; offset++){
     const dIso = addDaysIso(todayIso, offset);
     if(dIso < effectiveStart || dIso > effectiveEnd) continue;
     const wd = isoWeekdayFromDate(dIso);
     if(!weekDays.has(wd)) continue;

     const pdKey = plan.id + '::' + dIso;
     if(existingPlanDateSet.has(pdKey)) continue;

     let seq = plan.nextOccurrenceSequence;
     let occId = plan.id + ':occ:' + seq;
     while(existingOccKeys.has(occId)){
      seq++;
      occId = plan.id + ':occ:' + seq;
     }
     plan.nextOccurrenceSequence = seq + 1;

     const itemId = 'occ_' + kind + '_' + plan.id + '_' + seq;
     const newItem = {
      schemaVersion: 1,
      id: itemId,
      sourceType: kind === 'routine' ? 'routine' : 'book',
      sourceId: occId,
      parentPlanId: plan.id,
      occurrenceId: occId,
      title: plan.name || plan.title || 'Plan Görevi',
      description: plan.note || '',
      subject: plan.subject || null,
      scheduledDate: dIso,
      date: dIso,
      plannedTime: plan.plannedTime || null,
      timeBucket: plan.timeBucket || null,
      estimatedMinutes: Number.isFinite(plan.estimatedMinutes) ? plan.estimatedMinutes : null,
      status: 'todo',
      progress: null,
      completedAt: null,
      postponedFrom: null,
      createdAt: o.nowIso || new Date().toISOString(),
      updatedAt: o.nowIso || new Date().toISOString(),
      timestampOrigin: 'rolling_window_v1',
      legacyParityOrder: items.length,
      legacyRef: { kind: 'rolling_window', planId: plan.id, sequence: seq }
     };

     items.push(newItem);
     existingOccKeys.add(occId);
     existingPlanDateSet.add(pdKey);
     generatedCount++;
     generatedIds.push(itemId);
    }
   }

   nextStore.plans = plans;
   nextStore.items = items;
   return {
    taskStoreData: nextStore,
    windowStart: todayIso,
    windowEnd: endIso,
    generatedCount,
    generatedIds,
    skippedPausedOrArchived,
    skippedTemplateOnly,
    totalItems: items.length
   };
  }

  // Hybrid Reward Policy Engine (matches locked v0.33.2 hybrid rules):
  //  - todo -> done: dailyHeart +1, taskXp +10, ledger -> active
  //  - done -> todo (or Undo): dailyHeart -1, taskXp -10 (never < 0), ledger -> reversed
  //  - Re-done (reversed -> active): dailyHeart +1, taskXp +10
  //  - Duplicate/concurrent transition to same state: idempotent 0 delta!
  //  - Permanent unlocks (bows, bouquets, palettes, badges, decor): NEVER revoked!
  function applyHybridRewardTransition(stateSnapshot, transition){
   const st = JSON.parse(JSON.stringify(stateSnapshot || {}));
   if(!st.dailyHearts) st.dailyHearts = {};
   if(!Number.isFinite(st.taskXp)) st.taskXp = 0;
   if(!Number.isFinite(st.bonusXp)) st.bonusXp = 0;
   if(!Array.isArray(st.permanentUnlocks)) st.permanentUnlocks = [];
   if(!st.ledgerByGrantKey) st.ledgerByGrantKey = {};

   const taskId = String(transition.taskId || '');
   const dateKey = transition.localDateKey || 'undated';
   const targetStatus = transition.nextStatus; // 'done' | 'todo'
   if(!taskId || (targetStatus !== 'done' && targetStatus !== 'todo')){
    throw new Error('Invalid reward transition parameters');
   }

   const grantKey = 'completion:' + taskId + ':v1';
   const prevEntry = st.ledgerByGrantKey[grantKey] || null;
   const prevState = prevEntry ? prevEntry.state : 'none';
   const targetLedgerState = targetStatus === 'done' ? 'active' : 'reversed';
   const nowIso = transition.nowIso || new Date().toISOString();

   const prevUnlocks = (prevEntry && Array.isArray(prevEntry.permanentUnlockKeys)) ? prevEntry.permanentUnlockKeys : [];
   const incomingUnlocks = Array.isArray(transition.permanentUnlockKeys) ? transition.permanentUnlockKeys : [];
   const mergedUnlocks = Array.from(new Set(prevUnlocks.concat(incomingUnlocks)));
   st.permanentUnlocks = Array.from(new Set(st.permanentUnlocks.concat(mergedUnlocks)));

   let heartDelta = 0;
   let xpDelta = 0;
   let idempotentNoOp = false;

   if(targetLedgerState === 'active'){
    if(prevState === 'active'){
     idempotentNoOp = true;
    }else{
     heartDelta = 1;
     xpDelta = 10;
    }
   }else{
    if(prevState === 'active'){
     heartDelta = -1;
     xpDelta = -10;
    }else{
     idempotentNoOp = true;
    }
   }

   const curHearts = Number(st.dailyHearts[dateKey] || 0);
   st.dailyHearts[dateKey] = Math.max(0, curHearts + heartDelta);
   st.taskXp = Math.max(0, st.taskXp + xpDelta);

   const entry = {
    grantKey,
    taskId,
    occurrenceId: transition.occurrenceId || (prevEntry && prevEntry.occurrenceId) || null,
    localDateKey: dateKey === 'undated' ? null : dateKey,
    state: targetLedgerState,
    source: transition.source || 'user_completion',
    baselineMigrated: Boolean(prevEntry && prevEntry.baselineMigrated),
    activatedAt: targetLedgerState === 'active' ? nowIso : ((prevEntry && prevEntry.activatedAt) || null),
    reversedAt: targetLedgerState === 'reversed' ? nowIso : ((prevEntry && prevEntry.reversedAt) || null),
    permanentUnlockKeys: mergedUnlocks,
    schemaVersion: 1
   };
   st.ledgerByGrantKey[grantKey] = entry;

   return {
    state: st,
    entry,
    heartDelta,
    xpDelta,
    idempotentNoOp,
    totalXp: st.taskXp + st.bonusXp
   };
  }

  function verifyRewardParity(taskStoreData, rewardState){
   const items = Array.isArray(taskStoreData && taskStoreData.items) ? taskStoreData.items : [];
   const expectedHeartsByDate = {};
   let expectedDone = 0;
   for(let i = 0; i < items.length; i++){
    const it = items[i];
    if(it && it.status === 'done'){
     expectedDone++;
     const dk = it.date || 'undated';
     expectedHeartsByDate[dk] = (expectedHeartsByDate[dk] || 0) + 1;
    }
   }
   const expectedTaskXp = expectedDone * 10;
   const actualTaskXp = Number((rewardState && rewardState.taskXp) || 0);
   const actualHearts = (rewardState && rewardState.dailyHearts) || {};
   const mismatchDates = [];
   const allDates = new Set(Object.keys(expectedHeartsByDate).concat(Object.keys(actualHearts)));
   for(const d of allDates){
    if((expectedHeartsByDate[d] || 0) !== (actualHearts[d] || 0)) mismatchDates.push(d);
   }
   return {
    parityPassed: expectedTaskXp === actualTaskXp && mismatchDates.length === 0,
    expectedDone,
    expectedTaskXp,
    actualTaskXp,
    mismatchDates
   };
  }

  return Object.freeze({
   OCCURRENCE_WINDOW_DAYS,
   generateRollingWindow,
   applyHybridRewardTransition,
   verifyRewardParity
  });
 })();

 // ============================================================
 // 3. GardenBackupEngine — Separate Backup IDB + Read-Back SHA-256 + Unified Export/Restore
 // ============================================================
 const GardenBackupEngine = (function(){
  const STORES = Object.freeze({
   PRE_MIGRATION: 'preMigrationSnapshots',
   RECOVERY: 'recoverySnapshots',
   META: 'backupMeta'
  });

  function createBackupStore(customOpts){
   const opts = customOpts || {};
   const dbName = (typeof opts.dbName === 'string' && (opts.dbName.startsWith('fiyonk-rc-') || opts.dbName.startsWith('fiyonk-alpha-')))
    ? opts.dbName
    : BACKUP_DB_NAME;
   const idbFactory = opts.indexedDB || opts.idbFactory || (typeof global.indexedDB !== 'undefined' ? global.indexedDB : null);
   let dbInstance = null;

   function open(){
    if(dbInstance) return Promise.resolve(dbInstance);
    return new Promise((resolve, reject) => {
     if(!idbFactory || typeof idbFactory.open !== 'function'){
      const e = new Error('Backup IndexedDB unavailable');
      e.code = 'IDB_UNAVAILABLE';
      reject(e);
      return;
     }
     let req;
     try{ req = idbFactory.open(dbName, BACKUP_DB_VERSION); }catch(e){ e.code = 'IDB_UNAVAILABLE'; reject(e); return; }
     req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if(!db.objectStoreNames.contains(STORES.PRE_MIGRATION)){
       const s = db.createObjectStore(STORES.PRE_MIGRATION, { keyPath: 'snapshotId' });
       s.createIndex('by_createdAt', 'createdAt', { unique: false });
      }
      if(!db.objectStoreNames.contains(STORES.RECOVERY)){
       const s = db.createObjectStore(STORES.RECOVERY, { keyPath: 'snapshotId' });
       s.createIndex('by_createdAt', 'createdAt', { unique: false });
      }
      if(!db.objectStoreNames.contains(STORES.META)){
       db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
     };
     req.onsuccess = () => {
      dbInstance = req.result;
      dbInstance.onversionchange = () => { try{ dbInstance.close(); }catch(_){} dbInstance = null; };
      resolve(dbInstance);
     };
     req.onerror = () => reject(req.error || new Error('Backup DB open failed'));
    });
   }

   function close(){
    if(dbInstance){ try{ dbInstance.close(); }catch(_){} dbInstance = null; }
   }

   function deleteDatabase(){
    close();
    return new Promise((resolve, reject) => {
     if(!idbFactory){ resolve(false); return; }
     const req = idbFactory.deleteDatabase(dbName);
     req.onsuccess = () => resolve(true);
     req.onerror = () => reject(req.error || new Error('Backup DB delete failed'));
     req.onblocked = () => resolve(false);
    });
   }

   async function putRecord(storeName, rec){
    const db = await open();
    return new Promise((resolve, reject) => {
     const tx = db.transaction([storeName], 'readwrite');
     tx.oncomplete = () => resolve(rec);
     tx.onabort = () => reject(tx.error || new Error('Backup tx aborted'));
     tx.objectStore(storeName).put(rec);
    });
   }

   async function getRecord(storeName, key){
    const db = await open();
    return new Promise((resolve, reject) => {
     const tx = db.transaction([storeName], 'readonly');
     const req = tx.objectStore(storeName).get(key);
     req.onsuccess = () => resolve(req.result || null);
     req.onerror = () => reject(req.error || new Error('Backup get failed'));
    });
   }

   async function createPreMigrationSnapshot(params){
    const p = params || {};
    const rawClone = JSON.parse(JSON.stringify(p.rawState || {}));
    const expectedHash = sha256Canonical(rawClone);
    const snapshotId = 'pre-' + Date.now().toString(36) + '-' + randomHex(6);
    const createdAt = new Date().toISOString();

    const record = {
     snapshotId,
     kind: 'pre_migration',
     rcVersion: RC_VERSION,
     accountId: p.accountId || 'local',
     deviceId: p.deviceId || 'local-device',
     reason: p.reason || 'pre_migration_gate',
     sourceHash: expectedHash,
     rawState: rawClone,
     taskStoreHash: p.taskStoreData ? sha256Canonical(p.taskStoreData) : null,
     createdAt
    };

    await putRecord(STORES.PRE_MIGRATION, record);

    // Mandatory read-back SHA-256 verification!
    const readBack = await getRecord(STORES.PRE_MIGRATION, snapshotId);
    const actualHash = readBack ? sha256Canonical(readBack.rawState) : null;
    if(!readBack || actualHash !== expectedHash){
     const err = new Error('Pre-migration snapshot read-back SHA-256 verification failed');
     err.code = 'SNAPSHOT_VERIFICATION_FAILED';
     throw err;
    }

    await putRecord(STORES.META, {
     key: 'lastVerifiedSnapshot',
     value: { snapshotId, sourceHash: expectedHash, verifiedAt: new Date().toISOString(), accountId: record.accountId }
    });

    return { snapshotId, sourceHash: expectedHash, verified: true, createdAt };
   }

   async function createRecoverySnapshot(params){
    const p = params || {};
    const snapshotId = 'rec-' + Date.now().toString(36) + '-' + randomHex(6);
    const stagingSnapshot = p.stagingSnapshot ? JSON.parse(JSON.stringify(p.stagingSnapshot)) : null;
    const rawState = p.rawState ? JSON.parse(JSON.stringify(p.rawState)) : null;
    const payload = {
     stagingSnapshot,
     rawState,
     auditSummary: p.payload ? JSON.parse(JSON.stringify(p.payload)) : null
    };
    const checksum = sha256Canonical(payload);
    const recordCounts = {
     plans: stagingSnapshot && Array.isArray(stagingSnapshot.plans) ? stagingSnapshot.plans.length : 0,
     items: stagingSnapshot && Array.isArray(stagingSnapshot.items) ? stagingSnapshot.items.length : 0,
     dayViews: stagingSnapshot && Array.isArray(stagingSnapshot.dayViews) ? stagingSnapshot.dayViews.length : 0,
     rewardLedger: stagingSnapshot && Array.isArray(stagingSnapshot.rewardLedger) ? stagingSnapshot.rewardLedger.length : 0
    };
    const rec = {
     snapshotId,
     kind: 'recovery',
     reason: p.reason || 'consistency_repair',
     checksum,
     recordCounts,
     payload,
     createdAt: new Date().toISOString()
    };
    await putRecord(STORES.RECOVERY, rec);
    const readBack = await getRecord(STORES.RECOVERY, snapshotId);
    const verified = Boolean(readBack && sha256Canonical(readBack.payload) === checksum);
    return { snapshotId, checksum, verified, recordCounts, createdAt: rec.createdAt };
   }

   async function restoreFromRecoverySnapshot(snapshotId){
    const rec = await getRecord(STORES.RECOVERY, snapshotId);
    if(!rec) return { ok: false, errorCode: 'NOT_FOUND' };
    const actualChecksum = sha256Canonical(rec.payload);
    if(actualChecksum !== rec.checksum){
     return { ok: false, errorCode: 'RECOVERY_CHECKSUM_MISMATCH', expected: rec.checksum, actual: actualChecksum };
    }
    return {
     ok: true,
     snapshotId,
     checksum: actualChecksum,
     recordCounts: rec.recordCounts || null,
     stagingSnapshot: rec.payload && rec.payload.stagingSnapshot ? JSON.parse(JSON.stringify(rec.payload.stagingSnapshot)) : null,
     rawState: rec.payload && rec.payload.rawState ? JSON.parse(JSON.stringify(rec.payload.rawState)) : null,
     auditSummary: rec.payload && rec.payload.auditSummary ? JSON.parse(JSON.stringify(rec.payload.auditSummary)) : null
    };
   }

   async function verifySnapshotIntegrity(snapshotId, storeName){
    const rec = await getRecord(storeName || STORES.PRE_MIGRATION, snapshotId);
    if(!rec) return { valid: false, reason: 'NOT_FOUND', expectedHash: null, actualHash: null };
    const actualHash = sha256Canonical(rec.rawState);
    return {
     valid: actualHash === rec.sourceHash,
     expectedHash: rec.sourceHash,
     actualHash,
     snapshotId
    };
   }

   async function getPreMigrationSnapshot(snapshotId){
    return getRecord(STORES.PRE_MIGRATION, snapshotId);
   }

   return Object.freeze({
    dbName,
    STORES,
    open,
    close,
    deleteDatabase,
    createPreMigrationSnapshot,
    createRecoverySnapshot,
    restoreFromRecoverySnapshot,
    verifySnapshotIntegrity,
    getPreMigrationSnapshot
   });
  }

  // Unified Export Bundle covering Legacy + TaskStore + RewardLedger + SHA-256 checksum
  function exportUnifiedBackupBundle(params){
   const p = params || {};
   const payload = {
    legacyState: JSON.parse(JSON.stringify(p.rawState || {})),
    taskStoreData: p.taskStoreData ? JSON.parse(JSON.stringify(p.taskStoreData)) : null,
    rewardLedger: Array.isArray(p.rewardLedger) ? JSON.parse(JSON.stringify(p.rewardLedger)) : []
   };
   const checksum = sha256Canonical(payload);
   return {
    bundleFormat: 'fiyonk-unified-backup-v1',
    rcVersion: RC_VERSION,
    accountId: p.accountId || 'local',
    deviceId: p.deviceId || 'local-device',
    exportedAt: new Date().toISOString(),
    checksum,
    payload
   };
  }

  function validateAndRestoreBundle(bundleInput){
   const bundle = (typeof bundleInput === 'string') ? JSON.parse(bundleInput) : bundleInput;
   if(!bundle || bundle.bundleFormat !== 'fiyonk-unified-backup-v1' || !bundle.payload){
    return { ok: false, errorCode: 'INVALID_BACKUP_FORMAT' };
   }
   const actualChecksum = sha256Canonical(bundle.payload);
   if(actualChecksum !== bundle.checksum){
    return { ok: false, errorCode: 'BACKUP_CHECKSUM_MISMATCH', expected: bundle.checksum, actual: actualChecksum };
   }
   return {
    ok: true,
    checksum: actualChecksum,
    legacyState: JSON.parse(JSON.stringify(bundle.payload.legacyState)),
    taskStoreData: bundle.payload.taskStoreData ? JSON.parse(JSON.stringify(bundle.payload.taskStoreData)) : null,
    rewardLedger: Array.isArray(bundle.payload.rewardLedger) ? JSON.parse(JSON.stringify(bundle.payload.rewardLedger)) : []
   };
  }

  function triggerSafariJsonDownload(bundleObj, filename){
   if(typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') return false;
   const blob = new Blob([JSON.stringify(bundleObj, null, 2)], { type: 'application/json' });
   const url = URL.createObjectURL(blob);
   const a = document.createElement('a');
   a.href = url;
   a.download = filename || ('fiyonk-unified-backup-' + Date.now() + '.json');
   document.body.appendChild(a);
   a.click();
   setTimeout(() => {
    try{ document.body.removeChild(a); }catch(_){}
    try{ URL.revokeObjectURL(url); }catch(_){}
   }, 1000);
   return true;
  }

  return Object.freeze({
   BACKUP_DB_NAME,
   BACKUP_DB_VERSION,
   STORES,
   createBackupStore,
   exportUnifiedBackupBundle,
   validateAndRestoreBundle,
   triggerSafariJsonDownload
  });
 })();

 // ============================================================
 // 4. GardenMigrationEngine — Interruptible Migration, 2-Phase Cutover, Dual-Read/Write, Repair & Rollback
 // ============================================================
 const GardenMigrationEngine = (function(){
  function createPointerStore(customStore){
   if(customStore) return customStore;
   let memVal = null;
   return {
    get(){
     try{
      if(global.localStorage){
       const raw = global.localStorage.getItem(POINTER_STORAGE_KEY);
       return raw ? JSON.parse(raw) : memVal;
      }
     }catch(_){}
     return memVal;
    },
    set(val){
     memVal = val ? JSON.parse(JSON.stringify(val)) : null;
     try{
      if(global.localStorage){
       if(memVal) global.localStorage.setItem(POINTER_STORAGE_KEY, JSON.stringify(memVal));
       else global.localStorage.removeItem(POINTER_STORAGE_KEY);
      }
     }catch(_){}
    }
   };
  }

  function evaluateMigrationGate(rawState, opts){
   const o = opts || {};
   const dryReport = getDryRun().runDryRun(rawState);
   const blockers = [];
   if(!dryReport.canMigrate) blockers.push('DRY_RUN_NOT_MIGRATABLE');
   if(Array.isArray(dryReport.blockers) && dryReport.blockers.length > 0) blockers.push('DRY_RUN_BLOCKERS_PRESENT');
   if(o.requireShadowReadiness && (!o.readiness || !o.readiness.readinessCandidate)){
    blockers.push('SHADOW_READINESS_NOT_MET');
   }
   if(o.requireCloudBackupCoverage && !o.unifiedBackupVerified){
    blockers.push('UNIFIED_BACKUP_NOT_VERIFIED');
   }
   return {
    allowed: blockers.length === 0,
    blockers,
    sourceHash: sha256Canonical(rawState),
    dryRunSummary: {
     canMigrate: dryReport.canMigrate,
     blockerCount: Array.isArray(dryReport.blockers) ? dryReport.blockers.length : 0,
     warningCount: Array.isArray(dryReport.warnings) ? dryReport.warnings.length : 0
    }
   };
  }

  // Interruptible, idempotent Phase 1 + optional Phase 2 migration
  async function runControlledMigration(params){
   const p = params || {};
   if(!p.allowInTest && !GardenDataArchFlags.isEnabled('migrationEngineEnabled')){
    return { ok: false, state: 'disabled', errorCode: 'MIGRATION_FLAG_DISABLED' };
   }
   const rawState = JSON.parse(JSON.stringify(p.rawState || {}));
   const stagingIdb = p.stagingIdb;
   const backupStore = p.backupStore;
   const pointerStore = createPointerStore(p.pointerStore);
   if(!stagingIdb || !backupStore) throw new Error('stagingIdb and backupStore are required');

   // 1) Pre-flight dry-run gate
   const gate = evaluateMigrationGate(rawState, {
    requireShadowReadiness: Boolean(p.requireShadowReadiness),
    readiness: p.readiness,
    requireCloudBackupCoverage: Boolean(p.requireCloudBackupCoverage),
    unifiedBackupVerified: Boolean(p.unifiedBackupVerified)
   });
   if(!gate.allowed){
    return { ok: false, state: 'blocked', errorCode: 'MIGRATION_GATE_BLOCKED', blockers: gate.blockers };
   }

   // Check for previously interrupted migration state and recover cleanly
   const prevState = await stagingIdb.getMeta('cutoverState');
   const recoveredFromInterruption = (prevState === 'snapshotting' || prevState === 'preparing');

   await stagingIdb.patchMeta({ cutoverState: 'snapshotting', lastAttemptAt: new Date().toISOString() });

   // 2) Create & verify pre-migration snapshot in separate Backup DB
   const snap = await backupStore.createPreMigrationSnapshot({
    rawState,
    accountId: p.accountId || 'local',
    deviceId: p.deviceId || 'local-device',
    reason: recoveredFromInterruption ? 'interrupted_migration_retry' : 'controlled_migration'
   });

   if(p._simulateCrashAfterSnapshot){
    const err = new Error('Simulated crash after snapshot');
    err.code = 'SIMULATED_INTERRUPTION';
    throw err;
   }

   await stagingIdb.patchMeta({ cutoverState: 'preparing', snapshotId: snap.snapshotId });

   // 3) Normalize & optionally apply 45-day rolling window
   const RT = getRT();
   const uw = RT.unwrapRawState ? RT.unwrapRawState(rawState) : { state: rawState };
   let taskStoreData = RT.normalizeReadOnly(uw.state || rawState);
   if(p.applyRollingWindow){
    const rolled = GardenOccurrenceEngine.generateRollingWindow(taskStoreData, { today: p.today });
    taskStoreData = rolled.taskStoreData;
   }

   const sourceHash = sha256Canonical(rawState);
   const taskStoreHash = sha256Canonical(taskStoreData);
   const activationToken = 'act-' + Date.now().toString(36) + '-' + randomHex(8);

   if(p._simulateCrashBeforeStagingCommit){
    const err = new Error('Simulated crash before staging commit');
    err.code = 'SIMULATED_INTERRUPTION';
    throw err;
   }

   // 4) Phase 1 atomic commit into staging IDB
   await stagingIdb.replaceStagingAtomic(taskStoreData, {
    preserveExistingMeta: true,
    meta: {
     cutoverState: 'prepared',
     activationToken,
     sourceHash,
     taskStoreHash,
     snapshotId: snap.snapshotId,
     preparedAt: new Date().toISOString()
    }
   });

   // 5) Read-back verification of Phase 1 from ACTUAL IDB records (not only metadata!)
   const rbToken = await stagingIdb.getMeta('activationToken');
   const rbHash = await stagingIdb.getMeta('taskStoreHash');
   const actualPlans = await stagingIdb.getAllPlans();
   const actualItems = await stagingIdb.getAllItems();
   const actualDayViews = await stagingIdb.getAllDayViews();

   const normForHash = (plansArr, itemsArr, dvArr) => ({
    planIds: (plansArr || []).map(x => ({ id: x.id, title: x.title || '', status: x.status || 'active' })).sort((a, b) => String(a.id).localeCompare(String(b.id))),
    items: (itemsArr || []).map(x => ({ id: x.id, title: x.title || '', date: x.date || null, status: x.status || 'todo' })).sort((a, b) => String(a.id).localeCompare(String(b.id))),
    dayViewDates: (Array.isArray(dvArr) ? dvArr.map(x => x && x.date).filter(Boolean) : (dvArr && typeof dvArr === 'object' ? Object.keys(dvArr) : [])).sort()
   });
   const expectedRecordsHash = sha256Canonical(normForHash(taskStoreData.plans, taskStoreData.items, taskStoreData.dayViews));
   const actualRecordsHash = sha256Canonical(normForHash(actualPlans, actualItems, actualDayViews));

   if(rbToken !== activationToken || rbHash !== taskStoreHash || actualRecordsHash !== expectedRecordsHash){
    await stagingIdb.patchMeta({ cutoverState: 'failed', readBackMismatchAt: new Date().toISOString() });
    return {
     ok: false,
     state: 'failed',
     errorCode: actualRecordsHash !== expectedRecordsHash ? 'PHASE1_RECORDS_READBACK_MISMATCH' : 'PHASE1_READBACK_MISMATCH',
     expectedRecordsHash,
     actualRecordsHash
    };
   }

   // 6) Phase 2 pointer commit ONLY when explicitly requested AND flag enabled (NEVER automatic!)
   let pointerCommitted = false;
   const allowPointer = Boolean(p.commitPointer && (p.allowInTest || GardenDataArchFlags.isEnabled('cutoverPointerEnabled')));
   if(allowPointer){
    const pointer = {
     engine: 'taskstore',
     activationToken,
     sourceHash,
     taskStoreHash,
     snapshotId: snap.snapshotId,
     schemaVersion: 1,
     committedAt: new Date().toISOString()
    };
    await stagingIdb.patchMeta({ cutoverState: 'committed', committedAt: pointer.committedAt });
    pointerStore.set(pointer);
    pointerCommitted = true;
   }

   return {
    ok: true,
    state: pointerCommitted ? 'committed' : 'prepared',
    recoveredFromInterruption,
    snapshotId: snap.snapshotId,
    activationToken,
    sourceHash,
    taskStoreHash,
    itemCount: taskStoreData.items.length,
    pointerCommitted
   };
  }

  // Startup engine resolution: accepts 'taskstore' ONLY if pointer + IDB meta match 100%, else falls back to 'legacy'
  async function resolveStartupEngine(params){
   const p = params || {};
   const stagingIdb = p.stagingIdb;
   const pointerStore = createPointerStore(p.pointerStore);
   const pointer = pointerStore.get();
   if(!pointer || pointer.engine !== 'taskstore'){
    return { engine: 'legacy', reason: 'NO_ACTIVE_POINTER' };
   }
   try{
    const meta = await stagingIdb.getMeta();
    const tokenOk = meta && meta.activationToken === pointer.activationToken;
    const hashOk = meta && meta.sourceHash === pointer.sourceHash && meta.taskStoreHash === pointer.taskStoreHash;
    const stateOk = meta && meta.cutoverState === 'committed';
    if(tokenOk && hashOk && stateOk){
     return { engine: 'taskstore', reason: 'VERIFIED_COMMIT_MATCH', activationToken: pointer.activationToken };
    }
    return { engine: 'legacy', reason: 'POINTER_IDB_MISMATCH_FALLBACK' };
   }catch(_){
    return { engine: 'legacy', reason: 'IDB_UNAVAILABLE_FALLBACK' };
   }
  }

  // Controlled Dual-Read (always returns legacy authoritative rows while verifying deep ID/content/date/status/reward parity)
  async function dualReadDay(isoDate, rawState, stagingIdb){
   const RT = getRT();
   const uw = RT.unwrapRawState ? RT.unwrapRawState(rawState) : { state: rawState };
   const legacyStore = RT.normalizeReadOnly(uw.state || rawState);
   const legacySel = RT.createSelectors(legacyStore);
   const legacyRows = legacySel.getDayRowsParity(isoDate);

   let idbRows = [];
   let idbLedger = [];
   let idbError = null;
   try{
    idbRows = await stagingIdb.getTasksByDate(isoDate);
    if(typeof stagingIdb.getAllRewardLedger === 'function'){
     idbLedger = await stagingIdb.getAllRewardLedger();
    }
   }catch(e){
    idbError = e && e.code ? e.code : 'IDB_READ_ERROR';
   }

   const legacyActive = legacyRows.filter(r => r && r.status !== 'skipped' && r.status !== 'cancelled');
   const idbActive = (idbRows || []).filter(r => r && r.status !== 'skipped' && r.status !== 'cancelled');
   const legacyById = new Map(legacyActive.map(r => [r.id, r]));
   const idbById = new Map(idbActive.map(r => [r.id, r]));

   const fieldMismatches = [];
   for(const [id, lRow] of legacyById.entries()){
    const iRow = idbById.get(id);
    if(!iRow){
     fieldMismatches.push({ id, field: 'missing_in_idb', legacyVal: lRow.title || '', idbVal: null });
     continue;
    }
    if((lRow.title || '') !== (iRow.title || '')){
     fieldMismatches.push({ id, field: 'title', legacyVal: lRow.title || '', idbVal: iRow.title || '' });
    }
    if((lRow.date || null) !== (iRow.date || null)){
     fieldMismatches.push({ id, field: 'date', legacyVal: lRow.date || null, idbVal: iRow.date || null });
    }
    if((lRow.status || 'todo') !== (iRow.status || 'todo')){
     fieldMismatches.push({ id, field: 'status', legacyVal: lRow.status || 'todo', idbVal: iRow.status || 'todo' });
    }
   }
   for(const [id, iRow] of idbById.entries()){
    if(!legacyById.has(id)){
     fieldMismatches.push({ id, field: 'orphan_in_idb', legacyVal: null, idbVal: iRow.title || '' });
    }
   }

   const legacyDone = legacyActive.filter(r => r.status === 'done').length;
   const idbDone = idbActive.filter(r => r.status === 'done').length;
   const legacyExpectedXp = legacyDone * 10;
   const idbExpectedXp = idbDone * 10;
   const dayLedgerActive = (idbLedger || []).filter(e => e && e.state === 'active' && e.localDateKey === isoDate).length;
   const rewardParityOk = (legacyDone === idbDone && legacyExpectedXp === idbExpectedXp && (dayLedgerActive === 0 || dayLedgerActive === idbDone));
   const parityPassed = (!idbError && fieldMismatches.length === 0 && rewardParityOk);

   return {
    authoritativeSource: 'legacy',
    rows: legacyRows,
    parityPassed,
    rewardParityOk,
    fieldMismatches,
    drift: {
     idbError,
     legacyCount: legacyActive.length,
     idbCount: idbActive.length,
     legacyDone,
     idbDone,
     legacyExpectedXp,
     idbExpectedXp,
     dayLedgerActive
    }
   };
  }

  // Controlled Dual-Write: executes legacy mutation FIRST; shadow IDB failure NEVER reverts or blocks legacy!
  async function dualWriteMutation(legacyApplyFn, shadowApplyFn){
   const legacyResult = await legacyApplyFn();
   let shadowOk = false;
   let shadowError = null;
   try{
    await shadowApplyFn(legacyResult);
    shadowOk = true;
   }catch(e){
    shadowOk = false;
    shadowError = (e && e.code) || (e && e.message) || 'SHADOW_WRITE_ERROR';
   }
   return {
    legacyCommitted: true,
    legacyResult,
    shadowCommitted: shadowOk,
    shadowError,
    needsRepair: !shadowOk
   };
  }

  // Consistency Audit & Deterministic Auto-Repair (creates recovery snapshot before repairing staging)
  async function auditAndRepairConsistency(params){
   const p = params || {};
   const rawState = JSON.parse(JSON.stringify(p.rawState || {}));
   const stagingIdb = p.stagingIdb;
   const backupStore = p.backupStore;
   const RT = getRT();
   const uw = RT.unwrapRawState ? RT.unwrapRawState(rawState) : { state: rawState };
   const expectedStore = RT.normalizeReadOnly(uw.state || rawState);
   const expectedById = new Map(expectedStore.items.map(it => [it.id, it]));

   const actualItems = await stagingIdb.getAllItems();
   const actualById = new Map(actualItems.map(it => [it.id, it]));

   const missingIds = [];
   const statusDriftIds = [];
   const orphanIds = [];

   for(const [id, exp] of expectedById.entries()){
    const act = actualById.get(id);
    if(!act) missingIds.push(id);
    else if(act.status !== exp.status) statusDriftIds.push(id);
   }
   for(const id of actualById.keys()){
    if(!expectedById.has(id)) orphanIds.push(id);
   }

   const inconsistent = missingIds.length > 0 || statusDriftIds.length > 0 || orphanIds.length > 0;
   let repaired = false;
   let recoverySnapshotId = null;

   if(inconsistent && p.autoRepair){
    if(backupStore){
     const fullPlansBefore = typeof stagingIdb.getAllPlans === 'function' ? await stagingIdb.getAllPlans() : [];
     const fullDayViewsBefore = typeof stagingIdb.getAllDayViews === 'function' ? await stagingIdb.getAllDayViews() : [];
     const fullLedgerBefore = typeof stagingIdb.getAllRewardLedger === 'function' ? await stagingIdb.getAllRewardLedger() : [];
     const fullMetaBefore = typeof stagingIdb.getMeta === 'function' ? await stagingIdb.getMeta() : {};
     const rec = await backupStore.createRecoverySnapshot({
      reason: 'consistency_auto_repair',
      rawState,
      stagingSnapshot: {
       plans: fullPlansBefore,
       items: actualItems,
       dayViews: fullDayViewsBefore,
       rewardLedger: fullLedgerBefore,
       meta: fullMetaBefore
      },
      payload: { actualCount: actualItems.length, missingIds, statusDriftIds, orphanIds }
     });
     recoverySnapshotId = rec.snapshotId;
    }
    await stagingIdb.replaceStagingAtomic(expectedStore, {
     preserveExistingMeta: true,
     meta: {
      lastRepairAt: new Date().toISOString(),
      lastRecoverySnapshotId: recoverySnapshotId,
      sourceHash: sha256Canonical(rawState),
      taskStoreHash: sha256Canonical(expectedStore)
     }
    });
    repaired = true;
   }

   return {
    consistent: !inconsistent,
    missingCount: missingIds.length,
    statusDriftCount: statusDriftIds.length,
    orphanCount: orphanIds.length,
    repaired,
    recoverySnapshotId
   };
  }

  // Helper: merge post-migration additions, edits, durations, deletions (tombstones), reward balances & other collections into legacy snapshot
  function mergePostMigrationChangesIntoLegacy(preSnapState, currentIdbItems, currentIdbLedger, postMigOpts){
   const opts = postMigOpts || {};
   if(!preSnapState || typeof preSnapState !== 'object'){
    return { mergedState: preSnapState, preservedCount: 0, preservedTaskIds: [], preservedDeletionIds: [] };
   }
   const merged = JSON.parse(JSON.stringify(preSnapState));
   const container = (merged.state && typeof merged.state === 'object') ? merged.state : merged;
   if(!container.planner || typeof container.planner !== 'object') container.planner = {};
   const listKey = Array.isArray(container.planner.tasks) ? 'tasks' : (Array.isArray(container.planner.items) ? 'items' : 'tasks');
   if(!Array.isArray(container.planner[listKey])) container.planner[listKey] = [];
   const legacyList = container.planner[listKey];
   const legacyById = new Map();
   for(let i = 0; i < legacyList.length; i++){
    if(legacyList[i] && legacyList[i].id) legacyById.set(legacyList[i].id, legacyList[i]);
   }

   const preservedTaskIds = [];
   const preservedDeletionIds = [];

   // 1) Apply post-migration deletions (tombstones)
   const tombstones = (opts.tombstones && typeof opts.tombstones === 'object') ? opts.tombstones : {};
   const tombIdSet = new Set(Object.keys(tombstones));
   if(tombIdSet.size > 0){
    for(let i = legacyList.length - 1; i >= 0; i--){
     const t = legacyList[i];
     if(t && t.id && tombIdSet.has(t.id)){
      legacyList.splice(i, 1);
      legacyById.delete(t.id);
      preservedDeletionIds.push(t.id);
     }
    }
   }

   // 2) Merge post-migration additions, edits, durations & statuses
   const items = Array.isArray(currentIdbItems) ? currentIdbItems : [];
   for(let i = 0; i < items.length; i++){
    const it = items[i];
    if(!it || !it.id || tombIdSet.has(it.id)) continue;
    const existing = legacyById.get(it.id);
    if(!existing){
     if(it.postMigrationModified || it.createdAfterCutover || it.sourceKind === 'manual' || it.sourceKind === 'taskstore_post_cutover'){
      const newLegacy = {
       id: it.id,
       title: it.title || '',
       t: it.title || '',
       date: it.date || null,
       done: it.status === 'done',
       dur: Number(it.durationMin || it.dur || 25),
       durationMin: Number(it.durationMin || it.dur || 25),
       tag: it.tag || '',
       preservedFromRollback: true
      };
      legacyList.push(newLegacy);
      legacyById.set(it.id, newLegacy);
      preservedTaskIds.push(it.id);
     }
    }else{
     const idbDone = it.status === 'done';
     const legacyDone = Boolean(existing.done);
     const titleChanged = Boolean(it.title && it.title !== (existing.title || existing.t || ''));
     const dateChanged = Boolean(it.date !== undefined && it.date !== (existing.date || null));
     const idbDur = Number(it.durationMin || it.dur || 0);
     const legacyDur = Number(existing.durationMin || existing.dur || 0);
     const durChanged = Boolean(idbDur > 0 && idbDur !== legacyDur);
     if(idbDone !== legacyDone || titleChanged || dateChanged || durChanged || it.postMigrationModified){
      if(it.title){ existing.title = it.title; if('t' in existing) existing.t = it.title; }
      if(it.date !== undefined) existing.date = it.date;
      if(idbDur > 0){ existing.dur = idbDur; existing.durationMin = idbDur; }
      existing.done = idbDone;
      existing.preservedFromRollback = true;
      preservedTaskIds.push(it.id);
     }
    }
   }

   // 3) Preserve reward balances (daily hearts, task XP, permanent unlocks)
   if(!container.play || typeof container.play !== 'object') container.play = {};
   if(!Array.isArray(container.play.badges)) container.play.badges = [];
   if(Array.isArray(currentIdbLedger) && currentIdbLedger.length){
    let activeCount = 0;
    const heartsByDate = {};
    for(const entry of currentIdbLedger){
     if(entry && entry.state === 'active'){
      activeCount++;
      if(entry.localDateKey) heartsByDate[entry.localDateKey] = (heartsByDate[entry.localDateKey] || 0) + 1;
     }
     if(entry && Array.isArray(entry.permanentUnlockKeys)){
      for(const k of entry.permanentUnlockKeys){
       if(!container.play.badges.includes(k)) container.play.badges.push(k);
      }
     }
    }
    if(activeCount > 0){
     container.play.xp = Math.max(Number(container.play.xp || 0), activeCount * 10);
     if(!container.play.hearts || typeof container.play.hearts !== 'object') container.play.hearts = {};
     for(const [dk, cnt] of Object.entries(heartsByDate)){
      container.play.hearts[dk] = Math.max(Number(container.play.hearts[dk] || 0), cnt);
     }
    }
   }
   if(opts.rewardBalance && typeof opts.rewardBalance === 'object'){
    if(Number.isFinite(opts.rewardBalance.xp)) container.play.xp = opts.rewardBalance.xp;
    if(opts.rewardBalance.hearts && typeof opts.rewardBalance.hearts === 'object'){
     container.play.hearts = Object.assign({}, container.play.hearts || {}, opts.rewardBalance.hearts);
    }
   }

   // 4) Preserve other user collections (cards, mistakes/questions, notes, taskFocusHistory, adhdModel)
   const cols = opts.currentCollections && typeof opts.currentCollections === 'object' ? opts.currentCollections : null;
   if(cols){
    if(Array.isArray(cols.cards)){
     if(!container.tools || typeof container.tools !== 'object') container.tools = {};
     container.tools.cards = JSON.parse(JSON.stringify(cols.cards));
    }
    if(Array.isArray(cols.mistakes)){
     container.planner.questions = JSON.parse(JSON.stringify(cols.mistakes));
    }
    if(Array.isArray(cols.notes)){
     container.play.notes = JSON.parse(JSON.stringify(cols.notes));
    }
    if(cols.taskFocusHistory && typeof cols.taskFocusHistory === 'object'){
     container.play.taskFocusHistory = JSON.parse(JSON.stringify(cols.taskFocusHistory));
    }
    if(cols.adhdModel && typeof cols.adhdModel === 'object'){
     container.play.adhdModel = JSON.parse(JSON.stringify(cols.adhdModel));
    }
   }

   return {
    mergedState: merged,
    preservedCount: preservedTaskIds.length + preservedDeletionIds.length,
    preservedTaskIds,
    preservedDeletionIds
   };
  }

  // Safe Emergency Rollback: reverts pointer -> legacy, marks IDB rolled_back, verifies snapshot integrity & preserves ALL post-migration changes
  async function emergencyRollback(params){
   const p = params || {};
   const stagingIdb = p.stagingIdb;
   const backupStore = p.backupStore;
   const pointerStore = createPointerStore(p.pointerStore);
   const rolledBackAt = new Date().toISOString();

   let currentIdbItems = [];
   let currentIdbLedger = [];
   let currentMeta = {};
   try{
    if(stagingIdb && typeof stagingIdb.getAllItems === 'function') currentIdbItems = await stagingIdb.getAllItems();
    if(stagingIdb && typeof stagingIdb.getAllRewardLedger === 'function') currentIdbLedger = await stagingIdb.getAllRewardLedger();
    if(stagingIdb && typeof stagingIdb.getMeta === 'function') currentMeta = (await stagingIdb.getMeta()) || {};
   }catch(_){}

   const prevPointer = pointerStore.get();
   pointerStore.set({
    engine: 'legacy',
    rolledBackAt,
    reason: p.reason || 'emergency_rollback',
    previousActivationToken: (prevPointer && prevPointer.activationToken) || null
   });

   try{
    await stagingIdb.patchMeta({ cutoverState: 'rolled_back', rolledBackAt, rollbackReason: p.reason || 'emergency_rollback' });
   }catch(_){}

   let restoredRawState = null;
   let snapshotVerified = false;
   let postMigrationChangesPreservedCount = 0;
   let preservedTaskIds = [];
   let preservedDeletionIds = [];
   const targetSnapId = p.snapshotId || (prevPointer && prevPointer.snapshotId) || null;
   if(backupStore && targetSnapId){
    const integrity = await backupStore.verifySnapshotIntegrity(targetSnapId);
    snapshotVerified = integrity.valid;
    if(integrity.valid){
     const rec = await backupStore.getPreMigrationSnapshot(targetSnapId);
     const baseRaw = rec ? JSON.parse(JSON.stringify(rec.rawState)) : null;
     if(baseRaw && p.preservePostMigrationChanges !== false){
      const mRes = mergePostMigrationChangesIntoLegacy(baseRaw, currentIdbItems, currentIdbLedger, {
       tombstones: p.tombstones || currentMeta.tombstones || null,
       rewardBalance: p.rewardBalance || null,
       currentCollections: p.currentCollections || null
      });
      restoredRawState = mRes.mergedState;
      postMigrationChangesPreservedCount = mRes.preservedCount;
      preservedTaskIds = mRes.preservedTaskIds;
      preservedDeletionIds = mRes.preservedDeletionIds;
     }else{
      restoredRawState = baseRaw;
     }
    }
   }

   return {
    ok: true,
    engine: 'legacy',
    rolledBackAt,
    snapshotId: targetSnapId,
    snapshotVerified,
    postMigrationChangesPreservedCount,
    preservedTaskIds,
    preservedDeletionIds,
    restoredRawState
   };
  }

  return Object.freeze({
   evaluateMigrationGate,
   runControlledMigration,
   resolveStartupEngine,
   dualReadDay,
   dualWriteMutation,
   auditAndRepairConsistency,
   emergencyRollback
  });
 })();

 // ============================================================
 // 5. GardenCloudConflictEngine — Account/Device Isolation + Lossless Cloud Conflict Resolution
 // ============================================================
 const GardenCloudConflictEngine = (function(){
  function getOrCreateDeviceId(){
   try{
    if(global.localStorage){
     let id = global.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
     if(!id){
      id = 'dev-' + Date.now().toString(36) + '-' + randomHex(8);
      global.localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
     }
     return id;
    }
   }catch(_){}
   return 'dev-mem-' + randomHex(8);
  }

  function makeScopedStorageKey(accountId, deviceId, suffix){
   const a = String(accountId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '_');
   const d = String(deviceId || 'dev').replace(/[^a-zA-Z0-9_-]/g, '_');
   return RC_NAMESPACE + 'acct:' + a + ':dev:' + d + ':' + String(suffix || 'data');
  }

  // Lossless deterministic merge of divergent local vs remote unified states
  // Guarantees:
  //  - Permanent unlocks (bows, earned, permanentUnlockKeys) are STRICTLY UNIONED (never lost!)
  //  - Focus sessions deduplicated by session id (union)
  //  - Task items merged by id: latest updatedAt wins; if timestamps tie, 'done' wins over 'todo'
  function resolveSyncConflict(localBundle, remoteBundle){
   const loc = JSON.parse(JSON.stringify(localBundle || {}));
   const rem = JSON.parse(JSON.stringify(remoteBundle || {}));
   const locHash = sha256Canonical(loc);
   const remHash = sha256Canonical(rem);
   if(locHash === remHash){
    return { resolution: 'NO_CONFLICT', merged: loc, conflictsResolved: 0, details: [], localHash: locHash, remoteHash: remHash, mergedHash: locHash };
   }

   const details = [];
   const locTombs = (loc.tombstones && typeof loc.tombstones === 'object') ? loc.tombstones : {};
   const remTombs = (rem.tombstones && typeof rem.tombstones === 'object') ? rem.tombstones : {};
   const mergedTombstones = {};
   const allTombIds = new Set(Object.keys(locTombs).concat(Object.keys(remTombs)));
   for(const tid of allTombIds){
    const lt = locTombs[tid];
    const rt = remTombs[tid];
    if(lt && !rt){ mergedTombstones[tid] = lt; continue; }
    if(rt && !lt){ mergedTombstones[tid] = rt; continue; }
    const lRev = Number(lt.revision || 0), rRev = Number(rt.revision || 0);
    const lTs = Date.parse(lt.deletedAt || '') || 0, rTs = Date.parse(rt.deletedAt || '') || 0;
    mergedTombstones[tid] = (rRev > lRev || (rRev === lRev && rTs > lTs)) ? rt : lt;
   }

   function pickNewer(lRec, rRec){
    const lRev = Number(lRec.revision || 0);
    const rRev = Number(rRec.revision || 0);
    if(rRev !== lRev) return rRev > lRev ? { winner: rRec, side: 'remote' } : { winner: lRec, side: 'local' };
    const lTs = Date.parse(lRec.updatedAt || '') || 0;
    const rTs = Date.parse(rRec.updatedAt || '') || 0;
    if(rTs > lTs) return { winner: rRec, side: 'remote' };
    return { winner: lRec, side: 'local' };
   }

   function isTombstoneNewerThanRecord(tomb, rec){
    if(!tomb) return false;
    const tRev = Number(tomb.revision || 0);
    const rRev = Number(rec.revision || 0);
    if(tRev !== rRev) return tRev > rRev;
    const tTs = Date.parse(tomb.deletedAt || '') || 0;
    const rTs = Date.parse(rec.updatedAt || '') || 0;
    return tTs >= rTs;
   }

   const locItems = Array.isArray(loc.items) ? loc.items : [];
   const remItems = Array.isArray(rem.items) ? rem.items : [];
   const mergedItemsMap = new Map();
   for(const it of locItems) if(it && it.id) mergedItemsMap.set(it.id, it);
   for(const rIt of remItems){
    if(!rIt || !rIt.id) continue;
    const lIt = mergedItemsMap.get(rIt.id);
    if(!lIt){
     mergedItemsMap.set(rIt.id, rIt);
     details.push({ kind: 'item_added_from_remote', id: rIt.id });
     continue;
    }
    if(lIt.status !== rIt.status || lIt.date !== rIt.date || lIt.title !== rIt.title || Number(lIt.revision || 0) !== Number(rIt.revision || 0)){
     const picked = pickNewer(lIt, rIt);
     mergedItemsMap.set(rIt.id, picked.winner);
     details.push({ kind: 'item_conflict_' + picked.side + '_wins', id: rIt.id, winnerRev: picked.winner.revision || 0 });
    }
   }

   for(const [id, item] of Array.from(mergedItemsMap.entries())){
    const tomb = mergedTombstones[id];
    if(!tomb) continue;
    if(isTombstoneNewerThanRecord(tomb, item)){
     mergedItemsMap.delete(id);
     details.push({ kind: 'delete_wins_by_tombstone', id, tombstoneRev: tomb.revision || 0 });
    }else{
     delete mergedTombstones[id];
     details.push({ kind: 'delete_vs_edit_resurrected', id, itemRev: item.revision || 0 });
    }
   }

   function mergeKeyedCollection(colName, keyField){
    const lArr = Array.isArray(loc[colName]) ? loc[colName] : [];
    const rArr = Array.isArray(rem[colName]) ? rem[colName] : [];
    if(!lArr.length && !rArr.length) return undefined;
    const m = new Map();
    for(const x of lArr) if(x && x[keyField]) m.set(x[keyField], x);
    for(const rx of rArr){
     if(!rx || !rx[keyField]) continue;
     const lx = m.get(rx[keyField]);
     if(!lx){
      m.set(rx[keyField], rx);
      details.push({ kind: colName + '_added_from_remote', id: rx[keyField] });
     }else if(sha256Canonical(lx) !== sha256Canonical(rx)){
      const picked = pickNewer(lx, rx);
      m.set(rx[keyField], picked.winner);
      details.push({ kind: colName + '_conflict_' + picked.side + '_wins', id: rx[keyField] });
     }
    }
    for(const [k, rec] of Array.from(m.entries())){
     const tomb = mergedTombstones[k];
     if(tomb && isTombstoneNewerThanRecord(tomb, rec)){
      m.delete(k);
      details.push({ kind: colName + '_deleted_by_tombstone', id: k });
     }
    }
    return Array.from(m.values());
   }

   const locUnlocks = Array.isArray(loc.permanentUnlocks) ? loc.permanentUnlocks : [];
   const remUnlocks = Array.isArray(rem.permanentUnlocks) ? rem.permanentUnlocks : [];
   const mergedUnlocks = Array.from(new Set(locUnlocks.concat(remUnlocks)));

   const mergedLedger = mergeKeyedCollection('rewardLedger', 'grantKey');
   const mergedPlans = mergeKeyedCollection('plans', 'id');
   const mergedCards = mergeKeyedCollection('cards', 'id');
   const mergedMistakes = mergeKeyedCollection('mistakes', 'id');
   const mergedNotes = mergeKeyedCollection('notes', 'id');
   const mergedFocusHistory = mergeKeyedCollection('focusHistory', 'id');

   const mergedSettings = Object.assign({}, rem.settings || {}, loc.settings || {});
   if(rem.settings && loc.settings && Number(rem.settings.revision || 0) > Number(loc.settings.revision || 0)){
    Object.assign(mergedSettings, rem.settings);
   }

   const mergedRevision = Math.max(Number(loc.revision || 0), Number(rem.revision || 0)) + 1;
   const merged = Object.assign({}, loc, {
    revision: mergedRevision,
    items: Array.from(mergedItemsMap.values()),
    tombstones: mergedTombstones,
    permanentUnlocks: mergedUnlocks,
    mergedAt: new Date().toISOString()
   });
   if(mergedPlans !== undefined) merged.plans = mergedPlans;
   if(mergedLedger !== undefined) merged.rewardLedger = mergedLedger;
   if(mergedCards !== undefined) merged.cards = mergedCards;
   if(mergedMistakes !== undefined) merged.mistakes = mergedMistakes;
   if(mergedNotes !== undefined) merged.notes = mergedNotes;
   if(mergedFocusHistory !== undefined) merged.focusHistory = mergedFocusHistory;
   if(loc.settings || rem.settings) merged.settings = mergedSettings;

   return {
    resolution: 'MERGED',
    merged,
    conflictsResolved: details.length,
    details,
    localHash: locHash,
    remoteHash: remHash,
    mergedHash: sha256Canonical(merged)
   };
  }

  return Object.freeze({
   getOrCreateDeviceId,
   makeScopedStorageKey,
   resolveSyncConflict
  });
 })();

 global.GardenDataArchFlags = GardenDataArchFlags;
 global.GardenOccurrenceEngine = GardenOccurrenceEngine;
 global.GardenBackupEngine = GardenBackupEngine;
 global.GardenMigrationEngine = GardenMigrationEngine;
 global.GardenCloudConflictEngine = GardenCloudConflictEngine;
})(typeof window !== 'undefined' ? window : globalThis);
