(function(root) {
  'use strict';

  const CORE = root.GDCore;
  const P = CORE.PHYS;
  const BUCKET_SIZE = 4;

  const BOUNDED_MODES = {
    ship: true, ball: true, ufo: true, wave: true, spider: true, swing: true
  };

  function getObjRect(obj, levelTime) {
    let ox = obj.x;
    let oy = obj.y;
    if (obj.move) {
      const m = obj.move;
      if (m.oscAmp) {
        const ph = (levelTime * (m.oscFreq || 2.0) + (m.phase || 0));
        const off = Math.sin(ph) * m.oscAmp;
        if (m.axis === 'x') ox += off;
        else oy += off;
      }
    }
    return { x: ox, y: oy, w: obj.w || 1, h: obj.h || 1 };
  }

  function resolveMovingPos(obj, playerX, levelTime) {
    let ox = obj.x;
    let oy = obj.y;
    if (!obj.move) return { x: ox, y: oy };
    const m = obj.move;
    if (m.triggerX !== undefined) {
      const dur = Math.max(0.05, m.dur || 0.5);
      const t = Math.max(0, Math.min(1, (playerX - m.triggerX) / (dur * 10.39)));
      const ease = t * t * (3 - 2 * t);
      ox += (m.dx || 0) * ease;
      oy += (m.dy || 0) * ease;
    }
    if (m.oscAmp) {
      const ph = levelTime * (m.oscFreq || 2.2) + (m.phase || 0);
      const off = Math.sin(ph) * m.oscAmp;
      if (m.axis === 'x') ox += off;
      else oy += off;
    }
    return { x: ox, y: oy };
  }

  function aabbOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function clonePlayer(pl) {
    return {
      x: pl.x, y: pl.y, vx: pl.vx, vy: pl.vy, size: pl.size,
      mode: pl.mode, gravDir: pl.gravDir, swingDir: pl.swingDir,
      mini: pl.mini, grounded: pl.grounded, rot: pl.rot,
      robotHoldTime: pl.robotHoldTime, dashing: pl.dashing,
      dashEndX: pl.dashEndX, dashVy: pl.dashVy, dashFlip: pl.dashFlip,
      alive: pl.alive, lastY: pl.lastY,
      trail: [], wavePoints: [],
      onSlope: false, slopeDir: 0
    };
  }

  function buildIndex(objects) {
    const buckets = Object.create(null);
    const moving = [];
    const triggers = [];
    for (let i = 0; i < objects.length; i++) {
      const o = objects[i];
      o._id = i;
      if (o.t === 'color_trigger') {
        triggers.push(o);
        continue;
      }
      if (o.move) {
        moving.push(o);
        continue;
      }
      if (o.t === 'deco' || o.t === 'hint' || o.t === 'monster' || o.t === 'arrow' || o.t === 'laser_deco') {
        continue;
      }
      const w = o.w || (o.t === 'saw' ? (o.r || 0.7) * 2 : 1);
      const x0 = o.t === 'saw' ? o.x - (o.r || 0.7) : o.x;
      const b0 = Math.floor(x0 / BUCKET_SIZE);
      const b1 = Math.floor((x0 + w) / BUCKET_SIZE);
      for (let b = b0; b <= b1; b++) {
        if (!buckets[b]) buckets[b] = [];
        buckets[b].push(o);
      }
    }
    triggers.sort((a, b) => a.x - b.x);
    return { buckets, moving, triggers };
  }

  function createEngine(level, opts) {
    opts = opts || {};
    const objects = level.objects || [];
    const index = buildIndex(objects);
    const baseColors = Object.assign({
      bg: '#1e5eff', ground: '#0b2f99', line: '#4aa3ff', accent: '#75d6ff'
    }, level.baseColors || {});

    const state = {
      level,
      objects,
      index,
      players: [],
      speedIdx: level.startSpeed !== undefined ? level.startSpeed : 1,
      floorY: 0,
      ceilingY: null,
      dual: false,
      mirrorTarget: 1,
      mirrorVal: 1,
      levelTime: 0,
      attempt: 1,
      jumps: 0,
      pct: 0,
      status: 'playing', // 'playing' | 'dead' | 'victory'
      deathX: 0,
      deathY: 0,
      triggered: new Set(),
      broken: new Set(),
      coinsRun: [false, false, false],
      checkpoints: [],
      events: [],
      colors: {
        from: Object.assign({}, baseColors),
        to: Object.assign({}, baseColors),
        cur: Object.assign({}, baseColors),
        t: 1, dur: 0.4
      },
      inputBuffer: 0,
      prevHeld: false,
      accum: 0,
      practiceMode: !!opts.practiceMode,
      demoMode: !!opts.demoMode,
      threeLifeMode: !!opts.threeLifeMode,
      lives: opts.threeLifeMode ? 3 : 0,
      lifeHistory: [],
      historyTimer: 0,
      resumeFlash: 0,
      lastResumeX: -99,
      autoCheckpointTimer: 0,
      spiderBeams: [],
      noclip: !!opts.noclip,
      usedNoclip: !!opts.noclip,
      noclipHits: 0,
      noclipHitSteps: 0,
      noclipTotalSteps: 0,
      noclipInHazard: false,
      noclipHitThisStep: false,
      noclipFlash: 0,
      cpSpawnTime: 0,
      cpSpawnX: 0,
      cpRespawned: false,
      cpRapidDeaths: 0
    };

    function makeStartPlayer() {
      const sz = level.startMini ? P.MINI_SIZE : P.NORMAL_SIZE;
      return {
        x: 0,
        y: (level.startY !== undefined ? level.startY : 0),
        vx: P.SPEEDS[level.startSpeed !== undefined ? level.startSpeed : 1],
        vy: 0,
        size: sz,
        mode: level.startMode || 'cube',
        gravDir: 1,
        swingDir: 1,
        mini: !!level.startMini,
        grounded: true,
        rot: 0,
        robotHoldTime: 0,
        dashing: false,
        dashEndX: 0,
        dashVy: 0,
        dashFlip: false,
        alive: true,
        lastY: level.startY !== undefined ? level.startY : 0,
        trail: [],
        wavePoints: [],
        onSlope: false,
        slopeDir: 0
      };
    }

    function resetColorsToX(x) {
      let c = Object.assign({}, baseColors);
      for (const tr of state.index.triggers) {
        if (tr.x <= x && tr.colors) c = Object.assign({}, c, tr.colors);
      }
      state.colors = {
        from: Object.assign({}, c),
        to: Object.assign({}, c),
        cur: Object.assign({}, c),
        t: 1, dur: 0.4
      };
    }

    function captureSnapshot() {
      const p0 = state.players[0];
      return {
        x: p0.x,
        y: p0.y,
        safe: !!(p0.grounded || BOUNDED_MODES[p0.mode]),
        players: state.players.map(clonePlayer),
        speedIdx: state.speedIdx,
        floorY: state.floorY,
        ceilingY: state.ceilingY,
        dual: state.dual,
        mirrorTarget: state.mirrorTarget,
        levelTime: state.levelTime,
        triggered: Array.from(state.triggered),
        broken: Array.from(state.broken),
        coinsRun: state.coinsRun.slice(),
        colors: Object.assign({}, state.colors.cur)
      };
    }

    function applySnapshot(snap) {
      state.players = snap.players.map(clonePlayer);
      state.speedIdx = snap.speedIdx;
      state.floorY = snap.floorY;
      state.ceilingY = snap.ceilingY;
      state.dual = snap.dual;
      state.mirrorTarget = snap.mirrorTarget;
      state.mirrorVal = snap.mirrorTarget;
      state.levelTime = snap.levelTime;
      state.triggered = new Set(snap.triggered);
      state.broken = new Set(snap.broken);
      state.coinsRun = snap.coinsRun.slice();
      state.colors = {
        from: Object.assign({}, snap.colors),
        to: Object.assign({}, snap.colors),
        cur: Object.assign({}, snap.colors),
        t: 1, dur: 0.3
      };
      state.pct = Math.max(0, Math.min(100, (state.players[0].x / level.endX) * 100));
      state.autoCheckpointTimer = 0;
    }

    function reset(fromCheckpoint) {
      state.events = [];
      state.spiderBeams = [];
      state.accum = 0;
      state.inputBuffer = 0;
      state.prevHeld = false;
      state.status = 'playing';
      if (fromCheckpoint && state.checkpoints.length > 0) {
        applySnapshot(state.checkpoints[state.checkpoints.length - 1]);
        state.cpSpawnTime = state.levelTime;
        state.cpSpawnX = state.players[0].x;
        state.cpRespawned = true;
        return;
      }
      state.players = [makeStartPlayer()];
      state.speedIdx = level.startSpeed !== undefined ? level.startSpeed : 1;
      state.floorY = 0;
      state.ceilingY = BOUNDED_MODES[level.startMode] ? (level.startCeil || P.DEFAULT_CEIL) : null;
      state.dual = false;
      state.mirrorTarget = 1;
      state.mirrorVal = 1;
      state.levelTime = 0;
      state.pct = 0;
      state.triggered = new Set();
      state.broken = new Set();
      state.coinsRun = [false, false, false];
      if (!fromCheckpoint) {
        state.checkpoints = [];
        state.jumps = 0;
        state.lives = state.threeLifeMode ? 3 : 0;
        state.lifeHistory = [];
        state.historyTimer = 0;
        state.resumeFlash = 0;
        state.lastResumeX = -99;
        state.usedNoclip = !!state.noclip;
        state.noclipHits = 0;
        state.noclipHitSteps = 0;
        state.noclipTotalSteps = 0;
        state.noclipInHazard = false;
        state.noclipHitThisStep = false;
        state.noclipFlash = 0;
        state.cpSpawnTime = 0;
        state.cpSpawnX = 0;
        state.cpRespawned = false;
        state.cpRapidDeaths = 0;
      }
      state.autoCheckpointTimer = 0;
      resetColorsToX(0);
    }

    function isPositionSafeForCheckpoint(px, py, psize) {
      const sz = psize || P.NORMAL_SIZE;
      const near = queryNear(px - 0.5, px + 5.5);
      for (let i = 0; i < near.length; i++) {
        const o = near[i];
        if (!o || o.fake) continue;
        const t = o.t;
        if (t === 'breakable' && state.broken.has(o._id)) continue;
        const pos = o.move ? resolveMovingPos(o, px, state.levelTime) : o;
        if (t === 'spike' || t === 'spike_down' || t === 'spike_small' || t === 'spike_small_down' || t === 'spike_left' || t === 'spike_right') {
          if (pos.x >= px - 0.3 && pos.x <= px + 5.0 && pos.y >= py - 0.5 && pos.y <= py + sz + 0.6) {
            return false;
          }
        } else if (t === 'saw') {
          const r = o.r || 0.7;
          if (pos.x >= px - r && pos.x <= px + 5.0 + r && pos.y >= py - r - 0.3 && pos.y <= py + sz + r + 0.3) {
            return false;
          }
        } else if (t === 'block' || t === 'slab' || t === 'breakable') {
          const w = o.w || 1;
          const h = t === 'slab' ? (o.h || 0.45) : (o.h || 1);
          const bBot = (t === 'slab' && o.top) ? pos.y + 0.55 : pos.y;
          const bTop = bBot + h;
          if (aabbOverlap(px, py, sz, sz, pos.x, bBot, w, h)) return false;
          if (pos.x > px + 0.05 && pos.x <= px + 4.5 && bBot < py + sz - 0.15 && bTop > py + 0.15) {
            return false;
          }
        }
      }
      return true;
    }

    function saveCheckpoint(opts) {
      opts = opts || {};
      if (state.status !== 'playing' || !state.players.length) return false;
      if (opts.safeOnly) {
        const p0 = state.players[0];
        if (!(p0.grounded || BOUNDED_MODES[p0.mode])) return false;
        if (!isPositionSafeForCheckpoint(p0.x, p0.y, p0.size)) return false;
      }
      const snap = captureSnapshot();
      state.checkpoints.push(snap);
      if (state.checkpoints.length > 60) state.checkpoints.shift();
      state.cpRapidDeaths = 0;
      state.cpRespawned = false;
      state.events.push({ type: 'cp', x: snap.x, y: snap.y });
      return true;
    }

    function continueFromLife() {
      if (!state.threeLifeMode || state.lives <= 0) return false;
      state.lives--;
      state.events = [];
      state.spiderBeams = [];
      state.accum = 0;
      state.inputBuffer = 0;
      state.prevHeld = false;
      state.status = 'playing';

      const spd = P.SPEEDS[state.speedIdx] || 10.39;
      const repeatDanger = Math.abs(state.deathX - state.lastResumeX) < 18;
      const minBackDist = (repeatDanger ? 2.2 : 1.35) * spd;
      const idealBackDist = (repeatDanger ? 3.0 : 2.1) * spd;

      let chosen = null;
      let chosenIdx = -1;
      // Search backward for a safe snapshot at least minBackDist behind deathX
      for (let i = state.lifeHistory.length - 1; i >= 0; i--) {
        const snap = state.lifeHistory[i];
        const dist = state.deathX - snap.x;
        if (dist >= minBackDist) {
          if (snap.safe || dist >= idealBackDist) {
            chosen = snap;
            chosenIdx = i;
            break;
          }
          if (!chosen) { chosen = snap; chosenIdx = i; }
        }
      }
      if (!chosen && state.lifeHistory.length > 0) {
        chosen = state.lifeHistory[0];
        chosenIdx = 0;
      }
      if (chosen && chosen.x > 1) {
        applySnapshot(chosen);
        state.lifeHistory = state.lifeHistory.slice(0, Math.max(0, chosenIdx + 1));
        state.historyTimer = 0;
        state.lastResumeX = chosen.x;
        state.resumeFlash = 0.75;
        state.events.push({ type: 'life_continue', livesLeft: state.lives, x: chosen.x, y: chosen.y });
      } else {
        // Died very early near x = 0: resume cleanly at start without wiping remaining lives
        state.players = [makeStartPlayer()];
        state.speedIdx = level.startSpeed !== undefined ? level.startSpeed : 1;
        state.floorY = 0;
        state.ceilingY = BOUNDED_MODES[level.startMode] ? (level.startCeil || P.DEFAULT_CEIL) : null;
        state.dual = false;
        state.mirrorTarget = 1;
        state.mirrorVal = 1;
        state.levelTime = 0;
        state.pct = 0;
        state.triggered = new Set();
        state.broken = new Set();
        state.coinsRun = [false, false, false];
        state.lifeHistory = [];
        state.historyTimer = 0;
        state.lastResumeX = 0;
        state.resumeFlash = 0.75;
        resetColorsToX(0);
        state.events.push({ type: 'life_continue', livesLeft: state.lives, x: 0, y: 0 });
      }
      return true;
    }

    function popCheckpoint() {
      if (state.checkpoints.length > 0) {
        state.checkpoints.pop();
        state.cpRapidDeaths = 0;
        state.cpRespawned = false;
        return true;
      }
      return false;
    }

    function queryNear(xMin, xMax) {
      const res = [];
      const b0 = Math.floor(xMin / BUCKET_SIZE);
      const b1 = Math.floor(xMax / BUCKET_SIZE);
      for (let b = b0; b <= b1; b++) {
        const arr = state.index.buckets[b];
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) res.push(arr[i]);
      }
      for (let i = 0; i < state.index.moving.length; i++) {
        const mo = state.index.moving[i];
        if (Math.abs(mo.x - xMin) < 28 || (mo.move && Math.abs((mo.move.triggerX || mo.x) - xMin) < 28)) {
          res.push(mo);
        }
      }
      return res;
    }

    function kill(pl) {
      if (state.status !== 'playing') return;
      if (state.noclip && !state.demoMode) {
        state.usedNoclip = true;
        state.noclipHitThisStep = true;
        state.noclipFlash = 0.18;
        if (!state.noclipInHazard) {
          state.noclipHits++;
          state.events.push({ type: 'noclip_hit', x: pl.x + pl.size * 0.5, y: pl.y + pl.size * 0.5 });
        }
        return;
      }
      pl.alive = false;
      state.status = 'dead';
      state.deathX = pl.x + pl.size * 0.5;
      state.deathY = pl.y + pl.size * 0.5;
      state.events.push({ type: 'crash', x: state.deathX, y: state.deathY, pct: state.pct });
      if (state.practiceMode && state.checkpoints.length > 0 && state.cpRespawned) {
        const survivedTime = state.levelTime - state.cpSpawnTime;
        const survivedDist = state.deathX - state.cpSpawnX;
        if (survivedTime < 0.70 || survivedDist < 5.5) {
          state.cpRapidDeaths++;
          if (state.cpRapidDeaths >= 2) {
            state.checkpoints.pop();
            state.cpRapidDeaths = 0;
            state.cpRespawned = false;
            state.events.push({ type: 'cp_autopop', remaining: state.checkpoints.length });
          }
        } else {
          state.cpRapidDeaths = 0;
        }
      }
    }

    function doSpiderTeleport(pl, nearObjs) {
      const dir = -pl.gravDir; // gravDir=+1 -> teleport UP (+1); gravDir=-1 -> teleport DOWN (-1)
      // Wait: convention: gravDir=+1 means normal gravity pulling DOWN, so player sits on floor and flips UP (+1).
      const searchDir = pl.gravDir === 1 ? 1 : -1;
      const cx = pl.x + pl.size * 0.5;
      const oldY = pl.y + pl.size * 0.5;
      let targetY = searchDir === 1
        ? (state.ceilingY !== null ? state.ceilingY - pl.size : 10 - pl.size)
        : state.floorY;

      for (let i = 0; i < nearObjs.length; i++) {
        const o = nearObjs[i];
        if (o.fake || (o.t !== 'block' && o.t !== 'slab' && o.t !== 'breakable')) continue;
        if (o.t === 'breakable' && state.broken.has(o._id)) continue;
        const pos = resolveMovingPos(o, pl.x, state.levelTime);
        const w = o.w || 1, h = o.h || 1;
        if (cx + pl.size * 0.35 > pos.x && cx - pl.size * 0.35 < pos.x + w) {
          if (searchDir === 1 && pos.y >= pl.y + pl.size - 0.05) {
            const cand = pos.y - pl.size;
            if (cand < targetY) targetY = cand;
          } else if (searchDir === -1 && pos.y + h <= pl.y + 0.05) {
            const cand = pos.y + h;
            if (cand > targetY) targetY = cand;
          }
        }
      }
      pl.y = targetY;
      pl.lastY = targetY;
      pl.gravDir = -pl.gravDir;
      pl.vy = 0;
      pl.grounded = true;
      state.spiderBeams.push({ x: cx, y1: oldY, y2: pl.y + pl.size * 0.5, life: 0.16 });
      state.events.push({ type: 'spider', x: cx, y: pl.y + pl.size * 0.5 });
    }

    function applyPortal(o, pl, isPrimary) {
      const t = o.t;
      if (t === 'portal_cube' || t === 'portal_ship' || t === 'portal_ball' ||
          t === 'portal_ufo'  || t === 'portal_wave' || t === 'portal_robot' ||
          t === 'portal_spider' || t === 'portal_swing') {
        const nm = t.slice(7);
        for (const p of state.players) {
          p.mode = nm;
          p.dashing = false;
          p.robotHoldTime = 0;
          if (nm === 'wave') {
            p.wavePoints = [{ x: p.x + p.size * 0.5, y: p.y + p.size * 0.5 }];
          }
          if (nm === 'swing') {
            p.swingDir = p.gravDir;
          }
        }
        if (o.floorY !== undefined) state.floorY = o.floorY;
        if (BOUNDED_MODES[nm]) {
          state.ceilingY = o.ceilingY !== undefined ? o.ceilingY : (state.floorY + P.DEFAULT_CEIL);
        } else {
          state.ceilingY = o.ceilingY !== undefined ? o.ceilingY : null;
        }
        state.events.push({ type: 'portal', kind: nm, x: o.x, y: o.y });
      } else if (t === 'grav_up') {
        pl.gravDir = -1;
        pl.swingDir = -1;
        pl.grounded = false;
        pl.vy = Math.max(pl.vy, -2);
        state.events.push({ type: 'portal', kind: 'grav_up', x: o.x, y: o.y });
      } else if (t === 'grav_down') {
        pl.gravDir = 1;
        pl.swingDir = 1;
        pl.grounded = false;
        pl.vy = Math.min(pl.vy, 2);
        state.events.push({ type: 'portal', kind: 'grav_down', x: o.x, y: o.y });
      } else if (t === 'mini') {
        const old = pl.size;
        pl.mini = true;
        pl.size = P.MINI_SIZE;
        if (pl.gravDir === -1) pl.y += (old - pl.size);
        state.events.push({ type: 'portal', kind: 'mini', x: o.x, y: o.y });
      } else if (t === 'normal_size') {
        const old = pl.size;
        pl.mini = false;
        pl.size = P.NORMAL_SIZE;
        if (pl.gravDir === -1) pl.y -= (pl.size - old);
        state.events.push({ type: 'portal', kind: 'normal_size', x: o.x, y: o.y });
      } else if (t.startsWith('spd_')) {
        const s = parseInt(t.slice(4), 10);
        if (!isNaN(s) && P.SPEEDS[s] !== undefined) {
          state.speedIdx = s;
          for (const p of state.players) p.vx = P.SPEEDS[s];
        }
        state.events.push({ type: 'portal', kind: t, x: o.x, y: o.y });
      } else if (t === 'mirror_on') {
        state.mirrorTarget = -1;
        state.events.push({ type: 'portal', kind: 'mirror', x: o.x, y: o.y });
      } else if (t === 'mirror_off') {
        state.mirrorTarget = 1;
        state.events.push({ type: 'portal', kind: 'mirror', x: o.x, y: o.y });
      } else if (t === 'dual_on' && isPrimary && !state.dual) {
        state.dual = true;
        if (o.floorY !== undefined) state.floorY = o.floorY;
        state.ceilingY = o.ceilingY !== undefined ? o.ceilingY : (state.floorY + P.DEFAULT_CEIL);
        const clone = clonePlayer(state.players[0]);
        clone.gravDir = -state.players[0].gravDir;
        clone.swingDir = clone.gravDir;
        clone.y = state.floorY + state.ceilingY - state.players[0].y - clone.size;
        clone.lastY = clone.y;
        clone.vy = -state.players[0].vy;
        clone.wavePoints = clone.mode === 'wave' ? [{ x: clone.x + clone.size * 0.5, y: clone.y + clone.size * 0.5 }] : [];
        state.players.push(clone);
        state.events.push({ type: 'portal', kind: 'dual_on', x: o.x, y: o.y });
      } else if (t === 'dual_off' && state.dual) {
        state.dual = false;
        state.players = [state.players[0]];
        if (!BOUNDED_MODES[state.players[0].mode]) {
          state.ceilingY = o.ceilingY !== undefined ? o.ceilingY : null;
        }
        state.events.push({ type: 'portal', kind: 'dual_off', x: o.x, y: o.y });
      } else if (t === 'tp_in') {
        if (o.targetX !== undefined) pl.x = o.targetX;
        if (o.targetY !== undefined) {
          pl.y = o.targetY;
          pl.lastY = o.targetY;
        }
        pl.vy = 0;
        pl.grounded = false;
        state.events.push({ type: 'spider', x: pl.x + pl.size * 0.5, y: pl.y + pl.size * 0.5 });
      }
    }

    function applyPad(o, pl, nearObjs) {
      if (o.t === 'pad_y') {
        pl.vy = P.PAD_YELLOW * pl.gravDir;
        pl.grounded = false;
      } else if (o.t === 'pad_p') {
        pl.vy = P.PAD_PINK * pl.gravDir;
        pl.grounded = false;
      } else if (o.t === 'pad_r') {
        pl.vy = P.PAD_RED * pl.gravDir;
        pl.grounded = false;
      } else if (o.t === 'pad_b') {
        pl.gravDir = -pl.gravDir;
        pl.swingDir = pl.gravDir;
        pl.vy = P.PAD_BLUE_KICK * pl.gravDir;
        pl.grounded = false;
      } else if (o.t === 'pad_sp') {
        doSpiderTeleport(pl, nearObjs);
      }
      state.events.push({ type: 'pad', kind: o.t, x: o.x + 0.5, y: o.y });
    }

    function applyOrb(o, pl, nearObjs) {
      const m = o.t;
      if (m === 'orb_y') {
        pl.vy = P.ORB_YELLOW * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_p') {
        pl.vy = P.ORB_PINK * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_r') {
        pl.vy = P.ORB_RED * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_b') {
        pl.gravDir = -pl.gravDir;
        pl.swingDir = pl.gravDir;
        pl.vy = P.ORB_BLUE_KICK * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_g') {
        pl.gravDir = -pl.gravDir;
        pl.swingDir = pl.gravDir;
        pl.vy = P.ORB_GREEN * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_k') {
        pl.vy = P.ORB_BLACK * pl.gravDir;
        pl.grounded = false;
      } else if (m === 'orb_d') {
        pl.dashing = true;
        pl.dashEndX = o.x + (o.maxDist || 7.5);
        pl.dashVy = o.dashVy || 0;
        pl.dashFlip = !!o.flip;
        pl.vy = pl.dashVy;
        pl.grounded = false;
      } else if (m === 'orb_sp') {
        doSpiderTeleport(pl, nearObjs);
      }
      state.jumps++;
      state.events.push({ type: 'orb', kind: m, x: o.x + 0.5, y: o.y + 0.5 });
    }

    function stepSub(dt, held, freshPress) {
      state.levelTime += dt;
      state.noclipHitThisStep = false;
      if (state.noclipFlash > 0) state.noclipFlash = Math.max(0, state.noclipFlash - dt);
      if (state.resumeFlash > 0) state.resumeFlash = Math.max(0, state.resumeFlash - dt);
      if (state.threeLifeMode && state.status === 'playing' && state.players.length > 0) {
        state.historyTimer += dt;
        if (state.historyTimer >= 0.22) {
          state.historyTimer = 0;
          state.lifeHistory.push(captureSnapshot());
          if (state.lifeHistory.length > 28) state.lifeHistory.shift();
        }
      }
      // Smooth mirror transition
      if (state.mirrorVal !== state.mirrorTarget) {
        const diff = state.mirrorTarget - state.mirrorVal;
        const step = Math.sign(diff) * dt * 4.5;
        state.mirrorVal = Math.abs(step) >= Math.abs(diff) ? state.mirrorTarget : state.mirrorVal + step;
      }
      // Smooth color triggers
      if (state.colors.t < 1) {
        state.colors.t = Math.min(1, state.colors.t + dt / state.colors.dur);
        const k = state.colors.t;
        for (const ch of ['bg', 'ground', 'line', 'accent']) {
          state.colors.cur[ch] = CORE.lerpColor(state.colors.from[ch], state.colors.to[ch], k);
        }
      }
      // Spider beam decay
      for (let i = state.spiderBeams.length - 1; i >= 0; i--) {
        state.spiderBeams[i].life -= dt;
        if (state.spiderBeams[i].life <= 0) state.spiderBeams.splice(i, 1);
      }

      const leadX = state.players[0].x;
      for (let i = 0; i < state.index.triggers.length; i++) {
        const tr = state.index.triggers[i];
        if (!state.triggered.has(tr._id) && leadX >= tr.x) {
          state.triggered.add(tr._id);
          if (tr.colors) {
            state.colors.from = Object.assign({}, state.colors.cur);
            state.colors.to = Object.assign({}, state.colors.cur, tr.colors);
            state.colors.t = 0;
            state.colors.dur = Math.max(0.05, tr.dur || 0.45);
          }
        }
      }

      const nearObjs = queryNear(leadX - 2.0, leadX + 3.5);
      let bufferConsumed = false;
      const canUseOrb = freshPress || state.inputBuffer > 0;

      // Update each active player (1 normally, 2 in dual mode)
      const pCount = state.players.length;
      for (let pi = 0; pi < pCount; pi++) {
        const pl = state.players[pi];
        if (!pl || !pl.alive) continue;
        pl.lastY = pl.y;
        pl.vx = P.SPEEDS[state.speedIdx];

        // 1. Check Dash release
        if (pl.dashing) {
          if (!held || pl.x >= pl.dashEndX) {
            pl.dashing = false;
            if (pl.dashFlip) {
              pl.gravDir = -pl.gravDir;
              pl.dashFlip = false;
            }
          }
        }

        // 2. Check Orbs BEFORE gravity/jump so orb press takes priority cleanly
        let orbHit = false;
        if (canUseOrb && !bufferConsumed) {
          for (let i = 0; i < nearObjs.length; i++) {
            const o = nearObjs[i];
            if (!o.t || !o.t.startsWith('orb_') || o.fake) continue;
            const key = o._id + '_' + pi;
            if (state.triggered.has(key)) continue;
            const pos = resolveMovingPos(o, pl.x, state.levelTime);
            const pad = 0.28;
            if (aabbOverlap(pl.x, pl.y, pl.size, pl.size, pos.x - pad, pos.y - pad, 1 + pad * 2, 1 + pad * 2)) {
              state.triggered.add(key);
              applyOrb(o, pl, nearObjs);
              orbHit = true;
              if (pi === state.players.length - 1) bufferConsumed = true;
              break;
            }
          }
        }

        // 3. Mode-specific vertical kinematics & input
        const mode = pl.mode;
        const g = pl.gravDir;
        if (pl.dashing) {
          pl.vy = pl.dashVy;
          pl.grounded = false;
        } else if (mode === 'cube') {
          if (!orbHit && pl.grounded && (held || freshPress)) {
            pl.vy = (pl.mini ? P.MINI_JUMP : P.CUBE_JUMP) * g;
            pl.grounded = false;
            if (pi === state.players.length - 1) bufferConsumed = true;
            if (pi === 0) state.jumps++;
            state.events.push({ type: 'jump', x: pl.x, y: pl.y });
          }
          const grav = pl.mini ? P.MINI_GRAV : P.CUBE_GRAV;
          pl.vy += grav * g * dt;
          if (Math.abs(pl.vy) > 29) pl.vy = Math.sign(pl.vy) * 29;
        } else if (mode === 'robot') {
          if (!orbHit && pl.grounded && (held || freshPress)) {
            pl.vy = (pl.mini ? P.MINI_ROBOT_INIT_JUMP : P.ROBOT_INIT_JUMP) * g;
            pl.grounded = false;
            pl.robotHoldTime = 0.0001;
            if (pi === state.players.length - 1) bufferConsumed = true;
            if (pi === 0) state.jumps++;
            state.events.push({ type: 'jump', x: pl.x, y: pl.y });
          } else if (pl.robotHoldTime > 0 && held && pl.robotHoldTime < (pl.mini ? P.MINI_ROBOT_MAX_HOLD : P.ROBOT_MAX_HOLD)) {
            pl.vy += (pl.mini ? P.MINI_ROBOT_HOLD_ACCEL : P.ROBOT_HOLD_ACCEL) * g * dt;
            pl.robotHoldTime += dt;
          } else {
            pl.robotHoldTime = 0;
          }
          const grav = pl.mini ? P.MINI_GRAV : P.CUBE_GRAV;
          pl.vy += grav * g * dt;
          if (Math.abs(pl.vy) > 29) pl.vy = Math.sign(pl.vy) * 29;
        } else if (mode === 'ship') {
          const thrust = pl.mini ? P.MINI_SHIP_THRUST : P.SHIP_THRUST;
          const grav = pl.mini ? P.MINI_SHIP_GRAV : P.SHIP_GRAV;
          const maxV = pl.mini ? P.MINI_SHIP_MAX_VY : P.SHIP_MAX_VY;
          pl.vy += (held ? thrust : grav) * g * dt;
          if (pl.vy > maxV) pl.vy = maxV;
          if (pl.vy < -maxV) pl.vy = -maxV;
        } else if (mode === 'ball') {
          if (!orbHit && pl.grounded && (freshPress || state.inputBuffer > 0)) {
            pl.gravDir = -pl.gravDir;
            pl.swingDir = pl.gravDir;
            pl.vy = P.BALL_FLIP_KICK * pl.gravDir;
            pl.grounded = false;
            if (pi === 0) state.jumps++;
            if (pi === state.players.length - 1) bufferConsumed = true;
            state.events.push({ type: 'jump', x: pl.x, y: pl.y });
          }
          pl.vy += P.BALL_GRAV * pl.gravDir * dt;
          if (Math.abs(pl.vy) > 24) pl.vy = Math.sign(pl.vy) * 24;
        } else if (mode === 'ufo') {
          if (!orbHit && freshPress) {
            pl.vy = (pl.mini ? P.MINI_UFO_HOP : P.UFO_HOP) * g;
            pl.grounded = false;
            if (pi === 0) state.jumps++;
            state.events.push({ type: 'jump', x: pl.x, y: pl.y });
          }
          const grav = pl.mini ? P.MINI_UFO_GRAV : P.UFO_GRAV;
          pl.vy += grav * g * dt;
          const maxFall = Math.abs(P.UFO_MAX_FALL);
          if (pl.vy * g < -maxFall) pl.vy = -maxFall * g;
        } else if (mode === 'wave') {
          const slope = pl.mini ? P.MINI_WAVE_SLOPE : P.WAVE_SLOPE;
          pl.vy = (held ? 1 : -1) * pl.vx * slope * g;
        } else if (mode === 'spider') {
          if (!orbHit && pl.grounded && (freshPress || state.inputBuffer > 0)) {
            doSpiderTeleport(pl, nearObjs);
            if (pi === 0) state.jumps++;
            if (pi === state.players.length - 1) bufferConsumed = true;
          }
          pl.vy += P.CUBE_GRAV * pl.gravDir * dt;
          if (Math.abs(pl.vy) > 28) pl.vy = Math.sign(pl.vy) * 28;
        } else if (mode === 'swing') {
          if (!orbHit && freshPress) {
            pl.swingDir = -pl.swingDir;
            if (pi === 0) state.jumps++;
            state.events.push({ type: 'jump', x: pl.x, y: pl.y });
          }
          const acc = pl.mini ? P.MINI_SWING_ACCEL : P.SWING_ACCEL;
          const maxV = pl.mini ? P.MINI_SWING_MAX_VY : P.SWING_MAX_VY;
          pl.vy += acc * pl.swingDir * dt;
          if (pl.vy > maxV) pl.vy = maxV;
          if (pl.vy < -maxV) pl.vy = -maxV;
        }

        // 4. Integrate position
        pl.x += pl.vx * dt;
        pl.y += pl.vy * dt;
        pl.grounded = false;
        pl.onSlope = false;

        // 5. Boundary Floor & Ceiling collision
        if (pl.y <= state.floorY) {
          pl.y = state.floorY;
          if (pl.vy < 0) pl.vy = 0;
          if (pl.gravDir === 1) pl.grounded = true;
          pl.robotHoldTime = 0;
        }
        if (state.ceilingY !== null && pl.y + pl.size >= state.ceilingY) {
          pl.y = state.ceilingY - pl.size;
          if (pl.vy > 0) pl.vy = 0;
          if (pl.gravDir === -1) pl.grounded = true;
          pl.robotHoldTime = 0;
        }

        // 6. Object collisions (solid blocks, slopes, hazards, pads, portals, coins)
        const coreOff = pl.size * (1 - P.CORE_RATIO) * 0.5;
        const coreSz = pl.size * P.CORE_RATIO;

        for (let i = 0; i < nearObjs.length; i++) {
          const o = nearObjs[i];
          if (o.fake) continue;
          const t = o.t;
          const pos = resolveMovingPos(o, pl.x, state.levelTime);

          // Solid blocks & breakable blocks
          if (t === 'block' || t === 'slab' || t === 'breakable') {
            if (t === 'breakable' && state.broken.has(o._id)) continue;
            const w = o.w || 1, h = o.h || 1;
            const bTop = pos.y + h, bBot = pos.y;
            if (!aabbOverlap(pl.x + 0.04, pl.y, pl.size - 0.08, pl.size, pos.x, bBot, w, h)) continue;

            // Breakable blocks shatter cleanly when struck horizontally or upward
            if (t === 'breakable') {
              const cameFromTop = pl.lastY >= bTop - P.LAND_SNAP && pl.vy <= 0;
              if (!cameFromTop) {
                state.broken.add(o._id);
                state.events.push({ type: 'break', x: pos.x + w * 0.5, y: pos.y + h * 0.5 });
                continue;
              }
            }

            // Forgiving landing snap
            if (pl.gravDir === 1 && pl.lastY >= bTop - P.LAND_SNAP && pl.vy <= 2.5) {
              pl.y = bTop;
              pl.vy = 0;
              pl.grounded = true;
              pl.robotHoldTime = 0;
              continue;
            }
            if (pl.gravDir === -1 && pl.lastY + pl.size <= bBot + P.LAND_SNAP && pl.vy >= -2.5) {
              pl.y = bBot - pl.size;
              pl.vy = 0;
              pl.grounded = true;
              pl.robotHoldTime = 0;
              continue;
            }
            // Non-lethal ceiling/floor bonk for ship/ufo/ball/swing/wave slide
            if (mode === 'ship' || mode === 'ufo' || mode === 'ball' || mode === 'swing' || mode === 'spider') {
              if (pl.lastY >= bTop - P.LAND_SNAP) {
                pl.y = bTop; if (pl.vy < 0) pl.vy = 0;
                if (pl.gravDir === 1) pl.grounded = true;
                continue;
              }
              if (pl.lastY + pl.size <= bBot + P.LAND_SNAP) {
                pl.y = bBot - pl.size; if (pl.vy > 0) pl.vy = 0;
                if (pl.gravDir === -1) pl.grounded = true;
                continue;
              }
            }
            // Wave slides safely along horizontal block faces with D-block flag or crashes on walls
            if (mode === 'wave' && o.slide) {
              if (pl.lastY >= bTop - 0.5) { pl.y = bTop; pl.vy = 0; continue; }
              if (pl.lastY + pl.size <= bBot + 0.5) { pl.y = bBot - pl.size; pl.vy = 0; continue; }
            }
            // Inner crash core test (forgiving edge graze!)
            if (aabbOverlap(pl.x + coreOff, pl.y + coreOff, coreSz, coreSz, pos.x, bBot, w, h)) {
              kill(pl);
              if (state.status !== 'playing') return;
            }
          }
          // Slopes (45-deg ramps)
          else if (t === 'slope_up' || t === 'slope_down' || t === 'slope_up_ceil' || t === 'slope_down_ceil') {
            const w = o.w || 1, h = o.h || 1;
            const cx = pl.x + pl.size * 0.5;
            if (cx < pos.x - 0.1 || cx > pos.x + w + 0.1) continue;
            const frac = Math.max(0, Math.min(1, (cx - pos.x) / w));
            if (t === 'slope_up') {
              const surfY = pos.y + frac * h;
              if (pl.y <= surfY + 0.08 && pl.y >= pos.y - 0.5 && pl.lastY >= surfY - 0.75) {
                pl.y = surfY;
                pl.grounded = true;
                pl.onSlope = true;
                pl.slopeDir = 1;
                pl.vy = Math.max(pl.vy, pl.vx * (h / w) * 0.85);
              }
            } else if (t === 'slope_down') {
              const surfY = pos.y + (1 - frac) * h;
              if (pl.y <= surfY + 0.15 && pl.y >= pos.y - 0.45 && pl.lastY >= surfY - 0.7) {
                pl.y = surfY;
                pl.grounded = true;
                pl.onSlope = true;
                pl.slopeDir = -1;
                if (pl.vy < 0) pl.vy = 0;
              }
            } else if (t === 'slope_up_ceil') {
              const surfY = pos.y + (1 - frac) * h;
              if (pl.y + pl.size >= surfY - 0.08 && pl.y + pl.size <= pos.y + h + 0.5) {
                pl.y = surfY - pl.size;
                if (pl.vy > 0) pl.vy = 0;
                if (pl.gravDir === -1) pl.grounded = true;
              }
            } else if (t === 'slope_down_ceil') {
              const surfY = pos.y + frac * h;
              if (pl.y + pl.size >= surfY - 0.08 && pl.y + pl.size <= pos.y + h + 0.5) {
                pl.y = surfY - pl.size;
                if (pl.vy > 0) pl.vy = 0;
                if (pl.gravDir === -1) pl.grounded = true;
              }
            }
          }
          // Spikes (forgiving centered hitbox)
          else if (t === 'spike' || t === 'spike_down' || t === 'spike_small' || t === 'spike_small_down' || t === 'spike_left' || t === 'spike_right') {
            let hx, hy, hw, hh;
            if (t === 'spike')            { hx = pos.x + 0.37; hy = pos.y + 0.06; hw = 0.26; hh = 0.44; }
            else if (t === 'spike_down')  { hx = pos.x + 0.37; hy = pos.y + 0.50; hw = 0.26; hh = 0.44; }
            else if (t === 'spike_small') { hx = pos.x + 0.38; hy = pos.y + 0.04; hw = 0.24; hh = 0.22; }
            else if (t === 'spike_small_down') { hx = pos.x + 0.38; hy = pos.y + 0.74; hw = 0.24; hh = 0.22; }
            else if (t === 'spike_left')  { hx = pos.x + 0.06; hy = pos.y + 0.37; hw = 0.44; hh = 0.26; }
            else                          { hx = pos.x + 0.50; hy = pos.y + 0.37; hw = 0.44; hh = 0.26; }
            if (aabbOverlap(pl.x + 0.14 * pl.size, pl.y + 0.12 * pl.size, pl.size * 0.72, pl.size * 0.76, hx, hy, hw, hh)) {
              kill(pl);
              if (state.status !== 'playing') return;
            }
          }
          // Sawblades (circular hitbox)
          else if (t === 'saw') {
            const r = (o.r || 0.7) * 0.72;
            const pcx = pl.x + pl.size * 0.5, pcy = pl.y + pl.size * 0.5;
            const dx = pcx - pos.x, dy = pcy - pos.y;
            const dist = r + pl.size * 0.33;
            if (dx * dx + dy * dy < dist * dist) {
              kill(pl);
              if (state.status !== 'playing') return;
            }
          }
          // Pads (auto trigger once)
          else if (t.startsWith('pad_')) {
            const key = o._id + '_' + pi;
            if (state.triggered.has(key)) continue;
            const py = o.flip ? pos.y + 0.72 : pos.y;
            if (aabbOverlap(pl.x, pl.y, pl.size, pl.size, pos.x + 0.05, py, 0.9, 0.28)) {
              state.triggered.add(key);
              applyPad(o, pl, nearObjs);
            }
          }
          // Portals (once per portal/player or shared for mode/dual/speed/mirror)
          else if (t.startsWith('portal_') || t === 'grav_up' || t === 'grav_down' ||
                   t === 'mini' || t === 'normal_size' || t.startsWith('spd_') ||
                   t === 'mirror_on' || t === 'mirror_off' ||
                   t === 'dual_on' || t === 'dual_off' || t === 'tp_in') {
            const shared = t.startsWith('portal_') || t.startsWith('spd_') ||
                           t === 'mirror_on' || t === 'mirror_off' ||
                           t === 'dual_on' || t === 'dual_off';
            const key = shared ? o._id : (o._id + '_' + pi);
            if (state.triggered.has(key)) continue;
            const pw = o.w || 1.0, ph = o.h || 3.4;
            if (aabbOverlap(pl.x, pl.y, pl.size, pl.size, pos.x - 0.15, pos.y, pw + 0.3, ph)) {
              state.triggered.add(key);
              applyPortal(o, pl, pi === 0);
            }
          }
          // Secret Coins
          else if (t === 'coin') {
            const key = 'c_' + o._id;
            if (state.triggered.has(key)) continue;
            if (aabbOverlap(pl.x - 0.1, pl.y - 0.1, pl.size + 0.2, pl.size + 0.2, pos.x, pos.y, 1, 1)) {
              state.triggered.add(key);
              if (o.idx >= 0 && o.idx < 3) state.coinsRun[o.idx] = true;
              state.events.push({ type: 'coin', idx: o.idx || 0, x: pos.x + 0.5, y: pos.y + 0.5 });
            }
          }
        }

        // 7. Out of bounds safety
        if (pl.y < state.floorY - 3.5 || (state.ceilingY === null && pl.y > 26)) {
          if (state.noclip && !state.demoMode) {
            kill(pl);
            const maxY = state.ceilingY !== null ? state.ceilingY - pl.size : 20;
            pl.y = Math.max(state.floorY, Math.min(maxY, pl.y));
            pl.vy = 0;
          } else {
            kill(pl);
            return;
          }
        }

        // 8. Rotation / animation & Wave trail
        if (mode === 'cube') {
          if (pl.grounded) {
            const snap = Math.round(pl.rot / (Math.PI * 0.5)) * (Math.PI * 0.5);
            pl.rot += (snap - pl.rot) * Math.min(1, dt * 26);
          } else {
            pl.rot += 7.8 * g * dt;
          }
        } else if (mode === 'ship') {
          const target = Math.max(-0.55, Math.min(0.55, Math.atan2(pl.vy, pl.vx) * 0.85));
          pl.rot += (target - pl.rot) * Math.min(1, dt * 16);
        } else if (mode === 'ball') {
          pl.rot += (pl.vx * 1.15) * g * dt;
        } else if (mode === 'ufo') {
          pl.rot = Math.max(-0.28, Math.min(0.28, pl.vy * 0.022));
        } else if (mode === 'wave') {
          pl.rot = Math.atan2(pl.vy, pl.vx);
          const wx = pl.x + pl.size * 0.5, wy = pl.y + pl.size * 0.5;
          const pts = pl.wavePoints;
          if (!pts.length || Math.abs(wx - pts[pts.length - 1].x) > 0.14) {
            pts.push({ x: wx, y: wy });
            if (pts.length > 160) pts.shift();
          }
        } else if (mode === 'swing') {
          pl.rot = Math.max(-0.45, Math.min(0.45, pl.vy * 0.035));
        } else {
          pl.rot = 0;
        }
      }

      if (bufferConsumed) state.inputBuffer = 0;

      if (state.status === 'playing') {
        state.noclipTotalSteps++;
        if (state.noclipHitThisStep) state.noclipHitSteps++;
        state.noclipInHazard = state.noclipHitThisStep;
      }

      // Update progress & check victory
      const lead = state.players[0];
      state.pct = Math.max(0, Math.min(100, (lead.x / level.endX) * 100));
      if (lead.x >= level.endX) {
        state.pct = 100;
        state.status = 'victory';
        state.events.push({ type: 'victory', x: lead.x, y: lead.y });
      }
    }

    function noclipAccuracy() {
      if (state.noclipTotalSteps <= 0) return 100;
      return Math.max(0, Math.min(100, 100 * (1 - state.noclipHitSteps / state.noclipTotalSteps)));
    }

    function step(dt, held) {
      if (state.status !== 'playing') return;
      const maxDt = Math.min(dt, 0.05);
      state.accum += maxDt;
      const fresh = held && !state.prevHeld;
      if (fresh) state.inputBuffer = P.BUFFER_WINDOW;
      state.prevHeld = held;

      let firstSub = true;
      while (state.accum >= P.FIXED_DT && state.status === 'playing') {
        state.accum -= P.FIXED_DT;
        if (state.inputBuffer > 0) state.inputBuffer = Math.max(0, state.inputBuffer - P.FIXED_DT);
        stepSub(P.FIXED_DT, held, firstSub && fresh);
        firstSub = false;
      }

      // Record trail samples once per frame
      for (const pl of state.players) {
        if (!pl.alive) continue;
        pl.trail.push({ x: pl.x + pl.size * 0.5, y: pl.y + pl.size * 0.5, t: state.levelTime });
        if (pl.trail.length > 26) pl.trail.shift();
      }
    }

    function warpToPct(pct) {
      const targetX = Math.max(0, Math.min(level.endX - 6, (pct / 100) * level.endX));
      reset(false);
      // Reconstruct mode/speed/gravity/floor/ceiling/dual/mirror state up to targetX
      let mode = level.startMode || 'cube';
      let speed = level.startSpeed !== undefined ? level.startSpeed : 1;
      let grav = 1, mini = !!level.startMini, floorY = 0;
      let ceilY = BOUNDED_MODES[mode] ? (level.startCeil || P.DEFAULT_CEIL) : null;
      let mirror = 1;
      for (const o of objects) {
        if (o.x > targetX) continue;
        if (o.t.startsWith('portal_')) {
          mode = o.t.slice(7);
          if (o.floorY !== undefined) floorY = o.floorY;
          ceilY = BOUNDED_MODES[mode] ? (o.ceilingY !== undefined ? o.ceilingY : floorY + P.DEFAULT_CEIL) : null;
          state.triggered.add(o._id);
        } else if (o.t.startsWith('spd_')) {
          speed = parseInt(o.t.slice(4), 10) || 1;
          state.triggered.add(o._id);
        } else if (o.t === 'grav_up') { grav = -1; state.triggered.add(o._id + '_0'); }
        else if (o.t === 'grav_down') { grav = 1; state.triggered.add(o._id + '_0'); }
        else if (o.t === 'mini') { mini = true; state.triggered.add(o._id + '_0'); }
        else if (o.t === 'normal_size') { mini = false; state.triggered.add(o._id + '_0'); }
        else if (o.t === 'mirror_on') { mirror = -1; state.triggered.add(o._id); }
        else if (o.t === 'mirror_off') { mirror = 1; state.triggered.add(o._id); }
      }
      const p0 = state.players[0];
      p0.mode = mode;
      p0.vx = P.SPEEDS[speed];
      p0.gravDir = grav;
      p0.swingDir = grav;
      p0.mini = mini;
      p0.size = mini ? P.MINI_SIZE : P.NORMAL_SIZE;
      state.speedIdx = speed;
      state.floorY = floorY;
      state.ceilingY = ceilY;
      state.mirrorTarget = mirror;
      state.mirrorVal = mirror;
      const landY = BOUNDED_MODES[mode]
        ? (floorY + ((ceilY || 10) - floorY) * 0.5 - p0.size * 0.5)
        : (grav === 1 ? floorY + 0.5 : (ceilY || 10) - p0.size - 0.5);
      let safeX = targetX;
      const minScanX = Math.max(0, targetX - 14);
      for (let cx = targetX; cx >= minScanX; cx -= 1) {
        if (isPositionSafeForCheckpoint(cx, landY, p0.size)) {
          safeX = cx;
          break;
        }
      }
      p0.x = safeX;
      p0.y = landY;
      p0.lastY = landY;
      resetColorsToX(safeX);
      state.pct = (p0.x / level.endX) * 100;
      saveCheckpoint();
    }

    reset(false);
    return {
      state, step, stepSub, reset, saveCheckpoint, popCheckpoint, continueFromLife, warpToPct, resolveMovingPos, isPositionSafeForCheckpoint, noclipAccuracy, BOUNDED_MODES
    };
  }

  root.GDPhysics = { createEngine, resolveMovingPos, BOUNDED_MODES };
})(typeof window !== 'undefined' ? window : globalThis);