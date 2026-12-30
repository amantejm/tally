'use strict';
const $ = i => document.getElementById(i), KEY = 'tally-v1';
const el = (t, o = {}, ...k) => { const { aria, ...r } = o, e = Object.assign(document.createElement(t), r); for (const a in aria) e.setAttribute('aria-' + a, aria[a]); e.append(...k); return e };
const icon = d => { const s = el('span'); s.innerHTML = `<svg viewBox="0 0 24 24">${d}</svg>`; return s.firstChild };
const I = { minus: '<path d="M5 12h14"/>', plus: '<path d="M5 12h14M12 5v14"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  pad: '<g class="dots">' + [3, 8, 13].flatMap(y => [4, 10, 16].map(x => `<rect x="${x}" y="${y}" width="4" height="4" rx="1"/>`)).join('') + '<rect x="10" y="18" width="4" height="4" rx="1"/></g>' };

// Themes: ten base colors each, then lighter and darker versions for bigger groups
const THEMES = {
  Classic: { bg: '#000000', panel: '#1b1f3a', ink: '#ffffff', soft: '#aab0cf', key: '#39406b', acc: '#8fa8ff', on: '#0b1030', c: ['#ff4d6a', '#2a66ff', '#35a7ff', '#45dc82', '#d2f53c', '#ffa04d', '#cf4dff', '#7440ff', '#ffdd33', '#14c9c0'] },
  Pastel: { bg: '#ffffff', panel: '#f6f0fb', ink: '#33294a', soft: '#6c6180', key: '#e4d8f3', acc: '#7a4fc0', on: '#ffffff', c: ['#ffc2d1', '#bcd7ff', '#c9f0d0', '#fff0a8', '#e2ccff', '#ffd6b0', '#b5ece8', '#f6c4ee', '#dcebaa', '#d0d4f7'] },
  Neon: { bg: '#08060f', panel: '#181328', ink: '#f6f2ff', soft: '#aba2c8', key: '#322950', acc: '#39ff88', on: '#04150b', c: ['#ff3d7f', '#2de2ff', '#39ff88', '#fff23d', '#c86bff', '#ff8a2b', '#7d8bff', '#ff5cf4', '#b6ff2e', '#ff5a4d'] },
  Ocean: { bg: '#04222f', panel: '#0b3a4d', ink: '#effbff', soft: '#9cc5d3', key: '#16566f', acc: '#ff8a70', on: '#2b0d05', c: ['#ff7f66', '#1c7fc4', '#2cc5bd', '#f6d9a8', '#7fd3f7', '#0f9a8a', '#ffb39c', '#4f8df0', '#a5ecd9', '#d9566b'] },
  Retro: { bg: '#f8e9c8', panel: '#fff6e0', ink: '#3b2314', soft: '#765842', key: '#ecd19a', acc: '#a63f14', on: '#ffffff', c: ['#e0a526', '#d9622b', '#7d8a35', '#7a4a2b', '#2f8f86', '#c23b2e', '#f0c978', '#a9b665', '#b57a4a', '#e8917a'] } };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (h, t, a) => '#' + rgb(h).map(v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0')).join('');
const color = c => { const b = THEMES[G.theme].c, h = b[c % 10], k = Math.floor(c / 10) % 5, n = G.theme === 'Neon'; return k === 0 ? h : k === 1 ? mix(h, 255, .5) : k === 2 ? mix(h, 0, n ? .28 : .38) : k === 3 ? mix(h, 255, .75) : mix(h, 0, n ? .4 : .55) };
const lum = h => { const [r, g, b] = rgb(h).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b };

// State. A player's log holds {v: points, r: round number or 0, t: time}
const G0 = { style: 'round', low: false, len: 'target', target: 200, btn: 'all', order: 'fixed', theme: 'Classic', sound: false, timer: 0, custom: 60 };
let P = [], G = { ...G0 }, draft = {}, ended = false, undo = [];
function load() { try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { P = d.P || []; G = { ...G0, ...d.G }; draft = d.draft || {}; ended = !!d.ended } } catch (e) { } if (!THEMES[G.theme]) G.theme = 'Classic' }
let saveFailed = false;
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ P, G, draft, ended })); saveFailed = false } catch (e) { saveFailed = true } };
const total = p => p.log.reduce((a, e) => a + e.v, 0), played = p => p.log.length > 0, who = id => P.find(p => p.id === id);
const better = (a, b) => played(b) - played(a) || (G.low ? total(a) - total(b) : total(b) - total(a));
const roundNow = () => 1 + P.reduce((m, p) => p.log.reduce((n, e) => Math.max(n, e.r), m), 0);
const join = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const signed = v => v < 0 ? '−' + -v : '+' + v;
const over = () => ended || G.len === 'target' && P.some(p => played(p) && total(p) >= G.target);

