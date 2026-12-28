(function(root) {
  'use strict';

  const CORE = root.GDCore;
  const P = CORE.PHYS;

  function makeRng(seed) {
    let s = seed >>> 0;
    return function() {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Legal single-button autopilot evaluator used by BOTH Watch Demo & Node verify.mjs
  function createDemoController(level) {
    let lastTapX = -99;
    let lastUfoTapTime = -99;
    let lastSwingToggleTime = -99;
    return function evalInput(state) {
      const pl = state.players[0];
      if (!pl || !pl.alive) return false;
      const x = pl.x;
      const y = pl.y + pl.size * 0.5;
      const g = pl.gravDir;
      const t = state.levelTime;
      const guide = level.guide || [];

      // Highest-priority explicit dash/hold/tap commands
      for (let i = 0; i < guide.length; i++) {
        const cmd = guide[i];
        if (x < cmd.x0 - 0.1 || x > cmd.x1 + 0.15) continue;
        if (cmd.kind === 'hold') {
          return true;
        }
        if (cmd.kind === 'tap') {
          if (pl.dashing) return true;
          if (Math.abs(lastTapX - cmd.x0) > 0.25) {
            lastTapX = cmd.x0;
            return true;
          }
          // Hold slightly during tap window for cube/robot, release quickly for ball/spider/orb
          if (cmd.keepHeld && x < cmd.x1) return true;
          return false;
        }
        if (cmd.kind === 'orb') {
          if (x >= cmd.x0 && x <= cmd.x1) {
            if (Math.abs(lastTapX - cmd.x0) > 0.25) {
              lastTapX = cmd.x0;
              return true;
            }
            return !!cmd.dash;
          }
        }
      }

      // Continuous altitude control for flight/mid-air modes
      if (pl.mode === 'ship' || pl.mode === 'wave' || pl.mode === 'ufo' || pl.mode === 'swing') {
        let targetY = (state.floorY + (state.ceilingY !== null ? state.ceilingY : 10)) * 0.5;
        for (let i = 0; i < guide.length; i++) {
          const cmd = guide[i];
          if ((cmd.kind === 'fly' || cmd.kind === 'wave' || cmd.kind === 'ufo' || cmd.kind === 'swing') &&
              x >= cmd.x0 && x <= cmd.x1) {
            targetY = cmd.y;
            break;
          }
        }
        if (pl.mode === 'wave') {
          const err = (targetY - y) * g;
          return err > 0;
        }
        if (pl.mode === 'ship') {
          const predY = y + pl.vy * 0.16;
          return (targetY - predY) * g > -0.05;
        }
        if (pl.mode === 'ufo') {
          const below = (targetY - y) * g > 0.35;
          const falling = pl.vy * g < 1.2;
          if (below && falling && (t - lastUfoTapTime) > 0.14) {
            lastUfoTapTime = t;
            return true;
          }
          return false;
        }
        if (pl.mode === 'swing') {
          const predY = y + pl.vy * 0.22;
          const needDir = predY < targetY ? 1 : -1;
          if (pl.swingDir !== needDir && (t - lastSwingToggleTime) > 0.14) {
            lastSwingToggleTime = t;
            return true;
          }
          return false;
        }
      }

      // Reset tap latch once past
      if (x - lastTapX > 0.7) lastTapX = -99;
      return false;
    };
  }

  class LevelBuilder {
    constructor(meta) {
      this.meta = meta;
      this.rng = makeRng(meta.id * 9973 + 101);
      this.objects = [];
      this.guide = [];
      this.x = 12;
      this.speedIdx = 1;
      this.mode = 'cube';
      this.grav = 1;
      this.mini = false;
      this.dual = false;
      this.mirror = 1;
      this.floorY = 0;
      this.ceilY = 10;
      this.coinsPlaced = 0;
      this.coinSet = new Set();
      this.timeEst = 0;
      this.addHint(5, 3.2, meta.name.toUpperCase());
    }

    get vx() { return P.SPEEDS[this.speedIdx] || 10.39; }
    get sf() { return this.vx / 10.39; }

    add(obj) {
      this.objects.push(obj);
      return obj;
    }

    addBlock(x, y, w = 1, h = 1, extra = null) {
      const o = { t: 'block', x, y, w, h, s: this.meta.blockStyle };
      if (extra) Object.assign(o, extra);
      return this.add(o);
    }

    addSlab(x, y, w = 1, extra = null) {
      const o = { t: 'slab', x, y, w, h: 0.45, s: this.meta.blockStyle };
      if (extra) Object.assign(o, extra);
      return this.add(o);
    }

    addSpike(x, y, type = 'spike', extra = null) {
      const o = { t: type, x, y };
      if (extra) Object.assign(o, extra);
      return this.add(o);
    }

    addSaw(x, y, r = 0.75, extra = null) {
      const o = { t: 'saw', x, y, r };
      if (extra) Object.assign(o, extra);
      return this.add(o);
    }

    addHint(x, y, text) {
      this.add({ t: 'hint', x, y, text });
    }

    addColor(x, colors, dur = 0.5) {
      this.add({ t: 'color_trigger', x, colors, dur });
    }

    addArrow(x, y, angle = 0) {
      this.add({ t: 'arrow', x, y, angle });
    }

    addCoin(x, y, idx) {
      let i = idx;
      if (i === undefined || i < 0 || i >= 3 || this.coinSet.has(i)) {
        for (let k = 0; k < 3; k++) {
          if (!this.coinSet.has(k)) { i = k; break; }
        }
      }
      if (i === undefined || i >= 3 || this.coinSet.has(i)) return;
      this.coinSet.add(i);
      this.coinsPlaced = this.coinSet.size;
      this.add({ t: 'coin', x, y, idx: i });
    }

    advance(dx) {
      this.x += dx;
      this.timeEst += dx / this.vx;
    }

    setSpeed(idx) {
      if (this.speedIdx === idx) return;
      this.add({ t: 'spd_' + idx, x: this.x, y: this.floorY + 0.5, w: 1.0, h: 5.0 });
      this.speedIdx = idx;
      this.advance(4);
    }

    setMirror(on) {
      const tgt = on ? -1 : 1;
      if (this.mirror === tgt) return;
      this.add({ t: on ? 'mirror_on' : 'mirror_off', x: this.x, y: this.floorY, w: 1.0, h: 10 });
      this.mirror = tgt;
      this.advance(6);
    }

    setMini(mini) {
      if (this.mini === mini) return;
      this.add({ t: mini ? 'mini' : 'normal_size', x: this.x, y: this.floorY, w: 1.0, h: 10 });
      this.mini = mini;
      this.advance(3);
    }

    setPortal(mode, opts = {}) {
      const prevMode = this.mode;
      const floorY = opts.floorY !== undefined ? opts.floorY : 0;
      const ceilY = opts.ceilY !== undefined ? opts.ceilY : 10;
      this.floorY = floorY;
      this.ceilY = ceilY;
      if (opts.grav !== undefined) this.grav = opts.grav;
      if (opts.dual && !this.dual) {
        this.add({ t: 'dual_on', x: this.x, y: floorY, w: 1.0, h: ceilY - floorY, floorY, ceilingY: ceilY });
        this.dual = true;
      } else if (!opts.dual && this.dual && opts.dual !== undefined) {
        this.add({ t: 'dual_off', x: this.x, y: floorY, w: 1.0, h: ceilY - floorY, floorY, ceilingY: ceilY });
        this.dual = false;
      }
      this.add({
        t: 'portal_' + mode, x: this.x, y: floorY, w: 1.0, h: Math.max(4, ceilY - floorY),
        floorY, ceilingY: mode === 'cube' || mode === 'robot' ? (opts.openCeil ? undefined : (opts.ceilY !== undefined ? opts.ceilY : undefined)) : ceilY
      });
      this.mode = mode;
      // Give clean entry breathing room
      const breath = opts.breath !== undefined ? opts.breath : 5 * this.sf;
      if (opts.hint) this.addHint(this.x + 1.5, floorY + 5.2, opts.hint);
      if (mode === 'ship' || mode === 'wave' || mode === 'ufo' || mode === 'swing') {
        const mid = (floorY + ceilY) * 0.5;
        this.guide.push({
          kind: mode === 'ship' ? 'fly' : mode,
          x0: this.x - 0.5, x1: this.x + breath, y: mid,
          hard: mode !== 'ship' || this.speedIdx >= 2,
          label: 'PATH'
        });
      }
      this.advance(breath);
      if (prevMode !== mode && opts.colors) {
        this.addColor(this.x - breath + 0.5, opts.colors, 0.55);
      }
    }

    tap(x, dur = 0.25, keepHeld = false, meta = null) {
      this.guide.push({
        kind: 'tap',
        x0: x, x1: x + dur, keepHeld,
        hard: !!(meta && meta.hard),
        label: (meta && meta.label) || 'JUMP',
        y: (meta && meta.y !== undefined) ? meta.y : this.floorY
      });
    }

    // ---- CUBE / ROBOT SET-PIECES ----
    flat(len, deco = false) {
      if (deco) {
        for (let i = 0; i < len; i += 6) {
          this.add({ t: 'deco', x: this.x + i, y: this.floorY, kind: 'pillar' });
        }
      }
      this.advance(len);
    }

    // Ground spike hop (1, 2, or 3 spikes; supports small/fake/fade)
    spikeHop(count = 1, opts = {}) {
      const s = this.sf;
      const small = !!opts.small;
      const spikeType = small ? 'spike_small' : 'spike';
      const lead = (count === 1 ? 3.5 : count === 2 ? 3.2 : 2.9) * s;
      const startX = this.x;
      const spikeX = startX + lead;
      for (let i = 0; i < count; i++) {
        this.addSpike(spikeX + i, this.floorY, spikeType, opts.fade ? { fade: true } : null);
      }
      if (opts.fakeBefore) {
        this.addSpike(spikeX - 1, this.floorY, spikeType, { fake: true });
      }
      // Calibrated jump point (earlier for more spikes)
      const jOffset = (count === 1 ? 1.55 : count === 2 ? 1.25 : 0.85) * s;
      this.tap(spikeX - jOffset, 0.22, false, {
        hard: count >= 2 || !!opts.fade || !!opts.fakeBefore || this.speedIdx >= 2,
        label: count >= 3 ? 'TRIPLE JUMP!' : 'JUMP',
        y: this.floorY
      });
      if (opts.coinAbove) {
        this.addCoin(spikeX + (count - 1) * 0.5, this.floorY + (small ? 1.7 : 2.0), opts.coinIdx);
      }
      this.advance(lead + count + 3.6 * s);
    }

    // Classic jump onto raised block platform(s) and step down
    blockStep(height = 1, width = 3, opts = {}) {
      const s = this.sf;
      const h = this.mode === 'cube' ? Math.min(1.5, height) : height;
      const w = Math.max(width, 3.2 * Math.max(1, s * 0.8));
      const bx = this.x + 3.0 * s;
      if (opts.spikeBefore) {
        this.addSpike(bx - 1, this.floorY, 'spike');
      }
      this.addBlock(bx, this.floorY, w, h, opts.fade ? { fade: true } : null);
      if (opts.breakableAtEnd) {
        this.addBlock(bx + w - 1, this.floorY + h, 1, 2, { t: 'breakable' });
      }
      if (opts.coinTop) {
        this.addCoin(bx + w * 0.5 - 0.5, this.floorY + h + 0.8, opts.coinIdx);
      }
      this.tap(bx - 1.85 * s, 0.16, false, {
        hard: height >= 1.4 || !!opts.fade || !!opts.spikeBefore || !!opts.spikeOnTop,
        label: 'JUMP',
        y: this.floorY
      });
      if (opts.spikeOnTop && w >= 4.2) {
        this.addSpike(bx + Math.floor(w * 0.5), this.floorY + h, 'spike_small');
        this.tap(bx + Math.floor(w * 0.5) - 1.65 * s, 0.16, false, {
          hard: true,
          label: 'JUMP',
          y: this.floorY + h
        });
      }
      this.advance(3.0 * s + w + 3.2 * s);
    }

    // Ascending staircase of blocks
    stairs(steps = 3, opts = {}) {
      const s = this.sf;
      const w = 4.0 * s;
      const gap = 5.1 * s;
      const startX = this.x + 2.8 * s;
      let curX = startX;
      for (let i = 0; i < steps; i++) {
        const h = i + 1;
        this.addBlock(curX, this.floorY, w, h, opts.fade ? { fade: true } : null);
        this.tap(curX - 1.55 * s, 0.25, false, {
          hard: i >= 1 || steps >= 3 || !!opts.fade,
          label: 'JUMP',
          y: this.floorY + i
        });
        if (i === steps - 1 && opts.coinEnd) {
          this.addCoin(curX + w * 0.5 - 0.5, this.floorY + h + 0.9, opts.coinIdx);
        }
        curX += gap;
      }
      this.advance(curX - this.x + 3.2 * s);
    }

    // Yellow/Pink/Red jump pad vaulting over spikes
    padVault(color = 'y', spikes = 4, opts = {}) {
      const s = this.sf;
      const px = this.x + 1.5 * s;
      this.add({ t: 'pad_' + color, x: px, y: this.floorY });
      const spStart = px + 1.3;
      const count = color === 'p' ? 1 : color === 'r' ? Math.max(4, Math.min(5, spikes)) : Math.min(3, spikes);
      for (let i = 0; i < count; i++) {
        this.addSpike(spStart + i, this.floorY, 'spike');
      }
      if (opts.coinArc) {
        const peak = color === 'r' ? 4.2 : color === 'p' ? 1.8 : 3.2;
        this.addCoin(spStart + count * 0.5 - 0.5, this.floorY + peak, opts.coinIdx);
      }
      if (opts.hint) this.addHint(px, this.floorY + 3.8, opts.hint);
      const span = (color === 'r' ? 7.8 : color === 'p' ? 4.6 : 6.6) * s;
      this.advance(1.5 * s + span + 2.4 * s);
    }

    // Yellow/Pink/Red jump orb over spike pit
    orbHop(color = 'y', opts = {}) {
      const s = this.sf;
      const spStart = this.x + 1.6 * s;
      const spCount = Math.min(3, opts.spikes || 3);
      for (let i = 0; i < spCount; i++) {
        this.addSpike(spStart + i, this.floorY, 'spike');
      }
      const ox = spStart + (spCount - 1) * 0.5 - 0.35;
      const oy = this.floorY + (opts.oy !== undefined ? opts.oy : 1.7);
      this.add({ t: 'orb_' + color, x: ox, y: oy });
      this.tap(spStart - 1.45 * s, 0.14, false, { hard: true, label: 'JUMP', y: this.floorY });
      this.guide.push({ kind: 'orb', x0: ox - 0.2, x1: ox + 0.7, hard: true, label: 'TAP ORB!', y: oy + 0.5 });
      if (opts.coin) {
        this.addCoin(ox + 0.2, oy + 1.8, opts.coinIdx);
      }
      if (opts.hint) this.addHint(ox, oy + 2.5, opts.hint);
      this.advance(1.6 * s + spCount + 4.8 * s);
    }

    // Upside-down gravity flip section for Cube (with solid ceiling!)
    cubeInvertedRun(len, opts = {}) {
      const s = this.sf;
      const ceil = 7.5;
      const startX = this.x;
      this.addBlock(startX + 1.2, ceil, len + 8 * s, 2.5, { s: this.meta.blockStyle });
      this.add({ t: 'grav_up', x: startX + 0.5, y: this.floorY, w: 1.0, h: ceil });
      if (opts.hint) this.addHint(startX + 2, 4.0, opts.hint);
      let cx = startX + 6.5 * s;
      const endInner = startX + len - 4 * s;
      let count = 0;
      while (cx < endInner) {
        if (count % 3 === 1 && opts.withPads) {
          this.add({ t: 'pad_y', x: cx, y: ceil - 1.0, flip: true });
          this.addSpike(cx + 1.6, ceil - 1.0, 'spike_down');
          this.addSpike(cx + 2.6, ceil - 1.0, 'spike_down');
          cx += 7.5 * s;
        } else {
          this.addSpike(cx, ceil - 1.0, 'spike_down');
          if (opts.doubleSpikes && count % 2 === 0) {
            this.addSpike(cx + 1, ceil - 1.0, 'spike_down');
          }
          this.tap(cx - 1.5 * s, 0.2, false, { hard: true, label: 'CEIL JUMP', y: ceil - 1.0 });
          if (opts.coin && count === 1) {
            this.addCoin(cx, ceil - 2.3, opts.coinIdx);
          }
          cx += 8.2 * s;
        }
        count++;
      }
      const retX = startX + len + 1.0;
      this.add({ t: 'grav_down', x: retX, y: this.floorY, w: 1.0, h: ceil });
      this.advance(len + 9 * s);
    }

    // Robot variable-height pillar jump
    robotVault(height = 3.0, opts = {}) {
      const s = this.sf;
      const bx = this.x + 4.2 * s;
      const bw = 2.8 * Math.max(1, s * 0.7);
      this.addBlock(bx, this.floorY, bw, height);
      this.addSpike(bx - 1, this.floorY, 'spike_small');
      if (opts.coin) this.addCoin(bx + 0.6, this.floorY + height + 0.9, opts.coinIdx);
      if (opts.hint) this.addHint(bx - 1.5, this.floorY + height + 1.8, opts.hint);
      // Start holding earlier so Robot builds full variable jump height before reaching the wall!
      const holdStart = bx - 3.2 * s;
      const holdDurX = Math.max(2.6 * s, 0.32 * this.vx);
      this.guide.push({ kind: 'hold', x0: holdStart, x1: holdStart + holdDurX, hard: true, label: 'HOLD JUMP!', y: this.floorY });
      this.advance(4.2 * s + bw + 4.8 * s);
    }

    // Dash orb horizontal blast over spike field
    dashRun(dist = 9, opts = {}) {
      const s = this.sf;
      const ox = this.x + 3.6 * s;
      const oy = this.floorY + 1.45;
      const maxD = dist * s;
      this.add({ t: 'orb_d', x: ox, y: oy, maxDist: maxD + 1.2 });
      for (let i = 1; i < Math.floor(maxD); i++) {
        this.addSpike(ox + 0.6 + i, this.floorY, 'spike');
      }
      if (opts.coin) this.addCoin(ox + maxD * 0.5, oy + 0.3, opts.coinIdx);
      if (opts.hint) this.addHint(ox, oy + 2.4, opts.hint);
      this.tap(ox - 1.5 * s, 0.08, false, { hard: true, label: 'JUMP', y: this.floorY });
      this.guide.push({ kind: 'hold', x0: ox - 0.25, x1: ox + maxD, hard: true, label: 'HOLD DASH!', y: oy + 0.5 });
      this.advance(3.6 * s + maxD + 5.2 * s);
    }

    // Slope ride ramp
    slopeRun(width = 4, height = 2) {
      const s = this.sf;
      const sx = this.x + 1.5 * s;
      for (let i = 0; i < height; i++) {
        this.add({ t: 'slope_up', x: sx + i, y: this.floorY + i, w: 1, h: 1 });
        if (i > 0) this.addBlock(sx + i, this.floorY, 1, i);
      }
      this.addBlock(sx + height, this.floorY, width, height);
      for (let i = 0; i < height; i++) {
        const dy = height - 1 - i;
        this.add({ t: 'slope_down', x: sx + height + width + i, y: this.floorY + dy, w: 1, h: 1 });
        if (dy > 0) this.addBlock(sx + height + width + i, this.floorY, 1, dy);
      }
      this.advance(1.5 * s + height * 2 + width + 2.5 * s);
    }

    // Moving platform hop
    movingBridge(count = 2) {
      const s = this.sf;
      let cx = this.x + 3.2 * s;
      for (let i = 0; i < count; i++) {
        this.addBlock(cx, this.floorY - 1.5, 3.2 * s, 1.5, {
          move: { triggerX: cx - 8, dx: 0, dy: 1.5, dur: 0.3 }
        });
        this.addSpike(cx - 1.0, this.floorY, 'spike_small');
        if (this.mode === 'robot') {
          this.guide.push({ kind: 'hold', x0: cx - 2.1 * s, x1: cx - 2.1 * s + 1.4 * s, hard: true, label: 'HOLD!', y: this.floorY });
        } else {
          this.tap(cx - 1.75 * s, 0.2, false, { hard: true, label: 'JUMP', y: this.floorY });
        }
        cx += 7.2 * s;
      }
      this.advance(cx - this.x + 2.8 * s);
    }

    // Rainbow dark memory cue run
    memoryCueRun(hops = 4) {
      const s = this.sf;
      this.addColor(this.x, { bg: '#0c0824', ground: '#050212', line: '#ff4cf0', accent: '#3dfff0' }, 0.4);
      this.addHint(this.x + 2, 4.5, 'FOLLOW THE GLOW!');
      let cx = this.x + 3 * s;
      for (let i = 0; i < hops; i++) {
        this.addBlock(cx, this.floorY, 2.2, 1.0, { fade: true });
        this.addSpike(cx - 1.0, this.floorY, 'spike_small', { fade: true });
        this.addArrow(cx - 0.5, this.floorY + 2.2, -Math.PI * 0.25);
        this.tap(cx - 1.55 * s, 0.2, false, { hard: true, label: 'JUMP!', y: this.floorY });
        cx += 5.2 * s;
      }
      this.addColor(cx, this.meta.baseColors, 0.5);
      this.advance(cx - this.x + 2 * s);
    }

    // ---- SHIP CORRIDOR ----
    shipSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 10;
      const tight = opts.tight || 0; // 0..2.2 narrower gap
      const startX = this.x;
      const step = Math.max(8, 10.5 * s);
      const count = Math.max(2, Math.floor(len / step));
      let prevCenter = (floor + ceil) * 0.5;
      const useSaws = !!opts.saws;
      const useMonsters = !!opts.monsters;
      const coinIdx = opts.coinIdx;

      for (let i = 0; i < count; i++) {
        const ox = startX + (i + 0.5) * step;
        const wave = Math.sin(i * 1.15 + this.meta.id * 0.7);
        const gap = Math.max(3.8, (this.mini ? 4.5 : 5.4) - tight);
        const center = opts.dual
          ? (floor + ceil) * 0.5
          : Math.max(floor + gap * 0.5 + 1.0, Math.min(ceil - gap * 0.5 - 1.0, (floor + ceil) * 0.5 + wave * 1.65));
        const botH = Math.max(0.8, center - gap * 0.5 - floor);
        const topY = center + gap * 0.5;
        const topH = Math.max(0.8, ceil - topY);

        if (opts.dual) {
          this.addBlock(ox - 0.8, floor, 1.6, 1.35);
          this.addBlock(ox - 0.8, ceil - 1.35, 1.6, 1.35);
          if (i % 2 === 1) this.addSaw(ox, center, 0.72);
        } else if (useSaws && i % 2 === 1) {
          this.addSaw(ox, floor + botH * 0.55, Math.min(1.05, botH * 0.52));
          this.addSaw(ox, topY + topH * 0.45, Math.min(1.05, topH * 0.52));
        } else {
          this.addBlock(ox - 0.8, floor, 1.6, botH);
          this.addBlock(ox - 0.8, topY, 1.6, topH);
          if (useMonsters) {
            this.add({ t: 'monster', x: ox, y: topY - 0.1, flip: true });
          }
          if (opts.lasers && i % 2 === 0) {
            this.add({ t: 'laser_deco', x: ox + 3, y: center });
          }
        }
        if (opts.coin && i === Math.floor(count * 0.5)) {
          this.addCoin(ox - 0.5, center - 0.5, coinIdx);
        }
        if (opts.secretTunnel && i === count - 1) {
          this.addCoin(ox + 1.2, ceil - 1.4, coinIdx);
          this.addColor(ox, { bg: '#9e0a1a', ground: '#3b0209', line: '#ff4259' }, 0.35);
        }
        this.guide.push({
          kind: 'fly',
          x0: startX + i * step - 0.5,
          x1: startX + (i + 1) * step + 0.5,
          y: opts.dual ? (center + 2.3) : center,
          hard: tight >= 0.4 || !!opts.saws || !!opts.monsters || !!opts.dual || this.speedIdx >= 2,
          label: 'PATH'
        });
        prevCenter = center;
      }
      this.advance(count * step + 2 * s);
    }

    // ---- BALL SECTION ----
    ballSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 8.5;
      const startX = this.x;
      const step = Math.max(7.2, 8.8 * s);
      const count = Math.max(3, Math.floor(len / step));
      let onFloor = true;

      for (let i = 0; i < count; i++) {
        const bx = startX + i * step;
        const flipX = bx + step * 0.32;
        if (onFloor) {
          this.addSpike(bx + step * 0.62, floor, 'spike');
          this.addSpike(bx + step * 0.62 + 1, floor, 'spike');
          this.addArrow(flipX, floor + 1.3, -Math.PI * 0.5);
          this.tap(flipX, 0.14, false, { hard: true, label: 'FLIP ▲', y: floor });
          if (opts.coin && i === 1) this.addCoin(bx + step * 0.62, ceil - 1.4, opts.coinIdx);
        } else {
          this.addSpike(bx + step * 0.62, ceil - 1.0, 'spike_down');
          this.addSpike(bx + step * 0.62 + 1, ceil - 1.0, 'spike_down');
          this.addArrow(flipX, ceil - 1.3, Math.PI * 0.5);
          this.tap(flipX, 0.14, false, { hard: true, label: 'FLIP ▼', y: ceil - 1 });
          if (opts.coin && i === 1) this.addCoin(bx + step * 0.62, floor + 1.0, opts.coinIdx);
        }
        onFloor = !onFloor;
      }
      if (!onFloor) {
        this.tap(startX + count * step - 0.8, 0.14, false, { hard: true, label: 'FLIP ▼', y: ceil - 1 });
      }
      this.advance(count * step + 2 * s);
    }

    // ---- UFO SECTION ----
    ufoSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 10;
      const startX = this.x;
      const step = Math.max(8.5, 10.2 * s);
      const count = Math.max(2, Math.floor(len / step));
      for (let i = 0; i < count; i++) {
        const ox = startX + (i + 0.5) * step;
        const center = (floor + ceil) * 0.5 + (i % 2 === 0 ? 0.7 : -0.7);
        const gap = this.mini ? 4.8 : 5.7;
        const botH = Math.max(0.8, center - gap * 0.5 - floor);
        const topY = center + gap * 0.5;
        this.addBlock(ox - 0.6, floor, 1.2, botH);
        this.addBlock(ox - 0.6, topY, 1.2, Math.max(0.8, ceil - topY));
        if (opts.coin && i === Math.floor(count * 0.5)) this.addCoin(ox - 0.4, center - 0.4, opts.coinIdx);
        if (opts.lasers) this.add({ t: 'laser_deco', x: ox + 3, y: center });
        this.guide.push({
          kind: 'ufo',
          x0: startX + i * step - 0.5,
          x1: startX + (i + 1) * step + 0.5,
          y: center,
          hard: true,
          label: 'PATH'
        });
      }
      this.advance(count * step + 2 * s);
    }

    // ---- WAVE SECTION (45-deg corridors) ----
    waveSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 10;
      const startX = this.x;
      const step = Math.max(9.0, 10.8 * s);
      const count = Math.max(2, Math.floor(len / step));
      const mid = (floor + ceil) * 0.5;
      const amp = opts.dual ? 0 : 2.1;

      for (let i = 0; i < count; i++) {
        const ox = startX + (i + 0.5) * step;
        const target = mid + (i % 2 === 0 ? amp : -amp);
        if (opts.dual) {
          // Stay cleanly inside the upper/lower lanes while center diamond saws spin between the waves!
          this.addSaw(ox, mid, 0.9);
          this.add({ t: 'deco', x: ox - 1, y: floor, kind: 'beam' });
          this.guide.push({
            kind: 'wave',
            x0: startX + i * step - 0.5,
            x1: startX + (i + 1) * step + 0.5,
            y: mid + 2.85,
            hard: true,
            label: 'PATH'
          });
        } else {
          const diamY = i % 2 === 0 ? floor + 1.4 : ceil - 1.4;
          this.addSaw(ox, diamY, 1.15);
          this.add({ t: 'deco', x: ox - 1, y: floor, kind: 'beam' });
          this.guide.push({
            kind: 'wave',
            x0: startX + i * step - 0.5,
            x1: startX + (i + 1) * step + 0.5,
            y: target,
            hard: true,
            label: 'PATH'
          });
        }
        if (opts.coin && i === Math.floor(count * 0.5)) {
          this.addCoin(ox - 0.5, opts.dual ? mid + 2.4 : mid - 0.5, opts.coinIdx);
        }
      }
      this.advance(count * step + 2 * s);
    }

    // ---- SPIDER SECTION (Instant teleport corridors) ----
    spiderSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 8.0;
      const startX = this.x;
      const step = Math.max(6.8, 8.2 * s);
      const count = Math.max(3, Math.floor(len / step));
      let onFloor = true;

      for (let i = 0; i < count; i++) {
        const bx = startX + i * step;
        const zapX = bx + step * 0.35;
        if (onFloor) {
          this.addSpike(bx + step * 0.65, floor, 'spike');
          this.addSpike(bx + step * 0.65 + 1, floor, 'spike');
          this.add({ t: 'arrow', x: zapX, y: floor + 2.5, angle: -Math.PI * 0.5 });
          this.tap(zapX, 0.08, false, { hard: true, label: 'ZAP ▲', y: floor });
          if (opts.coin && i === 1) this.addCoin(bx + step * 0.65, ceil - 1.4, opts.coinIdx);
        } else {
          this.addSpike(bx + step * 0.65, ceil - 1.0, 'spike_down');
          this.addSpike(bx + step * 0.65 + 1, ceil - 1.0, 'spike_down');
          this.add({ t: 'arrow', x: zapX, y: ceil - 2.5, angle: Math.PI * 0.5 });
          this.tap(zapX, 0.08, false, { hard: true, label: 'ZAP ▼', y: ceil - 1 });
        }
        onFloor = !onFloor;
      }
      if (!onFloor) {
        this.tap(startX + count * step - 0.8, 0.08, false, { hard: true, label: 'ZAP ▼', y: ceil - 1 });
      }
      this.advance(count * step + 2 * s);
    }

    // ---- SWING SECTION ----
    swingSection(len, opts = {}) {
      const s = this.sf;
      const floor = opts.floorY !== undefined ? opts.floorY : 0;
      const ceil = opts.ceilY !== undefined ? opts.ceilY : 10;
      const startX = this.x;
      const step = Math.max(8.5, 10.2 * s);
      const count = Math.max(2, Math.floor(len / step));
      for (let i = 0; i < count; i++) {
        const ox = startX + (i + 0.5) * step;
        const center = (floor + ceil) * 0.5 + Math.sin(i * 1.2) * 1.5;
        const gap = this.mini ? 4.4 : 5.2;
        this.addSaw(ox, center - gap * 0.5 - 1.0, 1.0);
        this.addSaw(ox, center + gap * 0.5 + 1.0, 1.0);
        if (opts.coin && i === Math.floor(count * 0.5)) this.addCoin(ox - 0.4, center - 0.4, opts.coinIdx);
        this.guide.push({
          kind: 'swing',
          x0: startX + i * step - 0.5,
          x1: startX + (i + 1) * step + 0.5,
          y: center,
          hard: true,
          label: 'PATH'
        });
      }
      this.advance(count * step + 2 * s);
    }

    build() {
      // Smooth exit landing pad before finish wall
      this.advance(6);
      const endX = Math.round(this.x);
      // Ensure every official level always has exactly 3 distinct Secret Coins
      const fallbackPcts = [0.28, 0.56, 0.84];
      for (let k = 0; k < 3; k++) {
        if (!this.coinSet.has(k)) {
          const cx = Math.round(endX * fallbackPcts[k]);
          this.addCoin(cx, 3.5, k);
        }
      }
      return {
        id: this.meta.id,
        name: this.meta.name,
        difficulty: this.meta.difficulty,
        stars: this.meta.stars,
        orbs: this.meta.orbs,
        bpm: this.meta.bpm,
        bgStyle: this.meta.bgStyle,
        groundStyle: this.meta.groundStyle,
        blockStyle: this.meta.blockStyle,
        baseColors: Object.assign({}, this.meta.baseColors),
        startMode: 'cube',
        startSpeed: 1,
        startY: 0,
        endX,
        estDuration: Math.round(this.timeEst),
        objects: this.objects,
        guide: this.guide
      };
    }
  }

  // Build authentic full-length cube segment (~targetLen blocks)
  function cubeSeq(b, targetLen, opts) {
    opts = opts || {};
    const end = b.x + targetLen;
    let i = 0;
    while (b.x < end) {
      const mod = (i + b.meta.id) % 6;
      if (opts.dash && i === 2) {
        b.dashRun(8, { coin: opts.coin, coinIdx: opts.coinIdx, hint: opts.dashHint });
      } else if (opts.memory && i === 1) {
        b.memoryCueRun(4);
      } else if (opts.moving && i === 2) {
        b.movingBridge(2);
      } else if (opts.slopes && i === 3) {
        b.slopeRun(3, 2);
      } else if (mod === 0) {
        b.spikeHop(opts.triples && i % 2 === 0 ? 3 : opts.doubles ? 2 : 1, {
          small: opts.small && i % 2 === 1,
          fakeBefore: opts.fakes && i % 3 === 0,
          fade: opts.fade && i % 2 === 0,
          coinAbove: opts.coin && i === 1,
          coinIdx: opts.coinIdx
        });
      } else if (mod === 1) {
        b.blockStep(opts.tall ? 2 : 1, 3 + (i % 2), {
          spikeOnTop: opts.hard && i % 2 === 0,
          breakableAtEnd: opts.breakables && i === 1,
          fade: opts.fade && i % 3 === 0,
          coinTop: opts.coin && i === 3,
          coinIdx: opts.coinIdx
        });
      } else if (mod === 2 && opts.pads) {
        b.padVault(opts.pink && i % 2 === 0 ? 'p' : opts.red && i % 3 === 0 ? 'r' : 'y', opts.hard ? 4 : 3, {
          coinArc: opts.coin && i === 2,
          coinIdx: opts.coinIdx,
          hint: opts.padHint && i === 2 ? opts.padHint : undefined
        });
      } else if (mod === 3 && opts.orbs) {
        b.orbHop(opts.pink && i % 2 === 1 ? 'p' : opts.red && i % 3 === 0 ? 'r' : 'y', {
          spikes: opts.hard ? 4 : 3,
          coin: opts.coin && i === 3,
          coinIdx: opts.coinIdx,
          hint: opts.orbHint && i === 3 ? opts.orbHint : undefined
        });
      } else if (mod === 4) {
        b.stairs(opts.tall ? 3 : 2, { fade: opts.fade, coinEnd: opts.coin && i === 4, coinIdx: opts.coinIdx });
      } else {
        b.spikeHop(opts.doubles ? 2 : 1, { small: opts.small });
      }
      i++;
    }
  }

  // Exact official sequence builder for each of the 22 main levels (~78-96s full track!)
  function buildOfficialLevel(meta) {
    const b = new LevelBuilder(meta);
    const id = meta.id;

    if (id === 1) { // #1 Neon Genesis: C -> S -> C -> S (~89s)
      b.addHint(11, 3.8, 'SPACE / UP TO JUMP');
      cubeSeq(b, 265, { coin: false });
      b.setPortal('ship', { floorY: 0, ceilY: 10, hint: 'HOLD TO FLY UP', colors: { bg: '#2238c9', ground: '#0a1869' } });
      b.shipSection(175, { tight: 0 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#a822d4', ground: '#4a0c66' } });
      cubeSeq(b, 275, { doubles: true, tall: true, coin: true, coinIdx: 0 });
      b.addCoin(b.x - 42, 3.6, 1);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#155eff', ground: '#07227a' } });
      b.shipSection(175, { tight: 0.4, secretTunnel: true, coinIdx: 2 });
    }
    else if (id === 2) { // #2 Momentum: C -> S -> C (~84s)
      b.addHint(12, 3.8, 'YELLOW PADS AUTO-JUMP');
      cubeSeq(b, 290, { pads: true, padHint: 'AUTO BOUNCE!', coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#e62e9c', ground: '#630b46' } });
      b.shipSection(190, { tight: 0.2, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#ff7b1c', ground: '#782e00' } });
      cubeSeq(b, 350, { pads: true, doubles: true, tall: true, coin: true, coinIdx: 2 });
    }
    else if (id === 3) { // #3 Prism Pulse: C -> S -> C (~90s)
      b.addHint(12, 3.8, 'TAP ON GLOWING ORBS');
      cubeSeq(b, 300, { pads: true, orbs: true, orbHint: 'TAP IN MID-AIR!', coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0c8c7b', ground: '#044038' } });
      b.shipSection(210, { tight: 0.3, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#19bd4a', ground: '#075421' } });
      cubeSeq(b, 360, { pads: true, orbs: true, doubles: true, tall: true, coin: true, coinIdx: 2 });
    }
    else if (id === 4) { // #4 Inversion: C -> C(inv) -> C -> S -> C (~84s)
      cubeSeq(b, 210, { pads: true, orbs: true, coin: true, coinIdx: 0 });
      b.addColor(b.x, { bg: '#8a2be2', ground: '#38096b', line: '#e0aaff' }, 0.5);
      b.cubeInvertedRun(175, { hint: 'GRAVITY FLIPPED!', coin: true, coinIdx: 1 });
      b.addColor(b.x, meta.baseColors, 0.5);
      cubeSeq(b, 120, { pads: true, doubles: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#d9530c', ground: '#5c1e00' } });
      b.shipSection(175, { tight: 0.4, coin: true, coinIdx: 2 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 145, { pads: true, orbs: true, doubles: true });
    }
    else if (id === 5) { // #5 Midnight Grid: C -> S -> C -> C(dark) -> C (~86s)
      cubeSeq(b, 240, { pads: true, orbs: true, doubles: true, coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#12468a', ground: '#051a38' } });
      b.shipSection(190, { tight: 0.5, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#0c152e', ground: '#040814', line: '#4de8ff' } });
      cubeSeq(b, 210, { pads: true, orbs: true, doubles: true, tall: true });
      b.cubeInvertedRun(115, { withPads: true, coin: true, coinIdx: 2 });
      b.addColor(b.x, meta.baseColors, 0.6);
      cubeSeq(b, 110, { pads: true, orbs: true, doubles: true });
    }
    else if (id === 6) { // #6 Crimson Drift: C -> S -> C(inv+pads) -> C (~83s)
      cubeSeq(b, 240, { pads: true, orbs: true, doubles: true, hard: true, coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#ff3b5c', ground: '#63091a' } });
      b.shipSection(185, { tight: 0.7, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#21134a', ground: '#0d0624', line: '#ff70c8' } });
      b.cubeInvertedRun(195, { withPads: true, doubleSpikes: true, coin: true, coinIdx: 2 });
      b.addColor(b.x, meta.baseColors, 0.5);
      cubeSeq(b, 195, { pads: true, orbs: true, doubles: true, tall: true, hard: true });
    }
    else if (id === 7) { // #7 Skyline Hop: C -> S -> C -> S -> C (~89s)
      cubeSeq(b, 220, { pads: true, orbs: true, doubles: true, tall: true, coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#136d9e', ground: '#052b45' } });
      b.shipSection(160, { tight: 0.7, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#0c9c6c', ground: '#04422c' } });
      cubeSeq(b, 170, { pads: true, orbs: true, triples: true, doubles: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#249ec7', ground: '#0b4459' } });
      b.shipSection(150, { tight: 0.8, coin: true, coinIdx: 2 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      b.cubeInvertedRun(110, { withPads: true });
      cubeSeq(b, 75, { pads: true, doubles: true });
    }
    else if (id === 8) { // #8 Mirror Shift: Mirror Portals & Triple Spikes (~95s)
      cubeSeq(b, 160, { pads: true, orbs: true, triples: true, doubles: true, coin: true, coinIdx: 0 });
      b.addHint(b.x, 4.5, 'MIRROR PORTAL!');
      b.setMirror(true);
      cubeSeq(b, 150, { pads: true, orbs: true, triples: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#73168a', ground: '#30063d' } });
      b.shipSection(140, { tight: 0.8, coin: true, coinIdx: 1 });
      b.setMirror(false);
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 160, { pads: true, orbs: true, triples: true, tall: true });
      b.setMirror(true);
      b.cubeInvertedRun(130, { withPads: true, coin: true, coinIdx: 2 });
      b.setMirror(false);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#cc2975', ground: '#590b30' } });
      b.shipSection(150, { tight: 0.85 });
    }
    else if (id === 9) { // #9 Orbital Spin: Ball mode showcase (~82s)
      cubeSeq(b, 165, { pads: true, orbs: true, triples: true, fakes: true, coin: true, coinIdx: 0 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, hint: 'TAP TO FLIP GRAVITY!', colors: { bg: '#5a22b5', ground: '#240b52' } });
      b.ballSection(180, { coin: true, coinIdx: 1 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#a822d4', ground: '#4a0c66' } });
      b.shipSection(140, { tight: 0.85 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 100, { pads: true, orbs: true });
      b.setMirror(true);
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#3e1a9e', ground: '#180747' } });
      b.ballSection(130, { coin: true, coinIdx: 2 });
      b.setMirror(false);
      b.ballSection(105, {});
    }
    else if (id === 10) { // #10 Hyperstep: C -> B -> S -> C -> S -> C -> B -> S (~84s)
      cubeSeq(b, 130, { pads: true, orbs: true, doubles: true, fakes: true });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#0a529e', ground: '#04224a' } });
      b.ballSection(110, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0c78d4', ground: '#053566' } });
      b.shipSection(110, { tight: 0.85, coin: true, coinIdx: 0 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#0d8da8', ground: '#053b4a' } });
      cubeSeq(b, 110, { pads: true, orbs: true, small: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#1668e6', ground: '#082966' } });
      b.shipSection(105, { tight: 0.9, coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 90, { pads: true, orbs: true, coin: true, coinIdx: 2 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#0c40a8', ground: '#051a4f' } });
      b.ballSection(100, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(85, { tight: 0.9 });
    }
    else if (id === 11) { // #11 Sawtooth Rush: Sawblades & Mini portals (~95s)
      cubeSeq(b, 145, { pads: true, orbs: true, doubles: true, small: true });
      b.setMirror(true);
      cubeSeq(b, 85, { pads: true, small: true });
      b.setMirror(false);
      b.addHint(b.x, 4.5, 'MINI SIZE!');
      b.setMini(true);
      cubeSeq(b, 110, { pads: true, orbs: true, small: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#b82514', ground: '#4d0d06' } });
      b.shipSection(145, { saws: true, tight: 0.7, coin: true, coinIdx: 0 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#d65e14', ground: '#5e2304' } });
      b.ballSection(110, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(130, { saws: true, tight: 0.85, coin: true, coinIdx: 1 });
      b.setMini(false);
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#9e1928', ground: '#450710' } });
      cubeSeq(b, 130, { pads: true, orbs: true, small: true, hard: true, coin: true, coinIdx: 2 });
      b.setMini(true);
      cubeSeq(b, 95, { pads: true, orbs: true, small: true });
    }
    else if (id === 12) { // #12 Starlight Run: UFO + Pink Pads/Orbs (~86s)
      cubeSeq(b, 125, { pads: true, orbs: true, pink: true, doubles: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0e7858', ground: '#043829' } });
      b.shipSection(115, { saws: true, tight: 0.8 });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, hint: 'TAP FOR MID-AIR HOPS!', colors: { bg: '#15a170', ground: '#074a34' } });
      b.ufoSection(120, { coin: true, coinIdx: 0 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#218c6e', ground: '#094030' } });
      cubeSeq(b, 100, { pads: true, orbs: true, pink: true });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#147a8a', ground: '#063740' } });
      b.ballSection(110, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(105, { saws: true, tight: 0.9, coin: true, coinIdx: 1 });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#0f9e52', ground: '#054222' } });
      b.ufoSection(110, {});
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 95, { pads: true, orbs: true, pink: true, coin: true, coinIdx: 2 });
    }
    else if (id === 13) { // #13 Volt Circuit: Breakable blocks & rapid transitions (~88s)
      b.addHint(12, 3.8, 'BREAKABLE WALLS!');
      cubeSeq(b, 125, { pads: true, orbs: true, breakables: true, doubles: true, coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#1754b8', ground: '#072252' } });
      b.shipSection(110, { saws: true, tight: 0.85, coin: true, coinIdx: 1 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#2c3ec9', ground: '#101961' } });
      b.ballSection(110, {});
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 100, { pads: true, orbs: true, pink: true, breakables: true });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#0c75c4', ground: '#043259' } });
      b.ufoSection(110, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#2173e6', ground: '#0d2e73' } });
      b.shipSection(110, { saws: true, tight: 0.9 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: meta.baseColors });
      b.ballSection(115, { coin: true, coinIdx: 2 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 100, { pads: true, orbs: true, doubles: true });
    }
    else if (id === 14) { // #14 Shadow Fang (DEMON): Fake/fading + monster jaws (~90s)
      cubeSeq(b, 125, { pads: true, orbs: true, fakes: true, fade: true, hard: true, coin: true, coinIdx: 0 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#630c18', ground: '#260308' } });
      b.shipSection(125, { monsters: true, tight: 1.05 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#3b0812', ground: '#170206' } });
      cubeSeq(b, 110, { pads: true, orbs: true, fakes: true, fade: true, triples: true });
      b.setMini(true);
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#5e0c21', ground: '#24030c' } });
      b.ballSection(110, {});
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.ufoSection(115, { coin: true, coinIdx: 1 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#780c1e', ground: '#30030b' } });
      b.shipSection(125, { monsters: true, saws: true, tight: 1.0 });
      b.setMini(false);
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 95, { pads: true, orbs: true, fakes: true, fade: true });
      b.setMini(true);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#8a0f24', ground: '#33040c' } });
      b.shipSection(110, { monsters: true, tight: 1.0, coin: true, coinIdx: 2 });
    }
    else if (id === 15) { // #15 Overdrive: 2x & 3x Speed Portals! (~84s)
      cubeSeq(b, 100, { pads: true, orbs: true, pink: true });
      b.addHint(b.x, 4.5, '2x SPEED!');
      b.setSpeed(2);
      cubeSeq(b, 115, { pads: true, orbs: true, doubles: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0c3e8f', ground: '#041942' } });
      b.shipSection(140, { saws: true, tight: 0.9 });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#1559ad', ground: '#072754' } });
      b.ufoSection(135, { coin: true, coinIdx: 0 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 125, { pads: true, orbs: true, coin: true, coinIdx: 1 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#1f459e', ground: '#091b47' } });
      b.ballSection(125, {});
      b.addHint(b.x, 4.5, '3x SPEED!!');
      b.setSpeed(3);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0c2378', ground: '#040d33' } });
      b.shipSection(155, { saws: true, tight: 0.9 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#1766c9', ground: '#062859' } });
      cubeSeq(b, 125, { pads: true, orbs: true, coin: true, coinIdx: 2 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(130, { tight: 0.95 });
    }
    else if (id === 16) { // #16 Twin Prism: Slopes, Dual Portals, 0.5x Speed (~92s)
      cubeSeq(b, 120, { pads: true, orbs: true, slopes: true });
      b.setSpeed(2);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0c6878', ground: '#043038' } });
      b.shipSection(140, { saws: true, tight: 0.85 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#0e7880', ground: '#053a42' } });
      b.ballSection(125, { coin: true, coinIdx: 0 });
      b.addHint(b.x, 4.8, 'DUAL MODE!');
      b.setPortal('ship', { floorY: 0, ceilY: 10, dual: true, colors: { bg: '#138a7c', ground: '#06403a' } });
      b.shipSection(150, { dual: true, tight: 0.7 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, dual: true, colors: { bg: '#0b706b', ground: '#043331' } });
      b.ballSection(130, { coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, dual: false, colors: meta.baseColors });
      b.setSpeed(1);
      cubeSeq(b, 120, { slopes: true, pads: true, orbs: true });
      b.setSpeed(2);
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#117094', ground: '#053145' } });
      b.ufoSection(130, {});
      b.setSpeed(0);
      b.addHint(b.x, 4.5, '0.5x SLOW!');
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0a5e6b', ground: '#032930' } });
      b.shipSection(110, { saws: true, tight: 0.8, coin: true, coinIdx: 2 });
    }
    else if (id === 17) { // #17 Diamond Wave: Wave & Dual Wave (~90s)
      cubeSeq(b, 110, { pads: true, orbs: true, slopes: true });
      b.setPortal('wave', { floorY: 0, ceilY: 10, hint: 'HOLD = UP, RELEASE = DOWN', colors: { bg: '#1550b8', ground: '#082259' } });
      b.waveSection(165, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#0e69a8', ground: '#042e4d' } });
      b.shipSection(110, { tight: 0.6 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#1f42c4', ground: '#0c1c5c' } });
      b.ballSection(105, {});
      b.setPortal('wave', { floorY: 0, ceilY: 10, dual: true, hint: 'DUAL WAVE!', colors: { bg: '#1a68d6', ground: '#092c63' } });
      b.waveSection(145, { dual: true, coin: true, coinIdx: 0 });
      b.setPortal('cube', { floorY: 0, openCeil: true, dual: false, colors: meta.baseColors });
      cubeSeq(b, 95, { pads: true, orbs: true });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#0e78b5', ground: '#043657' } });
      b.ufoSection(105, { coin: true, coinIdx: 1 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(95, { coin: true, coinIdx: 2 });
    }
    else if (id === 18) { // #18 Abyssal Neon (DEMON): dark liminal neon (~92s)
      cubeSeq(b, 110, { pads: true, orbs: true, breakables: true, fade: true });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#112244', ground: '#070f21', line: '#40f0ff' } });
      b.shipSection(120, { monsters: true, saws: true, tight: 0.95 });
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#181840', ground: '#09091f', line: '#ff52d9' } });
      b.ufoSection(110, {});
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#0e2845', ground: '#051221', line: '#38e8ff' } });
      b.waveSection(120, { coin: true, coinIdx: 0 });
      b.setMini(true);
      b.waveSection(95, {});
      b.setMini(false);
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#1f163b', ground: '#0d091c', line: '#ff80e5' } });
      b.ballSection(110, {});
      b.setSpeed(2);
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 120, { pads: true, orbs: true, breakables: true, coin: true, coinIdx: 1 });
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#16284d', ground: '#081226' } });
      b.shipSection(120, { monsters: true, tight: 1.0 });
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#0b1e3d', ground: '#040c1c', line: '#52f2ff' } });
      b.waveSection(120, { coin: true, coinIdx: 2 });
    }
    else if (id === 19) { // #19 Chroma Forge: Robot, Moving Blocks, Rainbow Memory (~92s)
      cubeSeq(b, 95, { pads: true, orbs: true });
      b.setPortal('robot', { floorY: 0, openCeil: true, hint: 'HOLD FOR HIGHER JUMP!', colors: { bg: '#f07418', ground: '#6e2c00' } });
      b.robotVault(2.4);
      b.robotVault(3.4, { coin: true, coinIdx: 0 });
      b.movingBridge(3);
      b.robotVault(2.8);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#d43b8c', ground: '#5e0c39' } });
      b.shipSection(120, { saws: true, tight: 0.7 });
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#1a9e52', ground: '#074521' } });
      b.waveSection(120, { coin: true, coinIdx: 1 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      b.memoryCueRun(6);
      b.setSpeed(2);
      b.setPortal('robot', { floorY: 0, openCeil: true, colors: { bg: '#ff521c', ground: '#6e1900' } });
      b.robotVault(3.0);
      b.movingBridge(3);
      b.setPortal('ufo', { floorY: 0, ceilY: 10, colors: { bg: '#21a6d4', ground: '#084863' } });
      b.ufoSection(110, { coin: true, coinIdx: 2 });
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#8c3be8', ground: '#371166' } });
      b.ballSection(125, {});
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: meta.baseColors });
      b.shipSection(120, { tight: 0.75 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#ff961c', ground: '#753d00' } });
      cubeSeq(b, 120, { pads: true, orbs: true, moving: true });
    }
    else if (id === 20) { // #20 Core Meltdown (DEMON): 3x Wave, Teleports, Laser Boss Chase (~94s)
      cubeSeq(b, 105, { pads: true, orbs: true, doubles: true, moving: true });
      b.setSpeed(3);
      b.addHint(b.x, 4.5, '3x WAVE!');
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#0c3b2c', ground: '#041a13', line: '#4aff96' } });
      b.waveSection(150, { coin: true, coinIdx: 0 });
      b.setSpeed(2);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#17382e', ground: '#081a14', line: '#ff4f5e' } });
      b.shipSection(140, { lasers: true, monsters: true, tight: 0.95 });
      b.setPortal('robot', { floorY: 0, openCeil: true, colors: { bg: '#0e4736', ground: '#041f17' } });
      b.robotVault(3.1);
      b.movingBridge(3);
      b.robotVault(2.6);
      b.setPortal('ball', { floorY: 0, ceilY: 8.5, colors: { bg: '#1d4d3e', ground: '#08211a' } });
      b.ballSection(125, {});
      b.setPortal('ufo', { floorY: 0, ceilY: 10, hint: 'LASER CHASE!', colors: { bg: '#3b0e18', ground: '#1a0409', line: '#ff4f5e' } });
      b.ufoSection(140, { lasers: true, coin: true, coinIdx: 1 });
      b.setSpeed(3);
      b.setPortal('wave', { floorY: 0, ceilY: 10, dual: true, colors: { bg: '#0e4234', ground: '#041c16', line: '#52ffb8' } });
      b.waveSection(155, { dual: true, coin: true, coinIdx: 2 });
      b.setSpeed(2);
      b.setPortal('ship', { floorY: 0, ceilY: 10, dual: false, colors: meta.baseColors });
      b.shipSection(125, { saws: true, lasers: true, tight: 0.9 });
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 100, { pads: true, orbs: true, red: true });
    }
    else if (id === 21) { // #21 Magma Vault: Spider teleport & Dash orbs (~90s)
      cubeSeq(b, 110, { pads: true, orbs: true, red: true, dash: true, dashHint: 'HOLD DASH ORB!' });
      b.setPortal('spider', { floorY: 0, ceilY: 8.0, hint: 'INSTANT TELEPORT!', colors: { bg: '#b8280c', ground: '#4a0d02', line: '#ffb84d' } });
      b.spiderSection(145, { coin: true, coinIdx: 0 });
      b.setPortal('robot', { floorY: 0, openCeil: true, colors: { bg: '#cc3b0c', ground: '#541502' } });
      b.robotVault(2.8);
      b.dashRun(9, { coin: true, coinIdx: 1 });
      b.robotVault(3.2);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#8f1d09', ground: '#380901' } });
      b.shipSection(130, { saws: true, tight: 0.85 });
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#d44c13', ground: '#591c04' } });
      b.waveSection(130, {});
      b.setMini(true);
      b.setPortal('spider', { floorY: 0, ceilY: 8.0, colors: { bg: '#a81e0a', ground: '#3d0902' } });
      b.spiderSection(125, { coin: true, coinIdx: 2 });
      b.setMini(false);
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: meta.baseColors });
      cubeSeq(b, 130, { pads: true, orbs: true, red: true, dash: true });
    }
    else { // #22 Final Velocity (Finale!) Swingcopter, Spider, 4x Dash! (~92s)
      b.addHint(6, 4.2, '3... 2... 1... DASH!');
      cubeSeq(b, 110, { pads: true, orbs: true, red: true, dash: true, dashHint: 'HOLD TO DASH!' });
      b.setPortal('swing', { floorY: 0, ceilY: 10, hint: 'TAP TO FLIP THRUST!', colors: { bg: '#1e3570', ground: '#0b1636', line: '#42f2ff' } });
      b.swingSection(150, { coin: true, coinIdx: 0 });
      b.setPortal('spider', { floorY: 0, ceilY: 8.0, colors: { bg: '#261e6e', ground: '#0d0930', line: '#ff70e0' } });
      b.spiderSection(130, {});
      b.setSpeed(2);
      b.setPortal('ship', { floorY: 0, ceilY: 10, colors: { bg: '#15548f', ground: '#062442' } });
      b.shipSection(135, { saws: true, lasers: true, tight: 0.85 });
      b.setPortal('wave', { floorY: 0, ceilY: 10, colors: { bg: '#0c6978', ground: '#032f38' } });
      b.waveSection(140, { coin: true, coinIdx: 1 });
      b.setPortal('robot', { floorY: 0, openCeil: true, colors: { bg: '#28368f', ground: '#0d1342' } });
      b.robotVault(2.9);
      b.dashRun(9, { coin: true, coinIdx: 2 });
      b.setPortal('swing', { floorY: 0, ceilY: 10, colors: { bg: '#1c2b66', ground: '#080e29', line: '#ffe047' } });
      b.swingSection(130, {});
      b.setSpeed(4);
      b.addHint(b.x, 4.8, '4x QUADRUPLE DASH!!');
      b.setPortal('cube', { floorY: 0, openCeil: true, colors: { bg: '#2b165e', ground: '#100629', line: '#ffde3d' } });
      b.dashRun(11, {});
      cubeSeq(b, 145, { pads: true, orbs: true, red: true });
    }

    return b.build();
  }

  const _cache = {};
  function getLevel(id) {
    if (_cache[id]) return _cache[id];
    const meta = CORE.LEVEL_META.find(m => m.id === id) || CORE.LEVEL_META[0];
    const lvl = buildOfficialLevel(meta);
    _cache[id] = lvl;
    return lvl;
  }

  function getAllLevels() {
    return CORE.LEVEL_META.map(m => getLevel(m.id));
  }

  root.GDLevels = { getLevel, getAllLevels, createDemoController, LevelBuilder };
})(typeof window !== 'undefined' ? window : globalThis);