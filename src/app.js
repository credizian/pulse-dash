(function() {
  'use strict';

  const C = window.GDCore;
  const PH = window.GDPhysics;
  const LV = window.GDLevels;
  const RN = window.GDRenderer;
  const Store = C.GDStore;
  const Audio = C.GDAudio;

  Store.load();

  const canvas = document.getElementById('game-canvas');
  const renderer = RN.createRenderer(canvas);
  const $ = (id) => document.getElementById(id);

  // URL parameter options (?perf, ?res=low|med|high|0.25..1, ?ldm=1, ?sw=0, ?level=...)
  function parseUrlParams() {
    const out = { perf: false, lowDetail: false, resScale: 1, sw: true, level: '' };
    try {
      const sp = new URLSearchParams(window.location.search || '');
      if (sp.has('perf')) out.perf = sp.get('perf') !== '0';
      if (sp.has('ldm')) out.lowDetail = sp.get('ldm') !== '0';
      if (sp.has('sw')) out.sw = sp.get('sw') !== '0';
      if (sp.has('level')) out.level = sp.get('level') || '';
      const res = (sp.get('res') || '').toLowerCase();
      if (res === 'low') out.resScale = 0.67;
      else if (res === 'med' || res === 'medium') out.resScale = 0.75;
      else if (res === 'high' || res === 'auto' || !res) out.resScale = 1;
      else {
        const n = parseFloat(res);
        if (Number.isFinite(n) && n >= 0.25 && n <= 1) out.resScale = n;
      }
    } catch (e) {}
    return out;
  }
  const urlOpts = parseUrlParams();
  function isLowDetail() {
    return !!(Store.data.settings.lowDetail || urlOpts.lowDetail);
  }
  function applyRenderScale() {
    renderer.resize({ lowDetail: isLowDetail(), resScale: urlOpts.resScale });
  }
  function formatPct(val) {
    const clamped = Math.max(0, Math.min(100, val || 0));
    return Store.data.settings.decimalPct ? `${clamped.toFixed(1)}%` : `${Math.floor(clamped)}%`;
  }
  applyRenderScale();

  // App state
  let screen = 'menu'; // 'menu' | 'select' | 'playing' | 'editor'
  let paused = false;
  let selectedIdx = 0; // 0..21
  let selectedPlayMode = 'normal'; // 'normal' | 'threeLife' | 'practice' | 'demo'
  let activeSettingsTab = 'assists'; // 'assists' | 'game' | 'controls' | 'save'
  let modalStack = [];
  let hudCache = {};
  let engine = null;
  let demoCtrl = null;
  let curLevelMeta = null;
  let isCustomTest = false;
  let deathTimer = 0;
  let inputHeld = false;
  let keysDown = new Set();
  let activePointers = new Set();
  function syncInputHeld() {
    inputHeld = keysDown.has('Space') || keysDown.has('ArrowUp') || keysDown.has('KeyW') || activePointers.size > 0;
  }
  let lastFrameTime = performance.now();
  let perfFrames = 0;
  let perfAccum = 0;
  let toastTimer = 0;
  let pbNotified = false;
  let startBest = 0;
  let garageMode = 'cube';
  let jsonModalMode = 'editor'; // 'editor' | 'save' | 'share'

  const MODE_INFO = {
    normal:    { desc: 'Classic 1-hit run — earn Stars & Secret Coins.', btnText: '▶ PLAY LEVEL', btnCls: 'gd-btn-green' },
    threeLife: { desc: '3 hearts per run — continue close to where you crashed (still earns Stars & Coins).', btnText: '♥ PLAY · 3 LIVES', btnCls: 'gd-btn-red' },
    practice:  { desc: 'Drop checkpoints [Z] and jump to any % to learn tough parts (auto-escapes trapped checkpoints).', btnText: '♦ START PRACTICE', btnCls: 'gd-btn-cyan' },
    demo:      { desc: 'Hands-free auto-play — watch a full 100% run to see the path.', btnText: '▶ WATCH DEMO', btnCls: 'gd-btn-gold' }
  };

  // Background color smooth morph on Menu/Select
  let bgCur = Object.assign({}, C.LEVEL_META[0].baseColors);
  let bgTarget = Object.assign({}, C.LEVEL_META[0].baseColors);

  function blurActiveControl() {
    const ae = document.activeElement;
    if (ae && ae !== document.body && typeof ae.blur === 'function') {
      try { ae.blur(); } catch (e) {}
    }
  }

  function trainingLabel(val) {
    return val === 'hard' ? 'HARD PARTS' : val === 'all' ? 'ALL CUES' : 'OFF';
  }

  function setTrainingLayer(val) {
    const next = (val === 'hard' || val === 'all') ? val : 'off';
    Store.data.settings.trainingLayer = next;
    Store.save();
    syncOptionCheckboxes();
    if (screen === 'playing') showToast(`GUIDE: ${trainingLabel(next)}`);
  }

  function cycleTrainingLayer() {
    const order = ['off', 'hard', 'all'];
    const cur = Store.data.settings.trainingLayer || 'off';
    setTrainingLayer(order[(order.indexOf(cur) + 1) % order.length]);
  }

  function setSlowMo(val) {
    const n = parseFloat(val);
    Store.data.settings.slowMo = (!isNaN(n) && n >= 0.45 && n <= 1.0) ? n : 1.0;
    Store.save();
    syncOptionCheckboxes();
    if (screen === 'playing') {
      const pct = Math.round(Store.data.settings.slowMo * 100);
      showToast(pct <= 52 ? 'SPEED: 50% (KID MODE)' : `SPEED: ${pct}%`);
    }
  }

  function cycleSlowMo() {
    const order = [1.0, 0.8, 0.65, 0.5];
    const cur = parseFloat(Store.data.settings.slowMo || 1);
    let idx = 0;
    let bestDiff = 99;
    order.forEach((v, i) => {
      const d = Math.abs(v - cur);
      if (d < bestDiff) { bestDiff = d; idx = i; }
    });
    setSlowMo(order[(idx + 1) % order.length]);
  }

  function toggleLockCamera() {
    Store.data.settings.lockCamera = !Store.data.settings.lockCamera;
    Store.save();
    syncOptionCheckboxes();
    if (screen === 'playing') showToast(Store.data.settings.lockCamera ? 'CAMERA: STEADY' : 'CAMERA: DYNAMIC');
  }

  function setSelectedPlayMode(mode) {
    if (!MODE_INFO[mode]) mode = 'normal';
    selectedPlayMode = mode;
    document.querySelectorAll('[data-play-mode]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-play-mode') === mode);
    });
    const info = MODE_INFO[mode];
    const descEl = $('sel-mode-desc');
    if (descEl) descEl.textContent = info.desc;
    const launchBtn = $('btn-play-launch');
    if (launchBtn) {
      launchBtn.textContent = info.btnText;
      launchBtn.className = `gd-btn ${info.btnCls} gd-btn-play`;
      const meta = C.LEVEL_META[selectedIdx];
      const unlocked = meta ? isLevelUnlocked(meta) : true;
      launchBtn.disabled = !unlocked && mode !== 'demo';
    }
  }

  function showToast(text) {
    const el = $('hud-toast');
    el.textContent = text;
    el.classList.add('show');
    toastTimer = 1.65;
  }

  function setScreen(s) {
    screen = s;
    paused = false;
    modalStack = [];
    hudCache = {};
    document.body.classList.toggle('on-menu', s === 'menu');
    $('screen-menu').classList.toggle('active', s === 'menu');
    $('screen-select').classList.toggle('active', s === 'select');
    $('screen-editor').classList.toggle('active', s === 'editor');
    $('hud').classList.toggle('active', s === 'playing');
    if (s !== 'playing') $('hud-train-prompt').classList.remove('active');
    closeAllModals();
    if (s === 'playing') blurActiveControl();
    if (s === 'select') renderSelectCard();
    if (s === 'editor') {
      resizeEditor();
      renderEditor();
    }
    if (s === 'menu') {
      bgTarget = Object.assign({}, C.LEVEL_META[selectedIdx].baseColors);
    }
  }

  function getActiveModalId() {
    const el = document.querySelector('.modal-backdrop.active');
    return el ? el.id : null;
  }

  function openModal(id, opts) {
    opts = opts || {};
    const curId = getActiveModalId();
    if (opts.pushCurrent && curId && curId !== id) {
      modalStack.push(curId);
    } else if (!opts.pushCurrent && !opts.keepStack) {
      modalStack = [];
    }
    document.querySelectorAll('.modal-backdrop').forEach(el => el.classList.remove('active'));
    const m = $(id);
    if (m) m.classList.add('active');
    if (id === 'modal-garage') renderGarage();
    if (id === 'modal-options') syncOptionCheckboxes();
    if (id === 'modal-stats') renderStats();
    if (id === 'modal-pause') refreshPauseModal();
  }

  function switchSettingsTab(tab) {
    activeSettingsTab = tab || 'assists';
    document.querySelectorAll('[data-stab]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-stab') === activeSettingsTab);
    });
    document.querySelectorAll('.settings-tab-panel').forEach(p => {
      p.classList.toggle('active', p.id === `stab-${activeSettingsTab}`);
    });
    if (activeSettingsTab === 'save') syncOptionCheckboxes();
  }

  function openSettings(tab, opts) {
    switchSettingsTab(tab || activeSettingsTab || 'assists');
    openModal('modal-options', opts);
  }

  function closeAllModals() {
    modalStack = [];
    document.querySelectorAll('.modal-backdrop').forEach(el => el.classList.remove('active'));
  }

  function closeTopModal() {
    const curId = getActiveModalId();
    if (!curId) return;
    if (curId === 'modal-pause' && screen === 'playing' && paused) {
      togglePause();
      return;
    }
    if (modalStack.length > 0) {
      const prevId = modalStack.pop();
      openModal(prevId, { keepStack: true });
      return;
    }
    closeAllModals();
  }

  function anyModalOpen() {
    return !!document.querySelector('.modal-backdrop.active');
  }

  // ---- LEVEL SELECT CAROUSEL ----
  function isLevelUnlocked(meta) {
    if (Store.data.settings.unlockAll) return true;
    return Store.totalCoins() >= (meta.coinLock || 0);
  }

  function renderQuickStrip() {
    const strip = $('quick-strip');
    strip.innerHTML = '';
    C.LEVEL_META.forEach((m, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dot-btn';
      btn.textContent = String(m.id);
      btn.title = `${m.id}. ${m.name} (${m.difficulty.toUpperCase()})`;
      const st = Store.data.levels[m.id];
      if (st && st.completed) btn.classList.add('done');
      if (i === selectedIdx) btn.classList.add('active');
      if (m.difficulty === 'demon') btn.classList.add('demon');
      btn.addEventListener('click', () => {
        Audio.play('click');
        selectedIdx = i;
        renderSelectCard();
      });
      strip.appendChild(btn);
    });
    if (strip.scrollWidth > strip.clientWidth) {
      const activeBtn = strip.querySelector('.dot-btn.active');
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
      }
    }
  }

  function renderSelectCard() {
    const meta = C.LEVEL_META[selectedIdx];
    bgTarget = Object.assign({}, meta.baseColors);
    const saved = Store.getLevel(meta.id);
    const unlocked = isLevelUnlocked(meta);
    const diffInfo = C.DIFF_COLORS[meta.difficulty] || C.DIFF_COLORS.easy;

    $('sel-total-stars').textContent = String(Store.recalcStars());
    $('sel-total-coins').textContent = `${Store.totalCoins()}/66`;
    $('sel-total-done').textContent = `${Store.totalCompleted()}/22`;

    $('card-diff-face').innerHTML = C.difficultySvg(meta.difficulty);
    $('card-index').textContent = `${meta.id} / 22`;
    $('card-diff-label').textContent = diffInfo.label;
    $('card-diff-label').style.color = diffInfo.color;
    $('card-stars').innerHTML = `&#11088; ${meta.stars}`;
    $('card-name').textContent = meta.name;
    $('card-tagline').textContent = meta.tagline;

    const modesEl = $('card-modes');
    modesEl.innerHTML = meta.modes.map(m => `<span class="mode-pill">${C.MODE_LABELS[m] || m}</span>`).join('');

    $('card-coins').innerHTML = [0, 1, 2].map(i => C.coinSvg(!!saved.coins[i])).join('');

    const nb = Math.round(saved.normalBest || 0);
    const pb = Math.round(saved.practiceBest || 0);
    $('card-prog-normal').style.width = `${nb}%`;
    $('card-pct-normal').textContent = `${nb}%`;
    $('card-prog-practice').style.width = `${pb}%`;
    $('card-pct-practice').textContent = `${pb}%`;

    const card = $('level-card');
    card.classList.toggle('locked', !unlocked);
    const lockNote = $('card-lock-note');
    if (!unlocked) {
      lockNote.style.display = 'block';
      lockNote.textContent = `LOCKED — Collect ${meta.coinLock} Secret Coins (${Store.totalCoins()}/${meta.coinLock}) or enable "Unlock All 22 Levels" in Settings`;
    } else {
      lockNote.style.display = 'none';
    }

    setSelectedPlayMode(selectedPlayMode);
    syncOptionCheckboxes();
    renderQuickStrip();
  }

  function stepCarousel(dir) {
    Audio.play('click');
    selectedIdx = (selectedIdx + dir + C.LEVEL_META.length) % C.LEVEL_META.length;
    renderSelectCard();
  }

  // ---- GAMEPLAY LIFECYCLE ----
  function launchLevel(levelObj, opts) {
    opts = opts || {};
    Audio.unlock();
    Audio.lastBeatIdx = -1;
    blurActiveControl();
    isCustomTest = !!opts.isCustom;
    curLevelMeta = opts.meta || {
      id: levelObj.id || 0, name: levelObj.name || 'Custom Level',
      stars: levelObj.stars || 0, orbs: levelObj.orbs || 0, bpm: levelObj.bpm || 130
    };
    engine = PH.createEngine(levelObj, {
      practiceMode: !!opts.practice,
      demoMode: !!opts.demo,
      threeLifeMode: !!opts.threeLife,
      noclip: !!Store.data.settings.noclip
    });
    demoCtrl = opts.demo ? LV.createDemoController(levelObj) : null;
    renderer.resetCamera();
    deathTimer = 0;
    inputHeld = false;
    keysDown.clear();
    pbNotified = false;
    hudCache = {};
    if (!isCustomTest && !opts.demo) {
      const saved = Store.getLevel(curLevelMeta.id);
      saved.attempts = (saved.attempts || 0) + 1;
      Store.data.stats.totalAttempts = (Store.data.stats.totalAttempts || 0) + 1;
      startBest = opts.practice ? (saved.practiceBest || 0) : (saved.normalBest || 0);
      Store.save();
    } else {
      startBest = 0;
    }
    setScreen('playing');
    updateHud();
  }

  function startSelectedLevel(opts) {
    opts = opts || {};
    const meta = C.LEVEL_META[selectedIdx];
    if (!opts.demo && !isLevelUnlocked(meta)) return;
    const lvl = LV.getLevel(meta.id);
    launchLevel(lvl, {
      meta,
      practice: !!opts.practice,
      demo: !!opts.demo,
      threeLife: !!opts.threeLife
    });
  }

  function updateHud() {
    if (!engine) return;
    const st = engine.state;
    const p0 = st.players[0];
    const pctTxt = formatPct(st.pct);
    if (hudCache.pctTxt !== pctTxt) {
      hudCache.pctTxt = pctTxt;
      $('hud-pct').textContent = pctTxt;
    }
    const barW = `${st.pct.toFixed(2)}%`;
    if (hudCache.barW !== barW) {
      hudCache.barW = barW;
      $('hud-bar-fill').style.width = barW;
    }
    const isPract = st.practiceMode && !st.demoMode;
    if (hudCache.barPract !== isPract || hudCache.barDemo !== st.demoMode) {
      hudCache.barPract = isPract;
      hudCache.barDemo = st.demoMode;
      const fill = $('hud-bar-fill');
      fill.classList.toggle('practice', isPract);
      fill.classList.toggle('demo', st.demoMode);
    }

    const pbKey = (startBest > 0 && startBest < 100 && !st.demoMode && !isCustomTest) ? `${startBest}%` : '';
    if (hudCache.pbKey !== pbKey) {
      hudCache.pbKey = pbKey;
      const pb = $('hud-pb-marker');
      if (pbKey) { pb.style.display = 'block'; pb.style.left = pbKey; }
      else { pb.style.display = 'none'; }
    }

    const modeName = C.MODE_LABELS[p0.mode] || p0.mode.toUpperCase();
    const flags = [];
    if (p0.mini) flags.push('MINI');
    if (st.dual) flags.push('DUAL');
    if (st.speedIdx !== 1) flags.push(['0.5x','1x','2x','3x','4x'][st.speedIdx]);
    const modeTxt = [modeName, ...flags].join(' · ');
    if (hudCache.modeTxt !== modeTxt) {
      hudCache.modeTxt = modeTxt;
      $('hud-mode-pill').textContent = modeTxt;
    }

    const livesKey = (st.threeLifeMode && !st.practiceMode && !st.demoMode) ? String(st.lives) : 'hidden';
    if (hudCache.livesKey !== livesKey) {
      hudCache.livesKey = livesKey;
      const livesEl = $('hud-lives');
      if (livesKey !== 'hidden') {
        livesEl.style.display = 'inline-flex';
        let hearts = '';
        for (let i = 0; i < 3; i++) {
          hearts += `<span class="${i < st.lives ? '' : 'heart-lost'}">&#9829;</span>`;
          if (i < 2) hearts += ' ';
        }
        livesEl.innerHTML = hearts;
      } else {
        livesEl.style.display = 'none';
      }
    }

    let flagKey = 'none', flagCls = 'hud-pill practice', flagTxt = '';
    if (st.demoMode) {
      flagKey = 'demo'; flagCls = 'hud-pill demo'; flagTxt = 'DEMO AUTO-PLAY';
    } else if (st.practiceMode) {
      flagKey = 'practice'; flagCls = 'hud-pill practice';
      flagTxt = 'PRACTICE';
    } else if (st.threeLifeMode) {
      flagKey = '3life'; flagCls = 'hud-pill lives'; flagTxt = '3 LIVES';
    }
    if (hudCache.flagKey !== flagKey) {
      hudCache.flagKey = flagKey;
      const flagPill = $('hud-flag-pill');
      if (flagKey === 'none') {
        flagPill.style.display = 'none';
      } else {
        flagPill.style.display = 'inline-flex';
        flagPill.className = flagCls;
        flagPill.textContent = flagTxt;
      }
    }

    const noclipTxt = (st.noclip && !st.demoMode)
      ? `NOCLIP · ${engine.noclipAccuracy().toFixed(1)}% · ${st.noclipHits} HIT${st.noclipHits === 1 ? '' : 'S'}`
      : '';
    if (hudCache.noclipTxt !== noclipTxt) {
      hudCache.noclipTxt = noclipTxt;
      const ncPill = $('hud-noclip-pill');
      if (ncPill) {
        if (noclipTxt) {
          ncPill.style.display = 'inline-flex';
          ncPill.textContent = noclipTxt;
        } else {
          ncPill.style.display = 'none';
        }
      }
    }

    const assists = [];
    const curSpd = parseFloat(Store.data.settings.slowMo || 1);
    if (curSpd < 0.99) {
      const spdPct = Math.round(curSpd * 100);
      assists.push(spdPct <= 52 ? '50% KID SPD [S]' : `${spdPct}% SPD [S]`);
    }
    const tVal = Store.data.settings.trainingLayer || 'off';
    if (tVal !== 'off') assists.push(`GUIDE: ${tVal.toUpperCase()} [T]`);
    if (Store.data.settings.lockCamera) assists.push('STEADY CAM [C]');
    const assistTxt = assists.join(' · ');
    if (hudCache.assistTxt !== assistTxt) {
      hudCache.assistTxt = assistTxt;
      const aPill = $('hud-assist-pill');
      if (assistTxt) {
        aPill.style.display = 'inline-flex';
        aPill.textContent = assistTxt;
      } else {
        aPill.style.display = 'none';
      }
    }

    if (hudCache.pcActive !== isPract) {
      hudCache.pcActive = isPract;
      $('hud-practice-controls').classList.toggle('active', isPract);
    }
    const cpTxt = `${st.checkpoints.length} CP`;
    if (hudCache.cpTxt !== cpTxt) {
      hudCache.cpTxt = cpTxt;
      $('hud-cp-count').textContent = cpTxt;
    }

    const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    const touchActive = isTouch && screen === 'playing' && !paused;
    if (hudCache.touchActive !== touchActive) {
      hudCache.touchActive = touchActive;
      $('btn-touch-jump').classList.toggle('active', touchActive);
    }
  }

  function recordProgress(completed) {
    if (isCustomTest || !engine || engine.state.demoMode) return [];
    const st = engine.state;
    const saved = Store.getLevel(curLevelMeta.id);
    const pct = completed ? 100 : Math.floor(st.pct);
    if (st.usedNoclip) {
      // Noclip prevents cheesing Normal completion, Stars, or Coins.
      if (st.practiceMode && pct > (saved.practiceBest || 0)) saved.practiceBest = pct;
      Store.save();
      return [];
    }
    if (st.practiceMode) {
      if (pct > (saved.practiceBest || 0)) saved.practiceBest = pct;
      if (completed) saved.practiceCompleted = true;
    } else {
      if (pct > (saved.normalBest || 0)) saved.normalBest = pct;
      if (completed) saved.completed = true;
      for (let i = 0; i < 3; i++) {
        if (st.coinsRun[i]) saved.coins[i] = true;
      }
    }
    if (completed && !st.practiceMode) {
      const gained = Math.max(25, curLevelMeta.orbs || 50);
      Store.data.stats.manaOrbs = (Store.data.stats.manaOrbs || 0) + gained;
    }
    Store.recalcStars();
    const achs = Store.checkAchievements();
    Store.save();
    return achs;
  }

  function getCurrentEngineMode() {
    if (!engine) return 'normal';
    const st = engine.state;
    if (st.demoMode) return 'demo';
    if (st.practiceMode) return 'practice';
    if (st.threeLifeMode) return 'threeLife';
    return 'normal';
  }

  function refreshPauseModal() {
    if (!engine) return;
    const st = engine.state;
    $('pause-level-name').textContent = curLevelMeta.name;
    $('pause-attempt-lbl').textContent = `Attempt ${st.attempt}`;
    $('pause-pct-lbl').textContent = formatPct(st.pct);
    $('pause-prog-fill').style.width = `${st.pct}%`;
    $('pause-prog-fill').className = st.practiceMode ? 'prog-fill-practice' : 'prog-fill-normal';
    $('pause-practice-tools').style.display = st.practiceMode ? 'flex' : 'none';
    $('pause-jump-slider').value = String(Math.floor(st.pct));
    $('pause-jump-val').textContent = `${Math.floor(st.pct)}%`;
    $('btn-pause-editor').style.display = isCustomTest ? 'inline-flex' : 'none';
    const curMode = getCurrentEngineMode();
    document.querySelectorAll('[data-pause-mode]').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-pause-mode') === curMode);
    });
    syncOptionCheckboxes();
  }

  function togglePause() {
    if (screen !== 'playing' || !engine || engine.state.status === 'victory') return;
    paused = !paused;
    if (paused) {
      recordProgress(false);
      clearAllInputs();
      openModal('modal-pause');
    } else {
      closeAllModals();
      blurActiveControl();
      lastFrameTime = performance.now();
    }
  }

  function restartRun(fromStart) {
    if (!engine) return;
    paused = false;
    closeAllModals();
    blurActiveControl();
    clearAllInputs();
    engine.state.attempt++;
    if (!isCustomTest && !engine.state.demoMode) {
      const saved = Store.getLevel(curLevelMeta.id);
      saved.attempts = (saved.attempts || 0) + 1;
      Store.data.stats.totalAttempts = (Store.data.stats.totalAttempts || 0) + 1;
      Store.save();
    }
    engine.reset(!fromStart && engine.state.practiceMode && engine.state.checkpoints.length > 0);
    if (fromStart) {
      renderer.resetCamera();
      pbNotified = false;
    }
    if (demoCtrl) demoCtrl = LV.createDemoController(engine.state.level);
    deathTimer = 0;
    Audio.lastBeatIdx = -1;
    hudCache = {};
    updateHud();
  }

  function showVictory() {
    const st = engine.state;
    const isPractice = st.practiceMode;
    const achs = recordProgress(true);
    $('victory-title').textContent = st.demoMode
      ? 'DEMO COMPLETE!'
      : (st.usedNoclip ? 'NOCLIP COMPLETE!'
      : isPractice ? 'PRACTICE COMPLETE!'
      : st.threeLifeMode ? '3-LIFE VICTORY!' : 'LEVEL COMPLETE!');
    $('victory-level-name').textContent = curLevelMeta.name;
    $('victory-coins').innerHTML = [0, 1, 2].map(i => C.coinSvg(!!st.coinsRun[i])).join('');
    $('v-attempts').textContent = String(st.attempt);
    $('v-jumps').textContent = String(st.jumps);
    $('v-time').textContent = `${Math.round(st.levelTime)}s`;
    let rew = st.demoMode
      ? 'Now try it yourself in Normal, 3-Life, or Practice mode!'
      : st.usedNoclip
        ? `Accuracy: ${engine.noclipAccuracy().toFixed(1)}% (${st.noclipHits} hit${st.noclipHits === 1 ? '' : 's'}) · Turn off Noclip to earn Stars & Coins!`
      : isPractice
        ? 'Great warm-up! Try beating it in Normal or 3-Life Mode for Stars!'
        : `⭐ +${curLevelMeta.stars || 0} Stars  ·  ◆ +${curLevelMeta.orbs || 50} Orbs`;
    const spdPct = Math.round((Store.data.settings.slowMo || 1) * 100);
    if (spdPct < 100) rew += `  ·  ${spdPct}% Speed`;
    if (achs.length) rew += `  ·  🏆 ${achs[0].name}!`;
    $('victory-rewards').textContent = rew;
    $('btn-vic-next').style.display = (!isCustomTest && selectedIdx < 21) ? 'inline-flex' : 'none';
    openModal('modal-victory');
  }

  // ---- ICON KIT (GARAGE) ----
  function renderGaragePreview() {
    const gc = $('garage-canvas');
    if (!gc) return;
    const gctx = gc.getContext('2d');
    const kit = Store.data.kit;
    gctx.clearRect(0, 0, gc.width, gc.height);
    const modes = ['cube','ship','ball','ufo','wave','robot','spider','swing'];
    const gap = gc.width / modes.length;
    modes.forEach((m, i) => {
      const cx = gap * (i + 0.5);
      gctx.save();
      gctx.translate(cx, gc.height * 0.5);
      RN.drawIcon(gctx, m, kit[m] || 0, kit.c1, kit.c2, kit.glow, m === garageMode ? 52 : 38, performance.now() / 1000, { swingDir: 1, grounded: true });
      gctx.restore();
      if (m === garageMode) {
        gctx.strokeStyle = '#ffd43b'; gctx.lineWidth = 3;
        gctx.strokeRect(cx - 32, 16, 64, 80);
      }
    });
  }

  function renderGarage() {
    const kit = Store.data.kit;
    const done = Store.totalCompleted();
    const modes = ['cube','ship','ball','ufo','wave','robot','spider','swing'];
    const tabs = $('garage-tabs');
    tabs.innerHTML = '';
    modes.forEach(m => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tab-btn' + (m === garageMode ? ' active' : '');
      btn.textContent = C.MODE_LABELS[m];
      btn.addEventListener('click', () => { Audio.play('click'); garageMode = m; renderGarage(); });
      tabs.appendChild(btn);
    });

    const grid = $('garage-icons');
    grid.innerHTML = '';
    const count = C.ICON_COUNTS[garageMode] || 4;
    const unlocks = C.ICON_UNLOCKS[garageMode] || [];
    for (let i = 0; i < count; i++) {
      const req = unlocks[i] || 0;
      const unlocked = Store.data.settings.unlockAll || done >= req;
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.className = 'icon-slot' + ((kit[garageMode] || 0) === i ? ' selected' : '') + (!unlocked ? ' locked' : '');
      const cv = document.createElement('canvas');
      cv.width = 96; cv.height = 96;
      const c2 = cv.getContext('2d');
      c2.translate(48, 48);
      RN.drawIcon(c2, garageMode, i, kit.c1, kit.c2, kit.glow, 60, 0, { swingDir: 1, grounded: true });
      slot.appendChild(cv);
      if (!unlocked) {
        const tag = document.createElement('span');
        tag.className = 'icon-lock-tag';
        tag.textContent = `${req}★`;
        slot.appendChild(tag);
      }
      slot.addEventListener('click', () => {
        if (!unlocked) return;
        Audio.play('click');
        kit[garageMode] = i;
        Store.save();
        renderGarage();
      });
      grid.appendChild(slot);
    }

    const renderSwatches = (elId, key) => {
      const row = $(elId);
      row.innerHTML = '';
      C.ICON_COLORS.forEach(col => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch' + (kit[key] === col ? ' selected' : '');
        b.style.background = col;
        b.title = col;
        b.addEventListener('click', () => {
          Audio.play('click');
          kit[key] = col;
          Store.save();
          renderGarage();
        });
        row.appendChild(b);
      });
    };
    renderSwatches('garage-c1', 'c1');
    renderSwatches('garage-c2', 'c2');

    $('g-opt-glow').checked = !!kit.glow;
    const trRow = $('garage-trails');
    trRow.innerHTML = '';
    C.TRAIL_STYLES.forEach(tr => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab-btn' + (kit.trail === tr.id ? ' active' : '');
      b.textContent = tr.name;
      b.addEventListener('click', () => { Audio.play('click'); kit.trail = tr.id; Store.save(); renderGarage(); });
      trRow.appendChild(b);
    });
    renderGaragePreview();
  }

  // ---- OPTIONS & STATS ----
  function updateBugReportLink() {
    const link = $('btn-report-bug');
    if (!link) return;
    const s = Store.data.settings;
    const lvlName = curLevelMeta ? curLevelMeta.name : (C.LEVEL_META[selectedIdx] ? C.LEVEL_META[selectedIdx].name : 'Menu');
    const mode = screen === 'playing' ? getCurrentEngineMode() : selectedPlayMode;
    const body = [
      '### What happened?',
      '',
      '### Steps to reproduce',
      '1. ',
      '',
      '### Diagnostics (auto-filled)',
      `- **Screen / Level:** ${screen} / ${lvlName}`,
      `- **Play Mode:** ${mode}`,
      `- **Viewport:** ${window.innerWidth}×${window.innerHeight} (DPR ${renderer.getDpr().toFixed(2)})`,
      `- **Touch device:** ${('ontouchstart' in window) || navigator.maxTouchPoints > 0}`,
      `- **Settings:** guide=${s.trainingLayer}, steadyCam=${!!s.lockCamera}, noclip=${!!s.noclip}, lowDetail=${isLowDetail()}, decimalPct=${!!s.decimalPct}`,
      `- **Browser:** ${navigator.userAgent || 'unknown'}`
    ].join('\n');
    const title = `Bug: [${lvlName}] `;
    link.href = `https://github.com/credizian/pulse-dash/issues/new?labels=bug&title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
  }

  function syncOptionCheckboxes() {
    const s = Store.data.settings;
    const tVal = s.trainingLayer || 'off';
    const slowVal = parseFloat(s.slowMo || 1);

    const setChecked = (id, val) => { const el = $(id); if (el) el.checked = !!val; };
    setChecked('sel-camlock', s.lockCamera);
    setChecked('opt-camlock', s.lockCamera);
    setChecked('p-opt-camlock', s.lockCamera);
    setChecked('opt-noclip', s.noclip);
    setChecked('p-opt-noclip', s.noclip);
    setChecked('opt-sfx', s.sfx);
    setChecked('p-opt-sfx', s.sfx);
    setChecked('opt-beat', s.synthBeat);
    setChecked('opt-retry', s.autoRetry);
    setChecked('opt-fast', s.fastRespawn);
    setChecked('opt-hitbox', s.hitboxes);
    setChecked('opt-autocp', s.autoCheckpoints);
    setChecked('opt-hints', s.hints);
    setChecked('opt-decpct', s.decimalPct);
    setChecked('opt-lowdetail', s.lowDetail || urlOpts.lowDetail);
    setChecked('opt-perf', s.showPerf || urlOpts.perf);
    setChecked('opt-unlockall', s.unlockAll);

    document.querySelectorAll('[data-guide]').forEach(btn => {
      const v = btn.getAttribute('data-guide');
      const isAct = v === tVal;
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('guide-on', isAct && v !== 'off');
    });

    const slowBtns = document.querySelectorAll('[data-slow]');
    let matchedSlow = false;
    slowBtns.forEach(btn => {
      const v = parseFloat(btn.getAttribute('data-slow')) || 1;
      const isAct = Math.abs(v - slowVal) < 0.06;
      if (isAct) matchedSlow = true;
      btn.classList.toggle('active', isAct);
      btn.classList.toggle('guide-on', isAct && v < 0.99);
    });
    if (!matchedSlow) {
      slowBtns.forEach(btn => {
        const v = parseFloat(btn.getAttribute('data-slow')) || 1;
        const isAct = v === 1;
        btn.classList.toggle('active', isAct);
        btn.classList.remove('guide-on');
      });
    }

    const sumEl = $('save-tab-summary');
    if (sumEl) {
      sumEl.textContent = `Current Save: ${Store.totalCompleted()}/22 levels completed · ${Store.totalCoins()}/66 coins · ${Store.recalcStars()} stars · ${Store.data.customLevels.length} custom levels`;
    }

    updateBugReportLink();
    if (screen === 'playing' && engine) updateHud();
  }

  function renderStats() {
    Store.recalcStars();
    Store.checkAchievements();
    const st = Store.data.stats;
    $('stats-summary').innerHTML = [
      ['Stars', Store.data.stats.stars],
      ['Completed', `${Store.totalCompleted()}/22`],
      ['Secret Coins', `${Store.totalCoins()}/66`],
      ['Mana Orbs', st.manaOrbs || 0],
      ['Total Attempts', st.totalAttempts || 0],
      ['Total Jumps', st.totalJumps || 0]
    ].map(([l, v]) => `<div class="v-stat"><div class="v-stat-val">${v}</div><div class="v-stat-lbl">${l}</div></div>`).join('');

    $('stats-ach-grid').innerHTML = C.ACHIEVEMENTS.map(a => {
      const earned = !!Store.data.achievements[a.id];
      return `<div class="ach-item${earned ? ' earned' : ''}">
        <div class="ach-badge">${earned ? a.icon : '🔒'}</div>
        <div><div class="ach-name">${a.name}</div><div class="ach-desc">${a.desc}</div></div>
      </div>`;
    }).join('');
  }

  // ---- LEVEL EDITOR ----
  const edCanvas = $('editor-canvas');
  const edCtx = edCanvas.getContext('2d');
  const ED_CATS = [
    { name: 'Blocks', items: [
      { id: 'block', lbl: 'Block' }, { id: 'slab', lbl: 'Slab' }, { id: 'breakable', lbl: 'Crack' },
      { id: 'slope_up', lbl: 'Slope ↗' }, { id: 'slope_down', lbl: 'Slope ↘' }, { id: 'erase', lbl: 'ERASE' }
    ]},
    { name: 'Hazards', items: [
      { id: 'spike', lbl: 'Spike ▲' }, { id: 'spike_down', lbl: 'Spike ▼' }, { id: 'spike_small', lbl: 'Mini ▲' },
      { id: 'saw', lbl: 'Saw ⚙' }, { id: 'erase', lbl: 'ERASE' }
    ]},
    { name: 'Orbs/Pads', items: [
      { id: 'pad_y', lbl: 'Pad Y' }, { id: 'pad_p', lbl: 'Pad P' }, { id: 'pad_r', lbl: 'Pad R' }, { id: 'pad_b', lbl: 'Pad B' },
      { id: 'orb_y', lbl: 'Orb Y' }, { id: 'orb_p', lbl: 'Orb P' }, { id: 'orb_r', lbl: 'Orb R' }, { id: 'orb_b', lbl: 'Orb B' },
      { id: 'orb_g', lbl: 'Orb G' }, { id: 'orb_d', lbl: 'Dash' }, { id: 'coin', lbl: 'Coin' }
    ]},
    { name: 'Portals', items: [
      { id: 'portal_cube', lbl: 'Cube' }, { id: 'portal_ship', lbl: 'Ship' }, { id: 'portal_ball', lbl: 'Ball' },
      { id: 'portal_ufo', lbl: 'UFO' }, { id: 'portal_wave', lbl: 'Wave' }, { id: 'portal_robot', lbl: 'Robot' },
      { id: 'portal_spider', lbl: 'Spider' }, { id: 'portal_swing', lbl: 'Swing' },
      { id: 'grav_up', lbl: 'Grav ▲' }, { id: 'grav_down', lbl: 'Grav ▼' },
      { id: 'spd_2', lbl: '2× Spd' }, { id: 'spd_3', lbl: '3× Spd' }
    ]}
  ];
  let edCat = 0;
  let edTool = 'block';
  let edCamX = 0;
  let edZoom = 40;
  let edObjs = [
    { t: 'spike', x: 10, y: 0 }, { t: 'block', x: 16, y: 0, w: 3, h: 1 },
    { t: 'pad_y', x: 24, y: 0 }, { t: 'spike', x: 26, y: 0 }, { t: 'spike', x: 27, y: 0 },
    { t: 'orb_y', x: 35, y: 2 }, { t: 'spike', x: 35, y: 0 }, { t: 'coin', x: 35, y: 4, idx: 0 }
  ];
  let edUndo = [];

  function resizeEditor() {
    const rect = edCanvas.parentElement.getBoundingClientRect();
    edCanvas.width = Math.max(300, Math.round(rect.width));
    edCanvas.height = Math.max(200, Math.round(rect.height));
  }

  function renderEdPalette() {
    const cats = $('ed-cats');
    cats.innerHTML = '';
    ED_CATS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tab-btn' + (i === edCat ? ' active' : '');
      b.textContent = c.name;
      b.addEventListener('click', () => { edCat = i; edTool = c.items[0].id; renderEdPalette(); });
      cats.appendChild(b);
    });
    const pal = $('ed-palette');
    pal.innerHTML = '';
    ED_CATS[edCat].items.forEach(it => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pal-item' + (edTool === it.id ? ' selected' : '');
      b.textContent = it.lbl;
      b.addEventListener('click', () => { edTool = it.id; renderEdPalette(); });
      pal.appendChild(b);
    });
  }

  function renderEditor() {
    const ew = edCanvas.width, eh = edCanvas.height;
    edCtx.fillStyle = '#071433';
    edCtx.fillRect(0, 0, ew, eh);
    const fy = eh - 84;
    // Grid
    edCtx.strokeStyle = 'rgba(255,255,255,0.10)';
    edCtx.lineWidth = 1;
    const xStart = Math.floor(edCamX);
    const xEnd = xStart + Math.ceil(ew / edZoom) + 1;
    for (let gx = xStart; gx <= xEnd; gx++) {
      const sx = (gx - edCamX) * edZoom;
      edCtx.beginPath(); edCtx.moveTo(sx, 0); edCtx.lineTo(sx, fy); edCtx.stroke();
    }
    for (let gy = 0; gy <= 12; gy++) {
      const sy = fy - gy * edZoom;
      edCtx.beginPath(); edCtx.moveTo(0, sy); edCtx.lineTo(ew, sy); edCtx.stroke();
    }
    // Ground
    edCtx.fillStyle = '#0e2869';
    edCtx.fillRect(0, fy, ew, eh - fy);
    edCtx.fillStyle = '#4de8ff';
    edCtx.fillRect(0, fy - 2, ew, 4);
    // Start line
    const stX = (0 - edCamX) * edZoom;
    edCtx.fillStyle = '#52ff38';
    edCtx.fillRect(stX - 2, 0, 4, fy);
    // Objects
    for (const o of edObjs) {
      const sx = (o.x - edCamX) * edZoom;
      const sy = fy - o.y * edZoom;
      const ow = (o.w || 1) * edZoom, oh = (o.h || 1) * edZoom;
      if (sx + ow < -40 || sx > ew + 40) continue;
      if (o.t === 'block' || o.t === 'slab' || o.t === 'breakable') {
        edCtx.fillStyle = o.t === 'breakable' ? '#4f6aa8' : '#10214a';
        edCtx.strokeStyle = '#fff'; edCtx.lineWidth = 2;
        edCtx.fillRect(sx, sy - (o.t === 'slab' ? oh * 0.45 : oh), ow, o.t === 'slab' ? oh * 0.45 : oh);
        edCtx.strokeRect(sx, sy - (o.t === 'slab' ? oh * 0.45 : oh), ow, o.t === 'slab' ? oh * 0.45 : oh);
      } else if (o.t.startsWith('spike')) {
        edCtx.fillStyle = '#181828'; edCtx.strokeStyle = '#fff'; edCtx.lineWidth = 2;
        edCtx.beginPath();
        if (o.t === 'spike_down') { edCtx.moveTo(sx, sy - edZoom); edCtx.lineTo(sx + edZoom * 0.5, sy); edCtx.lineTo(sx + edZoom, sy - edZoom); }
        else { edCtx.moveTo(sx, sy); edCtx.lineTo(sx + edZoom * 0.5, sy - (o.t === 'spike_small' ? edZoom * 0.5 : edZoom)); edCtx.lineTo(sx + edZoom, sy); }
        edCtx.closePath(); edCtx.fill(); edCtx.stroke();
      } else if (o.t === 'saw') {
        edCtx.fillStyle = '#ff3b52'; edCtx.beginPath(); edCtx.arc(sx, sy, edZoom * 0.6, 0, Math.PI * 2); edCtx.fill();
      } else if (o.t.startsWith('orb_') || o.t === 'coin') {
        edCtx.fillStyle = o.t === 'coin' ? '#ffd43b' : '#ffe63b';
        edCtx.beginPath(); edCtx.arc(sx + edZoom * 0.5, sy - edZoom * 0.5, edZoom * 0.35, 0, Math.PI * 2); edCtx.fill();
      } else if (o.t.startsWith('pad_')) {
        edCtx.fillStyle = '#ffe63b'; edCtx.fillRect(sx + 4, sy - 8, edZoom - 8, 8);
      } else {
        edCtx.fillStyle = '#52e5ff'; edCtx.fillRect(sx + 6, sy - edZoom * 3, edZoom * 0.65, edZoom * 3);
      }
    }
    $('ed-status').textContent = `x=${Math.round(edCamX)} · ${edObjs.length} objects`;
  }

  function edPlaceOrErase(clientX, clientY, forceErase) {
    const rect = edCanvas.getBoundingClientRect();
    const gx = Math.floor((clientX - rect.left) / edZoom + edCamX);
    const fy = edCanvas.height - 84;
    const gy = Math.floor((fy - (clientY - rect.top)) / edZoom);
    if (gx < 2 || gy < 0 || gy > 11) return;
    edUndo.push(JSON.stringify(edObjs));
    if (edUndo.length > 40) edUndo.shift();
    if (forceErase || edTool === 'erase') {
      edObjs = edObjs.filter(o => !(Math.floor(o.x) === gx && Math.floor(o.y) === gy));
    } else {
      edObjs = edObjs.filter(o => !(Math.floor(o.x) === gx && Math.floor(o.y) === gy));
      if (edTool === 'saw') edObjs.push({ t: 'saw', x: gx + 0.5, y: gy + 0.5, r: 0.7 });
      else if (edTool === 'coin') edObjs.push({ t: 'coin', x: gx, y: gy, idx: Math.min(2, edObjs.filter(o => o.t === 'coin').length) });
      else if (edTool.startsWith('portal_') || edTool.startsWith('grav_') || edTool.startsWith('spd_')) {
        edObjs.push({ t: edTool, x: gx, y: gy, w: 1.0, h: 4.0, floorY: 0, ceilingY: 10 });
      } else if (edTool === 'orb_d') edObjs.push({ t: 'orb_d', x: gx, y: gy, maxDist: 8 });
      else edObjs.push({ t: edTool, x: gx, y: gy, w: 1, h: edTool === 'slab' ? 0.45 : 1 });
    }
    renderEditor();
  }

  let edDragging = false, edEraseBtn = false;
  edCanvas.addEventListener('contextmenu', e => e.preventDefault());
  edCanvas.addEventListener('pointerdown', e => {
    edDragging = true;
    edEraseBtn = e.button === 2;
    edPlaceOrErase(e.clientX, e.clientY, edEraseBtn);
  });
  edCanvas.addEventListener('pointermove', e => {
    if (!edDragging) return;
    edPlaceOrErase(e.clientX, e.clientY, edEraseBtn);
  });
  window.addEventListener('pointerup', () => { edDragging = false; });

  function buildCustomLevel() {
    const maxX = edObjs.reduce((m, o) => Math.max(m, o.x + (o.w || 1)), 40);
    return {
      id: 999,
      name: $('ed-name').value.trim() || 'My Custom Level',
      difficulty: 'normal', stars: 0, orbs: 0, bpm: 130,
      bgStyle: 2, groundStyle: 1, blockStyle: 3,
      baseColors: { bg: '#1954d6', ground: '#0a2263', line: '#4de8ff', accent: '#ffe64d' },
      startMode: 'cube', startSpeed: 1, startY: 0,
      endX: Math.max(50, Math.round(maxX + 18)),
      objects: JSON.parse(JSON.stringify(edObjs)),
      guide: []
    };
  }

  // ---- INPUT & KEYBOARD ----
  function isTypingTarget(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      return /^(text|search|email|url|password|number)$/i.test(el.type || 'text');
    }
    return false;
  }

  function isNavOrJumpKey(e) {
    const c = e.code, k = e.key;
    return c === 'Space' || k === ' ' || c === 'ArrowUp' || k === 'ArrowUp' ||
           c === 'ArrowDown' || k === 'ArrowDown' || c === 'ArrowLeft' || k === 'ArrowLeft' ||
           c === 'ArrowRight' || k === 'ArrowRight';
  }

  window.addEventListener('keydown', e => {
    if (isTypingTarget(e.target)) return;
    const code = e.code;
    const isJumpKey = code === 'Space' || e.key === ' ' || code === 'ArrowUp' || e.key === 'ArrowUp' || code === 'KeyW';
    if (isNavOrJumpKey(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
    // Prevent OS key-repeat flooding while playing & holding Up/Space/W
    if (screen === 'playing' && !paused && e.repeat && isJumpKey) {
      return;
    }
    Audio.unlock();

    if (code === 'KeyM') {
      Store.data.settings.sfx = !Store.data.settings.sfx;
      Store.save(); syncOptionCheckboxes();
      return;
    }
    if (code === 'KeyT' && (screen === 'select' || screen === 'playing') && (!anyModalOpen() || getActiveModalId() === 'modal-pause')) {
      cycleTrainingLayer();
      return;
    }
    if (code === 'KeyS' && (screen === 'select' || screen === 'playing') && (!anyModalOpen() || getActiveModalId() === 'modal-pause')) {
      cycleSlowMo();
      return;
    }
    if (code === 'KeyC' && (screen === 'select' || screen === 'playing') && (!anyModalOpen() || getActiveModalId() === 'modal-pause')) {
      toggleLockCamera();
      return;
    }

    if (screen === 'menu') {
      if (anyModalOpen()) {
        if (code === 'Escape') closeTopModal();
        return;
      }
      if (code === 'Space' || e.key === ' ' || code === 'Enter') setScreen('select');
      return;
    }

    if (screen === 'select') {
      if (anyModalOpen()) {
        if (code === 'Escape') closeTopModal();
        return;
      }
      if (code === 'ArrowLeft' || e.key === 'ArrowLeft') stepCarousel(-1);
      else if (code === 'ArrowRight' || e.key === 'ArrowRight') stepCarousel(1);
      else if (code === 'Digit1') setSelectedPlayMode('normal');
      else if (code === 'Digit2') setSelectedPlayMode('threeLife');
      else if (code === 'Digit3') setSelectedPlayMode('practice');
      else if (code === 'Digit4') setSelectedPlayMode('demo');
      else if (code === 'Enter' || code === 'Space' || e.key === ' ') {
        startSelectedLevel({
          practice: selectedPlayMode === 'practice',
          threeLife: selectedPlayMode === 'threeLife',
          demo: selectedPlayMode === 'demo'
        });
      }
      else if (code === 'KeyP') startSelectedLevel({ practice: true });
      else if (code === 'Escape') setScreen('menu');
      return;
    }

    if (screen === 'editor') {
      if (code === 'Escape') {
        if (anyModalOpen()) closeTopModal();
        else setScreen('menu');
        return;
      }
      if (code === 'ArrowLeft' || e.key === 'ArrowLeft' || code === 'KeyA') { edCamX = Math.max(0, edCamX - 2); renderEditor(); }
      else if (code === 'ArrowRight' || e.key === 'ArrowRight' || code === 'KeyD') { edCamX += 2; renderEditor(); }
      return;
    }

    if (screen === 'playing') {
      if (code === 'Escape') {
        if (paused && getActiveModalId() !== 'modal-pause') { closeTopModal(); return; }
        togglePause();
        return;
      }
      if (code === 'KeyP') {
        if (!paused || getActiveModalId() === 'modal-pause') togglePause();
        return;
      }
      if (code === 'KeyR') { restartRun(false); return; }
      if (paused) {
        if ((code === 'Space' || e.key === ' ' || code === 'Enter') && getActiveModalId() === 'modal-pause') togglePause();
        return;
      }
      if (engine && engine.state.practiceMode && !engine.state.demoMode) {
        if (code === 'KeyZ') {
          if (engine.saveCheckpoint()) { Audio.play('cp'); updateHud(); }
          return;
        }
        if (code === 'KeyX' || code === 'Backspace') {
          if (engine.popCheckpoint()) {
            showToast('CHECKPOINT REMOVED');
            updateHud();
            if (engine.state.status === 'dead') restartRun(false);
          }
          return;
        }
      }
      if (isJumpKey) {
        const keyId = code === 'Space' || e.key === ' ' ? 'Space' : (code === 'ArrowUp' || e.key === 'ArrowUp' ? 'ArrowUp' : 'KeyW');
        keysDown.add(keyId);
        syncInputHeld();
      }
    }
  }, { capture: true });

  window.addEventListener('keyup', e => {
    if (!isTypingTarget(e.target) && isNavOrJumpKey(e)) {
      e.preventDefault();
      e.stopPropagation();
    }
    const code = e.code;
    keysDown.delete(code);
    if (e.key === ' ') keysDown.delete('Space');
    if (e.key === 'ArrowUp') keysDown.delete('ArrowUp');
    syncInputHeld();
  }, { capture: true });

  function releasePointer(e) {
    if (e && e.pointerId !== undefined) activePointers.delete(e.pointerId);
    else activePointers.clear();
    if (activePointers.size === 0) $('btn-touch-jump').classList.remove('pressed');
    syncInputHeld();
  }

  function clearAllInputs() {
    keysDown.clear();
    activePointers.clear();
    edDragging = false;
    $('btn-touch-jump').classList.remove('pressed');
    inputHeld = false;
  }

  canvas.addEventListener('pointerdown', e => {
    Audio.unlock();
    if (screen === 'menu' && !anyModalOpen()) {
      if (renderer.clickMenuIcon(e.clientX, e.clientY)) Audio.play('coin');
      return;
    }
    if (screen === 'playing' && !paused && engine && !engine.state.demoMode) {
      activePointers.add(e.pointerId);
      syncInputHeld();
    }
  });
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', e => {
    edDragging = false;
    releasePointer(e);
  });
  function flushProgress() {
    if (screen === 'playing' && engine && !engine.state.demoMode && !isCustomTest) {
      recordProgress(false);
    } else {
      Store.save();
    }
  }
  window.addEventListener('pagehide', flushProgress);
  window.addEventListener('blur', clearAllInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearAllInputs();
      flushProgress();
    }
  });
  // Suppress iOS Safari pinch-zoom & rapid-tap zoom during gameplay
  document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', e => e.preventDefault(), { passive: false });
  document.addEventListener('gestureend', e => e.preventDefault(), { passive: false });
  canvas.addEventListener('dblclick', e => e.preventDefault());

  function handleViewportResize() {
    applyRenderScale();
    if (screen === 'editor') { resizeEditor(); renderEditor(); }
  }
  window.addEventListener('resize', handleViewportResize);
  window.addEventListener('orientationchange', () => {
    handleViewportResize();
    setTimeout(handleViewportResize, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', handleViewportResize);
  }

  // Horizontal swipe on Level Select card
  let swipeStart = null;
  const levelCardEl = $('level-card');
  levelCardEl.addEventListener('pointerdown', e => {
    if (e.target.closest('button, input, label, select, .seg-btn, .gd-switch')) {
      swipeStart = null;
      return;
    }
    swipeStart = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  levelCardEl.addEventListener('pointerup', e => {
    if (!swipeStart || swipeStart.id !== e.pointerId) return;
    const dx = e.clientX - swipeStart.x;
    const dy = e.clientY - swipeStart.y;
    swipeStart = null;
    if (screen === 'select' && !anyModalOpen() && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      stepCarousel(dx < 0 ? 1 : -1);
    }
  });
  levelCardEl.addEventListener('pointercancel', () => { swipeStart = null; });

  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    const mh = document.querySelector('.menu-hint');
    if (mh) mh.textContent = 'Tap PLAY to start • Tap anywhere to jump • Tap flying icons to pop!';
  }

  // ---- BUTTON WIRING ----
  $('btn-open-levels').addEventListener('click', () => { Audio.play('click'); setScreen('select'); });
  $('btn-open-garage').addEventListener('click', () => { Audio.play('click'); openModal('modal-garage'); });
  $('btn-select-garage').addEventListener('click', () => { Audio.play('click'); openModal('modal-garage'); });
  $('btn-select-stats').addEventListener('click', () => { Audio.play('click'); openModal('modal-stats'); });
  $('btn-select-options').addEventListener('click', () => { Audio.play('click'); openSettings('assists'); });
  $('btn-sel-more-opts').addEventListener('click', () => { Audio.play('click'); openSettings('assists'); });
  $('btn-open-editor').addEventListener('click', () => { Audio.play('click'); setScreen('editor'); });
  $('btn-open-stats').addEventListener('click', () => { Audio.play('click'); openModal('modal-stats'); });
  $('btn-open-options').addEventListener('click', () => { Audio.play('click'); openSettings('assists'); });
  $('btn-open-help').addEventListener('click', () => { Audio.play('click'); openSettings('controls'); });

  $('btn-select-back').addEventListener('click', () => { Audio.play('click'); setScreen('menu'); });
  $('btn-prev-level').addEventListener('click', () => stepCarousel(-1));
  $('btn-next-level').addEventListener('click', () => stepCarousel(1));

  document.querySelectorAll('[data-play-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      Audio.play('click');
      setSelectedPlayMode(btn.getAttribute('data-play-mode'));
    });
  });

  $('btn-play-launch').addEventListener('click', () => {
    startSelectedLevel({
      practice: selectedPlayMode === 'practice',
      threeLife: selectedPlayMode === 'threeLife',
      demo: selectedPlayMode === 'demo'
    });
  });

  $('btn-hud-pause').addEventListener('pointerdown', e => e.stopPropagation());
  $('btn-hud-pause').addEventListener('click', togglePause);
  $('btn-cp-add').addEventListener('pointerdown', e => e.stopPropagation());
  $('btn-cp-add').addEventListener('click', e => {
    e.stopPropagation();
    if (engine && engine.saveCheckpoint()) { Audio.play('cp'); updateHud(); }
  });
  $('btn-cp-del').addEventListener('pointerdown', e => e.stopPropagation());
  $('btn-cp-del').addEventListener('click', e => {
    e.stopPropagation();
    if (engine && engine.popCheckpoint()) {
      showToast('CHECKPOINT REMOVED');
      updateHud();
      if (engine.state.status === 'dead') restartRun(false);
    }
  });
  $('btn-touch-jump').addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    Audio.unlock();
    if (screen === 'playing' && !paused && engine && !engine.state.demoMode) {
      activePointers.add(e.pointerId);
      $('btn-touch-jump').classList.add('pressed');
      syncInputHeld();
    }
  });
  $('btn-touch-jump').addEventListener('pointerup', e => { e.stopPropagation(); releasePointer(e); });
  $('btn-touch-jump').addEventListener('pointercancel', e => { e.stopPropagation(); releasePointer(e); });

  $('btn-pause-resume').addEventListener('click', togglePause);
  $('btn-pause-restart').addEventListener('click', () => restartRun(true));
  $('btn-pause-settings').addEventListener('click', () => {
    Audio.play('click');
    openSettings('assists', { pushCurrent: true });
  });
  $('btn-pause-exit').addEventListener('click', () => {
    recordProgress(false);
    setScreen(isCustomTest ? 'editor' : 'select');
  });
  $('btn-pause-editor').addEventListener('click', () => setScreen('editor'));
  $('pause-jump-slider').addEventListener('input', e => { $('pause-jump-val').textContent = `${e.target.value}%`; });
  $('btn-pause-warp').addEventListener('click', () => {
    if (!engine) return;
    const pct = parseInt($('pause-jump-slider').value, 10) || 0;
    engine.warpToPct(pct);
    paused = false; closeAllModals(); blurActiveControl(); hudCache = {}; updateHud();
  });

  // Pause mid-run Play Mode switcher
  document.querySelectorAll('[data-pause-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (!engine) return;
      const target = btn.getAttribute('data-pause-mode');
      const cur = getCurrentEngineMode();
      if (target === cur) return;
      Audio.play('click');
      if (target === 'practice') {
        engine.state.practiceMode = true;
        engine.state.threeLifeMode = false;
        engine.state.demoMode = false;
        demoCtrl = null;
        selectedPlayMode = 'practice';
        hudCache = {};
        refreshPauseModal();
        updateHud();
      } else if (target === 'demo') {
        engine.state.demoMode = true;
        engine.state.practiceMode = false;
        engine.state.threeLifeMode = false;
        engine.state.checkpoints = [];
        demoCtrl = LV.createDemoController(engine.state.level);
        paused = false;
        closeAllModals();
        blurActiveControl();
        hudCache = {};
        updateHud();
      } else {
        engine.state.threeLifeMode = (target === 'threeLife');
        engine.state.practiceMode = false;
        engine.state.demoMode = false;
        engine.state.checkpoints = [];
        demoCtrl = null;
        selectedPlayMode = target;
        restartRun(true);
      }
    });
  });

  // Shared Segmented Controls: Jump Guide, Practice Speed, and Settings Tabs
  document.querySelectorAll('[data-guide]').forEach(btn => {
    btn.addEventListener('click', () => {
      Audio.play('click');
      setTrainingLayer(btn.getAttribute('data-guide'));
    });
  });
  document.querySelectorAll('[data-slow]').forEach(btn => {
    btn.addEventListener('click', () => {
      Audio.play('click');
      setSlowMo(btn.getAttribute('data-slow'));
    });
  });
  document.querySelectorAll('[data-stab]').forEach(btn => {
    btn.addEventListener('click', () => {
      Audio.play('click');
      switchSettingsTab(btn.getAttribute('data-stab'));
    });
  });

  $('btn-vic-replay').addEventListener('click', () => { closeAllModals(); restartRun(true); });
  $('btn-vic-next').addEventListener('click', () => {
    if (selectedIdx < 21) selectedIdx++;
    startSelectedLevel({ practice: false, threeLife: !!(engine && engine.state.threeLifeMode) });
  });
  $('btn-vic-select').addEventListener('click', () => setScreen(isCustomTest ? 'editor' : 'select'));

  // Close buttons & backdrop click (respecting modal return stack)
  document.querySelectorAll('[data-close]').forEach(b => {
    b.addEventListener('click', () => { Audio.play('click'); closeTopModal(); });
  });
  document.querySelectorAll('.modal-backdrop').forEach(mb => {
    mb.addEventListener('click', e => {
      if (e.target === mb && mb.id !== 'modal-victory') closeTopModal();
    });
  });

  // Switches binding
  const bindOpt = (id, key, cb) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('change', () => {
      Store.data.settings[key] = el.checked;
      Store.save();
      syncOptionCheckboxes();
      if (cb) cb(el.checked);
    });
  };
  const onNoclipToggle = (checked) => {
    if (engine) {
      engine.state.noclip = !!checked;
      if (checked) engine.state.usedNoclip = true;
      hudCache = {};
      updateHud();
    }
    if (screen === 'playing') showToast(checked ? 'NOCLIP: ON' : 'NOCLIP: OFF');
  };
  bindOpt('sel-camlock', 'lockCamera');
  bindOpt('opt-camlock', 'lockCamera');
  bindOpt('p-opt-camlock', 'lockCamera');
  bindOpt('opt-noclip', 'noclip', onNoclipToggle);
  bindOpt('p-opt-noclip', 'noclip', onNoclipToggle);
  bindOpt('opt-sfx', 'sfx');
  bindOpt('p-opt-sfx', 'sfx');
  bindOpt('opt-beat', 'synthBeat');
  bindOpt('opt-retry', 'autoRetry');
  bindOpt('opt-fast', 'fastRespawn');
  bindOpt('opt-hitbox', 'hitboxes');
  bindOpt('opt-autocp', 'autoCheckpoints');
  bindOpt('opt-hints', 'hints');
  bindOpt('opt-decpct', 'decimalPct', () => { hudCache = {}; if (screen === 'playing' && engine) updateHud(); });
  bindOpt('opt-lowdetail', 'lowDetail', (checked) => { urlOpts.lowDetail = !!checked; applyRenderScale(); });
  bindOpt('opt-perf', 'showPerf', (checked) => {
    urlOpts.perf = !!checked;
    const pEl = $('hud-perf');
    if (pEl && !checked) pEl.classList.remove('active');
  });
  bindOpt('opt-unlockall', 'unlockAll', () => { if (screen === 'select') renderSelectCard(); });

  $('g-opt-glow').addEventListener('change', e => {
    Store.data.kit.glow = e.target.checked; Store.save(); renderGarage();
  });
  $('btn-save-backup').addEventListener('click', () => {
    Audio.play('click');
    jsonModalMode = 'save';
    $('json-title').textContent = 'SAVE BACKUP JSON';
    $('btn-json-import').style.display = 'inline-flex';
    $('ed-json-area').value = Store.exportJson();
    openModal('modal-json', { pushCurrent: true });
  });
  $('btn-save-download').addEventListener('click', () => {
    try {
      const blob = new Blob([Store.exportJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pulse-dash-save.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('BACKUP DOWNLOADED!');
    } catch (e) {
      alert('Download failed — use Backup / Restore JSON instead.');
    }
  });
  $('btn-reset-save').addEventListener('click', () => {
    if (confirm('Reset all Pulse Dash progress, stars, coins, and badges?')) {
      Store.reset(); syncOptionCheckboxes(); if (screen === 'select') renderSelectCard();
      showToast('PROGRESS RESET');
    }
  });

  // Editor buttons
  $('btn-ed-back').addEventListener('click', () => { Audio.play('click'); setScreen('menu'); });
  $('btn-ed-pan-left').addEventListener('click', () => { edCamX = Math.max(0, edCamX - 4); renderEditor(); });
  $('btn-ed-pan-right').addEventListener('click', () => { edCamX += 4; renderEditor(); });
  $('btn-ed-undo').addEventListener('click', () => {
    if (edUndo.length) { edObjs = JSON.parse(edUndo.pop()); renderEditor(); }
  });
  $('btn-ed-clear').addEventListener('click', () => {
    edUndo.push(JSON.stringify(edObjs)); edObjs = []; renderEditor();
  });
  $('btn-ed-save').addEventListener('click', () => {
    const lvl = buildCustomLevel();
    const list = Store.data.customLevels;
    const idx = list.findIndex(x => x.name === lvl.name);
    if (idx >= 0) list[idx] = lvl; else list.push(lvl);
    Store.data.stats.customSaves = (Store.data.stats.customSaves || 0) + 1;
    Store.checkAchievements();
    Store.save();
    showToast('SAVED!');
    alert(`Saved "${lvl.name}" (${lvl.objects.length} objects)!`);
  });
  $('btn-ed-load').addEventListener('click', () => {
    const list = Store.data.customLevels;
    if (!list.length) { alert('No saved custom levels yet.'); return; }
    const last = list[list.length - 1];
    $('ed-name').value = last.name;
    edObjs = JSON.parse(JSON.stringify(last.objects || []));
    renderEditor();
  });
  $('btn-ed-export').addEventListener('click', () => {
    jsonModalMode = 'editor';
    $('json-title').textContent = 'LEVEL JSON';
    $('btn-json-import').style.display = 'inline-flex';
    $('ed-json-area').value = JSON.stringify(buildCustomLevel());
    openModal('modal-json');
  });
  $('btn-ed-share').addEventListener('click', () => {
    try {
      const encoded = C.encodeShareLevel(buildCustomLevel());
      const base = (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? `${window.location.origin}${window.location.pathname}`
        : '';
      const shareUrl = `${base}?level=${encoded}`;
      if (base && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(shareUrl).then(() => {
          showToast('SHARE LINK COPIED!');
        }).catch(() => {
          jsonModalMode = 'share';
          $('json-title').textContent = 'SHAREABLE LEVEL LINK';
          $('btn-json-import').style.display = 'none';
          $('ed-json-area').value = shareUrl;
          openModal('modal-json');
        });
      } else {
        jsonModalMode = 'share';
        $('json-title').textContent = 'SHAREABLE LEVEL LINK';
        $('btn-json-import').style.display = 'none';
        $('ed-json-area').value = shareUrl;
        openModal('modal-json');
      }
    } catch (e) {
      alert('Could not encode custom level into a share link.');
    }
  });
  $('btn-json-copy').addEventListener('click', () => {
    $('ed-json-area').select();
    try { navigator.clipboard.writeText($('ed-json-area').value); showToast('COPIED!'); } catch (e) {}
  });
  $('btn-json-import').addEventListener('click', () => {
    if (jsonModalMode === 'share') return;
    if (jsonModalMode === 'save') {
      try {
        Store.importJson($('ed-json-area').value);
        syncOptionCheckboxes();
        if (screen === 'select') renderSelectCard();
        closeTopModal();
        showToast('SAVE RESTORED!');
      } catch (e) { alert('Invalid Save Backup JSON format.'); }
      return;
    }
    try {
      const parsed = JSON.parse($('ed-json-area').value);
      if (Array.isArray(parsed.objects)) {
        $('ed-name').value = parsed.name || 'Imported Level';
        edObjs = parsed.objects;
        closeTopModal();
        renderEditor();
      }
    } catch (e) { alert('Invalid JSON level format.'); }
  });
  $('btn-ed-test').addEventListener('click', () => {
    launchLevel(buildCustomLevel(), { isCustom: true, practice: false, demo: false });
  });

  // ---- MAIN LOOP ----
  function tick(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    const lowDetail = isLowDetail();

    // Lightweight FPS / frame-time overlay during gameplay (?perf or Settings toggle)
    const showPerf = screen === 'playing' && (urlOpts.perf || !!Store.data.settings.showPerf);
    const perfEl = $('hud-perf');
    if (perfEl) {
      if (showPerf) {
        perfFrames++;
        perfAccum += rawDt;
        if (perfAccum >= 0.25) {
          const fps = Math.round(perfFrames / perfAccum);
          const ms = ((perfAccum / perfFrames) * 1000).toFixed(1);
          perfEl.textContent = `${fps} FPS · ${ms}ms · ${renderer.getDpr().toFixed(2)}x`;
          perfEl.classList.add('active');
          perfFrames = 0;
          perfAccum = 0;
        } else if (!perfEl.classList.contains('active')) {
          perfEl.classList.add('active');
        }
      } else if (perfEl.classList.contains('active')) {
        perfEl.classList.remove('active');
        perfFrames = 0;
        perfAccum = 0;
      }
    }

    if (toastTimer > 0) {
      toastTimer -= rawDt;
      if (toastTimer <= 0) $('hud-toast').classList.remove('show');
    }

    if ($('modal-garage').classList.contains('active')) {
      renderGaragePreview();
    }

    if (screen === 'menu' || screen === 'select') {
      for (const ch of ['bg', 'ground', 'line', 'accent']) {
        bgCur[ch] = C.lerpColor(bgCur[ch], bgTarget[ch], rawDt * 4.5);
      }
      renderer.renderMenuBg(rawDt, bgCur, C.LEVEL_META[selectedIdx].bgStyle || 0, screen === 'select');
    } else if (screen === 'playing' && engine) {
      const st = engine.state;
      let frameHeld = inputHeld;
      if (!paused) {
        if (st.status === 'playing') {
          const gameSpeed = Store.data.settings.slowMo || 1;
          const dt = rawDt * gameSpeed;
          if (st.demoMode && demoCtrl) frameHeld = demoCtrl(st);
          engine.step(dt, frameHeld);

          // Consume events for SFX & Particles
          if (st.events.length) {
            renderer.handleEvents(st.events, Store.data.kit, lowDetail);
            for (const ev of st.events) {
              if (ev.type === 'jump') {
                if (!st.demoMode && !isCustomTest) Store.data.stats.totalJumps = (Store.data.stats.totalJumps || 0) + 1;
                Audio.play('jump');
              } else if (ev.type === 'pad') Audio.play('pad');
              else if (ev.type === 'orb') Audio.play('orb');
              else if (ev.type === 'portal') Audio.play('portal');
              else if (ev.type === 'spider') Audio.play('spider');
              else if (ev.type === 'break') Audio.play('break');
              else if (ev.type === 'coin') Audio.play('coin');
              else if (ev.type === 'cp') Audio.play('cp');
              else if (ev.type === 'cp_autopop') {
                showToast('BAD CHECKPOINT REMOVED!');
                updateHud();
              }
              else if (ev.type === 'crash') {
                Audio.play('crash');
                recordProgress(false);
                deathTimer = Store.data.settings.fastRespawn ? 0.42 : 0.78;
              } else if (ev.type === 'victory') {
                Audio.play('victory');
                showVictory();
              }
            }
            st.events.length = 0;
          }

          // Optional BPM Synth Beat
          Audio.tickBeat(st.levelTime, curLevelMeta.bpm || 130, curLevelMeta.id || 1);

          // Safe auto-checkpoint in Practice mode
          if (st.practiceMode && !st.demoMode && Store.data.settings.autoCheckpoints) {
            st.autoCheckpointTimer += dt;
            if (st.autoCheckpointTimer >= 3.2 && (st.players[0].grounded || PH.BOUNDED_MODES[st.players[0].mode])) {
              if (engine.saveCheckpoint({ safeOnly: true })) {
                st.autoCheckpointTimer = 0;
              } else {
                st.autoCheckpointTimer = 2.95;
              }
            }
          }

          // New Best notification
          if (!pbNotified && !st.usedNoclip && startBest >= 10 && st.pct > startBest && !st.demoMode && !isCustomTest) {
            pbNotified = true;
            showToast('NEW BEST!');
          }
        } else if (st.status === 'dead') {
          deathTimer -= rawDt;
          const is3Life = st.threeLifeMode && !st.practiceMode && !st.demoMode;
          if (deathTimer <= 0 && (Store.data.settings.autoRetry || st.demoMode || (is3Life && st.lives > 0))) {
            if (is3Life) {
              if (st.lives > 0) {
                engine.continueFromLife();
                if (st.events.length) {
                  renderer.handleEvents(st.events, Store.data.kit, lowDetail);
                  st.events.length = 0;
                }
                Audio.play('cp');
                showToast(st.lives > 0 ? `CONTINUE! ${st.lives} LEFT` : 'LAST CHANCE!');
                updateHud();
              } else {
                showToast('OUT OF LIVES — RESTART!');
                restartRun(true);
              }
            } else {
              restartRun(false);
            }
          }
        }
        renderer.updateVfx(rawDt, st, lowDetail);
        updateHud();
      }
      const res = renderer.renderGame(engine, Store.data.kit, {
        showHitboxes: !!Store.data.settings.hitboxes,
        showHints: !!Store.data.settings.hints,
        trainingLayer: Store.data.settings.trainingLayer || 'off',
        lockCamera: !!Store.data.settings.lockCamera,
        lowDetail,
        inputHeld: frameHeld
      });
      const promptEl = $('hud-train-prompt');
      if (promptEl) {
        const pTxt = (!paused && st.status === 'playing' && res && res.activePrompt) ? res.activePrompt : '';
        if (pTxt) {
          promptEl.textContent = pTxt;
          promptEl.classList.add('active');
        } else {
          promptEl.classList.remove('active');
        }
      }
    }

    requestAnimationFrame(tick);
  }

  renderEdPalette();
  syncOptionCheckboxes();
  renderSelectCard();

  // Auto-load shared custom level from ?level=<encoded>
  if (urlOpts.level) {
    try {
      const sharedLvl = C.decodeShareLevel(urlOpts.level);
      $('ed-name').value = sharedLvl.name;
      edObjs = JSON.parse(JSON.stringify(sharedLvl.objects || []));
      launchLevel(sharedLvl, { isCustom: true, practice: false, demo: false });
      showToast('SHARED LEVEL LOADED!');
    } catch (e) {
      showToast('INVALID LEVEL LINK');
    }
  }

  // Register offline PWA service worker (bypass with ?sw=0)
  window.addEventListener('load', () => {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      if (urlOpts.sw === false) {
        navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
      } else {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      }
    }
  });

  requestAnimationFrame(tick);
})();