// Sound
let ac; const tone = (f, at, len, type = 'sine', g = .2) => { const o = ac.createOscillator(), v = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len) };
const SOUNDS = { click: () => tone(660, 0, .06, 'triangle'), chime: () => [660, 880].forEach((f, i) => tone(f, i * .12, .35)), win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .14, i > 2 ? .8 : .25, 'triangle', .3)), buzz: () => [0, .3, .6].forEach(t => tone(150, t, .24, 'sawtooth', .25)), tick: () => tone(990, 0, .05) };
const wakeAudio = () => { if (!G.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume() } catch (e) { } };
const play = n => { if (!G.sound) return; wakeAudio(); try { SOUNDS[n]() } catch (e) { } };
addEventListener('pointerdown', wakeAudio, true);

// Undo and messages
const step = msg => { undo.push({ msg, s: JSON.stringify({ P, draft, ended }) }); if (undo.length > 30) undo.shift() };
let tt; const toast = m => { $('toast').hidden = false; $('toast').firstChild.textContent = m; clearTimeout(tt); tt = setTimeout(() => $('toast').hidden = true, 9000) };
$('undo').onclick = () => { const u = undo.pop(); if (!u) return; ({ P, draft, ended } = JSON.parse(u.s)); keep(); render(); undo.length ? toast('Undone. Before that: ' + undo.at(-1).msg) : $('toast').hidden = true };

