// Moteur de la pendule : aucune dépendance au DOM, testable avec Node.
// Côté 0 = blancs, côté 1 = noirs. Toutes les durées sont en millisecondes.
(function (root) {
  const MODES = ['fischer', 'delay', 'bronstein'];

  function create(cfg) {
    return {
      cfg: { base: [...cfg.base], bonus: cfg.bonus, mode: cfg.mode },
      phase: 'ready',        // ready | running | paused | over
      turn: 0,
      time: [...cfg.base],   // temps au début du coup en cours
      moves: [0, 0],
      used: 0,               // temps déjà réfléchi sur ce coup avant la dernière pause
      since: 0,              // reprise du coup en cours
      past: [],              // coups précédents, pour annuler
    };
  }

  const elapsed = (s, now) =>
    s.used + (s.phase === 'running' ? Math.max(0, now - s.since) : 0);

  function remaining(s, side, now) {
    if (side !== s.turn || s.phase === 'ready') return s.time[side];
    const e = elapsed(s, now);
    const spent = s.cfg.mode === 'delay' ? Math.max(0, e - s.cfg.bonus) : e;
    return Math.max(0, s.time[side] - spent);
  }

  const delayLeft = (s, now) =>
    s.cfg.mode === 'delay' && (s.phase === 'running' || s.phase === 'paused')
      ? Math.max(0, s.cfg.bonus - elapsed(s, now)) : 0;

  function start(s, now) {
    if (s.phase !== 'ready' && s.phase !== 'paused') return false;
    s.phase = 'running';
    s.since = now;
    return true;
  }

  function pause(s, now) {
    if (s.phase !== 'running' || tick(s, now)) return false;
    s.used = elapsed(s, now);
    s.phase = 'paused';
    return true;
  }

  // Renvoie true au moment où le drapeau tombe.
  function tick(s, now) {
    if (s.phase !== 'running' || remaining(s, s.turn, now) > 0) return false;
    s.time[s.turn] = 0;
    s.used = 0;
    s.phase = 'over';
    return true;
  }

  function press(s, side, now) {
    if (s.phase !== 'running' || side !== s.turn || tick(s, now)) return false;
    const e = elapsed(s, now);
    s.past.push({ time: [...s.time], moves: [...s.moves], turn: s.turn, used: e });
    if (s.past.length > 50) s.past.shift();
    let left = remaining(s, side, now);
    if (s.cfg.mode === 'fischer') left += s.cfg.bonus;
    if (s.cfg.mode === 'bronstein') left += Math.min(e, s.cfg.bonus);
    s.time[side] = left;
    s.moves[side]++;
    s.turn = 1 - side;
    s.used = 0;
    s.since = now;
    return true;
  }

  // Annule le dernier appui et met en pause, comme le ferait un arbitre.
  function undo(s) {
    if (s.phase === 'ready' || !s.past.length) return false;
    Object.assign(s, s.past.pop(), { phase: 'paused' });
    return true;
  }

  function adjust(s, side, delta, now) {
    if (s.phase !== 'paused') return false;
    const left = remaining(s, side, now);
    s.time[side] += Math.max(1000, left + delta) - left;
    return true;
  }

  function format(ms) {
    if (ms < 20000) {
      const d = Math.ceil(ms / 100);
      if (d < 200) return Math.floor(d / 10) + ',' + (d % 10);
    }
    const t = Math.ceil(ms / 1000), p = n => String(n).padStart(2, '0');
    const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60;
    return h ? h + ':' + p(m) + ':' + p(t % 60) : m + ':' + p(t % 60);
  }

  const api = { MODES, create, remaining, delayLeft, start, pause, tick, press, undo, adjust, format };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Clock = api;
})(globalThis);
