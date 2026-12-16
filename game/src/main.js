// main.js — wires the atlas together: screens, panels, clicks, keyboard,
// the brass-ring cursor, the magnifier, hints and the end-of-plate ceremony.

import { PLATES, TOTAL_DIFFERENCES } from './atlas-plates.js';
import { drawPlate, PLATE_W, PLATE_H } from './plate-painter.js';
import {
  Hunt, loadProgress, saveProgress, formatClock, starString, atlasTotals,
  rankForStars, encouragement,
} from './expedition.js';
import {
  playFind, playWrong, playHint, playTick, playPlateComplete,
  playAtlasComplete, playClick, startAmbient, setMuted, isMuted,
} from './sound-box.js';

const $ = (id) => document.getElementById(id);
const els = {
  score: $('hud-score'), time: $('hud-time'), timeChip: $('hud-time-chip'),
  combo: $('hud-combo'), hints: $('hud-hints'), sound: $('btn-sound'),
  toast: $('toast'), overlay: $('overlay'), overlayCard: $('overlay-card'),
  titleProgress: $('title-progress'), mapGrid: $('map-grid'),
  playTitle: $('play-title'), playSub: $('play-sub'),
  remaining: $('remaining-count'), foundList: $('found-list'),
  left: $('canvas-left'), right: $('canvas-right'),
  btnHint: $('btn-hint'), btnLens: $('btn-lens'),
};

const state = {
  screen: 'title',
  modeKey: 'expedition',
  queue: [],            // plate indices still to play in this run
  hunt: null,
  progress: loadProgress(),
  paused: false,
  lens: false,
  cursor: { x: PLATE_W / 2, y: PLATE_H / 2, side: 'left', visible: false },
  pointer: null,        // {x, y, side} in plate space, for the magnifier
  marks: [],            // animated rings: {x, y, born, kind}
  hintMark: null,       // {index, until}
  shakeUntil: 0,
  runScore: 0,
  runStars: 0,
  lastTickSecond: -1,
};

let toastTimer = 0;
function toast(text, ms = 2200) {
  els.toast.textContent = text;
  els.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('show'), ms);
}

function showScreen(name) {
  state.screen = name;
  for (const id of ['title', 'map', 'play']) {
    $(`screen-${id}`).classList.toggle('active', id === name);
  }
  els.overlay.classList.remove('active');
  if (name === 'title') renderTitleProgress();
  if (name === 'map') renderMap();
}

function renderTitleProgress() {
  const t = atlasTotals(state.progress);
  els.titleProgress.textContent = t.done === 0
    ? `Nine plates, ${TOTAL_DIFFERENCES} hidden differences. Your compass seal awaits.`
    : `Atlas progress: ${t.done} of ${t.plates} plates finished · ${t.stars} of ${t.maxStars} stars earned.`;
}

function renderMap() {
  els.mapGrid.innerHTML = '';
  PLATES.forEach((plate, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'map-card';
    const thumb = document.createElement('canvas');
    thumb.width = PLATE_W;
    thumb.height = PLATE_H;
    drawPlate(thumb.getContext('2d'), plate, 'left');
    const meta = document.createElement('div');
    meta.className = 'meta';
    const stars = state.progress.stars[plate.id] || 0;
    meta.innerHTML = `<h3>${plate.numeral} — ${plate.title}</h3>
      <div class="stars">${starString(stars)}</div>
      <div class="diff">${plate.diffs.length} differences · ${plate.difficulty}</div>`;
    card.append(thumb, meta);
    card.addEventListener('click', () => {
      playClick();
      startRun('single', [i]);
    });
    els.mapGrid.append(card);
  });
}

function updateHud() {
  const hunt = state.hunt;
  els.score.textContent = String(state.runScore + (hunt && !state.huntCounted ? hunt.score : 0));
  els.combo.textContent = hunt ? `x${Math.min(Math.max(hunt.combo, 1), 5)}` : 'x1';
  els.hints.textContent = hunt
    ? (hunt.hintsLeft === Infinity ? '∞' : String(hunt.hintsLeft))
    : '3';
  if (hunt && hunt.mode.timed) {
    els.time.textContent = formatClock(hunt.secondsLeft);
    els.timeChip.classList.toggle('warn', hunt.secondsLeft <= 20 && !hunt.finished);
  } else {
    els.time.textContent = hunt ? formatClock(hunt.elapsed) : '--:--';
    els.timeChip.classList.remove('warn');
  }
  els.btnHint.disabled = !hunt || hunt.finished || hunt.hintsLeft <= 0;
}