// Scoring
const sortNow = () => { const was = {}; for (const i in rows) was[i] = rows[i].e.getBoundingClientRect().top; P.sort(better); keep(); render(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; for (const i in rows) { const d = was[i] - rows[i].e.getBoundingClientRect().top; if (d) rows[i].e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.2,.8,.2,1)' }) } };
let st; const changed = (wasOver, snd) => { keep(); render(); play(!wasOver && over() ? 'win' : snd); clearTimeout(st); if (G.order === 'auto') st = setTimeout(sortNow, 1200) };
let run = null; // quick taps on one player become a single history entry
function score(id, v, tap) {
  const p = who(id); if (!p) return; const o = over();
  if (G.style === 'round') { draft[id] = tap ? (draft[id] || 0) + v : v; keep(); render(); play('click'); return }
  const now = Date.now(), last = p.log.at(-1);
  if (tap && run && run.id === id && now - run.t < 2500 && last) { last.v += v; if (!last.v) { p.log.pop(); run = null } else run.t = now }
  else { step(`${p.n} ${signed(v)}`); p.log.push({ v, r: 0, t: now }); run = tap ? { id, t: now } : null }
  ended = false; changed(o, 'click')
}
function saveRound() {
  const ids = P.filter(p => p.id in draft); if (!ids.length) return;
  const r = roundNow(), o = over(), m = `Round ${r} saved`; step(m);
  for (const p of ids) p.log.push({ v: draft[p.id], r, t: Date.now() });
  draft = {}; ended = false; changed(o, 'chime'); toast(m)
}
$('save').onclick = saveRound;

// Player rows
const rows = {};
function make(id) {
  const nm = el('button', { className: 'nm' }), tot = el('div', { className: 'tot' }), num = el('span'), pend = el('small'); tot.append(num, pend);
  const mi = el('button', {}, icon(I.minus)), pa = el('button', {}, icon(I.pad)), pl = el('button', {}, icon(I.plus));
  nm.onclick = () => openLog(id); mi.onclick = () => score(id, -1, true); pl.onclick = () => score(id, 1, true); pa.onclick = () => openPad(id);
  return rows[id] = { e: el('div', { className: 'p' }, nm, tot, mi, pa, pl), nm, num, pend, mi, pa, pl }
}
function render() {
  const T = THEMES[G.theme], S = document.documentElement.style; for (const k of ['bg', 'panel', 'ink', 'soft', 'key', 'acc', 'on']) S.setProperty('--' + k, T[k]);
  S.setProperty('--b', { all: 3, pm: 2, pad: 1 }[G.btn]); S.colorScheme = lum(T.bg) > .5 ? 'light' : 'dark';
  document.body.className = G.theme.toLowerCase(); document.querySelector('meta[name=theme-color]').content = T.bg;
  for (const id in rows) if (!who(id)) { rows[id].e.remove(); delete rows[id] }
  P.forEach((p, x) => {
    const r = rows[p.id] || make(p.id), c = color(p.c), t = total(p), d = draft[p.id];
    r.e.style.setProperty('--c', c); r.e.style.setProperty('--i', G.theme === 'Neon' ? c : lum(c) > .17 ? '#0c0a12' : '#ffffff');
    r.nm.textContent = p.n; r.nm.setAttribute('aria-label', p.n + ', show history'); r.num.textContent = t; r.num.style.fontSize = String(t).length > 4 ? '17px' : ''; r.pend.textContent = d === undefined ? '' : signed(d);
    r.mi.setAttribute('aria-label', `Take 1 from ${p.n}`); r.pl.setAttribute('aria-label', `Give 1 to ${p.n}`); r.pa.setAttribute('aria-label', `Number pad for ${p.n}`);
    r.mi.hidden = r.pl.hidden = G.btn === 'pad'; r.pa.hidden = G.btn === 'pm';
    if ($('list').children[x] !== r.e) $('list').insertBefore(r.e, $('list').children[x] || null)
  });
  const n = P.filter(p => p.id in draft).length, best = P.filter(p => played(p) && !P.some(q => better(q, p) < 0)), names = best.length > 3 ? best.length + ' players' : join(best.map(p => p.n)), won = best.length > 0 && over();
  $('save').hidden = G.style !== 'round' || !P.length; $('save').disabled = !n; $('save').textContent = `Save round ${roundNow()}` + (n ? ` (${n} of ${P.length})` : '');
  $('lead').className = won ? 'win' : '';
  $('lead').textContent = won ? (best.length > 1 ? `${names} tie with ${total(best[0])}` : `${names} wins with ${total(best[0])}`) : best.length ? `${names} ${best.length > 1 ? 'lead' : 'leads'} with ${total(best[0])}` : G.len === 'target' ? (G.low ? `Ends at ${G.target}, lowest wins` : `First to ${G.target}`) : G.low ? 'Lowest score wins' : 'Highest score wins';
  $('bsort').disabled = P.length < 2 || !P.some(played); $('bres').disabled = !P.length;
  const ios = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
  $('hint').textContent = saveFailed ? 'This phone is not letting Tally save. Scores will be lost if you close it.' : ios ? 'To install: tap Share, then Add to Home Screen. Do this before you start, because scores entered in Safari don’t move to the installed app.' : P.length ? '' : 'Press return after each name to add the next player.';
  renderTimer()
}
function addName(again) {
  const i = $('add'), n = i.value.trim(); i.value = ''; if (!n) return;
  const used = new Set(P.map(p => p.c)); let c = 0; while (used.has(c)) c++;
  P.push({ id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), n, c, log: [] }); keep(); render(); if (again) { i.focus(); i.scrollIntoView({ block: 'center' }) }
}
$('add').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addName(true) } };
$('add').onblur = () => addName(false);
$('badd').onclick = () => { $('add').focus(); $('add').scrollIntoView({ block: 'center' }) };
$('bsort').onclick = () => { step('Order changed'); sortNow(); toast('Sorted by score') };

// Sheets
const top_ = t => el('div', { className: 'top' }, el('button', { className: 'x', aria: { label: 'Close' }, onclick: e => e.currentTarget.closest('dialog').close() }, icon(I.x)), el('h2', { textContent: t }));
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) { const b = d.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) d.close() } });
document.querySelector('[data-x]').onclick = () => $('dpad').close();

