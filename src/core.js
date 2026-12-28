(function(root) {
  'use strict';

  const PHYS = {
    FIXED_DT: 1 / 240,
    SPEEDS: { 0: 8.38, 1: 10.39, 2: 12.91, 3: 15.60, 4: 19.20 },
    NORMAL_SIZE: 1.0,
    MINI_SIZE: 0.62,
    CUBE_GRAV: -86.0,
    CUBE_JUMP: 19.65,
    MINI_GRAV: -98.0,
    MINI_JUMP: 17.6,
    SHIP_THRUST: 38.0,
    SHIP_GRAV: -34.0,
    SHIP_MAX_VY: 12.2,
    MINI_SHIP_THRUST: 48.0,
    MINI_SHIP_GRAV: -44.0,
    MINI_SHIP_MAX_VY: 14.5,
    BALL_GRAV: -62.0,
    BALL_FLIP_KICK: 4.5,
    UFO_GRAV: -54.0,
    UFO_HOP: 13.8,
    UFO_MAX_FALL: -15.5,
    MINI_UFO_GRAV: -64.0,
    MINI_UFO_HOP: 12.4,
    WAVE_SLOPE: 1.0,
    MINI_WAVE_SLOPE: 1.62,
    ROBOT_INIT_JUMP: 14.5,
    ROBOT_HOLD_ACCEL: 88.0,
    ROBOT_MAX_HOLD: 0.28,
    MINI_ROBOT_INIT_JUMP: 12.6,
    MINI_ROBOT_HOLD_ACCEL: 96.0,
    MINI_ROBOT_MAX_HOLD: 0.24,
    SWING_ACCEL: 35.0,
    SWING_MAX_VY: 11.5,
    MINI_SWING_ACCEL: 43.0,
    MINI_SWING_MAX_VY: 12.8,
    PAD_YELLOW: 25.5,
    PAD_PINK: 16.5,
    PAD_RED: 30.5,
    PAD_BLUE_KICK: 8.0,
    ORB_YELLOW: 19.8,
    ORB_PINK: 15.2,
    ORB_RED: 25.5,
    ORB_BLUE_KICK: 9.0,
    ORB_GREEN: 19.5,
    ORB_BLACK: -26.0,
    LAND_SNAP: 0.42,
    CORE_RATIO: 0.34,
    BUFFER_WINDOW: 0.095,
    DEFAULT_CEIL: 10
  };

  const MODE_LABELS = {
    cube: 'CUBE', ship: 'SHIP', ball: 'BALL', ufo: 'UFO',
    wave: 'WAVE', robot: 'ROBOT', spider: 'SPIDER', swing: 'SWING'
  };

  const DIFF_COLORS = {
    easy:   { label: 'EASY',   color: '#4de8ff', face: '#1999ff' },
    normal: { label: 'NORMAL', color: '#5eff4a', face: '#34d41d' },
    hard:   { label: 'HARD',   color: '#ffe84d', face: '#f5b800' },
    harder: { label: 'HARDER', color: '#ff9642', face: '#f05a00' },
    insane: { label: 'INSANE', color: '#ff66df', face: '#cf24b8' },
    demon:  { label: 'DEMON',  color: '#ff4757', face: '#b50b24' }
  };

  const LEVEL_META = [
    { id: 1,  name: 'Neon Genesis',         difficulty: 'easy',   stars: 1,  orbs: 50,  bpm: 160, coinLock: 0,  bgStyle: 0, groundStyle: 0, blockStyle: 0, baseColors: { bg: '#1e5eff', ground: '#0b2f99', line: '#4aa3ff', accent: '#75d6ff' }, modes: ['cube','ship'], tagline: 'Classic cube & ship introduction' },
    { id: 2,  name: 'Momentum',             difficulty: 'easy',   stars: 2,  orbs: 75,  bpm: 142, coinLock: 0,  bgStyle: 0, groundStyle: 0, blockStyle: 0, baseColors: { bg: '#c922a6', ground: '#6d0e63', line: '#ff7be8', accent: '#ffd36e' }, modes: ['cube','ship'], tagline: 'Introduces yellow jump pads & fake traps' },
    { id: 3,  name: 'Prism Pulse',          difficulty: 'normal', stars: 3,  orbs: 100, bpm: 120, coinLock: 0,  bgStyle: 1, groundStyle: 0, blockStyle: 0, baseColors: { bg: '#0fb35f', ground: '#075c35', line: '#6cffae', accent: '#ffe75c' }, modes: ['cube','ship'], tagline: 'Introduces yellow mid-air jump orbs' },
    { id: 4,  name: 'Inversion',            difficulty: 'normal', stars: 4,  orbs: 125, bpm: 145, coinLock: 0,  bgStyle: 1, groundStyle: 1, blockStyle: 0, baseColors: { bg: '#e87917', ground: '#783304', line: '#ffc86e', accent: '#fffa96' }, modes: ['cube','ship'], tagline: 'First upside-down gravity portal section' },
    { id: 5,  name: 'Midnight Grid',        difficulty: 'hard',   stars: 5,  orbs: 150, bpm: 145, coinLock: 0,  bgStyle: 2, groundStyle: 1, blockStyle: 1, baseColors: { bg: '#1884d6', ground: '#0a3a6b', line: '#6ce2ff', accent: '#ffffff' }, modes: ['cube','ship'], tagline: 'Combined pads, orbs & midnight shifts' },
    { id: 6,  name: 'Crimson Drift',        difficulty: 'hard',   stars: 6,  orbs: 175, bpm: 160, coinLock: 0,  bgStyle: 2, groundStyle: 1, blockStyle: 1, baseColors: { bg: '#d92647', ground: '#690c20', line: '#ff8a9e', accent: '#ffe26a' }, modes: ['cube','ship'], tagline: 'First big spike! Upside-down orbs & pads' },
    { id: 7,  name: 'Skyline Hop',          difficulty: 'harder', stars: 7,  orbs: 200, bpm: 140, coinLock: 0,  bgStyle: 3, groundStyle: 2, blockStyle: 1, baseColors: { bg: '#21a8c4', ground: '#0a485e', line: '#8afff5', accent: '#ffd43b' }, modes: ['cube','ship'], tagline: 'Upside-down ship & rhythmic pillar hops' },
    { id: 8,  name: 'Mirror Shift',         difficulty: 'harder', stars: 8,  orbs: 225, bpm: 143, coinLock: 0,  bgStyle: 3, groundStyle: 2, blockStyle: 1, baseColors: { bg: '#ff4f9e', ground: '#781048', line: '#ffaad6', accent: '#75f6ff' }, modes: ['cube','ship'], tagline: 'Mirror portals & triple-spike rhythm' },
    { id: 9,  name: 'Orbital Spin',         difficulty: 'harder', stars: 9,  orbs: 250, bpm: 130, coinLock: 0,  bgStyle: 4, groundStyle: 2, blockStyle: 1, baseColors: { bg: '#8a3be8', ground: '#3e1175', line: '#cfa8ff', accent: '#62f2ff' }, modes: ['cube','ball','ship'], tagline: 'Introduces the gravity-flipping Ball mode' },
    { id: 10, name: 'Hyperstep',            difficulty: 'insane', stars: 10, orbs: 275, bpm: 140, coinLock: 0,  bgStyle: 4, groundStyle: 3, blockStyle: 1, baseColors: { bg: '#0c78d4', ground: '#06356b', line: '#52e5ff', accent: '#ffde59' }, modes: ['cube','ball','ship'], tagline: 'Blue gravity pads, orbs & rapid switches' },
    { id: 11, name: 'Sawtooth Rush',        difficulty: 'insane', stars: 11, orbs: 300, bpm: 135, coinLock: 0,  bgStyle: 5, groundStyle: 3, blockStyle: 2, baseColors: { bg: '#d63e1c', ground: '#631507', line: '#ffaa6e', accent: '#ffea63' }, modes: ['cube','ship','ball'], tagline: 'Sawblades, Mini size portals & small spikes' },
    { id: 12, name: 'Starlight Run',        difficulty: 'insane', stars: 12, orbs: 325, bpm: 135, coinLock: 0,  bgStyle: 5, groundStyle: 3, blockStyle: 2, baseColors: { bg: '#15a170', ground: '#074a34', line: '#70ffd0', accent: '#ff7be8' }, modes: ['cube','ship','ball','ufo'], tagline: 'Introduces UFO hops, pink pads & orbs' },
    { id: 13, name: 'Volt Circuit',         difficulty: 'insane', stars: 10, orbs: 275, bpm: 130, coinLock: 0,  bgStyle: 6, groundStyle: 3, blockStyle: 2, baseColors: { bg: '#2173e6', ground: '#0d2e73', line: '#70ccff', accent: '#ffaa3b' }, modes: ['cube','ship','ball','ufo'], tagline: 'Breakable blocks & upbeat mode rushes' },
    { id: 14, name: 'Shadow Fang',          difficulty: 'demon',  stars: 14, orbs: 500, bpm: 128, coinLock: 10, bgStyle: 6, groundStyle: 4, blockStyle: 2, baseColors: { bg: '#4f0c18', ground: '#1f0308', line: '#ff3b52', accent: '#ff96a8' }, modes: ['cube','ship','ball','ufo'], tagline: 'Demon! Fake spikes, fading blocks & jaws' },
    { id: 15, name: 'Overdrive',            difficulty: 'insane', stars: 12, orbs: 325, bpm: 128, coinLock: 0,  bgStyle: 7, groundStyle: 4, blockStyle: 3, baseColors: { bg: '#0c2e6e', ground: '#051436', line: '#3de2ff', accent: '#ffe14f' }, modes: ['cube','ship','ball','ufo'], tagline: 'High-speed 2x & 3x speed portals!' },
    { id: 16, name: 'Twin Prism',           difficulty: 'insane', stars: 12, orbs: 325, bpm: 125, coinLock: 0,  bgStyle: 7, groundStyle: 4, blockStyle: 3, baseColors: { bg: '#0e7880', ground: '#053a42', line: '#52fff0', accent: '#ffaa3b' }, modes: ['cube','ship','ball','ufo'], tagline: 'Sloped ramps, Dual portals & 0.5x speed' },
    { id: 17, name: 'Diamond Wave',         difficulty: 'harder', stars: 10, orbs: 275, bpm: 132, coinLock: 0,  bgStyle: 8, groundStyle: 4, blockStyle: 3, baseColors: { bg: '#1550b8', ground: '#082259', line: '#6be6ff', accent: '#75ff66' }, modes: ['cube','wave','ship','ball','ufo'], tagline: 'Wave & Dual Wave in neon diamond corridors' },
    { id: 18, name: 'Abyssal Neon',         difficulty: 'demon',  stars: 14, orbs: 500, bpm: 130, coinLock: 20, bgStyle: 8, groundStyle: 5, blockStyle: 4, baseColors: { bg: '#0f1c36', ground: '#060c1a', line: '#38e8ff', accent: '#ff52d9' }, modes: ['cube','ship','ball','ufo','wave'], tagline: 'Demon! Dark liminal neon & tight mini waves' },
    { id: 19, name: 'Chroma Forge',         difficulty: 'harder', stars: 10, orbs: 275, bpm: 132, coinLock: 0,  bgStyle: 9, groundStyle: 5, blockStyle: 4, baseColors: { bg: '#e85b17', ground: '#6e2304', line: '#ffe752', accent: '#5eff76' }, modes: ['cube','robot','ship','wave','ufo','ball'], tagline: 'Robot jumps, moving blocks & rainbow memory' },
    { id: 20, name: 'Core Meltdown',        difficulty: 'demon',  stars: 15, orbs: 500, bpm: 138, coinLock: 30, bgStyle: 9, groundStyle: 5, blockStyle: 5, baseColors: { bg: '#0e3628', ground: '#041710', line: '#4aff96', accent: '#ff4f5e' }, modes: ['cube','wave','ship','robot','ball','ufo'], tagline: 'Demon! Green orbs, teleports, 3x wave & lasers' },
    { id: 21, name: 'Magma Vault',          difficulty: 'insane', stars: 12, orbs: 325, bpm: 128, coinLock: 0,  bgStyle: 7, groundStyle: 5, blockStyle: 5, baseColors: { bg: '#a81e0a', ground: '#3d0902', line: '#ff9638', accent: '#ffe647' }, modes: ['cube','spider','robot','ship','wave'], tagline: 'Spider teleport, Dash orbs & fiery caverns' },
    { id: 22, name: 'Final Velocity',       difficulty: 'insane', stars: 12, orbs: 325, bpm: 128, coinLock: 0,  bgStyle: 9, groundStyle: 5, blockStyle: 5, baseColors: { bg: '#16244f', ground: '#081026', line: '#42f2ff', accent: '#ffde3d' }, modes: ['cube','swing','spider','ship','wave','robot'], tagline: 'Grand Finale! Swingcopter, Spider orbs & 4x Dash' }
  ];

  const ICON_COLORS = [
    '#52ff38', '#ffe63b', '#38e6ff', '#ff4757', '#ff9f1a',
    '#2278ff', '#ff5cc8', '#b8ff26', '#ffffff', '#19e6a8',
    '#ff6b4a', '#c26eff', '#ffd480', '#00bcd4', '#e81e63',
    '#7c4dff', '#ffea00', '#00e676', '#ff3d00', '#a8b8d8'
  ];

  const ICON_COUNTS = {
    cube: 12, ship: 6, ball: 6, ufo: 5, wave: 5, robot: 4, spider: 4, swing: 4
  };

  const ICON_UNLOCKS = {
    cube:  [0,0,0,0,0,0, 1, 3, 5, 8, 12, 18],
    ship:  [0,0,0, 2, 6, 10],
    ball:  [0,0,0, 4, 9, 15],
    ufo:   [0,0,0, 6, 12],
    wave:  [0,0,0, 8, 16],
    robot: [0,0,0, 10],
    spider:[0,0,0, 14],
    swing: [0,0,0, 20]
  };

  const TRAIL_STYLES = [
    { id: 'classic', name: 'Classic' },
    { id: 'rainbow', name: 'Rainbow' },
    { id: 'stars',   name: 'Stars' },
    { id: 'fire',    name: 'Fire' },
    { id: 'dots',    name: 'Dots' }
  ];

  const ACHIEVEMENTS = [
    { id: 'first_win',  icon: '🏁', name: 'First Dash',      desc: 'Beat any level in Normal mode' },
    { id: 'madness',    icon: '🟩', name: 'Neon Initiate',   desc: 'Complete Neon Genesis' },
    { id: 'five_wins',  icon: '⭐', name: 'Rising Star',     desc: 'Complete 5 main levels' },
    { id: 'ten_wins',   icon: '🔥', name: 'Dash Veteran',    desc: 'Complete 10 main levels' },
    { id: 'all_wins',   icon: '👑', name: 'Grand Champion',  desc: 'Complete all 22 main levels' },
    { id: 'first_coin', icon: '🪙', name: 'Treasure Hunter', desc: 'Collect your first Secret Coin' },
    { id: 'ten_coins',  icon: '💰', name: 'Coin Collector',  desc: 'Collect 10 Secret Coins' },
    { id: 'demon_win',  icon: '😈', name: 'Demon Slayer',    desc: 'Beat Shadow Fang, Abyssal Neon, or Core Meltdown' },
    { id: 'jumper_100', icon: '🦘', name: 'Hoppy Feet',      desc: 'Make 100 total jumps' },
    { id: 'jumper_1k',  icon: '🚀', name: 'Sky Bound',       desc: 'Make 1,000 total jumps' },
    { id: 'practice_1', icon: '💎', name: 'Prepared Mind',   desc: 'Finish a level in Practice mode' },
    { id: 'creator',    icon: '🛠️', name: 'Level Architect', desc: 'Save a custom level in the Editor' }
  ];

  const DEFAULT_SAVE = {
    version: 1,
    levels: {},
    stats: { stars: 0, manaOrbs: 0, totalJumps: 0, totalAttempts: 0, customSaves: 0 },
    kit: {
      cube: 0, ship: 0, ball: 0, ufo: 0, wave: 0, robot: 0, spider: 0, swing: 0,
      c1: '#52ff38', c2: '#38e6ff', glow: true, trail: 'classic'
    },
    settings: {
      sfx: true, synthBeat: false, autoRetry: true, fastRespawn: true,
      hitboxes: false, autoCheckpoints: false, hints: true, unlockAll: true,
      slowMo: 1.0, trainingLayer: 'off', lockCamera: false,
      noclip: false, decimalPct: false, lowDetail: false, showPerf: false
    },
    achievements: {},
    customLevels: []
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  const GDStore = {
    data: clone(DEFAULT_SAVE),
    KEY: 'pulse_dash_save_v1',
    LEGACY_KEY: 'gd_full_save_v1',
    load() {
      try {
        if (typeof localStorage === 'undefined') return this.data;
        const raw = localStorage.getItem(this.KEY) || localStorage.getItem(this.LEGACY_KEY);
        if (!raw) return this.data;
        const parsed = JSON.parse(raw);
        this.data = Object.assign(clone(DEFAULT_SAVE), parsed);
        this.data.stats = Object.assign(clone(DEFAULT_SAVE.stats), parsed.stats || {});
        this.data.kit = Object.assign(clone(DEFAULT_SAVE.kit), parsed.kit || {});
        this.data.settings = Object.assign(clone(DEFAULT_SAVE.settings), parsed.settings || {});
        this.data.levels = parsed.levels || {};
        this.data.achievements = parsed.achievements || {};
        this.data.customLevels = Array.isArray(parsed.customLevels) ? parsed.customLevels : [];
      } catch (e) { /* safe fallback */ }
      return this.data;
    },
    save() {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(this.KEY, JSON.stringify(this.data));
        }
      } catch (e) { /* ignore quota */ }
    },
    reset() {
      this.data = clone(DEFAULT_SAVE);
      this.save();
    },
    exportJson() {
      return JSON.stringify(this.data, null, 2);
    },
    importJson(str) {
      const parsed = JSON.parse(str);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid save JSON object.');
      }
      this.data = Object.assign(clone(DEFAULT_SAVE), parsed);
      this.data.stats = Object.assign(clone(DEFAULT_SAVE.stats), parsed.stats || {});
      this.data.kit = Object.assign(clone(DEFAULT_SAVE.kit), parsed.kit || {});
      this.data.settings = Object.assign(clone(DEFAULT_SAVE.settings), parsed.settings || {});
      this.data.levels = (parsed.levels && typeof parsed.levels === 'object') ? parsed.levels : {};
      this.data.achievements = (parsed.achievements && typeof parsed.achievements === 'object') ? parsed.achievements : {};
      this.data.customLevels = Array.isArray(parsed.customLevels) ? parsed.customLevels : [];
      this.recalcStars();
      this.save();
      return this.data;
    },
    getLevel(id) {
      if (!this.data.levels[id]) {
        this.data.levels[id] = {
          normalBest: 0, practiceBest: 0, completed: false,
          practiceCompleted: false, coins: [false, false, false], attempts: 0
        };
      }
      return this.data.levels[id];
    },
    totalCoins() {
      let c = 0;
      for (const m of LEVEL_META) {
        const l = this.data.levels[m.id];
        if (l && l.coins) c += (l.coins[0] ? 1 : 0) + (l.coins[1] ? 1 : 0) + (l.coins[2] ? 1 : 0);
      }
      return c;
    },
    totalCompleted() {
      let c = 0;
      for (const m of LEVEL_META) {
        const l = this.data.levels[m.id];
        if (l && l.completed) c++;
      }
      return c;
    },
    recalcStars() {
      let s = 0;
      for (const m of LEVEL_META) {
        const l = this.data.levels[m.id];
        if (l && l.completed) s += m.stars;
      }
      this.data.stats.stars = s;
      return s;
    },
    checkAchievements() {
      const done = this.totalCompleted();
      const coins = this.totalCoins();
      const earned = [];
      const grant = (id) => {
        if (!this.data.achievements[id]) {
          this.data.achievements[id] = true;
          const meta = ACHIEVEMENTS.find(a => a.id === id);
          if (meta) earned.push(meta);
        }
      };
      if (done >= 1) grant('first_win');
      if (this.data.levels[1] && this.data.levels[1].completed) grant('madness');
      if (done >= 5) grant('five_wins');
      if (done >= 10) grant('ten_wins');
      if (done >= 22) grant('all_wins');
      if (coins >= 1) grant('first_coin');
      if (coins >= 10) grant('ten_coins');
      if ((this.data.levels[14] && this.data.levels[14].completed) ||
          (this.data.levels[18] && this.data.levels[18].completed) ||
          (this.data.levels[20] && this.data.levels[20].completed)) grant('demon_win');
      if (this.data.stats.totalJumps >= 100) grant('jumper_100');
      if (this.data.stats.totalJumps >= 1000) grant('jumper_1k');
      for (const k in this.data.levels) {
        if (this.data.levels[k] && this.data.levels[k].practiceCompleted) grant('practice_1');
      }
      if (this.data.stats.customSaves >= 1) grant('creator');
      if (earned.length) this.save();
      return earned;
    }
  };

  // Procedural Web Audio API SFX + optional BPM synth beat
  const GDAudio = {
    ctx: null,
    noiseBuf: null,
    lastBeatIdx: -1,
    unlock() {
      try {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        if (!this.ctx) {
          this.ctx = new AC();
          const len = this.ctx.sampleRate * 0.3;
          this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = this.noiseBuf.getChannelData(0);
          for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) {}
    },
    tone(freq, endFreq, dur, type, vol, delay) {
      if (!GDStore.data.settings.sfx || !this.ctx) return;
      try {
        const t = this.ctx.currentTime + (delay || 0);
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type || 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        if (endFreq && endFreq !== freq) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
        }
        g.gain.setValueAtTime(vol || 0.12, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
        osc.connect(g); g.connect(this.ctx.destination);
        osc.start(t); osc.stop(t + dur + 0.02);
      } catch (e) {}
    },
    noise(dur, vol, filterFreq) {
      if (!GDStore.data.settings.sfx || !this.ctx || !this.noiseBuf) return;
      try {
        const t = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(filterFreq || 1200, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(vol || 0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(f); f.connect(g); g.connect(this.ctx.destination);
        src.start(t); src.stop(t + dur + 0.02);
      } catch (e) {}
    },
    play(ev) {
      if (!GDStore.data.settings.sfx) return;
      this.unlock();
      if (!this.ctx) return;
      if (ev === 'jump')       this.tone(240, 420, 0.065, 'triangle', 0.09);
      else if (ev === 'pad')   this.tone(260, 740, 0.14,  'sine',     0.14);
      else if (ev === 'orb')   this.tone(420, 880, 0.10,  'triangle', 0.12);
      else if (ev === 'portal')this.tone(320, 680, 0.16,  'sine',     0.10);
      else if (ev === 'spider')this.tone(680, 210, 0.08,  'sawtooth', 0.07);
      else if (ev === 'break') { this.noise(0.10, 0.12, 900); this.tone(170, 90, 0.08, 'square', 0.06); }
      else if (ev === 'coin')  { this.tone(880, 920, 0.09, 'sine', 0.13, 0); this.tone(1320, 1400, 0.18, 'sine', 0.13, 0.06); }
      else if (ev === 'cp')    { this.tone(660, 990, 0.09, 'sine', 0.10, 0); this.tone(1100, 1320, 0.12, 'triangle', 0.09, 0.05); }
      else if (ev === 'click') this.tone(520, 640, 0.04, 'triangle', 0.08);
      else if (ev === 'crash') { this.noise(0.24, 0.22, 650); this.tone(150, 38, 0.22, 'sawtooth', 0.15); }
      else if (ev === 'victory') {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, i) => this.tone(n, n * 1.01, 0.28, 'triangle', 0.13, i * 0.08));
      }
    },
    tickBeat(levelTime, bpm, levelId) {
      if (!GDStore.data.settings.synthBeat || !this.ctx) return;
      const beatLen = 60 / (bpm || 130);
      const idx = Math.floor(levelTime / (beatLen * 0.5));
      if (idx === this.lastBeatIdx || idx < 0) return;
      this.lastBeatIdx = idx;
      const isKick = idx % 2 === 0;
      const scale = [0, 3, 5, 7, 10, 12];
      const base = 110 * Math.pow(2, ((levelId || 1) % 7) / 12);
      const t = this.ctx.currentTime;
      try {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        if (isKick) {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(140, t);
          osc.frequency.exponentialRampToValueAtTime(42, t + 0.11);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
          osc.connect(g); g.connect(this.ctx.destination);
          osc.start(t); osc.stop(t + 0.14);
        } else {
          const deg = scale[(idx + levelId) % scale.length];
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(base * Math.pow(2, deg / 12) * 2, t);
          const f = this.ctx.createBiquadFilter();
          f.type = 'lowpass'; f.frequency.setValueAtTime(900, t);
          g.gain.setValueAtTime(0.032, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
          osc.connect(f); f.connect(g); g.connect(this.ctx.destination);
          osc.start(t); osc.stop(t + 0.10);
        }
      } catch (e) {}
    }
  };

  function hexToRgb(hex) {
    const h = (hex || '#000000').replace('#', '');
    const n = parseInt(h.length === 3 ? h.replace(/(.)/g, '$1$1') : h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function lerpColor(c1, c2, t) {
    const a = hexToRgb(c1), b = hexToRgb(c2);
    const k = Math.max(0, Math.min(1, t));
    const r = Math.round(a[0] + (b[0] - a[0]) * k);
    const g = Math.round(a[1] + (b[1] - a[1]) * k);
    const bl = Math.round(a[2] + (b[2] - a[2]) * k);
    return `rgb(${r},${g},${bl})`;
  }
  function difficultySvg(diff) {
    const info = DIFF_COLORS[diff] || DIFF_COLORS.easy;
    const isDemon = diff === 'demon';
    const horns = isDemon
      ? `<polygon points="18,22 6,4 32,16" fill="#ff2b44" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
         <polygon points="82,22 94,4 68,16" fill="#ff2b44" stroke="#000" stroke-width="3" stroke-linejoin="round"/>`
      : '';
    let eyes = '', mouth = '';
    if (diff === 'easy') {
      eyes = `<circle cx="35" cy="40" r="6" fill="#000"/><circle cx="65" cy="40" r="6" fill="#000"/><circle cx="33" cy="38" r="2" fill="#fff"/><circle cx="63" cy="38" r="2" fill="#fff"/>`;
      mouth = `<path d="M30,58 Q50,76 70,58" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`;
    } else if (diff === 'normal') {
      eyes = `<circle cx="35" cy="40" r="6.5" fill="#000"/><circle cx="65" cy="40" r="6.5" fill="#000"/><circle cx="33" cy="38" r="2" fill="#fff"/><circle cx="63" cy="38" r="2" fill="#fff"/>`;
      mouth = `<path d="M32,62 Q50,70 68,62" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/>`;
    } else if (diff === 'hard') {
      eyes = `<polygon points="24,33 44,39 27,45" fill="#000"/><polygon points="76,33 56,39 73,45" fill="#000"/>`;
      mouth = `<line x1="32" y1="64" x2="68" y2="64" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>`;
    } else if (diff === 'harder') {
      eyes = `<polygon points="22,30 45,40 26,47" fill="#000"/><polygon points="78,30 55,40 74,47" fill="#000"/>`;
      mouth = `<path d="M29,67 Q50,55 71,67" fill="none" stroke="#000" stroke-width="5.5" stroke-linecap="round"/>`;
    } else if (diff === 'insane') {
      eyes = `<polygon points="21,29 45,41 25,49" fill="#ffe63b" stroke="#000" stroke-width="2.5"/><polygon points="79,29 55,41 75,49" fill="#ffe63b" stroke="#000" stroke-width="2.5"/>`;
      mouth = `<path d="M26,70 L36,60 L46,69 L54,60 L64,69 L74,60" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else {
      eyes = `<polygon points="20,28 45,42 26,50" fill="#ffed4d" stroke="#000" stroke-width="2.5"/><polygon points="80,28 55,42 74,50" fill="#ffed4d" stroke="#000" stroke-width="2.5"/>`;
      mouth = `<polygon points="24,62 76,62 66,76 34,76" fill="#000"/><polygon points="33,62 38,70 43,62" fill="#fff"/><polygon points="57,62 62,70 67,62" fill="#fff"/>`;
    }
    return `<svg viewBox="0 0 100 100" aria-hidden="true">${horns}
      <circle cx="50" cy="52" r="40" fill="${info.face}" stroke="#000" stroke-width="6"/>
      <ellipse cx="50" cy="28" rx="22" ry="9" fill="rgba(255,255,255,0.28)"/>
      ${eyes}${mouth}
    </svg>`;
  }

  function coinSvg(collected) {
    if (collected) {
      return `<svg class="coin-slot" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" fill="#ffd43b" stroke="#000" stroke-width="3"/><circle cx="20" cy="20" r="11" fill="#ff9f0a" stroke="#fff4a8" stroke-width="2"/><polygon points="20,10 22.8,16.4 29.8,17 24.4,21.6 26.2,28.5 20,24.6 13.8,28.5 15.6,21.6 10.2,17 17.2,16.4" fill="#fff6b8"/></svg>`;
    }
    return `<svg class="coin-slot" viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.38)" stroke-width="2.5" stroke-dasharray="4 3"/><polygon points="20,11 22.6,16.6 28.8,17.2 24,21.4 25.5,27.5 20,24.1 14.5,27.5 16,21.4 11.2,17.2 17.4,16.6" fill="rgba(255,255,255,0.22)"/></svg>`;
  }

  const SHARE_VALID_TYPES = new Set([
    'block', 'slab', 'breakable', 'slope_up', 'slope_down',
    'spike', 'spike_down', 'spike_small', 'spike_small_down', 'spike_left', 'spike_right', 'saw',
    'pad_y', 'pad_p', 'pad_r', 'pad_b', 'pad_sp',
    'orb_y', 'orb_p', 'orb_r', 'orb_b', 'orb_g', 'orb_k', 'orb_d', 'orb_sp',
    'coin',
    'portal_cube', 'portal_ship', 'portal_ball', 'portal_ufo',
    'portal_wave', 'portal_robot', 'portal_spider', 'portal_swing',
    'grav_up', 'grav_down', 'spd_0', 'spd_1', 'spd_2', 'spd_3', 'spd_4',
    'mini', 'normal_size', 'mirror_on', 'mirror_off', 'dual_on', 'dual_off', 'tp_in'
  ]);

  function bytesToBase64Url(bytes) {
    let b64;
    if (typeof btoa === 'function') {
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      b64 = btoa(bin);
    } else {
      b64 = Buffer.from(bytes).toString('base64');
    }
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToBytes(str) {
    const clean = String(str || '').trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!clean || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
      throw new Error('Invalid base64url string.');
    }
    const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
    if (typeof atob === 'function') {
      const bin = atob(clean + pad);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(clean + pad, 'base64'));
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    return new Uint8Array(Buffer.from(str, 'utf8'));
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function encodeShareLevel(levelObj) {
    if (!levelObj || !Array.isArray(levelObj.objects)) {
      throw new Error('Invalid level object.');
    }
    const numKeys = ['x', 'y', 'w', 'h', 'r', 'idx', 'maxDist', 'floorY', 'ceilingY'];
    const compact = [];
    for (const o of levelObj.objects.slice(0, 1500)) {
      if (!o || typeof o.t !== 'string' || !SHARE_VALID_TYPES.has(o.t)) continue;
      if (!Number.isFinite(o.x) || !Number.isFinite(o.y)) continue;
      const item = { t: o.t, x: Math.round(o.x * 100) / 100, y: Math.round(o.y * 100) / 100 };
      for (const k of numKeys) {
        if (k === 'x' || k === 'y') continue;
        if (o[k] === undefined || !Number.isFinite(o[k])) continue;
        if ((k === 'w' || k === 'h') && o[k] === 1) continue;
        item[k] = Math.round(o[k] * 100) / 100;
      }
      compact.push(item);
    }
    const payload = {
      v: 1,
      n: String(levelObj.name || 'Custom Level').trim().slice(0, 28) || 'Custom Level',
      o: compact
    };
    return bytesToBase64Url(utf8Encode(JSON.stringify(payload)));
  }

  function decodeShareLevel(encoded) {
    if (typeof encoded !== 'string' || !encoded.trim() || encoded.length > 60000) {
      throw new Error('Invalid shared level payload.');
    }
    const parsed = JSON.parse(utf8Decode(base64UrlToBytes(encoded)));
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1 || !Array.isArray(parsed.o)) {
      throw new Error('Unsupported shared level format.');
    }
    if (parsed.o.length > 1500) {
      throw new Error('Shared level exceeds 1,500 object limit.');
    }
    const objects = [];
    let maxX = 40;
    const numKeys = ['w', 'h', 'r', 'idx', 'maxDist', 'floorY', 'ceilingY'];
    for (const raw of parsed.o) {
      if (!raw || typeof raw !== 'object' || typeof raw.t !== 'string' || !SHARE_VALID_TYPES.has(raw.t)) {
        throw new Error('Invalid object type in shared level.');
      }
      if (!Number.isFinite(raw.x) || !Number.isFinite(raw.y) || raw.x < -5 || raw.x > 2000 || raw.y < -5 || raw.y > 40) {
        throw new Error('Invalid object coordinates in shared level.');
      }
      const obj = { t: raw.t, x: raw.x, y: raw.y };
      for (const k of numKeys) {
        if (raw[k] !== undefined) {
          if (!Number.isFinite(raw[k])) throw new Error(`Invalid numeric field ${k}.`);
          obj[k] = raw[k];
        }
      }
      if (obj.t === 'block' || obj.t === 'slab' || obj.t === 'breakable') {
        if (obj.w === undefined) obj.w = 1;
        if (obj.h === undefined) obj.h = obj.t === 'slab' ? 0.45 : 1;
      } else if (obj.t.startsWith('portal_') || obj.t.startsWith('grav_') || obj.t.startsWith('spd_')) {
        if (obj.w === undefined) obj.w = 1.0;
        if (obj.h === undefined) obj.h = 4.0;
      }
      maxX = Math.max(maxX, obj.x + (obj.w || 1));
      objects.push(obj);
    }
    const name = (typeof parsed.n === 'string' && parsed.n.trim()) ? parsed.n.trim().slice(0, 28) : 'Shared Level';
    return {
      id: 999,
      name,
      difficulty: 'normal', stars: 0, orbs: 0, bpm: 130,
      bgStyle: 2, groundStyle: 1, blockStyle: 3,
      baseColors: { bg: '#1954d6', ground: '#0a2263', line: '#4de8ff', accent: '#ffe64d' },
      startMode: 'cube', startSpeed: 1, startY: 0,
      endX: Math.max(50, Math.round(maxX + 18)),
      objects,
      guide: []
    };
  }

  root.GDCore = {
    PHYS, MODE_LABELS, DIFF_COLORS, LEVEL_META, ICON_COLORS, ICON_COUNTS,
    ICON_UNLOCKS, TRAIL_STYLES, ACHIEVEMENTS, GDStore, GDAudio,
    hexToRgb, lerpColor, difficultySvg, coinSvg,
    encodeShareLevel, decodeShareLevel
  };
})(typeof window !== 'undefined' ? window : globalThis);