// Draw one panel: the plate, found rings, hint pulse, cursor, magnifier.
function drawPanel(canvas, side, now) {
  const ctx = canvas.getContext('2d');
  const hunt = state.hunt;
  if (!hunt) return;
  ctx.save();
  if (now < state.shakeUntil) {
    const k = (state.shakeUntil - now) / 260;
    ctx.translate(Math.sin(now / 18) * 5 * k, Math.cos(now / 23) * 3 * k);
  }
  drawPlate(ctx, hunt.plate, side);

  // Rings around every difference already found.
  for (const i of hunt.found) {
    const d = hunt.plate.diffs[i];
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = '#b3402a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.82 + 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,201,106,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // The expanding ring that celebrates a fresh find (or scolds a miss).
  state.marks = state.marks.filter((m) => now - m.born < 650);
  for (const m of state.marks) {
    const t = (now - m.born) / 650;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 12 + t * 52, 0, Math.PI * 2);
    ctx.strokeStyle = m.kind === 'find'
      ? `rgba(46,138,90,${1 - t})`
      : `rgba(179,64,42,${1 - t})`;
    ctx.lineWidth = 5 * (1 - t) + 1;
    ctx.stroke();
    if (m.kind === 'wrong') {
      const s = 13;
      ctx.strokeStyle = `rgba(179,64,42,${1 - t})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(m.x - s, m.y - s); ctx.lineTo(m.x + s, m.y + s);
      ctx.moveTo(m.x + s, m.y - s); ctx.lineTo(m.x - s, m.y + s);
      ctx.stroke();
    }
  }

  // Hint: a pulsing brass circle that refuses to say exactly where.
  if (state.hintMark && now < state.hintMark.until) {
    const d = hunt.plate.diffs[state.hintMark.index];
    const pulse = 1 + Math.sin(now / 160) * 0.14;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 1.7 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(176,125,43,0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // The keyboard brass ring.
  if (state.cursor.visible && state.cursor.side === side) {
    ctx.beginPath();
    ctx.arc(state.cursor.x, state.cursor.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = '#7c5416';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(state.cursor.x, state.cursor.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#7c5416';
    ctx.fill();
  }
  ctx.restore();

  // Magnifier: a circular 2x lens following the pointer on this panel.
  if (state.lens && state.pointer && state.pointer.side === side && !hunt.finished) {
    const { x, y } = state.pointer;
    const R = 92;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(2, 2);
    ctx.translate(-x, -y);
    drawPlate(ctx, hunt.plate, side);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.strokeStyle = '#7c5416';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, R - 5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(232,201,106,0.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawPanels(now) {
  drawPanel(els.left, 'left', now);
  drawPanel(els.right, 'right', now);
}

function renderFoundList() {
  const hunt = state.hunt;
  if (!hunt || hunt.found.size === 0) {
    els.foundList.textContent = 'Found so far: nothing yet — trust your eyes.';
    return;
  }
  els.foundList.innerHTML = 'Found: ' + [...hunt.found]
    .map((i) => `<span class="tag">${hunt.plate.diffs[i].label}</span>`)
    .join('');
}

function startRun(modeKey, queue) {
  state.modeKey = modeKey;
  state.queue = [...queue];
  state.runScore = 0;
  state.runStars = 0;
  startAmbient();
  nextPlate();
}

function nextPlate() {
  const index = state.queue.shift();
  if (index === undefined) {
    showAtlasComplete();
    return;
  }
  state.hunt = new Hunt(state.modeKey, index);
  state.huntCounted = false;
  state.paused = false;
  state.marks = [];
  state.hintMark = null;
  state.cursor = { x: PLATE_W / 2, y: PLATE_H / 2, side: 'left', visible: false };
  const plate = state.hunt.plate;
  els.playTitle.textContent = `${plate.numeral} — ${plate.title}`;
  els.playSub.textContent = `${plate.sub} (${plate.difficulty})`;
  els.remaining.textContent = String(state.hunt.remaining);
  renderFoundList();
  updateHud();
  showScreen('play');
  drawPanels(performance.now());
  toast(`${plate.numeral}: find ${plate.diffs.length} differences`, 2000);
}

function plateSpace(event, canvas) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * PLATE_W,
    y: ((event.clientY - rect.top) / rect.height) * PLATE_H,
  };
}

function attempt(x, y) {
  const hunt = state.hunt;
  if (!hunt || hunt.finished || state.paused) return;
  const result = hunt.click(x, y, performance.now());
  if (result.kind === 'find') {
    state.marks.push({ x: result.diff.x, y: result.diff.y, born: performance.now(), kind: 'find' });
    if (state.hintMark && state.hintMark.index === result.index) state.hintMark = null;
    playFind(result.combo);
    els.remaining.textContent = String(result.remaining);
    renderFoundList();
    toast(result.remaining === 0
      ? 'That was the last one!'
      : `+${result.points} — ${result.diff.label}. ${encouragement(result.remaining, hunt.plate.diffs.length)}`, 2100);
    if (hunt.complete) setTimeout(finishPlate, 900);
  } else if (result.kind === 'wrong') {
    state.marks.push({ x, y, born: performance.now(), kind: 'wrong' });
    state.shakeUntil = performance.now() + 260;
    playWrong();
    toast(hunt.mode.timed
      ? `Not a difference. −${hunt.mode.wrongPenaltySeconds}s on the clock.`
      : 'Not a difference — keep looking.', 1600);
  }
  updateHud();
  drawPanels(performance.now());
}

for (const [canvas, side] of [[els.left, 'left'], [els.right, 'right']]) {
  canvas.addEventListener('click', (event) => {
    const p = plateSpace(event, canvas);
    state.cursor = { ...p, side, visible: false };
    attempt(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = plateSpace(event, canvas);
    state.pointer = { ...p, side };
  });
  canvas.addEventListener('pointerleave', () => { state.pointer = null; });
}

// The clock and the animation share one heartbeat.
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const hunt = state.hunt;
  if (state.screen === 'play' && hunt && !state.paused && !hunt.finished) {
    const ranOut = hunt.tick(dt);
    const second = Math.ceil(hunt.secondsLeft);
    if (hunt.mode.timed && second <= 10 && second > 0 && second !== state.lastTickSecond) {
      state.lastTickSecond = second;
      playTick();
    }
    updateHud();
    if (ranOut) {
      toast('Time! The plate slips back into the atlas.', 2600);
      setTimeout(finishPlate, 700);
    }
  }
  if (state.screen === 'play') drawPanels(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- End of a plate, and of the whole atlas --------------------------------

function finishPlate() {
  const hunt = state.hunt;
  if (!hunt) return;
  const s = hunt.summary();
  state.huntCounted = true;
  state.runScore += s.finalScore;
  state.runStars += s.stars;
  if (s.stars > 0) {
    const prevStars = state.progress.stars[hunt.plate.id] || 0;
    state.progress.stars[hunt.plate.id] = Math.max(prevStars, s.stars);
    const prevBest = state.progress.best[hunt.plate.id] || 0;
    state.progress.best[hunt.plate.id] = Math.max(prevBest, s.finalScore);
    state.progress.finished += 1;
    saveProgress(state.progress);
  }
  playPlateComplete(s.stars);
  updateHud();

  const more = state.queue.length > 0;
  const headline = s.timedOut
    ? 'The Clock Wins This Plate'
    : s.stars === 3 ? 'A Cartographer\'s Eye!' : 'Plate Complete';
  els.overlayCard.innerHTML = `
    <h2>${headline}</h2>
    <div class="big-stars">${starString(s.stars)}</div>
    <p>${s.timedOut
      ? `You found ${s.found} of ${s.total} differences before time ran out.`
      : `All ${s.total} differences found on ${s.plate}.`}</p>
    <table>
      <tr><td>Finds</td><td>${s.found} / ${s.total}</td></tr>
      <tr><td>Best combo</td><td>x${Math.min(Math.max(s.bestCombo, 1), 5)}</td></tr>
      <tr><td>Mistakes</td><td>${s.mistakes}</td></tr>
      <tr><td>Hints used</td><td>${s.hintsUsed}</td></tr>
      <tr><td>Time ${hunt.mode.timed ? 'to spare' : 'taken'}</td>
          <td>${formatClock(hunt.mode.timed ? s.secondsLeft : s.elapsed)}</td></tr>
      <tr><td>Plate score</td><td>${s.score}</td></tr>
      <tr><td>Time bonus</td><td>${s.timeBonus}</td></tr>
      <tr><td><b>Plate total</b></td><td><b>${s.finalScore}</b></td></tr>
      <tr><td>Run total</td><td>${state.runScore}</td></tr>
    </table>
    <div class="row">
      ${more ? '<button class="primary" id="ov-next" type="button">Next plate</button>' : ''}
      <button id="ov-retry" type="button">Replay this plate</button>
      <button id="ov-map" type="button">Atlas map</button>
      <button id="ov-title" type="button">Title</button>
    </div>`;
  els.overlay.classList.add('active');
  if (more) $('ov-next').addEventListener('click', () => { playClick(); nextPlate(); });
  $('ov-retry').addEventListener('click', () => {
    playClick();
    state.queue.unshift(hunt.plateIndex);
    state.runScore -= s.finalScore;
    nextPlate();
  });
  $('ov-map').addEventListener('click', () => { playClick(); showScreen('map'); });
  $('ov-title').addEventListener('click', () => { playClick(); showScreen('title'); });
}

function showAtlasComplete() {
  const t = atlasTotals(state.progress);
  playAtlasComplete();
  showScreen('play');
  els.overlayCard.innerHTML = `
    <h2>The Compass Seal Is Yours</h2>
    <div class="big-stars">${'★'.repeat(Math.min(9, state.runStars))}</div>
    <p>You surveyed the whole atlas and caught Elowen's quiet lies plate by plate.
    She would pretend to be annoyed. She is, in fact, delighted.</p>
    <p><b>Guild rank:</b> ${rankForStars(state.runStars, PLATES.length * 3)}</p>
    <table>
      <tr><td>Run score</td><td><b>${state.runScore}</b></td></tr>
      <tr><td>Stars this run</td><td>${state.runStars} of ${PLATES.length * 3}</td></tr>
      <tr><td>Atlas stars, all time</td><td>${t.stars} of ${t.maxStars}</td></tr>
      <tr><td>Differences in the atlas</td><td>${TOTAL_DIFFERENCES}</td></tr>
    </table>
    <div class="row">
      <button class="primary" id="ov-again" type="button">Survey again</button>
      <button id="ov-map2" type="button">Atlas map</button>
      <button id="ov-title2" type="button">Title</button>
    </div>`;
  els.overlay.classList.add('active');
  $('ov-again').addEventListener('click', () => {
    playClick();
    startRun(state.modeKey === 'single' ? 'expedition' : state.modeKey,
      PLATES.map((_, i) => i));
  });
  $('ov-map2').addEventListener('click', () => { playClick(); showScreen('map'); });
  $('ov-title2').addEventListener('click', () => { playClick(); showScreen('title'); });
}

function showPause() {
  els.overlayCard.innerHTML = `
    <h2>Paused for Tea</h2>
    <p>The plates wait patiently. Elowen is not going anywhere.</p>
    <div class="row">
      <button class="primary" id="ov-resume" type="button">Back to the hunt</button>
      <button id="ov-quit2" type="button">Abandon plate</button>
    </div>`;
  els.overlay.classList.add('active');
  $('ov-resume').addEventListener('click', togglePause);
  $('ov-quit2').addEventListener('click', () => {
    state.paused = false;
    els.overlay.classList.remove('active');
    showScreen('map');
  });
}

function togglePause() {
  if (state.screen !== 'play' || !state.hunt || state.hunt.finished) return;
  state.paused = !state.paused;
  playClick();
  if (state.paused) showPause();
  else els.overlay.classList.remove('active');
}

function useHint() {
  const hunt = state.hunt;
  if (!hunt || hunt.finished || state.paused) return;
  const index = hunt.useHint();
  if (index === null) {
    toast('No hints left in the satchel.');
    return;
  }
  state.hintMark = { index, until: performance.now() + 3200 };
  playHint();
  toast(hunt.mode.hintCostPoints
    ? `A brass ring marks the neighbourhood. (−${hunt.mode.hintCostPoints} points)`
    : 'A brass ring marks the neighbourhood.');
  updateHud();
}

function toggleLens() {
  state.lens = !state.lens;
  els.btnLens.textContent = `Magnifier: ${state.lens ? 'on' : 'off'} (Z)`;
  playClick();
  if (state.lens) toast('Magnifier out — hover either picture to zoom.');
}

// ---- Buttons and keys --------------------------------------------------------

$('btn-expedition').addEventListener('click', () => {
  playClick();
  startRun('expedition', PLATES.map((_, i) => i));
});
$('btn-relaxed').addEventListener('click', () => {
  playClick();
  startRun('relaxed', PLATES.map((_, i) => i));
});
$('btn-map').addEventListener('click', () => { playClick(); showScreen('map'); });
$('btn-map-back').addEventListener('click', () => { playClick(); showScreen('title'); });
$('btn-hint').addEventListener('click', useHint);
$('btn-lens').addEventListener('click', toggleLens);
$('btn-pause').addEventListener('click', togglePause);
$('btn-quit').addEventListener('click', () => { playClick(); showScreen('map'); });
els.sound.addEventListener('click', () => {
  const nowMuted = setMuted(!isMuted());
  els.sound.textContent = `Sound: ${nowMuted ? 'off' : 'on'}`;
  if (!nowMuted) { startAmbient(); playClick(); }
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { els.sound.click(); return; }
  if (state.screen === 'map' && /^[1-9]$/.test(key)) {
    const i = Number(key) - 1;
    if (i < PLATES.length) startRun('single', [i]);
    return;
  }
  if (state.screen !== 'play') return;
  if (key === 'p' || key === 'escape') { togglePause(); return; }
  if (state.paused) return;
  if (key === 'h') { useHint(); return; }
  if (key === 'z') { toggleLens(); return; }
  const step = event.shiftKey ? 6 : 22;
  const cursor = state.cursor;
  if (key === 'arrowleft') { cursor.x = Math.max(0, cursor.x - step); cursor.visible = true; }
  else if (key === 'arrowright') { cursor.x = Math.min(PLATE_W, cursor.x + step); cursor.visible = true; }
  else if (key === 'arrowup') { cursor.y = Math.max(0, cursor.y - step); cursor.visible = true; }
  else if (key === 'arrowdown') { cursor.y = Math.min(PLATE_H, cursor.y + step); cursor.visible = true; }
  else if (key === 'tab') {
    cursor.side = cursor.side === 'left' ? 'right' : 'left';
    cursor.visible = true;
  } else if (key === 'enter' || key === ' ') {
    attempt(cursor.x, cursor.y);
  } else {
    return;
  }
  event.preventDefault();
  drawPanels(performance.now());
});

// ---- Screenshot staging ------------------------------------------------------
// ?shot=title|map|play|win&plate=N&found=K stages a real game state so the
// maker's screenshots show the game itself, mid-hunt, exactly as played.
function stageShot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (!shot) return false;
  const plateIndex = Math.min(PLATES.length - 1, Math.max(0, Number(params.get('plate') || 0)));
  if (shot === 'title') { showScreen('title'); return true; }
  if (shot === 'map') {
    // A partly-filled atlas reads better than an untouched one.
    PLATES.forEach((p, i) => {
      if (i < 4) state.progress.stars[p.id] = 3 - (i % 2);
    });
    showScreen('map');
    return true;
  }
  startRun('expedition', [plateIndex, ...PLATES.map((_, i) => i).filter((i) => i !== plateIndex)]);
  const hunt = state.hunt;
  const want = shot === 'win'
    ? hunt.plate.diffs.length
    : Math.min(hunt.plate.diffs.length - 3, Math.max(0, Number(params.get('found') || 3)));
  for (let i = 0; i < want; i++) {
    hunt.found.add(i);
    hunt.score += 100 * Math.min(i + 1, 5);
  }
  hunt.combo = Math.min(want, 5);
  hunt.bestCombo = hunt.combo;
  hunt.secondsLeft = Math.round(hunt.plate.seconds * 0.62);
  hunt.elapsed = hunt.plate.seconds - hunt.secondsLeft;
  hunt.hintsLeft = 2;
  els.remaining.textContent = String(hunt.remaining);
  renderFoundList();
  updateHud();
  drawPanels(performance.now());
  if (shot === 'win') {
    hunt.finished = true;
    finishPlate();
  }
  return true;
}

if (!stageShot()) {
  showScreen('title');
  updateHud();
}