// Settings
const seg = (k, opts) => el('div', { className: 'seg' }, ...opts.map(([v, t]) => el('button', { textContent: t, aria: { pressed: G[k] === v }, onclick: () => set(k, v) })));
function set(k, v) {
  const o = over(); if (k === 'style' && v === 'live' && Object.keys(draft).length) saveRound();
  G[k] = v; run = null; if (k === 'timer' || k === 'custom') resetTimer();
  if (k === 'sound' && v) play('chime');
  if (k === 'order' && v === 'auto') P.sort(better);
  if (['target', 'len', 'low'].includes(k)) { if (k === 'low' && G.order === 'auto') P.sort(better); if (!o && over()) play('win') }
  keep(); render(); drawSet()
}
const mmss = s => s < 60 ? s + 's' : Math.floor(s / 60) + 'm' + (s % 60 ? ' ' + s % 60 + 's' : '');
function drawSet() {
  const d = $('dset'), y = d.scrollTop, h = t => el('h3', { textContent: t }), note = t => el('p', { className: 'note', textContent: t });
  const target = el('input', { className: 'field', type: 'text', inputMode: 'numeric', value: G.target, maxLength: 6, aria: { label: 'Target score' } });
  target.onchange = () => { const v = parseInt(target.value, 10); v > 0 ? set('target', v) : target.value = G.target };
  const preset = [0, 30, 45, 60, 90, 120], cust = s => () => { G.custom = Math.min(3600, Math.max(15, G.custom + s)); set('timer', G.custom) };
  d.replaceChildren(top_('Settings'),
    h('Scoring style'), seg('style', [['round', 'By round'], ['live', 'Continuous']]), note(G.style === 'round' ? 'Enter everyone’s points, then save the round.' : 'Totals update right away.'),
    h('Winner'), seg('low', [[false, 'Highest score'], [true, 'Lowest score']]),
    h('Game length'), seg('len', [['target', 'Target score'], ['open', 'Until ended']]), ...(G.len === 'target' ? [el('label', { className: 'num' }, 'Play to', target)] : [note('Use Reset, then End game to announce the winner.')]),
    h('Scoring buttons'), seg('btn', [['all', 'All'], ['pm', '− and +'], ['pad', 'Number pad']]),
    h('Player order'), seg('order', [['fixed', 'Fixed'], ['auto', 'Automatic ranking']]), note(G.order === 'fixed' ? 'Players stay put until you tap Sort.' : 'Players re-rank after every score.'),
    h('Color theme'), el('div', { className: 'themes' }, ...Object.entries(THEMES).map(([n, t]) => { const i = el('i'); i.style.background = t.bg; for (const c of t.c.slice(0, 5)) { const b = el('b'); b.style.background = c; i.append(b) } return el('button', { className: 'sw', aria: { pressed: G.theme === n }, onclick: () => set('theme', n) }, i, n) })),
    h('Sound effects'), seg('sound', [[false, 'Off'], [true, 'On']]),
    h('Timer'), seg('timer', preset.map(s => [s, s ? mmss(s) : 'Off'])),
    el('div', { className: 'step' }, el('button', { textContent: '− 15s', onclick: cust(-15) }), el('output', { textContent: G.timer ? mmss(G.timer) : 'Off' }), el('button', { textContent: '+ 15s', onclick: cust(15) })));
  d.scrollTop = y
}
$('bset').onclick = () => { drawSet(); $('dset').showModal(); $('dset').scrollTop = 0 };

// Reset
$('bres').onclick = () => {
  const d = $('dres'), go = (t, c, f) => el('button', { className: 'big ' + c, textContent: t, onclick: () => { d.close(); f() } });
  d.replaceChildren(top_('Reset'),
    ...(P.some(played) && !over() ? [go('End game and show the winner', 'go', () => { if (Object.keys(draft).length) saveRound(); if (!over()) { step('Game ended'); ended = true; keep(); render(); play('win') } toast('Game ended') })] : []),
    go('New game, keep players', '', () => { step('Scores cleared'); for (const p of P) p.log = []; draft = {}; ended = false; run = null; keep(); render(); toast('Scores cleared') }),
    go('Remove all players', 'bad', () => { step('Players removed'); P = []; draft = {}; ended = false; keep(); render(); toast('Players removed') }));
  d.showModal()
};

