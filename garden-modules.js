window.GardenAudio = (() => {
  let ctx = null;
  function context() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  return {
    unlock() {
      try { context(); } catch {}
    },
    chime(enabled = true) {
      if (!enabled) return;
      try {
        const c = context();
        if (!c) return;
        const now = c.currentTime;
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.14);
          gain.gain.setValueAtTime(0.0001, now + i * 0.14);
          gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.14 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.14 + 0.55);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(now + i * 0.14);
          osc.stop(now + i * 0.14 + 0.6);
        });
      } catch {}
    },
    nudge(enabled = true) {
      if (!enabled) return;
      try {
        if (navigator.vibrate) navigator.vibrate([150, 90, 150]);
        const c = context();
        if (!c) return;
        const now = c.currentTime;
        [587.33, 783.99, 987.77, 783.99].forEach((freq, i) => {
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.16);
          gain.gain.setValueAtTime(0.0001, now + i * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.16 + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.42);
          osc.connect(gain);
          gain.connect(c.destination);
          osc.start(now + i * 0.16);
          osc.stop(now + i * 0.16 + 0.46);
        });
      } catch {}
    }
  };
})();

window.GardenTheme = {
  themes: {
    rose: { tr: 'Pembe Bahçe', en: 'Rose Garden', swatch: '#c43c78' },
    sage: { tr: 'Adaçayı Ormanı', en: 'Sage Forest', swatch: '#2e6b52' },
    ocean: { tr: 'Okyanus Esintisi', en: 'Ocean Breeze', swatch: '#255d8a' },
    sand: { tr: 'Sıcak Kum', en: 'Warm Sand', swatch: '#8c5230' }
  },
  sky(won, themeName = 'rose') {
    if (won) return { top: '#ffcedc', mid: '#ffe2ed', bottom: '#fff6ce', stars: true, moon: false, fireflies: true };
    const hour = Number(new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false }));
    if (hour >= 21 || hour < 6) return { top: '#3f3466', mid: '#7d6396', bottom: '#e7b8cf', stars: true, moon: true, fireflies: true };
    if (hour >= 17) return { top: '#c48cb8', mid: '#f4b7c9', bottom: '#ffe7be', stars: true, moon: false, fireflies: true };
    if (themeName === 'sage') return { top: '#bde3d0', mid: '#e2f5ea', bottom: '#fff9df', stars: false, moon: false, fireflies: false };
    if (themeName === 'ocean') return { top: '#a9d5f7', mid: '#dff0fc', bottom: '#fff9e6', stars: false, moon: false, fireflies: false };
    if (themeName === 'sand') return { top: '#f5d2b0', mid: '#fcedd8', bottom: '#fff8eb', stars: false, moon: false, fireflies: false };
    if (hour >= 11) return { top: '#bfe0ff', mid: '#e8effc', bottom: '#fff6d8', stars: false, moon: false, fireflies: false };
    return { top: '#d8d0ff', mid: '#ffe2ed', bottom: '#fff6ce', stars: true, moon: false, fireflies: false };
  }
};

window.GardenSRS = {
  intervals: [1, 3, 7, 14, 30],
  nextDays(streak) {
    const idx = Math.max(0, Math.min(this.intervals.length - 1, streak));
    return this.intervals[idx];
  }
};

window.GardenStats = {
  compute({ days, all, tools, plans, entries, rows, complete, today, offset, findTaskStatus }) {
    let tasksDone = 0;
    const activeDates = new Set();
    days.forEach((d, i) => {
      const done = all[i]?.done || [];
      const count = done.filter((j) => j > 0).length;
      if (count > 0 || done.includes(0)) activeDates.add(d.date);
      tasksDone += count;
    });
    let streak = 0;
    let cursor = activeDates.has(today) ? today : offset(today, -1);
    while (activeDates.has(cursor) && streak < 3660) {
      streak++;
      cursor = offset(cursor, -1);
    }
    const books = plans.filter((p) => p.book).map((p) => {
      const list = entries(p);
      let done = 0;
      list.forEach((item) => {
        if (typeof findTaskStatus === 'function') {
          if (findTaskStatus(item.date, item.id, item.legacyId, item.legacyDateId, { fromReplan: !!item.fromReplan, detail: item.detail }).done) done++;
          return;
        }
        const j = rows(item.date).findIndex((r) => r.id === item.id);
        if (j >= 0 && complete(item.date, j, item)) done++;
      });
      const pct = list.length ? Math.round((done * 100) / list.length) : 0;
      return { name: p.name, done, total: list.length, pct };
    });
    return { streak, tasksDone, focusMinutes: Math.round(tools.focusMinutes || 0), books };
  }
};

window.GardenLevels = {
  ranks: [
    [1, 'Tohum', 'Seedling'],
    [3, 'Filiz', 'Sprout'],
    [5, 'Tomurcuk', 'Bud'],
    [8, 'Çiçek', 'Blossom'],
    [12, 'Buket', 'Bouquet'],
    [17, 'Bahçe Ustası', 'Garden Master']
  ],
  title(level, lang = 'tr') {
    let label = this.ranks[0][lang === 'en' ? 2 : 1];
    for (const [min, tr, en] of this.ranks) {
      if (level >= min) label = lang === 'en' ? en : tr;
    }
    return label;
  }
};

window.GardenPets = {
  list: [
    { id: 'cat', icon: '🐈', tr: 'Kedi', en: 'Cat' },
    { id: 'bunny', icon: '🐇', tr: 'Tavşan', en: 'Bunny' },
    { id: 'fox', icon: '🦊', tr: 'Tilki', en: 'Fox' },
    { id: 'panda', icon: '🐼', tr: 'Panda', en: 'Panda' }
  ],
  props: [
    { id: 'tea', icon: '🍵', tr: 'Sıcak çay', en: 'Warm tea', cost: 0 },
    { id: 'milk', icon: '🍓', tr: 'Çilekli süt', en: 'Berry milk', cost: 30 },
    { id: 'cap', icon: '🧢', tr: 'Uyku şapkası', en: 'Cozy cap', cost: 50 },
    { id: 'glasses', icon: '👓', tr: 'Odak gözlüğü', en: 'Study glasses', cost: 80 },
    { id: 'books', icon: '📚', tr: 'Mini kitaplık', en: 'Book stack', cost: 150 }
  ]
};

window.GardenCat = {
  lines: {
    tr: [
      'Bugün küçük bir adım bile bahçeni büyütür 🌷',
      'Yanındayım! 2 dakikalık bir başlangıç yeter 🎀',
      'Su içmeyi ve omuzlarını gevşetmeyi unutma 💧',
      'Her yanlış soru seni hedefe bir adım daha yaklaştırır ✨',
      'Minderde yerin hazır, kendi hızında devam et 🌱'
    ],
    en: [
      'Even one tiny step grows your garden today 🌷',
      'I’m right here! A 2-minute start is plenty 🎀',
      'Remember to sip water and relax your shoulders 💧',
      'Every missed question brings you one step closer ✨',
      'Take your time—keep going at your own pace 🌱'
    ]
  },
  pick(i, lang = 'tr', pet = 'cat') {
    const list = this.lines[lang === 'en' ? 'en' : 'tr'];
    const p = GardenPets.list.find((x) => x.id === pet) || GardenPets.list[0];
    return p.icon + ' ' + list[i % list.length];
  }
};

window.GardenMicro = {
  steps(taskName = '', lang = 'tr') {
    const routine = /dans|esneme|calisthenics|stretch|dance/i.test(taskName);
    if (lang === 'en') {
      return routine
        ? ['Put on comfy clothes / clear a spot', 'Do just the first 30 seconds', 'Finish at your own pace']
        : ['Open the book or workspace', 'Try just the first 2 questions / lines', 'Keep going for 5–10 minutes'];
    }
    return routine
      ? ['Rahat bir alan aç ve hazırlan', 'Sadece ilk 30 saniyeyi dene', 'Kendi hızında tamamla']
      : ['Kitabı veya çalışma alanını aç', 'Sadece ilk 2 soruya / satıra bak', '5–10 dakika devam et'];
  }
};

window.GardenDopamine = {
  defaults: {
    tr: ['1 şarkıda dans et 🎵', 'Bir bardak su veya çay al 🍵', 'Pencereden 2 dk nefes al 🌿', 'Omuzlarını ve boynunu esnet 🙆'],
    en: ['Dance to 1 song 🎵', 'Grab water or warm tea 🍵', 'Take a 2-min fresh air breath 🌿', 'Stretch your shoulders & neck 🙆']
  }
};

window.GardenEnergy = {
  pick(level, remaining, hasFirstStep) {
    if (level === 'low') return hasFirstStep ? 0 : (remaining.find((r) => r.kind !== 'Kitap') || remaining[0])?.j ?? -1;
    if (level === 'medium') return (remaining.find((r) => r.question || r.kind !== 'Kitap') || remaining[0])?.j ?? -1;
    return (remaining.find((r) => r.kind === 'Kitap') || remaining[0])?.j ?? -1;
  }
};


window.GardenSoundscape = (() => {
  let ctx = null, srcNode = null, gainNode = null, lfoNode = null, current = '', vol = 0.35;
  function ensureCtx() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function stopNodes() {
    try { srcNode?.stop(); } catch {}
    try { lfoNode?.stop(); } catch {}
    try { srcNode?.disconnect(); } catch {}
    try { gainNode?.disconnect(); } catch {}
    srcNode = null; gainNode = null; lfoNode = null; current = '';
  }
  function start(id) {
    stopNodes();
    const c = ensureCtx();
    if (!c) return '';
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (id === 'fire') {
        last = (last + 0.04 * white) / 1.04;
        const crackle = Math.random() < 0.0012 ? (Math.random() - 0.5) * 0.65 : 0;
        data[i] = Math.max(-1, Math.min(1, last * 2.8 + crackle));
      } else if (id === 'cafe') {
        last = (last + 0.025 * white) / 1.025;
        data[i] = Math.max(-1, Math.min(1, last * 3.1));
      } else {
        last = (last + 0.06 * white) / 1.06;
        data[i] = Math.max(-1, Math.min(1, last * 2.2));
      }
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = c.createBiquadFilter();
    if (id === 'rain') { filter.type = 'bandpass'; filter.frequency.value = 950; filter.Q.value = 0.45; }
    else if (id === 'cafe') { filter.type = 'lowpass'; filter.frequency.value = 480; }
    else if (id === 'fire') { filter.type = 'lowpass'; filter.frequency.value = 680; }
    else { filter.type = 'bandpass'; filter.frequency.value = 540; filter.Q.value = 0.9; }
    const master = c.createGain();
    master.gain.value = vol;
    if (id === 'forest' || id === 'rain') {
      const lfo = c.createOscillator();
      const lfoGain = c.createGain();
      lfo.frequency.value = id === 'forest' ? 0.14 : 0.22;
      lfoGain.gain.value = vol * 0.25;
      lfo.connect(lfoGain);
      lfoGain.connect(master.gain);
      lfo.start();
      lfoNode = lfo;
    }
    src.connect(filter);
    filter.connect(master);
    master.connect(c.destination);
    src.start();
    srcNode = src;
    gainNode = master;
    current = id;
    return id;
  }
  return {
    list: [
      { id: 'rain', icon: '🌧️', tr: 'Yağmur', en: 'Rain' },
      { id: 'cafe', icon: '☕', tr: 'Kafe', en: 'Café' },
      { id: 'fire', icon: '🔥', tr: 'Şömine', en: 'Fireplace' },
      { id: 'forest', icon: '🍃', tr: 'Orman', en: 'Forest' }
    ],
    toggle(id) {
      if (current === id) { stopNodes(); return ''; }
      return start(id);
    },
    stop() { stopNodes(); },
    setVolume(v) {
      vol = Math.max(0.05, Math.min(0.9, Number(v) || 0.35));
      if (gainNode && ctx) gainNode.gain.setTargetAtTime(vol, ctx.currentTime, 0.05);
    },
    active() { return current; },
    volume() { return vol; }
  };
})();

window.GardenWeekly = {
  compute({ days, all, tools, cards, questions, today, offset }) {
    const weekDates = new Set();
    for (let i = 0; i < 7; i++) weekDates.add(offset(today, -i));
    let weekTasksDone = 0;
    let activeWeekDays = 0;
    days.forEach((d, idx) => {
      if (!weekDates.has(d.date)) return;
      const count = (all[idx]?.done || []).filter((j) => j > 0).length;
      if (count > 0) activeWeekDays++;
      weekTasksDone += count;
    });
    const dueCards = (cards || []).filter((c) => !c.nextDue || c.nextDue <= today).length;
    const dueQuestions = (questions || []).filter((q) => !q.solved && (!q.due || q.due <= today)).length;
    return {
      weekTasksDone,
      activeWeekDays,
      dueCards,
      dueQuestions,
      focusMinutes: Math.round(tools?.focusMinutes || 0)
    };
  }
};


window.GardenCloud = (() => {
  const ALPHA_BUILD_LOCK = false;
  const URL = 'https://mfwbdygwalmrsgcalfqi.supabase.co';
  const KEY = 'sb_publishable_oV6UvMyvId4_sae53eJhuQ_wI0LSWgQ';
  const SESS_KEY = 'fiyonk-sb-session-v1';

  function isAlphaWriteBlocked() {
    if (ALPHA_BUILD_LOCK) return true;
    const m = typeof window !== 'undefined' ? window.FIYONK_BUILD_META : null;
    return !!(m && (m.channel === 'alpha-preview' || m.channel === 'rc-preview' || m.productionDeployAllowed === false));
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  function setSession(s) {
    try {
      if (s && s.access_token) localStorage.setItem(SESS_KEY, JSON.stringify(s));
      else localStorage.removeItem(SESS_KEY);
    } catch {}
  }
  async function req(path, opts = {}) {
    const method = String((opts && opts.method) || 'GET').toUpperCase();
    if (isAlphaWriteBlocked() && method !== 'GET' && method !== 'HEAD') {
      return {
        ok: false,
        status: 403,
        blocked: true,
        errorCode: 'ALPHA_CLOUD_WRITE_DISABLED',
        async json() { return { ok: false, errorCode: 'ALPHA_CLOUD_WRITE_DISABLED', msg: 'Alpha ortamında üretim bulut yazma işlemleri devre dışıdır.' }; },
        async text() { return 'ALPHA_CLOUD_WRITE_DISABLED'; }
      };
    }
    const sess = getSession();
    const token = opts.auth === false ? KEY : (sess?.access_token || KEY);
    const headers = {
      apikey: KEY,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...(opts.headers || {})
    };
    let res = await fetch(URL + path, { ...opts, headers });
    if (res.status === 401 && sess?.refresh_token && !opts._retried && opts.auth !== false) {
      if (isAlphaWriteBlocked()) {
        return res;
      }
      const ref = await fetch(URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: sess.refresh_token })
      });
      if (ref.ok) {
        const next = await ref.json();
        setSession(next);
        return req(path, { ...opts, _retried: true });
      }
      setSession(null);
    }
    return res;
  }
  return { url: URL, key: KEY, sessionKey: SESS_KEY, isAlphaWriteBlocked, getSession, setSession, req };
})();

window.GardenAccounts = (() => {
  const LIST_KEY = 'fiyonk-accounts-v1';
  const CUR_KEY = 'fiyonk-current-account-v1';
  const STATE_PRE = 'fiyonk-state-';
  let syncTimer = null;

  function readList() {
    try {
      const raw = localStorage.getItem(LIST_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeList(list) {
    try { localStorage.setItem(LIST_KEY, JSON.stringify(list)); } catch {}
  }
  function upsertLocalAccount(acct) {
    const list = readList().filter(a => a.id !== acct.id && a.username !== acct.username);
    list.push(acct);
    writeList(list);
  }
  function normUser(raw) {
    return String(raw || '').trim().toLowerCase().replace(/^@+/, '');
  }
  function parseContact(raw) {
    const v = String(raw || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { ok: true, type: 'email', norm: v.toLowerCase(), display: v };
    const digits = v.replace(/[\s()+-]/g, '');
    if (/^\d{7,15}$/.test(digits)) return { ok: true, type: 'phone', norm: digits, display: v };
    return { ok: false };
  }
  function authEmailFor(c) {
    return c.type === 'email' ? c.norm : ('p_' + c.norm + '@fiyonk.app');
  }

  let pendingSync = null;
  function setLocalMeta(id, iso) {
    try { localStorage.setItem(STATE_PRE + 'meta_' + id, String(iso || new Date().toISOString())); } catch {}
  }
  function getLocalMeta(id) {
    try { return localStorage.getItem(STATE_PRE + 'meta_' + id) || ''; } catch { return ''; }
  }
  function stateProgressScore(s) {
    if (!s || typeof s !== 'object') return 0;
    let done = 0, gifts = 0;
    if (s.progress && typeof s.progress === 'object') {
      for (const d of Object.values(s.progress)) {
        if (Array.isArray(d?.done)) done += d.done.length;
        if (d?.gift) gifts += 1;
      }
    }
    const earned = Array.isArray(s.tools?.earned) ? s.tools.earned.length : 0;
    const plans = Array.isArray(s.planner?.plans) ? s.planner.plans.length : 0;
    return done * 10 + gifts * 20 + earned * 5 + plans;
  }
  async function syncStateNow(id, stateObj, keepalive) {
    if (!id || !stateObj || !window.GardenCloud) return false;
    if (typeof window.GardenCloud.isAlphaWriteBlocked === 'function' && window.GardenCloud.isAlphaWriteBlocked()) {
      pendingSync = null;
      return false;
    }
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || sess.user?.id !== id) return false;
    const nowIso = new Date().toISOString();
    const emitSync = (st) => {
      try {
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          window.dispatchEvent(new CustomEvent('fiyonk:cloud-sync', { detail: { state: st, at: nowIso } }));
        }
      } catch {}
    };
    emitSync('syncing');
    try {
      const res = await GardenCloud.req('/rest/v1/garden_states?on_conflict=user_id', {
        method: 'POST',
        keepalive: !!keepalive,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, state: stateObj, updated_at: nowIso })
      });
      if (res.ok) { setLocalMeta(id, nowIso); pendingSync = null; emitSync('synced'); }
      else { emitSync('offline'); }
      return res.ok;
    } catch { emitSync('offline'); return false; }
  }
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    const flushPending = () => {
      if (pendingSync) {
        const p = pendingSync; pendingSync = null; clearTimeout(syncTimer);
        syncStateNow(p.id, p.state, true);
      }
    };
    window.addEventListener('pagehide', flushPending);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flushPending(); });
  }

  return {
    normUser,
    parseContact,
    mask(contact, type) {
      if (!contact) return '';
      if (type === 'email') {
        const [u, d] = contact.split('@');
        return (u.slice(0, 2) || '*') + '***@' + (d || '');
      }
      const clean = String(contact).replace(/\s+/g, '');
      return clean.length > 4 ? '***' + clean.slice(-4) : clean;
    },
    list() {
      return readList().map(({ id, username, contact, contactType, createdAt }) => ({ id, username, contact, contactType, createdAt }));
    },
    currentId() {
      try { return localStorage.getItem(CUR_KEY) || ''; } catch { return ''; }
    },
    current() {
      const id = this.currentId();
      if (!id) return null;
      return this.list().find(a => a.id === id) || null;
    },
    saveState(id, stateObj, skipCloud) {
      if (!id || !stateObj) return;
      try { localStorage.setItem(STATE_PRE + id, JSON.stringify(stateObj)); } catch {}
      setLocalMeta(id, new Date().toISOString());
      if (skipCloud) return;
      pendingSync = { id, state: stateObj };
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => { syncStateNow(id, stateObj); }, 800);
    },
    syncStateNow,
    stateProgressScore,
    getLocalMeta,
    setLocalMeta,
    loadState(id) {
      if (!id) return null;
      try {
        const raw = localStorage.getItem(STATE_PRE + id);
        return raw ? JSON.parse(raw) : null;
      } catch { return null; }
    },
    async pullStateWithMeta(id) {
      const local = this.loadState(id);
      const localAt = getLocalMeta(id);
      if (!id || !window.GardenCloud || !GardenCloud.getSession()?.access_token) {
        return { state: local, updatedAt: localAt, fromCloud: false };
      }
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
        const res = await GardenCloud.req(
          '/rest/v1/garden_states?user_id=eq.' + encodeURIComponent(id) + '&select=state,updated_at',
          ctrl ? { signal: ctrl.signal } : {}
        );
        if (timer) clearTimeout(timer);
        if (res.ok) {
          const rows = await res.json();
          if (rows?.[0]?.state) {
            return { state: rows[0].state, updatedAt: rows[0].updated_at || '', fromCloud: true };
          }
        }
      } catch {}
      return { state: local, updatedAt: localAt, fromCloud: false };
    },
    async pullState(id) {
      const r = await this.pullStateWithMeta(id);
      if (r.fromCloud && r.state) {
        try { localStorage.setItem(STATE_PRE + id, JSON.stringify(r.state)); } catch {}
        if (r.updatedAt) setLocalMeta(id, r.updatedAt);
      }
      return r.state;
    },
    async isUsernameAvailable(raw) {
      const u = normUser(raw);
      if (!/^[a-z0-9._-]{3,24}$/.test(u)) return false;
      try {
        const res = await GardenCloud.req('/rest/v1/rpc/is_username_available', {
          method: 'POST', auth: false, body: JSON.stringify({ u })
        });
        if (res.ok) {
          const val = await res.json();
          if (typeof val === 'boolean') return val;
        }
      } catch {}
      return !readList().some(a => a.username === u);
    },
    async register({ username, contact, password, initialState }) {
      const u = normUser(username);
      if (!/^[a-z0-9._-]{3,24}$/.test(u)) return { ok: false, error: 'badUser' };
      const c = parseContact(contact);
      if (!c.ok) return { ok: false, error: 'badContact' };
      if (!password || String(password).length < 6) return { ok: false, error: 'badPass' };

      try {
        const avail = await this.isUsernameAvailable(u);
        if (!avail) return { ok: false, error: 'dupUser' };

        const authEmail = authEmailFor(c);
        const sRes = await GardenCloud.req('/auth/v1/signup', {
          method: 'POST', auth: false,
          body: JSON.stringify({ email: authEmail, password: String(password), data: { username: u } })
        });
        const sData = await sRes.json().catch(() => ({}));
        if (!sRes.ok) {
          const msg = String(sData.msg || sData.error_description || sData.message || '').toLowerCase();
          if (msg.includes('already') || msg.includes('exists') || msg.includes('registered')) return { ok: false, error: 'dupContact' };
          return { ok: false, error: 'network' };
        }
        if (!sData.access_token || !sData.user?.id) {
          return { ok: false, error: 'confirmEmail' };
        }
        GardenCloud.setSession(sData);
        const id = sData.user.id;
        const pRes = await GardenCloud.req('/rest/v1/profiles', {
          method: 'POST',
          headers: { Prefer: 'return=minimal' },
          body: JSON.stringify({ id, username: u, contact: c.display, contact_type: c.type, auth_email: authEmail })
        });
        if (!pRes.ok) {
          const pTxt = await pRes.text().catch(() => '');
          if (pTxt.includes('23505') || pTxt.toLowerCase().includes('unique')) return { ok: false, error: 'dupUser' };
        }
        const acct = { id, username: u, contact: c.display, contactType: c.type, createdAt: new Date().toISOString() };
        upsertLocalAccount(acct);
        if (initialState) {
          try { localStorage.setItem(STATE_PRE + id, JSON.stringify(initialState)); } catch {}
          await syncStateNow(id, initialState);
        }
        try { localStorage.setItem(CUR_KEY, id); } catch {}
        return { ok: true, account: acct };
      } catch {
        return { ok: false, error: 'network' };
      }
    },
    async login({ identifier, password }) {
      const raw = String(identifier || '').trim();
      if (!raw || !password) return { ok: false, error: 'notFound' };
      try {
        let authEmail = '';
        const lRes = await GardenCloud.req('/rest/v1/rpc/lookup_login_email', {
          method: 'POST', auth: false, body: JSON.stringify({ identifier: raw })
        });
        if (lRes.ok) {
          const foundEmail = await lRes.json();
          if (typeof foundEmail === 'string' && foundEmail) authEmail = foundEmail;
        }
        if (!authEmail) {
          const c = parseContact(raw);
          if (c.ok) authEmail = authEmailFor(c);
          else return { ok: false, error: 'notFound' };
        }
        const tRes = await GardenCloud.req('/auth/v1/token?grant_type=password', {
          method: 'POST', auth: false,
          body: JSON.stringify({ email: authEmail, password: String(password) })
        });
        const tData = await tRes.json().catch(() => ({}));
        if (!tRes.ok || !tData.access_token || !tData.user?.id) {
          const msg = String(tData.error_description || tData.msg || '').toLowerCase();
          if (msg.includes('confirm')) return { ok: false, error: 'confirmEmail' };
          return { ok: false, error: 'wrongPass' };
        }
        GardenCloud.setSession(tData);
        const id = tData.user.id;
        let acct = { id, username: normUser(tData.user.user_metadata?.username || raw), contact: tData.user.email || raw, contactType: 'email', createdAt: new Date().toISOString() };
        const prRes = await GardenCloud.req('/rest/v1/profiles?id=eq.' + encodeURIComponent(id) + '&select=username,contact,contact_type,created_at');
        if (prRes.ok) {
          const rows = await prRes.json();
          if (rows?.[0]) {
            acct = { id, username: rows[0].username, contact: rows[0].contact, contactType: rows[0].contact_type, createdAt: rows[0].created_at };
          }
        }
        upsertLocalAccount(acct);
        try { localStorage.setItem(CUR_KEY, id); } catch {}
        const state = await this.pullState(id);
        return { ok: true, account: acct, state };
      } catch {
        return { ok: false, error: 'network' };
      }
    },
    logout() {
      try { localStorage.removeItem(CUR_KEY); } catch {}
      if (window.GardenCloud) GardenCloud.setSession(null);
    }
  };
})();

window.GardenFeedback = (() => {
  const KEY = 'fiyonk-feedback-v1';
  const REPO_ISSUES = 'https://github.com/zeygy/bow/issues/new';
  const ENDPOINT = 'supabase';

  function list() {
    try {
      const raw = localStorage.getItem(KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function saveLocal(entry) {
    const arr = list();
    arr.unshift({ ...entry, at: new Date().toISOString() });
    try { localStorage.setItem(KEY, JSON.stringify(arr.slice(0, 20))); } catch {}
    return arr;
  }
  function formatBody({ category, message, meta }) {
    const tag = category === 'bug' ? '[Hata / Bug]' : category === 'idea' ? '[Yeni Fikir / Idea]' : '[İstek & Şikayet]';
    return `${tag}\n\n${String(message || '').trim()}\n\n---\n${meta || ''}`;
  }
  function buildIssueUrl({ category, title, message, meta }) {
    const prefix = category === 'bug' ? '[Hata] ' : category === 'idea' ? '[Fikir] ' : '[İstek] ';
    const fullTitle = prefix + String(title || '').trim();
    const body = formatBody({ category, message, meta });
    return `${REPO_ISSUES}?title=${encodeURIComponent(fullTitle)}&body=${encodeURIComponent(body)}`;
  }
  async function sendDirect({ category, title, message, meta }) {
    if (!window.GardenCloud) return { ok: false, reason: 'no_endpoint' };
    if (typeof window.GardenCloud.isAlphaWriteBlocked === 'function' && window.GardenCloud.isAlphaWriteBlocked()) {
      return { ok: false, blocked: true, reason: 'alpha_cloud_write_disabled', errorCode: 'ALPHA_CLOUD_WRITE_DISABLED' };
    }
    const cur = window.GardenAccounts?.current();
    const sess = GardenCloud.getSession();
    try {
      const res = await GardenCloud.req('/rest/v1/feedback', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          user_id: sess?.user?.id || null,
          username: cur?.username || null,
          category,
          title: String(title || '').trim(),
          body: String(message || '').trim(),
          meta: String(meta || '')
        })
      });
      return { ok: res.ok };
    } catch {
      return { ok: false, reason: 'network' };
    }
  }
  return {
    endpoint: ENDPOINT,
    repoUrl: REPO_ISSUES,
    list,
    saveLocal,
    formatBody,
    buildIssueUrl,
    sendDirect
  };
})();


window.GardenSocial = (() => {
  async function updatePresence({ xp, pet, bow, focusUntil } = {}) {
    if (!window.GardenCloud) return false;
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || !sess.user?.id) return false;
    const payload = { updated_at: new Date().toISOString() };
    if (typeof xp === 'number') payload.xp = xp;
    if (pet) payload.pet = pet;
    if (bow) payload.bow = bow;
    if (focusUntil !== undefined) payload.focus_until = focusUntil;
    try {
      const res = await GardenCloud.req('/rest/v1/profiles?id=eq.' + encodeURIComponent(sess.user.id), {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify(payload)
      });
      return res.ok;
    } catch { return false; }
  }

  async function addFriend(rawUsername) {
    if (!window.GardenCloud) return { ok: false, error: 'noAuth' };
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || !sess.user?.id) return { ok: false, error: 'noAuth' };
    const u = String(rawUsername || '').trim().replace(/\u0130/g, 'i').replace(/I/g, 'i').toLowerCase().replace(/^@+/, '').replace(/\s+/g, '');
    if (!/^[a-z0-9._-]{3,24}$/.test(u)) return { ok: false, error: 'badUser' };
    try {
      const fRes = await GardenCloud.req('/rest/v1/rpc/find_user_by_username', {
        method: 'POST',
        body: JSON.stringify({ u })
      });
      if (!fRes.ok) return { ok: false, error: 'network' };
      const rows = await fRes.json();
      const target = rows?.[0];
      if (!target?.id) return { ok: false, error: 'notFound' };
      if (target.id === sess.user.id) return { ok: false, error: 'self' };

      const res = await GardenCloud.req('/rest/v1/friendships', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ user_id: sess.user.id, friend_id: target.id, status: 'pending' })
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        if (txt.includes('23505') || txt.toLowerCase().includes('unique')) return { ok: false, error: 'dup' };
        return { ok: false, error: 'network' };
      }
      return { ok: true, username: target.username };
    } catch {
      return { ok: false, error: 'network' };
    }
  }

  async function listFriends() {
    if (!window.GardenCloud) return [];
    const sess = GardenCloud.getSession();
    if (!sess?.access_token) return [];
    try {
      const res = await GardenCloud.req('/rest/v1/rpc/get_friends_summary', {
        method: 'POST',
        body: JSON.stringify({})
      });
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch { return []; }
  }

  async function respondRequest(friendshipId, accept) {
    if (!window.GardenCloud || !friendshipId) return false;
    try {
      const res = await GardenCloud.req('/rest/v1/friendships?id=eq.' + encodeURIComponent(friendshipId), {
        method: accept ? 'PATCH' : 'DELETE',
        headers: { Prefer: 'return=minimal' },
        body: accept ? JSON.stringify({ status: 'accepted' }) : undefined
      });
      return res.ok;
    } catch { return false; }
  }

  async function sendGift(toUserId, gift, note = '') {
    if (!window.GardenCloud || !toUserId) return false;
    const sess = GardenCloud.getSession();
    const cur = window.GardenAccounts?.current();
    if (!sess?.access_token || !sess.user?.id) return false;
    try {
      const res = await GardenCloud.req('/rest/v1/garden_gifts', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          from_user_id: sess.user.id,
          to_user_id: toUserId,
          from_username: cur?.username || 'friend',
          gift,
          note: String(note || '').slice(0, 120)
        })
      });
      return res.ok;
    } catch { return false; }
  }

  async function listGifts() {
    if (!window.GardenCloud) return [];
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || !sess.user?.id) return [];
    try {
      const res = await GardenCloud.req(
        '/rest/v1/garden_gifts?to_user_id=eq.' + encodeURIComponent(sess.user.id) + '&order=created_at.desc&limit=15'
      );
      if (!res.ok) return [];
      const rows = await res.json();
      return Array.isArray(rows) ? rows : [];
    } catch { return []; }
  }

  async function markGiftsSeen() {
    if (!window.GardenCloud) return false;
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || !sess.user?.id) return false;
    try {
      const res = await GardenCloud.req(
        '/rest/v1/garden_gifts?to_user_id=eq.' + encodeURIComponent(sess.user.id) + '&seen=eq.false',
        { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ seen: true }) }
      );
      return res.ok;
    } catch { return false; }
  }

  return { updatePresence, addFriend, listFriends, respondRequest, sendGift, listGifts, markGiftsSeen };
})();


window.GardenDecor = {
  items: [
    { id: 'lights', icon: '✨', tr: 'Peri Işıkları', en: 'Fairy Lights', cost: 0 },
    { id: 'picnic', icon: '🧺', tr: 'Piknik Örtüsü', en: 'Picnic Blanket', cost: 0 },
    { id: 'mushrooms', icon: '🍄', tr: 'Peri Mantarları', en: 'Fairy Mushrooms', cost: 0 },
    { id: 'butterflies', icon: '🦋', tr: 'Kelebek Sürüsü', en: 'Butterflies', cost: 15 },
    { id: 'pond', icon: '🪷', tr: 'Minik Gölet', en: 'Mini Pond', cost: 30 },
    { id: 'fountain', icon: '⛲', tr: 'Taş Çeşme', en: 'Stone Fountain', cost: 45 },
    { id: 'rainbow', icon: '🌈', tr: 'Gökkuşağı', en: 'Rainbow', cost: 60 },
    { id: 'windchime', icon: '🎐', tr: 'Rüzgar Çanı', en: 'Wind Chime', cost: 75 },
    { id: 'lantern', icon: '🏮', tr: 'Bahçe Feneri', en: 'Garden Lantern', cost: 90 },
    { id: 'greenhouse', icon: '🏡', tr: 'Mini Sera', en: 'Mini Greenhouse', cost: 110 }
  ],
  weather: [
    { id: 'none', icon: '☀️', tr: 'Sakin', en: 'Clear', cost: 0 },
    { id: 'sakura', icon: '🌸', tr: 'Kiraz Çiçeği', en: 'Sakura Petals', cost: 0 },
    { id: 'autumn', icon: '🍂', tr: 'Sonbahar Yaprakları', en: 'Autumn Leaves', cost: 20 },
    { id: 'fireflies', icon: '🪲', tr: 'Ateş Böcekleri', en: 'Fireflies', cost: 40 },
    { id: 'shooting_stars', icon: '⭐', tr: 'Kayan Yıldızlar', en: 'Shooting Stars', cost: 65 },
    { id: 'snow', icon: '❄️', tr: 'Kar Taneleri', en: 'Snowflakes', cost: 80 }
  ],
  wear: [
    { id: 'none', icon: '🐾', tr: 'Sade', en: 'None', cost: 0 },
    { id: 'headphones', icon: '🎧', tr: 'Kulaklık', en: 'Headphones', cost: 0 },
    { id: 'scarf', icon: '🧣', tr: 'Örgü Atkı', en: 'Cozy Scarf', cost: 10 },
    { id: 'flower_crown', icon: '🌼', tr: 'Çiçek Tacı', en: 'Flower Crown', cost: 25 },
    { id: 'beret', icon: '🎨', tr: 'Ressam Beresi', en: 'Art Beret', cost: 35 },
    { id: 'glasses', icon: '👓', tr: 'Yuvarlak Gözlük', en: 'Round Glasses', cost: 50 },
    { id: 'wizard_hat', icon: '🧙', tr: 'Yıldızlı Şapka', en: 'Starry Hat', cost: 70 },
    { id: 'sunglasses', icon: '🕶️', tr: 'Güneş Gözlüğü', en: 'Sunglasses', cost: 95 },
    { id: 'crown', icon: '👑', tr: 'Mini Taç', en: 'Mini Crown', cost: 120 }
  ]
};

window.GardenCapsule = (() => {
  const pool = [
    { id: 'daisy_bow', rarity: 'common', icon: '🌼', tr: 'Papatya Fiyongu', en: 'Daisy Bow' },
    { id: 'berry_ribbon', rarity: 'common', icon: '🍓', tr: 'Çilekli Kurdele', en: 'Berry Ribbon' },
    { id: 'lavender_bunch', rarity: 'common', icon: '🪻', tr: 'Lavanta Demeti', en: 'Lavender Bunch' },
    { id: 'warm_cocoa', rarity: 'common', icon: '☕', tr: 'Sıcak Kakao', en: 'Warm Cocoa' },
    { id: 'honey_biscuit', rarity: 'common', icon: '🍯', tr: 'Ballı Kurabiye', en: 'Honey Biscuit' },
    { id: 'clover_charm', rarity: 'common', icon: '🍀', tr: 'Şans Yoncası', en: 'Lucky Clover' },
    { id: 'stardust_bow', rarity: 'rare', icon: '🌟', tr: 'Yıldız Tozu Fiyongu', en: 'Stardust Bow' },
    { id: 'moon_tulip', rarity: 'rare', icon: '🌷', tr: 'Ay Işığı Lalesi', en: 'Moonlight Tulip' },
    { id: 'rainbow_clip', rarity: 'rare', icon: '🌈', tr: 'Gökkuşağı Tokası', en: 'Rainbow Clip' },
    { id: 'velvet_bow', rarity: 'rare', icon: '🎀', tr: 'Kadife Kurdele', en: 'Velvet Ribbon' },
    { id: 'pearl_teacup', rarity: 'rare', icon: '🫖', tr: 'İnci Demlik', en: 'Pearl Teapot' },
    { id: 'cloud_pillow', rarity: 'rare', icon: '☁️', tr: 'Bulut Yastığı', en: 'Cloud Pillow' },
    { id: 'crystal_butterfly', rarity: 'legendary', icon: '🦋', tr: 'Kristal Kelebek', en: 'Crystal Butterfly' },
    { id: 'golden_sakura', rarity: 'legendary', icon: '🌸', tr: 'Altın Kiraz Çiçeği', en: 'Golden Sakura' },
    { id: 'galaxy_crown', rarity: 'legendary', icon: '👑', tr: 'Samanyolu Tacı', en: 'Galaxy Crown' },
    { id: 'emerald_bouquet', rarity: 'legendary', icon: '💐', tr: 'Zümrüt Buket', en: 'Emerald Bouquet' },
    { id: 'prism_lantern', rarity: 'legendary', icon: '🏮', tr: 'Prizma Feneri', en: 'Prism Lantern' },
    { id: 'aurora_ribbon', rarity: 'mythic', icon: '✨', tr: 'Kutup Işığı Kurdelesi', en: 'Aurora Ribbon' },
    { id: 'celestial_rose', rarity: 'mythic', icon: '🌹', tr: 'Göksel Gül', en: 'Celestial Rose' },
    { id: 'diamond_bow', rarity: 'mythic', icon: '💎', tr: 'Elmas Fiyonk', en: 'Diamond Bow' },
    { id: 'matcha_latte', rarity: 'common', icon: '🍵', tr: 'Matcha Latte', en: 'Matcha Latte' },
    { id: 'strawberry_cake', rarity: 'common', icon: '🍰', tr: 'Çilekli Pasta', en: 'Berry Shortcake' },
    { id: 'pastel_notebook', rarity: 'common', icon: '📓', tr: 'Pastel Defter', en: 'Pastel Notebook' },
    { id: 'peach_macaron', rarity: 'common', icon: '🧁', tr: 'Şeftali Makaron', en: 'Peach Macaron' },
    { id: 'music_box', rarity: 'rare', icon: '🎶', tr: 'Müzik Kutusu', en: 'Music Box' },
    { id: 'plush_bunny', rarity: 'rare', icon: '🐰', tr: 'Pelüş Tavşan', en: 'Plush Bunny' },
    { id: 'glass_hourglass', rarity: 'rare', icon: '⏳', tr: 'Kristal Kum Saati', en: 'Crystal Hourglass' },
    { id: 'cat_mug', rarity: 'rare', icon: '🐾', tr: 'Pati Kupa', en: 'Paw Mug' },
    { id: 'star_snowglobe', rarity: 'legendary', icon: '🔮', tr: 'Yıldız Kar Küresi', en: 'Star Snowglobe' },
    { id: 'moon_harp', rarity: 'legendary', icon: '🎻', tr: 'Ay Arpı', en: 'Moon Harp' },
    { id: 'cherry_parasol', rarity: 'legendary', icon: '⛱️', tr: 'Kiraz Şemsiyesi', en: 'Sakura Parasol' },
    { id: 'magic_fountain_pen', rarity: 'legendary', icon: '🖋️', tr: 'Sihirli Dolma Kalem', en: 'Magic Fountain Pen' },
    { id: 'shooting_star_crown', rarity: 'mythic', icon: '🌠', tr: 'Kayan Yıldız Tacı', en: 'Shooting Star Crown' },
    { id: 'phoenix_feather', rarity: 'mythic', icon: '🪶', tr: 'Anka Tüyü', en: 'Phoenix Feather' },
    { id: 'celestial_music_globe', rarity: 'mythic', icon: '🪐', tr: 'Gezegen Küresi', en: 'Celestial Orrery' },
    { id: 'eternal_bloom', rarity: 'mythic', icon: '🪷', tr: 'Sonsuz Nilüfer', en: 'Eternal Lotus' }
  ];
  function roll(ownedMap) {
    const r = Math.random();
    const tier = r < 0.06 ? 'mythic' : r < 0.20 ? 'legendary' : r < 0.54 ? 'rare' : 'common';
    const subset = pool.filter(p => p.rarity === tier);
    const unowned = ownedMap ? subset.filter(p => !ownedMap[p.id]) : [];
    const pickPool = (unowned.length && Math.random() < 0.72) ? unowned : subset;
    return pickPool[Math.floor(Math.random() * pickPool.length)];
  }
  function creditsFor(xp, used, bonus) {
    return Math.max(0, 1 + (bonus || 0) + Math.floor((xp || 0) / 25) - (used || 0));
  }
  return { pool, roll, creditsFor };
})();


window.GardenPetCare = {
  snacks: [
    { id: 'cookie', icon: '🍪', tr: 'Kurabiye', en: 'Cookie', boost: 12 },
    { id: 'milk', icon: '🍓', tr: 'Çilekli Süt', en: 'Berry Milk', boost: 15 },
    { id: 'fish', icon: '🐟', tr: 'Balık Kraker', en: 'Fish Cracker', boost: 14 }
  ],
  quotes: {
    tr: [
      'Mırrr… çok lezzetliydi! Bir görev daha hallederiz 🐾',
      'Harikasın, birlikte harika gidiyoruz 🎀',
      'Küçük adımlar büyük bahçeler büyütür 🌱',
      'Kafan karışırsa sadece 2 dakika başla, ben yanındayım ✨',
      'Bugün kendine nazik ol, yeterince çabalıyorsun 🌷'
    ],
    en: [
      'Purrr… so yummy! We can handle one more task 🐾',
      'You’re doing amazing, we’ve got this together 🎀',
      'Tiny steps grow the biggest gardens 🌱',
      'If stuck, just start for 2 minutes — I’m right here ✨',
      'Be gentle with yourself today, you’re doing great 🌷'
    ]
  }
};

window.GardenMusic = (() => {
  function parseEmbed(raw) {
    const s = String(raw || '').trim();
    if (!s) return null;
    try {
      const u = new URL(s.startsWith('http') ? s : 'https://' + s);
      const host = u.hostname.replace(/^www\./, '').toLowerCase();
      if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
        const list = u.searchParams.get('list');
        const v = u.searchParams.get('v');
        if (u.pathname === '/playlist' && list && /^[a-zA-Z0-9_-]{8,64}$/.test(list)) {
          return { provider: 'youtube', src: 'https://www.youtube.com/embed/videoseries?list=' + encodeURIComponent(list), height: 200 };
        }
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) {
          return { provider: 'youtube', src: 'https://www.youtube.com/embed/' + encodeURIComponent(v), height: 200 };
        }
        const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([a-zA-Z0-9_-]{11})/);
        if (m) return { provider: 'youtube', src: 'https://www.youtube.com/embed/' + encodeURIComponent(m[1]), height: 200 };
      }
      if (host === 'youtu.be') {
        const id = u.pathname.slice(1).split('/')[0];
        if (/^[a-zA-Z0-9_-]{11}$/.test(id)) {
          return { provider: 'youtube', src: 'https://www.youtube.com/embed/' + encodeURIComponent(id), height: 200 };
        }
      }
      if (host === 'open.spotify.com') {
        const m = u.pathname.match(/^\/(?:intl-[a-z]+\/)?(track|playlist|album)\/([a-zA-Z0-9]{10,40})/);
        if (m) {
          return { provider: 'spotify', src: 'https://open.spotify.com/embed/' + m[1] + '/' + m[2] + '?utm_source=generator', height: 152 };
        }
      }
      if (host === 'music.apple.com' || host === 'embed.music.apple.com' || host === 'beta.music.apple.com') {
        const m = u.pathname.match(/^\/(?:[a-z]{2}\/)?(playlist|album|song|station)\/[^\s"'<>]{2,220}$/i);
        if (m) {
          const kind = m[1].toLowerCase();
          const songId = u.searchParams.get('i');
          const qs = songId && /^\d{4,20}$/.test(songId) ? '?i=' + encodeURIComponent(songId) : '';
          const isSingle = kind === 'song' || !!qs;
          return {
            provider: 'apple',
            src: 'https://embed.music.apple.com' + u.pathname + qs,
            height: isSingle ? 175 : 350
          };
        }
      }
    } catch {}
    return null;
  }
  return { parseEmbed };
})();

window.GardenWardrobe = {
  presets: [
    { id: 'night_study', icon: '🌙', tr: 'Gece Çalışması', en: 'Night Study', theme: 'ocean', decor: ['lights', 'lantern'], weather: 'shooting_stars', wear: 'headphones' },
    { id: 'spring_picnic', icon: '🌸', tr: 'Bahar Pikniği', en: 'Spring Picnic', theme: 'blossom', decor: ['picnic', 'butterflies', 'rainbow'], weather: 'sakura', wear: 'flower_crown' },
    { id: 'exam_mode', icon: '🎯', tr: 'Sınav Modu', en: 'Exam Mode', theme: 'sand', decor: ['lights', 'mushrooms'], weather: 'none', wear: 'glasses' },
    { id: 'cozy_cafe', icon: '☕', tr: 'Kafe Köşesi', en: 'Cozy Cafe', theme: 'sand', decor: ['lights', 'windchime'], weather: 'autumn', wear: 'scarf' },
    { id: 'winter_tale', icon: '❄️', tr: 'Kış Masalı', en: 'Winter Tale', theme: 'ocean', decor: ['lights', 'lantern', 'greenhouse'], weather: 'snow', wear: 'scarf' },
    { id: 'rainbow_fest', icon: '🌈', tr: 'Gökkuşağı Festivali', en: 'Rainbow Fest', theme: 'blossom', decor: ['rainbow', 'butterflies', 'fountain'], weather: 'sakura', wear: 'sunglasses' },
    { id: 'royal_garden', icon: '👑', tr: 'Kraliyet Bahçesi', en: 'Royal Garden', theme: 'blossom', decor: ['fountain', 'pond', 'lights'], weather: 'fireflies', wear: 'crown' },
    { id: 'zen_forest', icon: '🌿', tr: 'Zen Ormanı', en: 'Zen Forest', theme: 'sage', decor: ['pond', 'mushrooms', 'windchime'], weather: 'fireflies', wear: 'beret' }
  ]
};

window.GardenI18n = {
  en: {
    appTitle: 'Bow Garden',
    tabs: { home: 'Today', plan: 'Plan', archive: 'Archive', time: 'Timer', cards: 'Cards', levels: 'Garden' },
    welcomeTitle: 'Bow Garden',
    welcomeDesc: 'Start by adding your first book, or restore your garden from a backup.',
    fresh: 'Create my garden',
    welcomeLoad: 'Load my backup',
    langLabel: '🌐 EN',
    saved: '✓ Saved',
    saving: 'Saving…',
    savePending: 'Save pending · Retry',
    backupTitle: 'Save & Backup',
    backupDesc: 'Your progress is saved on this device. When signed in, plans, tasks, routines, cards, and XP sync to the cloud; question and card photos stay only on this device. Download a backup to move everything including photos.',
    retrySave: 'Retry save',
    exportBtn: 'Download backup',
    importLabel: 'Restore from backup',
    backupBack: 'Back to Garden',
    calTitle: 'My Calendar',
    todayBtn: 'Today',
    views: { day: 'Day', week: 'Week', month: 'Month' },
    addBook: '＋ Book',
    addRoutine: '＋ Routine',
    myPlansTitle: 'My books & routines',
    archiveTitle: 'Question Archive',
    addMistake: '＋ Add question',
    scanQPhoto: 'Read text from photo',
    qSave: 'Save',
    clearQPhoto: 'Remove photo',
    dismissQ: 'Cancel',
    searchPlaceholder: 'Search subject, book or topic',
    timerTitle: '⏳ Focus Timer',
    watchTitle: '⏱ Stopwatch',
    zero: 'Reset',
    lap: 'Lap',
    clearWatch: 'Clear',
    cardsTitle: 'Flashcards',
    newCard: '＋ Add card',
    study: 'Shuffle & study',
    again: 'Hard cards',
    exit: 'End session',
    miss: 'Repeat',
    know: 'Got it ✓',
    statsTitle: 'Focus & Progress Summary',
    workshopTitle: 'Bow Workshop',
    customBowsTitle: 'My Custom Bow',
    bouquetsTitle: 'Weekly Bouquets',
    earnTitle: 'Earn XP',
    customizeTitle: 'Theme & Companion',
    gameMenuSummary: '🎀 Play in garden',
    calm: 'Calm focus',
    calmOff: 'Show all',
    lowEnergyOn: '🔋 Just 1 Thing: On',
    lowEnergyOff: '🔋 Just 1 Thing',
    motionOff: 'Reduce motion',
    motionOn: 'Enable motion',
    deal: '🎴 Which one first?',
    fog: '🌦️ Feeling foggy',
    bookmark: '🌱 Leave a sprout',
    bubbleOpen: '🫧 Quick thought',
    songOpen: '🎵 One-song sprint',
    swap: 'Pick another task ↻',
    reset: 'Reset timer',
    focusNote: 'Thought bubble',
    timeTools: 'Timer tools',
    winTitle: 'Today’s bow is yours!',
    backBtn: 'Back to my garden',
    oneUndo: 'Task completed · Undo ↩',
    petMore: '5 more minutes',
    petRest: 'Enough for today',
    streakLbl: 'Day streak',
    focusLbl: 'Focus time',
    tasksLbl: 'Tasks done',
    levelLeft: 'XP left',
    allBows: 'Every bow unlocked!',
    firstStep: 'First step',
    freeDay: 'Open day',
    freeHint: 'Add a book or routine from Calendar.',
    dayDone: 'DAY COMPLETE',
    dayDoneTitle: 'All done for today!',
    dayDoneHint: 'Your garden is in full bloom.',
    miniLabel: 'MINI START  ·  +1 ♥',
    nextLabel: 'NEXT TASK  ·  +1 ♥',
    firstStepTitle: 'Today’s first step',
    finishFirst: 'Did the first step  +1 ♥',
    finishTask: 'Finished task  +1 ♥',
    bowYours: 'Bow unlocked',
    giftReady: 'Gift ready!',
    heartsLeft: 'hearts left',
    openGift: '🎁 Open surprise',
    seeReward: 'See reward ',
    giftLocked: '🎁  Opens at 3 hearts',
    tasksSummary: 'Today’s tasks',
    collectionSummary: 'My bow collection',
    myPlanTag: 'My plan',
    dayOf: 'Day ',
    emptyDay: 'Free day',
    noPlans: 'Start by adding your first book or routine.',
    noQuestions: 'No questions archived yet.',
    bookPlanTitle: 'Book plan',
    routinePlanTitle: 'Movement & routine',
    formName: 'Title',
    titleBookPh: 'e.g. Calculus Workbook',
    titleRoutinePh: 'e.g. Evening stretch',
    chaptersPh: 'Linear equations 5\nQuadratics 15',
    subjectPh: 'e.g. Biology',
    frontPh: 'Write your question',
    answerPh: 'Write your answer',
    photoPlanSummary: 'Topic plan from photo',
    scanBookBtn: 'Read photos',
    unitLabel: 'Unit',
    fromNoLabel: 'First number',
    toNoLabel: 'Last number',
    fromDateLabel: 'Start date',
    toDateLabel: 'End date',
    studyDaysLabel: 'Study days',
    planSubmitAdd: 'Add to calendar',
    planSubmitSave: 'Save changes',
    planCancel: 'Cancel',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    editBtn: 'Edit',
    deleteBtn: 'Delete',
    daysDist: 'days · View schedule',
    timerPause: 'Ⅱ  Pause',
    timerResume: '▶  Resume',
    timerNew: '▶  Start new round',
    timerDoneStatus: 'Time is up. Take a gentle break or start a new round.',
    watchStart: 'Start stopwatch',
    watchPause: 'Pause',
    watchResume: 'Resume',
    minsLabel: 'Minutes',
    secsLabel: 'Seconds',
    setBtn: 'Set',
    allSubjects: 'All subjects',
    noCardsHint: 'Add your first card. Question on front, answer on back.',
    filterAll: 'All',
    filterDue: 'Due for review',
    filterWrong: 'Wrong',
    filterBlank: 'Blank',
    filterSolved: 'Solved',
    solvedTag: '✓ Solved',
    showSolution: 'Show solution',
    markSolved: 'Solved',
    reopenQ: 'Reopen',
    makeCard: 'Make card',
    triedAgain: 'Tried again',
    petFocus: 'is focusing with you.',
    petQuiet: 'is resting on the cushion.',
    petBreak: 'stretched. Break time.',
    petToggleOn: 'Wake friend',
    petToggleOff: 'Quiet friend',
    studioHint: 'Preview fabrics freely. The first 3 main tasks each week unlock a design choice.',
    equipBow: 'Equip bow',
    equippedBow: 'Equipped',
    bouquetJournal: 'Bouquet journal',
    bouquetEmpty: 'On Sunday, this week’s bouquet becomes a dated sticker here.',
    weekOf: 'Week of ',
    vaseHasFlowers: 'Every completed task adds a flower to your vase.',
    vaseEmpty: 'Finish your first main task to add a flower to your vase.',
    earn1: '♥ First step or a task ',
    earn2: '🎁 First daily gift opened ',
    earn3: '🌷 First time you know a card ',
    earnNote: 'Every 50 XP is a level. Unchecking a task removes its XP; unlocked colors stay yours.',
    bowGroups: ['Fabric color', 'Pattern', 'Charm'],
    bowValues: {
      'Pudra pembesi': 'Powder Pink', 'Leylak': 'Lilac', 'Gül kurusu': 'Dusty Rose',
      'Puantiye': 'Polka Dot', 'Çizgili': 'Striped', 'Sade': 'Solid', 'Saten': 'Satin', 'Kadife': 'Velvet', 'Dantel': 'Lace', 'Simli': 'Glitter',
      '🍒 Kiraz': '🍒 Cherry', '⭐ Yıldız': '⭐ Star', '🌷 Lale': '🌷 Tulip'
    },
    bowSaveBtns: ['Save color', 'Save pattern', 'Finish bow'],
    timerHint: 'Shared with the Garden timer. Reset first to change duration.',
    watchHint: 'The stopwatch keeps running across tasks and days until you pause it.',
    tasksHint: 'Fraction shows today’s share of remaining work. Switching days pauses the timer.',
    collectionHint: 'Select any day to revisit it. Collected bows stay yours even if you take a break.',
    backupNote: 'Backup includes tasks, cards, points, and plans. Restoring replaces current device data.',
    careWater: '💧 Drank water',
    careStretch: '🙆 Stretched',
    carryOver: 'Move unfinished to today 🌱',
        fonts: { rounded: '🫧 Soft Rounded', classic: '📖 Classic Journal', clean: '✨ Clean Focus' },
    splitTask: '✂️ Break into tiny steps',
    splitClose: 'Hide tiny steps',
    dopamineMenu: '✨ Dopamine menu',
    dopamineTitle: '✨ Healthy Break & Dopamine Menu',
    dopaminePh: 'Add a 5-min healthy reward…',
    dopamineAdd: 'Add',
    dopaminePick: 'Pick a break reward 🎲',
    energyPrompt: 'Battery today:',
    energyHigh: '⚡ High',
    energyMed: '🌤️ Medium',
    energyLow: '🪫 Low',
    finishAtPre: 'Start now → finishes at ',
    finishRunningPre: 'Finishes around ',
    welcomeBackMsg: 'Welcome back 🌱 One 2-minute step is plenty—you’re never starting from zero.',
    decideBtn: '🎲 Pick 1 for me',
    decidePicked: '🎲 Let’s try this one: ',
    warmUp5m: '⚡ 5m Warm-up',
    break5m: '☕ 5m Break',
    pomoToday: 'Today’s focus rounds:',
    soundscapeTitle: '🎧 Ambient Focus Sounds',
    soundscapeStop: 'Stop',
    soundscapeHint: 'Works 100% offline. Mixes gentle background audio while you study.',
    weeklyTitle: '📊 Weekly Pulse & Due Reviews',
    weeklyTasks: 'Done (7d)',
    weeklyDays: 'Active days',
    weeklyDueCards: 'Due cards',
    weeklyDueQ: 'Due archive',
    reviewCardsBtn: 'Study due cards →',
    reviewQBtn: 'Review due questions →',
    addToToday: '📅 Add to today',
    clearThoughts: 'Clear all',
    acctGuest: '👤 Sign in / Create account',
    acctManageBtn: '👤 Manage account',
    acctTitle: '👤 Garden Account',
    acctSignUpTab: 'Create account',
    acctSignInTab: 'Sign in',
    acctUserLabel: 'Unique username',
    acctUserPh: 'e.g. zeynep_study',
    acctContactLabel: 'Email or phone number',
    acctContactPh: 'name@example.com or +905xx...',
    acctPassLabel: 'Password (min 6 chars)',
    acctLoginPassLabel: 'Password',
    acctPassPh: '••••••',
    acctMigrateLbl: 'Keep my current garden progress in this account',
    acctCreateBtn: 'Create account & continue',
    acctLoginIdLabel: 'Username, email, or phone',
    acctLoginIdPh: 'zeynep_study / email / phone',
    acctLoginBtn: 'Sign in & resume',
    acctLogoutBtn: 'Sign out / Switch account',
    acctCloseBtn: 'Back to garden',
    acctSavedNote: 'Your progress is also kept offline on this device; when signed in, plans, tasks, routines, cards, and XP sync to the cloud. Photos stay on this device — use a backup to move older guest records or photos.',
    acctSignedInAs: 'Signed in as ',
    acctUserOk: '✓ Username available',
    acctUserTaken: '✕ Username already taken',
    acctErrBadUser: 'Username must be 3–24 characters (letters, numbers, . _ -).',
    acctErrDupUser: 'This username is already taken. Please choose another.',
    acctErrBadContact: 'Enter a valid email address or phone number (7–15 digits).',
    acctErrDupContact: 'An account with this email or phone already exists.',
    acctErrBadPass: 'Password must be at least 6 characters.',
    acctErrConfirmEmail: 'Check your email to confirm, or disable Confirm Email in Supabase.',
    acctErrNetwork: 'Could not reach server. Check your internet connection.',
    socialBtn: '👥 Social',
    socialTitle: 'Social Garden',
    socialDesc: 'Add study friends by @username, see who is focusing now, and send warm tea or flowers.',
    socialNeedLogin: 'Sign in with an account first to add friends and send gifts.',
    socialAddPh: '@username',
    socialAddBtn: 'Add friend',
    socialRefresh: 'Refresh',
    socialRequests: 'Friend requests',
    socialAccept: 'Accept',
    socialDecline: 'Decline',
    socialFriendsTitle: 'Study friends',
    socialNoFriends: 'No friends added yet. Enter a @username above to connect!',
    socialFocusing: 'Focusing now',
    socialPendingOut: 'Request sent',
    socialGiftTea: '☕ Send tea',
    socialGiftFlower: '🌷 Send flower',
    socialGiftSent: 'Gift sent!',
    socialGiftsTitle: 'Recent gifts',
    socialMarkSeen: 'Mark seen',
    socialClose: 'Close',
    socialErrNotFound: 'No user found with that username.',
    socialErrSelf: 'You cannot add yourself.',
    socialErrDup: 'You are already connected or have a pending request.',
    socialReqSent: 'Friend request sent!',
    decorHeading: '🌸 Garden Decor & Pet Style',
    decorItemsLbl: 'Garden decor (toggle multiple)',
    decorWeatherLbl: 'Sky & atmosphere',
    decorWearLbl: 'Pet accessory',
    capsuleHeading: '🎰 Mystery Capsule & Collection',
    capsuleDesc: 'You get 1 free capsule plus 1 new capsule for every 25 XP!',
    capsuleOpenBtn: '✨ Open Capsule',
    capsuleNone: 'Earn 25 XP for your next capsule!',
    capsuleRarity: { common: 'Common', rare: 'Rare', legendary: 'Legendary', mythic: 'Mythic' },
    letterBtn: '💌 Time Capsule',
    letterTitle: '💌 Letter to Future Me',
    letterDesc: 'Write a note to your future self. Your pet will bring it in an envelope when the day arrives!',
    letterPh: 'Dear future me, you worked so hard today…',
    letterSend: 'Seal time capsule 💌',
    letterWhen1w: 'In 1 week',
    letterWhen2w: 'In 2 weeks',
    letterWhen1m: 'In 1 month',
    letterSaved: 'Your time capsule is sealed! 💌',
    letterReady: '💌 Your pet brought a letter from the past!',
    letterOpen: 'Open',
    socialVisit: '🏡 Visit garden',
    socialStudyTogether: '🐾 Study together',
    socialNotePh: 'Leave a note on their garden board…',
    socialNoteSend: 'Pin note 📌',
    socialNoteSent: 'Note pinned on their board!',
    socialBoardTitle: '🪵 Garden Note Board',
    socialLeaveTable: 'Leave table',
    petMoodLbl: 'Mood',
    petSnacksLbl: 'snacks',
    petNoSnack: 'Finish a task to earn more snacks! 🍪',
    postcardBtn: '📸 Save Postcard',
    postcardDone: 'Garden postcard downloaded! 📸',
    musicHeading: '🎵 My Study Music Corner',
    musicHint: 'Paste any YouTube, Spotify, or Apple Music playlist/track link to play right here.',
    musicPh: 'https://open.spotify.com/playlist/... or YouTube link',
    musicSave: 'Open player',
    musicClear: 'Remove',
    musicBadUrl: 'Please paste a valid YouTube, Spotify, or Apple Music link.',
    wardrobeHeading: '👗 Pet Wardrobe & Outfits',
    wardrobeSavePh: 'Outfit name (e.g. Cozy Rain)',
    wardrobeSaveBtn: '💾 Save outfit',
    wardrobeApplied: 'Outfit equipped! ✨',
    coopTitle: '🏆 Weekly Shared Flower Goal',
    coopDesc: 'Every task you & your friends finish grows our shared garden.',
    coopClaimBtn: '🎁 Claim Shared Reward',
    coopClaimed: 'Shared reward claimed! +1 Capsule & +3 Snacks 🎉',
    coopClaimedTag: '✓ This week’s reward claimed',
    acctErrNotFound: 'No account found for that username, email, or phone.',
    acctErrWrongPass: 'Incorrect password.',
    feedbackBtn: '💌 Feedback',
    feedbackManageBtn: '💌 Request & Bug Box',
    feedbackTitle: '💌 Request, Idea & Bug Box',
    feedbackDesc: 'Spotted a bug, missing translation, or have a new feature idea? Send it straight to the creator!',
    feedbackCatBug: '🐞 Bug / Missing',
    feedbackCatIdea: '💡 New Idea',
    feedbackCatWish: '💌 Request / Note',
    feedbackTitleLbl: 'Short summary',
    feedbackTitlePh: 'e.g. Add a weekly streak widget',
    feedbackBodyLbl: 'Details',
    feedbackBodyPh: 'Write what happened or what you’d love to see…',
    feedbackSendGh: 'Send to Zeynep (GitHub)',
    feedbackSendDirect: 'Send directly',
    feedbackCopy: 'Copy text',
    feedbackCopied: 'Copied! You can paste and send it anywhere 💌',
    feedbackSentGh: 'Opened feedback form! Thank you 💗',
    feedbackSentDirect: 'Sent! Thank you so much 💗',
    feedbackErrEmpty: 'Please write a short title and message first.',
    feedbackHistoryTitle: 'Your recent submissions',
    feedbackCloseBtn: 'Close'
  },
  tr: {
    appTitle: 'Fiyonk Bahçesi',
    tabs: { home: 'Bugün', plan: 'Plan', archive: 'Arşiv', time: 'Süre', cards: 'Kartlar', levels: 'Bahçem' },
    welcomeTitle: 'Fiyonk Bahçesi',
    welcomeDesc: 'İlk kitabını ekleyerek başlayabilir veya bahçeni bir yedekten taşıyabilirsin.',
    fresh: 'Bahçemi kur',
    welcomeLoad: 'Yedeğimi yükle',
    langLabel: '🌐 TR',
    saved: '✓ Kaydedildi',
    saving: 'Kaydediliyor…',
    savePending: 'Kayıt bekliyor · Yeniden dene',
    backupTitle: 'Kayıt ve yedek',
    backupDesc: 'İlerlemen bu cihaza kaydedilir. Hesabına giriş yaptığında plan, görev, rutin, kart ve XP verilerin bulutla eşitlenir; soru ve kart fotoğrafları yalnızca bu cihazda tutulur. Tümünü taşımak için fotoğraflı yedeği indir.',
    retrySave: 'Kaydı yeniden dene',
    exportBtn: 'Yedeği indir',
    importLabel: 'Yedekten yükle',
    backupBack: 'Bahçeye dön',
    calTitle: 'Takvimim',
    todayBtn: 'Bugün',
    views: { day: 'Gün', week: 'Hafta', month: 'Ay' },
    addBook: '＋ Kitap',
    addRoutine: '＋ Rutin',
    myPlansTitle: 'Kitaplarım ve rutinlerim',
    archiveTitle: 'Soru arşivim',
    addMistake: '＋ Soru ekle',
    scanQPhoto: 'Fotoğraftan metni al',
    qSave: 'Kaydet',
    clearQPhoto: 'Fotoğrafı kaldır',
    dismissQ: 'Vazgeç',
    searchPlaceholder: 'Ders, kitap veya konu ara',
    timerTitle: '⏳ Zamanlayıcı',
    watchTitle: '⏱ Kronometre',
    zero: 'Başa al',
    lap: 'Tur kaydet',
    clearWatch: 'Sıfırla',
    cardsTitle: 'Kart destem',
    newCard: '＋ Kart ekle',
    study: 'Karıştır ve çalış',
    again: 'Zorlandıklarım',
    exit: 'Turu bitir',
    miss: 'Tekrar et',
    know: 'Bildim ✓',
    statsTitle: 'Odak ve ilerleme özeti',
    workshopTitle: 'Fiyonk atölyesi',
    customBowsTitle: 'Kendi fiyongum',
    bouquetsTitle: 'Haftalık buketlerim',
    earnTitle: 'Puan kazan',
    customizeTitle: 'Tema ve Yol Arkadaşım',
    gameMenuSummary: '🎀 Bahçede oyna',
    calm: 'Sade odak',
    calmOff: 'Tümünü göster',
    lowEnergyOn: '🔋 Sadece 1 Şey: Açık',
    lowEnergyOff: '🔋 Sadece 1 Şey',
    motionOff: 'Hareketi kapat',
    motionOn: 'Hareketi aç',
    deal: '🎴 Hangisi önce?',
    fog: '🌦️ Bugün biraz sisliyim',
    bookmark: '🌱 Burada bırak',
    bubbleOpen: '🫧 Aklıma geldi',
    songOpen: '🎵 Bir şarkılık görev',
    swap: 'Başka görev seç ↻',
    reset: 'Sayacı sıfırla',
    focusNote: 'Balon notu',
    timeTools: 'Süre araçları',
    winTitle: 'Günün fiyongu senin!',
    backBtn: 'Bahçeme dön',
    oneUndo: 'Görev tamamlandı · Geri al ↩',
    petMore: '5 dakika daha',
    petRest: 'Bugünlük yeter',
    streakLbl: 'Aktif seri',
    focusLbl: 'Odak süresi',
    tasksLbl: 'Tamamlanan görev',
    levelLeft: 'XP kaldı',
    allBows: 'Bütün fiyonklar senin!',
    firstStep: 'İlk adım',
    freeDay: 'Bugün boş bir gün',
    freeHint: 'Takvimden kitap veya rutin ekleyebilirsin.',
    dayDone: 'GÜN TAMAMLANDI',
    dayDoneTitle: 'Bugünlük bu kadar!',
    dayDoneHint: 'Bahçen çiçek açtı.',
    miniLabel: 'MİNİ BAŞLANGIÇ  ·  +1 ♥',
    nextLabel: 'SIRADAKİ GÖREV  ·  +1 ♥',
    firstStepTitle: 'Bugünün ilk adımı',
    finishFirst: 'İlk adımı attım  +1 ♥',
    finishTask: 'Görevi bitirdim  +1 ♥',
    bowYours: 'Fiyonk senin',
    giftReady: 'Paket hazır!',
    heartsLeft: 'kalp kaldı',
    openGift: '🎁 Sürprizi aç',
    seeReward: 'Ödülümü gör ',
    giftLocked: '🎁  3 kalpte açılır',
    tasksSummary: 'Günün görevleri',
    collectionSummary: 'Fiyonk koleksiyonum',
    myPlanTag: 'Kendi planım',
    dayOf: 'Gün ',
    emptyDay: 'Boş gün',
    noPlans: 'İlk kitabını veya rutinini ekleyerek başla.',
    noQuestions: 'Burada henüz soru yok.',
    bookPlanTitle: 'Kitap planı',
    routinePlanTitle: 'Hareket ve rutin',
    formName: 'Adı',
    titleBookPh: 'Örn. AYT Matematik',
    titleRoutinePh: 'Örn. Akşam esnemesi',
    chaptersPh: 'Doğruda açı 5\nÜçgende açı 15',
    subjectPh: 'Örn. Biyoloji',
    frontPh: 'Sorunu yaz',
    answerPh: 'Cevabını yaz',
    photoPlanSummary: 'Fotoğraftan konu planı',
    scanBookBtn: 'Fotoğrafları oku',
    unitLabel: 'Birim',
    fromNoLabel: 'İlk numara',
    toNoLabel: 'Son numara',
    fromDateLabel: 'Başlangıç',
    toDateLabel: 'Son gün',
    studyDaysLabel: 'Çalışma günleri',
    planSubmitAdd: 'Takvime ekle',
    planSubmitSave: 'Değişiklikleri kaydet',
    planCancel: 'Vazgeç',
    weekdays: ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'],
    editBtn: 'Düzenle',
    deleteBtn: 'Sil',
    daysDist: 'gün · Dağılımı gör',
    timerPause: 'Ⅱ  Duraklat',
    timerResume: '▶  Devam et',
    timerNew: '▶  Yeni tur başlat',
    timerDoneStatus: 'Süre bitti. Mola verebilir veya yeni tur başlatabilirsin.',
    watchStart: 'Kronometreyi başlat',
    watchPause: 'Duraklat',
    watchResume: 'Devam et',
    minsLabel: 'Dakika',
    secsLabel: 'Saniye',
    setBtn: 'Kur',
    allSubjects: 'Tüm dersler',
    noCardsHint: 'İlk kartını ekle. Öne soruyu, arkaya cevabı yaz.',
    filterAll: 'Tümü',
    filterDue: 'Tekrar zamanı',
    filterWrong: 'Yanlış',
    filterBlank: 'Boş',
    filterSolved: 'Çözüldü',
    solvedTag: '✓ Çözüldü',
    showSolution: 'Çözümü göster',
    markSolved: 'Çözdüm',
    reopenQ: 'Tekrar aç',
    makeCard: 'Kart yap',
    triedAgain: 'Tekrar denedim',
    petFocus: 'de seninle odaklanıyor.',
    petQuiet: 'minderinde uyuyor.',
    petBreak: 'gerindi. Mola zamanı.',
    petToggleOn: 'Arkadaşı canlandır',
    petToggleOff: 'Arkadaşı sessize al',
    studioHint: 'Kumaşları deneyebilirsin. Haftanın ilk üç ana görevi birer tasarım seçimi açar.',
    equipBow: 'Tak',
    equippedBow: 'Takılı',
    bouquetJournal: 'Buket günlüğüm',
    bouquetEmpty: 'Pazar günü haftanın buketi burada tarihli bir çıkartma olur.',
    weekOf: '',
    vaseHasFlowers: 'Her tamamlanan görev vazona bir çiçek ekler.',
    vaseEmpty: 'İlk ana görevinle vazona bir çiçek ekle.',
    earn1: '♥ İlk adım veya bir görev ',
    earn2: '🎁 İlk kez açtığın günlük paket ',
    earn3: '🌷 Bir kartı ilk kez bildiğinde ',
    earnNote: 'Her 50 XP bir seviye. İşaretini geri aldığında görev puanı geri alınır. Açtığın renkler sende kalır.',
    bowGroups: ['Kumaş rengi', 'Desen', 'Süs'],
    bowValues: {
      'Pudra pembesi': 'Pudra pembesi', 'Leylak': 'Leylak', 'Gül kurusu': 'Gül kurusu',
      'Puantiye': 'Puantiye', 'Çizgili': 'Çizgili', 'Sade': 'Sade',
      '🍒 Kiraz': '🍒 Kiraz', '⭐ Yıldız': '⭐ Yıldız', '🌷 Lale': '🌷 Lale'
    },
    bowSaveBtns: ['Rengi kaydet', 'Deseni kaydet', 'Fiyongu tamamla'],
    timerHint: 'Bahçedeki sayaçla ortaktır. Süreyi değiştirmek için önce başa al.',
    watchHint: 'Kronometre, görev ve gün değiştirsen de sen durdurana kadar çalışır.',
    tasksHint: 'Kesir, kalan işin bugünkü parçası. Gün değiştirince sayaç duraklar.',
    collectionHint: 'Bir günü seçerek geri dönebilirsin. Ara verirsen topladığın fiyonklar sende kalır.',
    backupNote: 'Yedek, görevleri, kartları, puanları ve planlarını içerir. Geri yükleme mevcut kayıtların yerini alır.',
    careWater: '💧 Su içtim',
    careStretch: '🙆 Esnedim',
    carryOver: 'Kalanları bugüne taşı 🌱',
        fonts: { rounded: '🫧 Yumuşak Yuvarlak', classic: '📖 Klasik Defter', clean: '✨ Sade Odak' },
    splitTask: '✂️ Küçük adımlara böl',
    splitClose: 'Adımları gizle',
    dopamineMenu: '✨ Dopamin menüsü',
    dopamineTitle: '✨ Sağlıklı Mola & Dopamin Menüsü',
    dopaminePh: '5 dakikalık bir ödül ekle…',
    dopamineAdd: 'Ekle',
    dopaminePick: 'Rastgele ödül seç 🎲',
    energyPrompt: 'Bugün pilim:',
    energyHigh: '⚡ Yüksek',
    energyMed: '🌤️ Orta',
    energyLow: '🪫 Düşük',
    finishAtPre: 'Şimdi başlarsan ',
    finishRunningPre: 'Tahmini bitiş: ',
    welcomeBackMsg: 'Tekrar hoş geldin 🌱 Kaldığın yerden 2 dakikalık bir adımla devam etmek yeter—sıfırdan başlamıyorsun.',
    decideBtn: '🎲 Karar veremiyorum, seç!',
    decidePicked: '🎲 Seçtim! Hadi buna bakalım: ',
    warmUp5m: '⚡ 5 dk Isınma',
    break5m: '☕ 5 dk Mola',
    pomoToday: 'Bugünkü odak turları:',
    soundscapeTitle: '🎧 Odak Sesleri (Çevrimdışı)',
    soundscapeStop: 'Durdur',
    soundscapeHint: 'İnternet olmadan çalışır. Çalışırken yumuşak bir arka plan sesi açar.',
    weeklyTitle: '📊 Haftalık Özet & Bekleyen Tekrarlar',
    weeklyTasks: 'Son 7 gün',
    weeklyDays: 'Aktif gün',
    weeklyDueCards: 'Tekrar kartı',
    weeklyDueQ: 'Bekleyen soru',
    reviewCardsBtn: 'Kartları çalış →',
    reviewQBtn: 'Sorulara bak →',
    addToToday: '📅 Bugüne ekle',
    clearThoughts: 'Tümünü temizle',
    acctGuest: '👤 Giriş / Hesap aç',
    acctManageBtn: '👤 Hesap yönetimi',
    acctTitle: '👤 Bahçe Hesabı',
    acctSignUpTab: 'Hesap oluştur',
    acctSignInTab: 'Giriş yap',
    acctUserLabel: 'Benzersiz kullanıcı adı',
    acctUserPh: 'örn. zeynep_calisiyor',
    acctContactLabel: 'E-posta veya telefon numarası',
    acctContactPh: 'ornek@mail.com veya 05xx...',
    acctPassLabel: 'Şifre (en az 6 karakter)',
    acctLoginPassLabel: 'Şifre',
    acctPassPh: '••••••',
    acctMigrateLbl: 'Mevcut bahçe ilerlememi bu hesaba aktar',
    acctCreateBtn: 'Hesabı oluştur ve devam et',
    acctLoginIdLabel: 'Kullanıcı adı, e-posta veya telefon',
    acctLoginIdPh: 'kullanıcı adı / e-posta / telefon',
    acctLoginBtn: 'Giriş yap ve devam et',
    acctLogoutBtn: 'Çıkış yap / Hesap değiştir',
    acctCloseBtn: 'Bahçeye dön',
    acctSavedNote: 'İlerlemen çevrimdışı olarak bu cihazda da saklanır; giriş yaptığında plan, görev, rutin, kart ve XP verilerin bulutla eşitlenir. Fotoğraflar bu cihazda kalır; eski veya hesapsız kayıtlarını ve fotoğraflarını taşımak için yedek kullanabilirsin.',
    acctSignedInAs: 'Aktif hesap: ',
    acctUserOk: '✓ Kullanıcı adı uygun',
    acctUserTaken: '✕ Bu kullanıcı adı alınmış',
    acctErrBadUser: 'Kullanıcı adı 3–24 karakter olmalı (harf, rakam, . _ -).',
    acctErrDupUser: 'Bu kullanıcı adı zaten alınmış, farklı bir tane seç.',
    acctErrBadContact: 'Geçerli bir e-posta veya telefon numarası (7–15 rakam) gir.',
    acctErrDupContact: 'Bu e-posta veya telefonla zaten bir hesap var.',
    acctErrBadPass: 'Şifre en az 6 karakter olmalı.',
    acctErrConfirmEmail: 'E-postanı onayla veya Supabase’de e-posta onayını kapat.',
    acctErrNetwork: 'Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.',
    socialBtn: '👥 Sosyal',
    socialTitle: 'Sosyal Bahçe',
    socialDesc: '@kullanıcıadı ile çalışma arkadaşları ekle, şu an kim odaklanıyor gör, çay veya çiçek ikram et.',
    socialNeedLogin: 'Arkadaş eklemek ve ikram göndermek için önce hesabına giriş yap.',
    socialAddPh: '@kullanıcıadı',
    socialAddBtn: 'Arkadaş ekle',
    socialRefresh: 'Yenile',
    socialRequests: 'Gelen istekler',
    socialAccept: 'Kabul et',
    socialDecline: 'Reddet',
    socialFriendsTitle: 'Çalışma arkadaşlarım',
    socialNoFriends: 'Henüz arkadaşın yok. Yukarıya @kullanıcıadı yazarak ekleyebilirsin!',
    socialFocusing: 'Şu an odaklanıyor',
    socialPendingOut: 'İstek gönderildi',
    socialGiftTea: '☕ Çay ikram et',
    socialGiftFlower: '🌷 Çiçek bırak',
    socialGiftSent: 'İkram gönderildi!',
    socialGiftsTitle: 'Gelen ikramlar',
    socialMarkSeen: 'Gördüm',
    socialClose: 'Kapat',
    socialErrNotFound: 'Bu kullanıcı adıyla kimse bulunamadı.',
    socialErrSelf: 'Kendini arkadaş olarak ekleyemezsin.',
    socialErrDup: 'Zaten arkadaşsınız veya bekleyen bir istek var.',
    socialReqSent: 'Arkadaşlık isteği gönderildi!',
    decorHeading: '🌸 Bahçe Dekorasyonu & Kedi Stili',
    decorItemsLbl: 'Bahçe eşyaları (birden fazla seçebilirsin)',
    decorWeatherLbl: 'Gökyüzü ve hava efekti',
    decorWearLbl: 'Kedi aksesuarı',
    capsuleHeading: '🎰 Sürpriz Kapsül & Nadir Koleksiyon',
    capsuleDesc: '1 hediye kapsülün var + her 25 XP’de 1 yeni kapsül kazanırsın!',
    capsuleOpenBtn: '✨ Kapsül Aç',
    capsuleNone: 'Yeni kapsül için 25 XP daha topla!',
    capsuleRarity: { common: 'Yaygın', rare: 'Nadir', legendary: 'Efsanevi', mythic: 'Mitik' },
    letterBtn: '💌 Zaman Kapsülü',
    letterTitle: '💌 Geleceğe Mektup',
    letterDesc: 'Gelecekteki kendine bir not bırak. Günü gelince kedin ağzında zarfla getirip açsın!',
    letterPh: 'Sevgili gelecekteki ben, bugün çok güzel çabaladın…',
    letterSend: 'Zaman kapsülünü mühürle 💌',
    letterWhen1w: '1 hafta sonra',
    letterWhen2w: '2 hafta sonra',
    letterWhen1m: '1 ay sonra',
    letterSaved: 'Zaman kapsülün mühürlendi! 💌',
    letterReady: '💌 Kedin sana geçmişten bir mektup getirdi!',
    letterOpen: 'Aç',
    socialVisit: '🏡 Bahçeyi ziyaret et',
    socialStudyTogether: '🐾 Birlikte çalış',
    socialNotePh: 'Bahçe panosuna küçük bir not bırak…',
    socialNoteSend: 'Panoya as 📌',
    socialNoteSent: 'Not bahçe panosuna asıldı!',
    socialBoardTitle: '🪵 Bahçe Not Panosu',
    socialLeaveTable: 'Masadan kalk',
    petMoodLbl: 'Mutluluk',
    petSnacksLbl: 'ikram',
    petNoSnack: 'Yeni ikram kazanmak için bir görev tamamla! 🍪',
    postcardBtn: '📸 Kartpostal indir',
    postcardDone: 'Bahçe kartpostalı indirildi! 📸',
    musicHeading: '🎵 Çalışma Müziği Köşesi',
    musicHint: 'Sevdiğin bir YouTube, Spotify veya Apple Music çalma listesi / şarkı linkini yapıştır.',
    musicPh: 'https://open.spotify.com/playlist/... veya YouTube linki',
    musicSave: 'Oynatıcıyı aç',
    musicClear: 'Kaldır',
    musicBadUrl: 'Geçerli bir YouTube, Spotify veya Apple Music linki yapıştır.',
    wardrobeHeading: '👗 Kedi Gardırobu & Kombinlerim',
    wardrobeSavePh: 'Kombin adı (ör. Yağmurlu Akşam)',
    wardrobeSaveBtn: '💾 Kombini kaydet',
    wardrobeApplied: 'Kombin giydirildi! ✨',
    coopTitle: '🏆 Haftalık Ortak Çiçek Hedefi',
    coopDesc: 'Senin ve arkadaşlarının bu hafta açtırdığı çiçekler ortak hedefi büyütür.',
    coopClaimBtn: '🎁 Ortak Ödülü Al',
    coopClaimed: 'Ortak ödül alındı! +1 Sürpriz Kapsül & +3 İkram 🎉',
    coopClaimedTag: '✓ Bu haftanın ödülü alındı',
    acctErrNotFound: 'Bu kullanıcı adı, e-posta veya telefonla hesap bulunamadı.',
    acctErrWrongPass: 'Şifre hatalı.',
    feedbackBtn: '💌 İstek / Şikayet',
    feedbackManageBtn: '💌 İstek & Şikayet Kutusu',
    feedbackTitle: '💌 İstek, Fikir & Şikayet Kutusu',
    feedbackDesc: 'Gördüğün bir hata, eksik veya aklına gelen harika bir yeni özellik fikri varsa buradan doğrudan iletebilirsin!',
    feedbackCatBug: '🐞 Hata / Eksik',
    feedbackCatIdea: '💡 Yeni Fikir',
    feedbackCatWish: '💌 İstek / Şikayet',
    feedbackTitleLbl: 'Kısa başlık',
    feedbackTitlePh: 'örn. Haftalık seri rozeti eklensin',
    feedbackBodyLbl: 'Açıklama',
    feedbackBodyPh: 'Nasıl bir hata gördün veya ne eklenmesini istersin?',
    feedbackSendGh: 'Zeynep’e İlet (GitHub)',
    feedbackSendDirect: 'Doğrudan gönder',
    feedbackCopy: 'Metni kopyala',
    feedbackCopied: 'Kopyalandı! İstediğin yerden yapıştırıp iletebilirsin 💌',
    feedbackSentGh: 'İletim sayfası açıldı, teşekkürler 💗',
    feedbackSentDirect: 'Gönderildi, çok teşekkürler 💗',
    feedbackErrEmpty: 'Lütfen önce kısa bir başlık ve açıklama yaz.',
    feedbackHistoryTitle: 'Son gönderdiklerin',
    feedbackCloseBtn: 'Kapat'
  }
};

/* v0.19.0 Desktop Tasks Auto-Open */
(function(){
  function openDesktopTasks(){
    try{
      if(window.innerWidth>=960){
        var sum=document.getElementById('summary');
        if(sum && sum.parentElement && sum.parentElement.tagName==='DETAILS'){
          sum.parentElement.open=true;
        }
      }
    }catch(_){}
  }
  if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',openDesktopTasks);}
  else{openDesktopTasks();}
})();

/* === v0.22.0 Cozy Greenhouse, Missions, Mood, Multi-Layer Mixer === */
window.GardenMood = {
  list: [
    { id: 'proud', icon: '✨', tr: 'Gururlu', en: 'Proud' },
    { id: 'flow', icon: '🔥', tr: 'Akışta', en: 'In Flow' },
    { id: 'calm', icon: '🍵', tr: 'Sakin', en: 'Calm' },
    { id: 'tough', icon: '🌧️', tr: 'Zorlandım', en: 'Tough Day' },
    { id: 'tired', icon: '☁️', tr: 'Yorgun', en: 'Tired' }
  ]
};

window.GardenGreenhouse = {
  stages: [
    { tr: 'Tohum', en: 'Seed', icon: '🫘' },
    { tr: 'Filiz', en: 'Sprout', icon: '🌱' },
    { tr: 'Tomurcuk', en: 'Bud', icon: '🌷' },
    { tr: 'Tam Çiçek!', en: 'Full Bloom!', icon: '✨' }
  ],
  flowers: [
    { id: 'blue_rose', icon: '💙', tr: 'Mavi Gül', en: 'Blue Rose', pot: '#d4846a', rim: '#c06c52', petal: '#5fa3f5', petal2: '#a8d1ff', center: '#2f6bc4', kind: 'rose' },
    { id: 'gold_tulip', icon: '💛', tr: 'Altın Lale', en: 'Golden Tulip', pot: '#e8d8c3', rim: '#d4be9f', petal: '#f7c548', petal2: '#ffe48c', center: '#d99018', kind: 'tulip' },
    { id: 'moon_orchid', icon: '🌙', tr: 'Ay Orkidesi', en: 'Moon Orchid', pot: '#b8a4d4', rim: '#9c86bd', petal: '#e3d5ff', petal2: '#f6f0ff', center: '#ffd479', kind: 'orchid' },
    { id: 'crystal_sakura', icon: '🌸', tr: 'Kristal Sakura', en: 'Crystal Sakura', pot: '#f0b6c7', rim: '#de96ac', petal: '#ff9ec0', petal2: '#ffd6e6', center: '#f25f91', kind: 'sakura' },
    { id: 'star_lavender', icon: '🪻', tr: 'Yıldız Lavantası', en: 'Star Lavender', pot: '#9fc4a8', rim: '#7fa889', petal: '#9d79e0', petal2: '#cbb4ff', center: '#fff0a6', kind: 'lavender' },
    { id: 'emerald_peony', icon: '🌺', tr: 'Zümrüt Şakayık', en: 'Emerald Peony', pot: '#d99b9b', rim: '#bf7c7c', petal: '#f26d91', petal2: '#ffb3c6', center: '#ffe270', kind: 'peony' },
    { id: 'sun_sunflower', icon: '🌻', tr: 'Güneş Ayçiçeği', en: 'Sunburst Sunflower', pot: '#8cbce0', rim: '#6ca0c9', petal: '#ffc93c', petal2: '#ffe585', center: '#6b4226', kind: 'sunflower' },
    { id: 'frost_lily', icon: '❄️', tr: 'Buz Zambağı', en: 'Frost Lily', pot: '#96b3d6', rim: '#7898bf', petal: '#dff6ff', petal2: '#ffffff', center: '#7ad7f0', kind: 'lily' }
  ],
  waterCredits(totalDone, used) {
    return Math.max(0, 4 + (totalDone || 0) - (used || 0));
  }
};

window.GardenMissions = {
  list: [
    { id: 'spark3', icon: '🌱', tr: 'İlk Kıvılcım (3 görev bitir)', en: 'First Spark (3 tasks)', target: 3, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.totalDone },
    { id: 'days3', icon: '🔥', tr: 'Düzenli Adım (3 farklı gün)', en: 'Steady Rhythm (3 active days)', target: 3, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.activeDays },
    { id: 'stylist', icon: '🎨', tr: 'Stil Sahibi (dekor veya kombin)', en: 'Stylist (decor or outfit)', target: 1, reward: 'snacks', rewardTr: '+2 İkram', rewardEn: '+2 Snacks', progress: s => s.styleCount },
    { id: 'collector3', icon: '🎰', frozen: true, tr: 'Koleksiyoner (3 kapsül eşyası)', en: 'Collector (3 capsule items)', target: 3, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.collectionCount },
    { id: 'happyPet', icon: '🍪', tr: 'Mutlu Yol Arkadaşı (%85+ mutluluk)', en: 'Happy Buddy (85%+ mood)', target: 85, reward: 'snacks', rewardTr: '+2 İkram', rewardEn: '+2 Snacks', progress: s => s.petMood },
    { id: 'bloom1', icon: '🌷', frozen: true, tr: 'Sera Ustası (1 nadir çiçek açtır)', en: 'Greenhouse Master (1 bloom)', target: 1, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.bloomCount }
  ]
};

window.GardenMixer = (() => {
  const channels = [
    { id: 'rain', icon: '🌧️', tr: 'Yağmur', en: 'Rain', type: 'rain' },
    { id: 'fire', icon: '🔥', tr: 'Şömine', en: 'Fireplace', type: 'fire' },
    { id: 'crickets', icon: '🦗', tr: 'Gece Cırcırları', en: 'Night Crickets', type: 'crickets' },
    { id: 'wind', icon: '🍃', tr: 'Hafif Rüzgâr', en: 'Soft Breeze', type: 'wind' }
  ];
  let ac = null;
  const active = {};
  function ensureCtx() {
    if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ac = new Ctx();
    return ac;
  }
  function makeNoiseBuffer(ctx) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      data[i] = (b0 + b1 + b2 + w * 0.08) * 0.5;
    }
    return buf;
  }
  function setChannel(id, vol) {
    const v = Math.max(0, Math.min(1, Number(vol) || 0));
    if (v <= 0.005) {
      if (active[id]) {
        try { active[id].src.stop(); } catch {}
        try { active[id].lfo?.stop(); } catch {}
        try { active[id].gain.disconnect(); } catch {}
        delete active[id];
      }
      return;
    }
    const ctx = ensureCtx();
    if (!ctx) return;
    if (active[id]) {
      active[id].gain.gain.setTargetAtTime(v * 0.28, ctx.currentTime, 0.08);
      return;
    }
    try {
      const gain = ctx.createGain();
      gain.gain.value = v * 0.28;
      gain.connect(ctx.destination);
      if (id === 'crickets') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = 3950;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 2.4;
        lfoGain.gain.value = v * 0.06;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        gain.gain.value = v * 0.06;
        osc.connect(gain);
        osc.start(); lfo.start();
        active[id] = { src: osc, lfo, gain };
      } else {
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(ctx);
        src.loop = true;
        const filt = ctx.createBiquadFilter();
        if (id === 'rain') { filt.type = 'bandpass'; filt.frequency.value = 1400; filt.Q.value = 0.55; }
        else if (id === 'fire') { filt.type = 'lowpass'; filt.frequency.value = 320; filt.Q.value = 0.9; }
        else { filt.type = 'bandpass'; filt.frequency.value = 540; filt.Q.value = 1.4; }
        src.connect(filt); filt.connect(gain);
        src.start();
        active[id] = { src, gain };
      }
    } catch {}
  }
  function stopAll() {
    for (const id of Object.keys(active)) setChannel(id, 0);
  }
  return { channels, setChannel, stopAll };
})();

/* === v0.23.0 Interactive Onboarding Guide & Garden Sign Slogans === */
window.GardenGuide = {
  seenKey: 'fiyonk-guide-seen-v1',
  steps: [
    {
      icon: '🌷',
      trTag: 'Hoş Geldin · Bahçen',
      enTag: 'Welcome · Your Garden',
      trTitle: 'Küçük Adımlarla Büyüyen Bahçe',
      enTitle: 'A Garden Grown by Tiny Steps',
      trBody: 'Büyük hedefleri gözünde büyütme! Burada her şey baskısız, yumuşak ve küçük bir başlangıçla ilerler.',
      enBody: 'No overwhelming pressure here — everything starts with one gentle, bite-sized step.',
      trTips: [
        '🌱 “2 dakika başla” tuşu başlamakta zorlandığın anlar için birebir.',
        '⚡ Günlük enerji pilini ve ruh halini seç, bahçen sana eşlik etsin.',
        '💗 Görev tamamladıkça çiçekler açar, kalp ve XP birikir.'
      ],
      enTips: [
        '🌱 Tap “Start 2 minutes” whenever getting started feels heavy.',
        '⚡ Pick your daily battery & mood stamp to match your pace.',
        '💗 Completed tasks bloom flowers and earn hearts & XP.'
      ]
    },
    {
      icon: '📚',
      trTag: 'Takvim · Planlayıcı',
      enTag: 'Calendar · Planner',
      trTitle: 'Kitap & Rutin Ekleme Çok Kolay!',
      enTitle: 'Effortless Books & Routines',
      trBody: 'Takvim sekmesinden kitaplarını veya günlük rutinlerini saniyeler içinde programına dağıtabilirsin.',
      enBody: 'Schedule study books or daily habits in seconds inside the Calendar tab.',
      trTips: [
        '✨ Hazır şablonlardan tek dokunuşla seç veya adını yazıp hemen ekle.',
        '🗓️ 7 / 14 / 30 / 45 gün ve “Her gün / Hafta içi” tuşlarıyla hızlan.',
        '📸 İstersen kitabın içindekiler sayfasını fotoğraflayıp otomatik konu planı çıkar.'
      ],
      enTips: [
        '✨ Use 1-tap quick templates or type a custom name and save.',
        '🗓️ Pick 7 / 14 / 30 / 45 days and weekday chips in one tap.',
        '📸 Optionally scan a table-of-contents photo for auto chapter plans.'
      ]
    },
    {
      icon: '⏳',
      trTag: 'Süre · Odak',
      enTag: 'Timer · Focus',
      trTitle: 'Görsel Sayaç & Kronometre',
      enTitle: 'Visual Timer & Stopwatch',
      trBody: 'Süre ekranı ve Bugün kartındaki sayaç sayesinde kalan zamanı somut biçimde görürsün.',
      enBody: 'See remaining time clearly with visual timers on both Today and Timer views.',
      trTips: [
        '🥧 Pasta, ⏳ Kum Saati ve ⭕ Halka görünümleri arasında tek dokunuşla geçiş yap.',
        '🕒 Sayaç dururken bile tahmini bitiş saati (~HH:MM) otomatik güncellenir.',
        '📺 Tam ekran büyük sayaç ve tur kayıtlı kronometre her an hazır.'
      ],
      enTips: [
        '🥧 Switch between Pie, Hourglass, and Ring visuals in one tap.',
        '🕒 Estimated finish time (~HH:MM) updates automatically even while paused.',
        '📺 Full-screen big timer and lap-ready stopwatch are always one tap away.'
      ]
    },
    {
      icon: '🗂️',
      trTag: 'Arşiv & Kartlar',
      enTag: 'Archive & Cards',
      trTitle: 'Soru Arşivi & Akıllı Kartlar',
      enTitle: 'Question Archive & Flashcards',
      trBody: 'Yapamadığın soruları kaybetme ve ezberlemen gereken bilgileri kolayca aklında tut.',
      enBody: 'Never lose a tricky question and lock key concepts into long-term memory.',
      trTips: [
        '📷 Yanlış veya boş soruları fotoğraflayıp tekrar tarihiyle Arşiv’e kaydet.',
        '🔍 Fotoğraftan metin okuma ilk kullanımda internetten indirilir, sonrasında cihazında çevrimdışı çalışır.',
        '🃏 Kartlar sekmesinde kendi mini bilgi kartlarını oluşturup tekrar et.'
      ],
      enTips: [
        '📷 Snap missed questions with a review date in Archive.',
        '🔍 OCR downloads once on first use, then runs offline right on your device.',
        '🃏 Build and drill bite-sized flashcards anytime.'
      ]
    },
    {
      icon: '👗',
      trTag: 'Atölye · Stil',
      enTag: 'Workshop · Style',
      trTitle: 'Dekorasyon, Gardırop & Tabela',
      enTitle: 'Decor, Wardrobe & Garden Sign',
      trBody: 'Bahçem sekmesinin “Bahçe & Kedi” ve “Atölye & Koleksiyon” alt sekmelerinde bahçeni canlı önizlemeyle süsle!',
      enBody: 'Customize your garden and buddy with a live preview inside the Garden & Workshop tabs.',
      trTips: [
        '🐾 Kedine özel isim ver, 8 hazır kombinden seç veya kendi kombinini kaydet.',
        '🪵 Bahçe Tabelası’na “Babam sağ olsun 🎀” gibi komik bir slogan ya da kendi sözünü as.',
        '🎀 Fiyonk atölyesinde saten, kadife, dantel ve simli özel fiyonklar tasarla.'
      ],
      enTips: [
        '🐾 Name your pet, pick from 8 outfits, or save your own combos.',
        '🪵 Hang a fun wooden sign or personal motto in your garden.',
        '🎀 Craft satin, velvet, lace, and glitter bows in the workshop.'
      ]
    },
    {
      icon: '🏆',
      trTag: 'Ödüller · Rozetler',
      enTag: 'Rewards · Badges',
      trTitle: 'Buketler, Rozetler & İkramlar',
      enTitle: 'Bouquets, Badges & Treats',
      trBody: 'Çalıştıkça bahçen çiçeklenir; ara versen bile topladığın fiyonklar ve rozetler sende kalır.',
      enBody: 'Your garden blooms as you go — even if you take a break, your bows and badges stay yours.',
      trTips: [
        '💐 Tamamladığın görevler haftalık çiçek buketleri ve yeni fiyonk renkleri açar.',
        '🏆 “İstatistik & Rozetler” alt sekmesinden haftalık hedeflerini ve rozetlerini takip et.',
        '🍪 Görev ödülleriyle yol arkadaşını sevindirebileceğin kedi ikramları kazan.'
      ],
      enTips: [
        '💐 Completed tasks grow weekly bouquets and unlock new bow colors.',
        '🏆 Track weekly goals and collectible badges in the Stats & Badges tab.',
        '🍪 Earn treats to boost your study buddy’s mood as you complete tasks.'
      ]
    },
    {
      icon: '👥',
      trTag: 'Sosyal · Bulut',
      enTag: 'Social · Cloud',
      trTitle: 'Arkadaşlar & Cihazlar Arası Eşitleme',
      enTitle: 'Friends & Cross-Device Sync',
      trBody: 'Ücretsiz hesabınla telefon ve bilgisayar arasında kaldığın yerden devam et, arkadaşlarınla birlikte çalış.',
      enBody: 'Sync seamlessly between phone and PC, and cheer on study buddies.',
      trTips: [
        '☁️ Hesabına giriş yaptığında plan, görev, XP ve kombinlerin bulutta eşitlenir; fotoğraflar bu cihazda saklanır.',
        '🍵 Sosyal Bahçe’den @kullanıcıadı ile arkadaş ekle, çay/çiçek ikram et ve panosuna not bırak.',
        '🐾 Bir arkadaşını seçip “Birlikte çalış” diyerek aynı anda odaklanabilirsin.'
      ],
      enTips: [
        '☁️ Sign in to sync plans, tasks, XP, and outfits across devices; photos stay on this device.',
        '🍵 Add friends by @username, send tea/flowers, and leave garden board notes.',
        '🐾 Tap “Study together” to co-focus side by side.'
      ]
    },
    {
      icon: '✨',
      trTag: 'Hızlı İpuçları',
      enTag: 'Quick Tips',
      trTitle: 'Kafan Karıştığında Yanındayım!',
      enTitle: 'Always One Tap Away!',
      trBody: 'Enerjin düşükse veya nereden başlayacağını bilemiyorsan bu 3 kurtarıcı tuşu mutlaka dene:',
      enBody: 'Whenever focus feels fuzzy, these 3 gentle shortcuts have your back:',
      trTips: [
        '🔋 “Sadece 1 Şey” modu ekrandaki her şeyi gizleyip tek bir göreve odaklanmanı sağlar.',
        '🎲 “Başlamakta zorlanıyorum” çekmecesindeki “Bana bir görev seç” senin yerine kolay bir görev seçer.',
        'ℹ️ Köşedeki “i” butonuna dokunarak bu rehberi istediğin zaman yeniden açabilirsin!'
      ],
      enTips: [
        '🔋 “Just 1 Thing” hides distractions and shows only one gentle task.',
        '🎲 “Pick a task for me” inside “Having trouble starting?” chooses an easy starter task.',
        'ℹ️ Tap the corner “i” button anytime to reopen this guide!'
      ]
    }
  ]
};

GardenSign = {
  presets: [
    { id: 'none', icon: '🚫', text: '', tr: 'Kapalı (Tabela yok)', en: 'Off (No sign)' },
    { id: 'babam', icon: '🎀', text: 'Babam sağ olsun 🎀', tr: 'Babam sağ olsun', en: 'Thanks to Dad' },
    { id: 'nazar', icon: '🧿', text: 'Maşallah de nazar değmesin 🧿', tr: 'Maşallah de nazar değmesin', en: 'No evil eye please' },
    { id: 'hatali', icon: '📞', text: 'Hatalıysam ara: 2 dk başla', tr: 'Hatalıysam ara: 2 dk başla', en: 'How’s my focus? Start 2m' },
    { id: 'rakip', icon: '🔥', text: 'Tek rakibim dünkü ben 🔥', tr: 'Tek rakibim dünkü ben', en: 'My only rival is yesterday' },
    { id: 'odak', icon: '☕', text: 'O şimdi odaklanıyor ☕', tr: 'O şimdi odaklanıyor', en: 'Currently in focus mode' },
    { id: 'cay', icon: '📚', text: 'Gönüllerde hedef, masada çay', tr: 'Gönüllerde hedef, masada çay', en: 'Big goals, warm tea' }
  ]
};

window.GardenDailyFlow = (() => {
  const anchors = [
    { id: 'wake', icon: '🌅', tr: 'Uyanınca', en: 'After waking up', band: 'morning' },
    { id: 'coffee', icon: '☕', tr: 'Kahveden / kahvaltıdan sonra', en: 'After coffee / breakfast', band: 'morning' },
    { id: 'lunch', icon: '🍽️', tr: 'Öğle yemeğinden sonra', en: 'After lunch', band: 'noon' },
    { id: 'home', icon: '🏠', tr: 'Eve / masaya geçince', en: 'After getting home', band: 'evening' },
    { id: 'bed', icon: '🌙', tr: 'Yatağa gitmeden önce', en: 'Before bed', band: 'night' }
  ];
  const bands = [
    { id: 'morning', icon: '🌅', tr: 'Sabah', en: 'Morning', from: 300, to: 719 },
    { id: 'noon', icon: '☀️', tr: 'Öğle', en: 'Midday', from: 720, to: 1019 },
    { id: 'evening', icon: '🌇', tr: 'Akşamüstü', en: 'Evening', from: 1020, to: 1259 },
    { id: 'night', icon: '🌙', tr: 'Gece', en: 'Night', from: 1260, to: 1440 }
  ];
  const templates = [
    {
      id: 'study',
      icon: '📚',
      tr: 'Ders & Odak Günü',
      en: 'Study & Focus Day',
      blocks: [
        { id: 't1', icon: '☕', mode: 'anchor', anchor: 'coffee', startMin: 570, duration: 15, core: true, tr: 'Güne ısınma & paragraf', en: 'Warm-up & reading' },
        { id: 't2', icon: '📐', mode: 'time', startMin: 630, duration: 40, core: true, tr: 'Ana ders bloğu', en: 'Main study block' },
        { id: 't3', icon: '🥗', mode: 'anchor', anchor: 'lunch', startMin: 810, duration: 20, core: false, tr: 'Kısa tekrar & kartlar', en: 'Quick review & cards' },
        { id: 't4', icon: '📝', mode: 'time', startMin: 930, duration: 35, core: true, tr: 'Soru çözümü', en: 'Practice questions' },
        { id: 't5', icon: '🌙', mode: 'anchor', anchor: 'bed', startMin: 1320, duration: 10, core: false, tr: 'Yarını seç & rahatla', en: 'Pick tomorrow & unwind' }
      ]
    },
    {
      id: 'cozy',
      icon: '🌤️',
      tr: 'Yumuşak Ev Günü',
      en: 'Cozy Soft Day',
      blocks: [
        { id: 'c1', icon: '💧', mode: 'anchor', anchor: 'wake', startMin: 600, duration: 10, core: true, tr: 'Su iç & masayı aç', en: 'Water & open desk' },
        { id: 'c2', icon: '📖', mode: 'time', startMin: 690, duration: 25, core: true, tr: 'Tek sakin çalışma bloğu', en: 'One gentle focus block' },
        { id: 'c3', icon: '🧘', mode: 'time', startMin: 900, duration: 15, core: false, tr: 'Esneme & yürüyüş', en: 'Stretch & walk' },
        { id: 'c4', icon: '🎀', mode: 'anchor', anchor: 'bed', startMin: 1300, duration: 10, core: true, tr: 'Günlük 1 sayfa okuma', en: 'Read 1 calm page' }
      ]
    },
    {
      id: 'owl',
      icon: '🦉',
      tr: 'Gece Kuşu Akışı',
      en: 'Night Owl Flow',
      blocks: [
        { id: 'o1', icon: '☀️', mode: 'anchor', anchor: 'lunch', startMin: 840, duration: 20, core: false, tr: 'Hafif başlangıç', en: 'Gentle warm-up' },
        { id: 'o2', icon: '🎧', mode: 'time', startMin: 1080, duration: 40, core: true, tr: 'Akşam odak oturumu', en: 'Evening focus session' },
        { id: 'o3', icon: '✨', mode: 'time', startMin: 1260, duration: 35, core: true, tr: 'Gece derin çalışma', en: 'Late-night deep work' },
        { id: 'o4', icon: '🍵', mode: 'anchor', anchor: 'bed', startMin: 1380, duration: 10, core: false, tr: 'Ekranı kapat & çay', en: 'Screens off & tea' }
      ]
    }
  ];
  function fmtMin(m) {
    const clamped = ((Math.round(m) % 1440) + 1440) % 1440;
    const h = String(Math.floor(clamped / 60)).padStart(2, '0');
    const mn = String(clamped % 60).padStart(2, '0');
    return h + ':' + mn;
  }
  function parseTime(str) {
    const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return 570;
    return Math.min(1435, Math.max(0, Number(m[1]) * 60 + Number(m[2])));
  }
  function effectiveDur(dur, pace) {
    const base = Math.max(5, Number(dur) || 15);
    if (pace === 'half') return Math.max(5, Math.round(base / 2));
    if (pace === 'core') return Math.min(base, 15);
    return base;
  }
  function bandForBlock(b) {
    if (b.mode === 'anchor') {
      const a = anchors.find(x => x.id === b.anchor);
      if (a) return a.band;
      return 'morning';
    }
    const sm = Number(b.startMin) || 540;
    if (sm < 300) return 'night';
    for (const bd of bands) {
      if (sm >= bd.from && sm <= bd.to) return bd.id;
    }
    return 'night';
  }
  function shiftToNow(blocks, doneIds, nowMin, bufferMin, pace) {
    const doneSet = new Set(doneIds || []);
    const timed = blocks.filter(b => b.mode === 'time' && !doneSet.has(b.id));
    if (!timed.length) return false;
    timed.sort((a, b) => (a.startMin || 0) - (b.startMin || 0));
    let cursor = Math.min(1420, Math.max(0, Math.round(nowMin)));
    for (const b of timed) {
      b.startMin = Math.min(1430, cursor);
      const dur = effectiveDur(b.duration, pace);
      cursor = Math.min(1430, b.startMin + dur + (Number(bufferMin) || 0));
    }
    return true;
  }
  return { anchors, bands, templates, fmtMin, parseTime, effectiveDur, bandForBlock, shiftToNow };
})();

window.GardenBodyDouble = {
  whispers: {
    tr: [
      'Ben de yanındaki masadayım, sakin sakin devam 🐾',
      'Sayfaları birlikte çeviriyoruz, acelemiz yok 📖',
      'Dikkatin kayarsa sorun değil, nazikçe buraya dön 🌷',
      'Şu an sadece önündeki satıra bakmak yeter ✨',
      'Harika gidiyorsun, ben de notlarımı alıyorum 🎀',
      'Bir yudum su içip devam edebiliriz 💧',
      'Mükemmel olmasına gerek yok, başlamış olman şahane 🌱',
      'Aynı odadayız gibi düşün, birlikte bitireceğiz 💛'
    ],
    en: [
      'I’m right here at the desk beside you, steady pace 🐾',
      'Flipping pages together — no rush at all 📖',
      'If your mind wandered, gently bring it back here 🌷',
      'Only the line right in front of you matters now ✨',
      'You’re doing great, I’m taking cozy notes too 🎀',
      'Take a tiny sip of water and keep going 💧',
      'Doesn’t need to be perfect — showing up is huge 🌱',
      'Think of us studying side by side, we’ve got this 💛'
    ]
  },
  pick(idx, lang) {
    const arr = this.whispers[lang === 'en' ? 'en' : 'tr'];
    return arr[Math.abs(idx) % arr.length];
  }
};

window.GardenFocusCam = (() => {
  // Explicit state machine:
  // 'off' -> 'requesting' -> 'calibrating' -> 'watching' -> 'interrupted' | 'error' -> 'off'
  let stream = null, timer = null, videoEl = null, canvas = null, ctx = null;
  let faceDet = null, hasFaceApi = false;
  let baseNorm = null, baseSkin = 0, prevLum = null;
  let awaySec = 0, stillSec = 0, alertCooldown = 0, calSamples = [];
  let phase = 'off', lastSignal = 'off', requestSeq = 0, activeReqId = 0;
  let sensitivity = 'balanced', thresholdSec = 15, stillEnabled = false, stillLimitSec = 90;
  let onState = null, onAlert = null, busy = false;
  let visHandler = null, boundTracks = [];

  const PRESETS = {
    relaxed:  { nccMin: 0.28, skinDrop: 0.30, stillMax: 0.9 },
    balanced: { nccMin: 0.44, skinDrop: 0.42, stillMax: 1.25 },
    strict:   { nccMin: 0.58, skinDrop: 0.55, stillMax: 1.65 }
  };

  function emit(nextPhase, signal, extra = {}) {
    const prevPhase = phase;
    const prevSig = lastSignal;
    phase = nextPhase;
    lastSignal = signal;
    const meaningfulChange = (prevPhase !== nextPhase) ||
      (signal === 'away' && prevSig !== 'away') ||
      (signal === 'still_alert' && prevSig !== 'still_alert') ||
      !!extra.meaningfulChange;
    if (onState) {
      onState({
        active: nextPhase === 'calibrating' || nextPhase === 'watching',
        phase: nextPhase,
        signal,
        meaningfulChange,
        reason: extra.reason || '',
        remaining: typeof extra.remaining === 'number' ? extra.remaining : thresholdSec,
        engine: hasFaceApi ? 'face' : 'vision'
      });
    }
  }

  function extractFeatures() {
    if (!videoEl || !ctx || videoEl.readyState < 2) return null;
    ctx.drawImage(videoEl, 0, 0, 64, 48);
    const data = ctx.getImageData(0, 0, 64, 48).data;
    // Subject ROI: center-upper box x:[10..54] (44px), y:[4..42] (38px) — stays strictly in RAM
    const n = 44 * 38;
    const lum = new Float32Array(n);
    let sum = 0, skinHits = 0, idx = 0;
    for (let y = 4; y < 42; y++) {
      for (let x = 10; x < 54; x++) {
        const p = (y * 64 + x) * 4;
        const r = data[p], g = data[p + 1], b = data[p + 2];
        const yv = 0.299 * r + 0.587 * g + 0.114 * b;
        lum[idx++] = yv;
        sum += yv;
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (yv > 45 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 175) skinHits++;
      }
    }
    const mean = sum / n;
    let varSum = 0;
    const norm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = lum[i] - mean;
      norm[i] = d;
      varSum += d * d;
    }
    const std = Math.sqrt(varSum / n) || 1;
    for (let i = 0; i < n; i++) norm[i] /= std;
    return { lum, norm, skin: skinHits / n };
  }

  function ncc(a, b) {
    if (!a || !b || a.length !== b.length) return 1;
    let dot = 0;
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    return dot / a.length;
  }

  function meanAbsDiff(a, b) {
    if (!a || !b || a.length !== b.length) return 0;
    let s = 0;
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
    return s / a.length;
  }

  function finalizeBaseline(samples) {
    if (!samples.length) return;
    const n = samples[0].norm.length;
    const avg = new Float32Array(n);
    let skinSum = 0;
    for (const s of samples) {
      skinSum += s.skin;
      for (let i = 0; i < n; i++) avg[i] += s.norm[i];
    }
    let varSum = 0;
    for (let i = 0; i < n; i++) {
      avg[i] /= samples.length;
      varSum += avg[i] * avg[i];
    }
    const std = Math.sqrt(varSum / n) || 1;
    for (let i = 0; i < n; i++) avg[i] /= std;
    baseNorm = avg;
    baseSkin = skinSum / samples.length;
    prevLum = samples[samples.length - 1].lum;
  }

  function cleanupResources() {
    busy = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (visHandler) {
      try { document.removeEventListener('visibilitychange', visHandler); } catch {}
      visHandler = null;
    }
    boundTracks.forEach(({ track, fn }) => {
      try { track.removeEventListener('ended', fn); } catch {}
    });
    boundTracks = [];
    if (stream) {
      try { stream.getTracks().forEach(t => t.stop()); } catch {}
      stream = null;
    }
    if (videoEl) {
      try { videoEl.pause(); } catch {}
      try { videoEl.srcObject = null; } catch {}
      videoEl = null;
    }
    canvas = null;
    ctx = null;
    faceDet = null;
    hasFaceApi = false;
    baseNorm = null;
    baseSkin = 0;
    prevLum = null;
    calSamples = [];
    awaySec = 0;
    stillSec = 0;
    alertCooldown = 0;
  }

  function stop(reason = '') {
    // Invalidate any pending getUserMedia request
    activeReqId = ++requestSeq;
    cleanupResources();
    if (reason === 'background' || reason === 'track_ended') {
      emit('interrupted', 'off', { reason, meaningfulChange: true });
    } else {
      emit('off', 'off', { reason, meaningfulChange: true });
    }
  }

  async function start(video, opts = {}) {
    // Prevent concurrent getUserMedia calls while already requesting
    if (phase === 'requesting') {
      return { ok: false, reason: 'busy' };
    }
    const myReq = ++requestSeq;
    activeReqId = myReq;
    cleanupResources();

    onState = opts.onState || onState || null;
    onAlert = opts.onAlert || onAlert || null;
    sensitivity = opts.sensitivity || 'balanced';
    thresholdSec = Math.max(8, Number(opts.thresholdSec) || 15);
    stillEnabled = !!opts.stillEnabled;
    stillLimitSec = Math.max(60, Number(opts.stillLimitSec) || 90);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      emit('error', 'off', { reason: 'unsupported', meaningfulChange: true });
      return { ok: false, reason: 'unsupported' };
    }

    emit('requesting', 'off', { meaningfulChange: true });

    let acquired = null;
    try {
      acquired = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false
      });
    } catch (e) {
      if (myReq !== activeReqId) return { ok: false, reason: 'cancelled' };
      const reason = e?.name === 'NotAllowedError' || e?.name === 'PermissionDeniedError' ? 'denied' : 'error';
      emit('error', 'off', { reason, meaningfulChange: true });
      return { ok: false, reason };
    }

    // Guard against stale async completion if stop() or a newer start() ran meanwhile
    if (myReq !== activeReqId || document.hidden) {
      try { acquired.getTracks().forEach(t => t.stop()); } catch {}
      if (document.hidden && myReq === activeReqId) {
        emit('interrupted', 'off', { reason: 'background', meaningfulChange: true });
      }
      return { ok: false, reason: 'cancelled' };
    }

    stream = acquired;
    videoEl = video;
    if (typeof window.FaceDetector === 'function') {
      try { faceDet = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); hasFaceApi = true; } catch {}
    }

    // Bind track.onended for Safari/OS camera interruptions
    stream.getVideoTracks().forEach((track) => {
      const fn = () => {
        if (myReq === activeReqId && (phase === 'calibrating' || phase === 'watching')) {
          stop('track_ended');
        }
      };
      track.addEventListener('ended', fn);
      boundTracks.push({ track, fn });
    });

    // Bind visibilitychange: stop cleanly when backgrounded; NEVER auto-restart silently on return
    visHandler = () => {
      if (document.hidden && (phase === 'calibrating' || phase === 'watching' || phase === 'requesting')) {
        stop('background');
      }
    };
    document.addEventListener('visibilitychange', visHandler);

    try {
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play();
    } catch {
      if (myReq !== activeReqId) return { ok: false, reason: 'cancelled' };
      cleanupResources();
      emit('error', 'off', { reason: 'play_failed', meaningfulChange: true });
      return { ok: false, reason: 'error' };
    }

    if (myReq !== activeReqId) {
      cleanupResources();
      return { ok: false, reason: 'cancelled' };
    }

    canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 48;
    ctx = canvas.getContext('2d', { willReadFrequently: true });
    emit('calibrating', 'calibrating', { meaningfulChange: true, remaining: thresholdSec });

    timer = setInterval(async () => {
      if (myReq !== activeReqId || (phase !== 'calibrating' && phase !== 'watching') || busy) return;
      if (document.hidden) { stop('background'); return; }
      busy = true;
      try {
        const feat = extractFeatures();
        if (!feat) return;

        // 1. Multi-sample baseline calibration (first 1.5s = 3 samples)
        if (!baseNorm) {
          calSamples.push(feat);
          if (calSamples.length >= 3) {
            finalizeBaseline(calSamples);
            calSamples = [];
            emit('watching', 'present', { meaningfulChange: true, remaining: thresholdSec });
          }
          return;
        }

        const pr = PRESETS[sensitivity] || PRESETS.balanced;
        const corr = ncc(feat.norm, baseNorm);
        const skinRatio = baseSkin > 0.025 ? Math.min(1.5, feat.skin / baseSkin) : 1;
        const motion = meanAbsDiff(feat.lum, prevLum);
        prevLum = feat.lum;

        let faceSeen = null;
        if (hasFaceApi && faceDet && videoEl && videoEl.readyState >= 2) {
          try {
            const faces = await faceDet.detect(videoEl);
            faceSeen = faces && faces.length > 0;
          } catch { hasFaceApi = false; }
        }
        if (myReq !== activeReqId) return;

        const absCorr = Math.abs(corr);
        let presentScore = 0;
        if (faceSeen === true) {
          presentScore = 95;
        } else if (faceSeen === false) {
          const structOk = absCorr >= pr.nccMin;
          const skinOk = baseSkin > 0.025 ? skinRatio >= pr.skinDrop : structOk;
          presentScore = (structOk && skinOk) ? 72 : (structOk || skinOk) ? 42 : 12;
        } else {
          const cScore = Math.max(0, Math.min(1, (absCorr - 0.15) / 0.65));
          const sScore = baseSkin > 0.025 ? Math.max(0, Math.min(1, skinRatio / 0.85)) : cScore;
          presentScore = Math.round((cScore * 0.5 + sScore * 0.5) * 100);
        }

        const isAway = (faceSeen === false && presentScore < 48) ||
                       (faceSeen === null && (baseSkin > 0.025
                         ? (skinRatio < pr.skinDrop || (absCorr < pr.nccMin && skinRatio < 0.72))
                         : (absCorr < pr.nccMin)));
        const isUnstable = !isAway && presentScore < 62;
        const isStill = !isAway && motion < pr.stillMax;

        if (alertCooldown > 0) alertCooldown = Math.max(0, alertCooldown - 0.5);

        if (isAway) {
          awaySec += 0.5;
          stillSec = Math.max(0, stillSec - 0.5);
        } else {
          awaySec = Math.max(0, awaySec - 1.5);
          if (stillEnabled && isStill) stillSec += 0.5;
          else stillSec = Math.max(0, stillSec - 2);
        }

        const effectiveStillLimit = Math.max(60, stillLimitSec);
        const awayTriggered = awaySec >= thresholdSec;
        const stillTriggered = stillEnabled && stillSec >= effectiveStillLimit;
        const remAway = Math.max(0, Math.ceil(thresholdSec - awaySec));
        const remStill = Math.max(0, Math.ceil(effectiveStillLimit - stillSec));

        if ((awayTriggered || stillTriggered) && alertCooldown === 0) {
          alertCooldown = Math.max(12, thresholdSec);
          const kind = awayTriggered ? 'away' : 'still_alert';
          if (onAlert) onAlert(kind);
          emit('watching', kind, { meaningfulChange: true, remaining: 0 });
        } else {
          const sig = isAway ? 'away_drifting' : isUnstable ? 'unstable' : 'present';
          const rem = isAway ? remAway : remStill;
          emit('watching', sig, { meaningfulChange: false, remaining: rem });
        }
      } finally {
        busy = false;
      }
    }, 500);

    return { ok: true, engine: hasFaceApi ? 'face' : 'vision' };
  }

  function recalibrate() {
    if (phase !== 'calibrating' && phase !== 'watching') return;
    baseNorm = null; calSamples = []; awaySec = 0; stillSec = 0; alertCooldown = 0;
    emit('calibrating', 'calibrating', { meaningfulChange: true, remaining: thresholdSec });
  }

  function setOptions(opts = {}) {
    if (opts.sensitivity) sensitivity = opts.sensitivity;
    if (opts.thresholdSec) thresholdSec = Math.max(8, Number(opts.thresholdSec) || 15);
    if (typeof opts.stillEnabled === 'boolean') {
      stillEnabled = opts.stillEnabled;
      if (!stillEnabled) stillSec = 0;
    }
    if (opts.stillLimitSec) stillLimitSec = Math.max(60, Number(opts.stillLimitSec) || 90);
  }

  function isActive() { return phase === 'calibrating' || phase === 'watching'; }
  function getPhase() { return phase; }
  return { start, stop, recalibrate, setOptions, isActive, getPhase };
})();


/* ============================================================
   v0.29.0 — Visual Time Blindness Engine (Time Timer Pie,
   Animated Hourglass, Phase Colors & Mini Clock Slices)
   ============================================================ */
window.GardenVisualTime = (function () {
  function phaseInfo(remRatio, lang) {
    const r = Math.max(0, Math.min(1, Number.isFinite(remRatio) ? remRatio : 1));
    if (r > 0.5) {
      return {
        band: 'green',
        color: '#58b787',
        colorDark: '#3d986b',
        soft: 'rgba(88, 183, 135, 0.16)',
        glow: 'rgba(88, 183, 135, 0.34)',
        label: lang === 'en' ? '🌿 Plenty of time' : '🌿 Bol vaktin var'
      };
    }
    if (r > 0.2) {
      return {
        band: 'amber',
        color: '#e59a38',
        colorDark: '#c97e20',
        soft: 'rgba(229, 154, 56, 0.17)',
        glow: 'rgba(229, 154, 56, 0.36)',
        label: lang === 'en' ? '🌤️ Past halfway' : '🌤️ Yarıyı geçtin'
      };
    }
    return {
      band: 'coral',
      color: '#e0637d',
      colorDark: '#c24762',
      soft: 'rgba(224, 99, 125, 0.17)',
      glow: 'rgba(224, 99, 125, 0.38)',
      label: lang === 'en' ? '🌸 Final stretch' : '🌸 Son düzlük'
    };
  }

  function setupCanvas(canvas, cssSize) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = cssSize || canvas.clientWidth || 180;
    const px = Math.round(size * dpr);
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    return { ctx, size };
  }

  function drawPie(canvas, remRatio, totalMin, opts) {
    const o = opts || {};
    const setup = setupCanvas(canvas, o.size || 180);
    if (!setup) return;
    const { ctx, size } = setup;
    const cx = size / 2, cy = size / 2;
    const R = size * 0.44;
    const r = Math.max(0, Math.min(1, Number.isFinite(remRatio) ? remRatio : 1));
    const ph = phaseInfo(r, o.lang);
    const isDark = document.documentElement.dataset.theme === 'night';

    // Outer soft bezel
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R + size * 0.035, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#2c2233' : '#fffaf4';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : 'rgba(130, 88, 108, 0.16)';
    ctx.stroke();

    // Inner dial face
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#211928' : '#f7efe6';
    ctx.fill();

    // Remaining time wedge (shrinks clockwise toward 12 o'clock, like Time Timer)
    if (r > 0.002) {
      const startAngle = -Math.PI / 2;
      const endAngle = startAngle + Math.PI * 2 * r;
      const grad = ctx.createRadialGradient(cx, cy, R * 0.08, cx, cy, R);
      grad.addColorStop(0, ph.color);
      grad.addColorStop(1, ph.colorDark);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R * 0.94, startAngle, endAngle, false);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Soft inner highlight on wedge
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R * 0.94, startAngle, endAngle, false);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = Math.max(1, size * 0.01);
      ctx.stroke();
    }

    // Dial tick marks (12 major ticks; 60 minor ticks if size >= 150)
    const ticks = size >= 150 ? 60 : 12;
    for (let i = 0; i < ticks; i++) {
      const major = ticks === 12 || i % 5 === 0;
      const a = -Math.PI / 2 + (i / ticks) * Math.PI * 2;
      const r1 = R * (major ? 0.80 : 0.88);
      const r2 = R * 0.96;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.strokeStyle = major
        ? (isDark ? 'rgba(255,245,250,0.62)' : 'rgba(72,42,58,0.45)')
        : (isDark ? 'rgba(255,245,250,0.22)' : 'rgba(72,42,58,0.16)');
      ctx.lineWidth = major ? Math.max(1.5, size * 0.014) : 1;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Quarter numbers on medium/large dials (totalMin scaled: e.g. 0, 1/4, 1/2, 3/4)
    if (size >= 150 && totalMin > 0) {
      ctx.fillStyle = isDark ? 'rgba(255,240,248,0.72)' : 'rgba(78,44,62,0.62)';
      ctx.font = '700 ' + Math.round(size * 0.068) + 'px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const q = [0, 0.25, 0.5, 0.75];
      q.forEach((frac) => {
        const a = -Math.PI / 2 + frac * Math.PI * 2;
        const lbl = frac === 0 ? String(Math.round(totalMin)) : String(Math.round(totalMin * frac));
        const tx = cx + Math.cos(a) * (R * 0.65);
        const ty = cy + Math.sin(a) * (R * 0.65);
        ctx.fillText(lbl, tx, ty);
      });
    }

    // Center cozy knob
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, size * 0.052), 0, Math.PI * 2);
    ctx.fillStyle = isDark ? '#3a2d44' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    ctx.strokeStyle = ph.colorDark;
    ctx.stroke();

    // Small moving pointer hand at remaining edge
    if (r > 0.005 && r < 0.998) {
      const edgeA = -Math.PI / 2 + Math.PI * 2 * r;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(edgeA) * (R * 0.90), cy + Math.sin(edgeA) * (R * 0.90));
      ctx.strokeStyle = isDark ? '#fff5fa' : '#4a2b3b';
      ctx.lineWidth = Math.max(1.8, size * 0.016);
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHourglass(canvas, remRatio, running, opts) {
    const o = opts || {};
    const setup = setupCanvas(canvas, o.size || 180);
    if (!setup) return;
    const { ctx, size } = setup;
    const r = Math.max(0, Math.min(1, Number.isFinite(remRatio) ? remRatio : 1));
    const ph = phaseInfo(r, o.lang);
    const isDark = document.documentElement.dataset.theme === 'night';

    const cx = size / 2;
    const topY = size * 0.14;
    const botY = size * 0.86;
    const midY = size * 0.50;
    const halfW = size * 0.27;
    const neckW = Math.max(3, size * 0.032);
    const capH = Math.max(6, size * 0.055);
    const capW = halfW * 1.24;

    ctx.save();

    // Soft glowing backdrop halo
    const bgGrad = ctx.createRadialGradient(cx, midY, size * 0.05, cx, midY, size * 0.45);
    bgGrad.addColorStop(0, ph.soft);
    bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    ctx.arc(cx, midY, size * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Helper: glass bulb silhouette path
    function traceGlass() {
      ctx.beginPath();
      ctx.moveTo(cx - halfW, topY);
      ctx.lineTo(cx + halfW, topY);
      ctx.bezierCurveTo(cx + halfW, midY - size * 0.06, cx + neckW, midY - size * 0.04, cx + neckW, midY);
      ctx.bezierCurveTo(cx + neckW, midY + size * 0.04, cx + halfW, midY + size * 0.06, cx + halfW, botY);
      ctx.lineTo(cx - halfW, botY);
      ctx.bezierCurveTo(cx - halfW, midY + size * 0.06, cx - neckW, midY + size * 0.04, cx - neckW, midY);
      ctx.bezierCurveTo(cx - neckW, midY - size * 0.04, cx - halfW, midY - size * 0.06, cx - halfW, topY);
      ctx.closePath();
    }

    // Glass fill
    traceGlass();
    ctx.fillStyle = isDark ? 'rgba(255,245,252,0.07)' : 'rgba(255,252,248,0.82)';
    ctx.fill();

    // Clip to glass interior for sand
    ctx.save();
    traceGlass();
    ctx.clip();

    const bulbH = midY - topY;
    // Top sand (drains downward)
    if (r > 0.005) {
      const topSandH = bulbH * Math.pow(r, 0.72);
      const sandTopY = midY - topSandH;
      const sandGrad = ctx.createLinearGradient(cx, sandTopY, cx, midY);
      sandGrad.addColorStop(0, ph.color);
      sandGrad.addColorStop(1, ph.colorDark);
      ctx.fillStyle = sandGrad;
      ctx.fillRect(cx - halfW - 4, sandTopY, (halfW + 4) * 2, topSandH + 2);

      // Gentle dimple curve at top sand surface
      ctx.beginPath();
      ctx.ellipse(cx, sandTopY, halfW * 0.9, Math.max(2, size * 0.022), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fill();
    }

    // Bottom sand mound (grows upward)
    const elapsed = 1 - r;
    if (elapsed > 0.005) {
      const botSandH = bulbH * Math.pow(elapsed, 0.78) * 0.92;
      const peakY = botY - botSandH;
      const bGrad = ctx.createLinearGradient(cx, peakY, cx, botY);
      bGrad.addColorStop(0, ph.color);
      bGrad.addColorStop(1, ph.colorDark);
      ctx.beginPath();
      ctx.moveTo(cx - halfW - 4, botY + 2);
      ctx.lineTo(cx - halfW - 4, botY - botSandH * 0.52);
      ctx.quadraticCurveTo(cx, peakY - size * 0.05, cx + halfW + 4, botY - botSandH * 0.52);
      ctx.lineTo(cx + halfW + 4, botY + 2);
      ctx.closePath();
      ctx.fillStyle = bGrad;
      ctx.fill();
    }

    // Falling sand stream when running
    if (running && r > 0.005) {
      const t = (Date.now() % 600) / 600;
      ctx.beginPath();
      ctx.moveTo(cx, midY - 2);
      ctx.lineTo(cx, botY - bulbH * Math.pow(elapsed, 0.78) * 0.85);
      ctx.strokeStyle = ph.color;
      ctx.lineWidth = Math.max(1.8, size * 0.018);
      ctx.setLineDash([Math.max(3, size * 0.03), Math.max(2, size * 0.02)]);
      ctx.lineDashOffset = -t * size * 0.1;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();

    // Glass outline & specular highlight
    traceGlass();
    ctx.lineWidth = Math.max(1.8, size * 0.018);
    ctx.strokeStyle = isDark ? 'rgba(255,240,248,0.34)' : 'rgba(122, 82, 98, 0.34)';
    ctx.stroke();

    // Specular shine
    ctx.beginPath();
    ctx.moveTo(cx - halfW * 0.68, topY + size * 0.06);
    ctx.quadraticCurveTo(cx - halfW * 0.58, midY - size * 0.12, cx - neckW * 2.1, midY - size * 0.05);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1.5, size * 0.015);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Cozy wooden caps (top & bottom)
    function drawCap(y) {
      const x = cx - capW;
      const w = capW * 2;
      const rad = capH / 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x, y, w, capH, rad) : ctx.rect(x, y, w, capH);
      ctx.fillStyle = isDark ? '#7a5a6e' : '#8d5d46';
      ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(65,36,24,0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    drawCap(topY - capH * 0.85);
    drawCap(botY - capH * 0.15);

    ctx.restore();
  }

  function makeMiniPieSvg(mins, color) {
    const frac = Math.max(0.03, Math.min(1, mins / 60));
    const r = 14, cx = 18, cy = 18;
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 36 36');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('tbMiniPie');

    const bg = document.createElementNS(svgNS, 'circle');
    bg.setAttribute('cx', cx); bg.setAttribute('cy', cy); bg.setAttribute('r', r);
    bg.setAttribute('fill', 'var(--soft, #f3e9e2)');
    bg.setAttribute('stroke', 'var(--border-subtle, rgba(120,80,95,0.2))');
    bg.setAttribute('stroke-width', '1.5');
    svg.appendChild(bg);

    if (frac >= 0.999) {
      const full = document.createElementNS(svgNS, 'circle');
      full.setAttribute('cx', cx); full.setAttribute('cy', cy); full.setAttribute('r', r - 1);
      full.setAttribute('fill', color || '#58b787');
      svg.appendChild(full);
    } else {
      const a = -Math.PI / 2 + frac * Math.PI * 2;
      const x = cx + Math.cos(a) * (r - 1);
      const y = cy + Math.sin(a) * (r - 1);
      const large = frac > 0.5 ? 1 : 0;
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', `M ${cx} ${cy} L ${cx} ${cy - (r - 1)} A ${r - 1} ${r - 1} 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`);
      path.setAttribute('fill', color || '#58b787');
      svg.appendChild(path);
    }
    return svg;
  }

  return { phaseInfo, drawPie, drawHourglass, makeMiniPieSvg };
})();


// ============================================================
// STAGE 3A (v0.34.0-alpha.2): GardenTaskStore — Schema & Pure Read-Only Runtime
// Strictly pure & read-only: NEVER mutates input, NEVER writes storage,
// TaskStoreData is 100% JSON-serializable (ZERO functions/Map/Set/Date).
// ============================================================
(function(global){
 'use strict';

 const SCHEMA_VERSION = 1;
 const PLAN_GENERATED_TYPES = new Set(['book', 'routine', 'weekly', 'flow']);
 const VALID_TIME_BUCKETS = new Set(['morning', 'noon', 'evening']);
 const LEGACY_WEEK_MAP = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };
 const BUCKET_DEFAULT_MINUTE = { morning: 9 * 60, noon: 13 * 60, evening: 18 * 60 };

 // Deterministic FNV-1a 32-bit hex hash (8 chars, pure, zero Date.now)
 function fnv1a8(str){
  let h = 0x811c9dc5;
  const s = String(str == null ? '' : str);
  for(let i = 0; i < s.length; i++){
   h ^= s.charCodeAt(i);
   h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
 }

 // Gate 1: Strict YYYY-MM-DD validator -> { date: string|null, invalid: boolean }
 function normalizeDate(raw){
  if(raw === null || raw === undefined || raw === '') return { date: null, invalid: false };
  if(typeof raw !== 'string') return { date: null, invalid: true };
  const s = raw.trim();
  if(!s) return { date: null, invalid: false };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if(!m) return { date: null, invalid: true };
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  if(y < 1900 || y > 2200 || mo < 1 || mo > 12 || d < 1 || d > 31) return { date: null, invalid: true };
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if(dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d){
   return { date: null, invalid: true };
  }
  return { date: s, invalid: false };
 }

 // Gate 2: Split plannedTime (HH:MM only) and timeBucket ('morning'|'noon'|'evening'|null)
 function normalizePlannedTime(raw){
  if(typeof raw !== 'string') return null;
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(raw.trim());
  return m ? (m[1] + ':' + m[2]) : null;
 }

 function normalizeTimeBucket(raw){
  if(typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return VALID_TIME_BUCKETS.has(v) ? v : null;
 }

 // Gate 7: ISO weekday normalization (1=Mon..7=Sun)
 function toIsoWeekday(raw, hint){
  if(typeof raw === 'string'){
   const low = raw.trim().toLowerCase();
   if(LEGACY_WEEK_MAP[low]) return LEGACY_WEEK_MAP[low];
   const num = Number(low);
   if(Number.isInteger(num)) return toIsoWeekday(num, hint);
   return null;
  }
  if(typeof raw === 'number' && Number.isInteger(raw)){
   if(raw === 0) return 7; // JS Sun (0) -> ISO Sun (7)
   if(raw >= 1 && raw <= 7) return raw;
  }
  return null;
 }

 function normalizeWeekDays(arr, hint){
  if(!Array.isArray(arr)) return null;
  const set = new Set();
  for(const item of arr){
   const iso = toIsoWeekday(item, hint);
   if(iso !== null) set.add(iso);
  }
  return Array.from(set).sort((a, b) => a - b);
 }

 // Pure local calendar helpers (read-only, never writes to existing sessions)
 function toLocalMonthKey(epochMs){
  const dt = new Date(Number.isFinite(Number(epochMs)) ? Number(epochMs) : Date.now());
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0');
 }

 function toLocalDateKey(epochMs){
  const dt = new Date(Number.isFinite(Number(epochMs)) ? Number(epochMs) : Date.now());
  return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
 }

 // Pure date arithmetic (UTC-safe for YYYY-MM-DD calendar dates)
 function addDays(isoDate, delta){
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.getUTCFullYear() + '-' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '-' + String(dt.getUTCDate()).padStart(2, '0');
 }

 function isoWeekdayOfDate(isoDate){
  const [y, m, d] = isoDate.split('-').map(Number);
  const jsDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
 }

 function jsWeekdayOfDate(isoDate){
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
 }

 // Pure unwrapper: supports direct schema-4 object OR CapacitorStorage.garden-state-v1 wrapper
 function unwrapRawState(input){
  if(!input || typeof input !== 'object') return { state: {}, unwrappedFrom: 'direct', invalidWrapper: false };
  const wrapperKeys = ['CapacitorStorage.garden-state-v1', 'garden-state-v1'];
  for(const wk of wrapperKeys){
   if(Object.prototype.hasOwnProperty.call(input, wk) && !Array.isArray(input.baseDays) && !input.planner){
    const rawVal = input[wk];
    if(typeof rawVal === 'string'){
     try{
      const parsed = JSON.parse(rawVal);
      if(parsed && typeof parsed === 'object') return { state: parsed, unwrappedFrom: wk, invalidWrapper: false };
     }catch(_){
      return { state: {}, unwrappedFrom: wk, invalidWrapper: true };
     }
    }else if(rawVal && typeof rawVal === 'object'){
     return { state: rawVal, unwrappedFrom: wk, invalidWrapper: false };
    }
   }
  }
  return { state: input, unwrappedFrom: 'direct', invalidWrapper: false };
 }

 // Pure legacy entries(p) replica (read-only, exact same math as v0.33.2)
 function expandLegacyPlanEntries(p){
  const bNorm = normalizeDate(p && p.begin);
  const eNorm = normalizeDate(p && p.end);
  if(!bNorm.date || !eNorm.date || bNorm.date > eNorm.date) return [];
  const weekArr = Array.isArray(p.week) ? p.week : [0, 1, 2, 3, 4, 5, 6];
  const dates = [];
  let guard = 0;
  for(let d = bNorm.date; d <= eNorm.date && guard < 1500; d = addDays(d, 1), guard++){
   if(weekArr.includes(jsWeekdayOfDate(d))) dates.push(d);
  }
  const firstVal = Number(p.first) || 1;
  const lastVal = Number(p.last) || firstVal;
  const count = Math.max(1, lastVal - firstVal + 1);
  const n = p.book ? Math.min(count, dates.length) : dates.length;
  const out = [];
  for(let i = 0; i < n; i++){
   const d = dates[n === 1 ? 0 : Math.round(i * (dates.length - 1) / (n - 1))];
   const f = firstVal + Math.floor(i * count / n);
   const l = firstVal + Math.floor((i + 1) * count / n) - 1;
   let detail = p.book
    ? (p.unit || 'Sayfa') + ' ' + f + (f === l ? '' : '–' + l)
    : (p.unit || 'Rutin') + ' · ' + lastVal + ' dk' + (p.note ? ' · ' + p.note : '');
   if(p.book && Array.isArray(p.chapters) && p.chapters.length){
    const topics = p.chapters.filter((t, idx) => t.page <= l && ((p.chapters[idx + 1] && p.chapters[idx + 1].page) ?? Infinity) > f);
    if(topics.length) detail += ' · ' + topics.map(t => t.name).join(' / ');
   }
   const oldId = p.id + '/' + d + '/' + detail;
   out.push({
    oldId, date: d, name: p.name || '', detail,
    isBook: !!p.book, unit: p.unit || (p.book ? 'Sayfa' : 'dk'),
    startUnit: p.book ? f : null, endUnit: p.book ? l : null,
    mins: p.book ? null : (Number(p.last) || null),
    segmentIndex: i
   });
  }
  return out;
 }

 // Deterministic ID allocator with collision suffixing (_c2, _c3, ...)
 function createIdAllocator(){
  const used = new Set();
  return function allocate(baseId){
   if(!used.has(baseId)){ used.add(baseId); return baseId; }
   let n = 2;
   while(used.has(baseId + '_c' + n)) n++;
   const finalId = baseId + '_c' + n;
   used.add(finalId);
   return finalId;
  };
 }

 // Requirement 3: Unified chronological sortMinute (plannedTime > bucket default > Infinity)
 function computeSortMinute(item){
  if(!item) return Infinity;
  const pt = normalizePlannedTime(item.plannedTime);
  if(pt){
   const parts = pt.split(':');
   return Number(parts[0]) * 60 + Number(parts[1]);
  }
  const tb = normalizeTimeBucket(item.timeBucket);
  if(tb && Object.prototype.hasOwnProperty.call(BUCKET_DEFAULT_MINUTE, tb)){
   return BUCKET_DEFAULT_MINUTE[tb];
  }
  return Infinity;
 }

 function compareIdsDeterministic(aId, bId){
  const a = String(aId || ''), b = String(bId || '');
  return a < b ? -1 : (a > b ? 1 : 0);
 }

 // New UI chronological comparator: sortMinute -> legacyParityOrder -> deterministic id
 function compareTasksChronological(a, b){
  const mA = computeSortMinute(a), mB = computeSortMinute(b);
  if(mA !== mB) return mA - mB;
  const oA = (a && typeof a.legacyParityOrder === 'number') ? a.legacyParityOrder : 999999;
  const oB = (b && typeof b.legacyParityOrder === 'number') ? b.legacyParityOrder : 999999;
  if(oA !== oB) return oA - oB;
  return compareIdsDeterministic(a && a.id, b && b.id);
 }

 // Legacy parity comparator: exact legacy rows(date) order
 function compareTasksLegacyParity(a, b){
  const oA = (a && typeof a.legacyParityOrder === 'number') ? a.legacyParityOrder : 999999;
  const oB = (b && typeof b.legacyParityOrder === 'number') ? b.legacyParityOrder : 999999;
  if(oA !== oB) return oA - oB;
  return compareIdsDeterministic(a && a.id, b && b.id);
 }

 // Reversible visibility check: parent PlanDefinition.status controls future todo visibility
 // without destructively mutating TaskOccurrence.status
 function isItemVisibleInActiveView(item, planMap, refToday){
  if(!item) return false;
  if(item.status === 'archived' || item.status === 'skipped') return false;
  if(item.parentPlanId && planMap && planMap.has(item.parentPlanId)){
   const parent = planMap.get(item.parentPlanId);
   if(parent.status === 'paused' && item.status === 'todo' && (!refToday || !item.date || item.date >= refToday)){
    return false;
   }
   if(parent.status === 'archived' && item.status !== 'done'){
    return false;
   }
  }
  return true;
 }

 // Requirement 2: Runtime validator proving TaskStoreData is 100% JSON-serializable
 function assertPureSerializableData(data){
  const seen = new Set();
  function walk(val, path){
   if(val === null) return;
   const t = typeof val;
   if(t === 'string' || t === 'boolean') return;
   if(t === 'number'){
    if(!Number.isFinite(val)) throw new TypeError('Non-finite number at ' + path);
    return;
   }
   if(t === 'function' || t === 'symbol' || t === 'bigint' || t === 'undefined'){
    throw new TypeError('Non-JSON type (' + t + ') at ' + path);
   }
   if(val instanceof Date || val instanceof Map || val instanceof Set || val instanceof RegExp){
    throw new TypeError('Non-plain object (' + Object.prototype.toString.call(val) + ') at ' + path);
   }
   if(seen.has(val)) throw new TypeError('Circular reference at ' + path);
   seen.add(val);
   if(Array.isArray(val)){
    for(let i = 0; i < val.length; i++) walk(val[i], path + '[' + i + ']');
   }else{
    for(const k of Object.keys(val)) walk(val[k], path + '.' + k);
   }
   seen.delete(val);
  }
  walk(data, 'TaskStoreData');
  return true;
 }

 // Requirement 4: Pure Book Segment Redistribution Preview (stable IDs, frozen done, monotonic nextOccurrenceSequence)
 function redistributeBookPlanPreview(planDef, existingOccurrences, updatedConfig){
  if(!planDef || typeof planDef !== 'object') throw new TypeError('planDef required');
  const cfg = updatedConfig || {};
  const beginDate = normalizeDate(cfg.beginDate || planDef.beginDate).date;
  const endDate = normalizeDate(cfg.endDate || planDef.endDate).date;
  if(!beginDate || !endDate || beginDate > endDate){
   throw new Error('Invalid redistribution date range');
  }
  const isoWeekDays = Array.isArray(cfg.weekDays)
   ? normalizeWeekDays(cfg.weekDays)
   : (Array.isArray(planDef.weekDays) && planDef.weekDays.length ? planDef.weekDays.slice() : [1, 2, 3, 4, 5, 6, 7]);
  const weekSet = new Set(isoWeekDays);

  const unitCfg = planDef.unitConfig || { unit: 'Sayfa', first: 1, last: 1, chapters: [] };
  const unitName = String(cfg.unit || unitCfg.unit || 'Sayfa');
  const totalFirst = Number(cfg.first != null ? cfg.first : unitCfg.first) || 1;
  const totalLast = Number(cfg.last != null ? cfg.last : unitCfg.last) || totalFirst;

  const mine = (existingOccurrences || [])
   .filter(o => o && o.parentPlanId === planDef.id)
   .map(o => ({ ...o, progress: o.progress ? { ...o.progress } : null, legacyRef: o.legacyRef ? { ...o.legacyRef } : null }));

  // 1) Freeze all done segments untouched (id, occurrenceId, scheduledDate, date, progress)
  const doneSegments = mine.filter(o => o.status === 'done');
  const todoSegments = mine
   .filter(o => o.status === 'todo')
   .sort((a, b) => {
    const da = a.scheduledDate || a.date || '';
    const db = b.scheduledDate || b.date || '';
    return da !== db ? (da < db ? -1 : 1) : compareIdsDeterministic(a.id, b.id);
   });
  const otherSegments = mine.filter(o => o.status !== 'done' && o.status !== 'todo');

  // Determine remaining uncovered unit range after frozen done segments
  let remFirst = totalFirst;
  for(const dSeg of doneSegments){
   if(dSeg.progress && Number.isFinite(Number(dSeg.progress.end))){
    remFirst = Math.max(remFirst, Number(dSeg.progress.end) + 1);
   }
  }
  const doneDateSet = new Set(doneSegments.map(d => d.scheduledDate || d.date).filter(Boolean));

  // Build target active dates for remaining todo segments
  const targetDates = [];
  let guard = 0;
  for(let d = beginDate; d <= endDate && guard < 1500; d = addDays(d, 1), guard++){
   if(weekSet.has(isoWeekdayOfDate(d)) && !doneDateSet.has(d)) targetDates.push(d);
  }
  const remCount = Math.max(0, totalLast - remFirst + 1);
  const segTargetCount = remCount > 0 ? Math.min(remCount, targetDates.length) : 0;
  const chosenDates = [];
  for(let i = 0; i < segTargetCount; i++){
   const idx = segTargetCount === 1 ? 0 : Math.round(i * (targetDates.length - 1) / (segTargetCount - 1));
   chosenDates.push(targetDates[idx]);
  }

  // 2) Match existing todo segments to chosenDates preserving id & occurrenceId
  const usedTodoIds = new Set();
  const dateToMatched = new Map();
  // Pass A: exact scheduledDate / date match
  for(const td of chosenDates){
   const exact = todoSegments.find(o => !usedTodoIds.has(o.id) && (o.scheduledDate === td || o.date === td));
   if(exact){
    usedTodoIds.add(exact.id);
    dateToMatched.set(td, exact);
   }
  }
  // Pass B: reuse unmatched existing todo segments for shifted dates (preserving id & occurrenceId!)
  const remainingTodos = todoSegments.filter(o => !usedTodoIds.has(o.id));
  let reuseCursor = 0;
  let nextSeq = Math.max(1, Number(planDef.nextOccurrenceSequence) || (mine.length + 1));
  const activeResultTodos = [];

  for(let i = 0; i < chosenDates.length; i++){
   const td = chosenDates[i];
   const f = remFirst + Math.floor(i * remCount / segTargetCount);
   const l = remFirst + Math.floor((i + 1) * remCount / segTargetCount) - 1;
   const newDesc = unitName + ' ' + f + (f === l ? '' : '–' + l);
   const newProgress = { unit: unitName, start: f, end: l };

   if(dateToMatched.has(td)){
    const matched = dateToMatched.get(td);
    activeResultTodos.push({
     ...matched,
     date: td,
     description: newDesc,
     progress: newProgress
    });
   }else if(reuseCursor < remainingTodos.length){
    const reused = remainingTodos[reuseCursor++];
    usedTodoIds.add(reused.id);
    activeResultTodos.push({
     ...reused,
     date: td,
     description: newDesc,
     progress: newProgress
    });
   }else{
    const seq = nextSeq++;
    const occId = planDef.id + '@' + td + '#seq' + seq;
    const newId = 'occ_book_' + fnv1a8(occId);
    activeResultTodos.push({
     schemaVersion: SCHEMA_VERSION,
     id: newId,
     sourceType: 'book',
     sourceId: planDef.id,
     parentPlanId: planDef.id,
     occurrenceId: occId,
     title: planDef.title,
     description: newDesc,
     subject: planDef.subject || null,
     scheduledDate: td,
     date: td,
     plannedTime: planDef.defaultPlannedTime || null,
     timeBucket: planDef.defaultTimeBucket || null,
     estimatedMinutes: null,
     status: 'todo',
     progress: newProgress,
     completedAt: null,
     postponedFrom: null,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyParityOrder: null,
     legacyRef: null
    });
   }
  }

  // Pass C: Excess todo segments when shrinking -> archived (never renumbering remaining segments)
  const archivedExcess = remainingTodos.slice(reuseCursor).map(o => ({
   ...o,
   status: 'archived'
  }));

  const updatedPlan = {
   ...planDef,
   beginDate,
   endDate,
   weekDays: isoWeekDays,
   unitConfig: { ...unitCfg, unit: unitName, first: totalFirst, last: totalLast },
   nextOccurrenceSequence: nextSeq
  };

  return {
   plan: updatedPlan,
   occurrences: [...doneSegments, ...activeResultTodos, ...archivedExcess, ...otherSegments]
  };
 }

 // ============================================================
 // MAIN READ-ONLY ADAPTER: normalizeReadOnly(rawState, opts)
 // Returns pure JSON-serializable TaskStoreData ONLY (zero functions).
 // ============================================================
 function normalizeReadOnly(rawState, opts){
  const options = opts || {};
  const lang = options.lang === 'en' ? 'en' : 'tr';
  const unwrapped = unwrapRawState(rawState);
  const s = unwrapped.state;
  const warnings = [];
  if(unwrapped.invalidWrapper){
   warnings.push({ code: 'invalid_storage_wrapper', path: unwrapped.unwrappedFrom, rawValue: 'unparseable_json' });
  }

  const planner = (s.planner && typeof s.planner === 'object') ? s.planner : {};
  const play = (planner.play && typeof planner.play === 'object') ? planner.play : {};
  const legacyProgress = (s.progress && typeof s.progress === 'object') ? s.progress : {};
  const legacySkipped = (play.skipped && typeof play.skipped === 'object') ? play.skipped : {};
  const legacyDailyTasks = (play.dailyTasks && typeof play.dailyTasks === 'object') ? play.dailyTasks : {};
  const legacyAnchors = (play.dailyAnchors && typeof play.dailyAnchors === 'object') ? play.dailyAnchors : {};
  const legacyWeekly = (play.weekly && typeof play.weekly === 'object') ? play.weekly : {};
  const legacyFlow = (play.dailyFlow && typeof play.dailyFlow === 'object') ? play.dailyFlow : null;
  const legacyQuestions = Array.isArray(planner.questions) ? planner.questions : [];
  const legacyPlans = Array.isArray(planner.plans) ? planner.plans : [];

  const allocPlanId = createIdAllocator();
  const allocItemId = createIdAllocator();

  // 1) Reconstruct legacy days[] order (exact same order as v0.33.2 so progress[dayIdx].done maps 1:1)
  const baseDaysRaw = Array.isArray(s.baseDays) ? s.baseDays : [];
  const extraDatesRaw = Array.isArray(planner.dates) ? planner.dates : [];
  const daysList = [];
  const dateToDayIdx = new Map();

  baseDaysRaw.forEach((d, idx) => {
   const dn = normalizeDate(d && d.date);
   if(dn.invalid) warnings.push({ code: 'invalid_base_day_date', path: 'baseDays[' + idx + '].date', rawValue: d && d.date });
   daysList.push({ date: dn.date, rawDate: d && d.date, tasks: Array.isArray(d && d.tasks) ? d.tasks : [], isBase: true, baseIdx: idx });
   if(dn.date && !dateToDayIdx.has(dn.date)) dateToDayIdx.set(dn.date, daysList.length - 1);
  });
  extraDatesRaw.forEach((rawD, idx) => {
   const dn = normalizeDate(rawD);
   if(dn.invalid){ warnings.push({ code: 'invalid_planner_date', path: 'planner.dates[' + idx + ']', rawValue: rawD }); return; }
   if(dn.date && !dateToDayIdx.has(dn.date)){
    daysList.push({ date: dn.date, rawDate: rawD, tasks: [], isBase: false, baseIdx: -1 });
    dateToDayIdx.set(dn.date, daysList.length - 1);
   }
  });

  function getDoneSetForDate(isoDate){
   const dIdx = dateToDayIdx.get(isoDate);
   if(dIdx === undefined) return new Set();
   const pRec = legacyProgress[dIdx] || legacyProgress[String(dIdx)];
   const arr = pRec && Array.isArray(pRec.done) ? pRec.done : [];
   return new Set(arr.filter(x => Number.isInteger(x) && x >= 1));
  }

  // 2) Normalize PlanDefinitions (book, routine, weekly, flow)
  const plans = [];
  const planMap = new Map();
  const scheduleByDate = new Map();

  legacyPlans.forEach((p, pIdx) => {
   if(!p || typeof p !== 'object') return;
   const kind = p.book ? 'book' : 'routine';
   const rawPid = (typeof p.id === 'string' && p.id.trim()) ? p.id.trim() : ('legacy_plan_' + pIdx + '_' + fnv1a8(String(p.name || '')));
   const pid = allocPlanId('plan_' + rawPid);
   const bNorm = normalizeDate(p.begin);
   const eNorm = normalizeDate(p.end);
   if(bNorm.invalid) warnings.push({ code: 'invalid_plan_begin', path: 'planner.plans[' + pIdx + '].begin', rawValue: p.begin });
   if(eNorm.invalid) warnings.push({ code: 'invalid_plan_end', path: 'planner.plans[' + pIdx + '].end', rawValue: p.end });

   const expanded = expandLegacyPlanEntries(p);
   const planDef = {
    id: pid,
    kind,
    title: String(p.name || ''),
    subject: typeof p.subject === 'string' && p.subject.trim() ? p.subject.trim() : null,
    status: (p.status === 'paused' || p.paused) ? 'paused' : ((p.status === 'archived' || p.archived) ? 'archived' : 'active'),
    beginDate: bNorm.date,
    endDate: eNorm.date,
    weekDays: normalizeWeekDays(p.week, 'js0'),
    defaultMinutes: p.book ? null : (Number(p.last) || null),
    defaultPlannedTime: normalizePlannedTime(p.plannedTime),
    defaultTimeBucket: normalizeTimeBucket(p.slot),
    unitConfig: p.book
     ? { unit: String(p.unit || 'Sayfa'), first: Number(p.first) || 1, last: Number(p.last) || 1, chapters: Array.isArray(p.chapters) ? p.chapters.map(c => ({ page: c.page, name: c.name })) : [] }
     : { unit: String(p.unit || 'dk'), durationMin: Number(p.last) || null },
    nextOccurrenceSequence: expanded.length + 1,
    createdAt: null,
    updatedAt: null,
    timestampOrigin: 'unknown',
    legacyRef: { kind: 'planner_plan', path: 'planner.plans[' + pIdx + ']', key: 'plan:' + rawPid, index: pIdx, oldId: typeof p.id === 'string' ? p.id : null }
   };
   plans.push(planDef);
   planMap.set(pid, planDef);

   for(const ent of expanded){
    if(!scheduleByDate.has(ent.date)) scheduleByDate.set(ent.date, []);
    scheduleByDate.get(ent.date).push({ ...ent, parentPlanId: pid, planIndex: pIdx });
   }
  });

  // Weekly Program Templates (supports both object blocks and string labels)
  const weeklyDaysOrder = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  weeklyDaysOrder.forEach((wk) => {
   const arr = Array.isArray(legacyWeekly[wk]) ? legacyWeekly[wk] : [];
   const isoDay = LEGACY_WEEK_MAP[wk];
   arr.forEach((b, bIdx) => {
    if(b === null || b === undefined) return;
    const isStr = typeof b === 'string';
    if(!isStr && typeof b !== 'object') return;
    const titleStr = isStr ? b.trim() : String(b.subject || b.name || b.title || '').trim();
    if(!titleStr) return;
    const rawId = (!isStr && typeof b.id === 'string' && b.id.trim()) ? b.id.trim() : (wk + '_' + bIdx + '_' + fnv1a8(titleStr));
    const pid = allocPlanId('plan_wk_' + rawId);
    const planDef = {
     id: pid,
     kind: 'weekly',
     title: titleStr,
     subject: (!isStr && typeof b.subject === 'string' && b.subject.trim()) ? b.subject.trim() : null,
     status: (!isStr && (b.status === 'paused' || b.paused)) ? 'paused' : ((!isStr && (b.status === 'archived' || b.archived)) ? 'archived' : 'active'),
     beginDate: null,
     endDate: null,
     weekDays: [isoDay],
     defaultMinutes: (!isStr && Number(b.mins) > 0) ? Number(b.mins) : null,
     defaultPlannedTime: !isStr ? normalizePlannedTime(b.start || b.time) : null,
     defaultTimeBucket: !isStr ? normalizeTimeBucket(b.slot) : null,
     unitConfig: null,
     nextOccurrenceSequence: 1,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyRef: { kind: 'weekly_block', path: 'planner.play.weekly.' + wk + '[' + bIdx + ']', key: 'wk:' + wk + ':' + rawId, index: bIdx, oldId: (!isStr && typeof b.id === 'string') ? b.id : null }
    };
    plans.push(planDef);
    planMap.set(pid, planDef);
   });
  });

  // DailyFlow Block Templates
  if(legacyFlow && Array.isArray(legacyFlow.blocks)){
   legacyFlow.blocks.forEach((b, bIdx) => {
    if(!b || typeof b !== 'object') return;
    const rawId = (typeof b.id === 'string' && b.id.trim()) ? b.id.trim() : ('flow_' + bIdx + '_' + fnv1a8((b.start || '') + '|' + (b.label || b.title || b.name || '')));
    const pid = allocPlanId('plan_flow_' + rawId);
    const planDef = {
     id: pid,
     kind: 'flow',
     title: String(b.label || b.title || b.name || ''),
     subject: typeof b.subject === 'string' && b.subject.trim() ? b.subject.trim() : null,
     status: (b.status === 'paused' || b.paused) ? 'paused' : ((b.status === 'archived' || b.archived) ? 'archived' : 'active'),
     beginDate: null,
     endDate: null,
     weekDays: [1, 2, 3, 4, 5, 6, 7],
     defaultMinutes: Number(b.mins) > 0 ? Number(b.mins) : null,
     defaultPlannedTime: normalizePlannedTime(b.start || b.time),
     defaultTimeBucket: null,
     unitConfig: null,
     nextOccurrenceSequence: 1,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyRef: { kind: 'daily_flow_block', path: 'planner.play.dailyFlow.blocks[' + bIdx + ']', key: 'flow:' + rawId, index: bIdx, oldId: typeof b.id === 'string' ? b.id : null }
    };
    plans.push(planDef);
    planMap.set(pid, planDef);
   });
  }

  // 2d) Index scheduled questions (with q.due) by valid date so they occupy exact legacy rows(date) slots
  const questionsByDate = new Map();
  const invalidDueQuestions = [];
  legacyQuestions.forEach((q, qIdx) => {
   if(!q || typeof q !== 'object' || !q.due) return;
   const dn = normalizeDate(q.due);
   if(dn.date){
    if(!questionsByDate.has(dn.date)) questionsByDate.set(dn.date, []);
    questionsByDate.get(dn.date).push({ q, qIdx });
   }else{
    warnings.push({ code: 'invalid_question_due_date', path: 'planner.questions[' + qIdx + '].due', rawValue: q.due });
    invalidDueQuestions.push({ q, qIdx });
   }
  });

  // 3) Collect all dates present across all sources in deterministic order
  const allDatesOrdered = [];
  const seenDates = new Set();
  function pushDateKey(rawD){
   const dn = normalizeDate(rawD);
   if(dn.date && !seenDates.has(dn.date)){ seenDates.add(dn.date); allDatesOrdered.push(dn.date); }
   return dn;
  }
  daysList.forEach(d => { if(d.date) pushDateKey(d.date); });
  for(const d of scheduleByDate.keys()) pushDateKey(d);
  for(const d of questionsByDate.keys()) pushDateKey(d);
  Object.keys(legacyDailyTasks).sort().forEach(k => pushDateKey(k));
  Object.keys(legacyAnchors).sort().forEach(k => pushDateKey(k));
  if(legacyFlow && legacyFlow.doneByDate) Object.keys(legacyFlow.doneByDate).sort().forEach(k => pushDateKey(k));

  const items = [];
  const itemsByDate = new Map();
  const dayViews = { anchors: {} };

  function registerItem(item){
   items.push(item);
   if(item.date){
    if(!itemsByDate.has(item.date)) itemsByDate.set(item.date, []);
    itemsByDate.get(item.date).push(item);
   }
  }

  // 4) Per-date normalization in EXACT legacy rows(date) order:
  //    [baseDays tasks] -> [schedule.get(date): plans -> questions] -> [play.dailyTasks[date]]
  for(const isoDate of allDatesOrdered){
   const dayObj = dateToDayIdx.has(isoDate) ? daysList[dateToDayIdx.get(isoDate)] : null;
   const skippedSet = new Set(Array.isArray(legacySkipped[isoDate]) ? legacySkipped[isoDate] : []);
   const doneIndexSet = getDoneSetForDate(isoDate);

   const activeCombined = [];
   const skippedEntries = [];

   // 4a. baseDays tasks
   const baseTasks = dayObj ? dayObj.tasks : [];
   baseTasks.forEach((pair, bIdx) => {
    const name = Array.isArray(pair) ? String(pair[0] || '') : String((pair && pair.name) || '');
    const detail = Array.isArray(pair) ? String(pair[1] || '') : String((pair && pair.detail) || '');
    const oldId = 'base' + bIdx;
    const rec = { _src: 'base', oldId, name, detail, bIdx };
    if(skippedSet.has(oldId)) skippedEntries.push(rec);
    else activeCombined.push(rec);
   });

   // 4b. schedule.get(date) (book & routine entries)
   const schedList = scheduleByDate.get(isoDate) || [];
   schedList.forEach((ent, sIdx) => {
    const rec = { _src: ent.isBook ? 'book' : 'routine', oldId: ent.oldId, ent, sIdx };
    if(skippedSet.has(ent.oldId)) skippedEntries.push(rec);
    else activeCombined.push(rec);
   });

   // 4b-2. scheduled questions (exact legacy rebuild() order)
   const qList = questionsByDate.get(isoDate) || [];
   qList.forEach(({ q, qIdx }) => {
    const oldId = 'q/' + (q.id !== undefined && q.id !== null ? String(q.id) : String(qIdx));
    const rec = { _src: 'question', oldId, q, qIdx };
    if(skippedSet.has(oldId)) skippedEntries.push(rec);
    else activeCombined.push(rec);
   });

   // 4c. play.dailyTasks[date] (manual & moved tasks)
   const dtList = Array.isArray(legacyDailyTasks[isoDate]) ? legacyDailyTasks[isoDate] : [];
   dtList.forEach((t, tIdx) => {
    if(!t || typeof t !== 'object') return;
    const oldId = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : ('dt_anon_' + isoDate + '_' + tIdx);
    const rec = { _src: 'manual', oldId, t, tIdx };
    if(skippedSet.has(oldId)) skippedEntries.push(rec);
    else activeCombined.push(rec);
   });

   // Emit active rows with EXACT 1-based done mapping
   activeCombined.forEach((rec, activeIdx) => {
    const isDone = doneIndexSet.has(activeIdx + 1);
    emitRowRecord(rec, isoDate, isDone, false, activeIdx);
   });

   // Preserve skipped records with status: 'skipped'
   skippedEntries.forEach((rec, skIdx) => {
    emitRowRecord(rec, isoDate, false, true, 10000 + skIdx);
   });
  }

  function emitRowRecord(rec, isoDate, isDone, isSkipped, legacyOrder){
   const status = isSkipped ? 'skipped' : (isDone ? 'done' : 'todo');
   if(rec._src === 'base'){
    const id = allocItemId('occ_base_' + isoDate + '_' + rec.bIdx + '_' + fnv1a8(rec.name + '|' + rec.detail));
    registerItem({
     schemaVersion: SCHEMA_VERSION,
     id,
     sourceType: 'base',
     sourceId: 'base:' + isoDate + ':' + rec.bIdx,
     parentPlanId: null,
     occurrenceId: null,
     title: rec.name,
     description: rec.detail,
     subject: null,
     scheduledDate: isoDate,
     date: isoDate,
     plannedTime: null,
     timeBucket: null,
     estimatedMinutes: null,
     status,
     progress: null,
     completedAt: null,
     postponedFrom: null,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyParityOrder: legacyOrder,
     legacyRef: { kind: 'base_task', path: 'baseDays[' + (dateToDayIdx.get(isoDate) ?? -1) + '].tasks[' + rec.bIdx + ']', key: isoDate + ':base' + rec.bIdx, index: rec.bIdx, oldId: rec.oldId }
    });
    return;
   }
   if(rec._src === 'book' || rec._src === 'routine'){
    const ent = rec.ent;
    const legacyOrdinal = ent.segmentIndex + 1;
    const occKey = rec._src === 'book'
     ? (ent.parentPlanId + '@' + ent.date + '#seg' + legacyOrdinal)
     : (ent.parentPlanId + '@' + ent.date);
    const id = allocItemId('occ_' + rec._src + '_' + fnv1a8(occKey));
    const parentPlan = planMap.get(ent.parentPlanId);
    registerItem({
     schemaVersion: SCHEMA_VERSION,
     id,
     sourceType: rec._src,
     sourceId: ent.parentPlanId,
     parentPlanId: ent.parentPlanId,
     occurrenceId: occKey,
     title: ent.name,
     description: ent.detail,
     subject: parentPlan ? parentPlan.subject : null,
     scheduledDate: ent.date,
     date: ent.date,
     plannedTime: parentPlan ? parentPlan.defaultPlannedTime : null,
     timeBucket: parentPlan ? parentPlan.defaultTimeBucket : null,
     estimatedMinutes: ent.mins,
     status,
     progress: rec._src === 'book' ? { unit: ent.unit, start: ent.startUnit, end: ent.endUnit } : null,
     completedAt: null,
     postponedFrom: null,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyParityOrder: legacyOrder,
     legacyRef: { kind: rec._src === 'book' ? 'plan_entry' : 'routine_entry', path: 'planner.plans[' + ent.planIndex + ']', key: 'entry:' + occKey, index: ent.segmentIndex, oldId: ent.oldId }
    });
    return;
   }
   if(rec._src === 'question'){
    const q = rec.q;
    const rawQid = (q.id !== undefined && q.id !== null && String(q.id).trim()) ? String(q.id).trim() : ('q_' + rec.qIdx + '_' + fnv1a8(String(q.topic || q.note || q.subject || '')));
    const id = allocItemId('occ_q_' + rawQid);
    const qStatus = isSkipped ? 'skipped' : ((q.solved || isDone) ? 'done' : 'todo');
    const title = q.topic ? ('Tekrar · ' + String(q.topic)) : String(q.note || q.subject || 'Yanlış soru tekrarı');
    const desc = String(q.source || q.subject || '');
    registerItem({
     schemaVersion: SCHEMA_VERSION,
     id,
     sourceType: 'question',
     sourceId: rawQid,
     parentPlanId: null,
     occurrenceId: null,
     title,
     description: desc,
     subject: typeof q.subject === 'string' && q.subject.trim() ? q.subject.trim() : null,
     scheduledDate: isoDate,
     date: isoDate,
     plannedTime: null,
     timeBucket: null,
     estimatedMinutes: 10,
     status: qStatus,
     progress: null,
     completedAt: null,
     postponedFrom: null,
     createdAt: null,
     updatedAt: null,
     timestampOrigin: 'unknown',
     legacyParityOrder: legacyOrder,
     legacyRef: { kind: 'scheduled_question', path: 'planner.questions[' + rec.qIdx + ']', key: 'q:' + rawQid, index: rec.qIdx, oldId: rec.oldId }
    });
    return;
   }
   if(rec._src === 'manual'){
    const t = rec.t;
    const isMoved = typeof t.id === 'string' && t.id.startsWith('mv_');
    const id = allocItemId(rec.oldId);
    const mins = Number(t.mins) > 0 ? Number(t.mins) : null;
    const desc = (mins ? (mins + (lang === 'en' ? ' min' : ' dk')) : (lang === 'en' ? 'Daily task' : 'Günlük görev')) + (t.firstStep ? (' · 🌱 ' + t.firstStep) : '');
    const postNorm = normalizeDate(t.postponedFrom);
    registerItem({
     schemaVersion: SCHEMA_VERSION,
     id,
     sourceType: 'manual',
     sourceId: null,
     parentPlanId: null,
     occurrenceId: null,
     title: String(t.name || ''),
     description: typeof t.detail === 'string' && t.detail ? t.detail : desc,
     subject: typeof t.subject === 'string' && t.subject.trim() ? t.subject.trim() : null,
     scheduledDate: null,
     date: isoDate,
     plannedTime: normalizePlannedTime(t.plannedTime || t.time),
     timeBucket: normalizeTimeBucket(t.slot || t.timeBucket),
     estimatedMinutes: mins,
     status,
     progress: null,
     completedAt: null,
     postponedFrom: postNorm.date,
     createdAt: Number.isFinite(Number(t.createdAt)) ? Number(t.createdAt) : null,
     updatedAt: Number.isFinite(Number(t.updatedAt)) ? Number(t.updatedAt) : null,
     timestampOrigin: Number.isFinite(Number(t.createdAt)) ? 'native' : 'unknown',
     legacyParityOrder: legacyOrder,
     legacyRef: { kind: isMoved ? 'moved_daily_task' : 'daily_task', path: 'planner.play.dailyTasks["' + isoDate + '"][' + rec.tIdx + ']', key: 'dt:' + isoDate + ':' + rec.oldId, index: rec.tIdx, oldId: rec.oldId }
    });
   }
  }

  // 4d) Invalid date keys in play.dailyTasks -> undated inbox (date: null, legacyRef.rawDate preserved)
  Object.keys(legacyDailyTasks).sort().forEach(rawKey => {
   const dn = normalizeDate(rawKey);
   if(dn.date) return;
   const arr = Array.isArray(legacyDailyTasks[rawKey]) ? legacyDailyTasks[rawKey] : [];
   if(dn.invalid) warnings.push({ code: 'invalid_daily_task_date_key', path: 'planner.play.dailyTasks["' + rawKey + '"]', rawValue: rawKey });
   arr.forEach((t, tIdx) => {
    if(!t || typeof t !== 'object') return;
    const oldId = typeof t.id === 'string' && t.id.trim() ? t.id.trim() : ('dt_undated_' + tIdx + '_' + fnv1a8(String(t.name || '')));
    const id = allocItemId(oldId);
    registerItem({
     schemaVersion: SCHEMA_VERSION,
     id,
     sourceType: 'manual',
     sourceId: null,
     parentPlanId: null,
     occurrenceId: null,
     title: String(t.name || ''),
     description: String(t.detail || ''),
     subject: typeof t.subject === 'string' && t.subject.trim() ? t.subject.trim() : null,
     scheduledDate: null,
     date: null,
     plannedTime: normalizePlannedTime(t.plannedTime || t.time),
     timeBucket: normalizeTimeBucket(t.slot || t.timeBucket),
     estimatedMinutes: Number(t.mins) > 0 ? Number(t.mins) : null,
     status: t.done ? 'done' : 'todo',
     progress: null,
     completedAt: null,
     postponedFrom: null,
     createdAt: Number.isFinite(Number(t.createdAt)) ? Number(t.createdAt) : null,
     updatedAt: Number.isFinite(Number(t.updatedAt)) ? Number(t.updatedAt) : null,
     timestampOrigin: Number.isFinite(Number(t.createdAt)) ? 'native' : 'unknown',
     legacyParityOrder: null,
     legacyRef: { kind: 'daily_task_invalid_date', path: 'planner.play.dailyTasks["' + rawKey + '"][' + tIdx + ']', key: 'dt_bad:' + rawKey + ':' + oldId, index: tIdx, oldId, rawDate: rawKey }
    });
   });
  });

  // 5) Legacy Daily Anchors -> DayViewBindings (bind to existing task if matched, else independent sourceType:'anchor')
  Object.keys(legacyAnchors).sort().forEach(rawDate => {
   const dn = normalizeDate(rawDate);
   if(!dn.date){
    if(dn.invalid) warnings.push({ code: 'invalid_anchor_date', path: 'planner.play.dailyAnchors["' + rawDate + '"]', rawValue: rawDate });
    return;
   }
   const anchorArr = Array.isArray(legacyAnchors[rawDate]) ? legacyAnchors[rawDate] : [];
   const dayItems = itemsByDate.get(dn.date) || [];
   const boundIds = [];
   anchorArr.forEach((a, aIdx) => {
    const label = (typeof a === 'string') ? a.trim() : (a && typeof a === 'object' ? String(a.text || a.title || a.name || '').trim() : '');
    if(!label) return;
    const isDone = !!(a && typeof a === 'object' && a.done);
    const matched = dayItems.find(it => it.title.trim().toLowerCase() === label.toLowerCase());
    if(matched){
     boundIds.push(matched.id);
    }else{
     const id = allocItemId('occ_anchor_' + dn.date + '_' + aIdx + '_' + fnv1a8(label));
     registerItem({
      schemaVersion: SCHEMA_VERSION,
      id,
      sourceType: 'anchor',
      sourceId: 'anchor:' + dn.date + ':' + aIdx,
      parentPlanId: null,
      occurrenceId: null,
      title: label,
      description: '',
      subject: null,
      scheduledDate: dn.date,
      date: dn.date,
      plannedTime: null,
      timeBucket: null,
      estimatedMinutes: null,
      status: isDone ? 'done' : 'todo',
      progress: null,
      completedAt: null,
      postponedFrom: null,
      createdAt: null,
      updatedAt: null,
      timestampOrigin: 'unknown',
      legacyParityOrder: 20000 + aIdx,
      legacyRef: { kind: 'independent_anchor', path: 'planner.play.dailyAnchors["' + rawDate + '"][' + aIdx + ']', key: 'anc:' + dn.date + ':' + aIdx, index: aIdx }
     });
     boundIds.push(id);
    }
   });
   if(boundIds.length) dayViews.anchors[dn.date] = boundIds;
  });

  // 6) DailyFlow completed historical instances (from dailyFlow.doneByDate)
  if(legacyFlow && legacyFlow.doneByDate && typeof legacyFlow.doneByDate === 'object'){
   const flowPlans = plans.filter(p => p.kind === 'flow');
   Object.keys(legacyFlow.doneByDate).sort().forEach(rawDate => {
    const dn = normalizeDate(rawDate);
    if(!dn.date) return;
    const doneIds = Array.isArray(legacyFlow.doneByDate[rawDate]) ? legacyFlow.doneByDate[rawDate] : [];
    doneIds.forEach((rawBlockId, idx) => {
     const fp = flowPlans.find(p => p.legacyRef && p.legacyRef.oldId === rawBlockId);
     const parentId = fp ? fp.id : ('plan_flow_' + rawBlockId);
     const occKey = parentId + '@' + dn.date;
     const id = allocItemId('occ_flow_' + fnv1a8(occKey));
     registerItem({
      schemaVersion: SCHEMA_VERSION,
      id,
      sourceType: 'flow',
      sourceId: parentId,
      parentPlanId: fp ? fp.id : null,
      occurrenceId: occKey,
      title: fp ? fp.title : String(rawBlockId),
      description: '',
      subject: fp ? fp.subject : null,
      scheduledDate: dn.date,
      date: dn.date,
      plannedTime: fp ? fp.defaultPlannedTime : null,
      timeBucket: null,
      estimatedMinutes: fp ? fp.defaultMinutes : null,
      status: 'done',
      progress: null,
      completedAt: null,
      postponedFrom: null,
      createdAt: null,
      updatedAt: null,
      timestampOrigin: 'unknown',
      legacyParityOrder: 30000 + idx,
      legacyRef: { kind: 'daily_flow_done', path: 'planner.play.dailyFlow.doneByDate["' + rawDate + '"][' + idx + ']', key: 'flow_done:' + dn.date + ':' + rawBlockId, index: idx, oldId: String(rawBlockId) }
     });
    });
   });
  }

  // 7) Questions with invalid due dates -> undated inbox (date: null, legacyRef.rawDate preserved)
  invalidDueQuestions.forEach(({ q, qIdx }) => {
   const rawQid = (q.id !== undefined && q.id !== null && String(q.id).trim()) ? String(q.id).trim() : ('q_' + qIdx + '_' + fnv1a8(String(q.topic || q.note || q.subject || '')));
   const id = allocItemId('occ_q_' + rawQid);
   const title = q.topic ? ('Tekrar · ' + String(q.topic)) : String(q.note || q.subject || 'Yanlış soru tekrarı');
   registerItem({
    schemaVersion: SCHEMA_VERSION,
    id,
    sourceType: 'question',
    sourceId: rawQid,
    parentPlanId: null,
    occurrenceId: null,
    title,
    description: String(q.source || q.subject || ''),
    subject: typeof q.subject === 'string' && q.subject.trim() ? q.subject.trim() : null,
    scheduledDate: null,
    date: null,
    plannedTime: null,
    timeBucket: null,
    estimatedMinutes: 10,
    status: q.solved ? 'done' : 'todo',
    progress: null,
    completedAt: null,
    postponedFrom: null,
    createdAt: null,
    updatedAt: null,
    timestampOrigin: 'unknown',
    legacyParityOrder: null,
    legacyRef: { kind: 'scheduled_question_invalid_date', path: 'planner.questions[' + qIdx + ']', key: 'q_bad:' + rawQid, index: qIdx, oldId: 'q/' + rawQid, rawDate: q.due }
   });
  });

  // Pure JSON-serializable TaskStoreData ONLY (zero functions, zero Map/Set/Date)
  return {
   schemaVersion: SCHEMA_VERSION,
   migrationMeta: {
    mode: 'read_only_preview',
    sourceSchema: Number(s.schema) || 4,
    unwrappedFrom: unwrapped.unwrappedFrom,
    migratedAt: null,
    warningsCount: warnings.length
   },
   plans,
   items,
   dayViews,
   warnings
  };
 }

 // Requirement 2: Pure runtime selector factory built over any parsed TaskStoreData
 function createSelectors(taskStoreData){
  const data = (taskStoreData && typeof taskStoreData === 'object') ? taskStoreData : { plans: [], items: [], dayViews: { anchors: {} }, warnings: [] };
  const plans = Array.isArray(data.plans) ? data.plans : [];
  const items = Array.isArray(data.items) ? data.items : [];
  const anchorsMap = (data.dayViews && data.dayViews.anchors) ? data.dayViews.anchors : {};
  const planMap = new Map(plans.map(p => [p.id, p]));
  const itemById = new Map(items.map(it => [it.id, it]));

  return Object.freeze({
   // New UI chronological order: 08:30 -> morning (09:00) -> noon (13:00) -> 14:00 -> evening (18:00) -> none
   getTasksByDate(isoDate, optsOrIncludeHidden){
    const includeHidden = typeof optsOrIncludeHidden === 'boolean' ? optsOrIncludeHidden : !!(optsOrIncludeHidden && optsOrIncludeHidden.includeHidden);
    const refToday = (optsOrIncludeHidden && typeof optsOrIncludeHidden === 'object' && optsOrIncludeHidden.refToday) ? optsOrIncludeHidden.refToday : isoDate;
    return items
     .filter(it => it.date === isoDate && (includeHidden ? true : isItemVisibleInActiveView(it, planMap, refToday)))
     .slice()
     .sort(compareTasksChronological);
   },
   // Legacy rows(date) exact parity order (base + book + routine + question + manual, excluding anchor/flow/skipped)
   getDayRowsParity(isoDate){
    return items
     .filter(it => it.date === isoDate && (it.sourceType === 'base' || it.sourceType === 'book' || it.sourceType === 'routine' || it.sourceType === 'question' || it.sourceType === 'manual') && it.status !== 'skipped')
     .slice()
     .sort(compareTasksLegacyParity)
     .map(it => ({
      sourceType: it.sourceType,
      title: it.title,
      description: it.description,
      date: it.date,
      status: it.status,
      estimatedMinutes: it.estimatedMinutes,
      plannedTime: it.plannedTime,
      timeBucket: it.timeBucket,
      legacyOrder: it.legacyParityOrder,
      movedOrSkipped: it.legacyRef && it.legacyRef.kind === 'moved_daily_task' ? 'moved' : 'normal'
     }));
   },
   getUndatedTasks(){
    return items.filter(it => it.date === null).slice();
   },
   getAnchorsByDate(isoDate){
    const ids = Array.isArray(anchorsMap[isoDate]) ? anchorsMap[isoDate] : [];
    return ids.map(id => itemById.get(id)).filter(Boolean);
   },
   getActivePlans(){
    return plans.filter(p => p.status === 'active');
   }
  });
 }

 // Top-level stateless selector helpers operating directly on TaskStoreData
 function getTasksByDate(data, isoDate, optsOrIncludeHidden){ return createSelectors(data).getTasksByDate(isoDate, optsOrIncludeHidden); }
 function getDayRowsParity(data, isoDate){ return createSelectors(data).getDayRowsParity(isoDate); }
 function getUndatedTasks(data){ return createSelectors(data).getUndatedTasks(); }
 function getAnchorsByDate(data, isoDate){ return createSelectors(data).getAnchorsByDate(isoDate); }
 function getActivePlans(data){ return createSelectors(data).getActivePlans(); }

 // Canonical comparison signature builder for parity tests
 function buildCanonicalSignature(rowList){
  return (rowList || []).map((r, idx) => ({
   sourceType: r.sourceType,
   title: String(r.title || ''),
   description: String(r.description || ''),
   date: r.date || null,
   status: r.status || 'todo',
   estimatedMinutes: r.estimatedMinutes ?? null,
   plannedTime: r.plannedTime ?? null,
   timeBucket: r.timeBucket ?? null,
   legacyOrder: r.legacyOrder ?? idx,
   movedOrSkipped: r.movedOrSkipped || 'normal'
  }));
 }

 const runtimeApi = Object.freeze({
  SCHEMA_VERSION,
  PLAN_GENERATED_TYPES: Object.freeze(Array.from(PLAN_GENERATED_TYPES)),
  BUCKET_DEFAULT_MINUTE: Object.freeze({ ...BUCKET_DEFAULT_MINUTE }),
  unwrapRawState,
  normalizeDate,
  normalizePlannedTime,
  normalizeTimeBucket,
  toIsoWeekday,
  normalizeWeekDays,
  toLocalMonthKey,
  toLocalDateKey,
  fnv1a8,
  expandLegacyPlanEntries,
  computeSortMinute,
  compareTasksChronological,
  compareTasksLegacyParity,
  isItemVisibleInActiveView,
  assertPureSerializableData,
  redistributeBookPlanPreview,
  normalizeReadOnly,
  createSelectors,
  getTasksByDate,
  getDayRowsParity,
  getUndatedTasks,
  getAnchorsByDate,
  getActivePlans,
  buildCanonicalSignature
 });

 global.GardenTaskStoreRuntime = runtimeApi;
 global.GardenTaskStore = runtimeApi;
})(typeof window !== 'undefined' ? window : globalThis);


// ============================================================
// STAGE 3B (v0.34.0-alpha.3-stage3b): GardenTaskDryRun — Pure Read-Only Dry-Run Analyzer
// Strictly in-memory: NEVER mutates input, NEVER writes localStorage/CapacitorStorage/IndexedDB,
// NEVER creates snapshots, NEVER enables flags, NEVER modifies rewards or focusSessions.
// ============================================================
(function(global){
 'use strict';

 const REPORT_VERSION = '1.0.0';
 const ADAPTER_VERSION = '0.34.0-alpha.3-stage3b';
 const SUPPORTED_MAX_SCHEMA = 4;
 const ROLLING_WINDOW_ESTIMATE_DAYS = 45;

 // Pure synchronous SHA-256 (UTF-8 -> 64-char lowercase hex; zero external dependencies)
 const SHA_K = [
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
 ];

 function utf8Bytes(str){
  const s = String(str);
  const out = [];
  for(let i = 0; i < s.length; i++){
   let c = s.charCodeAt(i);
   if(c < 0x80){ out.push(c); }
   else if(c < 0x800){ out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
   else if(c >= 0xd800 && c <= 0xdbff && i + 1 < s.length){
    const c2 = s.charCodeAt(++i);
    const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
    out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
   }else{
    out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
   }
  }
  return out;
 }

 function utf8ByteLength(str){
  const s = String(str);
  let len = 0;
  for(let i = 0; i < s.length; i++){
   const c = s.charCodeAt(i);
   if(c < 0x80) len += 1;
   else if(c < 0x800) len += 2;
   else if(c >= 0xd800 && c <= 0xdbff && i + 1 < s.length){ i++; len += 4; }
   else len += 3;
  }
  return len;
 }

 function sha256Hex(str){
  const bytes = utf8Bytes(str);
  const bitLenHi = Math.floor((bytes.length * 8) / 0x100000000);
  const bitLenLo = (bytes.length * 8) >>> 0;
  bytes.push(0x80);
  while((bytes.length % 64) !== 56) bytes.push(0);
  bytes.push((bitLenHi >>> 24) & 0xff, (bitLenHi >>> 16) & 0xff, (bitLenHi >>> 8) & 0xff, bitLenHi & 0xff);
  bytes.push((bitLenLo >>> 24) & 0xff, (bitLenLo >>> 16) & 0xff, (bitLenLo >>> 8) & 0xff, bitLenLo & 0xff);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Int32Array(64);
  for(let off = 0; off < bytes.length; off += 64){
   for(let i = 0; i < 16; i++){
    w[i] = (bytes[off + i*4] << 24) | (bytes[off + i*4 + 1] << 16) | (bytes[off + i*4 + 2] << 8) | bytes[off + i*4 + 3];
   }
   for(let i = 16; i < 64; i++){
    const s0 = ((w[i-15] >>> 7) | (w[i-15] << 25)) ^ ((w[i-15] >>> 18) | (w[i-15] << 14)) ^ (w[i-15] >>> 3);
    const s1 = ((w[i-2] >>> 17) | (w[i-2] << 15)) ^ ((w[i-2] >>> 19) | (w[i-2] << 13)) ^ (w[i-2] >>> 10);
    w[i] = (w[i-16] + s0 + w[i-7] + s1) | 0;
   }
   let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
   for(let i = 0; i < 64; i++){
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const t1 = (h + S1 + ch + SHA_K[i] + w[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const t2 = (S0 + maj) | 0;
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
   }
   h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0;
   h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
  }
  return [h0,h1,h2,h3,h4,h5,h6,h7].map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
 }

 // Privacy helper: truncate titles by default, never leak base64/photo payloads
 function redactTitle(raw, includeFullTitles){
  const s = String(raw == null ? '' : raw).replace(/data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, '[redacted-image]');
  if(includeFullTitles) return s;
  return s.length > 40 ? (s.slice(0, 37) + '...') : s;
 }

 // Approximate byte size of photo/base64 payloads in raw state without copying any content
 function estimateMediaBase64Bytes(obj){
  let total = 0;
  const seen = new Set();
  function walk(val, keyName){
   if(val === null || val === undefined) return;
   if(typeof val === 'string'){
    if(val.startsWith('data:image/') || val.startsWith('data:audio/') || val.startsWith('data:video/') ||
       ((keyName === 'photo' || keyName === 'img' || keyName === 'image' || keyName === 'base64' || keyName === 'dataUrl') && val.length > 256)){
     total += utf8ByteLength(val);
    }
    return;
   }
   if(typeof val !== 'object' || seen.has(val)) return;
   seen.add(val);
   if(Array.isArray(val)){
    for(let i = 0; i < val.length; i++) walk(val[i], keyName);
   }else{
    const keys = Object.keys(val);
    for(let i = 0; i < keys.length; i++) walk(val[keys[i]], keys[i]);
   }
   seen.delete(val);
  }
  walk(obj, '');
  return total;
 }

 function createDateTracker(){
  return { validDates: new Set(), invalidCount: 0, undatedCount: 0 };
 }

 function trackDate(tracker, raw, RT){
  if(raw === null || raw === undefined || raw === ''){
   tracker.undatedCount++;
   return null;
  }
  const dn = RT.normalizeDate(raw);
  if(dn.date){ tracker.validDates.add(dn.date); return dn.date; }
  tracker.invalidCount++;
  return null;
 }

 function finalizeDateTracker(tracker){
  const arr = Array.from(tracker.validDates).sort();
  return {
   earliest: arr.length ? arr[0] : null,
   latest: arr.length ? arr[arr.length - 1] : null,
   validDateCount: arr.length,
   invalidDateCount: tracker.invalidCount,
   undatedCount: tracker.undatedCount
  };
 }

 function pushIssue(list, code, severity, sourcePath, date, legacyId, message, proposedResolution){
  list.push({
   code: String(code),
   severity: String(severity),
   sourcePath: sourcePath == null ? null : String(sourcePath),
   date: date == null ? null : String(date),
   legacyId: legacyId == null ? null : String(legacyId),
   message: String(message),
   proposedResolution: String(proposedResolution)
  });
 }

 // Exact legacy rows(date) builder for Stage 3B independent parity & done-index verification
 function buildLegacyRowsForDate(s, isoDate, daysList, dateToDayIdx, schedByDate, qByDate, lang, RT){
  const planner = (s.planner && typeof s.planner === 'object') ? s.planner : {};
  const play = (planner.play && typeof planner.play === 'object') ? planner.play : {};
  const dayIdx = dateToDayIdx.has(isoDate) ? dateToDayIdx.get(isoDate) : -1;
  const baseTasks = dayIdx >= 0 ? (daysList[dayIdx].tasks || []) : [];
  const skippedSet = new Set(Array.isArray(play.skipped && play.skipped[isoDate]) ? play.skipped[isoDate] : []);

  const rows = [];
  baseTasks.forEach((pair, i) => {
   const oldId = 'base' + i;
   if(skippedSet.has(oldId)) return;
   const title = Array.isArray(pair) ? String(pair[0] || '') : String((pair && pair.name) || '');
   const desc = Array.isArray(pair) ? String(pair[1] || '') : String((pair && pair.detail) || '');
   rows.push({ sourceType: 'base', oldId, title, description: desc, estimatedMinutes: null, plannedTime: null, timeBucket: null, movedOrSkipped: 'normal', qSolved: false });
  });

  const planEnts = schedByDate.get(isoDate) || [];
  planEnts.forEach(e => {
   if(skippedSet.has(e.oldId)) return;
   rows.push({ sourceType: e.isBook ? 'book' : 'routine', oldId: e.oldId, title: e.name, description: e.detail, estimatedMinutes: e.mins ?? null, plannedTime: null, timeBucket: null, movedOrSkipped: 'normal', qSolved: false });
  });

  const qEnts = qByDate.get(isoDate) || [];
  qEnts.forEach(({ q, qIdx }) => {
   const oldId = 'q/' + (q.id !== undefined && q.id !== null ? String(q.id) : String(qIdx));
   if(skippedSet.has(oldId)) return;
   const title = q.topic ? ('Tekrar · ' + String(q.topic)) : String(q.note || q.subject || 'Yanlış soru tekrarı');
   const desc = String(q.source || q.subject || '');
   rows.push({ sourceType: 'question', oldId, title, description: desc, estimatedMinutes: 10, plannedTime: null, timeBucket: null, movedOrSkipped: 'normal', qSolved: !!q.solved });
  });

  const dtList = Array.isArray(play.dailyTasks && play.dailyTasks[isoDate]) ? play.dailyTasks[isoDate] : [];
  dtList.forEach((t, tIdx) => {
   if(!t || typeof t !== 'object') return;
   const oldId = (typeof t.id === 'string' && t.id.trim()) ? t.id.trim() : ('dt_anon_' + isoDate + '_' + tIdx);
   if(skippedSet.has(oldId)) return;
   const mins = Number(t.mins) > 0 ? Number(t.mins) : null;
   const desc = (mins ? (mins + (lang === 'en' ? ' min' : ' dk')) : (lang === 'en' ? 'Daily task' : 'Günlük görev')) + (t.firstStep ? (' · 🌱 ' + t.firstStep) : '');
   rows.push({
    sourceType: 'manual',
    oldId,
    title: String(t.name || ''),
    description: (typeof t.detail === 'string' && t.detail) ? t.detail : desc,
    estimatedMinutes: mins,
    plannedTime: RT.normalizePlannedTime(t.plannedTime || t.time || null),
    timeBucket: RT.normalizeTimeBucket(t.slot || t.timeBucket || null),
    movedOrSkipped: (typeof t.id === 'string' && t.id.startsWith('mv_')) ? 'moved' : 'normal',
    qSolved: false
   });
  });

  return rows;
 }

 // Core synchronous pure dry-run analyzer
 function runDryRun(rawInput, opts){
  const RT = global.GardenTaskStoreRuntime || global.GardenTaskStore;
  if(!RT) throw new Error('GardenTaskStoreRuntime not loaded');
  const options = opts || {};
  const lang = options.lang === 'en' ? 'en' : 'tr';
  const includeFullTitles = !!options.includeFullTitles;
  const generatedAt = new Date().toISOString();
  const warnings = [];
  const blockers = [];
  const exclusions = [];

  // Raw input hash before anything touches it
  let rawJsonBefore = '';
  let validRoot = false;
  if(rawInput && typeof rawInput === 'object' && !Array.isArray(rawInput)){
   try{
    rawJsonBefore = JSON.stringify(rawInput);
    validRoot = true;
   }catch(_){
    rawJsonBefore = '';
   }
  }else if(typeof rawInput === 'string'){
   rawJsonBefore = rawInput;
   try{
    const parsedStr = JSON.parse(rawInput);
    if(parsedStr && typeof parsedStr === 'object' && !Array.isArray(parsedStr)){
     rawInput = parsedStr;
     validRoot = true;
    }
   }catch(_){}
  }

  const sourceHash = sha256Hex(rawJsonBefore);
  const canonicalBeforeHash = validRoot ? sha256Hex(JSON.stringify(rawInput)) : sourceHash;
  if(!validRoot){
   pushIssue(blockers, 'INVALID_STATE_ROOT', 'blocker', '$', null, null,
    'Giriş geçerli bir JSON nesnesi değil.', 'Geçerli bir Fiyonk Bahçesi yedek JSON dosyası sağlayın.');
   return buildAbortedReport(sourceHash, null, 'invalid', generatedAt, warnings, blockers, options.storageEstimate || null, utf8ByteLength(rawJsonBefore));
  }

  const unwrapped = RT.unwrapRawState(rawInput);
  if(unwrapped.invalidWrapper){
   pushIssue(blockers, 'INVALID_STATE_ROOT', 'blocker', unwrapped.unwrappedFrom, null, null,
    'Storage sarmalayıcı içeriği geçerli JSON olarak açılamadı.', 'Yedek dosyasının bozuk olmadığını doğrulayın.');
   return buildAbortedReport(sourceHash, null, unwrapped.unwrappedFrom, generatedAt, warnings, blockers, options.storageEstimate || null, utf8ByteLength(rawJsonBefore));
  }

  const s = unwrapped.state;
  const rawSchemaVal = s.schema;
  const sourceSchema = (rawSchemaVal === undefined || rawSchemaVal === null) ? 4 : Number(rawSchemaVal);
  if(!Number.isFinite(sourceSchema) || sourceSchema < 1 || sourceSchema > SUPPORTED_MAX_SCHEMA){
   pushIssue(blockers, 'UNSUPPORTED_SCHEMA', 'blocker', '$.schema', null, String(rawSchemaVal),
    'Desteklenmeyen şema sürümü: ' + String(rawSchemaVal), 'Yalnızca şema 1–4 desteklenir; sürüme uygun dönüştürücü gerekir.');
  }

  // Run pure read-only adapter (optional test hook opts._postNormalizeTransform ONLY for negative blocker testing!)
  let taskStoreData = RT.normalizeReadOnly(rawInput, { lang });
  if(typeof options._postNormalizeTransform === 'function'){
   taskStoreData = options._postNormalizeTransform(taskStoreData);
  }

  // Verify zero mutation of source input
  let rawJsonAfter = '';
  try{ rawJsonAfter = JSON.stringify(rawInput); }catch(_){}
  if(sha256Hex(rawJsonAfter) !== canonicalBeforeHash){
   pushIssue(blockers, 'ADAPTER_MUTATED_SOURCE', 'blocker', '$', null, null,
    'Adapter çalışma sırasında kaynak state nesnesini değiştirdi.', 'Adapter içinde tüm mutasyonları kaldırın.');
  }

  // Verify TaskStoreData is strictly JSON-serializable
  let taskStoreJson = '';
  try{
   RT.assertPureSerializableData(taskStoreData);
   taskStoreJson = JSON.stringify(taskStoreData);
  }catch(err){
   pushIssue(blockers, 'NON_SERIALIZABLE_TASKSTORE', 'blocker', 'TaskStoreData', null, null,
    'TaskStoreData serileştirilemeyen alan içeriyor: ' + err.message, 'Fonksiyon/Map/Set/Date alanlarını runtime katmanına taşıyın.');
  }

  // Optional determinism check (second run on same input)
  const secondRun = RT.normalizeReadOnly(rawInput, { lang });
  const deterministicVerified = (secondRun.items.length === taskStoreData.items.length) &&
   secondRun.items.every((it, idx) => it.id === taskStoreData.items[idx].id && it.occurrenceId === taskStoreData.items[idx].occurrenceId);

  const selectors = RT.createSelectors(taskStoreData);
  const planner = (s.planner && typeof s.planner === 'object') ? s.planner : {};
  const play = (planner.play && typeof planner.play === 'object') ? planner.play : {};
  const progress = (s.progress && typeof s.progress === 'object') ? s.progress : {};
  const baseDaysRaw = Array.isArray(s.baseDays) ? s.baseDays : [];
  const extraDatesRaw = Array.isArray(planner.dates) ? planner.dates : [];
  const legacyPlans = Array.isArray(planner.plans) ? planner.plans : [];
  const legacyQuestions = Array.isArray(planner.questions) ? planner.questions : [];
  const legacyDailyTasks = (play.dailyTasks && typeof play.dailyTasks === 'object') ? play.dailyTasks : {};
  const legacyAnchors = (play.dailyAnchors && typeof play.dailyAnchors === 'object') ? play.dailyAnchors : {};
  const legacySkipped = (play.skipped && typeof play.skipped === 'object') ? play.skipped : {};
  const legacyWeekly = (play.weekly && typeof play.weekly === 'object') ? play.weekly : {};
  const legacyFlow = (play.dailyFlow && typeof play.dailyFlow === 'object') ? play.dailyFlow : null;
  const focusSessions = Array.isArray(play.focusSessions) ? play.focusSessions : (Array.isArray(s.focusSessions) ? s.focusSessions : []);

  // Requirement 2: Exhaustive Date Universe across all 10 sources
  const dtBase = createDateTracker();
  const dtPlans = createDateTracker();
  const dtDailyTasks = createDateTracker();
  const dtAnchors = createDateTracker();
  const dtFlow = createDateTracker();
  const dtWeeklyTransferred = createDateTracker();
  const dtSkipped = createDateTracker();
  const dtPostponed = createDateTracker();
  const dtQuestions = createDateTracker();
  const dtFocus = createDateTracker();

  const daysList = [];
  const dateToDayIdx = new Map();
  let baseDaysTasksCount = 0;
  baseDaysRaw.forEach((d, idx) => {
   const validD = trackDate(dtBase, d && d.date, RT);
   const tasks = Array.isArray(d && d.tasks) ? d.tasks : [];
   baseDaysTasksCount += tasks.length;
   daysList.push({ date: validD, tasks });
   if(validD && !dateToDayIdx.has(validD)) dateToDayIdx.set(validD, daysList.length - 1);
   if(!validD && d && d.date){
    pushIssue(warnings, 'INVALID_DATE_PRESERVED', 'warning', 'baseDays[' + idx + '].date', null, null,
     'Geçersiz baseDays tarihi tespit edildi.', 'Kayıt inceleme gerektirir; tarih null olarak ele alındı.');
   }
  });
  extraDatesRaw.forEach(rawD => {
   const dn = RT.normalizeDate(rawD);
   if(dn.date && !dateToDayIdx.has(dn.date)){
    daysList.push({ date: dn.date, tasks: [] });
    dateToDayIdx.set(dn.date, daysList.length - 1);
   }
  });

  // Expand legacy plans for independent verification & date universe
  const schedByDate = new Map();
  const planEntriesByPlanIdx = new Map();
  let totalPlanGeneratedEntries = 0;
  legacyPlans.forEach((p, pIdx) => {
   if(!p || typeof p !== 'object') return;
   trackDate(dtPlans, p.begin, RT);
   trackDate(dtPlans, p.end, RT);
   const ents = RT.expandLegacyPlanEntries(p);
   planEntriesByPlanIdx.set(pIdx, ents);
   totalPlanGeneratedEntries += ents.length;
   for(const e of ents){
    trackDate(dtPlans, e.date, RT);
    if(!schedByDate.has(e.date)) schedByDate.set(e.date, []);
    schedByDate.get(e.date).push(e);
   }
   if(ents.length === 0){
    pushIssue(warnings, 'TEMPLATE_WITHOUT_OCCURRENCE', 'info', 'planner.plans[' + pIdx + ']', null, p.id || null,
     'Plan şablonu geçerli bir occurrence üretmedi.', 'Başlangıç/bitiş tarihi ve hafta günlerini kontrol edin.');
   }
  });

  // Questions
  const qByDate = new Map();
  let questionsWithValidDue = 0, questionsWithInvalidDue = 0, questionsWithoutDue = 0;
  legacyQuestions.forEach((q, qIdx) => {
   if(!q || typeof q !== 'object') return;
   if(!q.due){
    questionsWithoutDue++;
    dtQuestions.undatedCount++;
    return;
   }
   const validD = trackDate(dtQuestions, q.due, RT);
   if(validD){
    questionsWithValidDue++;
    if(!qByDate.has(validD)) qByDate.set(validD, []);
    qByDate.get(validD).push({ q, qIdx });
   }else{
    questionsWithInvalidDue++;
    pushIssue(warnings, 'INVALID_DATE_PRESERVED', 'warning', 'planner.questions[' + qIdx + '].due', null, q.id || null,
     'Soru tekrar tarihi geçersiz; tarihsiz kutuya korundu.', 'Geçerli YYYY-MM-DD tarihi atayın.');
   }
  });

  // Weekly templates
  const weeklyDaysOrder = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  let weeklyTemplateCount = 0;
  const weeklyTitlesLower = new Set();
  weeklyDaysOrder.forEach(wk => {
   const arr = Array.isArray(legacyWeekly[wk]) ? legacyWeekly[wk] : [];
   arr.forEach((b, idx) => {
    if(b === null || b === undefined) return;
    const label = typeof b === 'string' ? b.trim() : String((b && (b.subject || b.name || b.title)) || '').trim();
    if(!label) return;
    weeklyTemplateCount++;
    weeklyTitlesLower.add(label.toLowerCase());
    pushIssue(warnings, 'TEMPLATE_WITHOUT_OCCURRENCE', 'info', 'planner.play.weekly.' + wk + '[' + idx + ']', null, (b && b.id) || null,
     'Haftalık program şablonu yalnızca template_only olarak sınıflandırıldı.', 'Occurrence üretimi Aşama 3C/3D rolling-window aşamasında yapılacaktır.');
   });
  });

  // DailyFlow templates & doneByDate
  const flowBlocks = (legacyFlow && Array.isArray(legacyFlow.blocks)) ? legacyFlow.blocks.filter(b => b && typeof b === 'object') : [];
  let dailyFlowDoneCount = 0;
  if(legacyFlow && legacyFlow.doneByDate && typeof legacyFlow.doneByDate === 'object'){
   Object.keys(legacyFlow.doneByDate).sort().forEach(rawD => {
    const validD = trackDate(dtFlow, rawD, RT);
    const arr = Array.isArray(legacyFlow.doneByDate[rawD]) ? legacyFlow.doneByDate[rawD] : [];
    dailyFlowDoneCount += arr.length;
    if(!validD){
     pushIssue(warnings, 'INVALID_DATE_PRESERVED', 'warning', 'planner.play.dailyFlow.doneByDate["' + rawD + '"]', null, null,
      'dailyFlow.doneByDate içinde geçersiz tarih anahtarı.', 'Tarih anahtarı atlandı; ham kayıt korundu.');
    }
   });
  }
  flowBlocks.forEach((b, idx) => {
   pushIssue(warnings, 'TEMPLATE_WITHOUT_OCCURRENCE', 'info', 'planner.play.dailyFlow.blocks[' + idx + ']', null, b.id || null,
    'Saatli akış bloğu template_only olarak sınıflandırıldı (geçmiş doneByDate kayıtları ayrı flow occurrence oldu).', 'Günlük akış üretimi 3C/3D aşamasında etkinleşecektir.');
  });

  // Daily tasks, moved/postponed, weekly-transferred detection
  let validDailyTasksCount = 0, invalidDateDailyTasksCount = 0;
  const allDailyTasksFlat = [];
  Object.keys(legacyDailyTasks).sort().forEach(rawD => {
   const arr = Array.isArray(legacyDailyTasks[rawD]) ? legacyDailyTasks[rawD] : [];
   const validD = trackDate(dtDailyTasks, rawD, RT);
   if(!validD && arr.length){
    invalidDateDailyTasksCount += arr.length;
    pushIssue(warnings, 'INVALID_DATE_PRESERVED', 'warning', 'planner.play.dailyTasks["' + rawD + '"]', null, null,
     'Geçersiz tarihli günlük görevler tarihsiz (undated) kutuya korundu.', 'Kullanıcı tarihsiz kutudan tarih atayabilir.');
    pushIssue(warnings, 'UNDATED_TASK', 'info', 'planner.play.dailyTasks["' + rawD + '"]', null, null,
     arr.length + ' görev date:null olarak sınıflandırıldı.', 'Takvim seçicilerine dahil edilmez.');
   }else{
    validDailyTasksCount += arr.length;
   }
   arr.forEach((t, tIdx) => {
    if(!t || typeof t !== 'object') return;
    if(validD && (t.fromWeekly || t.weeklyId || t.source === 'weekly')){
     trackDate(dtWeeklyTransferred, validD, RT);
    }
    if(t.postponedFrom){
     trackDate(dtPostponed, t.postponedFrom, RT);
     if(validD) trackDate(dtPostponed, validD, RT);
    }
    allDailyTasksFlat.push({ date: validD, rawDate: rawD, t, tIdx });
   });
  });

  // Anchors
  let totalAnchorsCount = 0;
  Object.keys(legacyAnchors).sort().forEach(rawD => {
   const validD = trackDate(dtAnchors, rawD, RT);
   const arr = Array.isArray(legacyAnchors[rawD]) ? legacyAnchors[rawD] : [];
   totalAnchorsCount += arr.length;
   if(!validD && arr.length){
    pushIssue(warnings, 'INVALID_DATE_PRESERVED', 'warning', 'planner.play.dailyAnchors["' + rawD + '"]', null, null,
     'Geçersiz tarihli çapa kaydı tespit edildi.', 'Ham veri korundu; aktif takvime eklenmedi.');
   }
  });

  // Skipped
  let totalSkippedCount = 0;
  const skippedRecords = [];
  Object.keys(legacySkipped).sort().forEach(rawD => {
   const validD = trackDate(dtSkipped, rawD, RT);
   const arr = Array.isArray(legacySkipped[rawD]) ? legacySkipped[rawD] : [];
   totalSkippedCount += arr.length;
   arr.forEach((sid, sIdx) => {
    skippedRecords.push({ fromDate: validD, rawDate: rawD, skippedId: String(sid), index: sIdx });
   });
  });

  // Focus sessions dates
  focusSessions.forEach(sess => {
   if(!sess || typeof sess !== 'object') return;
   if(sess.localDateKey) trackDate(dtFocus, sess.localDateKey, RT);
   else if(Number.isFinite(Number(sess.endedAt))) trackDate(dtFocus, RT.toLocalDateKey(Number(sess.endedAt)), RT);
   else dtFocus.undatedCount++;
  });

  // Overall date union
  const overallDateSet = new Set();
  [dtBase, dtPlans, dtDailyTasks, dtAnchors, dtFlow, dtWeeklyTransferred, dtSkipped, dtPostponed, dtQuestions, dtFocus]
   .forEach(tr => tr.validDates.forEach(d => overallDateSet.add(d)));
  const overallDatesSorted = Array.from(overallDateSet).sort();

  // Requirement 5: Detailed Done Index & Field-Level Canonical Parity Analysis
  const perDayCompletion = [];
  let legacyRowTotal = 0, normalizedRowTotal = 0;
  let legacyDoneTotal = 0, normalizedDoneTotal = 0;
  let parityMismatchedDays = 0, statusMismatchCount = 0, countMismatchCount = 0;
  let outOfRangeCount = 0, duplicateIndexCount = 0, missingRowCount = 0;
  let daysWithDoneDiff = 0;

  // Check all dates in daysList + any date with items in TaskStoreData
  const parityDateSet = new Set(overallDatesSorted);
  const parityDates = Array.from(parityDateSet).sort();

  for(const isoDate of parityDates){
   const legacyRows = buildLegacyRowsForDate(s, isoDate, daysList, dateToDayIdx, schedByDate, qByDate, lang, RT);
   const normParityRows = selectors.getDayRowsParity(isoDate);
   const dayIdx = dateToDayIdx.has(isoDate) ? dateToDayIdx.get(isoDate) : -1;
   const progRec = dayIdx >= 0 ? (progress[dayIdx] || progress[String(dayIdx)]) : null;
   const rawDoneArr = (progRec && Array.isArray(progRec.done)) ? progRec.done : [];
   const skippedOnDay = Array.isArray(legacySkipped[isoDate]) ? legacySkipped[isoDate] : [];

   // Analyze raw done indices (1-based: 0 is legacy bonus slot, 1..N are rows)
   const seenRowIndices = new Set();
   const indexMappings = [];
   let dayOutOfRange = 0, dayDupIdx = 0, dayMissingRow = 0;
   const doneSet = new Set();

   rawDoneArr.forEach(idxVal => {
    if(idxVal === 0) return; // legacy bonus slot
    if(!Number.isInteger(idxVal) || idxVal < 1 || idxVal > legacyRows.length){
     dayOutOfRange++;
     outOfRangeCount++;
     pushIssue(blockers, 'DONE_INDEX_OUT_OF_RANGE', 'blocker', 'progress[' + dayIdx + '].done', isoDate, String(idxVal),
      'Done indeksi (' + idxVal + ') eski satır sayısının (' + legacyRows.length + ') dışında.',
      'Geçersiz indeksi temizlemeden kalıcı geçiş yapmayın.');
     indexMappings.push({ doneIndex: idxVal, legacyOldId: null, taskId: null, status: null, valid: false, reason: 'out_of_range' });
     return;
    }
    if(seenRowIndices.has(idxVal)){
     dayDupIdx++;
     duplicateIndexCount++;
     pushIssue(warnings, 'DUPLICATE_TITLE_DIFFERENT_SOURCE', 'warning', 'progress[' + dayIdx + '].done', isoDate, String(idxVal),
      'Aynı 1-tabanlı done indeksi (' + idxVal + ') birden fazla kez tekrarlanıyor.', 'Tekilleştirme gerekir.');
     return;
    }
    seenRowIndices.add(idxVal);
    doneSet.add(idxVal);
    const lRow = legacyRows[idxVal - 1];
    const nItem = taskStoreData.items.find(it => it.date === isoDate && it.legacyParityOrder === (idxVal - 1) && it.status !== 'skipped');
    if(!lRow || !nItem){
     dayMissingRow++;
     missingRowCount++;
     pushIssue(blockers, 'DONE_INDEX_MAPS_TO_MISSING_ROW', 'blocker', 'progress[' + dayIdx + '].done', isoDate, String(idxVal),
      'Done indeksi (' + idxVal + ') normalize edilmiş görev satırına eşleşmedi.', 'Satır sıralama eşlemesini düzeltin.');
     indexMappings.push({ doneIndex: idxVal, legacyOldId: lRow ? lRow.oldId : null, taskId: null, status: null, valid: false, reason: 'missing_row' });
    }else{
     indexMappings.push({ doneIndex: idxVal, legacyOldId: lRow.oldId, taskId: nItem.id, status: nItem.status, valid: true });
    }
   });

   const legacySig = RT.buildCanonicalSignature(legacyRows.map((r, i) => ({
    sourceType: r.sourceType,
    title: r.title,
    description: r.description,
    date: isoDate,
    status: (r.qSolved || doneSet.has(i + 1)) ? 'done' : 'todo',
    estimatedMinutes: r.estimatedMinutes,
    plannedTime: r.plannedTime,
    timeBucket: r.timeBucket,
    legacyOrder: i,
    movedOrSkipped: r.movedOrSkipped
   })));
   const normSig = RT.buildCanonicalSignature(normParityRows);

   legacyRowTotal += legacySig.length;
   normalizedRowTotal += normSig.length;
   const dayLegacyDone = legacySig.filter(r => r.status === 'done').length;
   const dayNormDone = normSig.filter(r => r.status === 'done').length;
   legacyDoneTotal += dayLegacyDone;
   normalizedDoneTotal += dayNormDone;

   let dayParityFailed = false;
   if(legacySig.length !== normSig.length){
    dayParityFailed = true;
    countMismatchCount++;
    pushIssue(blockers, 'TASK_COUNT_PARITY_MISMATCH', 'blocker', 'rows("' + isoDate + '")', isoDate, null,
     'Görev sayısı uyuşmuyor: eski=' + legacySig.length + ', yeni=' + normSig.length, 'Adapter satır üretimini düzeltin.');
   }else{
    for(let i = 0; i < legacySig.length; i++){
     if(legacySig[i].status !== normSig[i].status || legacySig[i].title !== normSig[i].title || legacySig[i].sourceType !== normSig[i].sourceType){
      dayParityFailed = true;
      statusMismatchCount++;
      pushIssue(blockers, 'STATUS_PARITY_MISMATCH', 'blocker', 'rows("' + isoDate + '")[' + i + ']', isoDate, legacyRows[i] && legacyRows[i].oldId,
       'Satır ' + i + ' durum/görev uyuşmazlığı: eski=' + legacySig[i].status + ' (' + redactTitle(legacySig[i].title, includeFullTitles) + '), yeni=' + normSig[i].status,
       '1-tabanlı done indeks eşlemesini düzeltin.');
     }
    }
   }
   if(dayParityFailed) parityMismatchedDays++;
   if(dayLegacyDone !== dayNormDone || dayOutOfRange > 0 || dayMissingRow > 0 || dayParityFailed){
    daysWithDoneDiff++;
   }

   // Record perDay entry if the day has any done indices, skipped items, or issues (keep report compact on 5,000-task sets)
   if(rawDoneArr.length > 0 || skippedOnDay.length > 0 || dayParityFailed){
    perDayCompletion.push({
     date: isoDate,
     legacyRowCount: legacyRows.length,
     legacyDoneIndices: rawDoneArr.slice(),
     oneBased: true,
     skippedCount: skippedOnDay.length,
     skippedShiftedOrder: skippedOnDay.length > 0,
     legacyDoneCount: dayLegacyDone,
     normalizedDoneCount: dayNormDone,
     outOfRangeCount: dayOutOfRange,
     duplicateIndexCount: dayDupIdx,
     missingRowCount: dayMissingRow,
     mappings: indexMappings
    });
   }
  }

  // Requirement 4 & 13: ID Analysis (stable IDs, occurrenceIds, duplicate title different source, unknown timestamps)
  const itemIdCounts = new Map();
  const occIdCounts = new Map();
  let collisionSuffixedIds = 0;
  let unknownTimestampCount = 0;
  const titleDateSources = new Map();
  const planIdSet = new Set(taskStoreData.plans.map(p => p.id));

  taskStoreData.items.forEach(it => {
   itemIdCounts.set(it.id, (itemIdCounts.get(it.id) || 0) + 1);
   if(/_c\d+$/.test(it.id)) collisionSuffixedIds++;
   if(it.occurrenceId){
    occIdCounts.set(it.occurrenceId, (occIdCounts.get(it.occurrenceId) || 0) + 1);
   }
   if(it.timestampOrigin === 'unknown') unknownTimestampCount++;
   if(it.parentPlanId && !planIdSet.has(it.parentPlanId)){
    pushIssue(warnings, 'ORPHAN_PLAN_REFERENCE', 'warning', 'items.' + it.id, it.date, it.parentPlanId,
     'TaskOccurrence.parentPlanId eşleşen bir PlanDefinition bulamadı.', 'Plan referansını kontrol edin.');
   }
   if(it.date && it.title){
    const k = it.date + '|' + it.title.trim().toLowerCase();
    if(!titleDateSources.has(k)) titleDateSources.set(k, new Set());
    titleDateSources.get(k).add(it.sourceType);
   }
  });

  if(unknownTimestampCount > 0){
   pushIssue(warnings, 'LEGACY_TIMESTAMP_UNKNOWN', 'info', 'items[*].timestampOrigin', null, null,
    unknownTimestampCount + ' eski kaydın oluşturma zamanı bilinmiyor (createdAt: null korundu).', 'Uydurma zaman damgası yazılmadı.');
  }
  titleDateSources.forEach((srcSet, k) => {
   if(srcSet.size > 1){
    const dPart = k.split('|')[0];
    pushIssue(warnings, 'DUPLICATE_TITLE_DIFFERENT_SOURCE', 'info', 'items', dPart, null,
     'Aynı gün ve aynı başlığa sahip farklı kaynaklı görevler var (' + Array.from(srcSet).join(', ') + ').', 'Ayrı kaynak türleri ayrı deterministik ID ile korundu.');
   }
  });

  let unresolvedDuplicateStableIds = 0;
  itemIdCounts.forEach((cnt, id) => {
   if(cnt > 1){
    unresolvedDuplicateStableIds++;
    pushIssue(blockers, 'DUPLICATE_STABLE_ID_UNRESOLVED', 'blocker', 'items', null, id,
     'Çözümlenmemiş yinelenen stable ID: ' + id + ' (' + cnt + ' kez).', 'Deterministik çakışma çözücüsünü düzeltin.');
   }
  });

  let unresolvedDuplicateOccurrenceIds = 0;
  occIdCounts.forEach((cnt, oid) => {
   if(cnt > 1){
    unresolvedDuplicateOccurrenceIds++;
    pushIssue(blockers, 'DUPLICATE_OCCURRENCE_ID_UNRESOLVED', 'blocker', 'items', null, oid,
     'Çözümlenmemiş yinelenen occurrenceId: ' + oid + ' (' + cnt + ' kez).', 'Occurrence anahtarının benzersizliğini sağlayın.');
   }
  });

  // Requirement 7: Moved / Skipped Confidence Analysis
  const movedCandidates = [];
  const targetHitCount = new Map();
  let mergedMovedCount = 0, unmatchedSkippedCount = 0, ambiguousMovedCount = 0, ghostTaskRiskCount = 0;

  // Lookup skipped item title from normalized items (status === 'skipped')
  const skippedItemByDateAndOldId = new Map();
  taskStoreData.items.forEach(it => {
   if(it.status === 'skipped' && it.date && it.legacyRef && it.legacyRef.oldId){
    skippedItemByDateAndOldId.set(it.date + '|' + it.legacyRef.oldId, it);
   }
  });

  const movedDailyItems = allDailyTasksFlat.filter(x => x.date && x.t);
  skippedRecords.forEach(sk => {
   const skItem = sk.fromDate ? skippedItemByDateAndOldId.get(sk.fromDate + '|' + sk.skippedId) : null;
   const skTitle = skItem ? skItem.title.trim().toLowerCase() : '';
   let bestMatch = null;
   let confidence = 'no_match';

   // 1) exact_id (target id === 'mv_' + skippedId)
   const exactMatch = movedDailyItems.find(x => typeof x.t.id === 'string' && x.t.id === ('mv_' + sk.skippedId));
   if(exactMatch){ bestMatch = exactMatch; confidence = 'exact_id'; }

   // 2) preserved_old_id (target.movedFromId === skippedId or target.oldId === skippedId with postponedFrom === fromDate)
   if(!bestMatch){
    const presMatch = movedDailyItems.find(x => (x.t.movedFromId === sk.skippedId || x.t.originId === sk.skippedId || (x.t.postponedFrom === sk.fromDate && typeof x.t.id === 'string' && x.t.id.includes(sk.skippedId))));
    if(presMatch){ bestMatch = presMatch; confidence = 'preserved_old_id'; }
   }

   // 3) exact_source_signature (postponedFrom === fromDate + exact title + mv_ prefix)
   if(!bestMatch && skTitle){
    const sigMatches = movedDailyItems.filter(x => x.t.postponedFrom === sk.fromDate && String(x.t.name || '').trim().toLowerCase() === skTitle && typeof x.t.id === 'string' && x.t.id.startsWith('mv_'));
    if(sigMatches.length === 1){ bestMatch = sigMatches[0]; confidence = 'exact_source_signature'; }
   }

   // 4) ambiguous_title_only (same title on later date without reliable ID/postponedFrom proof -> NEVER auto-merge!)
   if(!bestMatch && skTitle){
    const titleOnly = movedDailyItems.find(x => x.date !== sk.fromDate && String(x.t.name || '').trim().toLowerCase() === skTitle);
    if(titleOnly){ bestMatch = titleOnly; confidence = 'ambiguous_title_only'; }
   }

   if(confidence === 'exact_id' || confidence === 'preserved_old_id' || confidence === 'exact_source_signature'){
    mergedMovedCount++;
    const tk = bestMatch.date + '|' + (bestMatch.t.id || bestMatch.tIdx);
    targetHitCount.set(tk, (targetHitCount.get(tk) || 0) + 1);
    movedCandidates.push({ fromDate: sk.fromDate, toDate: bestMatch.date, skippedId: sk.skippedId, targetId: bestMatch.t.id || null, confidence, action: 'auto_merge_eligible' });
   }else if(confidence === 'ambiguous_title_only'){
    ambiguousMovedCount++;
    ghostTaskRiskCount++;
    pushIssue(warnings, 'DUPLICATE_TITLE_DIFFERENT_SOURCE', 'warning', 'planner.play.skipped["' + sk.rawDate + '"]', sk.fromDate, sk.skippedId,
     'Belirsiz moved/skipped başlık eşleşmesi; otomatik birleştirme yapılmadı, iki kayıt korundu.', 'Kullanıcı veya 3D arayüzü manuel doğrulamalıdır.');
    movedCandidates.push({ fromDate: sk.fromDate, toDate: bestMatch.date, skippedId: sk.skippedId, targetId: bestMatch.t.id || null, confidence, action: 'keep_both_with_warning' });
   }else{
    unmatchedSkippedCount++;
    movedCandidates.push({ fromDate: sk.fromDate, toDate: null, skippedId: sk.skippedId, targetId: null, confidence: 'no_match', action: 'keep_skipped_only' });
   }
  });

  let multiCandidateTargetCount = 0;
  targetHitCount.forEach(cnt => { if(cnt > 1) multiCandidateTargetCount++; });

  // Requirement 8: Per-Plan & Occurrence Analysis
  const planByKind = {};
  const planByStatus = {};
  const planDetails = taskStoreData.plans.map(p => {
   planByKind[p.kind] = (planByKind[p.kind] || 0) + 1;
   planByStatus[p.status] = (planByStatus[p.status] || 0) + 1;
   const pItems = taskStoreData.items.filter(it => it.parentPlanId === p.id);
   const pDates = pItems.map(it => it.date).filter(Boolean).sort();
   const seenOcc = new Set();
   let dupOcc = 0;
   pItems.forEach(it => { if(it.occurrenceId){ if(seenOcc.has(it.occurrenceId)) dupOcc++; else seenOcc.add(it.occurrenceId); } });
   const legacyEntryCount = (p.legacyRef && p.legacyRef.kind === 'planner_plan' && planEntriesByPlanIdx.has(p.legacyRef.index))
    ? planEntriesByPlanIdx.get(p.legacyRef.index).length : 0;
   const weekCount = Array.isArray(p.weekDays) && p.weekDays.length ? p.weekDays.length : 7;
   const estRollingCount = (p.status === 'active') ? Math.round((ROLLING_WINDOW_ESTIMATE_DAYS / 7) * weekCount) : 0;
   return {
    planId: p.id,
    kind: p.kind,
    title: redactTitle(p.title, includeFullTitles),
    status: p.status,
    beginDate: p.beginDate,
    endDate: p.endDate,
    weekDays: p.weekDays,
    legacyEntryCount,
    occurrenceCount: pItems.length,
    templateOnly: pItems.length === 0,
    duplicateOccurrenceIds: dupOcc,
    statusCounts: {
     done: pItems.filter(x => x.status === 'done').length,
     todo: pItems.filter(x => x.status === 'todo').length,
     skipped: pItems.filter(x => x.status === 'skipped').length
    },
    dateRange: { earliest: pDates[0] || null, latest: pDates[pDates.length - 1] || null },
    nextOccurrenceSequence: p.nextOccurrenceSequence,
    estimatedRollingWindowOccurrences: estRollingCount
   };
  });

  // Requirement 9: Focus Session Link Analysis (read-only, never mutates focusSessions or focusSessionMonthly)
  const itemById = new Map();
  const itemsByOldId = new Map();
  const itemsByOccId = new Map();
  const itemsByTitleLower = new Map();
  taskStoreData.items.forEach(it => {
   itemById.set(it.id, it);
   if(it.legacyRef && it.legacyRef.oldId){
    const oid = String(it.legacyRef.oldId);
    if(!itemsByOldId.has(oid)) itemsByOldId.set(oid, []);
    itemsByOldId.get(oid).push(it);
   }
   if(it.occurrenceId){
    if(!itemsByOccId.has(it.occurrenceId)) itemsByOccId.set(it.occurrenceId, []);
    itemsByOccId.get(it.occurrenceId).push(it);
   }
   const tl = it.title.trim().toLowerCase();
   if(tl){
    if(!itemsByTitleLower.has(tl)) itemsByTitleLower.set(tl, []);
    itemsByTitleLower.get(tl).push(it);
   }
  });

  const focusClasses = {
   direct_task_id_match: 0,
   legacy_old_id_match: 0,
   occurrence_id_match: 0,
   title_snapshot_only: 0,
   task_id_null: 0,
   unresolved: 0
  };
  let multiMatchTaskIdCount = 0;
  let archivedOrSkippedTargetCount = 0;

  focusSessions.forEach((sess, sIdx) => {
   if(!sess || typeof sess !== 'object') return;
   const tid = sess.taskId;
   if(tid === null || tid === undefined || tid === ''){
    focusClasses.task_id_null++;
    return;
   }
   const tidStr = String(tid);
   if(itemById.has(tidStr)){
    focusClasses.direct_task_id_match++;
    const tgt = itemById.get(tidStr);
    if(tgt.status === 'archived' || tgt.status === 'skipped') archivedOrSkippedTargetCount++;
    return;
   }
   if(itemsByOccId.has(tidStr)){
    focusClasses.occurrence_id_match++;
    const arr = itemsByOccId.get(tidStr);
    if(arr.length > 1) multiMatchTaskIdCount++;
    if(arr.some(x => x.status === 'archived' || x.status === 'skipped')) archivedOrSkippedTargetCount++;
    return;
   }
   if(itemsByOldId.has(tidStr)){
    focusClasses.legacy_old_id_match++;
    const arr = itemsByOldId.get(tidStr);
    if(arr.length > 1) multiMatchTaskIdCount++;
    if(arr.some(x => x.status === 'archived' || x.status === 'skipped')) archivedOrSkippedTargetCount++;
    return;
   }
   const snap = String(sess.titleSnapshot || sess.title || '').trim().toLowerCase();
   if(snap && itemsByTitleLower.has(snap)){
    focusClasses.title_snapshot_only++;
    pushIssue(warnings, 'FOCUS_SESSION_UNLINKED', 'info', 'focusSessions[' + sIdx + ']', sess.localDateKey || null, tidStr,
     'Oturum yalnızca titleSnapshot ile eşleşti; otomatik bağ kurulmadı.', 'Bağlantı salt-okunur bırakılır.');
    return;
   }
   focusClasses.unresolved++;
   pushIssue(warnings, 'FOCUS_SESSION_UNLINKED', 'warning', 'focusSessions[' + sIdx + ']', sess.localDateKey || null, tidStr,
    'Focus oturumu taskId=' + tidStr + ' hiçbir göreve bağlanamadı.', 'Oturum geçmişi korunur, görev bağı null/unresolved raporlanır.');
  });

  // Requirement 10: Reward Risk Analysis (zero mutations, zero recalculation)
  let progressHeartCount = 0, bonusCount = 0;
  Object.keys(progress).forEach(k => {
   const p = progress[k];
   if(!p || typeof p !== 'object') return;
   if(Array.isArray(p.done)){
    progressHeartCount += p.done.length;
    if(p.done.includes(0)) bonusCount++;
   }
  });
  const xpValue = Number(play.xp || (s.tools && s.tools.xp) || 0);
  const bowCount = Array.isArray(play.customBows) ? play.customBows.length : (Array.isArray(s.tools && s.tools.earned) ? s.tools.earned.length : 0);
  const bouquetCount = Array.isArray(play.bouquets) ? play.bouquets.length : 0;
  const totalNormalizedDoneAllSources = taskStoreData.items.filter(it => it.status === 'done').length;
  // Detect potential duplicate completion risk (e.g. same day/title marked done across >1 sourceType)
  const doneByDateTitle = new Map();
  taskStoreData.items.forEach(it => {
   if(it.status !== 'done' || !it.date) return;
   const k = it.date + '|' + it.title.trim().toLowerCase();
   doneByDateTitle.set(k, (doneByDateTitle.get(k) || 0) + 1);
  });
  let dupCompletionRiskCount = 0;
  doneByDateTitle.forEach(cnt => { if(cnt > 1) dupCompletionRiskCount++; });
  const reRewardRiskDetected = (totalNormalizedDoneAllSources > legacyDoneTotal && dailyFlowDoneCount === 0 && dupCompletionRiskCount > 0);
  if(reRewardRiskDetected){
   pushIssue(blockers, 'REWARD_COUNT_RISK', 'blocker', 'progress', null, null,
    'Normalize done sayısı eski done toplamını beklenmedik biçimde aşıyor (yinelenen ödül riski).', '3C öncesi rewardGrantKey tekilleştirmesi zorunludur.');
  }

  // Requirement 3: Exact Source -> Normalized Accounting Equation
  const boundAnchorCount = Object.values(taskStoreData.dayViews.anchors || {}).reduce((acc, ids) => acc + ids.length, 0) -
   taskStoreData.items.filter(it => it.sourceType === 'anchor').length;
  const independentAnchorCount = taskStoreData.items.filter(it => it.sourceType === 'anchor').length;
  const plansWithoutEntriesCount = legacyPlans.filter((_, idx) => (planEntriesByPlanIdx.get(idx) || []).length === 0).length;

  // Source records ledger (every single legacy record counted once)
  const totalSourceRecords =
   baseDaysTasksCount +
   totalPlanGeneratedEntries +
   plansWithoutEntriesCount +
   weeklyTemplateCount +
   flowBlocks.length +
   dailyFlowDoneCount +
   validDailyTasksCount +
   invalidDateDailyTasksCount +
   totalAnchorsCount +
   questionsWithValidDue +
   questionsWithInvalidDue +
   questionsWithoutDue;

  // Classify every source record into EXACTLY ONE of the 6 mutually exclusive categories:
  // Note: skipped entries are already a subset of base/plan/question/dailyTasks records (they live in items with status:'skipped').
  // Merged moved tasks: each merged skipped+mv pair counts the moved target as merged_as_moved_task (instead of mapped).
  const activeSkippedItemsCount = taskStoreData.items.filter(it => it.status === 'skipped').length;
  const mergedBucket = Math.min(mergedMovedCount, validDailyTasksCount);
  const excludedSkippedSuperseded = Math.min(activeSkippedItemsCount, mergedBucket);
  const excludedSkippedNoMove = Math.max(0, activeSkippedItemsCount - excludedSkippedSuperseded);

  const mappedBucket =
   (baseDaysTasksCount + totalPlanGeneratedEntries + questionsWithValidDue + validDailyTasksCount - activeSkippedItemsCount - mergedBucket) +
   independentAnchorCount +
   dailyFlowDoneCount;
  const templateOnlyBucket = plansWithoutEntriesCount + weeklyTemplateCount + flowBlocks.length;
  const excludedByRuleBucket = questionsWithoutDue + Math.max(0, boundAnchorCount) + excludedSkippedSuperseded + excludedSkippedNoMove;
  const invalidPreservedBucket = invalidDateDailyTasksCount + questionsWithInvalidDue;
  const blockerUnresolvedBucket = Math.max(0, totalSourceRecords - (mappedBucket + templateOnlyBucket + mergedBucket + excludedByRuleBucket + invalidPreservedBucket));

  if(questionsWithoutDue > 0){
   exclusions.push({ reasonCode: 'QUESTION_NO_DUE_DATE', sourcePath: 'planner.questions', count: questionsWithoutDue, description: 'due tarihi olmayan yanlış sorular takvim görevine dönüştürülmez.' });
  }
  if(boundAnchorCount > 0){
   exclusions.push({ reasonCode: 'ANCHOR_BOUND_TO_EXISTING_TASK', sourcePath: 'planner.play.dailyAnchors', count: boundAnchorCount, description: 'Mevcut göreve bağlanan çapalar yeni görev açmaz, dayViews.anchors içine bağlanır.' });
  }
  if(excludedSkippedSuperseded > 0){
   exclusions.push({ reasonCode: 'SKIPPED_SUPERSEDED_BY_MOVE', sourcePath: 'planner.play.skipped', count: excludedSkippedSuperseded, description: 'Güvenilir taşınmış hedefle eşleşen eski skipped kaynağı pasif arşivlenir.' });
  }
  if(excludedSkippedNoMove > 0){
   exclusions.push({ reasonCode: 'SKIPPED_WITHOUT_MOVED_TARGET', sourcePath: 'planner.play.skipped', count: excludedSkippedNoMove, description: 'Taşınmış karşılığı olmayan atlanan görevler status:skipped olarak pasif korunur.' });
  }
  if(blockerUnresolvedBucket > 0){
   pushIssue(blockers, 'SOURCE_RECORD_DROPPED', 'blocker', '$', null, null,
    blockerUnresolvedBucket + ' kaynak kayıt muhasebe denklemi dışında kaldı.', 'Eşleme muhasebesini düzeltin.');
  }

  const accountingSum = mappedBucket + templateOnlyBucket + mergedBucket + excludedByRuleBucket + invalidPreservedBucket + blockerUnresolvedBucket;

  // Requirement 11: Size & Quota Projection (pure calculation, ZERO IndexedDB/storage writes)
  const rawStateBytes = utf8ByteLength(rawJsonBefore);
  const taskStoreDataBytes = utf8ByteLength(taskStoreJson);
  const combinedTemporaryBytes = rawStateBytes + taskStoreDataBytes;
  const preMigrationSnapshotBytes = rawStateBytes;
  const focusSessionsBytes = utf8ByteLength(JSON.stringify(focusSessions));
  const mediaBase64ApproxBytes = estimateMediaBase64Bytes(s);
  const totalEstimatedNeedBytes = combinedTemporaryBytes + preMigrationSnapshotBytes;

  let storageEstimate = null;
  let sizeClassification = 'unknown';
  if(options.storageEstimate && Number.isFinite(Number(options.storageEstimate.quota)) && Number.isFinite(Number(options.storageEstimate.usage))){
   const quotaBytes = Number(options.storageEstimate.quota);
   const usageBytes = Number(options.storageEstimate.usage);
   const availableBytes = Math.max(0, quotaBytes - usageBytes);
   const safetyMarginBytes = availableBytes - totalEstimatedNeedBytes;
   storageEstimate = { quotaBytes, usageBytes, availableBytes, safetyMarginBytes };
   if(safetyMarginBytes <= 0 || totalEstimatedNeedBytes > availableBytes * 0.85) sizeClassification = 'unsafe';
   else if(totalEstimatedNeedBytes > availableBytes * 0.5 || rawStateBytes > 3.5 * 1024 * 1024) sizeClassification = 'caution';
   else sizeClassification = 'safe';
  }

  // Status & normalized counts
  const statusCounts = { todo: 0, done: 0, skipped: 0, archived: 0 };
  const bySourceType = {};
  taskStoreData.items.forEach(it => {
   statusCounts[it.status] = (statusCounts[it.status] || 0) + 1;
   bySourceType[it.sourceType] = (bySourceType[it.sourceType] || 0) + 1;
  });

  const report = {
   reportVersion: REPORT_VERSION,
   sourceHash,
   sourceSchema,
   sourceWrapper: unwrapped.unwrappedFrom,
   generatedAt,
   adapterVersion: ADAPTER_VERSION,
   dateRange: {
    overall: {
     earliest: overallDatesSorted[0] || null,
     latest: overallDatesSorted[overallDatesSorted.length - 1] || null,
     validDateCount: overallDatesSorted.length
    },
    bySource: {
     baseDays: finalizeDateTracker(dtBase),
     plans: finalizeDateTracker(dtPlans),
     dailyTasks: finalizeDateTracker(dtDailyTasks),
     dailyAnchors: finalizeDateTracker(dtAnchors),
     dailyFlow: finalizeDateTracker(dtFlow),
     weeklyTransferred: finalizeDateTracker(dtWeeklyTransferred),
     skipped: finalizeDateTracker(dtSkipped),
     postponed: finalizeDateTracker(dtPostponed),
     questions: finalizeDateTracker(dtQuestions),
     focusSessions: finalizeDateTracker(dtFocus)
    }
   },
   sourceCounts: {
    total: totalSourceRecords,
    baseDaysTasks: baseDaysTasksCount,
    planDefinitions: legacyPlans.length,
    planGeneratedEntries: totalPlanGeneratedEntries,
    weeklyTemplates: weeklyTemplateCount,
    dailyFlowBlocks: flowBlocks.length,
    dailyFlowDone: dailyFlowDoneCount,
    dailyTasks: validDailyTasksCount + invalidDateDailyTasksCount,
    dailyAnchors: totalAnchorsCount,
    skippedEntries: totalSkippedCount,
    questionsWithDue: questionsWithValidDue + questionsWithInvalidDue,
    questionsWithoutDue
   },
   normalizedCounts: {
    totalItems: taskStoreData.items.length,
    totalPlans: taskStoreData.plans.length,
    undatedItems: selectors.getUndatedTasks().length,
    anchorBindings: Object.values(taskStoreData.dayViews.anchors || {}).reduce((a, b) => a + b.length, 0),
    bySourceType
   },
   mappingCounts: {
    totalSourceRecords,
    mapped: mappedBucket,
    template_only: templateOnlyBucket,
    merged_as_moved_task: mergedBucket,
    excluded_by_rule: excludedByRuleBucket,
    invalid_but_preserved_as_undated: invalidPreservedBucket,
    blocker_unresolved: blockerUnresolvedBucket,
    equationBalanced: accountingSum === totalSourceRecords
   },
   statusCounts,
   planCounts: {
    total: taskStoreData.plans.length,
    byKind: planByKind,
    byStatus: planByStatus,
    templatePolicy: {
     weekly: 'template_only (occurrence üretimi Aşama 3C/3D rolling-window aşamasında; dailyTasks içindeki aktarılmış kopyalar yalnızca açık kaynak işareti varsa ilişkilendirilir, salt başlık eşleşmesiyle bağ kurulmaz)',
     dailyFlow: 'blocks -> template_only; doneByDate geçmiş kayıtları -> sourceType:flow occurrence'
    },
    plans: planDetails
   },
   parity: {
    daysChecked: parityDates.length,
    legacyRowCount: legacyRowTotal,
    normalizedRowCount: normalizedRowTotal,
    rowCountDelta: normalizedRowTotal - legacyRowTotal,
    mismatchedDays: parityMismatchedDays,
    statusMismatchCount,
    countMismatchCount,
    passed: parityMismatchedDays === 0 && statusMismatchCount === 0 && countMismatchCount === 0
   },
   idAnalysis: {
    totalItemIds: taskStoreData.items.length,
    uniqueItemIds: itemIdCounts.size,
    collisionSuffixedIds,
    unresolvedDuplicateStableIds,
    totalOccurrenceIds: Array.from(occIdCounts.values()).reduce((a, b) => a + b, 0),
    uniqueOccurrenceIds: occIdCounts.size,
    unresolvedDuplicateOccurrenceIds,
    deterministicVerified
   },
   completionAnalysis: {
    legacyDoneTotal,
    normalizedDoneTotal,
    totalDelta: normalizedDoneTotal - legacyDoneTotal,
    daysWithDiff: daysWithDoneDiff,
    outOfRangeCount,
    duplicateIndexCount,
    missingRowCount,
    perDay: perDayCompletion
   },
   movedSkippedAnalysis: {
    mergedMovedCount,
    unmatchedSkippedCount,
    ambiguousCount: ambiguousMovedCount,
    ghostTaskRiskCount,
    multiCandidateTargetCount,
    candidates: movedCandidates
   },
   focusLinkAnalysis: {
    totalSessions: focusSessions.length,
    byClass: focusClasses,
    multiMatchTaskIdCount,
    archivedOrSkippedTargetCount,
    focusSessionMonthlyUntouched: true
   },
   rewardRiskAnalysis: {
    legacyDoneTotal,
    progressHeartCount,
    xpValue,
    bonusCount,
    bowCount,
    bouquetCount,
    normalizedDoneTotal: totalNormalizedDoneAllSources,
    duplicateCompletionSourceRiskCount: dupCompletionRiskCount,
    reRewardRiskDetected,
    rewardGrantKeyWritten: false
   },
   warnings,
   blockers,
   exclusions,
   sizeProjection: {
    rawStateBytes,
    taskStoreDataBytes,
    combinedTemporaryBytes,
    preMigrationSnapshotBytes,
    focusSessionsBytes,
    mediaBase64ApproxBytes,
    totalEstimatedNeedBytes,
    storageEstimate,
    classification: sizeClassification
   },
   canMigrate: blockers.length === 0
  };

  return report;
 }

 function buildAbortedReport(sourceHash, sourceSchema, sourceWrapper, generatedAt, warnings, blockers, est, rawBytes){
  return {
   reportVersion: REPORT_VERSION,
   sourceHash,
   sourceSchema,
   sourceWrapper,
   generatedAt,
   adapterVersion: ADAPTER_VERSION,
   dateRange: { overall: { earliest: null, latest: null, validDateCount: 0 }, bySource: {} },
   sourceCounts: { total: 0 },
   normalizedCounts: { totalItems: 0, totalPlans: 0, undatedItems: 0, anchorBindings: 0, bySourceType: {} },
   mappingCounts: { totalSourceRecords: 0, mapped: 0, template_only: 0, merged_as_moved_task: 0, excluded_by_rule: 0, invalid_but_preserved_as_undated: 0, blocker_unresolved: 0, equationBalanced: true },
   statusCounts: { todo: 0, done: 0, skipped: 0, archived: 0 },
   planCounts: { total: 0, byKind: {}, byStatus: {}, plans: [] },
   parity: { daysChecked: 0, legacyRowCount: 0, normalizedRowCount: 0, rowCountDelta: 0, mismatchedDays: 0, statusMismatchCount: 0, countMismatchCount: 0, passed: false },
   idAnalysis: { totalItemIds: 0, uniqueItemIds: 0, collisionSuffixedIds: 0, unresolvedDuplicateStableIds: 0, totalOccurrenceIds: 0, uniqueOccurrenceIds: 0, unresolvedDuplicateOccurrenceIds: 0, deterministicVerified: false },
   completionAnalysis: { legacyDoneTotal: 0, normalizedDoneTotal: 0, totalDelta: 0, daysWithDiff: 0, outOfRangeCount: 0, duplicateIndexCount: 0, missingRowCount: 0, perDay: [] },
   movedSkippedAnalysis: { mergedMovedCount: 0, unmatchedSkippedCount: 0, ambiguousCount: 0, ghostTaskRiskCount: 0, multiCandidateTargetCount: 0, candidates: [] },
   focusLinkAnalysis: { totalSessions: 0, byClass: { direct_task_id_match: 0, legacy_old_id_match: 0, occurrence_id_match: 0, title_snapshot_only: 0, task_id_null: 0, unresolved: 0 }, multiMatchTaskIdCount: 0, archivedOrSkippedTargetCount: 0, focusSessionMonthlyUntouched: true },
   rewardRiskAnalysis: { legacyDoneTotal: 0, progressHeartCount: 0, xpValue: 0, bonusCount: 0, bowCount: 0, bouquetCount: 0, normalizedDoneTotal: 0, duplicateCompletionSourceRiskCount: 0, reRewardRiskDetected: false, rewardGrantKeyWritten: false },
   warnings,
   blockers,
   exclusions: [],
   sizeProjection: { rawStateBytes: rawBytes || 0, taskStoreDataBytes: 0, combinedTemporaryBytes: rawBytes || 0, preMigrationSnapshotBytes: rawBytes || 0, focusSessionsBytes: 0, mediaBase64ApproxBytes: 0, totalEstimatedNeedBytes: rawBytes || 0, storageEstimate: est ? { quotaBytes: est.quota, usageBytes: est.usage, availableBytes: Math.max(0, est.quota - est.usage), safetyMarginBytes: Math.max(0, est.quota - est.usage) - (rawBytes || 0) } : null, classification: 'unknown' },
   canMigrate: false
  };
 }

 // Async non-blocking wrapper: yields to event loop & reads navigator.storage.estimate() read-only if available
 async function runDryRunAsync(rawInput, opts){
  const options = Object.assign({}, opts || {});
  if(!options.storageEstimate && global.navigator && global.navigator.storage && typeof global.navigator.storage.estimate === 'function'){
   try{ options.storageEstimate = await global.navigator.storage.estimate(); }catch(_){}
  }
  await new Promise(resolve => setTimeout(resolve, 0));
  return runDryRun(rawInput, options);
 }

 // In-memory File inspection helper (File.text() -> JSON.parse -> runDryRunAsync; NEVER imports into storage!)
 async function analyzeBackupFile(fileObj, opts){
  if(!fileObj || typeof fileObj.text !== 'function'){
   throw new TypeError('Geçerli bir File/Blob nesnesi gereklidir.');
  }
  const text = await fileObj.text();
  return runDryRunAsync(text, opts);
 }

 global.GardenTaskDryRun = Object.freeze({
  REPORT_VERSION,
  ADAPTER_VERSION,
  sha256Hex,
  runDryRun,
  runDryRunAsync,
  analyzeBackupFile
 });
})(typeof window !== 'undefined' ? window : globalThis);


// ============================================================
// STAGE 3C-1 (v0.34.0-alpha.4-stage3c1): GardenTaskStoreIDB — Isolated Alpha IndexedDB Wrapper
// Strictly alpha staging wrapper: NO legacy save() hook, NO auto shadow runner,
// NO active UI wiring, NO production DB names, NO legacy storage mutations.
// ============================================================
(function(global){
 'use strict';

 const DB_NAME = 'fiyonk-rc-taskstore-shadow-v1';
 const DB_VERSION = 1;
 const BACKUP_DB_NAME_RESERVED = 'fiyonk-rc-migration-backups-v1'; // Managed by GardenBackupEngine in Paket A
 const EXPORT_SCHEMA_VERSION = 1;
 const DEFAULT_MAX_REPORTS = 10;

 const STORES = Object.freeze({
  META: 'meta',
  PLANS: 'plans',
  ITEMS: 'items',
  DAY_VIEWS: 'dayViews',
  REWARD_LEDGER: 'rewardLedger',
  REPORTS: 'reports'
 });

 function getRT(){
  const rt = global.GardenTaskStoreRuntime || global.GardenTaskStore;
  if(!rt) throw new Error('GardenTaskStoreRuntime is required');
  return rt;
 }

 function makeIdbError(code, message, cause){
  const err = new Error(message || code);
  err.code = code;
  if(cause) err.cause = cause;
  return err;
 }

 function classifyDomError(err){
  const name = (err && err.name) ? String(err.name) : '';
  if(name === 'ConstraintError') return 'DUPLICATE_OCCURRENCE_ID_UNRESOLVED';
  if(name === 'QuotaExceededError') return 'QUOTA_EXCEEDED';
  if(name === 'SecurityError' || name === 'InvalidStateError') return 'IDB_UNAVAILABLE';
  if(name === 'AbortError') return 'TX_ABORTED';
  return 'IDB_ERROR';
 }

 // Convert TaskOccurrence -> IDB record:
 // - Plan-generated / occurrence-bearing items store unique `occurrenceKey`
 // - Manual/anchor/base items WITHOUT occurrenceId MUST NOT have `occurrenceKey` property at all
 // - Undated items (`date === null`) omit `date` property so they never enter `by_date` index
 function toIdbItemRecord(item){
  if(!item || typeof item !== 'object' || !item.id){
   throw makeIdbError('INVALID_ITEM', 'TaskOccurrence must have a non-empty id');
  }
  const rec = Object.assign({}, item);
  delete rec.occurrenceKey;
  if(typeof item.occurrenceId === 'string' && item.occurrenceId.trim()){
   rec.occurrenceKey = item.occurrenceId.trim();
  }
  if(rec.date === null || rec.date === undefined || rec.date === ''){
   delete rec.date;
  }
  return rec;
 }

 function fromIdbItemRecord(rec){
  if(!rec || typeof rec !== 'object') return null;
  const out = Object.assign({}, rec);
  if(!Object.prototype.hasOwnProperty.call(out, 'date')) out.date = null;
  if(typeof out.occurrenceKey === 'string' && !out.occurrenceId) out.occurrenceId = out.occurrenceKey;
  delete out.occurrenceKey;
  return out;
 }

 function reqToPromise(req){
  return new Promise((resolve, reject) => {
   req.onsuccess = () => resolve(req.result);
   req.onerror = () => reject(makeIdbError(classifyDomError(req.error), (req.error && req.error.message) || 'IDB request failed', req.error));
  });
 }

 function createWrapper(customOpts){
  const opts = customOpts || {};
  const dbName = (typeof opts.dbName === 'string' && (opts.dbName.startsWith('fiyonk-rc-') || opts.dbName.startsWith('fiyonk-alpha-'))) ? opts.dbName : DB_NAME;
  const idbFactory = opts.indexedDB || opts.idbFactory || (typeof global.indexedDB !== 'undefined' ? global.indexedDB : null);
  let dbInstance = null;

  function ensureFactory(){
   if(!idbFactory || typeof idbFactory.open !== 'function'){
    throw makeIdbError('IDB_UNAVAILABLE', 'IndexedDB is unavailable in this environment');
   }
   return idbFactory;
  }

  function open(){
   if(dbInstance) return Promise.resolve(dbInstance);
   return new Promise((resolve, reject) => {
    let factory;
    try{ factory = ensureFactory(); }catch(e){ reject(e); return; }
    let req;
    try{
     req = factory.open(dbName, DB_VERSION);
    }catch(e){
     reject(makeIdbError(classifyDomError(e), e.message || 'IndexedDB open failed', e));
     return;
    }
    req.onupgradeneeded = (ev) => {
     const db = ev.target.result;
     if(!db.objectStoreNames.contains(STORES.META)){
      db.createObjectStore(STORES.META, { keyPath: 'key' });
     }
     if(!db.objectStoreNames.contains(STORES.PLANS)){
      const s = db.createObjectStore(STORES.PLANS, { keyPath: 'id' });
      s.createIndex('by_kind', 'kind', { unique: false });
      s.createIndex('by_status', 'status', { unique: false });
     }
     if(!db.objectStoreNames.contains(STORES.ITEMS)){
      const s = db.createObjectStore(STORES.ITEMS, { keyPath: 'id' });
      s.createIndex('by_date', 'date', { unique: false });
      s.createIndex('by_parentPlanId', 'parentPlanId', { unique: false });
      s.createIndex('by_occurrenceKey', 'occurrenceKey', { unique: true });
      s.createIndex('by_status', 'status', { unique: false });
     }
     if(!db.objectStoreNames.contains(STORES.DAY_VIEWS)){
      db.createObjectStore(STORES.DAY_VIEWS, { keyPath: 'date' });
     }
     if(!db.objectStoreNames.contains(STORES.REWARD_LEDGER)){
      const s = db.createObjectStore(STORES.REWARD_LEDGER, { keyPath: 'grantKey' });
      s.createIndex('by_taskId', 'taskId', { unique: false });
      s.createIndex('by_date', 'localDateKey', { unique: false });
      s.createIndex('by_state', 'state', { unique: false });
     }
     if(!db.objectStoreNames.contains(STORES.REPORTS)){
      const s = db.createObjectStore(STORES.REPORTS, { keyPath: 'runId' });
      s.createIndex('by_sourceHash', 'sourceHash', { unique: false });
      s.createIndex('by_finishedAt', 'finishedAt', { unique: false });
     }
    };
    req.onsuccess = () => {
     dbInstance = req.result;
     dbInstance.onversionchange = () => { try{ dbInstance.close(); }catch(_){} dbInstance = null; };
     resolve(dbInstance);
    };
    req.onerror = () => {
     reject(makeIdbError(classifyDomError(req.error), (req.error && req.error.message) || 'IndexedDB open error', req.error));
    };
    req.onblocked = () => {
     reject(makeIdbError('IDB_BLOCKED', 'IndexedDB open blocked by another connection'));
    };
   });
  }

  function close(){
   if(dbInstance){
    try{ dbInstance.close(); }catch(_){}
    dbInstance = null;
   }
  }

  function deleteDatabase(){
   close();
   return new Promise((resolve, reject) => {
    let factory;
    try{ factory = ensureFactory(); }catch(e){ reject(e); return; }
    const req = factory.deleteDatabase(dbName);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(makeIdbError(classifyDomError(req.error), 'deleteDatabase failed', req.error));
    req.onblocked = () => reject(makeIdbError('IDB_BLOCKED', 'deleteDatabase blocked'));
   });
  }

  // Run a synchronous-queue transaction (NO async gaps inside tx; resolves strictly on tx.oncomplete)
  async function runTx(storeNames, mode, fn){
   const db = await open();
   return new Promise((resolve, reject) => {
    let tx;
    try{
     tx = db.transaction(storeNames, mode);
    }catch(e){
     reject(makeIdbError(classifyDomError(e), e.message || 'Transaction open failed', e));
     return;
    }
    let resultVal;
    let firstErr = null;
    tx.oncomplete = () => resolve(resultVal);
    tx.onabort = () => {
     if(firstErr){
      reject(firstErr.code ? firstErr : makeIdbError(classifyDomError(firstErr), firstErr.message || 'Transaction aborted', firstErr));
      return;
     }
     if(tx.error){
      reject(makeIdbError(classifyDomError(tx.error), tx.error.message || 'Transaction aborted', tx.error));
      return;
     }
     // Per W3C IndexedDB spec (and WebKit/Safari), explicit tx.abort() leaves tx.error === null
     reject(makeIdbError('TX_ABORTED', 'Transaction aborted'));
    };
    tx.onerror = (ev) => {
     // Per W3C IndexedDB spec (and WebKit/Safari), request-level ConstraintError/QuotaExceededError
     // is on ev.target.error while tx.error is still null during bubbling
     const reqErr = (ev && ev.target && ev.target.error) ? ev.target.error : null;
     const domErr = reqErr || tx.error || null;
     if(domErr && !firstErr){
      firstErr = makeIdbError(classifyDomError(domErr), domErr.message || 'Transaction error', domErr);
     }
    };
    try{
     resultVal = fn(tx, (e) => { firstErr = e; });
    }catch(syncErr){
     firstErr = syncErr.code ? syncErr : makeIdbError(classifyDomError(syncErr), syncErr.message, syncErr);
     try{ tx.abort(); }catch(_){}
    }
   });
  }

  // Atomic staging replace: prepares & validates ALL data BEFORE opening tx,
  // replaces meta/plans/items/dayViews (+ optional rewardLedger), NEVER clears reports!
  async function replaceStagingAtomic(taskStoreData, replaceOpts){
   const RT = getRT();
   const rOpts = replaceOpts || {};
   // 1) Pre-transaction validation & preparation (zero async gaps inside tx!)
   RT.assertPureSerializableData(taskStoreData);
   const plansBatch = (Array.isArray(taskStoreData.plans) ? taskStoreData.plans : []).map(p => Object.assign({}, p));
   const itemsBatch = (Array.isArray(taskStoreData.items) ? taskStoreData.items : []).map(toIdbItemRecord);
   const anchorsObj = (taskStoreData.dayViews && taskStoreData.dayViews.anchors) ? taskStoreData.dayViews.anchors : {};
   const dayViewsBatch = Object.keys(anchorsObj).sort().map(d => ({ date: d, anchors: anchorsObj[d].slice() }));
   const hasLedger = Array.isArray(rOpts.rewardLedger);
   const ledgerBatch = hasLedger ? rOpts.rewardLedger.map(e => { RT.assertPureSerializableData(e); return Object.assign({}, e); }) : null;
   const metaEntries = [
    { key: 'schemaVersion', value: taskStoreData.schemaVersion || RT.SCHEMA_VERSION },
    { key: 'migrationMeta', value: Object.assign({}, taskStoreData.migrationMeta || {}) },
    { key: 'warnings', value: Array.isArray(taskStoreData.warnings) ? taskStoreData.warnings.slice() : [] },
    { key: 'updatedAt', value: new Date().toISOString() }
   ];
   if(rOpts.meta && typeof rOpts.meta === 'object'){
    RT.assertPureSerializableData(rOpts.meta);
    for(const k of Object.keys(rOpts.meta)) metaEntries.push({ key: k, value: rOpts.meta[k] });
   }

   const atomicReport = !!(rOpts.report && rOpts.atomicReport);
   let atomicReportRecord = null;
   let atomicReportKeep = DEFAULT_MAX_REPORTS;
   if(atomicReport){
    RT.assertPureSerializableData(rOpts.report);
    if(!rOpts.report.runId) throw makeIdbError('INVALID_REPORT', 'Report must have a unique runId');
    atomicReportRecord = Object.assign({ finishedAt: new Date().toISOString() }, rOpts.report);
    atomicReportKeep = Math.max(1, Number(rOpts.maxReports) || DEFAULT_MAX_REPORTS);
   }

   const storeList = [STORES.META, STORES.PLANS, STORES.ITEMS, STORES.DAY_VIEWS];
   if(hasLedger) storeList.push(STORES.REWARD_LEDGER);
   if(atomicReport) storeList.push(STORES.REPORTS);

   const enforceFence = (rOpts.expectedFenceToken !== undefined && rOpts.expectedFenceToken !== null);
   let fenceRejected = false;

   // 2) Single atomic readwrite transaction (synchronous queue only, optional atomic fencing check)
   try{
    await runTx(storeList, 'readwrite', (tx) => {
     const sMeta = tx.objectStore(STORES.META);
     const sPlans = tx.objectStore(STORES.PLANS);
     const sItems = tx.objectStore(STORES.ITEMS);
     const sDays = tx.objectStore(STORES.DAY_VIEWS);

     const executeWrites = () => {
      if(!rOpts.preserveExistingMeta){
       sMeta.clear();
      }
      sPlans.clear();
      sItems.clear();
      sDays.clear();

      for(let i = 0; i < metaEntries.length; i++) sMeta.put(metaEntries[i]);
      for(let i = 0; i < plansBatch.length; i++) sPlans.put(plansBatch[i]);
      for(let i = 0; i < itemsBatch.length; i++) sItems.put(itemsBatch[i]);
      for(let i = 0; i < dayViewsBatch.length; i++) sDays.put(dayViewsBatch[i]);

      if(hasLedger){
       const sLedger = tx.objectStore(STORES.REWARD_LEDGER);
       sLedger.clear();
       for(let i = 0; i < ledgerBatch.length; i++) sLedger.put(ledgerBatch[i]);
      }
      if(atomicReport){
       const sRep = tx.objectStore(STORES.REPORTS);
       sRep.put(atomicReportRecord);
       const idx = sRep.index('by_finishedAt');
       let seen = 0;
       const cursorReq = idx.openCursor(null, 'prev');
       cursorReq.onsuccess = (ev) => {
        const cursor = ev.target.result;
        if(!cursor) return;
        seen++;
        if(seen > atomicReportKeep) cursor.delete();
        cursor.continue();
       };
      }
      if(rOpts._simulateAbortAfterQueue){
       tx.abort();
      }
     };

     if(enforceFence){
      const leaseReq = sMeta.get('shadowLease');
      leaseReq.onsuccess = (ev) => {
       const rec = ev.target.result;
       const cur = rec ? rec.value : null;
       const nowTs = (rOpts.nowMs !== undefined) ? Number(rOpts.nowMs) : Date.now();
       const validFence = !!(
        cur &&
        cur.tabId === rOpts.expectedTabId &&
        cur.fenceToken === rOpts.expectedFenceToken &&
        cur.expiresAt > nowTs
       );
       if(!validFence){
        fenceRejected = true;
        tx.abort();
        return;
       }
       executeWrites();
      };
     }else{
      executeWrites();
     }
    });
   }catch(txErr){
    if(fenceRejected){
     throw makeIdbError('LOCK_UNAVAILABLE', 'Lease fence token stale or expired during atomic commit', txErr);
    }
    throw txErr;
   }

   // 3) Optional report append in separate tx when atomicReport is not set
   if(rOpts.report && !atomicReport){
    await appendReport(rOpts.report, rOpts.maxReports || DEFAULT_MAX_REPORTS);
   }
   return { plansWritten: plansBatch.length, itemsWritten: itemsBatch.length, dayViewsWritten: dayViewsBatch.length, atomicReport: atomicReport };
  }

  // Reports store: NEVER cleared wholesale; appends new report & prunes oldest beyond maxKeep (default 10)
  async function appendReport(report, maxKeep){
   const RT = getRT();
   RT.assertPureSerializableData(report);
   if(!report || typeof report !== 'object' || !report.runId){
    throw makeIdbError('INVALID_REPORT', 'Report must have a unique runId');
   }
   const keep = Math.max(1, Number(maxKeep) || DEFAULT_MAX_REPORTS);
   const record = Object.assign({ finishedAt: new Date().toISOString() }, report);

   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.REPORTS], 'readwrite');
    const store = tx.objectStore(STORES.REPORTS);
    const idx = store.index('by_finishedAt');
    let pruned = 0;
    tx.oncomplete = () => resolve({ runId: record.runId, pruned });
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), (tx.error && tx.error.message) || 'Report tx aborted', tx.error));
    tx.onerror = () => {};

    store.put(record);
    // Prune older reports beyond `keep` within the same transaction using by_finishedAt cursor (descending)
    let seen = 0;
    const cursorReq = idx.openCursor(null, 'prev');
    cursorReq.onsuccess = (ev) => {
     const cursor = ev.target.result;
     if(!cursor) return;
     seen++;
     if(seen > keep){
      cursor.delete();
      pruned++;
     }
     cursor.continue();
    };
   });
  }

  async function getReports(limit){
   const max = Math.max(1, Number(limit) || DEFAULT_MAX_REPORTS);
   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.REPORTS], 'readonly');
    const idx = tx.objectStore(STORES.REPORTS).index('by_finishedAt');
    const out = [];
    const req = idx.openCursor(null, 'prev');
    req.onsuccess = (ev) => {
     const c = ev.target.result;
     if(!c || out.length >= max) return;
     out.push(c.value);
     c.continue();
    };
    tx.oncomplete = () => resolve(out);
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), 'getReports aborted', tx.error));
   });
  }

  // Read-only queries
  // Atomic single-transaction lease operations (eliminates getMeta + patchMeta TOCTOU race)
  async function acquireLeaseAtomic(opts){
   const o = opts || {};
   const tabId = String(o.tabId || '');
   const runId = String(o.runId || '');
   const leaseMs = Math.max(50, Number(o.leaseMs) || 15000);
   const nowTs = (o.nowMs !== undefined) ? Number(o.nowMs) : Date.now();
   if(!tabId || !runId) throw makeIdbError('INVALID_LEASE', 'tabId and runId are required');

   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.META], 'readwrite');
    const sMeta = tx.objectStore(STORES.META);
    let result = { acquired: false, lease: null, fenceToken: 0 };

    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), (tx.error && tx.error.message) || 'Lease acquire tx aborted', tx.error));
    tx.onerror = () => {};

    const getReq = sMeta.get('shadowLease');
    getReq.onsuccess = (ev) => {
     const rec = ev.target.result;
     const cur = rec ? rec.value : null;
     const sameOwnerAndRun = !!(cur && cur.tabId === tabId && cur.runId === runId);
     if(cur && cur.tabId && !sameOwnerAndRun && cur.expiresAt > nowTs){
      result = { acquired: false, holder: cur, fenceToken: cur.fenceToken || 0 };
      return;
     }
     const nextFence = (cur && Number.isInteger(cur.fenceToken) ? cur.fenceToken : 0) + 1;
     const nextLease = {
      tabId,
      runId,
      fenceToken: nextFence,
      acquiredAt: nowTs,
      renewedAt: nowTs,
      expiresAt: nowTs + leaseMs
     };
     sMeta.put({ key: 'shadowLease', value: nextLease });
     result = { acquired: true, lease: nextLease, fenceToken: nextFence };
    };
   });
  }

  async function renewLeaseAtomic(opts){
   const o = opts || {};
   const tabId = String(o.tabId || '');
   const runId = String(o.runId || '');
   const fenceToken = Number(o.fenceToken);
   const leaseMs = Math.max(50, Number(o.leaseMs) || 15000);
   const nowTs = (o.nowMs !== undefined) ? Number(o.nowMs) : Date.now();

   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.META], 'readwrite');
    const sMeta = tx.objectStore(STORES.META);
    let result = { renewed: false, reason: 'LEASE_LOST', lease: null };

    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), (tx.error && tx.error.message) || 'Lease renew tx aborted', tx.error));
    tx.onerror = () => {};

    const getReq = sMeta.get('shadowLease');
    getReq.onsuccess = (ev) => {
     const rec = ev.target.result;
     const cur = rec ? rec.value : null;
     if(!cur || cur.tabId !== tabId || cur.runId !== runId || cur.fenceToken !== fenceToken || cur.expiresAt <= nowTs){
      result = { renewed: false, reason: 'LEASE_LOST', holder: cur || null };
      return;
     }
     const updated = Object.assign({}, cur, {
      renewedAt: nowTs,
      expiresAt: nowTs + leaseMs
     });
     sMeta.put({ key: 'shadowLease', value: updated });
     result = { renewed: true, lease: updated, fenceToken: updated.fenceToken };
    };
   });
  }

  async function releaseLeaseAtomic(opts){
   const o = opts || {};
   const tabId = String(o.tabId || '');
   const runId = String(o.runId || '');
   const fenceToken = Number(o.fenceToken);
   const nowTs = (o.nowMs !== undefined) ? Number(o.nowMs) : Date.now();

   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.META], 'readwrite');
    const sMeta = tx.objectStore(STORES.META);
    let result = { released: false };

    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), (tx.error && tx.error.message) || 'Lease release tx aborted', tx.error));
    tx.onerror = () => {};

    const getReq = sMeta.get('shadowLease');
    getReq.onsuccess = (ev) => {
     const rec = ev.target.result;
     const cur = rec ? rec.value : null;
     if(!cur || cur.tabId !== tabId || cur.runId !== runId || cur.fenceToken !== fenceToken){
      result = { released: false };
      return;
     }
     const released = Object.assign({}, cur, {
      expiresAt: 0,
      releasedAt: nowTs
     });
     sMeta.put({ key: 'shadowLease', value: released });
     result = { released: true, fenceToken: released.fenceToken };
    };
   });
  }

  async function patchMeta(entriesObj){
   const RT = getRT();
   RT.assertPureSerializableData(entriesObj);
   if(!entriesObj || typeof entriesObj !== 'object') return false;
   const keys = Object.keys(entriesObj);
   if(!keys.length) return true;
   await runTx([STORES.META], 'readwrite', (tx) => {
    const sMeta = tx.objectStore(STORES.META);
    for(let i = 0; i < keys.length; i++){
     sMeta.put({ key: keys[i], value: entriesObj[keys[i]] });
    }
   });
   return true;
  }

  async function getMeta(key){
   const db = await open();
   const tx = db.transaction([STORES.META], 'readonly');
   const store = tx.objectStore(STORES.META);
   if(key === undefined){
    const all = await reqToPromise(store.getAll());
    const out = {};
    for(let i = 0; i < all.length; i++){
     if(all[i] && all[i].key) out[all[i].key] = all[i].value;
    }
    return out;
   }
   const rec = await reqToPromise(store.get(key));
   return rec ? rec.value : undefined;
  }

  async function getAllPlans(){
   const db = await open();
   const tx = db.transaction([STORES.PLANS], 'readonly');
   return reqToPromise(tx.objectStore(STORES.PLANS).getAll());
  }

  async function getPlansByKind(kind){
   const db = await open();
   const tx = db.transaction([STORES.PLANS], 'readonly');
   return reqToPromise(tx.objectStore(STORES.PLANS).index('by_kind').getAll(kind));
  }

  async function getPlansByStatus(status){
   const db = await open();
   const tx = db.transaction([STORES.PLANS], 'readonly');
   return reqToPromise(tx.objectStore(STORES.PLANS).index('by_status').getAll(status));
  }

  async function getItem(id){
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const rec = await reqToPromise(tx.objectStore(STORES.ITEMS).get(id));
   return rec ? fromIdbItemRecord(rec) : null;
  }

  async function getAllItems(){
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const list = await reqToPromise(tx.objectStore(STORES.ITEMS).getAll());
   return list.map(fromIdbItemRecord);
  }

  async function getTasksByDate(isoDate){
   const RT = getRT();
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const list = await reqToPromise(tx.objectStore(STORES.ITEMS).index('by_date').getAll(isoDate));
   return list.map(fromIdbItemRecord).sort(RT.compareTasksChronological);
  }

  async function getUndatedTasks(){
   const all = await getAllItems();
   return all.filter(it => it.date === null);
  }

  async function getItemsByParentPlan(planId){
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const list = await reqToPromise(tx.objectStore(STORES.ITEMS).index('by_parentPlanId').getAll(planId));
   return list.map(fromIdbItemRecord);
  }

  async function getItemsByStatus(status){
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const list = await reqToPromise(tx.objectStore(STORES.ITEMS).index('by_status').getAll(status));
   return list.map(fromIdbItemRecord);
  }

  async function getItemByOccurrenceKey(occKey){
   const db = await open();
   const tx = db.transaction([STORES.ITEMS], 'readonly');
   const rec = await reqToPromise(tx.objectStore(STORES.ITEMS).index('by_occurrenceKey').get(occKey));
   return rec ? fromIdbItemRecord(rec) : null;
  }

  async function putItem(item){
   const RT = getRT();
   RT.assertPureSerializableData(item);
   const rec = toIdbItemRecord(item);
   await runTx([STORES.ITEMS], 'readwrite', (tx, setErr) => {
    const req = tx.objectStore(STORES.ITEMS).put(rec);
    req.onerror = (ev) => {
     const domErr = (ev && ev.target && ev.target.error) || req.error;
     if(domErr) setErr(makeIdbError(classifyDomError(domErr), domErr.message || 'putItem failed', domErr));
    };
   });
   return fromIdbItemRecord(rec);
  }

  async function deleteItem(id){
   await runTx([STORES.ITEMS], 'readwrite', (tx) => {
    tx.objectStore(STORES.ITEMS).delete(id);
   });
   return true;
  }

  async function getDayView(isoDate){
   const db = await open();
   const tx = db.transaction([STORES.DAY_VIEWS], 'readonly');
   const rec = await reqToPromise(tx.objectStore(STORES.DAY_VIEWS).get(isoDate));
   return rec ? rec.anchors.slice() : [];
  }

  async function getAllDayViews(){
   const db = await open();
   const tx = db.transaction([STORES.DAY_VIEWS], 'readonly');
   const list = await reqToPromise(tx.objectStore(STORES.DAY_VIEWS).getAll());
   const anchors = {};
   for(const r of list) anchors[r.date] = Array.isArray(r.anchors) ? r.anchors.slice() : [];
   return { anchors };
  }

  // Hybrid RewardLedger CRUD (active <-> reversed on same grantKey, permanentUnlockKeys preserved)
  async function putRewardLedgerEntry(entry){
   const RT = getRT();
   RT.assertPureSerializableData(entry);
   if(!entry || !entry.grantKey) throw makeIdbError('INVALID_LEDGER_ENTRY', 'grantKey required');
   await runTx([STORES.REWARD_LEDGER], 'readwrite', (tx) => {
    tx.objectStore(STORES.REWARD_LEDGER).put(Object.assign({}, entry));
   });
   return entry;
  }

  async function upsertRewardLedgerTransition(grantKey, nextState, patch){
   const RT = getRT();
   if(nextState !== 'active' && nextState !== 'reversed'){
    throw makeIdbError('INVALID_LEDGER_STATE', 'state must be active or reversed');
   }
   const extra = patch ? Object.assign({}, patch) : {};
   RT.assertPureSerializableData(extra);
   const nowIso = new Date().toISOString();

   const db = await open();
   return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.REWARD_LEDGER], 'readwrite');
    const store = tx.objectStore(STORES.REWARD_LEDGER);
    let finalRec = null;
    tx.oncomplete = () => resolve(finalRec);
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), 'Ledger tx aborted', tx.error));
    const getReq = store.get(grantKey);
    getReq.onsuccess = () => {
     const prev = getReq.result;
     const prevUnlocks = (prev && Array.isArray(prev.permanentUnlockKeys)) ? prev.permanentUnlockKeys : [];
     const newUnlocks = Array.isArray(extra.permanentUnlockKeys) ? extra.permanentUnlockKeys : [];
     const mergedUnlocks = Array.from(new Set([...prevUnlocks, ...newUnlocks]));
     finalRec = Object.assign({
      grantKey,
      taskId: extra.taskId || (prev && prev.taskId) || null,
      occurrenceId: extra.occurrenceId !== undefined ? extra.occurrenceId : ((prev && prev.occurrenceId) ?? null),
      localDateKey: extra.localDateKey || (prev && prev.localDateKey) || null,
      state: nextState,
      source: extra.source || (prev && prev.source) || 'user_completion',
      baselineMigrated: Boolean(extra.baselineMigrated !== undefined ? extra.baselineMigrated : (prev && prev.baselineMigrated)),
      activatedAt: nextState === 'active' ? (extra.activatedAt || nowIso) : ((prev && prev.activatedAt) || null),
      reversedAt: nextState === 'reversed' ? (extra.reversedAt || nowIso) : ((prev && prev.reversedAt) || null),
      permanentUnlockKeys: mergedUnlocks,
      schemaVersion: 1
     });
     store.put(finalRec);
    };
   });
  }

  async function getRewardLedgerEntry(grantKey){
   const db = await open();
   const tx = db.transaction([STORES.REWARD_LEDGER], 'readonly');
   const rec = await reqToPromise(tx.objectStore(STORES.REWARD_LEDGER).get(grantKey));
   return rec || null;
  }

  async function getAllRewardLedger(){
   const db = await open();
   const tx = db.transaction([STORES.REWARD_LEDGER], 'readonly');
   return reqToPromise(tx.objectStore(STORES.REWARD_LEDGER).getAll());
  }

  // Export entire alpha staging DB to pure JSON-serializable object
  async function exportToJson(){
   const RT = getRT();
   const db = await open();
   return new Promise((resolve, reject) => {
    const allStores = [STORES.META, STORES.PLANS, STORES.ITEMS, STORES.DAY_VIEWS, STORES.REWARD_LEDGER, STORES.REPORTS];
    const tx = db.transaction(allStores, 'readonly');
    const raw = {};
    tx.objectStore(STORES.META).getAll().onsuccess = (e) => { raw.meta = e.target.result; };
    tx.objectStore(STORES.PLANS).getAll().onsuccess = (e) => { raw.plans = e.target.result; };
    tx.objectStore(STORES.ITEMS).getAll().onsuccess = (e) => { raw.items = e.target.result; };
    tx.objectStore(STORES.DAY_VIEWS).getAll().onsuccess = (e) => { raw.dayViews = e.target.result; };
    tx.objectStore(STORES.REWARD_LEDGER).getAll().onsuccess = (e) => { raw.rewardLedger = e.target.result; };
    tx.objectStore(STORES.REPORTS).getAll().onsuccess = (e) => { raw.reports = e.target.result; };

    tx.oncomplete = () => {
     const metaObj = {};
     for(const m of (raw.meta || [])) metaObj[m.key] = m.value;
     const anchors = {};
     for(const dv of (raw.dayViews || [])) anchors[dv.date] = Array.isArray(dv.anchors) ? dv.anchors.slice() : [];
     const exported = {
      exportSchemaVersion: EXPORT_SCHEMA_VERSION,
      dbName,
      exportedAt: new Date().toISOString(),
      taskStoreData: {
       schemaVersion: metaObj.schemaVersion || RT.SCHEMA_VERSION,
       migrationMeta: metaObj.migrationMeta || { mode: 'staging_shadow', sourceSchema: 4, migratedAt: null, warningsCount: 0 },
       plans: (raw.plans || []).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
       items: (raw.items || []).map(fromIdbItemRecord).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
       dayViews: { anchors },
       warnings: Array.isArray(metaObj.warnings) ? metaObj.warnings.slice() : []
      },
      rewardLedger: (raw.rewardLedger || []).slice().sort((a, b) => (a.grantKey < b.grantKey ? -1 : a.grantKey > b.grantKey ? 1 : 0)),
      reports: (raw.reports || []).slice().sort((a, b) => (String(b.finishedAt) < String(a.finishedAt) ? -1 : 1))
     };
     try{
      RT.assertPureSerializableData(exported);
      resolve(exported);
     }catch(err){
      reject(makeIdbError('NON_SERIALIZABLE_EXPORT', err.message, err));
     }
    };
    tx.onabort = () => reject(makeIdbError(classifyDomError(tx.error), 'exportToJson aborted', tx.error));
   });
  }

  // Import from exported JSON into clean or existing alpha staging DB atomically
  async function importFromJson(exportedObj){
   const RT = getRT();
   RT.assertPureSerializableData(exportedObj);
   if(!exportedObj || typeof exportedObj !== 'object' || !exportedObj.taskStoreData){
    throw makeIdbError('INVALID_EXPORT', 'Valid exported object with taskStoreData is required');
   }
   await replaceStagingAtomic(exportedObj.taskStoreData, {
    rewardLedger: Array.isArray(exportedObj.rewardLedger) ? exportedObj.rewardLedger : []
   });
   if(Array.isArray(exportedObj.reports) && exportedObj.reports.length){
    const reps = exportedObj.reports.slice(0, DEFAULT_MAX_REPORTS);
    await runTx([STORES.REPORTS], 'readwrite', (tx) => {
     const sRep = tx.objectStore(STORES.REPORTS);
     sRep.clear();
     for(const r of reps) sRep.put(Object.assign({}, r));
    });
   }
   return true;
  }

  return Object.freeze({
   dbName,
   DB_VERSION,
   BACKUP_DB_NAME_RESERVED,
   STORES,
   open,
   close,
   deleteDatabase,
   replaceStagingAtomic,
   appendReport,
   getReports,
   getMeta,
   patchMeta,
   acquireLeaseAtomic,
   renewLeaseAtomic,
   releaseLeaseAtomic,
   getAllPlans,
   getPlansByKind,
   getPlansByStatus,
   getItem,
   getAllItems,
   getTasksByDate,
   getUndatedTasks,
   getItemsByParentPlan,
   getItemsByStatus,
   getItemByOccurrenceKey,
   putItem,
   deleteItem,
   getDayView,
   getAllDayViews,
   putRewardLedgerEntry,
   upsertRewardLedgerTransition,
   getRewardLedgerEntry,
   getAllRewardLedger,
   exportToJson,
   importFromJson
  });
 }

 const defaultInstance = createWrapper();
 global.GardenTaskStoreIDB = Object.freeze({
  DB_NAME,
  DB_VERSION,
  BACKUP_DB_NAME_RESERVED,
  EXPORT_SCHEMA_VERSION,
  STORES,
  toIdbItemRecord,
  fromIdbItemRecord,
  createWrapper,
  defaultInstance
 });
})(typeof window !== 'undefined' ? window : globalThis);
// ============================================================
// STAGE 3C-2 (v0.34.0-alpha.5-stage3c2): GardenTaskShadowRunner
// Debounced, Revision+Hash Stale-Safe, Chunked, Multi-Tab Safe Shadow Runner
// & Parity/Drift Reporter.
// Strictly alpha-preview only, OFF by default, ZERO legacy save blocking,
// ZERO active UI wiring, ZERO real reward side effects, ZERO cutover/rollback.
// ============================================================
(function(global){
 'use strict';

 const RUNNER_VERSION = '2.0.0';
 const DEFAULT_DEBOUNCE_MS = 750;
 const DEFAULT_CHUNK_SIZE = 150;
 const DEFAULT_CHUNK_BUDGET_MS = 10;
 const DEFAULT_MAX_REPORTS = 10;
 const DEFAULT_MAX_CONSECUTIVE_ERRORS = 3;
 const DEFAULT_BASE_BACKOFF_MS = 1000;
 const DEFAULT_MAX_BACKOFF_MS = 30000;
 const DEFAULT_LEASE_MS = 15000;
 const REQUIRED_CONSECUTIVE_RUNS = 20;
 const WEB_LOCK_NAME = 'fiyonk-rc-shadow-runner';
 const BC_CHANNEL_NAME = 'fiyonk-rc-shadow-runner';

 const REQUIRED_MUTATION_TYPES = Object.freeze([
  'task_add',
  'task_complete',
  'task_uncomplete',
  'task_delete',
  'task_postpone',
  'plan_edit',
  'routine_generate',
  'weekly_apply',
  'flow_apply',
  'backup_import'
 ]);
 const VALID_MUTATION_SET = new Set(REQUIRED_MUTATION_TYPES);

 const ERROR_CODES = Object.freeze({
  IDB_UNAVAILABLE: 'IDB_UNAVAILABLE',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  TX_ABORTED: 'TX_ABORTED',
  HASH_FAILED: 'HASH_FAILED',
  SERIALIZATION_FAILED: 'SERIALIZATION_FAILED',
  SOURCE_CHANGED: 'SOURCE_CHANGED',
  LOCK_UNAVAILABLE: 'LOCK_UNAVAILABLE',
  SHADOW_DISABLED: 'SHADOW_DISABLED'
 });

 const SERIOUS_ERROR_CODES = new Set([
  ERROR_CODES.IDB_UNAVAILABLE,
  ERROR_CODES.QUOTA_EXCEEDED,
  ERROR_CODES.TX_ABORTED,
  ERROR_CODES.HASH_FAILED,
  ERROR_CODES.SERIALIZATION_FAILED
 ]);

 function nowMs(){
  return (global.performance && typeof global.performance.now === 'function')
   ? global.performance.now()
   : Date.now();
 }

 function randomHex(len){
  const n = len || 8;
  let out = '';
  for(let i = 0; i < n; i++){
   out += Math.floor(Math.random() * 16).toString(16);
  }
  return out;
 }

 function makeTabId(){
  return 'tab-' + Date.now().toString(36) + '-' + randomHex(8);
 }

 function makeRunId(rev){
  return 'srun-' + Date.now().toString(36) + '-r' + String(rev || 0) + '-' + randomHex(6);
 }

 // Yield helper: uses requestIdleCallback when available (unless disabled), else setTimeout(0)
 function scheduleNextSlice(useIdleCallback){
  return new Promise((resolve) => {
   if(useIdleCallback && typeof global.requestIdleCallback === 'function'){
    global.requestIdleCallback(() => resolve(), { timeout: 50 });
   }else{
    setTimeout(resolve, 0);
   }
  });
 }

 // Chunk tracker for main-thread smoothness & cooperative cancellation
 function createChunkContext(opts){
  const budgetMs = Math.max(2, Number(opts && opts.chunkBudgetMs) || DEFAULT_CHUNK_BUDGET_MS);
  const useIdle = !!(opts && opts.useIdleCallback);
  const isCancelledFn = (opts && typeof opts.isCancelled === 'function') ? opts.isCancelled : (() => false);
  const ctx = {
   chunkBudgetMs: budgetMs,
   chunkCount: 1,
   yieldCount: 0,
   longestChunkMs: 0,
   sliceStart: nowMs(),
   cancelledAtMs: null,
   finishCurrentSlice(){
    const dur = nowMs() - ctx.sliceStart;
    if(dur > ctx.longestChunkMs) ctx.longestChunkMs = dur;
    return dur;
   },
   isCancelled(){
    const c = !!isCancelledFn();
    if(c && ctx.cancelledAtMs === null) ctx.cancelledAtMs = nowMs();
    return c;
   },
   async maybeYield(force){
    const dur = nowMs() - ctx.sliceStart;
    if(!force && dur < ctx.chunkBudgetMs) return false;
    if(dur > ctx.longestChunkMs) ctx.longestChunkMs = dur;
    ctx.yieldCount += 1;
    await scheduleNextSlice(useIdle);
    ctx.chunkCount += 1;
    ctx.sliceStart = nowMs();
    return true;
   }
  };
  return ctx;
 }

 // Iterative, chunked canonical JSON serializer (keys sorted lexicographically, deterministic)
 async function canonicalStringifyChunked(rootValue, ctx){
  const parts = [];
  const stack = [{ type: 'val', val: rootValue }];
  let ops = 0;

  while(stack.length > 0){
   ops++;
   if((ops & 255) === 0){
    if(ctx.isCancelled()) return null;
    await ctx.maybeYield(false);
    if(ctx.isCancelled()) return null;
   }
   const frame = stack.pop();
   if(frame.type === 'lit'){
    parts.push(frame.text);
    continue;
   }
   const v = frame.val;
   if(v === null || v === undefined){
    parts.push('null');
    continue;
   }
   const t = typeof v;
   if(t === 'boolean'){
    parts.push(v ? 'true' : 'false');
    continue;
   }
   if(t === 'number'){
    parts.push(Number.isFinite(v) ? String(v) : 'null');
    continue;
   }
   if(t === 'string'){
    parts.push(JSON.stringify(v));
    continue;
   }
   if(t === 'function' || t === 'symbol' || t === 'bigint'){
    const err = new Error('Non-serializable value in canonical JSON: ' + t);
    err.code = ERROR_CODES.SERIALIZATION_FAILED;
    throw err;
   }
   if(Array.isArray(v)){
    parts.push('[');
    stack.push({ type: 'lit', text: ']' });
    for(let i = v.length - 1; i >= 0; i--){
     stack.push({ type: 'val', val: v[i] });
     if(i > 0) stack.push({ type: 'lit', text: ',' });
    }
    continue;
   }
   // Plain object
   const keys = Object.keys(v).sort();
   const validKeys = [];
   for(let i = 0; i < keys.length; i++){
    const kv = v[keys[i]];
    if(kv !== undefined && typeof kv !== 'function' && typeof kv !== 'symbol'){
     validKeys.push(keys[i]);
    }
   }
   parts.push('{');
   stack.push({ type: 'lit', text: '}' });
   for(let i = validKeys.length - 1; i >= 0; i--){
    const k = validKeys[i];
    stack.push({ type: 'val', val: v[k] });
    stack.push({ type: 'lit', text: JSON.stringify(k) + ':' });
    if(i > 0) stack.push({ type: 'lit', text: ',' });
   }
  }
  return parts.join('');
 }

 // Incremental chunked pure-JS SHA-256 (FIPS 180-4) so even 3+ MB strings stay under 16ms/chunk
 const SHA256_K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
 ]);

 function createIncrementalSha256(){
  const H = new Uint32Array([
   0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
   0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
  ]);
  const W = new Uint32Array(64);
  const buf = new Uint8Array(64);
  let bufLen = 0;
  let totalBytes = 0;

  function compressBlock(block, offset){
   for(let i = 0; i < 16; i++){
    const j = offset + (i << 2);
    W[i] = ((block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]) >>> 0;
   }
   for(let i = 16; i < 64; i++){
    const w15 = W[i - 15];
    const w2 = W[i - 2];
    const s0 = (((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3)) >>> 0;
    const s1 = (((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10)) >>> 0;
    W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
   }
   let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
   for(let i = 0; i < 64; i++){
    const S1 = (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) >>> 0;
    const ch = ((e & f) ^ ((~e) & g)) >>> 0;
    const t1 = (h + S1 + ch + SHA256_K[i] + W[i]) >>> 0;
    const S0 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) >>> 0;
    const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
    const t2 = (S0 + maj) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0;
    d = c; c = b; b = a; a = (t1 + t2) >>> 0;
   }
   H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
   H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }

  function updateBytes(bytes){
   let pos = 0;
   const len = bytes.length;
   totalBytes += len;
   if(bufLen > 0){
    const need = 64 - bufLen;
    if(len < need){
     buf.set(bytes, bufLen);
     bufLen += len;
     return;
    }
    buf.set(bytes.subarray(0, need), bufLen);
    compressBlock(buf, 0);
    pos = need;
    bufLen = 0;
   }
   while(pos + 64 <= len){
    compressBlock(bytes, pos);
    pos += 64;
   }
   if(pos < len){
    buf.set(bytes.subarray(pos), 0);
    bufLen = len - pos;
   }
  }

  function digestHex(){
   const totalBitsHi = Math.floor(totalBytes / 0x20000000) >>> 0;
   const totalBitsLo = (totalBytes << 3) >>> 0;
   const pad = new Uint8Array(bufLen < 56 ? (64 - bufLen) : (128 - bufLen));
   pad[0] = 0x80;
   const dv = new DataView(pad.buffer);
   dv.setUint32(pad.length - 8, totalBitsHi, false);
   dv.setUint32(pad.length - 4, totalBitsLo, false);
   updateBytes(pad);
   let hex = '';
   for(let i = 0; i < 8; i++){
    hex += H[i].toString(16).padStart(8, '0');
   }
   return hex;
  }

  return { updateBytes, digestHex };
 }

 function utf8EncodeSegment(str){
  if(typeof TextEncoder !== 'undefined'){
   return new TextEncoder().encode(str);
  }
  const out = [];
  for(let i = 0; i < str.length; i++){
   let c = str.charCodeAt(i);
   if(c < 0x80){
    out.push(c);
   }else if(c < 0x800){
    out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
   }else if(c >= 0xd800 && c <= 0xdbff && i + 1 < str.length){
    const c2 = str.charCodeAt(++i);
    const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
    out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
   }else{
    out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
   }
  }
  return new Uint8Array(out);
 }

 async function sha256HexChunked(str, ctx, customHashFn){
  if(typeof customHashFn === 'function'){
   return await customHashFn(str);
  }
  if(typeof str !== 'string'){
   const e = new Error('SHA-256 input must be a string');
   e.code = ERROR_CODES.HASH_FAILED;
   throw e;
  }
  const hasher = createIncrementalSha256();
  const STEP = 16384; // 16K chars per slice (~1-2ms)
  for(let i = 0; i < str.length; i += STEP){
   // Never split a UTF-16 surrogate pair across slices
   let end = Math.min(str.length, i + STEP);
   if(end < str.length){
    const code = str.charCodeAt(end - 1);
    if(code >= 0xd800 && code <= 0xdbff) end--;
   }
   const seg = str.slice(i, end);
   hasher.updateBytes(utf8EncodeSegment(seg));
   if(end < str.length){
    if(ctx.isCancelled()) return null;
    await ctx.maybeYield(false);
    if(ctx.isCancelled()) return null;
   }
  }
  return hasher.digestHex();
 }

 // Lightweight summary fingerprint for conservative mutationHint inference (only when explicit hint absent)
 function extractStateFingerprint(raw){
  if(!raw || typeof raw !== 'object') return null;
  const play = raw.play || {};
  const planner = raw.planner || {};
  const progress = raw.progress || {};
  let doneCount = 0;
  for(const k of Object.keys(progress)){
   const d = progress[k];
   if(d && Array.isArray(d.done)) doneCount += d.done.length;
  }
  let dailyCount = 0;
  const dt = play.dailyTasks || {};
  for(const k of Object.keys(dt)){
   if(Array.isArray(dt[k])) dailyCount += dt[k].length;
  }
  const movedCount = Array.isArray(play.moved) ? play.moved.length : 0;
  const plansCount = Array.isArray(planner.plans) ? planner.plans.length : 0;
  const baseDaysCount = Array.isArray(raw.baseDays) ? raw.baseDays.length : 0;
  return { doneCount, dailyCount, movedCount, plansCount, baseDaysCount };
 }

 function inferMutationHint(prevFp, curFp){
  if(!prevFp || !curFp) return { hint: 'unknown', inferred: true };
  if(curFp.baseDaysCount !== prevFp.baseDaysCount && Math.abs(curFp.baseDaysCount - prevFp.baseDaysCount) >= 5){
   return { hint: 'backup_import', inferred: true };
  }
  if(curFp.plansCount !== prevFp.plansCount) return { hint: 'plan_edit', inferred: true };
  if(curFp.movedCount > prevFp.movedCount) return { hint: 'task_postpone', inferred: true };
  if(curFp.dailyCount > prevFp.dailyCount) return { hint: 'task_add', inferred: true };
  if(curFp.dailyCount < prevFp.dailyCount) return { hint: 'task_delete', inferred: true };
  if(curFp.doneCount > prevFp.doneCount) return { hint: 'task_complete', inferred: true };
  if(curFp.doneCount < prevFp.doneCount) return { hint: 'task_uncomplete', inferred: true };
  return { hint: 'unknown', inferred: true };
 }

 // Chunked normalization: for small states runs directly; for large states (>300 base tasks)
 // partitions baseDays into slices of ~chunkSize tasks to keep every slice < 16ms!
 async function normalizeChunked(rawState, ctx, chunkSize){
  const RT = global.GardenTaskStoreRuntime || global.GardenTaskStore;
  if(!RT) throw Object.assign(new Error('GardenTaskStoreRuntime unavailable'), { code: ERROR_CODES.SERIALIZATION_FAILED });

  const uwRes = RT.unwrapRawState ? RT.unwrapRawState(rawState) : { state: rawState };
  const unwrapped = (uwRes && uwRes.state && typeof uwRes.state === 'object') ? uwRes.state : rawState;
  const baseDays = Array.isArray(unwrapped && unwrapped.baseDays) ? unwrapped.baseDays : [];
  let totalBaseTasks = 0;
  for(let i = 0; i < baseDays.length; i++){
   const bd = baseDays[i];
   if(bd && Array.isArray(bd.tasks)) totalBaseTasks += bd.tasks.length;
  }

  // Fast path for normal-sized states (e.g. 45 days / 397 tasks takes ~4-8ms total)
  if(totalBaseTasks <= Math.max(400, chunkSize * 2)){
   const store = RT.normalizeReadOnly(unwrapped);
   await ctx.maybeYield(false);
   return store;
  }

  // Large-state chunked path (e.g. 5,000 tasks):
  // Slice 0: normalize non-baseDays (plans, questions, dailyTasks, moved, anchors, etc.) with empty baseDays
  const slice0Raw = Object.assign({}, unwrapped, { baseDays: [] });
  const merged = RT.normalizeReadOnly(slice0Raw);
  const existingItemIds = new Set(merged.items.map(it => it.id));
  await ctx.maybeYield(true);
  if(ctx.isCancelled()) return null;

  // Remaining slices: process baseDays in batches of ~chunkSize tasks
  const progressAll = (unwrapped.progress && typeof unwrapped.progress === 'object') ? unwrapped.progress : {};
  const playObj = (unwrapped.planner && unwrapped.planner.play) || unwrapped.play || {};
  const skippedAll = (playObj.skipped && typeof playObj.skipped === 'object') ? playObj.skipped : {};
  let dayIdx = 0;
  while(dayIdx < baseDays.length){
   if(ctx.isCancelled()) return null;
   const batchDays = [];
   const batchProgress = {};
   const batchSkipped = {};
   let batchTasks = 0;
   while(dayIdx < baseDays.length && (batchDays.length === 0 || batchTasks < chunkSize)){
    const globalIdx = dayIdx;
    const localIdx = batchDays.length;
    const bd = baseDays[dayIdx++];
    batchDays.push(bd);
    if(progressAll[String(globalIdx)]) batchProgress[String(localIdx)] = progressAll[String(globalIdx)];
    if(bd && bd.date){
     if(progressAll[bd.date]) batchProgress[bd.date] = progressAll[bd.date];
     if(skippedAll[bd.date]) batchSkipped[bd.date] = skippedAll[bd.date];
    }
    batchTasks += (bd && Array.isArray(bd.tasks)) ? bd.tasks.length : 1;
   }
   const subRaw = {
    schema: unwrapped.schema || 4,
    baseDays: batchDays,
    progress: batchProgress,
    planner: { plans: [], questions: [], dates: [], calm: !!(unwrapped.planner && unwrapped.planner.calm) },
    play: { dailyTasks: {}, skipped: batchSkipped, moved: [], anchors: {}, thoughts: [], bows: [], buds: {} },
    tools: { cards: [], earned: [], focusSessions: [] }
   };
   const subStore = RT.normalizeReadOnly(subRaw);
   for(let i = 0; i < subStore.items.length; i++){
    const it = subStore.items[i];
    if(!existingItemIds.has(it.id)){
     existingItemIds.add(it.id);
     merged.items.push(it);
    }
   }
   if(Array.isArray(subStore.warnings) && subStore.warnings.length){
    for(let i = 0; i < subStore.warnings.length; i++) merged.warnings.push(subStore.warnings[i]);
   }
   await ctx.maybeYield(true);
  }
  return merged;
 }

 // Pure read-only Shadow RewardLedger Preview (ZERO mutation of real progress/tools/play!)
 async function buildShadowRewardLedgerPreview(taskStoreData, unwrappedRaw, ctx, chunkSize){
  const items = Array.isArray(taskStoreData && taskStoreData.items) ? taskStoreData.items : [];
  const ledger = [];
  let shadowDoneCount = 0;
  let shadowTaskXp = 0;
  const shadowHeartsByDate = {};

  for(let i = 0; i < items.length; i++){
   const it = items[i];
   if(it && it.status === 'done'){
    shadowDoneCount++;
    shadowTaskXp += 10;
    const dk = it.date || 'undated';
    shadowHeartsByDate[dk] = (shadowHeartsByDate[dk] || 0) + 1;
    ledger.push({
     grantKey: 'completion:' + it.id + ':v1',
     taskId: it.id,
     occurrenceId: it.occurrenceId || null,
     localDateKey: it.date || null,
     state: 'active',
     source: 'shadow_preview',
     baselineMigrated: true,
     activatedAt: it.completedAt || null,
     reversedAt: null,
     permanentUnlockKeys: [],
     schemaVersion: 1
    });
   }
   if(((i + 1) % chunkSize) === 0){
    if(ctx.isCancelled()) return null;
    await ctx.maybeYield(false);
    if(ctx.isCancelled()) return null;
   }
  }

  // Compare against legacy progress done counts (read-only parity check)
  const progress = (unwrappedRaw && unwrappedRaw.progress && typeof unwrappedRaw.progress === 'object') ? unwrappedRaw.progress : {};
  let legacyDoneCount = 0;
  const legacyHeartsByDate = {};
  const baseDaysList = Array.isArray(unwrappedRaw && unwrappedRaw.baseDays) ? unwrappedRaw.baseDays : [];
  const pKeys = Object.keys(progress);
  for(let i = 0; i < pKeys.length; i++){
   const pk = pKeys[i];
   const entry = progress[pk];
   const cnt = (entry && Array.isArray(entry.done)) ? entry.done.length : 0;
   if(cnt > 0){
    legacyDoneCount += cnt;
    const idxNum = /^\d+$/.test(pk) ? Number(pk) : -1;
    const resolvedDate = (idxNum >= 0 && baseDaysList[idxNum] && baseDaysList[idxNum].date) ? baseDaysList[idxNum].date : pk;
    legacyHeartsByDate[resolvedDate] = cnt;
   }
  }

  let heartMismatchDays = 0;
  const allDates = new Set(Object.keys(shadowHeartsByDate).concat(Object.keys(legacyHeartsByDate)));
  for(const d of allDates){
   if(d === 'undated') continue;
   if((shadowHeartsByDate[d] || 0) !== (legacyHeartsByDate[d] || 0)){
    heartMismatchDays++;
   }
  }

  return {
   ledger,
   parity: {
    shadowDoneCount,
    legacyDoneCount,
    shadowTaskXp,
    legacyTaskXpDerived: legacyDoneCount * 10,
    heartMismatchDays
   }
  };
 }

 // Chunked parity & drift analysis comparing legacy state vs normalized TaskStoreData
 async function evaluateParityChunked(unwrappedRaw, taskStoreData, rewardPreview, ctx, chunkSize, injectedDrift){
  const RT = global.GardenTaskStoreRuntime || global.GardenTaskStore;
  const sel = RT.createSelectors(taskStoreData);

  let criticalDriftCount = 0;
  let highDriftCount = 0;
  let mediumDriftCount = 0;
  let lowDriftCount = 0;
  let blockerCount = 0;
  let warningCount = Array.isArray(taskStoreData.warnings) ? taskStoreData.warnings.length : 0;

  // Check duplicate occurrenceKey (critical blocker)
  const seenOcc = new Set();
  const items = Array.isArray(taskStoreData.items) ? taskStoreData.items : [];
  for(let i = 0; i < items.length; i++){
   const it = items[i];
   if(!it || !it.id){
    criticalDriftCount++;
    blockerCount++;
   }
   if(typeof it.occurrenceId === 'string' && it.occurrenceId.trim()){
    const k = it.occurrenceId.trim();
    if(seenOcc.has(k)){
     criticalDriftCount++;
     blockerCount++;
    }else{
     seenOcc.add(k);
    }
   }
   if(((i + 1) % chunkSize) === 0){
    if(ctx.isCancelled()) return null;
    await ctx.maybeYield(false);
    if(ctx.isCancelled()) return null;
   }
  }

  // Date-level parity check (legacy baseDays/dailyTasks vs TaskStore selectors)
  const baseDays = Array.isArray(unwrappedRaw && unwrappedRaw.baseDays) ? unwrappedRaw.baseDays : [];
  const baseByDate = new Map();
  const dateSet = new Set();
  for(let i = 0; i < baseDays.length; i++){
   const bd = baseDays[i];
   if(bd && typeof bd.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(bd.date)){
    baseByDate.set(bd.date, bd);
    dateSet.add(bd.date);
   }
  }
  const dtObj = (unwrappedRaw && unwrappedRaw.play && unwrappedRaw.play.dailyTasks) ? unwrappedRaw.play.dailyTasks : {};
  for(const d of Object.keys(dtObj)){
   if(/^\d{4}-\d{2}-\d{2}$/.test(d)) dateSet.add(d);
  }
  const dates = Array.from(dateSet).sort();
  const skippedObj = (unwrappedRaw && unwrappedRaw.play && unwrappedRaw.play.skipped) ? unwrappedRaw.play.skipped : {};
  const progressObj = (unwrappedRaw && unwrappedRaw.progress) ? unwrappedRaw.progress : {};

  let processedTasks = 0;
  for(let i = 0; i < dates.length; i++){
   const d = dates[i];
   const bd = baseByDate.get(d);
   const skipList = Array.isArray(skippedObj[d]) ? skippedObj[d] : [];
   const skipSet = new Set(skipList.map(x => String(x || '').trim()));
   let expectedBaseActive = 0;
   if(bd && Array.isArray(bd.tasks)){
    for(let t = 0; t < bd.tasks.length; t++){
     const title = Array.isArray(bd.tasks[t]) ? String(bd.tasks[t][0] || '').trim() : '';
     if(!skipSet.has(title)) expectedBaseActive++;
    }
   }
   const parityRows = sel.getDayRowsParity(d);
   const baseRowsInStore = parityRows.filter(r => r.sourceType === 'base').length;
   if(baseRowsInStore < expectedBaseActive){
    // Missing active base task = critical drift
    criticalDriftCount += (expectedBaseActive - baseRowsInStore);
   }else if(baseRowsInStore > expectedBaseActive){
    highDriftCount += (baseRowsInStore - expectedBaseActive);
   }

   // Done count parity matching legacy v0.33.2 progress[dayIdx].done (1-based)
   const dayIdxForDate = baseDays.findIndex(x => x && x.date === d);
   const prog = (dayIdxForDate >= 0 && progressObj[String(dayIdxForDate)]) ? progressObj[String(dayIdxForDate)] : progressObj[d];
   if(prog && Array.isArray(prog.done)){
    const validDone = prog.done.filter(n => Number.isInteger(n) && n >= 1 && n <= parityRows.length).length;
    const storeDone = parityRows.filter(r => r.status === 'done').length;
    if(validDone !== storeDone){
     highDriftCount++;
    }
   }

   processedTasks += Math.max(1, parityRows.length);
   if(processedTasks >= chunkSize){
    processedTasks = 0;
    if(ctx.isCancelled()) return null;
    await ctx.maybeYield(false);
    if(ctx.isCancelled()) return null;
   }
  }

  // Reward preview parity check (non-mutating)
  if(rewardPreview && rewardPreview.parity && rewardPreview.parity.heartMismatchDays > 0){
   // If legacy had out-of-range done indices, treat as medium; otherwise high
   mediumDriftCount += rewardPreview.parity.heartMismatchDays;
  }

  // Count non-blocker warnings as low drift when present
  if(warningCount > 0){
   lowDriftCount += warningCount;
  }

  // Optional test-only drift injection hook (strictly for unit/drift fixture testing)
  if(injectedDrift && typeof injectedDrift === 'object'){
   if(Number(injectedDrift.critical) > 0) criticalDriftCount += Number(injectedDrift.critical);
   if(Number(injectedDrift.high) > 0) highDriftCount += Number(injectedDrift.high);
   if(Number(injectedDrift.medium) > 0) mediumDriftCount += Number(injectedDrift.medium);
   if(Number(injectedDrift.low) > 0) lowDriftCount += Number(injectedDrift.low);
   if(Number(injectedDrift.blockers) > 0) blockerCount += Number(injectedDrift.blockers);
  }

  const parityPassed = (criticalDriftCount === 0 && highDriftCount === 0 && blockerCount === 0);
  return {
   parityPassed,
   criticalDriftCount,
   highDriftCount,
   mediumDriftCount,
   lowDriftCount,
   blockerCount,
   warningCount
  };
 }

 function createEmptyReadiness(){
  return {
   consecutivePassedRuns: 0,
   distinctSourceHashes: [],
   coveredMutationTypes: [],
   lastFailureAt: null,
   lastFailureReason: null,
   readinessCandidate: false,
   autoCutoverAllowed: false
  };
 }

 function computeReadinessSnapshot(r){
  const distinctCount = Array.isArray(r.distinctSourceHashes) ? r.distinctSourceHashes.length : 0;
  const covered = Array.isArray(r.coveredMutationTypes) ? r.coveredMutationTypes.slice() : [];
  const coveredSet = new Set(covered);
  const missing = REQUIRED_MUTATION_TYPES.filter(m => !coveredSet.has(m));
  const candidate = (
   r.consecutivePassedRuns >= REQUIRED_CONSECUTIVE_RUNS &&
   distinctCount >= REQUIRED_CONSECUTIVE_RUNS &&
   missing.length === 0
  );
  return {
   consecutivePassedRuns: r.consecutivePassedRuns,
   requiredRuns: REQUIRED_CONSECUTIVE_RUNS,
   distinctSourceHashesCount: distinctCount,
   coveredMutationTypes: covered,
   missingMutationTypes: missing,
   lastFailureAt: r.lastFailureAt || null,
   lastFailureReason: r.lastFailureReason || null,
   readinessCandidate: candidate,
   autoCutoverAllowed: false
  };
 }

 function classifyErrorCode(err){
  if(!err) return ERROR_CODES.IDB_UNAVAILABLE;
  if(err.code && ERROR_CODES[err.code]) return err.code;
  const name = err.name ? String(err.name) : '';
  if(name === 'QuotaExceededError') return ERROR_CODES.QUOTA_EXCEEDED;
  if(name === 'AbortError') return ERROR_CODES.TX_ABORTED;
  if(name === 'SecurityError' || name === 'InvalidStateError') return ERROR_CODES.IDB_UNAVAILABLE;
  if(name === 'ConstraintError') return ERROR_CODES.TX_ABORTED;
  return ERROR_CODES.IDB_UNAVAILABLE;
 }

 function createRunner(factoryDefaults){
  const defaults = factoryDefaults || {};
  const tabId = defaults.tabId || makeTabId();

  let enabled = false;
  let running = false;
  let legacyRevision = 0;
  let lastCommittedRevision = 0;
  let runnerGeneration = 0;
  let debounceTimer = null;
  let debounceMs = DEFAULT_DEBOUNCE_MS;
  let chunkSize = DEFAULT_CHUNK_SIZE;
  let chunkBudgetMs = DEFAULT_CHUNK_BUDGET_MS;
  let useIdleCallback = true;
  let maxConsecutiveErrors = DEFAULT_MAX_CONSECUTIVE_ERRORS;
  let baseBackoffMs = DEFAULT_BASE_BACKOFF_MS;
  let maxBackoffMs = DEFAULT_MAX_BACKOFF_MS;
  let leaseMs = DEFAULT_LEASE_MS;

  let pageHidden = false;
  let pendingWhileHidden = false;
  let consecutiveErrors = 0;
  let disabledDueToErrors = false;
  let nextRetryAt = 0;

  let stateProvider = null;
  let idbWrapper = null;
  let buildMeta = null;
  let lockProvider = null;
  let broadcastChannel = null;
  let onReport = null;
  let customHashFn = null;
  let injectedDrift = null;

  let pendingHint = { hint: null, inferred: true };
  let lastFingerprint = null;
  let lastRunId = null;
  let lastSourceHash = null;
  let lastErrorCode = null;
  let lastReport = null;
  let activeRunPromise = null;
  let readiness = createEmptyReadiness();

  let onPageHideBound = null;
  let onVisibilityChangeBound = null;
  let peerLeaseSeenUntil = 0;
  let peerLeaseOwner = null;

  function resolveBuildMeta(optMeta){
   return optMeta || buildMeta || global.FIYONK_BUILD_META || null;
  }

  function isAlphaAllowed(optMeta){
   const meta = resolveBuildMeta(optMeta);
   if(!meta || typeof meta !== 'object') return false;
   if(meta.channel !== 'alpha-preview' && meta.channel !== 'rc-preview') return false;
   if(meta.productionDeployAllowed !== false) return false;
   return true;
  }

  function getIdb(){
   if(idbWrapper) return idbWrapper;
   if(global.GardenTaskStoreIDB && global.GardenTaskStoreIDB.defaultInstance){
    return global.GardenTaskStoreIDB.defaultInstance;
   }
   return null;
  }

  function clearDebounceTimer(){
   if(debounceTimer !== null){
    clearTimeout(debounceTimer);
    debounceTimer = null;
   }
  }

  function attachLifecycleListeners(){
   if(typeof global.addEventListener === 'function' && !onPageHideBound){
    onPageHideBound = () => {
     pageHidden = true;
     clearDebounceTimer();
    };
    global.addEventListener('pagehide', onPageHideBound);
   }
   if(global.document && typeof global.document.addEventListener === 'function' && !onVisibilityChangeBound){
    onVisibilityChangeBound = () => {
     const hidden = !!global.document.hidden;
     pageHidden = hidden;
     if(hidden){
      clearDebounceTimer();
     }else if(enabled && !disabledDueToErrors && (pendingWhileHidden || legacyRevision > lastCommittedRevision)){
      pendingWhileHidden = false;
      scheduleRun();
     }
    };
    global.document.addEventListener('visibilitychange', onVisibilityChangeBound);
   }
  }

  function detachLifecycleListeners(){
   if(typeof global.removeEventListener === 'function' && onPageHideBound){
    global.removeEventListener('pagehide', onPageHideBound);
    onPageHideBound = null;
   }
   if(global.document && typeof global.document.removeEventListener === 'function' && onVisibilityChangeBound){
    global.document.removeEventListener('visibilitychange', onVisibilityChangeBound);
    onVisibilityChangeBound = null;
   }
  }

  function attachBroadcastChannel(channelOpt){
   if(broadcastChannel){
    try{ broadcastChannel.close(); }catch(_){}
    broadcastChannel = null;
   }
   if(channelOpt){
    broadcastChannel = channelOpt;
   }else if(typeof global.BroadcastChannel === 'function'){
    try{ broadcastChannel = new global.BroadcastChannel(BC_CHANNEL_NAME); }catch(_){ broadcastChannel = null; }
   }
   if(broadcastChannel){
    broadcastChannel.onmessage = (ev) => {
     const msg = ev && ev.data;
     if(!msg || msg.tabId === tabId) return;
     if(msg.type === 'LEASE_ACQUIRED' && msg.expiresAt > Date.now()){
      peerLeaseOwner = msg.tabId;
      peerLeaseSeenUntil = msg.expiresAt;
     }else if(msg.type === 'LEASE_RELEASED' && msg.tabId === peerLeaseOwner){
      peerLeaseSeenUntil = 0;
      peerLeaseOwner = null;
     }
    };
   }
  }

  function postBc(msg){
   if(!broadcastChannel || typeof broadcastChannel.postMessage !== 'function') return;
   try{ broadcastChannel.postMessage(msg); }catch(_){}
  }

  async function withTabLock(idb, runId, fn){
   // Unified atomic IDB lease + fencing layer (shared across BOTH Web Locks and fallback paths
   // so heterogeneous/mixed environments and same-tab different-runId calls remain strictly mutually exclusive!)
   const runWithAtomicIdbLease = async () => {
    const now = Date.now();
    if(peerLeaseOwner && peerLeaseOwner !== tabId && peerLeaseSeenUntil > now){
     const err = new Error('Shadow runner lease active in peer tab');
     err.code = ERROR_CODES.LOCK_UNAVAILABLE;
     throw err;
    }

    const acq = await idb.acquireLeaseAtomic({ tabId, runId, leaseMs, nowMs: now });
    if(!acq || !acq.acquired){
     const err = new Error('Shadow runner atomic IDB lease held by another tab or run');
     err.code = ERROR_CODES.LOCK_UNAVAILABLE;
     throw err;
    }

    const fenceToken = acq.fenceToken;
    let leaseLost = false;
    postBc({ type: 'LEASE_ACQUIRED', tabId, runId, fenceToken, expiresAt: acq.lease.expiresAt });

    const renewIntervalMs = Math.max(50, Math.floor(leaseMs / 3));
    const renewTimer = setInterval(() => {
     idb.renewLeaseAtomic({ tabId, runId, fenceToken, leaseMs }).then((res) => {
      if(!res || !res.renewed){
       leaseLost = true;
      }else{
       postBc({ type: 'LEASE_ACQUIRED', tabId, runId, fenceToken, expiresAt: res.lease.expiresAt });
      }
     }).catch(() => { leaseLost = true; });
    }, renewIntervalMs);

    try{
     return await fn({ fenceToken, isLeaseLost: () => leaseLost });
    }finally{
     clearInterval(renewTimer);
     try{
      await idb.releaseLeaseAtomic({ tabId, runId, fenceToken });
     }catch(_){}
     postBc({ type: 'LEASE_RELEASED', tabId, runId, fenceToken });
    }
   };

   // Optional Web Locks fast-path outer mutex wrapping the unified atomic IDB lease
   const locks = lockProvider || (global.navigator && global.navigator.locks);
   if(locks && typeof locks.request === 'function'){
    return locks.request(WEB_LOCK_NAME, { ifAvailable: true }, async (lock) => {
     if(!lock){
      const err = new Error('Shadow runner lock held by another tab');
      err.code = ERROR_CODES.LOCK_UNAVAILABLE;
      throw err;
     }
     return await runWithAtomicIdbLease();
    });
   }

   return await runWithAtomicIdbLease();
  }

  function emitReportSafe(rep){
   lastReport = rep;
   if(typeof onReport === 'function'){
    try{ onReport(rep); }catch(_){}
   }
  }

  function start(options){
   const opts = options || {};
   buildMeta = opts.buildMeta || buildMeta || global.FIYONK_BUILD_META || null;
   if(!isAlphaAllowed(buildMeta)){
    enabled = false;
    lastErrorCode = ERROR_CODES.SHADOW_DISABLED;
    return { started: false, errorCode: ERROR_CODES.SHADOW_DISABLED };
   }
   debounceMs = (opts.debounceMs !== undefined) ? Math.max(0, Number(opts.debounceMs)) : DEFAULT_DEBOUNCE_MS;
   chunkSize = (opts.chunkSize !== undefined) ? Math.max(20, Number(opts.chunkSize)) : DEFAULT_CHUNK_SIZE;
   chunkBudgetMs = (opts.chunkBudgetMs !== undefined) ? Math.max(2, Number(opts.chunkBudgetMs)) : DEFAULT_CHUNK_BUDGET_MS;
   useIdleCallback = (opts.useIdleCallback !== undefined) ? !!opts.useIdleCallback : true;
   maxConsecutiveErrors = (opts.maxConsecutiveErrors !== undefined) ? Math.max(1, Number(opts.maxConsecutiveErrors)) : DEFAULT_MAX_CONSECUTIVE_ERRORS;
   baseBackoffMs = (opts.baseBackoffMs !== undefined) ? Math.max(10, Number(opts.baseBackoffMs)) : DEFAULT_BASE_BACKOFF_MS;
   maxBackoffMs = (opts.maxBackoffMs !== undefined) ? Math.max(baseBackoffMs, Number(opts.maxBackoffMs)) : DEFAULT_MAX_BACKOFF_MS;
   leaseMs = (opts.leaseMs !== undefined) ? Math.max(500, Number(opts.leaseMs)) : DEFAULT_LEASE_MS;

   if(typeof opts.stateProvider === 'function') stateProvider = opts.stateProvider;
   if(opts.idbWrapper) idbWrapper = opts.idbWrapper;
   if(opts.lockProvider !== undefined) lockProvider = opts.lockProvider;
   if(typeof opts.onReport === 'function') onReport = opts.onReport;
   customHashFn = (typeof opts.customHashFn === 'function') ? opts.customHashFn : null;
   injectedDrift = opts._injectedDrift || null;

   enabled = true;
   disabledDueToErrors = false;
   consecutiveErrors = 0;
   nextRetryAt = 0;
   lastErrorCode = null;
   pageHidden = !!(global.document && global.document.hidden);
   pendingWhileHidden = false;
   runnerGeneration += 1;

   attachLifecycleListeners();
   attachBroadcastChannel(opts.broadcastChannel);

   return { started: true, tabId, runnerGeneration, debounceMs };
  }

  function stop(){
   enabled = false;
   runnerGeneration += 1;
   clearDebounceTimer();
   pendingWhileHidden = false;
   detachLifecycleListeners();
   if(broadcastChannel){
    try{ broadcastChannel.close(); }catch(_){}
    broadcastChannel = null;
   }
   return { stopped: true, runnerGeneration };
  }

  function notifyLegacySaved(info){
   try{
    legacyRevision += 1;
    const hintRaw = info && typeof info.mutationHint === 'string' ? info.mutationHint.trim() : null;
    if(hintRaw && VALID_MUTATION_SET.has(hintRaw)){
     pendingHint = { hint: hintRaw, inferred: false };
    }else if(pendingHint.inferred !== false){
     // Keep an earlier explicit hint if multiple saves coalesce before debounce fires
     pendingHint = { hint: null, inferred: true };
    }
    if(info && typeof info.stateProvider === 'function'){
     stateProvider = info.stateProvider;
    }
    if(!enabled || disabledDueToErrors) return false;
    if(pageHidden){
     pendingWhileHidden = true;
     clearDebounceTimer();
     return false;
    }
    scheduleRun();
    return true;
   }catch(_){
    // NEVER throw into legacy save path!
    return false;
   }
  }

  function scheduleRun(){
   if(!enabled || disabledDueToErrors || pageHidden) return false;
   clearDebounceTimer();
   const now = Date.now();
   const backoffRemaining = Math.max(0, nextRetryAt - now);
   const delay = Math.max(debounceMs, backoffRemaining);
   const scheduledGen = runnerGeneration;
   debounceTimer = setTimeout(() => {
    debounceTimer = null;
    if(!enabled || disabledDueToErrors || pageHidden || runnerGeneration !== scheduledGen) return;
    runNow().catch(() => {});
   }, delay);
   return true;
  }

  function buildReportObj(fields){
   // Strictly privacy-safe schema: ZERO task titles, notes, thoughts, or base64 photos!
   return {
    runId: fields.runId,
    tabId: tabId,
    sourceHash: fields.sourceHash || null,
    taskStoreHash: fields.taskStoreHash || null,
    startRevision: fields.startRevision,
    endRevision: fields.endRevision,
    mutationHint: fields.mutationHint || 'unknown',
    mutationHintInferred: !!fields.mutationHintInferred,
    startedAt: fields.startedAt,
    finishedAt: fields.finishedAt,
    durationMs: Number((fields.durationMs || 0).toFixed(2)),
    chunkCount: fields.chunkCount || 1,
    longestChunkMs: Number((fields.longestChunkMs || 0).toFixed(2)),
    yieldCount: fields.yieldCount || 0,
    staleCancelMs: fields.staleCancelMs !== undefined && fields.staleCancelMs !== null ? Number(fields.staleCancelMs.toFixed(2)) : null,
    parityPassed: !!fields.parityPassed,
    criticalDriftCount: fields.criticalDriftCount || 0,
    highDriftCount: fields.highDriftCount || 0,
    mediumDriftCount: fields.mediumDriftCount || 0,
    lowDriftCount: fields.lowDriftCount || 0,
    blockerCount: fields.blockerCount || 0,
    warningCount: fields.warningCount || 0,
    staleRunDiscarded: !!fields.staleRunDiscarded,
    transactionCommitted: !!fields.transactionCommitted,
    errorCode: fields.errorCode || null,
    readinessSnapshot: computeReadinessSnapshot(readiness)
   };
  }

  function applyErrorBackoff(code){
   lastErrorCode = code;
   if(SERIOUS_ERROR_CODES.has(code)){
    consecutiveErrors += 1;
    if(consecutiveErrors >= maxConsecutiveErrors){
     disabledDueToErrors = true;
     enabled = false;
     clearDebounceTimer();
     nextRetryAt = 0;
    }else{
     const delay = Math.min(maxBackoffMs, baseBackoffMs * Math.pow(2, consecutiveErrors - 1));
     nextRetryAt = Date.now() + delay;
    }
   }else if(code === ERROR_CODES.LOCK_UNAVAILABLE){
    const delay = Math.min(maxBackoffMs, baseBackoffMs);
    nextRetryAt = Date.now() + delay;
   }
  }

  async function runNow(runOpts){
   const rOpts = runOpts || {};
   if(!enabled || disabledDueToErrors){
    const rep = buildReportObj({
     runId: makeRunId(legacyRevision),
     startRevision: legacyRevision,
     endRevision: legacyRevision,
     mutationHint: 'unknown',
     mutationHintInferred: true,
     startedAt: new Date().toISOString(),
     finishedAt: new Date().toISOString(),
     durationMs: 0,
     chunkCount: 0,
     longestChunkMs: 0,
     parityPassed: false,
     staleRunDiscarded: false,
     transactionCommitted: false,
     errorCode: ERROR_CODES.SHADOW_DISABLED
    });
    emitReportSafe(rep);
    return rep;
   }

   clearDebounceTimer();

   const startTimeMs = nowMs();
   const startedAtIso = new Date().toISOString();
   const startRevision = legacyRevision;
   const startGeneration = runnerGeneration;
   const runId = makeRunId(startRevision);
   lastRunId = runId;

   const capturedHint = rOpts.mutationHint && VALID_MUTATION_SET.has(rOpts.mutationHint)
    ? { hint: rOpts.mutationHint, inferred: false }
    : Object.assign({}, pendingHint);
   // Reset pending hint once consumed by this run
   pendingHint = { hint: null, inferred: true };

   const isCancelled = () => (!enabled || runnerGeneration !== startGeneration || legacyRevision !== startRevision);
   const ctx = createChunkContext({ chunkBudgetMs, useIdleCallback, isCancelled });

   const idb = getIdb();
   if(!idb){
    applyErrorBackoff(ERROR_CODES.IDB_UNAVAILABLE);
    const rep = buildReportObj({
     runId, startRevision, endRevision: legacyRevision,
     mutationHint: capturedHint.hint || 'unknown',
     mutationHintInferred: capturedHint.inferred,
     startedAt: startedAtIso, finishedAt: new Date().toISOString(),
     durationMs: nowMs() - startTimeMs, chunkCount: ctx.chunkCount, longestChunkMs: ctx.longestChunkMs,
     parityPassed: false, staleRunDiscarded: false, transactionCommitted: false,
     errorCode: ERROR_CODES.IDB_UNAVAILABLE
    });
    emitReportSafe(rep);
    return rep;
   }

   running = true;
   let startSourceHash = null;
   let taskStoreHash = null;
   let finalHint = capturedHint.hint || 'unknown';
   let finalInferred = !!capturedHint.inferred;

   const doWork = async () => {
    try{
     // 1) Read & deep-clone immutable snapshot
     const rawLive = (rOpts.snapshot !== undefined)
      ? rOpts.snapshot
      : (typeof stateProvider === 'function' ? stateProvider() : null);

     let immutableSnapshot;
     try{
      immutableSnapshot = JSON.parse(JSON.stringify(rawLive));
     }catch(serErr){
      throw Object.assign(new Error('Snapshot serialization failed'), { code: ERROR_CODES.SERIALIZATION_FAILED, cause: serErr });
     }

     await ctx.maybeYield(true);
     if(isCancelled()) return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     const curFp = extractStateFingerprint(immutableSnapshot);
     if(finalInferred && (!finalHint || finalHint === 'unknown')){
      const inf = inferMutationHint(lastFingerprint, curFp);
      finalHint = inf.hint;
      finalInferred = true;
     }

     // 2) Compute canonical JSON & startSourceHash (chunked)
     const canonicalSource = await canonicalStringifyChunked(immutableSnapshot, ctx);
     if(canonicalSource === null || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }
     try{
      startSourceHash = await sha256HexChunked(canonicalSource, ctx, customHashFn);
     }catch(hErr){
      throw Object.assign(new Error('Source SHA-256 failed'), { code: ERROR_CODES.HASH_FAILED, cause: hErr });
     }
     if(startSourceHash === null || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // Optional test hook right after startSourceHash (to deterministically test mid-analysis saves)
     if(typeof rOpts._onAfterStartHash === 'function'){
      await rOpts._onAfterStartHash({ runId, startRevision, startSourceHash });
     }
     if(isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // 3) Chunked normalization (outside IDB transaction!)
     const RT = global.GardenTaskStoreRuntime || global.GardenTaskStore;
     const uwRes = RT.unwrapRawState ? RT.unwrapRawState(immutableSnapshot) : { state: immutableSnapshot };
     const unwrapped = (uwRes && uwRes.state && typeof uwRes.state === 'object') ? uwRes.state : immutableSnapshot;
     const taskStoreData = await normalizeChunked(unwrapped, ctx, chunkSize);
     if(!taskStoreData || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // 4) Chunked shadow RewardLedger preview (read-only, ZERO real reward side effects!)
     const rewardPreview = await buildShadowRewardLedgerPreview(taskStoreData, unwrapped, ctx, chunkSize);
     if(!rewardPreview || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // 5) Chunked parity & drift evaluation
     const parity = await evaluateParityChunked(unwrapped, taskStoreData, rewardPreview, ctx, chunkSize, rOpts._injectedDrift || injectedDrift);
     if(!parity || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // 6) Compute canonical taskStoreHash (chunked)
     const canonicalStore = await canonicalStringifyChunked(taskStoreData, ctx);
     if(canonicalStore === null || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }
     try{
      taskStoreHash = await sha256HexChunked(canonicalStore, ctx, customHashFn);
     }catch(hErr){
      throw Object.assign(new Error('TaskStore SHA-256 failed'), { code: ERROR_CODES.HASH_FAILED, cause: hErr });
     }
     if(taskStoreHash === null || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // Optional test hook right before commit verification
     if(typeof rOpts._onBeforeCommit === 'function'){
      await rOpts._onBeforeCommit({ runId, startRevision, startSourceHash, taskStoreHash });
     }

     // 7) PRE-COMMIT STALE VERIFICATION: revision + hash + generation + enabled
     if(!enabled || runnerGeneration !== startGeneration || legacyRevision !== startRevision){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // Re-read current source state & recompute canonical hash to catch "revision same / hash different"
     const currentLive = (typeof stateProvider === 'function')
      ? stateProvider()
      : (rOpts.snapshot !== undefined ? rOpts.snapshot : null);
     let currentCanonical;
     try{
      const currentClone = JSON.parse(JSON.stringify(currentLive));
      await ctx.maybeYield(true);
      currentCanonical = await canonicalStringifyChunked(currentClone, ctx);
     }catch(serErr){
      throw Object.assign(new Error('Pre-commit snapshot serialization failed'), { code: ERROR_CODES.SERIALIZATION_FAILED, cause: serErr });
     }
     if(currentCanonical === null || isCancelled()){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }
     let currentSourceHash;
     try{
      currentSourceHash = await sha256HexChunked(currentCanonical, ctx, customHashFn);
     }catch(hErr){
      throw Object.assign(new Error('Pre-commit SHA-256 failed'), { code: ERROR_CODES.HASH_FAILED, cause: hErr });
     }
     if(currentSourceHash !== startSourceHash || legacyRevision !== startRevision || runnerGeneration !== startGeneration || !enabled){
      return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
     }

     // 8) Acquire multi-tab lock & commit atomically
     ctx.finishCurrentSlice();
     return await withTabLock(idb, runId, async (lockCtx) => {
      ctx.sliceStart = nowMs();
      // Load persisted readiness & commit epoch from IDB meta
      let metaCommittedAt = 0;
      let metaCommitSeq = 0;
      let metaHistoryHashes = [];
      let persistedReadiness = null;
      try{
       const metaAll = await idb.getMeta();
       if(metaAll){
        metaCommittedAt = Number(metaAll.lastCommitAtMs || 0);
        metaCommitSeq = Number(metaAll.lastCommitSeq || 0);
        if(Array.isArray(metaAll.recentCommittedHashes)) metaHistoryHashes = metaAll.recentCommittedHashes.slice();
        if(metaAll.shadowReadiness && typeof metaAll.shadowReadiness === 'object'){
         persistedReadiness = metaAll.shadowReadiness;
        }
       }
      }catch(mErr){
       throw Object.assign(new Error('Failed reading staging meta'), { code: classifyErrorCode(mErr), cause: mErr });
      }

      ctx.sliceStart = nowMs();
      // Late-commit guard: an older tab carrying an already-superseded sourceHash or older commitEpoch CANNOT overwrite newer staging!
      const incomingEpoch = (rOpts.sourceEpochMs !== undefined) ? Number(rOpts.sourceEpochMs) : startTimeMs;
      const supersededByPeer = (
       metaCommitSeq > 0 &&
       metaHistoryHashes.length >= 2 &&
       metaHistoryHashes[metaHistoryHashes.length - 1] !== startSourceHash &&
       metaHistoryHashes.indexOf(startSourceHash) !== -1
      );
      if(supersededByPeer || (rOpts.sourceEpochMs !== undefined && metaCommittedAt > 0 && incomingEpoch < metaCommittedAt)){
       return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
      }

      // Merge persisted readiness (if IDB already has progress from another tab)
      if(persistedReadiness && Number(persistedReadiness.consecutivePassedRuns) > readiness.consecutivePassedRuns && !readiness.lastFailureAt){
       readiness = Object.assign(createEmptyReadiness(), persistedReadiness);
      }

      // Compute next readiness state (only applied if tx commits!)
      const nextReadiness = Object.assign(createEmptyReadiness(), {
       consecutivePassedRuns: readiness.consecutivePassedRuns,
       distinctSourceHashes: readiness.distinctSourceHashes.slice(),
       coveredMutationTypes: readiness.coveredMutationTypes.slice(),
       lastFailureAt: readiness.lastFailureAt,
       lastFailureReason: readiness.lastFailureReason
      });

      const finishedAtIso = new Date().toISOString();
      if(parity.parityPassed){
       // Only count distinct sourceHash passes toward consecutive 20
       if(nextReadiness.distinctSourceHashes.indexOf(startSourceHash) === -1){
        nextReadiness.distinctSourceHashes.push(startSourceHash);
        nextReadiness.consecutivePassedRuns += 1;
       }
       // Only explicit (non-inferred) valid mutationHint counts toward mandatory 10 coverage!
       if(!finalInferred && VALID_MUTATION_SET.has(finalHint) && nextReadiness.coveredMutationTypes.indexOf(finalHint) === -1){
        nextReadiness.coveredMutationTypes.push(finalHint);
       }
      }else{
       // Critical/high drift or blocker resets readiness!
       nextReadiness.consecutivePassedRuns = 0;
       nextReadiness.distinctSourceHashes = [];
       nextReadiness.lastFailureAt = finishedAtIso;
       nextReadiness.lastFailureReason = parity.criticalDriftCount > 0 ? 'CRITICAL_DRIFT' : (parity.highDriftCount > 0 ? 'HIGH_DRIFT' : 'BLOCKER_DETECTED');
      }

      ctx.finishCurrentSlice();

      const tempReadinessBackup = readiness;
      readiness = nextReadiness;
      const report = buildReportObj({
       runId,
       sourceHash: startSourceHash,
       taskStoreHash,
       startRevision,
       endRevision: legacyRevision,
       mutationHint: finalHint,
       mutationHintInferred: finalInferred,
       startedAt: startedAtIso,
       finishedAt: finishedAtIso,
       durationMs: nowMs() - startTimeMs,
       chunkCount: ctx.chunkCount,
       longestChunkMs: ctx.longestChunkMs,
       yieldCount: ctx.yieldCount,
       parityPassed: parity.parityPassed,
       criticalDriftCount: parity.criticalDriftCount,
       highDriftCount: parity.highDriftCount,
       mediumDriftCount: parity.mediumDriftCount,
       lowDriftCount: parity.lowDriftCount,
       blockerCount: parity.blockerCount,
       warningCount: parity.warningCount,
       staleRunDiscarded: false,
       transactionCommitted: true,
       errorCode: null
      });
      readiness = tempReadinessBackup; // Restore until tx actually commits!

      const nextHistory = metaHistoryHashes.concat([startSourceHash]).slice(-50);
      const nextCommitSeq = metaCommitSeq + 1;

      // Final synchronous check right before opening IDB transaction
      if(!enabled || runnerGeneration !== startGeneration || legacyRevision !== startRevision){
       return await finishStale(startTimeMs, startedAtIso, runId, startRevision, startSourceHash, taskStoreHash, finalHint, finalInferred, ctx, idb, startGeneration);
      }

      if(lockCtx && lockCtx.isLeaseLost && lockCtx.isLeaseLost()){
       const lErr = new Error('Shadow runner lease lost before commit');
       lErr.code = ERROR_CODES.LOCK_UNAVAILABLE;
       throw lErr;
      }
      await idb.replaceStagingAtomic(taskStoreData, {
       rewardLedger: rewardPreview.ledger,
       preserveExistingMeta: true,
       atomicReport: true,
       report: report,
       maxReports: DEFAULT_MAX_REPORTS,
       expectedFenceToken: (lockCtx && lockCtx.fenceToken !== null && lockCtx.fenceToken !== undefined) ? lockCtx.fenceToken : undefined,
       expectedTabId: tabId,
       _simulateAbortAfterQueue: !!rOpts._simulateAbortAfterQueue,
       meta: {
        lastCommitRunId: runId,
        lastCommitTabId: tabId,
        lastCommitSourceHash: startSourceHash,
        lastCommitTaskStoreHash: taskStoreHash,
        lastCommitAt: finishedAtIso,
        lastCommitAtMs: Date.now(),
        lastCommitSeq: nextCommitSeq,
        recentCommittedHashes: nextHistory,
        shadowReadiness: nextReadiness
       }
      });

      // Transaction committed! Now update in-memory state
      readiness = nextReadiness;
      lastCommittedRevision = startRevision;
      lastSourceHash = startSourceHash;
      lastFingerprint = curFp;
      consecutiveErrors = 0;
      nextRetryAt = 0;
      lastErrorCode = null;
      emitReportSafe(report);
      return report;
     });
    }catch(err){
     const code = classifyErrorCode(err);
     applyErrorBackoff(code);
     ctx.finishCurrentSlice();
     const rep = buildReportObj({
      runId,
      sourceHash: startSourceHash,
      taskStoreHash,
      startRevision,
      endRevision: legacyRevision,
      mutationHint: finalHint,
      mutationHintInferred: finalInferred,
      startedAt: startedAtIso,
      finishedAt: new Date().toISOString(),
      durationMs: nowMs() - startTimeMs,
      chunkCount: ctx.chunkCount,
      longestChunkMs: ctx.longestChunkMs,
      yieldCount: ctx.yieldCount,
      parityPassed: false,
      staleRunDiscarded: false,
      transactionCommitted: false,
      errorCode: code
     });
     // Best-effort report persistence if IDB is reachable and not the cause of unavailability
     if(code !== ERROR_CODES.IDB_UNAVAILABLE && code !== ERROR_CODES.QUOTA_EXCEEDED && code !== ERROR_CODES.LOCK_UNAVAILABLE){
      try{ await idb.appendReport(rep, DEFAULT_MAX_REPORTS); }catch(_){}
     }
     emitReportSafe(rep);
     // Reschedule with backoff if still enabled and not auto-disabled
     if(enabled && !disabledDueToErrors && !pageHidden && (code === ERROR_CODES.LOCK_UNAVAILABLE || SERIOUS_ERROR_CODES.has(code))){
      scheduleRun();
     }
     return rep;
    }finally{
     running = false;
     activeRunPromise = null;
    }
   };

   activeRunPromise = doWork();
   return activeRunPromise;
  }

  async function finishStale(startTimeMs, startedAtIso, runId, startRevision, sourceHash, taskStoreHash, hint, inferred, ctx, idb, startGeneration){
   ctx.finishCurrentSlice();
   const finishedNow = nowMs();
   const staleCancelMs = ctx.cancelledAtMs !== null ? Math.max(0, finishedNow - ctx.cancelledAtMs) : 0;
   const rep = buildReportObj({
    runId,
    sourceHash,
    taskStoreHash,
    startRevision,
    endRevision: legacyRevision,
    mutationHint: hint,
    mutationHintInferred: inferred,
    startedAt: startedAtIso,
    finishedAt: new Date().toISOString(),
    durationMs: finishedNow - startTimeMs,
    chunkCount: ctx.chunkCount,
    longestChunkMs: ctx.longestChunkMs,
    yieldCount: ctx.yieldCount,
    staleCancelMs,
    parityPassed: false,
    staleRunDiscarded: true,
    transactionCommitted: false,
    errorCode: ERROR_CODES.SOURCE_CHANGED
   });
   lastErrorCode = ERROR_CODES.SOURCE_CHANGED;
   // Append stale report only if runner wasn't explicitly stopped
   if(enabled && runnerGeneration === startGeneration){
    try{ await idb.appendReport(rep, DEFAULT_MAX_REPORTS); }catch(_){}
    if(!pageHidden && !disabledDueToErrors){
     scheduleRun();
    }
   }
   emitReportSafe(rep);
   return rep;
  }

  function getStatus(){
   return {
    runnerVersion: RUNNER_VERSION,
    enabled,
    running,
    legacyRevision,
    lastCommittedRevision,
    runnerGeneration,
    tabId,
    pageHidden,
    pendingWhileHidden,
    consecutiveErrors,
    disabledDueToErrors,
    nextRetryAt,
    lastRunId,
    lastSourceHash,
    lastErrorCode,
    debounceMs
   };
  }

  function getReadiness(){
   return computeReadinessSnapshot(readiness);
  }

  async function exportLatestReport(){
   if(lastReport) return JSON.parse(JSON.stringify(lastReport));
   const idb = getIdb();
   if(!idb) return null;
   try{
    const reps = await idb.getReports(1);
    return reps && reps.length ? JSON.parse(JSON.stringify(reps[0])) : null;
   }catch(_){
    return null;
   }
  }

  async function clearAlphaShadow(){
   stop();
   readiness = createEmptyReadiness();
   lastReport = null;
   lastSourceHash = null;
   lastRunId = null;
   lastFingerprint = null;
   lastErrorCode = null;
   consecutiveErrors = 0;
   disabledDueToErrors = false;
   const idb = getIdb();
   if(idb){
    try{ await idb.deleteDatabase(); }catch(_){}
   }
   return { cleared: true, tabId };
  }

  function isEnabled(){
   return !!(enabled && !disabledDueToErrors);
  }

  return Object.freeze({
   RUNNER_VERSION,
   REQUIRED_MUTATION_TYPES,
   ERROR_CODES,
   start,
   stop,
   isEnabled,
   notifyLegacySaved,
   scheduleRun,
   runNow,
   getStatus,
   getReadiness,
   exportLatestReport,
   clearAlphaShadow
  });
 }

 const defaultRunner = createRunner();

 global.GardenTaskShadowRunner = Object.freeze({
  RUNNER_VERSION,
  REQUIRED_MUTATION_TYPES,
  ERROR_CODES,
  createRunner,
  canonicalStringifyChunked,
  sha256HexChunked,
  start: defaultRunner.start,
  stop: defaultRunner.stop,
  isEnabled: defaultRunner.isEnabled,
  notifyLegacySaved: defaultRunner.notifyLegacySaved,
  scheduleRun: defaultRunner.scheduleRun,
  runNow: defaultRunner.runNow,
  getStatus: defaultRunner.getStatus,
  getReadiness: defaultRunner.getReadiness,
  exportLatestReport: defaultRunner.exportLatestReport,
  clearAlphaShadow: defaultRunner.clearAlphaShadow
 });
})(typeof window !== 'undefined' ? window : globalThis);
