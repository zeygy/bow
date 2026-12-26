// Fiyonk Bahçesi Smart Planner Engine (v2.6.5 — Release Candidate)
(function (global) {
  'use strict';

  const CATALOG = Object.freeze([
    { publisher: 'Apotemi', title: 'Apotemi Fonksiyonlar', track: 'AYT', subject: 'Matematik', type: 'fasikül', unit: 'Konu' },
    { publisher: 'Apotemi', title: 'Apotemi Trigonometri', track: 'AYT', subject: 'Matematik', type: 'fasikül', unit: 'Konu' },
    { publisher: 'Apotemi', title: 'Apotemi Analitik Geometri', track: 'AYT', subject: 'Geometri', type: 'fasikül', unit: 'Konu' },
    { publisher: 'Apotemi', title: 'Apotemi AYT Fizik', track: 'AYT', subject: 'Fizik', type: 'kitap', unit: 'Test' },
    { publisher: '3D', title: '3D TYT Matematik Soru Bankası', track: 'TYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: '3D', title: '3D AYT Matematik Soru Bankası', track: 'AYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: '3D', title: '3D AYT Matematik VDK', track: 'AYT', subject: 'Matematik', type: 'fasikül', unit: 'Sayfa' },
    { publisher: '345', title: '345 TYT Matematik Soru Bankası', track: 'TYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: '345', title: '345 AYT Matematik Soru Bankası', track: 'AYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: '345', title: '345 All Star TYT', track: 'TYT', subject: 'Genel', type: 'kitap', unit: 'Test' },
    { publisher: '345', title: '345 TYT Fen Bilimleri', track: 'TYT', subject: 'Fen', type: 'kitap', unit: 'Test' },
    { publisher: 'Orijinal', title: 'Orijinal TYT Matematik', track: 'TYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: 'Orijinal', title: 'Orijinal AYT Matematik', track: 'AYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: 'Orijinal', title: 'Orijinal Geometri', track: 'TYT', subject: 'Geometri', type: 'kitap', unit: 'Test' },
    { publisher: 'Barış', title: 'Barış Yayınları Matematik Fasikülü', track: 'AYT', subject: 'Matematik', type: 'fasikül', unit: 'Sayfa' },
    { publisher: 'Biyotik', title: 'Biyotik TYT Biyoloji', track: 'TYT', subject: 'Biyoloji', type: 'kitap', unit: 'Test' },
    { publisher: 'Biyotik', title: 'Biyotik AYT Biyoloji', track: 'AYT', subject: 'Biyoloji', type: 'kitap', unit: 'Test' },
    { publisher: 'Acil', title: 'Acil TYT Matematik', track: 'TYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: 'Acil', title: 'Acil Geometri İlacı', track: 'TYT', subject: 'Geometri', type: 'kitap', unit: 'Test' },
    { publisher: 'Bilgi Sarmal', title: 'Bilgi Sarmal TYT Branş Denemesi', track: 'TYT', subject: 'Genel', type: 'deneme', unit: 'Test' },
    { publisher: 'Bilgi Sarmal', title: 'Bilgi Sarmal AYT Matematik', track: 'AYT', subject: 'Matematik', type: 'kitap', unit: 'Test' },
    { publisher: 'Dr. Biyoloji', title: 'Dr. Biyoloji Kamp Kitabı', track: 'AYT', subject: 'Biyoloji', type: 'kitap', unit: 'Sayfa' },
    { publisher: 'Görkem Şahin', title: 'Görkem Şahin Kimya Defteri', track: 'AYT', subject: 'Kimya', type: 'fasikül', unit: 'Sayfa' }
  ]);

  const ROUTINE_TEMPLATES = Object.freeze([
    { id: 'tpl_para', cat: 'yks', icon: '📖', name: 'Paragraf', kind: 'Soru çözümü', goalMode: 'quantity', goalValue: 20, goalUnit: 'soru', mins: 25, freq: 'daily', slot: 'morning', note: '' },
    { id: 'tpl_prob', cat: 'yks', icon: '🧮', name: 'Problem', kind: 'Soru çözümü', goalMode: 'quantity', goalValue: 15, goalUnit: 'soru', mins: 25, freq: 'daily', slot: 'noon', note: '' },
    { id: 'tpl_err', cat: 'study', icon: '📝', name: 'Yanlış analizi', kind: 'Ders çalışma', goalMode: 'duration', goalValue: 15, goalUnit: 'dk', mins: 15, freq: 'daily', slot: 'evening', note: '' },
    { id: 'tpl_str', cat: 'sport', icon: '🩰', name: 'Esneme', kind: 'Esneme', goalMode: 'duration', goalValue: 15, goalUnit: 'dk', mins: 15, freq: 'daily', slot: 'evening', note: '' },
    { id: 'tpl_mus', cat: 'hobby', icon: '🎧', name: 'Müzik çalışması', kind: 'Müzik / Hobi', goalMode: 'duration', goalValue: 30, goalUnit: 'dk', mins: 30, freq: 'weekdays', slot: 'evening', note: '' },
    { id: 'tpl_read', cat: 'growth', icon: '📚', name: 'Kitap okuma', kind: 'Kitap okuma', goalMode: 'quantity', goalValue: 10, goalUnit: 'sayfa', mins: 20, freq: 'daily', slot: 'night', note: '' },
    { id: 'tpl_dance', cat: 'sport', icon: '💃', name: 'Dans', kind: 'Dans', goalMode: 'duration', goalValue: 30, goalUnit: 'dk', mins: 30, freq: 'mwf', slot: 'evening', note: '' },
    { id: 'tpl_walk', cat: 'sport', icon: '🌿', name: 'Yürüyüş', kind: 'Spor / Yürüyüş', goalMode: 'duration', goalValue: 25, goalUnit: 'dk', mins: 25, freq: 'daily', slot: 'noon', note: '' },
    { id: 'tpl_journal', cat: 'life', icon: '📓', name: 'Günlük yazma', kind: 'Diğer', goalMode: 'check', goalValue: 1, goalUnit: 'yapıldı', mins: 5, freq: 'daily', slot: 'night', note: '' },
    { id: 'tpl_morning', cat: 'night', icon: '🌅', name: 'Sabah toparlanma', kind: 'Diğer', goalMode: 'check', goalValue: 1, goalUnit: 'yapıldı', mins: 5, freq: 'daily', slot: 'morning', note: '' }
  ]);

  const TEMPLATE_CATEGORIES = Object.freeze([
    { id: 'all', tr: 'Tümü', en: 'All' },
    { id: 'yks', tr: '🎓 YKS', en: '🎓 YKS' },
    { id: 'study', tr: '📚 Ders çalışma', en: '📚 Study' },
    { id: 'growth', tr: '🌱 Kişisel gelişim', en: '🌱 Growth' },
    { id: 'sport', tr: '🩰 Spor ve hareket', en: '🩰 Movement' },
    { id: 'hobby', tr: '🎨 Hobiler', en: '🎨 Hobbies' },
    { id: 'life', tr: '🧹 Günlük yaşam', en: '🧹 Daily life' },
    { id: 'night', tr: '🌙 Sabah & gece', en: '🌙 AM / PM' },
    { id: 'custom', tr: '💗 Kendi şablonlarım', en: '💗 Mine' }
  ]);

  const DAY_ALIASES = [
    { re: /(?:^|[\s,])(?:pzt|pazartesi|monday|mon)(?:$|[\s,])/i, idx: 0 },
    { re: /(?:^|[\s,])(?:sal|salı|sali|tuesday|tue)(?:$|[\s,])/i, idx: 1 },
    { re: /(?:^|[\s,])(?:çrş|crs|çarşamba|carsamba|çar|wednesday|wed)(?:$|[\s,])/i, idx: 2 },
    { re: /(?:^|[\s,])(?:per|perşembe|persembe|thursday|thu)(?:$|[\s,])/i, idx: 3 },
    { re: /(?:^|[\s,])(?:cum|cuma|friday|fri)(?:$|[\s,])/i, idx: 4 },
    { re: /(?:^|[\s,])(?:cmt|cumartesi|saturday|sat)(?:$|[\s,])/i, idx: 5 },
    { re: /(?:^|[\s,])(?:paz|pazar|sunday|sun)(?:$|[\s,])/i, idx: 6 }
  ];

  function trFold(s) {
    return String(s || '')
      .toLocaleLowerCase('tr')
      .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
      .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c');
  }

  function matchCatalogBest(query, explicitTrack) {
    const q = trFold(query).trim();
    if (!q) return null;
    const tokens = q.split(/\s+/).filter(Boolean);
    let best = null, bestScore = 0;
    for (const item of CATALOG) {
      const titleF = trFold(item.title);
      const pubF = trFold(item.publisher);
      let score = 0;
      if (titleF.includes(q) || q.includes(titleF)) score += 10;
      for (const tok of tokens) {
        if (tok.length >= 2 && titleF.includes(tok)) score += 3;
        if (pubF === tok) score += 2;
      }
      if (explicitTrack) {
        if (item.track === explicitTrack) score += 6;
        else score -= 4;
      }
      if (score > bestScore) { bestScore = score; best = item; }
    }
    return bestScore >= 3 ? best : null;
  }

  function searchCatalog(query) {
    const q = trFold(query).trim();
    if (!q) return CATALOG.slice(0, 8);
    return CATALOG.filter(item =>
      trFold(item.title).includes(q) ||
      trFold(item.publisher).includes(q) ||
      trFold(item.subject).includes(q) ||
      trFold(item.track).includes(q)
    ).slice(0, 8);
  }

  function inferKindFromName(name) {
    const f = trFold(name);
    if (/(esneme|stretch|mobilite)/.test(f)) return 'Esneme';
    if (/(dans|dance|koreografi)/.test(f)) return 'Dans';
    if (/(calisthenics|barfiks|sinav|plank)/.test(f)) return 'Calisthenics';
    if (/(yuruyus|kosu|spor|gym|antrenman|pilates)/.test(f)) return 'Spor / Yürüyüş';
    if (/(piyano|gitar|muzik|sarki|cizim|hobi)/.test(f)) return 'Müzik / Hobi';
    if (/(paragraf|problem|soru|test|deneme|cozum)/.test(f)) return 'Soru çözümü';
    if (/(ingilizce|almanca|dil|kelime|vocab|german|english)/.test(f)) return 'Yabancı dil';
    if (/(kitap|oku|okuma|roman)/.test(f)) return 'Kitap okuma';
    if (/(matematik|fizik|kimya|biyoloji|geometri|tarih|felsefe|ayt|tyt|ydt|ders)/.test(f)) return 'Ders çalışma';
    return 'Diğer';
  }

  function inferSlotFromText(text) {
    const f = trFold(text);
    const exactMatch = f.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
    if (exactMatch) {
      return { slot: 'time', exactTime: String(exactMatch[1]).padStart(2, '0') + ':' + exactMatch[2] };
    }
    if (/(sabah|uyaninca|kahvalti)/.test(f)) return { slot: 'morning', exactTime: '' };
    if (/(ogleden|ogle|okuldan sonra)/.test(f)) return { slot: 'noon', exactTime: '' };
    if (/(gece|yatmadan|uyumadan)/.test(f)) return { slot: 'night', exactTime: '' };
    if (/(aksam|aksamlari)/.test(f)) return { slot: 'evening', exactTime: '' };
    return { slot: '', exactTime: '' };
  }

  function parseDaysFromText(text) {
    const f = trFold(text);
    if (/(hafta\s*sonu|hafta\s*sonlari|weekends?)/.test(f)) return [5, 6];
    if (/(hafta\s*ici|weekdays?)/.test(f)) return [0, 1, 2, 3, 4];
    if (/(her\s*gun|hergun|daily|every\s*day)/.test(f)) return [0, 1, 2, 3, 4, 5, 6];
    const found = [];
    for (const d of DAY_ALIASES) {
      if (d.re.test(f) && !found.includes(d.idx)) found.push(d.idx);
    }
    return found;
  }

  function estimateMinutesForGoal(goalMode, goalValue, goalUnit, fallbackMin) {
    const fb = Math.max(1, Number(fallbackMin) || 20);
    if (goalMode === 'check') return 5;
    if (goalMode === 'duration') return Math.max(1, Math.min(240, Number(goalValue) || fb));
    const u = trFold(goalUnit || '');
    const v = Math.max(1, Number(goalValue) || 1);
    if (u.includes('test')) return Math.min(180, Math.max(10, v * 15));
    if (u.includes('soru') || u.includes('paragraf') || u.includes('problem')) return Math.min(180, Math.max(5, Math.round(v * 1.5)));
    if (u.includes('sayfa') || u.includes('sf') || u.includes('syf')) return Math.min(180, Math.max(5, v * 3));
    if (u.includes('kelime')) return Math.min(90, Math.max(5, v * 1));
    return fb;
  }

  function splitCompoundInput(raw) {
    const txt = String(raw || '').trim();
    if (!txt) return [];
    const lines = txt.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const out = [];
    for (const ln of lines) {
      const parts = ln.split(/\s*(?:,|;|\bve\b|\band\b)\s*/i).map(s => s.trim()).filter(Boolean);
      if (parts.length > 1) {
        const allDayTokens = parts.every(pt => DAY_ALIASES.some(d => d.re.test(trFold(pt))) && pt.length <= 12);
        if (!allDayTokens) {
          parts.forEach(pt => out.push(pt));
          continue;
        }
      }
      out.push(ln);
    }
    return out;
  }

  function titleCaseTr(s) {
    if (!s) return s;
    return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  }

  function parseSingleSmart(raw, todayIso, prefs) {
    const p = prefs || {};
    const orig = String(raw || '').trim();
    let workStr = orig
      .replace(/\b(345|3d|4k)\b/gi, m => ' __BRAND_' + m.toUpperCase() + '__ ')
      .replace(/\b(bitirmek\s*istiyorum|istiyorum|lutfen|lütfen)\b/gi, ' ');

    const fOrig = trFold(workStr);
    const explicitTrack = /\bayt\b/.test(fOrig) ? 'AYT' : (/\btyt\b/.test(fOrig) ? 'TYT' : (/\bydt\b/.test(fOrig) ? 'YDT' : ''));

    let dateOffset = 0;
    if (/\byarin\b|\btomorrow\b/.test(fOrig)) dateOffset = 1;

    let daysSpan = null;
    const daysMatch = workStr.match(/(\d{1,3})\s*(?:gun|gün|gunde|günde|days?)\b/i);
    if (daysMatch) daysSpan = Math.max(1, Math.min(365, Number(daysMatch[1])));

    let rangeFirst = null, rangeLast = null;
    const rngMatch = workStr.match(/\b(\d{1,5})\s*[-–]\s*(\d{1,5})\b/);
    if (rngMatch) {
      const a = Number(rngMatch[1]), b = Number(rngMatch[2]);
      if (a > 0 && b >= a) { rangeFirst = a; rangeLast = b; }
    }

    let mins = null, qtyVal = null, qtyUnit = '', isQuestionGoal = false;
    const hrMatch = workStr.match(/(\d+(?:[.,]\d+)?)\s*(?:saat|sa\.?|hours?|hr)\b/i);
    if (hrMatch) mins = Math.max(5, Math.min(240, Math.round(parseFloat(hrMatch[1].replace(',', '.')) * 60)));

    const minMatch = workStr.match(/(\d{1,3})\s*(?:dk|dakika|min)\b/i);
    if (minMatch) mins = Math.max(1, Math.min(240, Number(minMatch[1])));

    const unitMatch = workStr.match(/(\d{1,5})\s*(sayfa|sf|syf|test|soru|paragraf|problem|konu|kelime|adet)\b/i);
    if (unitMatch) {
      qtyVal = Number(unitMatch[1]);
      const rawU = trFold(unitMatch[2]);
      if (rawU === 'sf' || rawU === 'syf' || rawU === 'sayfa') qtyUnit = 'sayfa';
      else if (rawU === 'test') qtyUnit = 'test';
      else if (rawU === 'soru' || rawU === 'paragraf' || rawU === 'problem') { qtyUnit = 'soru'; isQuestionGoal = true; }
      else if (rawU === 'konu') qtyUnit = 'konu';
      else qtyUnit = 'adet';
    }

    const weekDays = parseDaysFromText(workStr);
    const slotInfo = inferSlotFromText(workStr);
    const hasRepeat = weekDays.length > 0 || /\b(her\s*gun|hergun|hafta\s*ici|hafta\s*sonu|daily|weekly)\b/i.test(fOrig);
    const hasCatalogHit = !!matchCatalogBest(orig, explicitTrack);
    const isBookSignal =
      (rangeFirst !== null && rangeLast !== null) ||
      (qtyVal !== null && !isQuestionGoal && (daysSpan !== null || hasCatalogHit || /\b(sayfa|sf|syf|fasikul|fasikül|deneme)\b/i.test(fOrig))) ||
      (daysSpan !== null && hasCatalogHit);

    // Strip days/quantities/repeat markers carefully while keeping routine noun (paragraf, problem, dans...)
    let cleanName = workStr
      .replace(/(\d{1,3})\s*(?:gun|gün|gunde|günde|days?)\s*(?:boyunca|icinde|içinde)?/gi, ' ')
      .replace(/\b(\d{1,5})\s*[-–]\s*(\d{1,5})\b/g, ' ')
      .replace(/(\d+(?:[.,]\d+)?)\s*(?:saat|sa\.?|hours?|hr)\b/gi, ' ')
      .replace(/(\d{1,3})\s*(?:dk|dakika|min)\b/gi, ' ');

    if (isBookSignal) {
      cleanName = cleanName.replace(/(\d{1,5})\s*(sayfa|sf|syf|test|soru|konu|kelime|adet)\b/gi, ' ');
    } else {
      // For "Her gün 25 paragraf", drop "25" and "her gün" but keep "paragraf"!
      cleanName = cleanName.replace(/(\d{1,5})\s*(sayfa|sf|syf|test|soru|konu|kelime|adet)\b/gi, ' ');
      cleanName = cleanName.replace(/(\d{1,5})\s+(?=(?:paragraf|problem)\b)/gi, ' ');
    }

    cleanName = cleanName
      .replace(/(?:^|[\s,])(?:her\s*g[uü]n|herg[uü]n|hafta\s*i[cç]i|hafta\s*sonu|hafta\s*sonlar[iı]|her\s*sabah|her\s*ak[sş]am|sabahlar[iı]?|sabah|[oö][gğ]leden\s*sonra|[oö][gğ]le|ak[sş]amlar[iı]?|ak[sş]am|geceleri|gece|yar[iı]n|bug[uü]n|[cç]al[iı][sş]|yap|bitir)(?=$|[\s,])/gi, ' ')
      .replace(/(?:^|[\s,])(?:pazartesi|pzt|sal[iı]|sal|[cç]ar[sş]amba|[cç]r[sş]|crs|[cç]ar|per[sş]embe|per|cuma|cum|cumartesi|cmt|pazar|paz|monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat|sunday|sun)(?=$|[\s,])/gi, ' ')
      .replace(/(?:^|[\s,])(?:pazartesi|pzt|sal[iı]|sal|[cç]ar[sş]amba|[cç]r[sş]|crs|[cç]ar|per[sş]embe|per|cuma|cum|cumartesi|cmt|pazar|paz)(?=$|[\s,])/gi, ' ')
      .replace(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/g, ' ')
      .replace(/__BRAND_345__/g, '345')
      .replace(/__BRAND_3D__/g, '3D')
      .replace(/__BRAND_4K__/g, '4K')
      .replace(/\s+/g, ' ').trim();

    if (!cleanName) cleanName = orig;
    cleanName = titleCaseTr(cleanName);

    const catMatch = matchCatalogBest(cleanName, explicitTrack);

    if (isBookSignal) {
      const first = rangeFirst || 1;
      const last = rangeLast || qtyVal || 120;
      const span = daysSpan || Number(p.defaultBookDays) || 30;
      const unit = qtyUnit ? titleCaseTr(qtyUnit) : (catMatch ? catMatch.unit : 'Sayfa');
      const totalUnits = Math.max(1, last - first + 1);
      const perDay = Math.max(1, Math.ceil(totalUnits / span));
      const needsDays = daysSpan === null;
      const track = explicitTrack || (catMatch ? catMatch.track : 'TYT');
      return {
        kind: 'book',
        name: cleanName,
        track,
        subject: catMatch ? catMatch.subject : '',
        resourceType: catMatch ? catMatch.type : 'kitap',
        unit,
        first,
        last,
        days: span,
        perDay,
        needsDays,
        missingQuestion: needsDays ? (global.__fiyonkLang === 'en' ? 'How many days to finish?' : 'Kaç günde bitirmek istersin?') : '',
        summary: needsDays
          ? `${totalUnits} ${unit.toLowerCase()} · Süre seç`
          : `Günde ~${perDay} ${unit.toLowerCase()} · ${span} gün`
      };
    }

    if (hasRepeat || (mins !== null && dateOffset === 0 && !slotInfo.exactTime)) {
      const goalMode = qtyVal !== null ? 'quantity' : (mins !== null ? 'duration' : 'check');
      const goalValue = goalMode === 'quantity' ? qtyVal : (goalMode === 'duration' ? mins : 1);
      const goalUnit = goalMode === 'quantity' ? (qtyUnit || 'adet') : (goalMode === 'duration' ? 'dk' : 'yapıldı');
      const estMin = estimateMinutesForGoal(goalMode, goalValue, goalUnit, p.defaultRoutineMin || 15);
      const wk = weekDays.length ? weekDays : (p.defaultWeek || [0, 1, 2, 3, 4, 5, 6]);
      const indefinite = daysSpan === null;
      return {
        kind: 'routine',
        name: cleanName,
        routineKind: inferKindFromName(cleanName),
        goalMode,
        goalValue,
        goalUnit,
        mins: estMin,
        week: wk,
        indefinite,
        days: daysSpan || 30,
        slot: slotInfo.slot || (p.defaultSlot || ''),
        exactTime: slotInfo.exactTime || '',
        summary: goalMode === 'quantity'
          ? `${goalValue} ${goalUnit} · ${indefinite ? 'Süresiz' : daysSpan + ' gün'}`
          : goalMode === 'check'
            ? `Yapıldı · ${indefinite ? 'Süresiz' : daysSpan + ' gün'}`
            : `${estMin} dk · ${indefinite ? 'Süresiz' : daysSpan + ' gün'}`
      };
    }

    return {
      kind: 'task',
      name: cleanName,
      mins: mins || 25,
      dateOffset,
      slot: slotInfo.slot || '',
      exactTime: slotInfo.exactTime || '',
      summary: (dateOffset > 0 ? 'Yarın · ' : 'Bugün · ') + (slotInfo.exactTime ? slotInfo.exactTime + ' · ' : '') + (mins || 25) + ' dk'
    };
  }

  function parseSmartBatch(rawText, todayIso, prefs) {
    const parts = splitCompoundInput(rawText);
    return parts.map((src, idx) => ({ index: idx, raw: src, parsed: parseSingleSmart(src, todayIso, prefs) }));
  }

  function inferPreferences(planner, play, allProgress, days) {
    const plans = Array.isArray(planner?.plans) ? planner.plans : [];
    const books = plans.filter(p => p && p.book);
    const routines = plans.filter(p => p && !p.book);
    let defaultBookDays = 30;
    if (books.length) {
      const spans = books.map(b => {
        const a = Date.parse(b.begin), e = Date.parse(b.end);
        return (Number.isFinite(a) && Number.isFinite(e) && e >= a) ? Math.round((e - a) / 86400000) + 1 : 30;
      });
      defaultBookDays = Math.round(spans.reduce((s, x) => s + x, 0) / spans.length);
    }
    const rMins = routines.map(r => Number(r.last)).filter(n => n > 0 && n <= 240);
    const defaultRoutineMin = rMins.length ? Math.round(rMins.reduce((s, x) => s + x, 0) / rMins.length) : 15;
    const slotCounts = {};
    routines.forEach(r => { if (r.slot) slotCounts[r.slot] = (slotCounts[r.slot] || 0) + 1; });
    const defaultSlot = Object.entries(slotCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
    const notes = [];
    if (books.length >= 2) notes.push(`Kitaplarını genelde ~${defaultBookDays} güne dağıtıyorsun.`);
    if (rMins.length >= 2) notes.push(`Rutinlerin ortalama ${defaultRoutineMin} dk sürüyor.`);
    if (defaultSlot === 'evening') notes.push('Rutinlerini çoğunlukla akşam saatlerine koyuyorsun.');
    return { defaultBookDays, defaultRoutineMin, defaultSlot, defaultWeek: [0, 1, 2, 3, 4, 5, 6], notes };
  }

  global.GardenSmartPlanner = Object.freeze({
    version: '2.6.5',
    CATALOG,
    ROUTINE_TEMPLATES,
    TEMPLATE_CATEGORIES,
    searchCatalog,
    inferKindFromName,
    inferSlotFromText,
    parseDaysFromText,
    estimateMinutesForGoal,
    parseSingleSmart,
    parseSmartBatch,
    inferPreferences
  });
})(typeof window !== 'undefined' ? window : globalThis);