// History
function openLog(id) { drawLog(id); $('dlog').showModal(); $('dlog').scrollTop = 0 }
function drawLog(id) {
  const d = $('dlog'), p = who(id), y = d.scrollTop; if (!p) return d.close();
  const name = el('input', { className: 'field', value: p.n, maxLength: 30, autocomplete: 'off', aria: { label: 'Name' } });
  name.onchange = () => { const v = name.value.trim(); if (v) p.n = v; keep(); render(); drawLog(id) };
  const edit = (m, f) => { const o = over(); step(m); f(); run = null; changed(o, 'click'); drawLog(id); toast(m) };
  let sum = 0;
  const ol = el('ol', { id: 'log' }, ...p.log.map((e, i) => {
    sum += e.v; const lab = e.r ? 'Round ' + e.r : new Date(e.t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const f = el('input', { className: 'field', inputMode: 'numeric', value: e.v, maxLength: 7, aria: { label: lab + ' points' } });
    f.onchange = () => { const v = f.value.trim().replace('−', '-'); if (!/^-?\d{1,6}$/.test(v) || +v === e.v) return f.value = e.v; edit(`${p.n}: ${lab} changed`, () => e.v = +v) };
    return el('li', {}, el('span', { textContent: lab }), el('button', { textContent: '±', disabled: !e.v, aria: { label: 'Switch plus or minus, ' + lab }, onclick: () => edit(`${p.n}: ${lab} changed`, () => e.v = -e.v) }), f, el('span', { textContent: '= ' + sum }), el('button', { aria: { label: 'Delete ' + lab }, onclick: () => edit(`${p.n}: ${lab} deleted`, () => p.log.splice(i, 1)) }, icon(I.x)))
  }));
  d.replaceChildren(top_(`${p.n}: ${total(p)}`), name, el('h3', { textContent: 'History' }), p.log.length ? ol : el('p', { className: 'note', textContent: 'No scores yet.' }),
    el('button', { className: 'big bad', textContent: 'Remove player', onclick: () => { const m = p.n + ' removed'; step(m); P = P.filter(q => q !== p); delete draft[id]; keep(); render(); d.close(); toast(m) } }));
  d.scrollTop = y
}

// Number pad
let pid, typed = '';
function openPad(id) { pid = id; typed = ''; drawPad(); if (!$('dpad').open) $('dpad').showModal() }
function drawPad() {
  const p = who(pid), d = draft[pid], old = typed === '' && G.style === 'round' && d !== undefined;
  $('pn').textContent = p.n; $('pv').textContent = typed || (old ? signed(d) : '0'); $('pv').className = typed ? '' : 'old';
  $('ps').textContent = (G.style === 'round' ? `Round ${roundNow()}, ` : '') + `total ${total(p)}`;
  $('padd').disabled = $('psub').disabled = !typed; const last = P.at(-1).id === pid; $('pnext').textContent = typed ? (last ? 'Add and finish' : 'Add and next player') : last ? 'Finish' : 'Skip to next player'
}
const key = k => { if (k === 'C') { typed = ''; if (G.style === 'round') { delete draft[pid]; keep(); render() } } else if (k === '⌫') typed = typed.slice(0, -1); else if (typed.length < 6) typed = String(+(typed + k)); drawPad() };
$('keys').append(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 'C', 0, '⌫'].map(k => el('button', { textContent: k === 'C' ? 'Clear' : k, className: k === 'C' ? 't' : '', aria: k === '⌫' ? { label: 'Delete last digit' } : {}, onclick: () => key(k) })));
const enter = s => { if (typed !== '' && !(G.style === 'live' && +typed === 0)) score(pid, s * +typed || 0) };
$('padd').onclick = () => { enter(1); $('dpad').close() }; $('psub').onclick = () => { enter(-1); $('dpad').close() };
$('pnext').onclick = () => { const n = P[P.findIndex(p => p.id === pid) + 1]; enter(1); n ? openPad(n.id) : $('dpad').close() };
$('dpad').onkeydown = e => { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('⌫'); else if (e.key === 'Enter') { e.preventDefault(); $('pnext').click() } };

// Timer
let left = 0, end = 0, ti = null, lock = null, lastS = 0;
const hold = async on => { try { if (on) { const l = await navigator.wakeLock?.request('screen'); ti ? lock = l : l?.release() } else { lock?.release(); lock = null } } catch (e) { } };
const stop = () => { clearInterval(ti); ti = null; hold(false) };
function resetTimer() { stop(); left = G.timer * 1000; renderTimer() }
function renderTimer() {
  $('timer').hidden = !G.timer; if (!G.timer) return; const s = Math.ceil(left / 1000), up = left <= 0;
  $('clock').className = up ? 'up' : ''; $('clock').lastChild.textContent = up ? 'Time’s up' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('fill').style.transform = `scaleX(${Math.max(0, left / (G.timer * 1000))})`; $('tgo').textContent = ti ? 'Pause' : 'Start'; $('tgo').disabled = up
}
function tick() { left = end - Date.now(); const s = Math.ceil(left / 1000); if (left <= 0) { left = 0; stop(); play('buzz') } else if (s <= 3 && s !== lastS) play('tick'); lastS = s; renderTimer() }
const begin = () => { end = Date.now() + left; ti = setInterval(tick, 100); hold(true); renderTimer() };
$('tgo').onclick = () => { if (ti) { tick(); stop(); renderTimer() } else begin() };
$('tre').onclick = () => { stop(); left = G.timer * 1000; begin() };
document.addEventListener('visibilitychange', () => { if (!document.hidden && ti) hold(true) });
addEventListener('storage', e => { if (e.key === KEY) { load(); undo = []; render() } });

load(); left = G.timer * 1000; render();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
