// Live Squadron v0.8: pure calculations for the pilot file, distinctions, technical log and
// the void sync. No DOM: loaded by index.html and by node (web/dossier_test.mjs).
(function (g) {
  const SEV_FIND = { finding: 1, minor: 1, major: 1, critical: 1 };
  // v0.9.4 landing grades: from the sink rate at touchdown only (whole fpm), the same limits at every weight.
  // The same function is in grades.go and server/worker.js (testdata/landing_grades.json tests all three).
  const GRADES = ['NORMAL', 'FIRM', 'HARD', 'V.HARD'];
  const LDG_LIMITS = [
    { g: 'NORMAL', max: 360, range: 'up to 360 fpm', effect: 'no consequence' },
    { g: 'FIRM', max: 600, range: '361 – 600 fpm', effect: '5 firm landings: landing gear inspection, 1 day' },
    { g: 'HARD', max: 780, range: '601 – 780 fpm', effect: 'landing gear inspection, 1 day · 3 points' },
    { g: 'V.HARD', max: Infinity, range: 'over 780 fpm', effect: 'landing gear repair, 5 days · 6 points' },
  ];
  const LDG_EVENT = {
    'NORMAL': ['Normal landing', 'info', ''], 'FIRM': ['Firm landing', 'info', ''],
    'HARD': ['Heavy landing', 'minor', 'Landing gear inspection: 1 day out of service'],
    'V.HARD': ['Very heavy landing', 'major', 'Landing gear damage: 5 days out of service'],
  };
  const gradeOf = fpm => LDG_LIMITS.find(l => Math.round(fpm) <= l.max).g;
  const gradeOfTitle = t => /very (heavy|hard)/i.test(t) ? 'V.HARD' : /heavy|hard/i.test(t) ? 'HARD' : /firm/i.test(t) ? 'FIRM' : 'NORMAL';
  // the numbers of a landing: a local event { value, detail, tag } or a line of the squadron { v, d, g }
  function landingInfo(e) {
    if (!e) return null;
    const d = String(e.detail ?? e.d ?? ''), v = Number(e.value ?? e.v);
    const m = /(\d[\d,]*(?:\.\d+)?)\s*fpm/.exec(d), gm = /([\d.]+)\s*g\b/.exec(d.replace(/^.*?fpm/, ''));
    const fpm = Number.isFinite(v) && v > 0 ? Math.round(v) : m ? Math.round(Number(m[1].replace(/,/g, ''))) : null;
    const unknown = fpm === null && /^Sink rate not recorded/.test(d); // v0.9.6: no grade
    return { grade: unknown ? '—' : fpm !== null ? gradeOf(fpm) : gradeOfTitle(e.title ?? e.t ?? ''), fpm, g: gm ? Number(gm[1]) : null, bounced: /^Bounced/.test(d), tag: e.tag ?? (e.k ? e.g : '') ?? '' };
  }
  // a flight of My flights as it is shown: the landings with the grades of today (the file is not changed)
  // v0.9.7: riding the brakes, and the seat at engine shutdown of older programs, are only indications (as on the server)
  const SEAT_SHUTDOWN = /^Ejection seat ARMED at engine shutdown/;
  const oldSeat = f => { const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(f.recVersion || '')); return !m || Number(m[1]) * 1e4 + Number(m[2]) * 100 + Number(m[3]) < 907; };
  const uncounted = (f, e) => e.kind === 'ride' ? 'Indication only: not counted' : e.kind === 'seat' && SEAT_SHUTDOWN.test(e.title || '') && oldSeat(f) ? 'Not counted: programs before v0.9.7 could read the seat wrong at engine shutdown' : '';
  function regradeFlight(f) {
    if (!f || !Array.isArray(f.events) || !f.events.some(e => ['landing', 'ride', 'seat'].includes(e.kind))) return f;
    return { ...f, events: f.events.map(e => {
      const no = e.severity !== 'info' && uncounted(f, e);
      if (no) return { ...e, severity: 'info', consequence: no };
      if (e.kind !== 'landing') return e;
      const i = landingInfo(e); if (i.fpm === null) return e;
      const [title, severity, consequence] = LDG_EVENT[i.grade];
      return { ...e, title, severity, consequence };
    }) };
  }
  // the title of a landing in the lists: no grade when the sink rate is not known
  const landingTitle = e => { const i = landingInfo(e); return i.grade === '—' ? 'Landing' : `${i.grade} landing`; };
  // the words of v0.9.4 for the titles and reasons kept in the words of the older programs
  const words = t => String(t ?? '').replace(/(very )?(heavy)( landing)/gi, (_, v, h, l) => (v || '') + (h[0] === 'H' ? 'Hard' : 'hard') + l).replace(/Smooth landing/g, 'Normal landing');
  const HOURS = [100, 300, 500, 1000, 1500, 2000];
  const SAFETY_H = 100;

  const landingGrade = sum => {
    return sum && sum.ldg && sum.ldg.t ? landingInfo(sum.ldg).grade : null;
  };
  const events = f => (f.sum && Array.isArray(f.sum.ev) ? f.sum.ev : []);
  const findings = f => events(f).filter(e => SEV_FIND[e.s] && e.k !== 'landing' && e.k !== 'recorder');
  const excused = f => !!(f.voided_by || f.forgiven_by);
  const ownWO = f => !!f.lost && !excused(f);
  // a flight that breaks the Flying Safety run: a major/critical event or an own W/O
  const unsafe = f => !excused(f) && (ownWO(f) || findings(f).some(e => e.s === 'major' || e.s === 'critical'));
  const clean = f => !ownWO(f) && !events(f).some(e => SEV_FIND[e.s] && e.k !== 'recorder'); // v0.9.7: a hard landing is not clean
  // v0.9.7: the row of clean flights after each flight, one rule for the number and for the distinction: a sortie adds
  // one, and a flight that is not clean ends the row, also one that never left the ground
  const cleanRow = f => { let n = 0; return f.map(x => (n = !clean(x) ? 0 : Number(x.airborne_sec) > 0 ? n + 1 : n)); };
  const hrs = sec => (Number(sec) || 0) / 3600;
  // v1.0.0: the pilot's time of a flight is its Block Time; flights of older programs have only the time in the air.
  // Works for the flights of the server (block_sec) and of this PC (blockSec).
  const blockSec = f => Number(f.block_sec) || Number(f.blockSec) || Number(f.airborne_sec) || Number(f.airborneSec) || 0;
  const blockNight = f => Math.min(blockSec(f), Number(f.block_sec) || Number(f.blockSec) ? Number(f.block_night) || Number(f.blockNightSec) || 0 : Number(f.night_sec) || Number(f.nightSec) || 0);
  const r1 = x => Math.round(x * 10) / 10;

  function mine(flights, pilotId) {
    return (Array.isArray(flights) ? flights : []).filter(f => f && f.pilot_id === pilotId)
      .sort((a, b) => String(a.started).localeCompare(String(b.started)));
  }

  function pilotStats(flights, pilotId, flightTypes) {
    const f = mine(flights, pilotId);
    const s = { hours: 0, sorties: f.filter(x => Number(x.airborne_sec) > 0).length, dayH: 0, nightH: 0, landings: 0, nightLandings: 0, aar: 0, tfr: 0, tng: 0, ga: 0,
      last: f.length ? f[f.length - 1].started : null, byType: [], grades: {}, streak: 0, bestStreak: 0, wo: [], topSerials: [], recent: [] };
    GRADES.forEach(k => (s.grades[k] = 0));
    const byType = {}, bySerial = {};
    for (const x of f) {
      const h = hrs(blockSec(x)), n = hrs(blockNight(x));
      s.hours += h; s.nightH += n; s.dayH += h - n;
      s.landings += Number(x.landings) || 0; s.nightLandings += Number(x.night_ldg) || 0;
      if (x.aar) s.aar++;
      if (x.tfr) s.tfr++;
      s.tng += Number(x.tng) || 0; s.ga += Number(x.ga) || 0; // v0.9
      const gr = landingGrade(x.sum);
      if (gr in s.grades && (Number(x.landings) || 0) > 0) s.grades[gr]++;
      const t = x.flight_type || '—';
      byType[t] = (byType[t] || 0) + h;
      if (x.serial) bySerial[x.serial] = (bySerial[x.serial] || 0) + h;
      if (ownWO(x)) s.wo.push(x);
    }
    const row = cleanRow(f);
    s.streak = row[row.length - 1] || 0;
    s.bestStreak = Math.max(0, ...row);
    const order = Array.isArray(flightTypes) ? flightTypes : [];
    s.byType = Object.keys(byType).sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 1e9 : ia) - (ib < 0 ? 1e9 : ib) || byType[b] - byType[a];
    }).map(type => ({ type, hours: r1(byType[type]) }));
    s.topSerials = Object.keys(bySerial).map(k => ({ serial: Number(k), hours: r1(bySerial[k]) }))
      .sort((a, b) => b.hours - a.hours || a.serial - b.serial).slice(0, 5);
    s.recent = f.slice(-10).reverse();
    for (const k of ['hours', 'dayH', 'nightH']) s[k] = r1(s[k]);
    return s;
  }

  function distinctions(flights, pilotId) {
    const f = mine(flights, pilotId);
    const out = [];
    const at = (pred) => f.find(pred) || null;
    // hour patches: the flight on which the total reached the mark
    let tot = 0; const reached = {};
    for (const x of f) {
      tot += hrs(blockSec(x));
      for (const h of HOURS) if (!reached[h] && tot >= h - 1e-9) reached[h] = x;
    }
    HOURS.forEach((h, i) => {
      const x = reached[h] || null;
      out.push({ id: 'h' + h, kind: 'hours', label: `F-16 · ${h} flight hours`, level: i, hours: h, earned: !!x, date: x ? x.started : null, flightId: x ? x.id : null });
    });
    // v0.9.7: the firsts are back, with steps for sorties, night hours, AAR and clean flights. A ground abort
    // (no time in the air) is not a sortie.
    const sorties = f.filter(x => Number(x.airborne_sec) > 0);
    const add = (id, fam, label, tip, x, o) => out.push({ id, kind: 'milestone', fam, label, tip, earned: !!x, date: x ? x.started : null, flightId: x ? x.id : null, ...o });
    add('f_sortie', 'first', 'First sortie', 'The first flight with the squadron.', sorties[0]);
    add('f_night', 'first', 'First night landing', 'The first landing in the dark.', at(x => x.night_ldg));
    add('f_aar', 'first', 'First AAR', 'The first flight with air refueling.', at(x => x.aar));
    add('f_tfr', 'first', 'First TFR', 'The first flight with the terrain following radar engaged.', at(x => x.tfr));
    // only after it happened: nobody should fly for it
    const ej = at(x => ownWO(x) && x.sum && x.sum.lost && x.sum.lost.ej);
    if (ej) add('f_eject', 'eject', 'First ejection', 'The ejection seat saved the pilot. The aircraft is still written off.', ej);
    const steps = (fam, marks, label, tip, reach) => marks.forEach((n, i) => add(fam + n, fam, label(n), tip(n), reach(n), { level: i, mark: n }));
    steps('sorties', [50, 100, 250, 500], n => `${n} sorties`, n => `${n} flights with the squadron.`, n => sorties[n - 1]);
    const total = val => { let t = 0; const runs = sorties.map(x => [x, t += val(x)]); return n => (runs.find(([, v]) => v >= n - 1e-9) || [])[0]; };
    steps('night', [25, 50, 100], n => `${n} night hours`, n => `${n} flight hours in the dark.`, total(x => hrs(blockNight(x))));
    steps('aar', [10, 25, 50], n => `${n} AAR flights`, n => `${n} flights with air refueling.`, total(x => (x.aar ? 1 : 0)));
    const row = cleanRow(f);
    steps('clean', [10, 25, 50], n => `${n} clean in a row`, n => `${n} flights in a row without a finding, a hard landing or a W/O. A clean ground abort does not count and does not end the row.`, n => f[row.findIndex(v => v >= n)]);
    // Flying Safety: every 100 h without a major/critical event or an own W/O
    let run = 0, count = 0, last = null; const at100 = [];
    for (const x of f) {
      if (unsafe(x)) { run = 0; continue; }
      run += hrs(blockSec(x));
      if (run >= SAFETY_H - 1e-9) { count++; run -= SAFETY_H; last = x; at100.push(x.id); }
    }
    out.push({ id: 'safety', kind: 'safety', label: 'Flying Safety · 100 h', level: 0, earned: count > 0, count, date: last ? last.started : null, flightId: last ? last.id : null, flightIds: at100 });
    return out;
  }
  // what the Pilot file shows: of the steps only the highest one earned and the next one
  function shownDistinctions(ds) {
    const next = {}, best = {};
    for (const d of ds) if (d.mark) { if (d.earned) best[d.fam] = d.id; else if (!next[d.fam]) next[d.fam] = d.id; }
    return ds.filter(d => !d.mark || d.id === best[d.fam] || d.id === next[d.fam]);
  }
  // the distinctions a flight brought to the pilot who flew it
  const earnedIn = (flights, pilotId, flightId) => distinctions(flights, pilotId).filter(d => d.flightId === flightId || (d.flightIds || []).includes(flightId));

  // the findings that come back: in how many of the last 10 sorties (2 or more), the 3 most frequent
  function frequentFindings(flights, pilotId) {
    const f = mine(flights, pilotId).filter(x => Number(x.airborne_sec) > 0).slice(-10), n = {};
    for (const x of f) if (!excused(x)) for (const t of new Set(findings(x).map(e => words(e.t)))) n[t] = (n[t] || 0) + 1;
    return { of: f.length, list: Object.entries(n).filter(([t, c]) => t && c >= 2).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3).map(([title, count]) => ({ title, count })) };
  }
  // the newest remark in the last 3 flights of an aircraft, for the pilot who takes it next
  function lastRemark(flights, serial) {
    const f = (Array.isArray(flights) ? flights : []).filter(x => x && x.serial === serial).sort((a, b) => String(b.started).localeCompare(String(a.started))).slice(0, 3);
    const x = f.find(y => String(y.remarks || '').trim());
    return x ? { text: String(x.remarks).trim(), pilot: x.pilot, pilotId: x.pilot_id, date: x.started } : null;
  }

  // write-ups: "opened" rows (v0.8) closed by the "repaired" and "CND" rows, oldest first.
  // v0.9.2: a "CND" row closes one ("HUD (CND)"), "repaired: A, B" closes as many as it names, and a
  // REPEAT / RECURRING write-up (opened with its name) is closed by its own name first.
  const techLog = rows => techLogOpen(rows).log;
  function techLogOpen(rows) {
    const r = (Array.isArray(rows) ? rows : []).filter(m => m && /^Write-up (opened|repaired|CND)/.test(m.reason || ''))
      .slice().sort((a, b) => String(a.start).localeCompare(String(b.start)));
    const open = [], out = [], named = new Map();
    const close = (name, at, label) => {
      let i = open.findIndex(e => named.get(e) === name);
      if (i < 0) i = open.findIndex(e => !named.has(e));
      if (i < 0) i = open.length ? 0 : -1;
      if (i < 0) { out.push({ opened: null, closed: at, fault: label }); return; }
      const e = open.splice(i, 1)[0];
      e.closed = at; e.fault = label;
    };
    for (const m of r) {
      if (/^Write-up opened/.test(m.reason)) {
        const e = { opened: m.start, closed: null, fault: null };
        const x = /^Write-up opened · (?:REPEAT|RECURRING) · (.+)$/.exec(m.reason);
        if (x) named.set(e, x[1].trim());
        open.push(e); out.push(e); continue;
      }
      const cnd = /^Write-up CND[^:]*:\s*(.*?)(?:\s*·.*)?$/.exec(m.reason);
      if (cnd) { close(cnd[1] || null, m.start, (cnd[1] || 'Fault') + ' (CND)'); continue; }
      const names = m.reason.replace(/^Write-up repaired:\s*/, '').split(', ').map(x => x.trim()).filter(Boolean);
      if (!names.length) { close(null, m.start, null); continue; }
      for (const nm of names) close(nm, m.start, nm);
    }
    return { log: out.reverse(), openNames: open.map(e => named.get(e)).filter(Boolean) };
  }

  // own local flights the server voided (recorder error or CO) that this PC still shows as W/O
  function voidedOwnFlights(stateFlights, localFlights, squadronId) {
    if (!Array.isArray(stateFlights) || !Array.isArray(localFlights) || !squadronId) return [];
    const pre = squadronId + ':', srv = {};
    for (const s of stateFlights) if (s && s.voided_by && String(s.id).startsWith(pre)) srv[String(s.id).slice(pre.length)] = s;
    const out = [];
    for (const l of localFlights) {
      const s = l && srv[l.id];
      if (s && l.lost && !l.voided) out.push({ id: l.id, by: s.voided_by, reason: s.void_reason || '' });
    }
    return out;
  }


  // v0.9.1 landing and fuel trend: the pilot's last 20 landings (oldest first), averages of the last 10
  // and the trend against the 10 before (better / same / worse; a lower sink rate and more fuel are better)
  function landingTrend(flights, pilotId) {
    const own = (Array.isArray(flights) ? flights : []).filter(f => f && f.pilot_id === pilotId && !f.lost && f.sum)
      .sort((a, b) => String(a.started).localeCompare(String(b.started)));
    const pick = get => own.map(f => ({ id: f.id, started: f.started, v: get(f), grade: landingGrade(f.sum) })).filter(x => Number.isFinite(x.v) && x.v > 0).slice(-20);
    const avg = a => a.length ? a.reduce((s, x) => s + x.v, 0) / a.length : null;
    const trend = (pts, lowerBetter) => {
      const last = pts.slice(-10), prev = pts.slice(-20, -10);
      if (last.length < 3 || prev.length < 3) return { avg: avg(last), trend: null };
      const a = avg(last), b = avg(prev), d = (a - b) / b;
      return { avg: a, trend: Math.abs(d) < 0.1 ? 'same' : (d < 0) === lowerBetter ? 'better' : 'worse' };
    };
    const fpm = pick(f => f.sum.ldg && Number(f.sum.ldg.v)), fuel = pick(f => Number(f.sum.fu));
    return { fpm, fuel, fpmStat: trend(fpm, true), fuelStat: trend(fuel, false) };
  }

  // v0.9.3: the top of a trend chart: at least `min`, else the next `step` above the highest value
  // (an F-16 often lands with far more than 3000 lb: a fixed 0-3000 lb scale drew those bars all at full height)
  function trendScale(pts, min, step) {
    const top = Math.max(0, ...(Array.isArray(pts) ? pts : []).map(p => Number(p.v) || 0));
    return top <= min ? min : Math.ceil(top / step) * step;
  }

  // v0.9.1 phase flow chart: hours left to the phase per S/N, sorted, with the ideal line ("la diagonal")
  function phaseFlow(fleet, phaseH = 300) {
    const isPhase = it => it && (it.kind === 'phase' || it.kind === 'wait' || /^Phase inspection/.test(it.reason || ''));
    const line = (Array.isArray(fleet) ? fleet : []).filter(a => a && a.status !== 'lost' && !a.loan).map(a => {
      const inPhase = a.status === 'maint' && (a.maintItems || []).some(isPhase);
      return { serial: a.serial, left: inPhase ? 0 : Math.max(0, phaseH - (Number(a.hoursPhase) || 0)), state: inPhase ? 'phase' : a.status === 'maint' ? 'maint' : 'ok' };
    }).sort((x, y) => x.left - y.left);
    return line.map((x, i) => ({ ...x, ideal: (i + 0.5) / line.length * phaseH }));
  }

  // ---------- v0.9.4 ----------
  const PTS = { finding: 1, minor: 3, major: 6 };
  const REPORT_H = 48; // the report of a signed aircraft is accepted for 48 h (the server's limit)
  // a maintenance reason without the name of a fault that is still open
  const plainReason = t => words(t).replace(/^(Write-up opened · (?:REPEAT|RECURRING)) · .*$/, '$1').replace(/\b((?:REPEAT|RECURRING) write-up): [^)]*/, '$1');

  // the flight time of a flight: the longest of its aircraft; a sortie cut in two (BMS closed, back in) is added up
  function flightSec(rows) {
    const by = {};
    for (const f of rows) { const k = f.pilot_id + ':' + f.serial; by[k] = (by[k] || 0) + blockSec(f); }
    return Math.max(0, ...Object.values(by));
  }

  // v1.1.2: Near miss, indication only: two aircraft in the air closer than 500 ft that pass each other faster than 100 kt
  // (in formation the relative speed is low). tracks: [{ p: [{ A: seconds, lat, lon, alt, air, ok }] }]; about 1 sample a second, so
  // the place between two samples is worked out. Returns [{ a, b, A, ft, kt, lat, lon }], one for each pass.
  const NEAR = { ft: 500, kt: 100, again: 30, gap: 1.6 };
  function nearMisses(tracks) {
    const out = [], M = 364567, at = (p, i, A) => { const u = p[i], v = p[i + 1], f = (A - u.A) / (v.A - u.A), k = Math.cos(u.lat * Math.PI / 180); return { x: (u.lon + (v.lon - u.lon) * f) * M * k, y: (u.lat + (v.lat - u.lat) * f) * M, z: u.alt + (v.alt - u.alt) * f }; };
    const good = (u, v) => u.air && v.air && u.ok && v.ok && v.A > u.A && v.A - u.A <= NEAR.gap && [u, v].every(s => Number.isFinite(s.alt) && Number.isFinite(s.lat) && Number.isFinite(s.lon));
    for (let a = 0; a < tracks.length; a++) for (let b = a + 1; b < tracks.length; b++) {
      const P = tracks[a].p, Q = tracks[b].p; let i = 0, j = 0, best = null;
      const put = () => { if (best && best.kt > NEAR.kt) { // the speed at the closest moment: leaving a formation is not a near miss
        const l = out[out.length - 1]; if (l && l.a === a && l.b === b && best.A - l.A < NEAR.again) { if (best.ft < l.ft) out[out.length - 1] = best; } else out.push(best); } best = null; };
      while (i < P.length - 1 && j < Q.length - 1) {
        const A0 = Math.max(P[i].A, Q[j].A), A1 = Math.min(P[i + 1].A, Q[j + 1].A);
        if (A1 > A0 && good(P[i], P[i + 1]) && good(Q[j], Q[j + 1])) {
          // both move on a straight line here: the moment they are closest
          const d = A => { const u = at(P, i, A), v = at(Q, j, A), k = Math.cos(P[i].lat * Math.PI / 180) / Math.cos(Q[j].lat * Math.PI / 180); return { x: v.x * k - u.x, y: v.y - u.y, z: v.z - u.z }; };
          const s = d(A0), e = d(A1), T = A1 - A0, v = { x: (e.x - s.x) / T, y: (e.y - s.y) / T, z: (e.z - s.z) / T }, vv = v.x * v.x + v.y * v.y + v.z * v.z;
          const t = vv > 0 ? Math.max(0, Math.min(T, -(s.x * v.x + s.y * v.y + s.z * v.z) / vv)) : 0, ft = Math.hypot(s.x + v.x * t, s.y + v.y * t, s.z + v.z * t), kt = Math.sqrt(vv) / 1.68781;
          if (ft < NEAR.ft) { if (!best || ft < best.ft) { const f = (A0 + t - P[i].A) / (P[i + 1].A - P[i].A); best = { a, b, A: A0 + t, ft, kt, lat: P[i].lat + (P[i + 1].lat - P[i].lat) * f, lon: P[i].lon + (P[i + 1].lon - P[i].lon) * f }; } }
          else if (ft >= NEAR.ft) put();
        }
        if (P[i + 1].A <= Q[j + 1].A) i++; else j++;
      }
      put();
    }
    return out.sort((x, y) => x.A - y.A);
  }

  // v1.1.2: Mission: the flights that loaded the same .tac and were recorded at the same time (the same function as in the worker)
  function missions(rows) {
    const by = new Map();
    for (const f of rows) {
      if (!f.group_id) continue;
      const s = f.sum || {}, a = Date.parse(f.started), b = a + 1000 * (Number(s.du) || Number(s.bt) || Number(f.airborne_sec) || 0);
      if (!Number.isFinite(a)) continue;
      const g = by.get(f.group_id) || by.set(f.group_id, { id: f.group_id, a, b, tac: {} }).get(f.group_id);
      g.a = Math.min(g.a, a); g.b = Math.max(g.b, b); if (s.tc) g.tac[s.tc] = (g.tac[s.tc] || 0) + 1;
    }
    const out = [], open = {};
    for (const g of [...by.values()].sort((x, y) => x.a - y.a || (x.id < y.id ? -1 : 1))) {
      const tc = Object.keys(g.tac).sort((x, y) => g.tac[y] - g.tac[x] || (x < y ? -1 : 1))[0]; if (!tc) continue;
      const c = open[tc], both = c ? (Math.min(c.b, g.b) - Math.max(c.a, g.a)) / 1000 : 0;
      if (c && both > 0 && (both >= 300 || both >= Math.min(c.b - c.a, g.b - g.a) / 2000)) { c.groups.push(g.id); c.b = Math.max(c.b, g.b); } else out.push(open[tc] = { a: g.a, b: g.b, groups: [g.id] });
    }
    return out.filter(m => m.groups.length > 1);
  }

  // Debrief: the positions of one flight. d = the server's answer, flights = the flights of the state.
  function debrief(d, flights, nowMs) {
    const g = d.group, own = (Array.isArray(flights) ? flights : []).filter(f => f && f.group_id === g.id)
      .sort((a, b) => String(a.started).localeCompare(String(b.started)));
    const late = nowMs - Date.parse(g.created) >= REPORT_H * 36e5;
    const stateOf = f => f.voided_by ? 'voided' : f.lost ? 'wo' : f.sum && f.sum.ga ? 'ground' : f.sum && f.sum.air ? 'air' : 'normal';
    const positions = g.serials.map((serial, i) => {
      const m = d.members.find(x => x.serial === serial) || null;
      // v1.1.2: the reports of the pilot of this position, also with the aircraft he left on the ground before the spare;
      // and the reports of its aircraft by a pilot who is in no position any more
      const fl = own.filter(f => (m && f.pilot_id === m.pilotId) || (f.serial === serial && !d.members.some(x => x.pilotId === f.pilot_id)));
      const seen = new Set(), maint = [];
      for (const x of d.maint) {
        if (!(x.flightId && own.some(f => f.id === x.flightId) ? fl.some(f => f.id === x.flightId) : x.serial === serial) || x.kind === 'wait') continue;
        const reason = plainReason(x.reason), k = reason + x.start;
        if (!seen.has(k)) { seen.add(k); maint.push({ reason, start: x.start, until: x.until, active: Date.parse(x.until) > nowMs, log: /^Write-up/.test(reason) }); }
      }
      return {
        i, serial, pilot: fl.length ? fl[0].pilot : m ? m.pilot : null, pilotId: fl.length ? fl[0].pilot_id : m ? m.pilotId : null,
        state: fl.length ? stateOf(fl[fl.length - 1]) : m && (m.signed || m.done) ? (late ? 'noreport' : 'pending') : 'notflown',
        reports: fl.map(f => ({ flight: f, state: stateOf(f), landing: f.sum && f.sum.ldg ? landingInfo(f.sum.ldg) : null,
          landings: events(f).filter(e => e.k === 'landing').map(landingInfo), // v0.9.6: every landing, in the order they were flown
          fuel: Number(f.sum && f.sum.fu) || null,
          findings: events(f).filter(e => e.k !== 'landing').map(e => ({ title: words(e.t), detail: e.d || '', sev: e.s, kind: e.k, points: f.forgiven_by ? 0 : PTS[e.s] || 0 })),
          ldgPoints: events(f).filter(e => e.k === 'landing').reduce((a, e) => a + (PTS[e.s] || 0), 0), points: f.forgiven_by ? 0 : Number(f.points) || 0,
          lossPoints: ownWO(f) ? Math.max(0, (Number(f.points) || 0) - events(f).reduce((a, e) => a + (PTS[e.s] || 0), 0)) : 0 })),
        maint,
      };
    });
    const tacs = d.members.map(m => m.tac).filter(Boolean);
    const air = own.filter(f => f.airborne_sec > 0), uniq = k => [...new Set(air.map(f => f[k]).filter(Boolean))];
    return {
      type: g.flightType, date: own.length ? own[0].started : g.created, dep: uniq('dep'), arr: uniq('arr'),
      sec: flightSec(own), night: air.some(f => f.night), aar: air.some(f => f.aar), tfr: air.some(f => f.tfr),
      sameTac: tacs.length < 2 ? null : tacs.every(t => t === tacs[0]), positions,
      // the remarks: the flight lead's (#1) first
      remarks: positions.flatMap(p => p.reports.filter(r => r.flight.remarks).map(r => ({ lead: p.i === 0, pilot: r.flight.pilot, text: r.flight.remarks }))),
    };
  }

  // Availability: what is known for sure. Aircraft available now, back by their dates, near the phase.
  function forecast(fleet, nowMs, phaseH = 300, nearH = 15) {
    const a = (Array.isArray(fleet) ? fleet : []).filter(x => x && x.status !== 'lost');
    const back = h => a.filter(x => x.status === 'maint' && x.maintUntil && Date.parse(x.maintUntil) <= nowMs + h * 36e5).length;
    return { now: a.filter(x => x.status !== 'maint').length, h24: back(24), d7: back(168),
      near: a.filter(x => x.status !== 'maint').map(x => ({ serial: x.serial, left: Math.max(0, Math.round(phaseH - x.hoursPhase)) })).filter(x => x.left <= nearH).sort((x, y) => x.left - y.left || x.serial - y.serial) };
  }

  // The crew chief's note before the signature: up to 4 facts, the most important first. h = the aircraft history.
  // The name of a write-up that is still open is never in it.
  function crewNote(h, nowMs) {
    const out = [], c = h.components || {}, days = 14;
    const day = t => new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
    const worn = [['Brakes', c.brakes], ['Tires', c.tires]].filter(([, x]) => x && x.used >= 75);
    if (worn.length) out.push(worn.map(([n, x], i) => `${i ? n.toLowerCase() : n} ${Math.min(100, x.used)}% worn`).join(', ') + ': close to a change.');
    if (h.firmCount >= 3) out.push(`${h.firmCount} firm landings since the last landing gear inspection; at ${h.firmLimit || 5} it is inspected.`);
    const rows = Array.isArray(h.maintenance) ? h.maintenance : [], recent = t => nowMs - Date.parse(t) <= days * 864e5 && Date.parse(t) <= nowMs;
    const { log, openNames } = techLogOpen(rows);
    const done = log.filter(w => w.closed && w.fault && recent(w.closed) && !openNames.includes(w.fault.replace(/ \(CND\)$/, ''))).slice(0, 2);
    const hidden = (Number(h.writeUps) || 0) > openNames.length;
    if (hidden) { // a write-up is open and the server does not say which: it may be the same fault, so no names
      for (const cnd of [false, true]) {
        const l = done.filter(w => / \(CND\)$/.test(w.fault) === cnd).map(w => w.closed).sort();
        if (l.length) out.push(`${l.length} write-up${l.length > 1 ? 's' : ''} ${cnd ? 'could not be duplicated (CND), released' : 'repaired'}${l.length > 1 ? ', the last on' : ''} ${day(l[l.length - 1])}.`);
      }
    } else for (const w of done) {
      const cnd = / \(CND\)$/.test(w.fault), name = w.fault.replace(/ \(CND\)$/, '');
      const again = rows.some(m => m.start === w.opened && /^Write-up opened · (REPEAT|RECURRING)/.test(m.reason || ''));
      out.push(cnd ? `${name} write-up: could not duplicate (CND), released ${day(w.closed)}. It may come back.` : `${name} repaired ${day(w.closed)}${again ? ', after it had come back once' : ''}.`);
    }
    const job = rows.find(m => !m.active && !/^Write-up/.test(m.reason || '') && m.kind !== 'wait' && m.until > m.start && recent(m.until));
    if (job) out.push(`${plainReason(job.reason).replace(/ · (part from|closed).*$/, '')}: done ${day(job.until)}.`);
    const left = Math.max(0, Math.round(300 - h.hoursPhase));
    const tail = [left <= 30 ? `Phase inspection in ${left} h.` : '', h.at ? `The aircraft is at ${h.at}, not at the home base.` : ''].filter(Boolean).join(' ');
    const lines = tail ? [...out.slice(0, 3), tail] : out.slice(0, 4);
    return lines.length ? lines : ['Nothing to report.'];
  }

  // the W/Os of the squadron, newest first (voided ones are not losses)
  const losses = flights => (Array.isArray(flights) ? flights : []).filter(ownWO).sort((a, b) => String(b.started).localeCompare(String(a.started)));

  // ---------- the flight data of the viewer (Black Box and Last 60 s) ----------
  // { t: seconds on the axis, game: BMS seconds (going on after midnight), s: { alt, agl, kias, ... } }; a value not known = NaN,
  // a series the trace does not have = null
  const COLS = { gs: 'gs_kt', lat: 'lat', lon: 'lon', alt: 'alt', agl: 'agl', kias: 'kias', vs: 'vs_fpm_down', g: 'g', aoa: 'alpha', pitch: 'pitch', roll: 'roll', rpm: 'rpm', gear: 'gear', ground: 'onground', fuel: 'fuel', x: 'x', y: 'y', hdg: 'hdg', frozen: 'frozen', ab: 'ab' };
  function parseTrace(csv) {
    const lines = String(csv || '').split('\n').filter(Boolean), head = (lines.shift() || '').trim().split(',');
    const at = k => head.indexOf(k), it = at('t'), ig = at('game');
    const out = { t: [], game: [], cut: [], s: {} }; // cut[i]: no samples for more than 3 s before sample i (a pause or a gap)
    if (it < 0 || ig < 0) return out;
    const cols = Object.entries(COLS).map(([k, c]) => [k, at(c)]);
    for (const [k, i] of cols) out.s[k] = i < 0 ? null : [];
    let lastT = null, day = 0, lastG = null;
    for (const l of lines) {
      const r = l.split(','), t = Number(r[it]); let g = Number(r[ig]);
      if (r.length < head.length || !Number.isFinite(t) || !Number.isFinite(g) || (lastT !== null && t <= lastT)) continue;
      if (lastG !== null && g + day < lastG - 43200) day += 86400; // midnight
      g += day; lastG = g;
      // a pause (no samples) does not stretch the axis
      out.cut.push(lastT !== null && t - lastT > 3);
      out.t.push(lastT === null ? 0 : out.t[out.t.length - 1] + (t - lastT > 3 ? 1 : t - lastT)); lastT = t;
      out.game.push(g);
      for (const [k, i] of cols) if (i >= 0) { let v = r[i] === '' ? NaN : Number(r[i]); if (k === 'vs') v = -v || 0; if (k === 'agl' && v < 0) v = NaN; out.s[k].push(v); }
    }
    return out;
  }
  // the rows of the last 60 s (see lastMinHTML): the same shape
  function lastMinData(m0) {
    const K = ['alt', 'kias', 'vs', 'g', 'aoa', 'pitch', 'roll', 'rpm', 'gear', 'ground', 'fuel', 'frozen', 'agl'];
    const m = (Array.isArray(m0) ? m0 : []).filter(Array.isArray), out = { t: m.map(r => Number(r[0]) || 0), game: null, s: {} };
    K.forEach((k, i) => { out.s[k] = m.map(r => { const v = r.length > i + 1 ? Number(r[i + 1]) : NaN; return k === 'agl' ? (v >= 0 ? v : NaN) : v || 0; }); });
    if (!out.s.agl.some(v => v >= 0)) out.s.agl = null;
    return out;
  }
  // the sample nearest to time t (the axis is sorted)
  function nearest(ts, t) {
    let a = 0, b = ts.length - 1;
    if (b < 0) return -1;
    while (b - a > 1) { const m = (a + b) >> 1; if (ts[m] <= t) a = m; else b = m; }
    return Math.abs(ts[a] - t) <= Math.abs(ts[b] - t) ? a : b;
  }
  // the sample of an event (its time is a whole BMS second): a landing at the moment the wheels touch
  function eventIndex(d, e) {
    const G = d.game; if (!G || !G.length) return -1;
    const last = G[G.length - 1]; let g = Number(e.gameTime); if (!(g >= 0)) return -1;
    while (g < G[0] - 5 && g + 86400 <= last + 60) g += 86400;
    if (g < G[0] - 5 || g > last + 60) return -1;
    let i = G.findIndex(x => x >= g); if (i < 0) i = G.length - 1;
    if (e.kind === 'landing' && d.s.ground) for (let j = Math.max(1, i - 30); j < G.length && G[j] <= g + 1; j++) if (d.s.ground[j] && !d.s.ground[j - 1] && G[j] >= g - 1) return j;
    return i;
  }
  // the moment the Black Box shows for an event: the peak of an over-G or an overspeed (the event is written when it
  // ends), and the last sample in the air of a landing (v0.9.7)
  function eventMoment(d, e) {
    const i = eventIndex(d, e), k = { overg: 'g', gearspeed: 'kias', tirespeed: 'kias' }[e.kind], v = k && d.s[k]; if (i < 0) return i;
    if (e.kind === 'landing' && d.s.ground) { let j = i; while (j > 0 && d.s.ground[j]) j--; return d.s.ground[j] || d.t[i] - d.t[j] > 3 ? i : j; }
    if (!v) return i;
    const sign = Number(e.value) < 0 ? -1 : 1; let b = i;
    for (let j = i; j >= 0 && d.t[j] >= d.t[i] - 15; j--) if (Number.isFinite(v[j]) && !(sign * v[j] <= sign * v[b])) b = j;
    return b;
  }
  // v0.9.8: "Approach & Landing" of every landing of a trace. BMS gives no runway data, so the reference is the
  // touchdown point, and the runway line is the line of the landing roll. x / y of the trace: feet north / east.
  // Per landing: the last ~10 NM before the touchdown (distance along the runway line, height above the
  // touchdown point, lateral offset, AOA; only while on final, within a wedge around the runway line), the touchdown card, the roll to 30 kt and where braking began.
  const NM = 6076.12, APPR_NM = 10;
  const COS30 = Math.cos(30 * Math.PI / 180);
  function approaches(d) {
    const S = d.s, t = d.t, n = t.length, out = [];
    if (!n || !S.ground || !S.x || !S.y || !S.alt) return out;
    const spd = i => Number.isFinite(S.gs && S.gs[i]) ? S.gs[i] : S.kias ? S.kias[i] : NaN;
    for (let i = 1; i < n; i++) {
      if (!(S.ground[i] && !S.ground[i - 1]) || !(spd(i) > 60)) continue; // wheels on the ground at flying speed
      let air = i - 1; while (air > 0 && !S.ground[air - 1]) air--;
      if (t[i] - t[air] < 10) continue; // a hop after a bounce is not a new landing
      // the landing roll: until 30 kt, over the hops of a bounce, up to a take-off (10 s in the air) or the end
      let j = i;
      while (j + 1 < n && spd(j) >= 30) {
        if (!S.ground[j + 1]) { let k = j + 1; while (k + 1 < n && !S.ground[k + 1]) k++; if (t[k] - t[j + 1] >= 10 || k + 1 >= n) break; }
        j++;
      }
      const stop = spd(j) < 30 ? j : -1;
      // the runway line: from the touchdown to where the roll passes 60 kt (at least 300 ft), else the heading
      let k = i; while (k < j && spd(k) >= 60) k++;
      let ux = S.x[k] - S.x[i], uy = S.y[k] - S.y[i], L = Math.hypot(ux, uy);
      if (!(L >= 300)) { const h = (S.hdg ? S.hdg[i] : NaN) * Math.PI / 180; if (!Number.isFinite(h)) continue; ux = Math.cos(h); uy = Math.sin(h); L = 1; }
      ux /= L; uy /= L;
      const x0 = S.x[i], y0 = S.y[i], a0 = S.alt[i];
      const along = q => (S.x[q] - x0) * ux + (S.y[q] - y0) * uy;
      const side = q => (S.y[q] - y0) * ux - (S.x[q] - x0) * uy; // + right of the runway line, seen from the approach
      // the approach: back in time while in the air, up to 10 NM out (or the take-off / a former landing)
      const prof = [];
      for (let q = i - 1; q >= 0 && !S.ground[q]; q--) {
        const dist = -along(q) / NM;
        if (dist > APPR_NM) break;
        if (dist < -0.5) continue;
        const lat = side(q);
        if (Math.abs(lat) > 3000 + Math.max(0, dist) * NM * 0.5) break; // not on final any more: turning in from the side
        // not on final any more: the track points more than 30° away from the runway (the base turn of an overhead)
        const r = nearest(t, t[q] + 2); if (r > q) { const dx = S.x[r] - S.x[q], dy = S.y[r] - S.y[q], m = Math.hypot(dx, dy); if (m > 50 && (dx * ux + dy * uy) / m < COS30) break; }
        prof.unshift({ i: q, nm: dist, h: S.alt[q] - a0, lat, aoa: S.aoa ? S.aoa[q] : NaN, kias: S.kias ? S.kias[q] : NaN });
      }
      // the touchdown card
      let gMax = NaN; for (let q = Math.max(0, i - 2); q < Math.min(n, i + 12) && t[q] <= t[i] + 1; q++) if (Number.isFinite(S.g && S.g[q]) && !(S.g[q] <= gMax)) gMax = S.g[q];
      const at = (k, q = i - 1) => S[k] && Number.isFinite(S[k][q]) ? S[k][q] : NaN; // the last sample in the air
      let sink = NaN; if (S.vs) for (let q = i - 1; q >= 0 && t[i] - t[q] <= 0.6; q--) if (Number.isFinite(S.vs[q]) && !(-S.vs[q] <= sink)) sink = -S.vs[q];
      // braking: the first second after the nose came down (pitch below 3°) that the speed drops by 3 kt or more.
      // With the nose up the aircraft slows down by itself (aerobraking): that is not the brakes.
      let brake = -1;
      const noseDown = q => !S.pitch || !Number.isFinite(S.pitch[q]) || S.pitch[q] < 3;
      for (let q = i; q < j && brake < 0; q++) { const r = nearest(t, t[q] + 1); if (noseDown(q) && r > q && r <= j && spd(q) - spd(r) >= 3) brake = q; }
      out.push({ i, prof, hdg: (Math.atan2(uy, ux) * 180 / Math.PI + 360) % 360,
        td: { fpm: Number.isFinite(sink) ? Math.max(0, Math.round(sink)) : NaN, g: gMax, pitch: at('pitch'), roll: at('roll'), aoa: at('aoa'), kias: at('kias') },
        rollFt: stop >= 0 ? Math.round(along(stop)) : NaN, brakeFt: brake >= 0 ? Math.round(along(brake)) : NaN });
      i = j;
    }
    return out;
  }
  // the measure that explains an event ('' = keep the one on the screen)
  const MEASURE = { overg: 'g', limit_g: 'g', limit_l: 'vs', landing: 'vs', parkbrake_landing: 'kias', fuel: 'fuel', fuelout: 'fuel', takeoff: 'kias', taxi: 'kias', ride: 'kias', brakes: 'kias', parkbrake: 'kias', gearspeed: 'kias', tirespeed: 'kias', abort: 'kias',
    groundhit: 'kias', crash: 'vs', eject: 'vs', combat: 'vs', tail: 'aoa', ftit: 'rpm', epu_air: 'rpm', flameout: 'rpm', airstart: 'rpm', shutdown: 'rpm', shutdown_avionics: 'rpm', engine_on: 'rpm', seat: 'rpm', preflight: 'rpm' };
  const eventMeasure = kind => MEASURE[kind] || '';

  // ---------- v1.1.0: Limits and What it cost (Black Box, Flight replay, shared page) ----------
  // The words of an event of any age: W/O instead of destroyed / lost (was in app.js)
  const wo = t => words(t).replace(/Aircraft (destroyed|lost)/g, 'Aircraft W/O').replace(/was destroyed/g, 'was written off')
    .replace(/Aircraft W\/O: written off, no replacement/g, 'Aircraft W/O (written off): no replacement').replace(/counts as destroyed/g, 'counts as W/O');
  // The limits of the recorder (recorder.go; dossier_test.mjs checks that the numbers are the same)
  const LIM = { g: 9, gGear: 4, gNeg: -3, gearKias: 300, tireKt: 225, fuel: [1000, 800, 600], aoa: [11, 13] };
  // may the values between sample i and the next one be drawn as a straight line? Not over frozen data, and not over a
  // gap: no samples for a while although the BMS clock went on (in a pause it stands still). The samples are taken on the
  // clock of the PC, so a BMS clock that only runs faster (time acceleration) is not a gap.
  const isGap = (d, i) => !!(d.cut && d.cut[i + 1]) && !!d.game && d.game[i + 1] - d.game[i] > 3;
  function canBlend(d, i) {
    if (!(i + 1 < d.t.length)) return false;
    if (d.s.frozen && (d.s.frozen[i] || d.s.frozen[i + 1])) return false;
    return !isGap(d, i);
  }
  const has = (d, k, i) => !!d.s[k] && Number.isFinite(d.s[k][i]);
  // the values at the part f (0-1) of the way from sample i to the next: G, speed, AOA, fuel and rpm in between; gear,
  // afterburner, ground and frozen are the ones of the sample. null = the trace does not have it.
  function limitsAt(d, i, f = 0) {
    const n = d.t.length; if (!n) return null;
    i = Math.max(0, Math.min(n - 1, i));
    const ok = f > 0 && canBlend(d, i), frozen = !!(d.s.frozen && d.s.frozen[i]);
    const num = k => !has(d, k, i) ? null : ok && has(d, k, i + 1) ? d.s[k][i] + (d.s[k][i + 1] - d.s[k][i]) * f : d.s[k][i];
    const gear = has(d, 'gear', i) ? d.s.gear[i] : 0;
    let ab = null, abSec = 0;
    if (has(d, 'ab', i)) {
      ab = !!d.s.ab[i];
      // back to where it was lit: only a gap or a pause ends the row, frozen data do not
      if (ab) { let j = i; while (j > 0 && !(d.cut && d.cut[j]) && (d.s.ab[j - 1] || (d.s.frozen && d.s.frozen[j - 1]))) j--; while (!d.s.ab[j]) j++; abSec = d.t[i] - d.t[j] + (ok ? (d.t[i + 1] - d.t[i]) * f : 0); }
    }
    if (d.fuelTop === undefined) d.fuelTop = d.s.fuel ? d.s.fuel.reduce((a, v) => (v > a ? v : a), 0) : 0;
    return { ground: !!(d.s.ground && d.s.ground[i]), gearDown: gear > 0.5, gearOut: gear > 0.1, frozen, gap: !frozen && f > 0.02 && i + 1 < n && isGap(d, i),
      g: num('g'), rpm: num('rpm'), ab, abSec, fuel: num('fuel'), fuelTop: d.fuelTop, kias: num('kias'), aoa: num('aoa'), gs: num('gs') };
  }
  // what the panel shows: one line per limit that matters now. pct / marks / band: % of the bar.
  function limitLines(x) {
    if (!x) return [];
    const out = [], pc = (v, top) => Math.max(0, Math.min(100, v / top * 100)), th = v => Math.round(v).toLocaleString('en-US');
    const over = (v, lim, unit, dg) => { const o = v - lim, t = o.toFixed(dg); return o > 0 ? (Number(t) > 0 ? ` · ${t} ${unit} over` : ' · just over') : ''; };
    const speed = (k, label, v, lim, unit, top, more) => out.push({ k, label, pct: pc(v, top), marks: [[pc(lim, top), 'lim']], val: `${Math.round(v)} ${unit}`, cls: v > lim ? 'bad' : 'ok', note: `limit ${lim} ${unit}${more}${over(v, lim, unit, 0)}` });
    if (x.ground) {
      if (x.gs !== null) speed('tire', 'Tire speed', x.gs, LIM.tireKt, 'kt', 250, '');
    } else {
      if (x.g !== null) {
        const neg = x.g < 0, lim = neg ? LIM.gNeg : x.gearDown ? LIM.gGear : LIM.g, a = Math.abs(x.g), l = Math.abs(lim), top = x.gearDown || neg ? 6 : 10;
        out.push({ k: 'load', label: 'Load', pct: pc(a, top), marks: [[pc(l, top), 'lim']], val: `${(Math.round(x.g * 10) / 10 || 0).toFixed(1)} g`, cls: a > l ? 'bad' : 'ok', note: `limit ${lim.toFixed(1)} g${!neg && x.gearDown ? ', gear down' : ''}${over(a, l, 'g', 1)}` });
      }
      if (x.gearOut) {
        if (x.kias !== null) speed('speed', 'Speed', x.kias, LIM.gearKias, 'KIAS', 350, ', gear down');
        if (x.aoa !== null) { const inside = x.aoa >= LIM.aoa[0] && x.aoa <= LIM.aoa[1]; out.push({ k: 'aoa', label: 'AOA', pct: pc(x.aoa, 20), marks: [], band: LIM.aoa.map(v => pc(v, 20)), val: `${(Math.round(x.aoa * 10) / 10 || 0).toFixed(1)}°`, cls: inside ? 'ok' : 'none', note: `approach ${LIM.aoa[0]} – ${LIM.aoa[1]}°` }); }
      } else if (x.rpm !== null) out.push({ k: 'engine', label: 'Engine', pct: pc(x.rpm, 100), marks: [], val: `${Math.round(x.rpm)}%`, ab: !!x.ab, cls: 'ok', note: x.ab === null ? 'rpm' : x.ab ? `afterburner on for ${Math.max(1, Math.round(x.abSec))} s` : 'afterburner off' });
    }
    if (x.fuel !== null) {
      const [nr, mi, em] = LIM.fuel, top = Math.max(8000, Math.ceil(x.fuelTop / 1000) * 1000), v = x.fuel, r = Math.round(v);
      out.push({ k: 'fuel', label: 'Fuel', pct: pc(v, top), marks: [[pc(nr, top), 'f0'], [pc(mi, top), 'f1'], [pc(em, top), 'f2']], val: `${th(v)} lb`, cls: v < em ? 'bad' : v < mi ? 'orange' : v < nr ? 'amber' : 'ok',
        note: v < em ? `below Emergency (${th(em)} lb)` : v < mi ? `below Minimum (${th(mi)} lb)` : v < nr ? `below Normal Recovery (${th(nr)} lb)` : `${th(r - nr)} lb above Normal Recovery` });
    }
    return out;
  }
  // What an event cost: { head, detail, text, points, note } or null when it does not count (information, indications, a
  // voided W/O). f: { serial, forgiven, voided, lostKind, ejected, notLast: another event of this flight has the points of the loss }
  const WO_KINDS = ['crash', 'eject', 'combat'];
  const LOSS_PTS = { eject: 15, killed: 20 }; // as the server (LOSS_POINTS_*)
  function costOf(e, f = {}) {
    if (!SEV_FIND[e.severity] || e.kind === 'recorder') return null;
    const loss = WO_KINDS.includes(e.kind); if (loss && f.voided) return null;
    const combat = f.lostKind === 'combat' || e.kind === 'combat';
    const title = e.kind === 'landing' ? landingTitle(e) : wo(e.title), detail = wo(e.detail || ''), m = /^Peak ([^,]{1,16}), (limit [^,]{1,16})$/.exec(detail);
    const text = wo(e.consequence || '').replace(/^Finding on the pilot record(; )?/, '').replace(/^\d+ penalty points?( on the pilot record)?(; )?/, '').replace(/^—$/, '');
    const points = f.forgiven ? 0 : loss ? (combat || f.notLast ? 0 : f.ejected ? LOSS_PTS.eject : LOSS_PTS.killed) : PTS[e.severity] || 0;
    return { head: m ? `${title} · ${m[1]}, ${m[2]}` : title, detail: m ? '' : detail, text: text || 'On the record of the pilot. No work on the aircraft.', points, loss,
      note: f.forgiven ? 'forgiven: no points' : loss && combat ? 'lost in combat: no points' : loss && f.notLast ? 'counted with the W/O' : `${points} penalty point${points === 1 ? '' : 's'}`, serial: f.serial || null };
  }
  // the costs of the events of one flight. An ejection and the W/O after it are one loss: its points are on the last one only
  function costsOf(list, f) {
    let last = -1; list.forEach((e, i) => { if (WO_KINDS.includes(e.kind) && SEV_FIND[e.severity]) last = i; });
    return list.map((e, i) => costOf(e, { ...f, notLast: i !== last }));
  }
  // What it cost at the time T of the replay: the last event that counts and the others of the same moment (within 1 s: the
  // fuel is judged at the landing), at most 3, until the next one or until the time goes back before it. pin: the event he
  // clicked, it comes first. list: { at, cost }, in time order.
  function cardAt(list, T, pin) {
    const on = list.filter(e => e.cost && e.at <= T + 1e-6), last = on[on.length - 1];
    const now = last ? on.filter(e => last.at - e.at <= 1) : [];
    return now.includes(pin) ? [pin, ...now.filter(e => e !== pin).slice(-2)] : now.slice(-3);
  }
  // the events of a Mishap Report in time order, also over midnight: everything happened in the hours before the loss.
  // Those without a time come first.
  function mishapOrder(list, lostGame) {
    const known = list.map(e => e.gameTime).filter(g => g > 0), loss = list.filter(e => WO_KINDS.includes(e.kind) && e.gameTime > 0).pop();
    const end = lostGame > 0 ? lostGame : loss ? loss.gameTime : Math.max(0, ...known);
    const key = g => !(g > 0) ? -1e9 : g > end + 3600 ? g - 86400 : g < end - 82800 ? g + 86400 : g; // the second: the wreck hit the ground just after midnight
    return list.map((e, i) => ({ e, i, k: key(e.gameTime) })).sort((a, b) => a.k - b.k || a.i - b.i).map(x => x.e);
  }
  // the events of a flight as the Black Box, the replay and the shared page show them. x: a flight of the squadron
  function flightEvents(x) {
    const sum = x.sum || {}, f = { serial: x.serial, forgiven: !!x.forgiven_by, voided: !!x.voided_by, lostKind: x.lost_kind, ejected: !!(sum.lost && sum.lost.ej) };
    const raw = Array.isArray(sum.ev) ? sum.ev : [], costs = costsOf(raw.map(e => ({ kind: e.k, severity: e.s, title: e.t, detail: e.d, consequence: e.c, value: e.v })), f);
    const ev = raw.map((e, i) => {
      const o = { kind: e.k, severity: e.s, gameTime: Number.isInteger(e.gt) ? e.gt : -1, title: e.k === 'landing' ? landingTitle(e) : wo(e.t), detail: wo(e.d || ''), value: e.v };
      if (e.k === 'overg') { const m = /^Peak (-?[\d.]+)/.exec(e.d || ''); if (m) o.value = Number(m[1]); }
      o.cost = costs[i];
      return o;
    });
    if (Number.isInteger(sum.tg)) ev.unshift({ kind: 'takeoff', severity: 'info', gameTime: sum.tg, title: 'Take-off' });
    return ev;
  }

  // ---------- v1.1.0: Flight Safety: the squadron as a whole, never a pilot ----------
  const PLACE = { preflight: 'ground', taxi: 'ground', parkbrake: 'ground', shutdown: 'ground', shutdown_avionics: 'ground', engine_on: 'ground', seat: 'ground', groundhit: 'ground',
    takeoff: 'air', abort: 'air', overg: 'air', gearspeed: 'air', ftit: 'air', fuelout: 'air', flameout: 'air', airstart: 'air', epu_air: 'air', fault: 'air', endair: 'air', eject: 'air', crash: 'air', combat: 'air', other: 'air', recorder: 'air',
    landing: 'landing', limit_g: 'air', limit_l: 'landing', tail: 'landing', brakes: 'landing', ride: 'landing', tirespeed: 'landing', parkbrake_landing: 'landing', fuel: 'landing' };
  function safety(flights, days, nowMs) {
    const all = (Array.isArray(flights) ? flights : []).filter(Boolean), at = f => Date.parse(f.started), since = days ? nowMs - days * 864e5 : -Infinity;
    const list = all.filter(f => at(f) >= since), sortie = f => Number(f.airborne_sec) > 0;
    const found = f => f.forgiven_by ? [] : events(f).filter(e => SEV_FIND[e.s] && e.k !== 'recorder' && !WO_KINDS.includes(e.k));
    const per10 = fl => { const s = fl.filter(sortie).length; return s ? Math.round(fl.reduce((a, f) => a + found(f).length, 0) / s * 100) / 10 : null; };
    const flown = list.filter(sortie), clean = flown.filter(f => !ownWO(f) && !found(f).length).length;
    const acc = all.filter(f => ownWO(f) && f.lost_kind !== 'combat').map(at).filter(Number.isFinite);
    const now = new Date(nowMs), months = [];
    for (let k = 5; k >= 0; k--) {
      const a = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k, 1), b = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - k + 1, 1);
      const fl = all.filter(f => at(f) >= a && at(f) < b), s = fl.filter(sortie).length;
      months.push({ label: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][new Date(a).getUTCMonth()], sorties: s, per10: per10(fl), few: s > 0 && s < 5 });
    }
    const top = {}, where = { ground: 0, air: 0, landing: 0 }, landings = Object.fromEntries(GRADES.map(k => [k, 0])), order = ['finding', 'minor', 'major', 'critical'];
    for (const f of list) {
      const seen = new Set();
      for (const e of found(f)) {
        where[PLACE[e.k] || 'air']++;
        const t = wo(e.t), x = top[t] || (top[t] = { title: t, count: 0, sev: e.s });
        if (order.indexOf(e.s) > order.indexOf(x.sev)) x.sev = e.s;
        if (!seen.has(t)) { seen.add(t); x.count++; }
      }
      for (const e of events(f)) if (e.k === 'landing') { const g = landingInfo(e).grade; if (g in landings) landings[g]++; }
    }
    return { sorties: flown.length, sec: list.reduce((a, f) => a + blockSec(f), 0), findings: list.reduce((a, f) => a + found(f).length, 0), per10: per10(list),
      clean, cleanPct: flown.length ? Math.round(clean / flown.length * 100) : null,
      woAccident: list.filter(f => ownWO(f) && f.lost_kind !== 'combat').length, woCombat: list.filter(f => ownWO(f) && f.lost_kind === 'combat').length,
      daysSince: acc.length ? Math.max(0, Math.floor((nowMs - Math.max(...acc)) / 864e5)) : null, months,
      top: Object.values(top).sort((a, b) => b.count - a.count || a.title.localeCompare(b.title)).slice(0, 5), where, landings, landed: Object.values(landings).reduce((a, v) => a + v, 0) };
  }
  // the number of a Mishap Report: the UTC day and the S/N of the loss (a running number would change after a Void)
  const reportNo = (started, serial) => `${String(new Date(started).toISOString()).slice(0, 10)} / ${String(Number(serial) || 0).padStart(3, '0')}`;
  // the numbers inside the engine line of the server ("118 / 150 h · 64 starts · ..."); null = not there
  const engineNums = t => { const m = /^([\d,.]+) \/ ([\d,.]+) h(?: · ([\d,.]+) starts)?/.exec(String(t || '')); return m ? { hours: m[1], life: m[2], starts: m[3] || null } : null; };

  g.LSQ = { missions, nearMisses, wo, LIM, canBlend, limitsAt, limitLines, costOf, costsOf, cardAt, mishapOrder, flightEvents, PLACE, safety, reportNo, engineNums, approaches, eventMoment, eventMeasure, shownDistinctions, earnedIn, frequentFindings, lastRemark, flightSec, blockSec, blockNight, landingTitle, gradeOf, LDG_LIMITS, landingInfo, regradeFlight, words, techLogOpen, debrief, forecast, crewNote, losses, parseTrace, lastMinData, nearest, eventIndex, plainReason, landingGrade, pilotStats, distinctions, techLog, voidedOwnFlights, findings, landingTrend, trendScale, phaseFlow, GRADES, HOURS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
