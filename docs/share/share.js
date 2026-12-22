// Live Σquadron: a shared flight (v1.1.0). The address is …/share/#<token>: what is after # never goes to GitHub.
// The table, the replay, Limits and What it cost are the ones of the program (dossier.js, viewer.js).
"use strict";
(function () {
  const SERVER = 'https://live-squadron.mystic16th.workers.dev';
  const { esc, tip, date, debriefHTML, tapeBtn, replayTrack, tooltips } = LSQ_UI, $ = id => document.getElementById(id);
  const sn = n => 'S/N ' + String(Number(n) || 0).padStart(3, '0'), GONE = 'This link is no longer available.';
  const say = (t, more) => { if (window.LSQ_closeMaps) LSQ_closeMaps(); $('page').innerHTML = `<div class="card"><div class="empty">${esc(t)}${more ? `<div class="hint">${esc(more)}</div>` : ''}</div></div>`; };
  tooltips($('tip'));
  document.addEventListener('click', e => { const b = e.target.closest('[data-tape]'); if (b && /^[\w-]{11}$/.test(b.dataset.tape)) window.open('https://www.youtube.com/watch?v=' + b.dataset.tape, '_blank', 'noopener,noreferrer'); });
  const clock = s => { s = Math.max(0, Math.floor(s)) % 86400; return [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':') + 'Z'; };
  // one trace: gzip, as the server keeps it
  async function trace(t, id) {
    const r = await fetch(`${SERVER}/api/shared/trace?t=${encodeURIComponent(t)}&f=${encodeURIComponent(id)}`, { referrerPolicy: 'no-referrer' });
    if (!r.ok) throw new Error('no trace');
    return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();
  }
  let turn = 0;
  const head = (q, title) => `<div class="shead"><img src="${esc(/^data:image\/(png|jpeg|webp);base64,/.test(q.patch || '') ? q.patch : 'favicon.png')}" alt=""><div><h1>${esc(title)}</h1><div class="sub">${esc(q.name)}${q.wing ? ' · ' + esc(q.wing) : ''} · ${esc(q.acType)}</div></div></div>`;
  // v1.1.2: a whole mission: one replay with every flight, then the Debrief of each flight
  async function mission(d, t, me) {
    const vs = d.flights.map(x => LSQ.debrief({ group: x.group, members: x.members, maint: [] }, x.flights, Date.now()));
    const ac = vs.flatMap((v, k) => v.positions.map(p => ({ k, p, f: p.reports.length ? p.reports[p.reports.length - 1].flight : null }))).filter(x => x.f), some = ac.some(x => x.f.trace);
    document.title = `Mission · ${d.squadron.name} · Live Σquadron`;
    $('page').innerHTML = head(d.squadron, 'Mission') + `<div class="card"><h3 style="margin-bottom:10px"${tip('All the flights of this mission on one map, on the same clock, one colour for each flight. The names are flight - position: 2-1 is Flight 2, #1. Untick a flight to hide it.')}>Mission replay · ${vs.length} flights · ${ac.length} aircraft</h3><div id="replay"><div class="empty">${some ? 'Loading the replay…' : 'The replay data of this mission are no longer kept.'}</div></div></div>`
      + vs.map((v, k) => `<div class="card"><h3 style="margin-bottom:10px">Flight ${k + 1} · ${esc(v.type || 'Flight')}</h3><div class="stable">${debriefHTML(v, { pilot: n => esc(n), name: n => esc(n), serial: n => `<span class="num">${sn(n)}</span>`, tape: tapeBtn })}</div></div>`).join('');
    const tracks = [], miss = vs.map(() => []);
    for (const { k, p, f } of ac) if (f.trace) { try { tracks.push({ ...replayTrack(p.i, f, await trace(t, f.id), sn(f.serial)), flt: k }); } catch (e) { miss[k].push(`#${p.i + 1} ${p.pilot || ''}`); } if (me !== turn) return; } else miss[k].push(`#${p.i + 1} ${p.pilot || ''}`);
    if (tracks.length) mountReplay($('replay'), tracks, clock, { flights: vs.map((v, k) => ({ none: miss[k].join(', '), name: `${v.type || 'Flight'} · ${(v.positions[0] || {}).pilot || ''}` })) });
    else if (some) $('replay').innerHTML = '<div class="empty">The replay could not be loaded. Open the link again.</div>';
  }
  async function show() {
    const me = ++turn; let t; try { t = decodeURIComponent(location.hash.slice(1).trim()); } catch (e) { return say(GONE); } // a link cut in the middle
    if (!t) return say('No flight in this address.', 'Ask for the whole link: it ends with a long code after #.');
    let d;
    try {
      const r = await fetch(`${SERVER}/api/shared?t=${encodeURIComponent(t)}`, { referrerPolicy: 'no-referrer' });
      d = await r.json(); if (me !== turn) return;
      if (r.status === 404) return say(GONE);
      if (!r.ok) return say(d.error || 'The server did not answer.', 'Try again in a few minutes.');
    } catch (e) { if (me === turn) say('The server cannot be reached.', 'Check your internet connection and open the link again.'); return; }
    if (d.mission) return mission(d, t, me);
    const v = LSQ.debrief({ group: d.group, members: d.members, maint: [] }, d.flights, Date.now()), q = d.squadron;
    document.title = `${v.type || 'Flight'} · ${q.name} · Live Σquadron`;
    const fl = v.positions.map(p => ({ p, f: p.reports.length ? p.reports[p.reports.length - 1].flight : null })).filter(x => x.f), none = fl.filter(x => !x.f.trace);
    $('page').innerHTML = head(q, v.type || 'Flight') + `<div class="card"><div class="stable">${debriefHTML(v, { pilot: n => esc(n), name: n => esc(n), serial: n => `<span class="num">${sn(n)}</span>`, tape: tapeBtn })}</div></div>
      <div class="card"><h3 style="margin-bottom:10px"${tip('Every aircraft of this flight on one map, on the same clock, each in the colour of its position. Press ▶. Click an aircraft to follow it, or an event to go to its moment.')}>Flight replay</h3><div id="replay"><div class="empty">${none.length === fl.length ? 'The replay data of this flight are no longer kept.' : 'Loading the replay…'}</div></div>${none.length && none.length < fl.length ? `<div class="hint">${none.map(x => `No replay for #${x.p.i + 1}`).join(' · ')}</div>` : ''}</div>`;
    const tracks = [];
    for (const { p, f } of fl) if (f.trace) { try { tracks.push(replayTrack(p.i, f, await trace(t, f.id), sn(f.serial))); } catch (e) { /* this aircraft is left out */ } if (me !== turn) return; }
    if (tracks.length) mountReplay($('replay'), tracks, clock);
    else if (none.length < fl.length) $('replay').innerHTML = '<div class="empty">The replay could not be loaded. Open the link again.</div>';
  }
  addEventListener('hashchange', show);
  show();
})();
