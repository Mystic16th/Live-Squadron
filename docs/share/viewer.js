// Live Squadron: what the program (app.js) and the shared page (docs/share) both show: the words, the tags, the balloons and
// the table of the Debrief (v1.1.0: moved here from app.js, one copy of each).
(function (g) {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const { wo } = g.LSQ;
  const tip = t => ` data-tip="${esc(t)}"`;
  const qm = t => `<span class="qm"${tip(t)}>?</span>`;
  const POS = ['#1 FL', '#2', '#3 EL', '#4'];
  const POS_TIP = ['#1 Flight Lead', '#2 Wingman', '#3 Element Lead', '#4 Wingman'];
  const hm = sec => { const m = Math.round((sec || 0) / 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
  const back = d => { const x = new Date(d); return x.toLocaleDateString('en-GB', { day:'2-digit', month:'short' }) + ' ' + x.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit' }); };
  const date = d => new Date(d).toLocaleString('en-GB', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
  const dday = d => new Date(d).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' });
  const BLOCK_TIP = 'Block Time: from the first time the aircraft moves to the engine shutdown at the end (if the engine was left running: to the last time it stopped). Stops on the way count, pauses do not. Flights recorded before v1.0.0 show the time in the air.';
  // ----- v0.9.4 landing grades: one tag and one balloon everywhere a grade is shown -----
  const GRADE_CLS = { 'NORMAL': 'normal', 'FIRM': 'firm', 'HARD': 'hard', 'V.HARD': 'vhard', '—': 'none' };
  // the balloon: his own numbers, then the four limits with their consequence
  function ldgTipHTML(i) {
    const own = i ? `<b>${i.grade === '—' ? 'Landing' : esc(i.grade) + ' landing'}</b><div>${[i.fpm !== null ? `${i.fpm.toLocaleString('en-US')} fpm` : 'Sink rate not recorded', i.g !== null ? `${i.g} g` : '', i.bounced ? 'Bounced (the worst impact counts)' : '', i.tag ? `approach ${esc(i.tag)}` : ''].filter(Boolean).join(' · ')}</div>` : '<b>Landing grades</b>';
    return own + `<div class="lim"><table>${LSQ.LDG_LIMITS.map(l => `<tr class="${i && i.grade === l.g ? 'me' : ''}"><td>${l.g}</td><td>${esc(l.range)}</td><td>${esc(l.effect)}</td></tr>`).join('')}</table>
      <div class="td">From the sink rate at touchdown only. The G is shown, it does not change the grade.</div></div>`;
  }
  const ldgTip = i => ` data-tiph="${esc(ldgTipHTML(i))}"`;
  const ldgTag = i => i ? `<span class="ldg ${GRADE_CLS[i.grade]}"${ldgTip(i)}>${i.grade}</span>` : '';
  const DB_STATE = {
    pending: ['REPORT PENDING', 'amber', 'Signed for the aircraft; the flight report has not reached the squadron yet (it is accepted up to 48 hours after the flight was created).'],
    noreport: ['NO FLIGHT REPORT', 'none', 'Signed for the aircraft, but no flight report came within 48 hours.'],
    notflown: ['NOT FLOWN', 'none', 'Nobody took this position, or the pilot did not sign for the aircraft.'],
    ground: ['GROUND ABORT', 'none', 'The engine was started, but the aircraft did not take off.'],
    air: ['AIR ABORT', 'none', 'The flight ended in the air (BMS closed, left the 3D world or the program was closed).'],
    wo: ['W/O', 'bad', 'Written off.'], voided: ['W/O VOIDED', 'ok', 'The W/O does not count; the aircraft stays in the fleet.'],
  };
  const fuelCol = lb => lb < 600 ? 'var(--bad)' : lb < 800 ? 'var(--orange)' : lb < 1000 ? 'var(--amber)' : 'var(--text)';
  const AC_ONLY = ['epu_air', 'flameout', 'airstart', 'abort', 'fault']; // v0.9: aircraft history, not the pilot's record
  // ---------------- tooltips ----------------
  function tooltips(t) {
    let timer = 0, cur = null;
    document.addEventListener('mouseover', e => {
      const el = e.target.closest('[data-tip], [data-tiph]');
      if (el === cur) return;
      cur = el; clearTimeout(timer); t.classList.remove('on');
      if (!el) return;
      timer = setTimeout(() => {
        if (el.dataset.tiph !== undefined) { t.innerHTML = el.dataset.tiph; t.classList.add('rich'); }
        else { t.textContent = el.dataset.tip; t.classList.remove('rich'); }
        const r = el.getBoundingClientRect();
        t.style.left = '0px'; t.style.top = '0px'; t.classList.add('on');
        const w = t.offsetWidth, h = t.offsetHeight;
        let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
        let y = r.bottom + 8; if (y + h > innerHeight - 8) y = r.top - h - 8;
        t.style.left = x + 'px'; t.style.top = y + 'px';
      }, 500);
    });
    document.addEventListener('mousedown', () => { clearTimeout(timer); t.classList.remove('on'); });
  }

  // The Debrief of one flight (v: LSQ.debrief). o: what this page shows: pilot(name, id) / name(name) / serial(n) -> html; maint, tac,
  // remarks: true or false; tape(flight), extra(report), lastMin(report) -> html
  function debriefHTML(v, o) {
    const pill = (st, f) => { const x = DB_STATE[st]; return x ? `<span class="pill ${x[1]}"${tip(st === 'voided' && f && f.void_reason ? x[2] + ' ' + f.void_reason : x[2])}>${st === 'wo' && f && f.lost_kind === 'combat' ? 'W/O · COMBAT' : x[0]}</span>` : ''; };
      const pts = n => n ? `<span class="fnd">${n} point${n === 1 ? '' : 's'}</span>` : '';
    const rep = r => {
      const f = r.flight, l = r.landing, all = r.landings.length > 1 ? r.landings : null;
      const nums = l => [l.fpm !== null ? l.fpm.toLocaleString('en-US') + ' fpm' : '', l.g !== null ? l.g + ' g' : '', l.bounced ? 'bounced' : ''].filter(Boolean).join(' · ');
      return `<td class="num">${f.airborne_sec > 0 ? hm(LSQ.blockSec(f)) : '—'}</td>
        <td>${all ? `${all.map((x, i) => `<div class="ldl"><span class="s num">${i + 1}</span> ${ldgTag(x)} <span class="s">${nums(x)}${x.tag ? ' · ' + esc(x.tag) : ''}</span></div>`).join('')}${r.ldgPoints ? pts(r.ldgPoints) : ''}` : l ? `${ldgTag(l)}<div class="s">${nums(l)}</div>${l.tag ? `<div class="s">${esc(l.tag)}</div>` : ''}${r.ldgPoints ? pts(r.ldgPoints) : ''}` : '—'}
          ${f.tng || f.ga ? `<div class="s"${tip('Touch-and-go landings · go-arounds in this flight.')}>${[f.tng ? 'T&amp;G ' + f.tng : '', f.ga ? 'GA ' + f.ga : ''].filter(Boolean).join(' · ')}</div>` : ''}</td>
        <td class="num" style="color:${r.fuel ? fuelCol(r.fuel) : ''}"${r.fuel ? tip('Fuel at landing. Below 1000 lb Normal Recovery, 800 lb Minimum, 600 lb Emergency fuel.') : ''}>${r.fuel ? r.fuel.toLocaleString('en-US') + ' lb' : '—'}</td>
        <td>${r.findings.length ? r.findings.map(e => `<div class="f"><span class="badge b-${esc(e.sev)}" style="display:inline-block;width:auto;padding:0 5px;font-size:9.5px">${esc(e.sev === 'info' ? (AC_ONLY.includes(e.kind) ? 'aircraft' : e.kind === 'tail' || e.kind === 'seat' ? 'indication' : 'log') : e.sev)}</span> <b>${esc(wo(e.title))}</b> ${pts(e.points)}${e.detail ? `<small>${esc(wo(e.detail))}</small>` : ''}</div>`).join('') : f.lost ? '' : '<span style="color:var(--ok)">✓ none</span>'}</td>`;
    };
    const row = p => {
      const tapes = o.tape ? p.reports.map(r => o.tape(r.flight)).filter(Boolean).map(h => '<br>' + h).join('') : '', cols = o.maint ? 6 : 5;
      const mt = p.maint.length ? p.maint.map(m => `<div class="f">${esc(m.reason)}${m.log ? '' : `<small>${m.active ? `<span style="color:var(--amber)">until ${back(m.until)}</span>` : 'done ' + dday(m.until)}</small>`}</div>`).join('') : p.reports.length && p.state !== 'wo' ? '<span class="s">none</span>' : '';
      const who = `<td class="p" rowspan="${Math.max(1, p.reports.length)}"><b${tip(POS_TIP[p.i])}>${POS[p.i]}</b>${p.pilot ? o.pilot(p.pilot, p.pilotId) + '<br>' : ''}${o.serial(p.serial)}${tapes}</td>`;
      const rows = p.reports.length ? p.reports.map((r, j) => `<tr>${j ? '' : who}<td>${pill(r.state, r.flight)}${r.flight.serial !== p.serial ? `<br><span${tip('The aircraft of this ground abort. The pilot then took the spare, the S/N on the left.')}>${o.serial(r.flight.serial)}</span>` : ''}${r.lossPoints ? `<br>${pts(r.lossPoints)}` : ''}${o.extra ? o.extra(r) : ''}</td>${rep(r)}${j || !o.maint ? '' : `<td rowspan="${p.reports.length}">${mt}</td>`}</tr>`).join('') : `<tr>${who}<td colspan="${cols}">${pill(p.state)}</td></tr>`;
      const lm = p.reports.map(r => (o.lastMin ? o.lastMin(r) : '')).filter(Boolean).map(h => `<tr><td></td><td colspan="${cols}"><b>Last 60 s</b>${h}</td></tr>`).join('');
      return rows + lm;
    };
    return `<div class="dbh"><span><b>${date(v.date)}</b></span><span>DEP / ARR <b class="num">${esc(v.dep.join('/') || '—')} → ${esc(v.arr.join('/') || '—')}</b></span><span${tip(BLOCK_TIP)}>Block time <b class="num">${hm(v.sec)}</b></span>
        <span><b>${v.night ? 'Night' : 'Day'}</b></span>${v.aar ? '<span><b>AAR</b></span>' : ''}${v.tfr ? '<span><b>TFR</b></span>' : ''}${v.sameTac === null || !o.tac ? '' : `<span${tip('The .tac each pilot loaded before the flight.')}>Same .tac <b style="color:${v.sameTac ? 'var(--ok)' : 'var(--amber)'}">${v.sameTac ? 'yes' : 'no'}</b></span>`}</div>
      <table class="dbt"><thead><tr><th${tip('#1 flight lead, #3 element lead.')}>Position</th><th></th><th${tip(BLOCK_TIP)}>Block time</th><th${tip('Grade, sink rate and G. Point at the grade for the limits.')}>Landing</th><th${tip('Fuel at landing.')}>Fuel</th><th${tip('What was recorded against the pilot, with the points, and what goes to the aircraft history.')}>Findings</th>${o.maint ? `<th${tip('The work on the aircraft after this flight.')}>Maintenance</th>` : ''}</tr></thead><tbody>${v.positions.map(row).join('')}</tbody></table>
      ${o.remarks && v.remarks.length ? `<h3 style="margin:14px 0 4px">Remarks</h3>${v.remarks.map(r => `<div class="dbr"><b>${r.lead ? 'Flight lead · ' : ''}${o.name(r.pilot)}</b>\n${esc(r.text)}</div>`).join('')}` : ''}`;
  }
  // the button of a Tape (the pilot's YouTube video): never the address, only a button; the page opens it (data-tape: the id)
  const tapeBtn = f => f && f.tape ? `<button class="small tape" data-tape="${esc(f.tape.v)}"${tip(`The video of ${f.pilot || 'the pilot'}. It opens on YouTube, in your browser.`)}>▶ ${esc(f.tape.n || 'Tape')}</button>` : '';
  // one aircraft of the Flight replay: i = its place in the flight (0-3), f = its flight, csv = its trace
  const replayTrack = (i, f, csv, sn) => ({ pos: i, label: `${f.pilot || '?'} · ${sn}`, d: g.LSQ.parseTrace(csv), events: g.LSQ.flightEvents(f).filter(e => e.gameTime >= 0) });
  g.LSQ_UI = { esc, tip, qm, POS, POS_TIP, hm, back, date, dday, GRADE_CLS, ldgTipHTML, ldgTip, ldgTag, DB_STATE, fuelCol, AC_ONLY, BLOCK_TIP, tooltips, debriefHTML, tapeBtn, replayTrack };
})(typeof globalThis !== 'undefined' ? globalThis : window);

// Live Squadron v0.9.4: the flight data viewer. Used by the Black Box (own flights, from the traces on this PC) and by
// the Last 60 s of every W/O. The calculations are in dossier.js.
// v0.9.7: easy to read: the altitude of the whole flight on top, 8 big numbers, and one big chart of the number that
// was clicked. A click on an event goes to its moment and opens the chart that explains it.
// mountViewer(el, { d, events, fields }): d from LSQ.parseTrace / LSQ.lastMinData; events and fields only for the Black Box.
(function (g) {
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const n0 = v => (Math.round(v) || 0).toLocaleString('en-US'), n1 = v => (Math.round(v * 10) / 10 || 0).toFixed(1); // || 0: never "-0"
  // the numbers: key, name, unit, format, the smallest height of its chart (so that a steady value stays a flat line), balloon
  const NUMS = [
    ['kias', 'Speed', 'KIAS', n0, 20, 'Indicated airspeed.'],
    ['vs', 'Vertical speed', 'fpm', n0, 200, 'Feet per minute: + climb, - descent.'],
    ['g', 'G', '', n1, 1, 'The load on the aircraft. Level flight is 1 G.'],
    ['aoa', 'AOA', '°', n1, 4, 'Angle of attack: the angle between the nose and the air that meets the wing.'],
    ['agl', 'Above the ground', 'ft', n0, 100, 'Height from the radar altimeter. "—": it gave nothing valid, i.e. high up or in a steep bank.'],
    ['roll', 'Bank', '°', n0, 10, 'How far the wings are from level. 0 is level.'],
    ['rpm', 'RPM', '%', n0, 5, 'Engine speed. Red in its chart: the afterburner is on (flights recorded with v1.0.0 or newer).'],
    ['fuel', 'Fuel', 'lb', n0, 100, 'All the fuel on board.'],
  ];
  const AB_TIP = 'Red: the afterburner is on. BMS gives no afterburner signal: it is worked out from the rpm and the nozzle, with a rule for the PW and one for the GE engine. The lowest afterburner setting may not show. The flight of another pilot with a GE engine, recorded before v1.1.2, can show too much red. Not counted for points or maintenance.';
  const W = 700;
  // the line of a series between two samples: the lowest and the highest value of every pixel column
  function linePath(t, v, i0, i1, x, y) {
    let p = '', pen = false;
    const dense = i1 - i0 > W * 2;
    for (let i = i0; i <= i1; i++) {
      if (!Number.isFinite(v[i])) { pen = false; continue; }
      if (!dense) { p += `${pen ? 'L' : 'M'}${x(t[i]).toFixed(1)},${y(v[i]).toFixed(1)}`; pen = true; continue; }
      const px = Math.floor(x(t[i])); let a = v[i], b = v[i];
      while (i + 1 <= i1 && Number.isFinite(v[i + 1]) && Math.floor(x(t[i + 1])) === px) { i++; if (v[i] < a) a = v[i]; if (v[i] > b) b = v[i]; }
      p += `${pen ? 'L' : 'M'}${px},${y(a).toFixed(1)}` + (b > a ? `L${px},${y(b).toFixed(1)}` : ''); pen = true;
    }
    return p;
  }
  function runs(t, v, i0, i1) { // [from, to] of every stretch where v is on
    const out = []; let a = -1;
    for (let i = i0; i <= i1; i++) { if (v[i] && a < 0) a = i; if (a >= 0 && (!v[i] || i === i1)) { out.push([t[a], t[i]]); a = -1; } }
    return out;
  }
  const clock = s => { s = Math.max(0, Math.floor(s)) % 86400; return [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':') + 'Z'; };

  function mapSVG(d, marks, fields) {
    const N = d.s.x, E = d.s.y; if (!N || !E || !N.length) return '';
    const K = 0.0003048, pts = [], step = Math.max(1, Math.floor(N.length / 1500));
    for (let i = 0; i < N.length; i += step) if (Number.isFinite(N[i]) && Number.isFinite(E[i])) pts.push([E[i] * K, N[i] * K]);
    if (!pts.length) return '';
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const span = Math.max(x1 - x0, y1 - y0, 6) * 1.18, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, M = 300, k = M / span;
    const X = e => (e - cx) * k + M / 2, Y = n => M / 2 - (n - cy) * k;
    const inside = (a, b) => a > 6 && a < M - 6 && b > 8 && b < M - 20;
    const fl = fields.map(f => [X(f.x), Y(f.y), f.i]).filter(([a, b]) => inside(a, b));
    const used = [];
    const labels = fl.map(([a, b, n]) => {
      const free = !used.some(u => Math.abs(u[0] - a) < 34 && Math.abs(u[1] - b) < 11); if (free) used.push([a, b]);
      return `<rect x="${(a - 2.5).toFixed(1)}" y="${(b - 2.5).toFixed(1)}" width="5" height="5" fill="none" stroke="var(--dim)"/>` + (free ? `<text x="${(a + 6).toFixed(1)}" y="${(b + 3.5).toFixed(1)}" fill="var(--dim)" font-size="9.5">${esc(n)}</text>` : '');
    }).join('');
    const nm = [50, 20, 10, 5, 2, 1].find(v => v * 1.852 * k < 110) || 1, bar = nm * 1.852 * k;
    const dots = marks.map(m => `<g data-ev="${m.n}" style="cursor:pointer"><circle cx="${X(E[m.i] * K).toFixed(1)}" cy="${Y(N[m.i] * K).toFixed(1)}" r="6.5" fill="var(--panel)" stroke="${m.col}" stroke-width="1.5"/><text x="${X(E[m.i] * K).toFixed(1)}" y="${(Y(N[m.i] * K) + 3).toFixed(1)}" font-size="8.5" font-weight="700" text-anchor="middle" fill="var(--text)">${m.n}</text></g>`).join('');
    return { svg: `<svg class="vmap" viewBox="0 0 ${M} ${M}">${labels}
      <path d="${pts.map(([a, b], i) => `${i ? 'L' : 'M'}${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join('')}" fill="none" stroke="var(--info)" stroke-width="1.6" stroke-linejoin="round"/>${dots}
      <path data-jet d="M0,-8 L5,6 L0,3 L-5,6 Z" fill="var(--strong)" stroke="var(--bg)"/>
      <path d="M10,${M - 10} h${bar.toFixed(1)}" stroke="var(--dim)" stroke-width="2"/><text x="${(14 + bar).toFixed(1)}" y="${M - 7}" font-size="9.5" fill="var(--dim)">${nm} nm</text>
      <text x="${M - 12}" y="16" font-size="10" fill="var(--dim)" text-anchor="middle">N</text><path d="M${M - 12},20 v10 M${M - 15},23 l3,-3 l3,3" stroke="var(--dim)" fill="none"/></svg>`,
      at: i => [X(E[i] * K), Y(N[i] * K), d.s.hdg ? d.s.hdg[i] || 0 : 0] };
  }

  // the places of the numbered marks (px): in order, never one over the other
  function spread(xs, w, gap = 25) {
    const n = xs.length, g = Math.min(gap, n > 1 ? (w - gap) / (n - 1) : gap), out = [];
    xs.forEach((x, i) => out.push(Math.max(gap / 2, x, i ? out[i - 1] + g : 0)));
    for (let i = n - 1, max = w - gap / 2; i >= 0; i--, max -= g) out[i] = Math.min(out[i], max);
    return out;
  }

  // v0.9.8: "Approach & Landing" of one landing (from LSQ.approaches). Left: the vertical profile against the 3°
  // glide path, the offset from the runway line and the AOA, on one distance axis, with a crosshair that reads all
  // three. Right: the touchdown, the gates at 3, 2 and 1 NM, and the landing roll on a runway strip.
  const APPR_TIP = 'BMS gives no runway data: the reference is the point where the wheels touched, and the runway line is the line of the landing roll. Distance in NM before the touchdown.';
  const NMFT = 6076.12, T3 = Math.tan(3 * Math.PI / 180) * NMFT; // ft per NM on a 3° glide path
  const f0 = v => Number.isFinite(v) ? (Math.round(v) || 0).toLocaleString('en-US') : '—', f1 = v => Number.isFinite(v) ? ((Math.round(v * 10) / 10) || 0).toFixed(1) : '—';
  const sgn = v => !Number.isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f0(Math.abs(v));
  const side = v => !Number.isFinite(v) ? '—' : Math.abs(v) < 0.5 ? '0' : (v > 0 ? 'R ' : 'L ') + f0(Math.abs(v));
  const at = (P, nm) => { let b = null; for (const q of P) if (!b || Math.abs(q.nm - nm) < Math.abs(b.nm - nm)) b = q; return b && Math.abs(b.nm - nm) < 0.15 ? b : null; };
  // the three charts, drawn at the real width of the box (no stretched text)
  function apprDraw(box, a, cur) {
    const P = a.prof, W = Math.max(320, box.clientWidth), L = 58, R = 14, nmax = Math.min(10, Math.max(2, Math.ceil(P[0].nm))), X = nm => L + (nmax - nm) / nmax * (W - L - R);
    const nice = (lo, hi, n) => { const st = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10((hi - lo) / n || 1))).find(k => (hi - lo) / k <= n) || (hi - lo); const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(v); return out; };
    const line = (k, y) => { let d = '', pen = false; for (const q of P) { const v = q[k]; if (!Number.isFinite(v)) { pen = false; continue; } d += `${pen ? 'L' : 'M'}${X(q.nm).toFixed(1)},${y(v).toFixed(1)}`; pen = true; } return d; };
    const xticks = H => Array.from({ length: nmax + 1 }, (_, k) => k).map(k => `<line x1="${X(k)}" x2="${X(k)}" y1="6" y2="${H - 18}" class="apg"/>` + (k % (nmax > 6 ? 2 : 1) === 0 ? `<text x="${X(k)}" y="${H - 4}" class="apt" text-anchor="middle">${k}</text>` : '')).join('');
    const chart = (H, lo, hi, ticks, fmt, under, k) => {
      const y = v => 8 + (H - 30) * (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo));
      return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${xticks(H)}${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="apg"/><text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" class="apt" text-anchor="end">${fmt(v)}</text>`).join('')}
        ${under(y)}<path d="${line(k, y)}" class="apl"/>${cur ? `<line x1="${X(cur.nm)}" x2="${X(cur.nm)}" y1="6" y2="${H - 18}" class="apx"/>${Number.isFinite(cur[k]) ? `<circle cx="${X(cur.nm)}" cy="${y(cur[k]).toFixed(1)}" r="4" class="apd"/>` : ''}` : ''}</svg>`;
    };
    const hs = P.map(q => q.h).filter(Number.isFinite), hHi = Math.max(nmax * T3 * 1.15, ...hs), hLo = Math.min(0, ...hs);
    const ls = P.map(q => Math.abs(q.lat)).filter(Number.isFinite), lMax = Math.max(200, ...ls) * 1.15;
    const as = P.map(q => q.aoa).filter(Number.isFinite), aLo = Math.floor(Math.min(6, ...as)), aHi = Math.ceil(Math.max(16, ...as));
    const v = chart(180, hLo, hHi, nice(hLo, hHi, 4), v => f0(v), y => {
      const band = [[0, 0], [nmax, nmax * Math.tan(3.5 * Math.PI / 180) * NMFT], [nmax, nmax * Math.tan(2.5 * Math.PI / 180) * NMFT]];
      return `<path d="M${X(0)},${y(0)} L${X(nmax)},${y(band[1][1])} L${X(nmax)},${y(band[2][1])} Z" class="apb"/><path d="M${X(0)},${y(0)} L${X(nmax)},${y(nmax * T3)}" class="apr"/><text x="${X(nmax) + 6}" y="${y(nmax * T3) - 6}" class="apt ok">3°</text>`;
    }, 'h');
    const lt = [100, 200, 250, 500, 1000, 2000, 5000].find(k => k >= lMax * 0.6) || Math.round(lMax * 0.6);
    const l = chart(104, -lMax, lMax, [-lt, 0, lt], v => side(v), y => `<rect x="${L}" y="${y(100).toFixed(1)}" width="${W - L - R}" height="${(y(-100) - y(100)).toFixed(1)}" class="apb"/><line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="apr"/>`, 'lat');
    const o = chart(104, aLo, aHi, nice(aLo, aHi, 3), v => v + '°', y => `<rect x="${L}" y="${y(13).toFixed(1)}" width="${W - L - R}" height="${(y(11) - y(13)).toFixed(1)}" class="apb"/>`, 'aoa');
    return { v, l, o, X, nmax, L, R, W };
  }
  function apprHTML(d, a, apps, k, clock) {
    const td = a.td, g = g0 => g0 === 'NORMAL' ? 'ok' : g0 === 'FIRM' ? 'amber' : g0 ? 'bad' : '';
    const grade = Number.isFinite(td.fpm) && globalThis.LSQ.gradeOf ? globalThis.LSQ.gradeOf(td.fpm) : '';
    const rows = [['Sink rate', f0(td.fpm), 'fpm', g(grade), 'The rate of descent when the wheels touched: the number the landing grade uses.'],
      ['G', f1(td.g), '', '', 'The highest G in the first second on the wheels.'],
      ['AOA', f1(td.aoa), '°', td.aoa >= 11 && td.aoa <= 13.5 ? 'ok' : 'amber', 'Angle of attack at the touchdown. A normal F-16 touchdown is about 11–13°.'],
      ['Pitch', f1(td.pitch), '°', '', 'Nose up, at the touchdown.'],
      ['Bank', f1(Math.abs(td.roll)), '°', Math.abs(td.roll) > 3 ? 'amber' : '', 'Wings from level, at the touchdown.'],
      ['Speed', f0(td.kias), 'KIAS', '', 'Indicated airspeed at the touchdown.']];
    const gates = [3, 2, 1].map(n => ({ n, q: at(a.prof, n) }));
    const dev = q => q ? q.h - q.nm * T3 : NaN;
    const roll = Number.isFinite(a.rollFt) ? a.rollFt : NaN, brk = a.brakeFt;
    const strip = Number.isFinite(roll) && roll > 0 ? (() => { const S = Math.max(roll * 1.12, 8000), x = v => 4 + v / S * 92;
      return `<div class="aprwy"><div class="aprb"><i style="left:${x(0)}%" class="tdm" data-tip="Touchdown point"></i>${Number.isFinite(brk) ? `<i style="left:${x(brk)}%" class="bkm" data-tip="Braking began: ${f0(brk)} ft"></i>` : ''}<i style="left:${x(roll)}%" class="stm" data-tip="30 kt: ${f0(roll)} ft"></i><b style="left:${x(0)}%;width:${(x(roll) - x(0)).toFixed(1)}%"></b></div>
        <div class="aprl"><span style="left:0;transform:none">Touchdown</span>${Number.isFinite(brk) && x(roll) - x(brk) > 14 ? `<span style="left:${x(brk)}%">Brakes</span>` : ''}<span style="right:0;left:auto;transform:none">30 kt</span></div></div>`; })() : '';
    return `<div class="apw">
      <div class="aphead">${apps.length > 1 ? `<span class="vseg">${apps.map((x, j) => `<button data-ap="${j}" class="${j === k ? 'on' : ''}" data-tip="Landing ${j + 1} of this flight.">Landing ${j + 1}</button>`).join('')}</span>` : '<b>Landing</b>'}
        <span class="apmeta num">${clock(d.game[a.i])} · runway line ${String(Math.round(a.hdg) % 360 || 360).padStart(3, '0')}°${grade ? ` · <span class="pill ${g(grade)}">${grade}</span>` : ''}</span>
        <span class="aphelp" data-tip="${esc(APPR_TIP)}">How it is measured</span><button class="small" data-apgo data-tip="The Flight tab at the moment the wheels touched.">Show in the flight</button></div>
      <div class="apgrid"><div class="apcharts">
        <div class="apread num" data-apread>Move the mouse over a chart to read it.</div>
        <div class="apch"><div class="apht"><b data-tip="Your height above the point where the wheels touched, against a 3° glide path to that point (the band: 2.5–3.5°).">Vertical profile</b><span>ft above touchdown</span></div><div data-apc="v"></div></div>
        <div class="apch"><div class="apht"><b data-tip="Left or right of the line of the landing roll, seen from the approach (the band: 100 ft each side).">Lateral offset</b><span>ft from the runway line</span></div><div data-apc="l"></div></div>
        <div class="apch"><div class="apht"><b data-tip="Angle of attack in the approach (the band: 11–13°, a normal F-16 approach).">AOA on final</b><span>degrees</span></div><div data-apc="o"></div></div>
        <div class="apxl">NM before the touchdown</div></div>
      <div class="apside">
        <div class="apsec"><h4>Touchdown</h4>${rows.map(([n, val, u, c, tip]) => `<div class="apkv" data-tip="${esc(tip)}"><span>${n}</span><b class="num ${c}">${val}<small>${u}</small></b></div>`).join('')}</div>
        <div class="apsec"><h4 data-tip="Where you were at 3, 2 and 1 NM before the touchdown. Height: above (+) or below (−) the 3° glide path.">Gates</h4>
          <table class="apgt num"><tr><th></th>${gates.map(x => `<th>${x.n} NM</th>`).join('')}</tr>
          <tr><td data-tip="Above (+) or below (−) the 3° glide path, in feet.">Glide path</td>${gates.map(x => `<td>${sgn(dev(x.q))}</td>`).join('')}</tr>
          <tr><td data-tip="Left or right of the runway line, in feet.">Offset</td>${gates.map(x => `<td>${x.q ? side(x.q.lat) : '—'}</td>`).join('')}</tr>
          <tr><td>AOA</td>${gates.map(x => `<td>${x.q ? f1(x.q.aoa) + '°' : '—'}</td>`).join('')}</tr>
          <tr><td>KIAS</td>${gates.map(x => `<td>${x.q ? f0(x.q.kias) : '—'}</td>`).join('')}</tr></table></div>
        <div class="apsec"><h4>Landing roll</h4>
          <div class="apkv" data-tip="From the touchdown point to where the speed went below 30 kt."><span>To 30 kt</span><b class="num">${f0(roll)}<small>ft</small></b></div>
          <div class="apkv" data-tip="Where the brakes began: the first second the aircraft slowed down by 3 kt or more after the nose came down (an estimate: BMS does not say when the brakes are pressed). Before that, with the nose up, it slows down by itself."><span>Brakes from</span><b class="num">${f0(brk)}<small>ft</small></b></div>
          ${strip}</div>
      </div></div></div>`;
  }
  function mountAppr(panel, d, apps, k, clock, onGo) {
    const a = apps[k];
    if (a.prof.length < 4) { panel.innerHTML = '<div class="empty">Not enough data before this touchdown.</div>'; return; }
    panel.innerHTML = apprHTML(d, a, apps, k, clock);
    const read = panel.querySelector('[data-apread]'), boxes = ['v', 'l', 'o'].map(c => panel.querySelector(`[data-apc="${c}"]`));
    let geo = null;
    const draw = cur => { geo = apprDraw(boxes[0], a, cur); boxes[0].innerHTML = geo.v; boxes[1].innerHTML = geo.l; boxes[2].innerHTML = geo.o; };
    draw(null);
    const say = q => q ? `<b>${f1(q.nm)} NM</b><span>${f0(q.h)} ft <i>(${sgn(q.h - q.nm * T3)} ft on 3°)</i></span><span>${side(q.lat)} ft</span><span>AOA ${f1(q.aoa)}°</span><span>${f0(q.kias)} KIAS</span>` : 'Move the mouse over a chart to read it.';
    for (const bx of boxes) {
      bx.onpointermove = e => { const r = bx.getBoundingClientRect(), x = e.clientX - r.left; const nm = geo.nmax * (1 - (x - geo.L) / (geo.W - geo.L - geo.R)); if (nm < -0.1 || nm > geo.nmax + 0.1) return; const q = at(a.prof, Math.max(0, nm)) || null; draw(q); read.innerHTML = say(q); };
      bx.onpointerleave = () => { draw(null); read.innerHTML = say(null); };
    }
    panel.querySelectorAll('[data-ap]').forEach(b => b.onclick = () => mountAppr(panel, d, apps, +b.dataset.ap, clock, onGo));
    panel.querySelector('[data-apgo]').onclick = () => onGo(a);
    if (g.ResizeObserver) { const ro = new ResizeObserver(() => { if (!panel.isConnected) return ro.disconnect(); draw(null); }); ro.observe(boxes[0]); }
  }

  // v0.9.8: the Map tab: the whole flight on a real map (OpenFreeMap, OpenStreetMap data), with every event of the
  // list as a numbered mark at the place it happened. Needs lat / lon in the trace (flights from v0.9.8).
  // MapLibre is loaded only when the tab is opened. If the map can not be loaded, the simple map is shown.
  // Two looks: Dark (OpenFreeMap "dark") and Light ("liberty"); the choice is kept on this PC.
  const MAP_STYLES = { dark: 'https://tiles.openfreemap.org/styles/dark', light: 'https://tiles.openfreemap.org/styles/liberty' };
  const mapLook = { get() { try { return localStorage.getItem('lsq-map-look') === 'light' ? 'light' : 'dark'; } catch (e) { return 'dark'; } }, set(v) { try { localStorage.setItem('lsq-map-look', v); } catch (e) {} } };
  const SPEEDS = [1, 2, 4, 8, 16, 32];
  // v0.9.9: the F-16 of the BMS 2D map (ICON_F16 of Art\\Resource\\WhAir_nn, the same icon as the HTO Live Map),
  // tinted with the colour of the jet and turned smoothly with the heading (Mystic_J: smooth moves). Drawn at
  // twice its size: the pixels are made 4× in the picture, so the turned icon stays sharp.
  // Data: w, h, hotspot cx, cy, and the brightness of every pixel (0 = transparent); only the nose-up one is used.
  const BMS_F16 = [[15, 23, 8, 9, "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAf8BAAAAAAAAAAAAAAAAAf8BAAAAAAAAAAAAAAAAAf8BAAAAAAAAAAAAAAAB//8ZAQAAAAAAAAAAAAAB//8ZAQAAAAAAAAAAAAAB//8ZAQAAAAAAAAAAAAAB//8ZAQAAAAAAAAAAAAAB//8ZAQAAAAAAAAAAAAH///8Z/wEAAAAAAAAAAf////8Z//8BAAAAAQEA//////8Z////AAEBAf8B//////8Z////Af8BAf////////8Z//////8BAf////////8Z//////8BAQEBAQEB//8ZAQEBAQEBAAAAAAAB//8ZAQAAAAAAAAAAAAH///8Z/wEAAAAAAAAAAf//Af8B//8BAAAAAAAAAf//Af8B//8BAAAAAAAAAQEBAf8BAQEBAAAAAAAAAAAAAAEAAAAAAAAA"]];
  const BJ = 2, BJX = 4, bjCache = new Map();
  const bjImg = col => {
    let u = bjCache.get(col); if (u) return u;
    const [w, h, , , b64] = BMS_F16[0], lum = atob(b64), n = parseInt(col.slice(1), 16), R = n >> 16, G = (n >> 8) & 255, B = n & 255;
    const cv = document.createElement('canvas'); cv.width = w * BJX; cv.height = h * BJX; const cx = cv.getContext('2d');
    for (let k = 0; k < w * h; k++) { const L = lum.charCodeAt(k); if (!L) continue; const f = L / 255; cx.fillStyle = `rgb(${R * f | 0},${G * f | 0},${B * f | 0})`; cx.fillRect((k % w) * BJX, (k / w | 0) * BJX, BJX, BJX); }
    u = cv.toDataURL(); bjCache.set(col, u); return u;
  };
  // turn a jet marker to a heading (degrees) on a map turned by bearing; the hotspot stays on the place
  function bmsJet(marker, col, hdg, bearing) {
    const el = marker.getElement(), im = el.querySelector('img.bmsj');
    if (!el.dataset.ok) {
      const [w, h, cx, cy] = BMS_F16[0];
      el.dataset.ok = 1; im.src = bjImg(/^#[0-9a-f]{6}$/i.test(col) ? col : '#f5f7fa');
      el.style.width = im.style.width = w * BJ + 'px'; el.style.height = im.style.height = h * BJ + 'px';
      im.style.transformOrigin = `${cx * BJ}px ${cy * BJ}px`;
      marker.setOffset([(w / 2 - cx) * BJ, (h / 2 - cy) * BJ]);
    }
    im.style.transform = `rotate(${((hdg || 0) - (bearing || 0)).toFixed(1)}deg)`;
  }
  const bjEl = (label, col) => { const je = document.createElement('div'); je.className = 'mpjet'; je.innerHTML = '<img class="bmsj" alt="">' + (label ? `<span class="rplab" style="border-color:${col}">${esc(label)}</span>` : ''); return je; };
  // v1.1.0: Limits: what the aircraft was doing against its limits, moving with the replay. What Tacview does not have:
  // no attitude, no 3D, no weapons. The lines are made in dossier.js (limitLines); here they are drawn once and then only
  // their widths and words change.
  const LIM_TIP = 'The limits of the F-16 at this moment. In the air: load (G), engine and fuel; with the gear down: load, speed, AOA and fuel; on the ground: tire speed and fuel. Red: over the limit at this moment. It counts only if there is an event: a limit has to be passed for more than an instant, and the fuel counts only at the landing. The data of the other pilots have about one sample a second, so a short peak of G may not show here: What it cost always shows the real peak.';
  const limPref = { get() { try { return localStorage.getItem('lsq-limits') !== '0'; } catch (e) { return true; } }, set(v) { try { localStorage.setItem('lsq-limits', v ? '1' : '0'); } catch (e) {} } };
  const LIM_ROWS = ['load', 'engine', 'speed', 'aoa', 'tire', 'fuel'];
  function mountLimits(el) {
    el.classList.add('limp');
    el.innerHTML = `<div class="limh" data-tip="${esc(LIM_TIP)}"><b></b><em></em><span class="num"></span></div>${LIM_ROWS.map(k => `<div class="limr" data-lim="${k}"><span></span><div class="limb"><i></i></div><b class="num"></b><small></small></div>`).join('')}`;
    const h = el.querySelector('.limh'), rows = Object.fromEntries(LIM_ROWS.map(k => { const r = el.querySelector(`[data-lim="${k}"]`); return [k, { r, name: r.children[0], bar: r.children[1], fill: r.querySelector('i'), val: r.children[2], note: r.children[3], marks: '' }]; }));
    const text = (e, t) => { if (e.textContent !== t) e.textContent = t; };
    return function update(x, title, time) {
      text(h.children[0], title || 'Limits'); text(h.children[2], time || '');
      const old = x && (x.frozen || x.gap); el.classList.toggle('old', !!old); text(h.children[1], !x ? 'no data' : x.frozen ? 'frozen' : x.gap ? 'no data' : '');
      const lines = Object.fromEntries((g.LSQ.limitLines(x) || []).map(l => [l.k, l]));
      for (const k of LIM_ROWS) {
        const q = rows[k], l = lines[k]; q.r.style.display = l ? '' : 'none'; if (!l) continue;
        text(q.name, l.label); q.r.dataset.c = l.cls; q.fill.style.width = l.pct.toFixed(1) + '%';
        const m = l.marks.map(([p, c]) => `<u class="${c}" style="left:${p.toFixed(1)}%"></u>`).join('') + (l.band ? `<s style="left:${l.band[0]}%;width:${l.band[1] - l.band[0]}%"></s>` : '');
        if (m !== q.marks) { q.marks = m; q.bar.querySelectorAll('u, s').forEach(n => n.remove()); q.bar.insertAdjacentHTML('beforeend', m); }
        const v = esc(l.val) + (l.ab ? ' <em>AB</em>' : ''); if (q.html !== v) { q.html = v; q.val.innerHTML = v; }
        text(q.note, l.note);
      }
    };
  }
  // the panel, its button and its place on a map: at the lower left, under the map when the map is narrow
  function limitsOn(root, view) {
    const box = document.createElement('div'); view.appendChild(box);
    const update = mountLimits(box), btn = root.querySelector('[data-limits]');
    const show = () => { const on = limPref.get(); box.style.display = on ? '' : 'none'; btn.classList.toggle('on', on); };
    btn.onclick = () => { limPref.set(!limPref.get()); show(); };
    const fit = () => view.classList.toggle('narrow', view.clientWidth > 0 && view.clientWidth < 700);
    show(); fit();
    if (g.ResizeObserver) { const ro = new ResizeObserver(() => { if (!view.isConnected) return ro.disconnect(); fit(); }); ro.observe(view); }
    // room for the panel when the map shows the whole flight: on its left or above it, where the track gets bigger
    const pad = (w, h) => {
      const P = 60, all = { top: P, bottom: P, left: P, right: P }, W = view.clientWidth, H = view.querySelector('.mpbox').clientHeight;
      if (!limPref.get() || view.classList.contains('narrow')) return all;
      const L = box.offsetWidth + 40, B = box.offsetHeight + 40, k = (a, b) => Math.min(a / Math.max(w, 1e-9), b / Math.max(h, 1e-9));
      return k(W - L - P, H - 2 * P) >= k(W - 2 * P, H - P - B) ? { ...all, left: L } : { ...all, bottom: B };
    };
    return { update, pad, hide: () => { box.style.display = 'none'; } };
  }
  const LIM_BTN = `<button data-limits data-tip="Show or hide the limits of the F-16 on the map: load, engine, fuel, and with the gear down speed and AOA.">Limits</button>`;
  const mercY = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI;
  // v1.1.0: What it cost: the last event that counts, with the others of the same moment
  const COST_TIP = 'What this event cost the squadron: the work on the aircraft and the penalty points of the pilot. It appears when the replay reaches an event that counts, or when you click one. Information and indications cost nothing.';
  // list: the events of this moment (LSQ.cardAt), one under the other; who(e): what stands before the title
  function costHTML(list, who = () => '') {
    if (!list.length) return '';
    return `<div class="apsec cost" data-tip="${esc(COST_TIP)}"><h4>What it cost</h4>${list.map(e => { const c = e.cost; return `<section><b>${who(e)}${esc(c.head)}</b>${c.detail ? `<small>${esc(c.detail)}</small>` : ''}<p>${esc(c.text)}</p><small>${[c.serial ? 'S/N ' + String(c.serial).padStart(3, '0') : '', c.note].filter(Boolean).map(esc).join(' · ')}</small></section>`; }).join('')}</div>`;
  }
  let libP = null;
  function loadMapLib() {
    if (g.maplibregl) return Promise.resolve(g.maplibregl);
    return libP || (libP = new Promise((ok, no) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'maplibre-gl.css'; document.head.appendChild(css);
      const s = document.createElement('script'); s.src = 'maplibre-gl.js'; s.onload = () => { g.maplibregl.setWorkerUrl('maplibre-gl-worker.js'); ok(g.maplibregl); }; s.onerror = () => { libP = null; no(new Error('no map library')); };
      document.head.appendChild(s);
    }));
  }
  // The Map tab: the whole flight on a real map, every event at the place it happened, and a replay with a jet
  // that flies the track (play, 1× to 32×, a time slider, follow the jet).
  // v0.9.8 review: every live map is closed when its window closes or another map opens (no hidden maps that
  // keep memory, CPU or a replay running)
  // v1.0.0: keep the jet in the middle without cutting a zoom of the user. setCenter stops every movement of the
  // map, so at every frame of the replay it left only the first bit of each wheel click (about 1/10 of the zoom).
  // While he zooms the map is left alone, and it zooms around the jet, not around the mouse.
  const followJet = (map, on, at, force) => {
    if (map.lsqFollow !== on) { map.lsqFollow = on; map.scrollZoom.disable(); map.scrollZoom.enable(on ? { around: 'center' } : undefined); }
    if (at && (force || (!map.isZooming() && !map.lsqHeld))) map.setCenter(at);
  };
  // He drags the map during the replay: Follow goes off, so he can look around. The map must rest while the button
  // is down: a setCenter would stop the drag before it starts.
  const dragUnfollows = (map, box) => {
    map.getCanvasContainer().addEventListener('pointerdown', () => {
      map.lsqHeld = true; const up = () => { map.lsqHeld = false; removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
      addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
    map.on('dragstart', () => { if (map.lsqFollow) { box.checked = false; followJet(map, false); } });
  };
  const liveMaps = new Set();
  const closeMaps = () => { for (const f of [...liveMaps]) f(); };
  g.LSQ_closeMaps = closeMaps;
  function mountMap(panel, d, list, fields, onGo, fallback, clock) {
    closeMaps();
    const S = d.s, t = d.t, n = t.length, coords = [];
    for (let i = 0; i < n; i++) if (Number.isFinite(S.lat[i]) && Number.isFinite(S.lon[i]) && (S.lat[i] || S.lon[i])) coords.push([S.lon[i], S.lat[i], i]);
    const ci = new Int32Array(n).fill(-1); { let k = -1; for (let i = 0, j = 0; i < n; i++) { while (j < coords.length && coords[j][2] <= i) k = j++; ci[i] = k; } } // the last coord at or before i
    const pos = i => coords[Math.max(0, ci[Math.max(0, Math.min(n - 1, i))])];
    const marks = list.filter(e => e.i >= 0 && coords.length);
    const T0 = t[0], T1 = t[n - 1];
    panel.innerHTML = `<div class="vw mpw"><div class="mpmap"><div class="mpview"><div class="mpbox"></div><div class="mpmsg">Loading the map…</div>
      <div class="mplook vseg"><button data-look="dark" data-tip="Dark map.">Dark</button><button data-look="light" data-tip="Light map.">Light</button>${LIM_BTN}</div></div>
      <div class="mpctl"><button class="mpplay" data-play data-tip="Play the flight: the jet flies the track. Space: play / pause.">▶</button>
        <span class="vseg mpspd">${SPEEDS.map(v => `<button data-spd="${v}" data-tip="${v === 1 ? 'Real time.' : v + ' times faster than real time.'}">${v}×</button>`).join('')}</span>
        <input type="range" class="mprange" min="0" max="1000" value="0" data-tip="Drag to move in time.">
        <span class="mpclock num"></span>
        <label class="mpfollow" data-tip="Keep the jet in the middle of the map while it flies. The mouse wheel zooms around it. Drag the map to look around: Follow goes off."><input type="checkbox" checked> Follow</label></div>
      <div class="mpnow num"></div>
      <div class="mpleg"><span><u class="l"></u> flight</span><span><u class="g"></u> on the ground</span><span><u class="f"></u> flown (replay)</span></div>${clsChips(marks)}</div>
      <div class="mpright"><div class="mplist vlist">${list.length ? list.map(e => `<button class="ve${e.i < 0 ? ' off' : ''}" data-mev="${e.n}"${e.i < 0 ? ' disabled' : ''}><em class="c-${clsOf(e)}" style="border-color:var(--c)">${e.n}</em><span><b>${esc(e.title)}</b>${e.detail ? `<small class="vd">${esc(e.detail)}</small>` : ''}</span></button>`).join('') : '<div class="empty">No events.</div>'}</div><div data-cost></div></div></div>`;
    const q = x => panel.querySelector(x), box = q('.mpbox'), msg = q('.mpmsg');
    const lim = limitsOn(panel, q('.mpview')), costs = list.filter(e => e.i >= 0 && e.cost).map(e => ({ ...e, at: t[e.i] })); let shown = '', lastLim = 0;
    const ctl = on => { if (!on) lim.hide(); for (const k of ['.mpctl', '.mplook', '.mpnow']) q(k).style.display = on ? '' : 'none'; };
    // no map (offline, or slower than 12 s): the simple map on top; a slow map that comes later takes its place
    let fbx = null;
    const fail = () => { msg.style.display = 'none'; ctl(false); if (fbx) return; fbx = document.createElement('div'); fbx.className = 'mpbox mpfb mpfbx'; fbx.innerHTML = fallback() || '<div class="empty">The map could not be loaded.</div>'; fbx.querySelectorAll('[data-jet]').forEach(x => x.remove()); fbx.querySelectorAll('[data-ev]').forEach(x => x.onclick = () => goEv(+x.dataset.ev)); q('.mpmap').appendChild(fbx); };
    const goEv = k => { const e = list[k - 1]; if (e && e.i >= 0) { stop(); onGo(e); } };
    panel.querySelectorAll('[data-mev]').forEach(b => { b.onclick = () => goEv(+b.dataset.mev); b.onmouseenter = () => { const m = box.querySelector(`[data-mk="${b.dataset.mev}"]`); if (m) m.classList.add('on'); }; b.onmouseleave = () => box.querySelectorAll('.evtag.on').forEach(x => x.classList.remove('on')); });
    let map = null, jet = null, playing = false, speed = 8, T = T0, raf = 0, last = 0, lastFlown = 0, started = false;
    const stop = () => { playing = false; cancelAnimationFrame(raf); if (map) followJet(map, false); const b = q('[data-play]'); if (b) b.textContent = '▶'; };
    panel._stop = stop;
    if (coords.length < 2) { fail(); return; }
    let loaded = false, dead = false; const timer = setTimeout(() => { if (!loaded) fail(); }, 12000);
    const dispose = () => { liveMaps.delete(dispose); dead = true; clearTimeout(timer); stop(); if (map) { try { map.remove(); } catch (e) { /* gone */ } map = null; jet = null; } };
    liveMaps.add(dispose);
    const addTrack = () => {
      const seg = gnd => { const out = []; let cur = []; for (const c of coords) { const on = !!S.ground[c[2]] === gnd; if (on) cur.push([c[0], c[1]]); else if (cur.length) { out.push(cur); cur = []; } } if (cur.length) out.push(cur); return { type: 'Feature', geometry: { type: 'MultiLineString', coordinates: out.filter(x => x.length > 1) } }; };
      const dark = mapLook.get() === 'dark';
      map.addSource('air', { type: 'geojson', data: seg(false) }); map.addSource('gnd', { type: 'geojson', data: seg(true) }); map.addSource('flown', { type: 'geojson', data: flownData() });
      map.addLayer({ id: 'air-c', type: 'line', source: 'air', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': dark ? '#000' : '#0b1220', 'line-width': 6, 'line-opacity': dark ? 0.7 : 0.5 } });
      map.addLayer({ id: 'air', type: 'line', source: 'air', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': dark ? '#4aa8ff' : '#1f7ae0', 'line-width': 3.2, 'line-opacity': started ? 0.35 : 1 } });
      map.addLayer({ id: 'gnd', type: 'line', source: 'gnd', layout: { 'line-join': 'round' }, paint: { 'line-color': dark ? '#a9b0bd' : '#5b6170', 'line-width': 2.6, 'line-dasharray': [1.5, 1.2] } });
      map.addLayer({ id: 'flown', type: 'line', source: 'flown', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': dark ? '#ffd166' : '#e0860b', 'line-width': 3.4 } });
    };
    const idxAt = T => { const i = LSQ.nearest(t, T); return t[i] > T && i > 0 ? i - 1 : i; };
    const flownData = () => { if (!started) return { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } }; const k = ci[idxAt(T)]; return { type: 'Feature', geometry: { type: 'LineString', coordinates: coords.slice(0, Math.max(0, k) + 1).map(c => [c[0], c[1]]) } }; };
    const place = (T2, force) => {
      T = Math.max(T0, Math.min(T1, T2));
      const i = idxAt(T), a = pos(i), b = coords[Math.min(coords.length - 1, ci[i] + 1)];
      let lon = a[0], lat = a[1];
      if (b && b !== a && t[b[2]] > t[a[2]]) { const f = Math.max(0, Math.min(1, (T - t[a[2]]) / (t[b[2]] - t[a[2]]))); lon += (b[0] - a[0]) * f; lat += (b[1] - a[1]) * f; }
      const hd = S.hdg && Number.isFinite(S.hdg[i]) ? S.hdg[i] : 0;
      if (jet) { jet.setLngLat([lon, lat]); bmsJet(jet, '#f5f7fa', hd, map && map.getBearing()); jet.getElement().style.display = ''; }
      const fol = q('.mpfollow input').checked; if (map) followJet(map, fol && playing, fol && (playing || force) ? [lon, lat] : null, force);
      const now = performance.now();
      if (map && map.getSource('flown') && (force || now - lastFlown > 200)) { lastFlown = now; map.getSource('flown').setData(flownData()); }
      q('.mprange').value = Math.round((T - T0) / Math.max(1, T1 - T0) * 1000);
      const el = T - T0; q('.mpclock').textContent = `${clock(d.game[i])} · ${Math.floor(el / 60)}:${String(Math.floor(el % 60)).padStart(2, '0')}`;
      if (force || now - lastLim > 80) { lastLim = now; lim.update(g.LSQ.limitsAt(d, i, i + 1 < n ? Math.max(0, Math.min(1, (T - t[i]) / (t[i + 1] - t[i]))) : 0), 'Limits', clock(d.game[i])); }
      const cards = g.LSQ.cardAt(costs, T, null), key = cards.map(e => e.n).join(); if (key !== shown) { shown = key; q('[data-cost]').innerHTML = costHTML(cards); }
      const v = (k, f, u) => S[k] && Number.isFinite(S[k][i]) ? `<span><small>${u[0]}</small> <b>${f(S[k][i])}</b>${u[1] ? ' ' + u[1] : ''}</span>` : '';
      q('.mpnow').innerHTML = v('alt', x => Math.round(x).toLocaleString('en-US'), ['Altitude', 'ft']) + v('kias', x => Math.round(x), ['Speed', 'KIAS']) + v('vs', x => { const r = Math.round(x) || 0; return (r > 0 ? '+' : '') + r.toLocaleString('en-US'); }, ['Vertical speed', 'fpm']) + v('g', x => x.toFixed(1), ['G', '']) + `<span><small>Heading</small> <b>${String(Math.round(hd + 360) % 360).padStart(3, '0')}°</b></span>` + (S.ground && S.ground[i] ? '<span class="mpgnd">on the ground</span>' : '');
    };
    const start = () => {
      if (!started && map) { started = true; if (map.getLayer('air')) map.setPaintProperty('air', 'line-opacity', 0.35); }
      if (T >= T1) place(T0, true);
      playing = true; q('[data-play]').textContent = '❚❚'; last = performance.now();
      const step = now => { if (!playing) return; place(T + (now - last) / 1000 * speed); last = now; if (T >= T1) { stop(); return; } raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    };
    const setSpeed = v => { speed = v; panel.querySelectorAll('[data-spd]').forEach(b => b.classList.toggle('on', +b.dataset.spd === v)); };
    setSpeed(speed);
    const setLook = v => panel.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === v));
    setLook(mapLook.get());
    loadMapLib().then(ml => {
      if (dead) return;
      map = new ml.Map({ container: box, style: g.LSQ_MAP_STYLE || MAP_STYLES[mapLook.get()], attributionControl: { compact: false, customAttribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a>' }, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 });
      map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      dragUnfollows(map, q('.mpfollow input'));
      map.addControl(new ml.ScaleControl({ unit: 'nautical' }), 'bottom-right'); // v1.1.0: the lower left is for Limits
      map.on('error', () => { if (!loaded && !dead && map && !map.isStyleLoaded()) { dispose(); fail(); } });
      map.on('load', () => {
        if (dead) return; loaded = true; clearTimeout(timer); msg.style.display = 'none';
        if (fbx) { fbx.remove(); fbx = null; } ctl(true);
        addTrack();
        for (const e of marks) {
          const c = pos(e.i), el = evTag(e, e.n); el.dataset.mk = e.n; el.dataset.tip += ' · click: this moment in the Flight tab';
          el.onclick = ev => { ev.stopPropagation(); goEv(e.n); };
          new ml.Marker({ element: el, anchor: 'bottom-left', offset: [-1, 0] }).setLngLat([c[0], c[1]]).addTo(map);
        }
        wireChips(panel, box);
        const je = bjEl(); je.style.display = 'none';
        jet = new ml.Marker({ element: je }).setLngLat([coords[0][0], coords[0][1]]).addTo(map);
        let x0 = 180, x1 = -180, y0 = 90, y1 = -90; for (const [x, y] of coords) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        map.fitBounds([[x0, y0], [x1, y1]], { padding: lim.pad(x1 - x0, mercY(y1) - mercY(y0)), duration: 0, maxZoom: 13 });
        place(T0); jet.getElement().style.display = '';
      });
      panel.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { const v = b.dataset.look; if (v === mapLook.get() || !map) return; mapLook.set(v); setLook(v); map.setStyle(g.LSQ_MAP_STYLE || MAP_STYLES[v]); map.once('style.load', () => { addTrack(); place(T, true); }); });
      if (g.ResizeObserver) { const ro = new ResizeObserver(() => { if (dead || !box.isConnected) { ro.disconnect(); if (!dead) dispose(); return; } if (map) map.resize(); }); ro.observe(box); }
    }).catch(() => { if (!loaded && !dead) { dispose(); fail(); } });
    q('[data-play]').onclick = () => playing ? stop() : start();
    panel.querySelectorAll('[data-spd]').forEach(b => b.onclick = () => setSpeed(+b.dataset.spd));
    q('.mprange').oninput = e => { if (!started && map) { started = true; if (map.getLayer('air')) map.setPaintProperty('air', 'line-opacity', 0.35); } place(T0 + e.target.value / 1000 * (T1 - T0), true); };
    panel.tabIndex = -1; panel.onkeydown = e => { if (e.code === 'Space' && !/INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); playing ? stop() : start(); } };
  }

  // v0.9.8: event tags on the maps, coloured by class as in a flight-data programme: event (grey), finding (yellow),
  // minor (orange), major (red), critical (dark red). The chips of the legend show or hide a class.
  const CLS = [['info', 'Event'], ['finding', 'Finding'], ['minor', 'Minor'], ['major', 'Major'], ['critical', 'Critical']];
  const clsOf = e => CLS.some(c => c[0] === e.severity) ? e.severity : 'info';
  const shortTitle = t => { t = String(t || ''); return t.length > 26 ? t.slice(0, 24) + '…' : t; };
  function evTag(e, n, extra) { const el = document.createElement('button'); el.className = 'evtag c-' + clsOf(e); el.dataset.cls = clsOf(e); el.innerHTML = `<b>${esc(n)}</b><span>${esc(shortTitle(e.title))}</span><i></i>`; el.dataset.tip = (extra ? extra + ': ' : '') + e.title + (e.detail ? ' · ' + e.detail : ''); return el; }
  function clsChips(list, root) {
    const count = k => list.filter(e => clsOf(e) === k).length;
    return `<div class="evchips">${CLS.filter(([k]) => count(k)).map(([k, l]) => `<button class="evchip c-${k} on" data-chip="${k}" data-tip="Show or hide the ${l.toLowerCase()} tags on the map.">${l} <b>${count(k)}</b></button>`).join('')}<label class="evlab" data-tip="Show the names on the tags, or only their numbers."><input type="checkbox" checked> Names</label></div>`;
  }
  function wireChips(root, box) {
    const hidden = new Set();
    root.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => { const k = b.dataset.chip; hidden.has(k) ? hidden.delete(k) : hidden.add(k); b.classList.toggle('on', !hidden.has(k)); box.querySelectorAll('.evtag').forEach(t => t.style.display = hidden.has(t.dataset.cls) ? 'none' : ''); });
    const nm = root.querySelector('.evlab input'); if (nm) nm.onchange = () => box.classList.toggle('evnonames', !nm.checked);
  }
  // v0.9.8: Flight replay: every aircraft of a squadron flight on one map, on one clock (the BMS clock, which is
  // the same for every pilot of a multiplayer flight). One colour per position, the same everywhere.
  // tracks: [{ pos (0-3), label, d (from LSQ.parseTrace), events: from LSQ.flightEvents }] (LSQ_UI.replayTrack)
  const POS_COL = ['#3b8bff', '#3fbf6a', '#f08a3c', '#b07cff'], POS_NAME = ['#1', '#2', '#3', '#4'];
  // replayClock: each sample on the BMS clock (the same for every pilot of a multiplayer flight). The BMS clock
  // comes in whole seconds; between pauses (or a change of time acceleration) "BMS clock - sample time" is a
  // constant, and the largest value of the stretch is that constant to a fraction of a second.
  function replayClock(d) {
    const n = d.t.length, G = new Float64Array(n), off = new Float64Array(n), A = new Float64Array(n);
    let add = 0;
    for (let i = 0; i < n; i++) { if (i && d.game[i] + add < G[i - 1] - 43200) add += 86400; G[i] = d.game[i] + add; off[i] = G[i] - d.t[i]; }
    for (let a = 0; a < n;) {
      let b = a + 1; while (b < n && Math.abs(off[b] - off[b - 1]) <= 1.5) b++;
      let m = -Infinity; for (let i = a; i < b; i++) if (off[i] > m) m = off[i];
      for (let i = a; i < b; i++) A[i] = d.t[i] + m;
      a = b;
    }
    return A;
  }
  g.LSQ_replayClock = replayClock;
  // v1.1.2: o.flights: [{ name }] = a Mission replay: one colour for each flight (track.flt), names 1-1, 1-2, 2-1…, a tick
  // to hide a flight. o.near: also the near misses (indication only).
  const FLT_COL = ['#3b8bff', '#f08a3c', '#3fbf6a', '#e05fc4', '#f2d14c', '#4fd6d6', '#b07cff', '#ff6b6b', '#c8d0da', '#9bcf3f'];
  const NEAR_TIP = 'Indication only: no points, and it is not kept anywhere. Two aircraft of the squadron less than 500 ft from each other, passing at more than 100 kt. It is worked out from about one sample a second and the lag between the PCs, so the distance is approximate. Nothing is shown where the data of one of them stood still or are missing.';
  function mountReplay(el, tracks0, clock, o = {}) {
    closeMaps();
    let ref = null;
    const tracks = tracks0.map(tr => {
      const d = tr.d, S = d.s, n = d.t.length, coords = [], RA = replayClock(d);
      // a flight that started just before midnight and one just after: the same day on the replay
      let shift = 0; if (n) { if (ref === null) ref = RA[0]; else if (RA[0] - ref > 43200) shift = -86400; else if (ref - RA[0] > 43200) shift = 86400; }
      for (let i = 0; i < n; i++) if (Number.isFinite(S.lat && S.lat[i]) && Number.isFinite(S.lon[i]) && (S.lat[i] || S.lon[i])) coords.push({ A: RA[i] + shift, lon: S.lon[i], lat: S.lat[i], i });
      return { ...tr, coords, RA: Array.from(RA, v => v + shift), col: (o.flights ? FLT_COL[tr.flt % FLT_COL.length] : POS_COL[tr.pos]) || '#ccc', nm: o.flights ? `${tr.flt + 1}-${tr.pos + 1}` : POS_NAME[tr.pos] || '' };
    }).filter(tr => tr.coords.length > 1);
    if (!tracks.length) { el.innerHTML = '<div class="empty">No flight data with a position on the map (flights flown before v0.9.8 have none).</div>'; return; }
    const A0 = Math.min(...tracks.map(tr => tr.coords[0].A)), A1 = Math.max(...tracks.map(tr => tr.coords[tr.coords.length - 1].A));
    const at = (tr, A) => { const c = tr.coords; if (A < c[0].A - 2 || A > c[c.length - 1].A + 2) return null; let a = 0, b = c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (c[m].A <= A) a = m; else b = m; }
      const p = c[a], q = c[b], f = q.A > p.A ? Math.max(0, Math.min(1, (A - p.A) / (q.A - p.A))) : 0; return { lon: p.lon + (q.lon - p.lon) * f, lat: p.lat + (q.lat - p.lat) * f, i: f < 0.5 ? p.i : q.i, k: a }; };
    // v1.1.0: the sample of a track at the time A (also where it has no position), and the moment of an event: the peak of an
    // over-G, not the second in which it was written down
    const sampleAt = (tr, A) => { const c = tr.RA; if (!c.length || A < c[0] - 2 || A > c[c.length - 1] + 2) return null; let a = 0, b = c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= A) a = m; else b = m; }
      if (b > a && A >= c[b]) return { i: b, f: 0 }; return { i: a, f: b > a && c[b] > c[a] ? Math.max(0, Math.min(1, (A - c[a]) / (c[b] - c[a]))) : 0 }; };
    const momentOf = (tr, e, A) => { if (!['overg', 'gearspeed', 'tirespeed'].includes(e.kind)) return A; const i = g.LSQ.eventMoment(tr.d, e); return i >= 0 && Math.abs(tr.RA[i] - A) < 20 ? tr.RA[i] : A; };
    const evs = [];
    for (const tr of tracks) for (const e of tr.events || []) if (e.gameTime >= 0) { let A = e.gameTime; while (A < A0 - 43200) A += 86400; while (A > A1 + 43200) A -= 86400; A = momentOf(tr, e, A); const p = at(tr, A); if (p) evs.push({ ...e, A, at: A, tr, p }); }
    if (o.near) for (const n of g.LSQ.nearMisses(tracks.map(tr => ({ p: tr.coords.map(c => ({ A: c.A, lat: c.lat, lon: c.lon, alt: tr.d.s.alt ? tr.d.s.alt[c.i] : NaN, air: !(tr.d.s.ground && tr.d.s.ground[c.i]), ok: !(tr.d.s.frozen && tr.d.s.frozen[c.i]) && !(tr.d.cut && tr.d.cut[c.i]) })) })))) {
      const x = tracks[n.a], y = tracks[n.b], ft = n.ft < 100 ? 'under 100 ft' : `about ${Math.round(n.ft / 50) * 50} ft`; // never closer than the data can tell
      evs.push({ kind: 'near', severity: 'info', title: `Near miss · ${ft}`, detail: `${x.nm} ${x.label} and ${y.nm} ${y.label}, relative speed about ${Math.round(n.kt / 50) * 50} kt. ${NEAR_TIP}`, A: n.A, at: n.A, tr: x, tr2: y, p: { lon: n.lon, lat: n.lat, i: 0, k: 0 } });
    }
    evs.sort((a, b) => a.A - b.A);
    const hid = new Set(), shows = e => !hid.has(e.tr.flt) && !(e.tr2 && hid.has(e.tr2.flt)), who = e => e.tr.nm + (e.tr2 ? ' / ' + e.tr2.nm : '');
    const acBtn = (tr, j) => `<button class="rpac" data-ac="${j}" data-tip="Click: follow this aircraft."><i style="background:${tr.col}"></i><span><b>${esc(tr.nm)} ${esc(tr.label)}</b><small class="num" data-acnow="${j}"></small></span></button>`;
    const acList = o.flights ? o.flights.map((f, k) => { const l = tracks.map((tr, j) => (tr.flt === k ? acBtn(tr, j) : '')).join(''); return (l || f.none) && `<label class="rpfl" data-tip="Show or hide this flight: its aircraft, tracks and events."><input type="checkbox" checked data-flt="${k}"><i style="background:${FLT_COL[k % FLT_COL.length]}"></i><b>Flight ${k + 1}</b><span>${esc(f.name)}</span></label><div data-fltl="${k}">${l}</div>${f.none ? `<div class="hint" style="margin:0 0 4px 26px">No replay data: ${esc(f.none)}</div>` : ''}`; }).join('') : tracks.map(acBtn).join('');
    el.innerHTML = `<div class="vw mpw"><div class="mpmap"><div class="mpview"><div class="mpbox"></div><div class="mpmsg">Loading the map…</div>
      <div class="mplook vseg"><button data-look="dark" data-tip="Dark map.">Dark</button><button data-look="light" data-tip="Light map.">Light</button>${LIM_BTN}</div></div>
      <div class="mpctl"><button class="mpplay" data-play data-tip="Play the flight: every aircraft flies its track on the same clock. Space: play / pause.">▶</button>
        <span class="vseg mpspd">${SPEEDS.map(v => `<button data-spd="${v}" data-tip="${v === 1 ? 'Real time.' : v + ' times faster than real time.'}">${v}×</button>`).join('')}</span>
        <input type="range" class="mprange" min="0" max="1000" value="0" data-tip="Drag to move in time.">
        <span class="mpclock num"></span>
        <label class="mpfollow" data-tip="Keep the chosen aircraft in the middle of the map (click a line on the right to choose it). The mouse wheel zooms around it. Drag the map to look around: Follow goes off."><input type="checkbox"> Follow</label></div>${clsChips(evs)}</div>
      <div class="rpside"><div class="apsec${o.flights ? ' rpfls' : ''}"><h4>${o.flights ? 'Flights' : 'Aircraft'}</h4>${acList}</div>
        <div class="apsec rpev"><h4>Events</h4>${evs.length ? evs.map((e, j) => `<button class="rpe" data-rpe="${j}" data-tip="${esc(e.kind === 'near' ? e.detail : 'Click: this moment.')}"><i style="background:${e.tr.col}"></i><em class="evdot c-${clsOf(e)}"></em><span><b>${esc(e.title)}</b><small class="num">${esc(who(e))} · ${clock(e.A)}</small></span></button>`).join('') : '<div class="empty">No events with their moment.</div>'}</div><div data-cost></div></div></div>`;
    const lim = limitsOn(el, el.querySelector('.mpview')); let shown = '', pin = null, lastLim = 0;
    const q = x => el.querySelector(x), box = q('.mpbox'), msg = q('.mpmsg');
    let map = null, jets = [], playing = false, speed = 8, A = A0, raf = 0, last = 0, lastLine = 0, follow = 0, started = false; const marks = []; let calm = null; // a near miss that was clicked: it costs nothing, so no card of an older event
    const stop = () => { playing = false; cancelAnimationFrame(raf); if (map) followJet(map, false); q('[data-play]').textContent = '▶'; };
    const flown = tr => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: started ? tr.coords.filter(c => c.A <= A).map(c => [c.lon, c.lat]) : [] } });
    const addTracks = () => {
      const dark = mapLook.get() === 'dark';
      tracks.forEach((tr, j) => {
        map.addSource('t' + j, { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: tr.coords.map(c => [c.lon, c.lat]) } } });
        map.addSource('f' + j, { type: 'geojson', data: flown(tr) });
        map.addLayer({ id: 't' + j + 'c', type: 'line', source: 't' + j, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': dark ? '#000' : '#0b1220', 'line-width': 5, 'line-opacity': dark ? 0.6 : 0.35 } });
        map.addLayer({ id: 't' + j, type: 'line', source: 't' + j, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': tr.col, 'line-width': 2.4, 'line-opacity': started ? 0.3 : 0.9 } });
        map.addLayer({ id: 'f' + j, type: 'line', source: 'f' + j, layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': tr.col, 'line-width': 3.4 } });
      });
    };
    const place = (A2, force) => {
      A = Math.max(A0, Math.min(A1, A2));
      tracks.forEach((tr, j) => {
        const p = at(tr, A), now = el.querySelector(`[data-acnow="${j}"]`), S = tr.d.s;
        if (jets[j]) { const e = jets[j].getElement(); if (p) { jets[j].setLngLat([p.lon, p.lat]); bmsJet(jets[j], tr.col, S.hdg && Number.isFinite(S.hdg[p.i]) ? S.hdg[p.i] : 0, map && map.getBearing()); e.style.display = ''; } else e.style.display = 'none'; }
        if (now) now.textContent = p ? [S.alt ? Math.round(S.alt[p.i]).toLocaleString('en-US') + ' ft' : '', S.kias ? Math.round(S.kias[p.i]) + ' KIAS' : '', S.ground && S.ground[p.i] ? 'on the ground' : ''].filter(Boolean).join(' · ') : 'not in the air yet / ended';
        if (j === follow && p && map) { const fol = q('.mpfollow input').checked; followJet(map, fol && playing, fol && (playing || force) ? [p.lon, p.lat] : null, force); }
      });
      const t = performance.now(), tf = tracks[follow];
      if (force || t - lastLim > 80) { lastLim = t; const sp = sampleAt(tf, A); lim.update(sp && g.LSQ.limitsAt(tf.d, sp.i, sp.f), `${tf.nm} ${tf.label}`, clock(A)); }
      const cards = calm && Math.abs(A - calm.A) < 1 ? [] : g.LSQ.cardAt(o.flights ? evs.filter(shows) : evs, A, pin), key = cards.map(e => evs.indexOf(e)).join(); if (pin && !cards.includes(pin)) pin = null; if (key !== shown) { shown = key; q('[data-cost]').innerHTML = costHTML(cards, e => `<i style="background:${e.tr.col}"></i>${esc(e.tr.nm)} · `); }
      if (map && (force || t - lastLine > 250)) { lastLine = t; tracks.forEach((tr, j) => { const s = map.getSource('f' + j); if (s) s.setData(flown(tr)); }); }
      q('.mprange').value = Math.round((A - A0) / Math.max(1, A1 - A0) * 1000);
      const e2 = A - A0; q('.mpclock').textContent = `${clock(A)} · ${Math.floor(e2 / 60)}:${String(Math.floor(e2 % 60)).padStart(2, '0')}`;
    };
    // v1.1.2: a flight that is not ticked: no aircraft, track, tag or event
    const hide = () => {
      tracks.forEach((tr, j) => { const h = hid.has(tr.flt); if (jets[j]) jets[j].getElement().classList.toggle('flth', h); if (map) for (const id of ['t' + j + 'c', 't' + j, 'f' + j]) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', h ? 'none' : 'visible'); });
      evs.forEach((e, j) => { const h = !shows(e); if (marks[j]) marks[j].classList.toggle('flth', h); el.querySelector(`[data-rpe="${j}"]`).classList.toggle('flth', h); });
      el.querySelectorAll('[data-fltl]').forEach(d => d.classList.toggle('flth', hid.has(+d.dataset.fltl)));
      if (hid.has(tracks[follow].flt)) { const j = tracks.findIndex(tr => !hid.has(tr.flt)); if (j >= 0) setFollow(j); }
      if (pin && !shows(pin)) pin = null; place(A, true);
    };
    const begin = () => { if (!started && map) { started = true; tracks.forEach((tr, j) => { if (map.getLayer('t' + j)) map.setPaintProperty('t' + j, 'line-opacity', 0.3); }); } };
    const start = () => { begin(); if (A >= A1) place(A0, true); playing = true; q('[data-play]').textContent = '❚❚'; last = performance.now();
      const step = t => { if (!playing) return; place(A + (t - last) / 1000 * speed); last = t; if (A >= A1) { stop(); return; } raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); };
    const setSpeed = v => { speed = v; el.querySelectorAll('[data-spd]').forEach(b => b.classList.toggle('on', +b.dataset.spd === v)); };
    const setLook = v => el.querySelectorAll('[data-look]').forEach(b => b.classList.toggle('on', b.dataset.look === v));
    const setFollow = j => { follow = j; el.querySelectorAll('[data-ac]').forEach(b => b.classList.toggle('on', +b.dataset.ac === j)); };
    setSpeed(speed); setLook(mapLook.get()); setFollow(0);
    let loaded = false, dead = false; const timer = setTimeout(() => { if (!loaded && !dead) msg.textContent = 'The map is slow to load (internet)… please wait.'; }, 12000);
    const dispose = () => { liveMaps.delete(dispose); dead = true; clearTimeout(timer); stop(); if (map) { try { map.remove(); } catch (e) { /* gone */ } map = null; jets = []; } };
    liveMaps.add(dispose);
    const failed = () => { dispose(); lim.hide(); msg.style.display = ''; msg.textContent = 'The map could not be loaded.'; };
    loadMapLib().then(ml => {
      if (dead) return;
      map = new ml.Map({ container: box, style: g.LSQ_MAP_STYLE || MAP_STYLES[mapLook.get()], attributionControl: { compact: false, customAttribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a>' }, dragRotate: false, pitchWithRotate: false, fadeDuration: 0 });
      map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right');
      dragUnfollows(map, q('.mpfollow input'));
      map.addControl(new ml.ScaleControl({ unit: 'nautical' }), 'bottom-right'); // v1.1.0: the lower left is for Limits
      map.on('error', () => { if (!loaded && !dead && map && !map.isStyleLoaded()) failed(); });
      map.on('load', () => {
        if (dead) return; loaded = true; clearTimeout(timer); msg.style.display = 'none';
        addTracks();
        evs.forEach((e, j) => { const m = evTag(e, who(e), `${e.tr.nm} ${e.tr.label}`); marks[j] = m; m.style.setProperty('--pos', e.tr.col); m.classList.add('rp'); m.onclick = ev => { ev.stopPropagation(); el.querySelector(`[data-rpe="${j}"]`).click(); }; new ml.Marker({ element: m, anchor: 'bottom-left', offset: [-1, 0] }).setLngLat([e.p.lon, e.p.lat]).addTo(map); });
        wireChips(el, box);
        jets = tracks.map(tr => { const m = new ml.Marker({ element: bjEl(tr.nm, tr.col) }).setLngLat([tr.coords[0].lon, tr.coords[0].lat]).addTo(map); bmsJet(m, tr.col, 0, 0); return m; });
        let x0 = 180, x1 = -180, y0 = 90, y1 = -90; for (const tr of tracks) for (const c of tr.coords) { x0 = Math.min(x0, c.lon); x1 = Math.max(x1, c.lon); y0 = Math.min(y0, c.lat); y1 = Math.max(y1, c.lat); }
        map.fitBounds([[x0, y0], [x1, y1]], { padding: lim.pad(x1 - x0, mercY(y1) - mercY(y0)), duration: 0, maxZoom: 13 });
        place(A0, true); if (hid.size) hide();
      });
      el.querySelectorAll('[data-look]').forEach(b => b.onclick = () => { const v = b.dataset.look; if (v === mapLook.get() || !map) return; mapLook.set(v); setLook(v); map.setStyle(g.LSQ_MAP_STYLE || MAP_STYLES[v]); map.once('style.load', () => { addTracks(); place(A, true); if (hid.size) hide(); }); });
      if (g.ResizeObserver) { const ro = new ResizeObserver(() => { if (dead || !box.isConnected) { ro.disconnect(); if (!dead) dispose(); return; } if (map) map.resize(); }); ro.observe(box); }
    }).catch(() => { if (!loaded && !dead) failed(); });
    el.querySelectorAll('[data-flt]').forEach(c => c.onchange = () => { c.checked ? hid.delete(+c.dataset.flt) : hid.add(+c.dataset.flt); hide(); });
    q('[data-play]').onclick = () => playing ? stop() : start();
    el.querySelectorAll('[data-spd]').forEach(b => b.onclick = () => setSpeed(+b.dataset.spd));
    q('.mprange').oninput = e => { begin(); place(A0 + e.target.value / 1000 * (A1 - A0), true); };
    el.querySelectorAll('[data-ac]').forEach(b => b.onclick = () => { setFollow(+b.dataset.ac); q('.mpfollow input').checked = true; place(A, true); });
    el.querySelectorAll('[data-rpe]').forEach(b => b.onclick = () => { const e = evs[+b.dataset.rpe]; stop(); begin(); pin = e.cost ? e : null; calm = e.kind === 'near' ? e : null; setFollow(tracks.indexOf(e.tr)); place(e.A, true); if (map) map.setCenter([e.p.lon, e.p.lat]); });
    el.tabIndex = -1; el.onkeydown = e => { if (e.code === 'Space' && !/INPUT|BUTTON/.test(e.target.tagName)) { e.preventDefault(); playing ? stop() : start(); } };
    return { stop, close: dispose };
  }

  function mountViewer(el, { d, events = [], fields = [] }) {
    const t = d.t, n = t.length;
    if (!n) { el.innerHTML = '<div class="empty">No data.</div>'; return null; }
    const T0 = t[0], T1 = Math.max(t[n - 1], T0 + 0.1), box = !!d.game, has = k => d.s[k] && d.s[k].some(Number.isFinite);
    const nums = NUMS.filter(([k]) => has(k)), LONG = T1 - T0 > 90, MIN = 60;
    const top = has('alt') ? ['alt', 'Altitude', 'ft', n0, 200] : nums[0]; // older traces have no altitude
    if (!top) { el.innerHTML = '<div class="empty">No data.</div>'; return null; }
    const ground = !box && top[0] === 'alt' && has('agl'); // the last 60 s: also the height above the ground
    const sevCol = e => e.severity === 'major' || e.severity === 'critical' ? 'var(--bad)' : e.severity === 'minor' || e.severity === 'finding' ? 'var(--amber)' : 'var(--dim)';
    const list = events.map(e => ({ ...e, i: LSQ.eventMoment(d, e) })).sort((a, b) => (a.i < 0 ? 1e9 : a.i) - (b.i < 0 ? 1e9 : b.i)).map((e, j) => ({ ...e, n: j + 1, col: sevCol(e) }));
    const marks = list.filter(e => e.i >= 0), map = box ? mapSVG(d, marks, fields) : '';
    const frozen = d.s.frozen && d.s.frozen.some(Boolean);
    // v1.0.0: the rpm where the afterburner is on (flights recorded with v1.0.0 or newer)
    const abRpm = d.s.ab && d.s.rpm ? d.s.rpm.map((v, i) => d.s.ab[i] || (d.s.ab[i - 1] && !d.s.ab[i - 2]) ? v : NaN) : null; // a single sample gets the line to the next one
    const chart = (id, h, label) => `<div class="vch" data-ch="${id}" style="height:${h}px" tabindex="0" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="${Math.round(T1 - T0)}"><svg viewBox="0 0 ${W} ${h}" preserveAspectRatio="none"></svg><span class="hi"></span><span class="lo"></span><i class="vcur"></i><i class="vdot"></i></div>`;
    const apps = box && g.LSQ.approaches ? g.LSQ.approaches(d) : []; // v0.9.8
    // the sink rate of the card is the one of the landing event (the one the grade uses), when there is one
    for (const ap of apps) { const e = list.find(e => e.kind === 'landing' && e.i >= 0 && Math.abs(t[e.i] - t[ap.i]) <= 3 && Number.isFinite(Number(e.value))); if (e) ap.td.fpm = Math.round(Math.abs(Number(e.value))); }
    const hasLL = box && d.s.lat && d.s.lat.some(v => Number.isFinite(v) && v !== 0); // v0.9.8: flights recorded with lat / lon
    const tabs = apps.length || hasLL ? `<div class="vseg aptabs"><button data-tab="f" class="on" data-tip="The whole flight, second by second.">Flight</button>${hasLL ? '<button data-tab="m" class="mptab" data-tip="The whole flight on a real map, with every event at the place it happened, and a replay.">🗺 Map</button>' : ''}${apps.length ? `<button data-tab="a" data-tip="${esc('Every landing: the last 10 NM, the touchdown and the roll. ' + APPR_TIP)}">Approach &amp; Landing${apps.length > 1 ? ' (' + apps.length + ')' : ''}</button>` : ''}</div>` : '';
    el.innerHTML = tabs + `<div class="appanel" style="display:none"></div><div class="mppanel" style="display:none"></div><div class="vw${box ? ' bb' : ''}"><div class="vleft">
      <div class="vh"><b>${top[1]}</b><span class="num" data-now></span><strong class="num" data-top></strong></div>
      <div class="vtop">${chart('a', box ? 118 : 96, 'Time in the flight')}${marks.map(e => `<button class="vm" data-ev="${e.n}" style="border-color:${e.col}" data-tip="${esc(e.title)}">${e.n}</button>`).join('')}</div>
      <div class="meta vleg">${ground ? '<span><u style="border-top:2px solid var(--info)"></u> above sea level</span><span><u style="border-top:2px dashed var(--ok)"></u> above the ground</span>' : ''}${d.s.ground && d.s.ground.some(Boolean) ? '<span><u style="border-top:4px solid var(--dim)"></u> on the ground</span>' : ''}${frozen ? '<span style="background:rgba(224,178,74,.25);padding:0 4px;cursor:help" data-tip="Here the data of the aircraft stood still for a moment (multiplayer lag). The values in this part are old, they are not what the aircraft really did.">frozen data (multiplayer)</span>' : ''}</div>
      <div class="vnums">${nums.map(([k, name, u, , , tip]) => `<button data-k="${k}" data-tip="${esc(tip)} Click: its chart below."><small>${name}</small><b class="num"></b> <i>${u}</i></button>`).join('')}</div>
      <div class="vh"><b data-name></b>${abRpm ? `<span class="meta" data-abk style="display:none;cursor:help" data-tip="${esc(AB_TIP)}"><u style="border-top:4px solid var(--bad);display:inline-block;width:16px;vertical-align:middle"></u> afterburner</span>` : ''}${LONG ? `<span class="vseg"><button data-z="1" data-tip="The chart shows 1 minute around the white line.">1 minute</button><button data-z="" data-tip="The chart shows the whole flight.">Whole flight</button></span>` : ''}<strong class="num" data-val></strong></div>
      ${chart('b', box ? 132 : 112, 'Time in the chart')}<div class="vaxis num"><span></span><span></span><span></span></div></div>
      ${box ? `<div class="vright"><div class="vlist">${list.length ? list.map(e => `<button class="ve${e.i < 0 ? ' off' : ''}" data-ev="${e.n}"${e.i < 0 ? ' disabled' : ''}><em style="border-color:${e.col}">${e.n}</em><span><b>${esc(e.title)}</b><small class="num">${e.gameTime >= 0 ? clock(e.gameTime) : ''}</small>${e.detail ? `<small class="vd">${esc(e.detail)}</small>` : ''}</span></button>`).join('') : '<div class="empty">No events.</div>'}</div>${map ? map.svg : ''}</div>` : ''}</div>`;
    const q = s => el.querySelector(s), A = q('[data-ch="a"]'), B = q('[data-ch="b"]'), idx = v => LSQ.nearest(t, v);
    let cur = -1, a = T0, b = T1, minute = LONG, key = nums.length ? nums[0][0] : top[0], sel = 0, drawn = '', yb = () => 0;
    // one chart: the series ks of the time a..b, with the ground (grey) and the frozen data (amber)
    function draw(ch, ks, min, f, a, b) {
      const svg = ch.querySelector('svg'), H = svg.viewBox.baseVal.height, i0 = Math.max(0, idx(a) - 1), i1 = Math.min(n - 1, idx(b) + 1), x = v => (v - a) / (b - a) * W;
      let lo = Infinity, hi = -Infinity;
      for (const [k] of ks) for (let i = i0; i <= i1; i++) { const v = d.s[k][i]; if (v < lo) lo = v; if (v > hi) hi = v; }
      const none = !(hi >= lo); if (none) { lo = 0; hi = 1; }
      const mid = (lo + hi) / 2, half = Math.max(hi - lo, min) / 2, up = ch === A && marks.length ? 30 : 8, y = v => up + (H - up - 12) * (1 - (v - (mid - half)) / (2 * half));
      const band = (r, y, h, c, o) => `<rect x="${x(Math.max(a, r[0])).toFixed(1)}" y="${y}" width="${Math.max(1, x(Math.min(b, r[1])) - x(Math.max(a, r[0]))).toFixed(1)}" height="${h}" fill="${c}" opacity="${o}"/>`;
      const gnd = d.s.ground ? runs(t, d.s.ground, i0, i1) : [], frz = d.s.frozen ? runs(t, d.s.frozen, i0, i1).map(([p, r]) => [p - 0.5, r + (box ? 0 : 0.5)]) : [];
      svg.innerHTML = frz.map(r => band(r, 0, H, 'var(--amber)', 0.25)).join('') + gnd.map(r => band(r, H - 4, 4, 'var(--dim)', 0.9)).join('') +
        (ch === A ? marks.map(e => `<path d="M${x(t[e.i]).toFixed(1)},26V${H}" stroke="${e.col}" stroke-dasharray="3 4" opacity=".7" vector-effect="non-scaling-stroke"/>`).join('') : '') +
        ks.map(([k, c, dash]) => `<path d="${linePath(t, d.s[k], i0, i1, x, y)}" fill="none" stroke="var(${c})" stroke-width="2.2" vector-effect="non-scaling-stroke" stroke-linejoin="round"${dash ? ' stroke-dasharray="5 4"' : ''}/>`).join('') +
        (ch === B && ks[0][0] === 'rpm' && abRpm ? `<path data-abl d="${linePath(t, abRpm, i0, i1, x, y)}" fill="none" stroke="var(--bad)" stroke-width="3.4" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>` : '');
      ch.querySelector('.hi').textContent = none ? '' : f(hi); ch.querySelector('.lo').textContent = none || f(hi) === f(lo) ? '' : f(lo);
      ch.querySelector('.hi').style.top = up - 4 + 'px';
      return v => y(v) / H * 100;
    }
    const ya = draw(A, [[top[0], '--info'], ...(ground ? [['agl', '--ok', 1]] : [])], top[4], top[3], T0, T1);
    function place() { const w = A.clientWidth || W, m = el.querySelectorAll('.vm'); spread(marks.map(e => (t[e.i] - T0) / (T1 - T0) * w), w).forEach((x, i) => { m[i].style.left = (x / w * 100).toFixed(2) + '%'; }); }
    const cursor = (ch, x, y, v) => { ch.querySelector('.vcur').style.left = x + '%'; const o = ch.querySelector('.vdot'); o.style.left = x + '%'; o.style.top = y + '%'; o.style.display = Number.isFinite(v) ? '' : 'none'; };
    function set(i, from) {
      cur = Math.max(0, Math.min(n - 1, i));
      const T = t[cur], num = NUMS.find(x => x[0] === key) || top;
      if (!minute) { a = T0; b = T1; }
      else if (from !== 'chart' && (from || T < a || T > b) || b - a !== MIN) { a = Math.max(T0, Math.min(T1 - MIN, T - MIN / 2)); b = a + MIN; }
      const want = key + a + ':' + b;
      if (want !== drawn) { drawn = want; yb = draw(B, [[key, '--info']], num[4], num[3], a, b); q('.vaxis').querySelectorAll('span').forEach((s, j) => { const v = [a, (a + b) / 2, b][j]; s.textContent = box ? clock(d.game[idx(v)]) : `${Math.round(v)} s`; }); }
      const at = d.s[top[0]][cur], v = d.s[key][cur], say = (x, m) => Number.isFinite(x) ? `${m[3](x)}${m[2] === '°' ? '°' : m[2] ? ' ' + m[2] : ''}` : '—';
      cursor(A, (T - T0) / (T1 - T0) * 100, ya(at), at); cursor(B, (T - a) / (b - a) * 100, yb(v), v);
      const gear = d.s.gear ? ` · gear ${d.s.gear[cur] > 0.5 ? 'down' : 'up'}` : '';
      q('[data-now]').textContent = (box ? `${clock(d.game[cur])} · ${Math.floor((T - T0) / 60)}:${String(Math.floor((T - T0) % 60)).padStart(2, '0')}` : `${n1(T)} s`.replace('.0 s', ' s')) + gear;
      q('[data-top]').textContent = say(at, top); q('[data-val]').textContent = say(v, num) + (key === 'rpm' && d.s.ab && d.s.ab[cur] ? ' · AB' : ''); q('[data-name]').textContent = num[1]; const abk = q('[data-abk]'); if (abk) abk.style.display = key === 'rpm' ? '' : 'none';
      for (const x of nums) { const e = q(`[data-k="${x[0]}"]`), w = d.s[x[0]][cur]; e.classList.toggle('on', x[0] === key); e.querySelector('b').textContent = Number.isFinite(w) ? x[3](w) : '—'; }
      for (const ch of [A, B]) { ch.setAttribute('aria-valuenow', Math.round(T - T0)); ch.setAttribute('aria-valuetext', q('[data-now]').textContent); }
      el.querySelectorAll('[data-z]').forEach(x => x.classList.toggle('on', !!x.dataset.z === minute));
      if (map) { const [x, y, h] = map.at(cur); if (Number.isFinite(x)) q('[data-jet]').setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${h})`); }
      el.querySelectorAll('.ve, .vm').forEach(x => x.classList.toggle('on', +x.dataset.ev === sel));
    }
    function go(e) { // to the moment of an event, with the chart that explains it
      const k = LSQ.eventMeasure(e.kind); if (k && nums.some(x => x[0] === k)) key = k;
      sel = e.n; minute = LONG; set(e.i, 'event');
      const r = q('.ve.on'), l = q('.vlist'); if (r && l) { if (r.offsetTop < l.scrollTop) l.scrollTop = r.offsetTop; else if (r.offsetTop + r.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = r.offsetTop + r.offsetHeight - l.clientHeight; }
    }
    el.querySelectorAll('[data-ev]').forEach(x => x.addEventListener('click', () => { const e = list[+x.dataset.ev - 1]; if (e && e.i >= 0) go(e); }));
    el.querySelectorAll('[data-k]').forEach(x => x.onclick = () => { key = x.dataset.k; set(cur); });
    el.querySelectorAll('[data-z]').forEach(x => x.onclick = () => { minute = !!x.dataset.z; set(cur, 'zoom'); });
    for (const ch of [A, B]) {
      const pick = e => { const r = ch.getBoundingClientRect(), [p, o] = ch === A ? [T0, T1] : [a, b]; sel = 0; set(idx(p + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (o - p)), ch === B ? 'chart' : 'top'); };
      ch.onpointerdown = e => { ch.setPointerCapture(e.pointerId); pick(e); };
      ch.onpointermove = e => { if (e.buttons & 1) pick(e); };
    }
    q('.vw').onkeydown = e => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (s) { e.preventDefault(); sel = 0; set(cur + s); } };
    if (g.ResizeObserver && marks.length) new ResizeObserver(place).observe(A);
    place();
    const first = marks.find(e => e.severity !== 'info') || marks[marks.length - 1]; // the Black Box opens at the first finding
    if (box && first) go(first); else set(box ? 0 : idx(0));
    if (box) A.focus({ preventScroll: true });
    if (apps.length || hasLL) { // v0.9.8: the Map and the Approach & Landing tabs
      const panel = el.querySelector('.appanel'), mpanel = el.querySelector('.mppanel'), vw = el.querySelector('.vw');
      const show = k => mountAppr(panel, d, apps, k, clock, a => { tab('f'); key = 'vs'; sel = 0; minute = LONG; set(a.i, 'event'); });
      const tab = w => { el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === w)); panel.style.display = w === 'a' ? '' : 'none'; mpanel.style.display = w === 'm' ? '' : 'none'; vw.style.display = w === 'f' ? '' : 'none'; if (w === 'f') place(); };
      el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
        const w = b.dataset.tab, first = w === 'a' ? !panel.innerHTML : w === 'm' ? !mpanel.innerHTML : false;
        tab(w);
        if (first && w === 'a') show(apps.length - 1);
        if (first && w === 'm') mountMap(mpanel, d, list, fields, e => { tab('f'); go(e); }, () => { const m = mapSVG(d, marks, fields); return m ? m.svg : ''; }, clock);
        if (w !== 'm' && mpanel._stop) mpanel._stop();
      });
    }
    return { set, get index() { return cur; } };
  }
  g.mountViewer = mountViewer;
  g.mountReplay = mountReplay;
})(typeof globalThis !== 'undefined' ? globalThis : window);
