{
  const $ = id => document.getElementById(id);
  const KEY = 'pendule-echecs';
  const LOW = 10000;
  const PRESETS = [
    ['Bullet', 1, 0], ['Bullet', 2, 1], ['Blitz', 3, 2], ['Blitz', 5, 0], ['Blitz', 5, 3],
    ['Rapide', 10, 0], ['Rapide', 10, 5], ['Rapide', 15, 10], ['Classique', 30, 20], ['Classique', 90, 30],
  ];
  const now = () => Date.now();   // continue de compter si le téléphone se met en veille

  /* ---------- État et sauvegarde ---------- */
  let prefs = { base: [300000, 300000], bonus: 3000, mode: 'fischer', names: ['', ''], sound: true, swapped: false };
  let game;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    prefs = { ...prefs, ...saved.prefs };
    game = saved.game;
    if (game.phase === 'running') {          // application fermée en pleine partie : on reprend en pause
      game.used += Math.max(0, saved.at - game.since);
      game.phase = 'paused';
    }
  } catch { /* premier lancement ou stockage indisponible */ }
  game ??= Clock.create(prefs);

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ prefs, game, at: now() })); } catch { /* sans stockage */ }
  };
  const nameOf = i => prefs.names[i] || ['Blancs', 'Noirs'][i];

  /* ---------- Son, vibration, écran allumé ---------- */
  let audio, lock;
  function beep(freq, dur, at = 0, vol = 0.25) {
    if (!prefs.sound) return;
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state !== 'running') audio.resume().catch(() => {});
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
      o.type = 'triangle';
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t);
      o.stop(t + dur);
    } catch { /* pas de son */ }
  }
  const buzz = p => { if (prefs.sound) try { navigator.vibrate?.(p); } catch { /* pas de vibreur */ } };

  let locking = false;
  async function keepAwake() {
    const want = game.phase === 'running' && document.visibilityState === 'visible';
    if (!want) { lock?.release().catch(() => {}); lock = null; return; }
    if (locking || (lock && !lock.released)) return;
    locking = true;
    try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; }
    locking = false;
    if (game.phase !== 'running') { lock?.release().catch(() => {}); lock = null; }
  }

  /* ---------- Affichage ---------- */
  const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const icon = (btn, id, label) => {
    if (btn.dataset.icon === id) return;
    btn.dataset.icon = id;
    btn.innerHTML = `<svg><use href="#i-${id}"/></svg>`;
    btn.setAttribute('aria-label', label);
  };

  function note(i, t) {
    const { phase, turn } = game;
    if (phase === 'ready') return i ? 'Touchez pour lancer les blancs' : 'Les blancs commencent';
    if (phase === 'over') return i === turn ? 'Temps écoulé' : 'L’adversaire est tombé au temps';
    if (i !== turn) return '';
    if (phase === 'paused') return 'En pause';
    const d = Clock.delayLeft(game, t);
    return d > 0 ? `Délai : ${Math.ceil(d / 1000)} s` : 'Touchez après votre coup';
  }

  function render() {
    const t = now(), { phase, turn } = game, live = phase === 'running' || phase === 'paused';
    $('app').className = (live ? 'playing' : '') + (prefs.swapped ? ' swapped' : '');
    for (const i of [0, 1]) {
      const el = $('side' + i), ms = Clock.remaining(game, i, t), text = Clock.format(ms);
      el.classList.toggle('active', live && i === turn);
      el.classList.toggle('low', live && i === turn && ms <= LOW);
      el.classList.toggle('lost', phase === 'over' && i === turn);
      set(el.querySelector('b'), nameOf(i));
      set(el.querySelector('i'), phase === 'ready' ? cadence(i) : `${game.moves[i]} coup${game.moves[i] > 1 ? 's' : ''}`);
      set(el.querySelector('.time'), text);
      el.style.setProperty('--n', Math.max(4, text.length));
      set(el.querySelector('.note'), note(i, t));
    }
    phase === 'ready' ? icon($('undo'), 'swap', 'Échanger les côtés') : icon($('undo'), 'undo', 'Annuler le dernier appui');
    $('undo').disabled = phase !== 'ready' && !game.past.length;
    $('reset').disabled = phase === 'ready';
    phase === 'running' ? icon($('play'), 'pause', 'Pause') : icon($('play'), 'play', phase === 'paused' ? 'Reprendre' : 'Démarrer');
    $('play').disabled = phase === 'over';
    $('adjust').disabled = !live;
    prefs.sound ? icon($('sound'), 'sound', 'Couper le son') : icon($('sound'), 'mute', 'Activer le son');
  }

  function cadence(i) {
    const s = game.cfg.base[i] / 1000, m = Math.floor(s / 60), r = s % 60;
    return (m ? m + ' min' : '') + (r ? ` ${r} s` : '') + (game.cfg.bonus ? ` + ${game.cfg.bonus / 1000} s` : '');
  }

  /* ---------- Boucle ---------- */
  let warned = -1, lastSave = 0;
  function loop() {
    if (game.phase === 'running') {
      const t = now();
      if (Clock.tick(game, t)) flagged();
      else {
        const ms = Clock.remaining(game, game.turn, t);
        if (ms > LOW) warned = -1;
        else if (warned !== game.turn) { warned = game.turn; beep(880, 0.15); buzz(80); }
        if (t - lastSave > 1000) { lastSave = t; save(); }
      }
      render();
    }
    requestAnimationFrame(loop);
  }
  function flagged() {
    [660, 520, 390].forEach((f, k) => beep(f, 0.35, k * 0.22, 0.4));
    buzz([200, 100, 400]);
    changed(`Temps écoulé pour ${nameOf(game.turn)}`);
  }
  function changed(message) {
    if (message) $('live').textContent = message;
    save();
    render();
    keepAwake();
  }

  /* ---------- Actions ---------- */
  function begin() { if (Clock.start(game, now())) { warned = -1; beep(520, 0.07); changed('La pendule tourne'); } }
  function hold() {
    if (Clock.pause(game, now())) changed('En pause');
    else if (game.phase === 'over') flagged();
  }
  function tap(i) {
    if (game.phase === 'ready') return begin();
    if (game.phase !== 'running') return;
    if (Clock.press(game, i, now())) { warned = -1; beep(i ? 420 : 560, 0.05); buzz(15); changed(); }
    else if (game.phase === 'over') flagged();
  }
  function fresh() { game = Clock.create(prefs); warned = -1; changed('Nouvelle partie prête'); }

  for (const el of document.querySelectorAll('.side')) {
    const i = +el.dataset.side;
    el.addEventListener('pointerdown', e => { if (e.button === 0) tap(i); });
    el.addEventListener('click', e => { if (e.detail === 0) tap(i); });   // lecteurs d’écran
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  $('play').onclick = () => game.phase === 'running' ? hold() : begin();
  $('undo').onclick = () => {
    if (game.phase === 'ready') { prefs.swapped = !prefs.swapped; changed(); }
    else if (Clock.undo(game)) changed('Dernier appui annulé, en pause');
  };
  $('reset').onclick = () => {
    if (game.phase === 'over') return fresh();
    hold();
    if (game.phase === 'paused') $('dReset').showModal();
  };
  $('resetYes').onclick = () => { $('dReset').close(); fresh(); };
  $('sound').onclick = () => { prefs.sound = !prefs.sound; beep(560, 0.05); changed(); };
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });

  // La barre d’espace doit toujours passer le trait, pas réactiver le dernier bouton touché.
  document.querySelectorAll('dialog').forEach(d => d.addEventListener('close', () => document.activeElement?.blur()));
  $('bar').addEventListener('click', e => { if (e.detail) document.activeElement?.blur(); });
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.code === 'Space' && !e.target.closest('#bar')) {
      e.preventDefault();
      document.activeElement?.blur();
      tap(game.turn);
    } else if (e.key.toLowerCase() === 'p') $('play').click();
  });

  /* ---------- Correction des temps ---------- */
  const STEPS = [[-60, '−1 min'], [-10, '−10 s'], [10, '+10 s'], [60, '+1 min']];
  $('adjusters').innerHTML = [0, 1].map(i => `<section class="adj"><h2><span></span><output></output></h2><div>${
    STEPS.map(([d, l]) => `<button data-i="${i}" data-d="${d}">${l}</button>`).join('')}</div></section>`).join('');
  const showAdjust = () => document.querySelectorAll('.adj').forEach((s, i) => {
    s.querySelector('span').textContent = nameOf(i);
    s.querySelector('output').textContent = Clock.format(Clock.remaining(game, i, now()));
  });
  $('adjust').onclick = () => {
    hold();
    if (game.phase === 'paused') { showAdjust(); $('dAdjust').showModal(); }
  };
  $('adjusters').onclick = e => {
    const { i, d } = e.target.dataset;
    if (d && Clock.adjust(game, +i, d * 1000, now())) { changed(); showAdjust(); }
  };

  /* ---------- Réglages ---------- */
  const num = id => +$(id).value;
  $('presets').innerHTML = PRESETS.map(([n, m, b], k) => `<button type="button" data-k="${k}"><b>${m}+${b}</b>${n}</button>`).join('');
  const markPreset = () => document.querySelectorAll('#presets button').forEach(b => {
    const [, m, s] = PRESETS[b.dataset.k];
    b.setAttribute('aria-pressed', !$('handicap').checked && num('min') === m && num('sec') === 0 && num('bonus') === s);
  });
  const fill = (base, m, s) => { $(m).value = Math.floor(base / 60000); $(s).value = base / 1000 % 60; };
  const toggleBlack = () => {
    const on = $('handicap').checked;
    $('blackTime').hidden = !on;
    $('minB').disabled = $('secB').disabled = !on;
  };
  $('settings').onclick = () => {
    hold();
    fill(prefs.base[0], 'min', 'sec');
    fill(prefs.base[1], 'minB', 'secB');
    $('bonus').value = prefs.bonus / 1000;
    $('mode').value = prefs.mode;
    $('handicap').checked = prefs.base[0] !== prefs.base[1];
    $('name0').value = prefs.names[0];
    $('name1').value = prefs.names[1];
    $('error').textContent = '';
    toggleBlack();
    markPreset();
    $('dSettings').showModal();
  };
  $('presets').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const [, m, s] = PRESETS[b.dataset.k];
    $('min').value = $('minB').value = m;
    $('sec').value = $('secB').value = 0;
    $('bonus').value = s;
    $('handicap').checked = false;
    toggleBlack();
    markPreset();
  };
  $('form').oninput = () => { toggleBlack(); markPreset(); };
  $('form').onsubmit = e => {
    e.preventDefault();
    const w = (num('min') * 60 + num('sec')) * 1000;
    const b = $('handicap').checked ? (num('minB') * 60 + num('secB')) * 1000 : w;
    if (!w || !b) { $('error').textContent = 'Chaque joueur doit avoir au moins une seconde.'; return; }
    prefs = { ...prefs, base: [w, b], bonus: num('bonus') * 1000, mode: $('mode').value,
      names: [$('name0').value.trim(), $('name1').value.trim()] };
    $('dSettings').close();
    fresh();
  };

  /* ---------- Application installable ---------- */
  let prompt;
  const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    prompt = e;
    $('install').hidden = false;
    $('installBtn').hidden = false;
    $('installTip').textContent = '';
  });
  addEventListener('appinstalled', () => { $('install').hidden = true; });
  $('installBtn').onclick = async () => { const p = prompt; prompt = null; $('install').hidden = true; await p?.prompt(); };
  try {
    navigator.serviceWorker?.register('sw.js').then(() => {
      const ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (ios && !standalone) {
        $('install').hidden = false;
        $('installBtn').hidden = true;
        $('installTip').textContent = 'Pour installer : bouton Partager, puis « Sur l’écran d’accueil ».';
      }
    }).catch(() => {});
  } catch { /* cadre qui interdit les service workers */ }

  document.addEventListener('visibilitychange', () => { save(); keepAwake(); });
  addEventListener('pagehide', save);
  render();
  loop();
}
