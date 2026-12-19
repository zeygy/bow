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
  compute({ days, all, tools, plans, entries, rows, complete, today, offset }) {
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
  const URL = 'https://mfwbdygwalmrsgcalfqi.supabase.co';
  const KEY = 'sb_publishable_oV6UvMyvId4_sae53eJhuQ_wI0LSWgQ';
  const SESS_KEY = 'fiyonk-sb-session-v1';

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
  return { url: URL, key: KEY, getSession, setSession, req };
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
    const sess = GardenCloud.getSession();
    if (!sess?.access_token || sess.user?.id !== id) return false;
    const nowIso = new Date().toISOString();
    try {
      const res = await GardenCloud.req('/rest/v1/garden_states?on_conflict=user_id', {
        method: 'POST',
        keepalive: !!keepalive,
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ user_id: id, state: stateObj, updated_at: nowIso })
      });
      if (res.ok) { setLocalMeta(id, nowIso); pendingSync = null; }
      return res.ok;
    } catch { return false; }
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
    tabs: { home: 'Garden', plan: 'Calendar', archive: 'Archive', time: 'Timer', cards: 'Cards', levels: 'Levels' },
    welcomeTitle: 'Bow Garden',
    welcomeDesc: 'Start by adding your first book, or restore your garden from a backup.',
    fresh: 'Create my garden',
    welcomeLoad: 'Load my backup',
    langLabel: '🌐 EN',
    saved: '✓ Saved',
    saving: 'Saving…',
    savePending: 'Save pending · Retry',
    backupTitle: 'Save & Backup',
    backupDesc: 'Your progress is saved locally. Export a backup with photos to move to another device.',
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
    acctPassLabel: 'Password (min 4 chars)',
    acctPassPh: '••••',
    acctMigrateLbl: 'Keep my current garden progress in this account',
    acctCreateBtn: 'Create account & continue',
    acctLoginIdLabel: 'Username, email, or phone',
    acctLoginIdPh: 'zeynep_study / email / phone',
    acctLoginBtn: 'Sign in & resume',
    acctLogoutBtn: 'Sign out / Switch account',
    acctCloseBtn: 'Back to garden',
    acctSavedNote: 'Accounts are saved locally on this device. Use Download backup to move your garden to another device.',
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
    tabs: { home: 'Bahçe', plan: 'Takvim', archive: 'Arşiv', time: 'Süre', cards: 'Kartlar', levels: 'Seviye' },
    welcomeTitle: 'Fiyonk Bahçesi',
    welcomeDesc: 'İlk kitabını ekleyerek başlayabilir veya bahçeni bir yedekten taşıyabilirsin.',
    fresh: 'Bahçemi kur',
    welcomeLoad: 'Yedeğimi yükle',
    langLabel: '🌐 TR',
    saved: '✓ Kaydedildi',
    saving: 'Kaydediliyor…',
    savePending: 'Kayıt bekliyor · Yeniden dene',
    backupTitle: 'Kayıt ve yedek',
    backupDesc: 'İlerlemen bu cihaza kaydedilir. Başka cihaza taşımak için fotoğrafları içeren yedeği indir.',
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
    acctPassLabel: 'Şifre (en az 4 karakter)',
    acctPassPh: '••••',
    acctMigrateLbl: 'Mevcut bahçe ilerlememi bu hesaba aktar',
    acctCreateBtn: 'Hesabı oluştur ve devam et',
    acctLoginIdLabel: 'Kullanıcı adı, e-posta veya telefon',
    acctLoginIdPh: 'kullanıcı adı / e-posta / telefon',
    acctLoginBtn: 'Giriş yap ve devam et',
    acctLogoutBtn: 'Çıkış yap / Hesap değiştir',
    acctCloseBtn: 'Bahçeye dön',
    acctSavedNote: 'Hesaplar bu cihazda güvenle saklanır. Başka cihaza geçerken Yedek indir ile bahçeni taşıyabilirsin.',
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
    { id: 'collector3', icon: '🎰', tr: 'Koleksiyoner (3 kapsül eşyası)', en: 'Collector (3 capsule items)', target: 3, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.collectionCount },
    { id: 'happyPet', icon: '🍪', tr: 'Mutlu Yol Arkadaşı (%85+ mutluluk)', en: 'Happy Buddy (85%+ mood)', target: 85, reward: 'snacks', rewardTr: '+2 İkram', rewardEn: '+2 Snacks', progress: s => s.petMood },
    { id: 'bloom1', icon: '🌷', tr: 'Sera Ustası (1 nadir çiçek açtır)', en: 'Greenhouse Master (1 bloom)', target: 1, reward: 'capsule', rewardTr: '+1 Kapsül', rewardEn: '+1 Capsule', progress: s => s.bloomCount }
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
      trTag: 'Süre · Stüdyo',
      enTag: 'Timer · Studio',
      trTitle: 'Odak Sayacı & Ortam Sesleri',
      enTitle: 'Focus Ring & Ambient Mixer',
      trBody: 'Süre sekmesi senin kişisel çalışma masan: sakin bir odak halkası, canlı bitiş saati ve ortam sesleri hep yanında.',
      enBody: 'Your personal focus desk with a breathing ring, live finish clock, and custom soundscapes.',
      trTips: [
        '🕒 Sayaç dururken bile “~HH:MM bitiş” saati her dakika canlı güncellenir.',
        '🌧️ Çevrimdışı ses mikseriyle yağmur, şömine, cırcır böceği ve rüzgârı karıştır.',
        '🎧 YouTube, Spotify veya Apple Music çalışma listeni müzik köşesine ekleyebilirsin.'
      ],
      enTips: [
        '🕒 Live estimated finish time updates automatically every minute.',
        '🌧️ Mix offline rain, fireplace, crickets, and breeze to your taste.',
        '🎧 Embed your favorite YouTube, Spotify, or Apple Music study playlist.'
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
        '🔍 Fotoğraftan metin alma özelliği tamamen cihazında (çevrimdışı) çalışır.',
        '🃏 Kartlar sekmesinde kendi mini bilgi kartlarını oluşturup tekrar et.'
      ],
      enTips: [
        '📷 Snap missed questions with a review date in Archive.',
        '🔍 Offline OCR extracts text right on your device.',
        '🃏 Build and drill bite-sized flashcards anytime.'
      ]
    },
    {
      icon: '👗',
      trTag: 'Atölye · Stil',
      enTag: 'Workshop · Style',
      trTitle: 'Dekorasyon, Gardırop & Tabela',
      enTitle: 'Decor, Wardrobe & Garden Sign',
      trBody: 'Seviyeler sekmesinin üstündeki canlı önizleme ile bahçeni ve kedini zevkine göre süsle!',
      enBody: 'Customize your garden and buddy with a live sticky preview at the top of Levels.',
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
      icon: '🎰',
      trTag: 'Ödüller · Sera',
      enTag: 'Rewards · Greenhouse',
      trTitle: 'Sürpriz Kapsül, Sera & Rozetler',
      enTitle: 'Capsules, Greenhouse & Badges',
      trBody: 'Çalıştıkça bahçen küçük sürprizlerle ödüllendirilir — her görev bir koleksiyon parçasına yaklaşır.',
      enBody: 'Every study session brings tiny surprises, rare blooms, and weekly badges.',
      trTips: [
        '🎁 20 parçalık Sürpriz Kapsül’ü çevir, en sevdiğin 3 eşyayı bahçe vitrinine sabitle.',
        '🌷 Tamamladığın her görev +1 💧 damla verir; Nadir Çiçek Serası’nda 6 özel çiçek yetiştir.',
        '🏆 Haftalık mini görevleri bitirip profil rozetleri ve ekstra ödüller kazan.'
      ],
      enTips: [
        '🎁 Spin the 20-item Mystery Capsule and pin up to 3 favorites to your garden.',
        '🌷 Each finished task gives +1 💧 drop to grow 6 rare greenhouse flowers.',
        '🏆 Complete weekly mini missions for collectible badges and bonus rewards.'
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
        '☁️ Hesabına giriş yaptığında XP, görevler ve kombinlerin bulutta güvenle eşitlenir.',
        '🍵 Sosyal Bahçe’den @kullanıcıadı ile arkadaş ekle, çay/çiçek ikram et ve panosuna not bırak.',
        '🐾 Bir arkadaşını seçip “Birlikte çalış” diyerek aynı anda odaklanabilirsin.'
      ],
      enTips: [
        '☁️ Sign in to keep your XP, tasks, and outfits synced across devices.',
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
        '🎲 “Karar veremiyorum, seç!” tuşu senin yerine bugünün en kolay görevini seçer.',
        'ℹ️ Köşedeki “i” butonuna dokunarak bu rehberi istediğin zaman yeniden açabilirsin!'
      ],
      enTips: [
        '🔋 “Just 1 Thing” hides distractions and shows only one gentle task.',
        '🎲 “Can’t decide, pick!” chooses an easy starter task for you.',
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
  let stream = null, timer = null, videoEl = null, canvas = null, ctx = null;
  let faceDet = null, hasFaceApi = false;
  let baseNorm = null, baseSkin = 0, prevLum = null;
  let awaySec = 0, stillSec = 0, alertCooldown = 0, calSamples = [];
  let active = false, mode = 'both', sensitivity = 'balanced', thresholdSec = 15;
  let onState = null, onAlert = null, busy = false;

  const PRESETS = {
    relaxed:  { nccMin: 0.28, skinDrop: 0.30, stillMax: 0.9,  stillMult: 2.6 },
    balanced: { nccMin: 0.44, skinDrop: 0.42, stillMax: 1.25, stillMult: 2.0 },
    strict:   { nccMin: 0.58, skinDrop: 0.55, stillMax: 1.65, stillMult: 1.5 }
  };

  function extractFeatures() {
    if (!videoEl || !ctx || videoEl.readyState < 2) return null;
    ctx.drawImage(videoEl, 0, 0, 64, 48);
    const data = ctx.getImageData(0, 0, 64, 48).data;
    // Subject ROI: center-upper box x:[10..54] (44px), y:[4..42] (38px)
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
        // YCbCr skin-tone check (lighting-resilient)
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

  async function start(video, opts = {}) {
    stop();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return { ok: false, reason: 'unsupported' };
    }
    mode = opts.mode || 'both';
    sensitivity = opts.sensitivity || 'balanced';
    thresholdSec = Math.max(8, Number(opts.thresholdSec) || 15);
    onState = opts.onState || null;
    onAlert = opts.onAlert || null;
    videoEl = video;
    hasFaceApi = false;
    faceDet = null;
    if (typeof window.FaceDetector === 'function') {
      try { faceDet = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); hasFaceApi = true; } catch {}
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
        audio: false
      });
      videoEl.srcObject = stream;
      videoEl.muted = true;
      videoEl.playsInline = true;
      await videoEl.play();
      canvas = document.createElement('canvas');
      canvas.width = 64; canvas.height = 48;
      ctx = canvas.getContext('2d', { willReadFrequently: true });
      active = true;
      baseNorm = null; baseSkin = 0; prevLum = null;
      awaySec = 0; stillSec = 0; alertCooldown = 0; calSamples = [];
      if (onState) onState({ active: true, status: 'calibrating', confidence: 100, remaining: thresholdSec, engine: hasFaceApi ? 'face' : 'vision' });

      timer = setInterval(async () => {
        if (!active || busy) return;
        busy = true;
        try {
          const feat = extractFeatures();
          if (!feat) return;
          // 1. Multi-sample calibration (first 3 ticks = 1.5s)
          if (!baseNorm) {
            calSamples.push(feat);
            if (calSamples.length >= 3) {
              finalizeBaseline(calSamples);
              if (onState) onState({ active: true, status: 'watching', confidence: 100, remaining: thresholdSec, engine: hasFaceApi ? 'face' : 'vision' });
            }
            return;
          }

          const pr = PRESETS[sensitivity] || PRESETS.balanced;
          const corr = ncc(feat.norm, baseNorm);
          const skinRatio = baseSkin > 0.025 ? Math.min(1.5, feat.skin / baseSkin) : 1;
          const motion = meanAbsDiff(feat.lum, prevLum);
          prevLum = feat.lum;

          // Optional native FaceDetector boost
          let faceSeen = null;
          if (hasFaceApi && faceDet && videoEl.readyState >= 2) {
            try {
              const faces = await faceDet.detect(videoEl);
              faceSeen = faces && faces.length > 0;
            } catch { hasFaceApi = false; }
          }

          // Fuse signals: FaceDetector (when available) + contrast-invariant |NCC| + YCbCr skin retention
          const absCorr = Math.abs(corr);
          let presentScore = 0;
          if (faceSeen === true) {
            presentScore = 96;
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
          const isFrozen = !isAway && motion < pr.stillMax;

          if (alertCooldown > 0) alertCooldown = Math.max(0, alertCooldown - 0.5);

          if (isAway) {
            awaySec += 0.5;
            stillSec = Math.max(0, stillSec - 0.5);
          } else {
            awaySec = Math.max(0, awaySec - 1.5);
            if (mode === 'both' && isFrozen) stillSec += 0.5;
            else stillSec = Math.max(0, stillSec - 2);
          }

          const stillLimit = Math.max(18, Math.round(thresholdSec * pr.stillMult));
          const awayTriggered = awaySec >= thresholdSec;
          const stillTriggered = mode === 'both' && stillSec >= stillLimit;
          const remAway = Math.max(0, Math.ceil(thresholdSec - awaySec));
          const remStill = Math.max(0, Math.ceil(stillLimit - stillSec));

          if ((awayTriggered || stillTriggered) && alertCooldown === 0) {
            alertCooldown = Math.max(12, thresholdSec);
            const kind = awayTriggered ? 'away' : 'zoned';
            if (onAlert) onAlert(kind);
            if (onState) onState({ active: true, status: kind, confidence: presentScore, remaining: 0, engine: hasFaceApi ? 'face' : 'vision' });
          } else if (onState) {
            const st = isAway ? 'drifting' : (mode === 'both' && stillSec > stillLimit * 0.55 ? 'still' : 'watching');
            const rem = isAway ? remAway : remStill;
            onState({ active: true, status: st, confidence: presentScore, remaining: rem, engine: hasFaceApi ? 'face' : 'vision' });
          }
        } finally {
          busy = false;
        }
      }, 500);

      return { ok: true, engine: hasFaceApi ? 'face' : 'vision' };
    } catch (e) {
      stop();
      return { ok: false, reason: e?.name === 'NotAllowedError' ? 'denied' : 'error' };
    }
  }

  function recalibrate() {
    if (!active) return;
    baseNorm = null; calSamples = []; awaySec = 0; stillSec = 0; alertCooldown = 0;
    if (onState) onState({ active: true, status: 'calibrating', confidence: 100, remaining: thresholdSec, engine: hasFaceApi ? 'face' : 'vision' });
  }

  function setOptions(opts = {}) {
    if (opts.mode) mode = opts.mode;
    if (opts.sensitivity) sensitivity = opts.sensitivity;
    if (opts.thresholdSec) thresholdSec = Math.max(8, Number(opts.thresholdSec) || 15);
  }

  function stop() {
    active = false; busy = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (stream) { try { stream.getTracks().forEach(t => t.stop()); } catch {} stream = null; }
    if (videoEl) { try { videoEl.srcObject = null; } catch {} }
    baseNorm = null; prevLum = null; calSamples = []; awaySec = 0; stillSec = 0;
    if (onState) onState({ active: false, status: 'off', confidence: 0, remaining: thresholdSec });
  }

  function isActive() { return active; }
  return { start, stop, recalibrate, setOptions, isActive };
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
