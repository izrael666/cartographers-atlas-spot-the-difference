// expedition.js — the rules of the hunt: modes, scoring, stars, saving.
// The painter knows how a plate looks; this file knows what a click means.

import { PLATES } from './atlas-plates.js';

export const MODES = {
  expedition: {
    name: 'Expedition',
    timed: true,
    hints: 3,
    wrongPenaltySeconds: 8,
    wrongPenaltyPoints: 40,
    hintCostPoints: 120,
    basePoints: 100,
  },
  relaxed: {
    name: 'Relaxed Survey',
    timed: false,
    hints: Infinity,
    wrongPenaltySeconds: 0,
    wrongPenaltyPoints: 0,
    hintCostPoints: 0,
    basePoints: 60,
  },
  single: {
    name: 'Single Plate',
    timed: true,
    hints: 3,
    wrongPenaltySeconds: 8,
    wrongPenaltyPoints: 40,
    hintCostPoints: 120,
    basePoints: 100,
  },
};

const SAVE_KEY = 'cartographers-atlas-v1';

export function loadProgress() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { stars: {}, best: {}, finished: 0 };
    const parsed = JSON.parse(raw);
    return {
      stars: parsed.stars || {},
      best: parsed.best || {},
      finished: parsed.finished || 0,
    };
  } catch {
    return { stars: {}, best: {}, finished: 0 };
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
  } catch { /* private mode: progress simply does not persist */ }
}

export class Hunt {
  constructor(modeKey, plateIndex) {
    this.modeKey = modeKey;
    this.mode = MODES[modeKey];
    this.plateIndex = plateIndex;
    this.plate = PLATES[plateIndex];
    this.found = new Set();
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.mistakes = 0;
    this.hintsLeft = this.mode.hints;
    this.hintsUsed = 0;
    this.secondsLeft = this.plate.seconds;
    this.elapsed = 0;
    this.finished = false;
    this.timedOut = false;
    this.lastFindAt = 0;
  }

  get remaining() {
    return this.plate.diffs.length - this.found.size;
  }

  get complete() {
    return this.remaining === 0;
  }

  // Which unfound difference (if any) sits under a plate-space point?
  diffAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    this.plate.diffs.forEach((diff, i) => {
      if (this.found.has(i)) return;
      const d = Math.hypot(x - diff.x, y - diff.y);
      if (d <= diff.r && d < bestDist) {
        best = i;
        bestDist = d;
      }
    });
    return best;
  }

  // Register a click. Returns {kind:'find'|'wrong'|'done', ...}.
  click(x, y, nowMs) {
    if (this.finished) return { kind: 'done' };
    const hit = this.diffAt(x, y);
    if (hit === null) {
      this.mistakes += 1;
      this.combo = 0;
      this.score = Math.max(0, this.score - this.mode.wrongPenaltyPoints);
      if (this.mode.timed) {
        this.secondsLeft = Math.max(0, this.secondsLeft - this.mode.wrongPenaltySeconds);
      }
      return { kind: 'wrong', mistakes: this.mistakes };
    }
    // Combo: finds within six seconds of each other climb the ladder.
    this.combo = nowMs - this.lastFindAt <= 6000 ? this.combo + 1 : 1;
    this.lastFindAt = nowMs;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const multiplier = Math.min(this.combo, 5);
    const points = this.mode.basePoints * multiplier;
    this.score += points;
    this.found.add(hit);
    if (this.complete) this.finished = true;
    return {
      kind: 'find',
      index: hit,
      diff: this.plate.diffs[hit],
      points,
      combo: this.combo,
      remaining: this.remaining,
    };
  }

  // Spend a hint: returns the index of a random unfound difference, or null.
  useHint(random = Math.random) {
    if (this.finished || this.hintsLeft <= 0) return null;
    const open = this.plate.diffs
      .map((_, i) => i)
      .filter((i) => !this.found.has(i));
    if (open.length === 0) return null;
    if (this.hintsLeft !== Infinity) this.hintsLeft -= 1;
    this.hintsUsed += 1;
    this.score = Math.max(0, this.score - this.mode.hintCostPoints);
    this.combo = 0;
    return open[Math.floor(random() * open.length)];
  }

  // Advance the clock by dt seconds. Returns true when time just ran out.
  tick(dt) {
    if (this.finished) return false;
    this.elapsed += dt;
    if (!this.mode.timed) return false;
    this.secondsLeft -= dt;
    if (this.secondsLeft <= 0) {
      this.secondsLeft = 0;
      this.finished = true;
      this.timedOut = true;
      return true;
    }
    return false;
  }

  // Stars reward finishing, finishing fast, and finishing cleanly.
  stars() {
    if (!this.complete) return 0;
    if (this.modeKey === 'relaxed') return this.mistakes === 0 ? 2 : 1;
    let stars = 1;
    if (this.secondsLeft >= this.plate.seconds * 0.25) stars += 1;
    if (this.mistakes <= 2 && this.hintsUsed === 0) stars += 1;
    return Math.min(3, stars);
  }

  timeBonus() {
    if (!this.complete || !this.mode.timed) return 0;
    return Math.round(this.secondsLeft) * 5;
  }

  finalScore() {
    return this.score + this.timeBonus();
  }

  summary() {
    return {
      plate: this.plate.title,
      found: this.found.size,
      total: this.plate.diffs.length,
      mistakes: this.mistakes,
      hintsUsed: this.hintsUsed,
      bestCombo: this.bestCombo,
      secondsLeft: Math.ceil(this.secondsLeft),
      elapsed: Math.round(this.elapsed),
      score: this.score,
      timeBonus: this.timeBonus(),
      finalScore: this.finalScore(),
      stars: this.stars(),
      timedOut: this.timedOut,
    };
  }
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function starString(stars) {
  return '★'.repeat(stars) + '☆'.repeat(Math.max(0, 3 - stars));
}

export function atlasTotals(progress) {
  const stars = PLATES.reduce((sum, p) => sum + (progress.stars[p.id] || 0), 0);
  const done = PLATES.filter((p) => (progress.stars[p.id] || 0) > 0).length;
  return { stars, maxStars: PLATES.length * 3, done, plates: PLATES.length };
}

// The guild ranks Elowen awards, from first survey to compass seal.
export function rankForStars(stars, maxStars) {
  const ratio = maxStars === 0 ? 0 : stars / maxStars;
  if (ratio >= 0.92) return 'Master Cartographer, Keeper of the Compass Seal';
  if (ratio >= 0.74) return 'Senior Surveyor of Quiet Lies';
  if (ratio >= 0.52) return 'Journeyman of the Brass Ring';
  if (ratio >= 0.3) return 'Apprentice with a Promising Eye';
  if (stars > 0) return 'Novice Plate-Watcher';
  return 'Unranked — the atlas awaits';
}

export function encouragement(remaining, total) {
  if (remaining === 0) return 'Every lie caught.';
  if (remaining === 1) return 'One last lie hides somewhere.';
  if (remaining <= Math.ceil(total / 4)) return 'Nearly there — sweep the corners.';
  if (remaining <= Math.ceil(total / 2)) return 'Half the lies are caught. Keep sweeping.';
  return 'Compare slowly, corner to corner.';
}
