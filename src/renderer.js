(function(root) {
  'use strict';

  const CORE = root.GDCore;
  const PHYS_MOD = root.GDPhysics;

  // Shared vector renderer for all 8 playable icon forms (used in gameplay + Icon Kit!)
  function drawIcon(ctx, mode, styleIdx, c1, c2, glow, sz, animT, extra) {
    extra = extra || {};
    const hs = sz * 0.5;
    ctx.save();
    if (glow) {
      ctx.shadowColor = c2 || c1;
      ctx.shadowBlur = Math.max(4, sz * 0.24);
    }

    if (mode === 'cube') {
      ctx.fillStyle = c1;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.5, sz * 0.08);
      ctx.beginPath();
      ctx.rect(-hs, -hs, sz, sz);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      const st = (styleIdx || 0) % 12;
      ctx.fillStyle = c2;
      if (st === 0) { // Classic GD face
        ctx.fillRect(-hs * 0.62, -hs * 0.52, sz * 0.24, sz * 0.24);
        ctx.fillRect(hs * 0.14, -hs * 0.52, sz * 0.24, sz * 0.24);
        ctx.fillRect(-hs * 0.64, hs * 0.14, sz * 0.64, sz * 0.20);
        ctx.strokeRect(-hs * 0.62, -hs * 0.52, sz * 0.24, sz * 0.24);
        ctx.strokeRect(hs * 0.14, -hs * 0.52, sz * 0.24, sz * 0.24);
        ctx.strokeRect(-hs * 0.64, hs * 0.14, sz * 0.64, sz * 0.20);
      } else if (st === 1) { // Inner square
        ctx.fillRect(-hs * 0.55, -hs * 0.55, sz * 0.55, sz * 0.55);
        ctx.strokeRect(-hs * 0.55, -hs * 0.55, sz * 0.55, sz * 0.55);
        ctx.fillStyle = '#000';
        ctx.fillRect(-hs * 0.22, -hs * 0.22, sz * 0.22, sz * 0.22);
      } else if (st === 2) { // Determined angry eyes
        ctx.beginPath(); ctx.moveTo(-hs * 0.7, -hs * 0.45); ctx.lineTo(-hs * 0.12, -hs * 0.18); ctx.lineTo(-hs * 0.62, -hs * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(hs * 0.7, -hs * 0.45); ctx.lineTo(hs * 0.12, -hs * 0.18); ctx.lineTo(hs * 0.62, -hs * 0.08); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillRect(-hs * 0.58, hs * 0.2, sz * 0.58, sz * 0.18);
      } else if (st === 3) { // Crosshair core
        ctx.fillRect(-hs, -hs * 0.18, sz, sz * 0.18);
        ctx.fillRect(-hs * 0.18, -hs, sz * 0.18, sz);
        ctx.beginPath(); ctx.arc(0, 0, hs * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (st === 4) { // Diamond frame
        ctx.beginPath(); ctx.moveTo(0, -hs * 0.78); ctx.lineTo(hs * 0.78, 0); ctx.lineTo(0, hs * 0.78); ctx.lineTo(-hs * 0.78, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c1;
        ctx.beginPath(); ctx.arc(0, 0, hs * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (st === 5) { // Visor bot
        ctx.fillStyle = '#0c1836';
        ctx.fillRect(-hs * 0.74, -hs * 0.42, sz * 0.74, sz * 0.36);
        ctx.fillStyle = c2;
        ctx.fillRect(-hs * 0.58, -hs * 0.30, sz * 0.2, sz * 0.14);
        ctx.fillRect(hs * 0.18, -hs * 0.30, sz * 0.2, sz * 0.14);
        ctx.fillRect(-hs * 0.5, hs * 0.22, sz * 0.5, sz * 0.14);
      } else if (st === 6) { // Corner bevels
        ctx.fillRect(-hs, -hs, sz * 0.35, sz * 0.35);
        ctx.fillRect(hs - sz * 0.35, -hs, sz * 0.35, sz * 0.35);
        ctx.fillRect(-hs, hs - sz * 0.35, sz * 0.35, sz * 0.35);
        ctx.fillRect(hs - sz * 0.35, hs - sz * 0.35, sz * 0.35, sz * 0.35);
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, 0, hs * 0.26, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (st === 7) { // Star emblem
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? hs * 0.72 : hs * 0.32;
          const a = i * Math.PI / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (st === 8) { // Stripes
        ctx.fillRect(-hs, -hs * 0.65, sz, sz * 0.16);
        ctx.fillRect(-hs, -hs * 0.08, sz, sz * 0.16);
        ctx.fillRect(-hs, hs * 0.49, sz, sz * 0.16);
      } else if (st === 9) { // Ninja band
        ctx.fillStyle = '#000';
        ctx.fillRect(-hs, -hs * 0.48, sz, sz * 0.36);
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.arc(-hs * 0.34, -hs * 0.3, sz * 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(hs * 0.34, -hs * 0.3, sz * 0.1, 0, Math.PI * 2); ctx.fill();
      } else if (st === 10) { // Demon grin
        ctx.fillStyle = '#000';
        ctx.beginPath(); ctx.moveTo(-hs * 0.65, hs * 0.12); ctx.lineTo(hs * 0.65, hs * 0.12); ctx.lineTo(hs * 0.45, hs * 0.6); ctx.lineTo(-hs * 0.45, hs * 0.6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.moveTo(-hs * 0.62, -hs * 0.55); ctx.lineTo(-hs * 0.14, -hs * 0.16); ctx.lineTo(-hs * 0.58, -hs * 0.12); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(hs * 0.62, -hs * 0.55); ctx.lineTo(hs * 0.14, -hs * 0.16); ctx.lineTo(hs * 0.58, -hs * 0.12); ctx.closePath(); ctx.fill();
      } else { // Crown / Champion
        ctx.beginPath();
        ctx.moveTo(-hs * 0.68, hs * 0.38); ctx.lineTo(-hs * 0.68, -hs * 0.36);
        ctx.lineTo(-hs * 0.25, -hs * 0.02); ctx.lineTo(0, -hs * 0.56);
        ctx.lineTo(hs * 0.25, -hs * 0.02); ctx.lineTo(hs * 0.68, -hs * 0.36);
        ctx.lineTo(hs * 0.68, hs * 0.38); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
    }
    else if (mode === 'ship') {
      // Thruster flame
      const fl = 0.55 + Math.sin((animT || 0) * 42) * 0.25;
      ctx.fillStyle = extra.held ? '#ffe64d' : '#ff8c2e';
      ctx.beginPath();
      ctx.moveTo(-hs * 0.85, -hs * 0.08);
      ctx.lineTo(-hs * (1.25 + fl * 0.45), hs * 0.12);
      ctx.lineTo(-hs * 0.85, hs * 0.32);
      ctx.closePath(); ctx.fill();
      // Tiny rider cube on top
      ctx.fillStyle = c1;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.2, sz * 0.06);
      ctx.fillRect(-hs * 0.32, -hs * 0.62, sz * 0.32, sz * 0.32);
      ctx.strokeRect(-hs * 0.32, -hs * 0.62, sz * 0.32, sz * 0.32);
      // Hull variants
      const st = (styleIdx || 0) % 6;
      ctx.fillStyle = c2;
      ctx.beginPath();
      if (st === 1) { // Shark
        ctx.moveTo(-hs * 0.9, hs * 0.02); ctx.lineTo(-hs * 0.3, -hs * 0.24);
        ctx.lineTo(hs * 0.98, hs * 0.12); ctx.lineTo(hs * 0.25, hs * 0.52);
        ctx.lineTo(-hs * 0.9, hs * 0.42);
      } else if (st === 2) { // Sleek jet
        ctx.moveTo(-hs, hs * 0.18); ctx.lineTo(hs * 0.1, -hs * 0.18);
        ctx.lineTo(hs * 1.05, hs * 0.15); ctx.lineTo(hs * 0.15, hs * 0.55);
        ctx.lineTo(-hs * 0.8, hs * 0.52);
      } else { // Classic GD rocket
        ctx.moveTo(-hs * 0.88, -hs * 0.04); ctx.lineTo(-hs * 0.42, -hs * 0.04);
        ctx.lineTo(hs * 0.15, -hs * 0.22); ctx.lineTo(hs * 0.98, hs * 0.14);
        ctx.lineTo(hs * 0.55, hs * 0.5); ctx.lineTo(-hs * 0.72, hs * 0.5);
        ctx.lineTo(-hs * 0.94, hs * 0.28);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(hs * 0.28, hs * 0.15, hs * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    else if (mode === 'ball') {
      const spikes = 8 + ((styleIdx || 0) % 3) * 2;
      ctx.fillStyle = c1;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.3, sz * 0.065);
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? hs * 0.98 : hs * 0.66;
        const a = (i * Math.PI) / spikes;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(0, 0, hs * 0.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c1;
      ctx.beginPath(); ctx.arc(0, 0, hs * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    else if (mode === 'ufo') {
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.3, sz * 0.065);
      // Glass dome
      ctx.fillStyle = 'rgba(200,248,255,0.88)';
      ctx.beginPath(); ctx.arc(0, -hs * 0.06, hs * 0.56, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Tiny rider inside
      ctx.fillStyle = c1;
      ctx.fillRect(-hs * 0.22, -hs * 0.42, sz * 0.22, sz * 0.18);
      ctx.strokeRect(-hs * 0.22, -hs * 0.42, sz * 0.22, sz * 0.18);
      // Saucer disc
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.ellipse(0, hs * 0.18, hs * 0.98, hs * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = c1;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.arc(i * hs * 0.48, hs * 0.2, hs * 0.11, 0, Math.PI * 2); ctx.fill();
      }
    }
    else if (mode === 'wave') {
      ctx.fillStyle = c1;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.4, sz * 0.07);
      ctx.beginPath();
      ctx.moveTo(hs * 0.95, 0);
      ctx.lineTo(-hs * 0.78, -hs * 0.62);
      ctx.lineTo(-hs * 0.42, 0);
      ctx.lineTo(-hs * 0.78, hs * 0.62);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = c2;
      ctx.beginPath();
      ctx.moveTo(hs * 0.52, 0);
      ctx.lineTo(-hs * 0.35, -hs * 0.28);
      ctx.lineTo(-hs * 0.35, hs * 0.28);
      ctx.closePath(); ctx.fill();
    }
    else if (mode === 'robot') {
      const legSwing = Math.sin((animT || 0) * 18) * (extra.grounded ? hs * 0.28 : hs * 0.08);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.3, sz * 0.065);
      // Legs
      ctx.fillStyle = c2;
      ctx.fillRect(-hs * 0.45 + legSwing, hs * 0.28, sz * 0.22, sz * 0.32);
      ctx.strokeRect(-hs * 0.45 + legSwing, hs * 0.28, sz * 0.22, sz * 0.32);
      ctx.fillRect(hs * 0.05 - legSwing, hs * 0.28, sz * 0.22, sz * 0.32);
      ctx.strokeRect(hs * 0.05 - legSwing, hs * 0.28, sz * 0.22, sz * 0.32);
      // Jetpack thruster flame when rising
      if (extra.holding) {
        ctx.fillStyle = '#ffeb4d';
        ctx.beginPath(); ctx.moveTo(-hs * 0.65, hs * 0.15); ctx.lineTo(-hs * 0.85, hs * 0.78); ctx.lineTo(-hs * 0.42, hs * 0.15); ctx.closePath(); ctx.fill();
      }
      // Body & visor head
      ctx.fillStyle = c1;
      ctx.fillRect(-hs * 0.65, -hs * 0.68, sz * 0.65, sz * 0.56);
      ctx.strokeRect(-hs * 0.65, -hs * 0.68, sz * 0.65, sz * 0.56);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#0a142e';
      ctx.fillRect(-hs * 0.46, -hs * 0.48, sz * 0.46, sz * 0.22);
      ctx.fillStyle = c2;
      ctx.fillRect(-hs * 0.32, -hs * 0.42, sz * 0.14, sz * 0.11);
      ctx.fillRect(hs * 0.10, -hs * 0.42, sz * 0.14, sz * 0.11);
      // Antenna
      ctx.beginPath(); ctx.moveTo(0, -hs * 0.68); ctx.lineTo(0, -hs * 0.96); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -hs * 0.96, hs * 0.12, 0, Math.PI * 2); ctx.fill();
    }
    else if (mode === 'spider') {
      const sOff = Math.sin((animT || 0) * 22) * hs * 0.16;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.5, sz * 0.08);
      // 4 legs
      ctx.fillStyle = c2;
      for (const side of [-1, 1]) {
        for (const front of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * hs * 0.35, hs * 0.12);
          ctx.lineTo(side * hs * (0.78 + front * 0.12), hs * 0.35 + front * sOff);
          ctx.lineTo(side * hs * (0.95 + front * 0.08), hs * 0.85);
          ctx.stroke();
        }
      }
      // Armored chassis
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(-hs * 0.72, hs * 0.36); ctx.lineTo(-hs * 0.56, -hs * 0.52);
      ctx.lineTo(hs * 0.56, -hs * 0.52); ctx.lineTo(hs * 0.72, hs * 0.36);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(-hs * 0.2, -hs * 0.12, hs * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(hs * 0.24, -hs * 0.12, hs * 0.16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    else if (mode === 'swing') {
      // Twin direction exhaust flames
      const dir = extra.swingDir || 1;
      ctx.fillStyle = dir === 1 ? '#52f2ff' : '#ff9f1a';
      const ty = dir === 1 ? -hs * 0.72 : hs * 0.72;
      ctx.beginPath();
      ctx.moveTo(-hs * 0.65, ty * 0.6);
      ctx.lineTo(-hs * 1.15, ty);
      ctx.lineTo(-hs * 0.42, ty * 0.3);
      ctx.closePath(); ctx.fill();
      // Main rounded sphere-ship body
      ctx.fillStyle = c1;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = Math.max(1.4, sz * 0.07);
      ctx.beginPath(); ctx.arc(0, 0, hs * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Top/bottom thruster fins
      ctx.fillStyle = c2;
      ctx.fillRect(-hs * 0.92, -hs * 0.58, sz * 0.26, sz * 0.24);
      ctx.strokeRect(-hs * 0.92, -hs * 0.58, sz * 0.26, sz * 0.24);
      ctx.fillRect(-hs * 0.92, hs * 0.34, sz * 0.26, sz * 0.24);
      ctx.strokeRect(-hs * 0.92, hs * 0.34, sz * 0.26, sz * 0.24);
      ctx.shadowBlur = 0;
      // Cockpit window
      ctx.fillStyle = '#0a142e';
      ctx.beginPath(); ctx.arc(hs * 0.18, 0, hs * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = c2;
      ctx.beginPath(); ctx.arc(hs * 0.22, -hs * 0.04, hs * 0.16, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }

  function createRenderer(canvas) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let w = 1280, h = 720, dpr = 1;
    let camY = 4.2;
    let shakeTime = 0;
    let particles = [];
    let shockwaves = [];
    let menuIcons = [];
    let menuScroll = 0;
    let menuBgIdx = 0;
    let lastScaleOpts = { lowDetail: false, resScale: 1 };

    function resize(scaleOpts) {
      if (scaleOpts) {
        if (scaleOpts.lowDetail !== undefined) lastScaleOpts.lowDetail = !!scaleOpts.lowDetail;
        if (scaleOpts.resScale !== undefined) lastScaleOpts.resScale = scaleOpts.resScale;
      }
      const baseDpr = lastScaleOpts.lowDetail ? 1 : Math.min(root.devicePixelRatio || 1, 2);
      const scale = Math.max(0.25, Math.min(1, Number(lastScaleOpts.resScale) || 1));
      dpr = Math.max(0.5, baseDpr * scale);
      const vv = root.visualViewport;
      w = Math.round((vv && vv.width) ? vv.width : (root.innerWidth || 1280));
      h = Math.round((vv && vv.height) ? vv.height : (root.innerHeight || 720));
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBurst(x, y, color, count, speed, life, sz, lowDetail) {
      const n = lowDetail ? Math.max(4, Math.round(count * 0.35)) : count;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: life * (0.65 + Math.random() * 0.6), maxLife: life,
          color, size: sz * (0.6 + Math.random() * 0.7), grav: -22
        });
      }
      const cap = lowDetail ? 60 : 260;
      if (particles.length > cap) particles.splice(0, particles.length - cap);
    }

    function spawnShockwave(x, y, color, maxR, dur) {
      shockwaves.push({ x, y, color, maxR, life: dur, maxLife: dur });
    }

    function handleEvents(events, kit, lowDetail) {
      if (!events || !events.length) return;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type === 'crash') {
          shakeTime = 0.22;
          spawnBurst(ev.x, ev.y, kit.c1, 26, 13, 0.55, 0.22, lowDetail);
          spawnBurst(ev.x, ev.y, kit.c2, 16, 10, 0.45, 0.16, lowDetail);
          spawnShockwave(ev.x, ev.y, '#ffffff', 3.4, 0.28);
        } else if (ev.type === 'orb') {
          spawnBurst(ev.x, ev.y, '#ffe64d', 10, 7, 0.28, 0.14, lowDetail);
          spawnShockwave(ev.x, ev.y, '#fff5a0', 1.8, 0.20);
        } else if (ev.type === 'pad') {
          spawnBurst(ev.x, ev.y, '#ffd43b', 9, 6, 0.28, 0.12, lowDetail);
        } else if (ev.type === 'portal') {
          spawnBurst(ev.x + 0.5, ev.y + 3, '#75f6ff', 12, 8, 0.32, 0.14, lowDetail);
        } else if (ev.type === 'break') {
          spawnBurst(ev.x, ev.y, '#8fa8d8', 12, 10, 0.4, 0.2, lowDetail);
        } else if (ev.type === 'coin') {
          spawnBurst(ev.x, ev.y, '#ffd43b', 20, 9, 0.5, 0.18, lowDetail);
          spawnShockwave(ev.x, ev.y, '#ffe866', 2.4, 0.3);
        } else if (ev.type === 'victory') {
          spawnBurst(ev.x, ev.y + 1, '#52ff38', 42, 14, 0.85, 0.22, lowDetail);
          spawnBurst(ev.x, ev.y + 1, '#ffe63b', 36, 13, 0.85, 0.2, lowDetail);
          spawnShockwave(ev.x, ev.y + 1, '#82ff4a', 5.0, 0.45);
        } else if (ev.type === 'cp') {
          spawnShockwave(ev.x + 0.5, ev.y + 0.5, '#42ff88', 2.2, 0.28);
        } else if (ev.type === 'life_continue') {
          shakeTime = 0;
          spawnBurst(ev.x + 0.5, ev.y + 0.5, '#3dfff0', 18, 9, 0.45, 0.16, lowDetail);
          spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffd43b', 12, 7, 0.38, 0.14, lowDetail);
          spawnShockwave(ev.x + 0.5, ev.y + 0.5, '#3dfff0', 3.6, 0.36);
        }
      }
    }

    function updateVfx(dt, state, lowDetail) {
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.grav * dt;
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        shockwaves[i].life -= dt;
        if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
      }
      // Ground slide sparks
      if (!lowDetail && state && state.status === 'playing') {
        for (const pl of state.players) {
          if (pl.grounded && Math.random() < 0.45) {
            particles.push({
              x: pl.x + 0.1,
              y: pl.gravDir === 1 ? pl.y + 0.05 : pl.y + pl.size - 0.05,
              vx: -2.5 - Math.random() * 2.5,
              vy: (1.5 + Math.random() * 3.0) * pl.gravDir,
              life: 0.18, maxLife: 0.18, color: '#fff', size: 0.1, grav: -12 * pl.gravDir
            });
          }
        }
      }
    }

    function drawBackground(colors, scrollX, bgStyle, pulse, floorScreenY, ppm, lowDetail) {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, colors.bg);
      grad.addColorStop(1, colors.ground);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      if (lowDetail) return;

      // Parallax geometric motif
      const px = -(scrollX * 0.16 * ppm) % 220;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 2;
      const st = bgStyle % 5;
      for (let x = px - 220; x < w + 220; x += 220) {
        if (st === 0) { // Classic big checkerboard squares
          ctx.fillRect(x + 10, floorScreenY - 190, 175, 175);
          ctx.fillRect(x + 110, floorScreenY - 360, 130, 130);
        } else if (st === 1) { // Diagonal stripes / chevrons
          ctx.beginPath();
          ctx.moveTo(x, floorScreenY); ctx.lineTo(x + 95, floorScreenY - 260);
          ctx.lineTo(x + 145, floorScreenY - 260); ctx.lineTo(x + 50, floorScreenY);
          ctx.closePath(); ctx.fill();
        } else if (st === 2) { // City skyline silhouettes
          ctx.fillRect(x + 8, floorScreenY - 160, 56, 160);
          ctx.fillRect(x + 74, floorScreenY - 245, 72, 245);
          ctx.fillRect(x + 156, floorScreenY - 120, 54, 120);
        } else if (st === 3) { // Floating diamonds & hex vibe
          ctx.beginPath(); ctx.moveTo(x + 110, floorScreenY - 250);
          ctx.lineTo(x + 185, floorScreenY - 175); ctx.lineTo(x + 110, floorScreenY - 100);
          ctx.lineTo(x + 35, floorScreenY - 175); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else { // Tech rings (steady radius, no beat strobe)
          ctx.beginPath(); ctx.arc(x + 110, floorScreenY - 180, 68, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(x + 110, floorScreenY - 180, 38, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawFloorAndCeiling(colors, scrollX, floorY, ceilingY, toScreenY, ppm, gStyle) {
      const fy = Math.round(toScreenY(floorY));
      const gGrad = ctx.createLinearGradient(0, fy, 0, h);
      gGrad.addColorStop(0, colors.ground);
      gGrad.addColorStop(1, '#020611');
      ctx.fillStyle = gGrad;
      ctx.fillRect(0, fy, w, h - fy + 4);

      // Ground tile grid
      const tile = ppm * 1.6;
      const off = -(scrollX * ppm) % tile;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      for (let x = off - tile; x < w + tile; x += tile) {
        ctx.strokeRect(x, fy, tile, tile);
        if (gStyle % 2 === 1) {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fillRect(x + 6, fy + 6, tile - 12, tile - 12);
        }
      }
      // Bright glowing floor horizon line
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, fy - 2, w, 4);
      ctx.fillStyle = colors.line;
      ctx.fillRect(0, fy + 2, w, 3);

      // Ceiling bar for bounded modes
      if (ceilingY !== null) {
        const cy = Math.round(toScreenY(ceilingY));
        const cGrad = ctx.createLinearGradient(0, 0, 0, cy);
        cGrad.addColorStop(0, '#020611');
        cGrad.addColorStop(1, colors.ground);
        ctx.fillStyle = cGrad;
        ctx.fillRect(0, -4, w, cy + 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        for (let x = off - tile; x < w + tile; x += tile) {
          ctx.strokeRect(x, cy - tile, tile, tile);
        }
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, cy - 2, w, 4);
        ctx.fillStyle = colors.line;
        ctx.fillRect(0, cy - 5, w, 3);
      }
    }

    function drawSpike(sx, sy, sz, type, fadeAlpha, isFake) {
      ctx.save();
      ctx.globalAlpha = isFake ? 0.55 : fadeAlpha;
      ctx.beginPath();
      if (type === 'spike') {
        ctx.moveTo(sx, sy); ctx.lineTo(sx + sz * 0.5, sy - sz); ctx.lineTo(sx + sz, sy);
      } else if (type === 'spike_down') {
        ctx.moveTo(sx, sy - sz); ctx.lineTo(sx + sz * 0.5, sy); ctx.lineTo(sx + sz, sy - sz);
      } else if (type === 'spike_small') {
        ctx.moveTo(sx + sz * 0.12, sy); ctx.lineTo(sx + sz * 0.5, sy - sz * 0.52); ctx.lineTo(sx + sz * 0.88, sy);
      } else if (type === 'spike_small_down') {
        ctx.moveTo(sx + sz * 0.12, sy - sz); ctx.lineTo(sx + sz * 0.5, sy - sz * 0.48); ctx.lineTo(sx + sz * 0.88, sy - sz);
      } else if (type === 'spike_left') {
        ctx.moveTo(sx + sz, sy); ctx.lineTo(sx, sy - sz * 0.5); ctx.lineTo(sx + sz, sy - sz);
      } else {
        ctx.moveTo(sx, sy); ctx.lineTo(sx + sz, sy - sz * 0.5); ctx.lineTo(sx, sy - sz);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(sx, sy - sz, sx, sy);
      g.addColorStop(0, isFake ? '#3a3a4d' : '#141422');
      g.addColorStop(1, '#040408');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, sz * 0.055);
      ctx.strokeStyle = isFake ? 'rgba(255,255,255,0.45)' : '#fff';
      ctx.stroke();
      ctx.restore();
    }

    function drawPortal(sx, sy, pw, ph, o, t) {
      const cx = sx + pw * 0.5, cy = sy - ph * 0.5;
      let col = '#4de8ff', label = '';
      if (o.t === 'portal_cube') { col = '#52ff38'; label = 'CUBE'; }
      else if (o.t === 'portal_ship') { col = '#ff4cf0'; label = 'SHIP'; }
      else if (o.t === 'portal_ball') { col = '#ff8c2e'; label = 'BALL'; }
      else if (o.t === 'portal_ufo')  { col = '#ffaa1c'; label = 'UFO'; }
      else if (o.t === 'portal_wave') { col = '#3de6ff'; label = 'WAVE'; }
      else if (o.t === 'portal_robot'){ col = '#f5f5f5'; label = 'BOT'; }
      else if (o.t === 'portal_spider'){ col = '#b24bff'; label = 'SPD'; }
      else if (o.t === 'portal_swing'){ col = '#ffe03b'; label = 'SWG'; }
      else if (o.t === 'grav_up')     { col = '#ffe63b'; label = '▲'; }
      else if (o.t === 'grav_down')   { col = '#38c8ff'; label = '▼'; }
      else if (o.t === 'mini')        { col = '#ff5cc8'; label = 'MINI'; }
      else if (o.t === 'normal_size') { col = '#52ff38'; label = 'NORM'; }
      else if (o.t === 'mirror_on')   { col = '#ff7722'; label = '◀'; }
      else if (o.t === 'mirror_off')  { col = '#38b6ff'; label = '▶'; }
      else if (o.t === 'dual_on')     { col = '#ffaa00'; label = '2x'; }
      else if (o.t === 'dual_off')    { col = '#2278ff'; label = '1x'; }
      else if (o.t.startsWith('spd_')) {
        const s = o.t.slice(4);
        const sCols = { '0': '#38a8ff', '1': '#52ff38', '2': '#ffe63b', '3': '#ff5cc8', '4': '#ff3b52' };
        const sLbls = { '0': '0.5×', '1': '1×', '2': '2×', '3': '3×', '4': '4×' };
        col = sCols[s] || '#fff'; label = sLbls[s] || '';
      } else if (o.t === 'tp_in') { col = '#3de6ff'; label = 'TP'; }

      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 14;
      const rx = Math.max(10, pw * 0.44);
      const ry = Math.max(24, ph * 0.46);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, ry);
      grad.addColorStop(0, 'rgba(255,255,255,0.65)');
      grad.addColorStop(0.55, col);
      grad.addColorStop(1, 'rgba(0,0,0,0.0)');
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.42;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.35, ry * 1.02, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx * (0.72 + Math.sin(t * 8) * 0.08), ry * 0.85, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
      if (label) {
        ctx.font = `900 ${Math.max(10, Math.round(pw * 0.28))}px Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#000';
        ctx.fillText(label, cx, cy + 1);
        ctx.fillStyle = '#fff';
        ctx.fillText(label, cx, cy);
      }
      ctx.restore();
    }

    function drawOrb(sx, sy, sz, type, t) {
      const cx = sx + sz * 0.5, cy = sy - sz * 0.5;
      const map = {
        orb_y: '#ffe63b', orb_p: '#ff66df', orb_r: '#ff3b52',
        orb_b: '#38e6ff', orb_g: '#4aff66', orb_k: '#222836',
        orb_d: '#4aff96', orb_sp: '#b84dff'
      };
      const col = map[type] || '#ffe63b';
      const pulse = 1 + Math.sin(t * 10) * 0.09;
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 12;
      // Outer dashed ring
      ctx.strokeStyle = type === 'orb_k' ? '#fff' : col;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(cx, cy, sz * 0.48 * pulse, 0, Math.PI * 2); ctx.stroke();
      // Core
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(cx, cy, sz * 0.30, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (type === 'orb_d') {
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.moveTo(cx + sz * 0.28, cy);
        ctx.lineTo(cx - sz * 0.14, cy - sz * 0.18);
        ctx.lineTo(cx - sz * 0.04, cy);
        ctx.lineTo(cx - sz * 0.14, cy + sz * 0.18);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    function drawPad(sx, sy, sz, type, flip) {
      const map = {
        pad_y: '#ffe63b', pad_p: '#ff66df', pad_r: '#ff3b52',
        pad_b: '#38e6ff', pad_sp: '#b84dff'
      };
      const col = map[type] || '#ffe63b';
      const py = flip ? sy - sz : sy;
      ctx.save();
      ctx.shadowColor = col;
      ctx.shadowBlur = 10;
      ctx.fillStyle = col;
      ctx.beginPath();
      if (flip) {
        ctx.ellipse(sx + sz * 0.5, py + 3, sz * 0.44, sz * 0.19, 0, 0, Math.PI);
      } else {
        ctx.ellipse(sx + sz * 0.5, py - 3, sz * 0.44, sz * 0.19, 0, Math.PI, 0);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    function renderGame(engine, kit, opts) {
      opts = opts || {};
      const st = engine.state;
      const lvl = st.level;
      const p0 = st.players[0];
      const lockCam = !!opts.lockCamera;
      const lowDetail = !!opts.lowDetail;
      const basePpmH = lockCam ? (h / 12.2) : (h / 11.4);
      const basePpmW = w / 13.5;
      const ppm = Math.max(22, Math.min(lockCam ? 64 : 68, basePpmH, basePpmW));
      const isPortrait = h > w * 1.12;
      const playerAnchorX = w * (w < 600 ? 0.20 : 0.28);
      const camX = p0.x - playerAnchorX / ppm;

      if (lockCam) {
        camY = st.ceilingY !== null
          ? (st.floorY + st.ceilingY) * 0.5 - 0.3
          : (st.floorY || 0) + 4.3;
      } else {
        // Smooth vertical camera follow with deadzone for normal ground jumps
        const targetCamY = st.ceilingY !== null
          ? (st.floorY + st.ceilingY) * 0.5 - 0.5
          : (p0.y <= 3.2 ? 3.8 : Math.min(9.5, 3.8 + (p0.y - 3.2) * 0.72));
        camY += (targetCamY - camY) * 0.11;
      }

      const toSX = (wx) => (wx - camX) * ppm;
      const toSY = (wy) => (isPortrait ? h * 0.54 : h * 0.56) - (wy - camY) * ppm;

      const shakeX = (!lockCam && shakeTime > 0) ? (Math.random() - 0.5) * 14 * (shakeTime / 0.22) : 0;
      const shakeY = (!lockCam && shakeTime > 0) ? (Math.random() - 0.5) * 14 * (shakeTime / 0.22) : 0;
      const beatLen = 60 / (lvl.bpm || 130);
      const beatPhase = (st.levelTime % beatLen) / beatLen;
      const pulse = Math.pow(1 - beatPhase, 3);

      ctx.save();
      drawBackground(st.colors.cur, p0.x, lvl.bgStyle || 0, pulse, toSY(st.floorY), ppm, lowDetail);

      // Apply Mirror transform & Shake
      ctx.translate(w * 0.5 + shakeX, h * 0.5 + shakeY);
      ctx.scale(st.mirrorVal || 1, 1);
      ctx.translate(-w * 0.5, -h * 0.5);

      drawFloorAndCeiling(st.colors.cur, p0.x, st.floorY, st.ceilingY, toSY, ppm, lvl.groundStyle || 0);

      // Draw Finish Line Energy Wall
      const endSX = toSX(lvl.endX);
      if (endSX > -80 && endSX < w + 80) {
        const fg = ctx.createLinearGradient(endSX - 40, 0, endSX + 60, 0);
        fg.addColorStop(0, 'rgba(82,255,56,0)');
        fg.addColorStop(0.5, 'rgba(130,255,70,0.85)');
        fg.addColorStop(1, 'rgba(255,255,255,0.95)');
        ctx.fillStyle = fg;
        ctx.fillRect(endSX - 40, 0, 100, toSY(st.floorY));
      }

      // Draw Practice Checkpoints (green crystals)
      for (const cp of st.checkpoints) {
        const cx = toSX(cp.x + 0.5), cy = toSY(cp.y + 0.5);
        if (cx < -40 || cx > w + 40) continue;
        ctx.save();
        ctx.fillStyle = '#42ff88';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.shadowColor = '#42ff88'; ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 10, cy); ctx.lineTo(cx, cy + 16); ctx.lineTo(cx - 10, cy);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }

      // Draw visible world objects
      const visMinX = camX - 4;
      const visMaxX = camX + w / ppm + 4;
      for (let i = 0; i < st.objects.length; i++) {
        const o = st.objects[i];
        if (o.t === 'color_trigger') continue;
        if (o.t === 'breakable' && st.broken.has(o._id)) continue;
        const pos = o.move ? PHYS_MOD.resolveMovingPos(o, p0.x, st.levelTime) : o;
        const ow = o.w || (o.t === 'saw' ? (o.r || 0.7) * 2 : 1);
        if (pos.x + ow < visMinX || pos.x - ow > visMaxX) continue;

        let alpha = 1;
        if (o.fade) {
          const dist = pos.x - p0.x;
          alpha = dist > 7 ? 0.16 : dist < -1 ? 0.4 : Math.max(0.16, 1 - (dist - 1) * 0.13);
        }
        const sx = toSX(pos.x);
        const sy = toSY(pos.y);

        if (o.t === 'block' || o.t === 'slab' || o.t === 'breakable') {
          const bw = (o.w || 1) * ppm, bh = (o.h || 1) * ppm;
          ctx.save();
          ctx.globalAlpha = alpha;
          const by = sy - bh;
          ctx.fillStyle = o.t === 'breakable' ? '#4a5a8c' : '#081226';
          ctx.fillRect(sx, by, bw, bh);
          const bs = o.s !== undefined ? o.s : (lvl.blockStyle || 0);
          ctx.strokeStyle = o.t === 'breakable' ? '#a6c4ff' : (bs >= 3 ? st.colors.cur.accent : '#fff');
          ctx.lineWidth = Math.max(2, ppm * 0.055);
          ctx.strokeRect(sx + 1, by + 1, bw - 2, bh - 2);
          // Interior bevel detail
          if (o.t === 'breakable') {
            ctx.beginPath();
            ctx.moveTo(sx + bw * 0.2, by + bh * 0.1); ctx.lineTo(sx + bw * 0.55, by + bh * 0.5); ctx.lineTo(sx + bw * 0.85, by + bh * 0.8);
            ctx.moveTo(sx + bw * 0.65, by + bh * 0.15); ctx.lineTo(sx + bw * 0.3, by + bh * 0.72);
            ctx.stroke();
          } else {
            ctx.fillStyle = st.colors.cur.line;
            ctx.globalAlpha = alpha * 0.18;
            ctx.fillRect(sx + 5, by + 5, bw - 10, Math.min(10, bh * 0.28));
            ctx.globalAlpha = alpha;
            if (bs === 1 || bs === 2) {
              ctx.strokeStyle = 'rgba(255,255,255,0.16)';
              ctx.lineWidth = 1.5;
              ctx.strokeRect(sx + 6, by + 6, bw - 12, bh - 12);
            }
          }
          ctx.restore();
        }
        else if (o.t === 'slope_up' || o.t === 'slope_down' || o.t === 'slope_up_ceil' || o.t === 'slope_down_ceil') {
          const bw = (o.w || 1) * ppm, bh = (o.h || 1) * ppm;
          ctx.save();
          ctx.fillStyle = '#081226';
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          if (o.t === 'slope_up') { ctx.moveTo(sx, sy); ctx.lineTo(sx + bw, sy - bh); ctx.lineTo(sx + bw, sy); }
          else if (o.t === 'slope_down') { ctx.moveTo(sx, sy - bh); ctx.lineTo(sx + bw, sy); ctx.lineTo(sx, sy); }
          else if (o.t === 'slope_up_ceil') { ctx.moveTo(sx, sy - bh); ctx.lineTo(sx + bw, sy - bh); ctx.lineTo(sx, sy); }
          else { ctx.moveTo(sx, sy - bh); ctx.lineTo(sx + bw, sy - bh); ctx.lineTo(sx + bw, sy); }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        else if (o.t === 'spike' || o.t === 'spike_down' || o.t === 'spike_small' || o.t === 'spike_small_down' || o.t === 'spike_left' || o.t === 'spike_right') {
          drawSpike(sx, sy, ppm, o.t, alpha, !!o.fake);
        }
        else if (o.t === 'saw') {
          const r = (o.r || 0.7) * ppm;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(st.levelTime * 5.2);
          ctx.fillStyle = '#161b2a';
          ctx.strokeStyle = st.colors.cur.accent;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          for (let k = 0; k < 20; k++) {
            const rr = k % 2 === 0 ? r : r * 0.72;
            const a = (k * Math.PI) / 10;
            if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
            else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff3b52';
          ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        else if (o.t.startsWith('orb_')) {
          drawOrb(sx, sy, ppm, o.t, st.levelTime);
        }
        else if (o.t.startsWith('pad_')) {
          drawPad(sx, sy, ppm, o.t, !!o.flip);
        }
        else if (o.t.startsWith('portal_') || o.t === 'grav_up' || o.t === 'grav_down' ||
                 o.t === 'mini' || o.t === 'normal_size' || o.t.startsWith('spd_') ||
                 o.t === 'mirror_on' || o.t === 'mirror_off' || o.t === 'dual_on' || o.t === 'dual_off' || o.t === 'tp_in') {
          drawPortal(sx, sy, (o.w || 1) * ppm, (o.h || 3.4) * ppm, o, st.levelTime);
        }
        else if (o.t === 'coin') {
          if (st.triggered.has('c_' + o._id)) continue;
          const bob = Math.sin(st.levelTime * 5 + o.x) * 5;
          const cx = sx + ppm * 0.5, cy = sy - ppm * 0.5 + bob;
          const spin = Math.abs(Math.cos(st.levelTime * 3.4 + o.idx));
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(Math.max(0.25, spin), 1);
          ctx.shadowColor = '#ffd43b'; ctx.shadowBlur = 14;
          ctx.fillStyle = '#ffd43b';
          ctx.strokeStyle = '#000'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(0, 0, ppm * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#fff5b5';
          ctx.beginPath(); ctx.arc(0, 0, ppm * 0.22, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        else if (o.t === 'arrow') {
          ctx.save();
          ctx.translate(sx, sy);
          ctx.rotate(o.angle || 0);
          ctx.globalAlpha = 0.55 + pulse * 0.35;
          ctx.fillStyle = st.colors.cur.accent;
          ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
        else if (o.t === 'monster') { // Monster jaw decoration
          ctx.save();
          ctx.fillStyle = '#14050a';
          ctx.strokeStyle = '#ff3b52'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx, sy, ppm * 0.72, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffed4d';
          ctx.beginPath(); ctx.arc(sx - 10, sy - 6, 5, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(sx + 10, sy - 6, 5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        else if (o.t === 'laser_deco') {
          const on = Math.sin(st.levelTime * 6 + o.x) > -0.2;
          if (on) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255,60,80,0.65)';
            ctx.lineWidth = 4 + pulse * 4;
            ctx.beginPath(); ctx.moveTo(sx, sy - ppm * 3.5); ctx.lineTo(sx, sy + ppm * 3.5); ctx.stroke();
            ctx.restore();
          }
        }
        else if (o.t === 'hint' && opts.showHints) {
          ctx.save();
          ctx.font = `900 ${Math.max(15, Math.round(ppm * 0.44))}px Impact, sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.strokeStyle = '#000'; ctx.lineWidth = 5;
          ctx.strokeText(o.text, sx, sy);
          ctx.fillStyle = '#ffffff';
          ctx.fillText(o.text, sx, sy);
          ctx.restore();
        }
      }

      // Diegetic Attempt N banner near start / checkpoint
      const attX = st.checkpoints.length ? st.checkpoints[st.checkpoints.length - 1].x : 2;
      if (p0.x - attX < 18) {
        ctx.save();
        ctx.font = `900 ${Math.max(22, Math.round(ppm * 0.75))}px Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.miterLimit = 2;
        const ax = toSX(attX + 4), ay = toSY(st.floorY + 5.8);
        ctx.strokeStyle = '#000'; ctx.lineWidth = 6;
        ctx.strokeText('ATTEMPT ' + st.attempt, ax, ay);
        ctx.fillStyle = '#fff';
        ctx.fillText('ATTEMPT ' + st.attempt, ax, ay);
        ctx.restore();
      }

      // Spider electric teleport beams
      for (const b of st.spiderBeams) {
        ctx.save();
        ctx.globalAlpha = b.life / 0.16;
        ctx.strokeStyle = '#d480ff';
        ctx.lineWidth = 6;
        ctx.shadowColor = '#b24bff'; ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(toSX(b.x), toSY(b.y1));
        ctx.lineTo(toSX(b.x), toSY(b.y2));
        ctx.stroke();
        ctx.restore();
      }

      // Training Layer overlay (world space, respects mirror mode, drawn beneath player icons)
      let activePrompt = '';
      const trainMode = opts.trainingLayer || 'off';
      if (trainMode !== 'off' && lvl.guide && lvl.guide.length) {
        const winMin = p0.x - 2;
        const winMax = p0.x + 15;
        const isMirror = (st.mirrorVal || 1) < 0;
        const drawGuideLabel = (text, wx, wy, col, pxSize, bgAlpha) => {
          const sx = toSX(wx), sy = toSY(wy);
          ctx.save();
          ctx.translate(sx, sy);
          if (isMirror) ctx.scale(-1, 1);
          ctx.font = `900 ${pxSize}px Impact, "Arial Black", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          if (bgAlpha > 0) {
            const tw = ctx.measureText(text).width + 14;
            ctx.fillStyle = `rgba(4, 12, 28, ${bgAlpha})`;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-tw * 0.5, -pxSize * 0.68, tw, pxSize * 1.36, 7);
            ctx.fill();
            ctx.stroke();
          }
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 4;
          ctx.strokeText(text, 0, 0);
          ctx.fillStyle = col;
          ctx.fillText(text, 0, 0);
          ctx.restore();
        };

        const pathCmds = [];
        let bestPromptDist = 999;
        let pathPrompt = '';
        let pathCuePos = null;

        for (let gi = 0; gi < lvl.guide.length; gi++) {
          const cmd = lvl.guide[gi];
          if (cmd.x1 < winMin || cmd.x0 > winMax) continue;
          if (trainMode === 'hard' && !cmd.hard) continue;

          if (cmd.kind === 'fly' || cmd.kind === 'wave' || cmd.kind === 'ufo' || cmd.kind === 'swing') {
            pathCmds.push(cmd);
            if (p0.x >= cmd.x0 && p0.x <= cmd.x1 && p0.alive) {
              const dy = cmd.y - (p0.y + p0.size * 0.5);
              if (Math.abs(dy) > 1.0) {
                const needUp = dy > 0;
                let cue;
                if (cmd.kind === 'swing') {
                  cue = needUp ? '▲ AIM UP' : '▼ AIM DOWN';
                } else {
                  const shouldHold = p0.gravDir === 1 ? needUp : !needUp;
                  cue = shouldHold ? (needUp ? '▲ HOLD' : '▼ HOLD') : (needUp ? '▲ RELEASE' : '▼ RELEASE');
                }
                pathPrompt = cue;
                pathCuePos = { x: p0.x + p0.size * 0.5, y: p0.y + (needUp ? p0.size + 1.25 : -0.85), col: needUp ? '#c8ff29' : '#3dfff0' };
              }
            }
          } else if (cmd.kind === 'tap' || cmd.kind === 'orb') {
            const gx = cmd.x0;
            const gy = cmd.y !== undefined ? cmd.y : st.floorY;
            const lbl = cmd.label || (cmd.kind === 'orb' ? 'TAP ORB!' : 'JUMP');
            const isDown = lbl.indexOf('▼') !== -1 || lbl.indexOf('CEIL') !== -1;
            const dist = gx - p0.x;
            const isNow = dist >= -0.35 && dist <= 1.5;
            const col = isNow ? '#c8ff29' : (cmd.kind === 'orb' ? '#ffe63b' : '#3dfff0');
            const cx = toSX(gx);
            const anchorY = cmd.kind === 'orb' ? gy : (isDown ? gy - 0.55 : gy + 0.55);
            const cy = toSY(anchorY);

            ctx.save();
            // Vertical guide tick
            ctx.strokeStyle = col;
            ctx.globalAlpha = isNow ? 0.92 : 0.45;
            ctx.lineWidth = isNow ? 3 : 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(cx, toSY(gy));
            ctx.lineTo(cx, toSY(cmd.kind === 'orb' ? gy + 0.85 : (isDown ? gy - 2.0 : gy + 2.0)));
            ctx.stroke();
            ctx.setLineDash([]);

            // Shrinking timing ring as player approaches within 6 blocks
            if (dist > -0.25 && dist < 6.0) {
              const frac = Math.max(0, Math.min(1, dist / 6.0));
              const ringR = ppm * (0.42 + frac * 1.15);
              ctx.globalAlpha = isNow ? 0.95 : (0.3 + (1 - frac) * 0.55);
              ctx.strokeStyle = col;
              ctx.lineWidth = isNow ? 4 : 2.5;
              ctx.beginPath();
              ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
              ctx.stroke();
            }

            // Glowing anchor circle + chevron
            ctx.globalAlpha = isNow ? 1 : 0.82;
            ctx.shadowColor = col;
            ctx.shadowBlur = isNow ? 18 : 10;
            ctx.fillStyle = isNow ? 'rgba(200,255,41,0.32)' : 'rgba(61,255,240,0.16)';
            ctx.strokeStyle = col;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(cx, cy, ppm * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            // Launch chevron inside ring
            const dir = isDown ? 1 : -1;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(cx, cy + dir * ppm * 0.18);
            ctx.lineTo(cx - ppm * 0.16, cy - dir * ppm * 0.12);
            ctx.lineTo(cx + ppm * 0.16, cy - dir * ppm * 0.12);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            // Callout label above/below marker
            const labelY = cmd.kind === 'orb' ? gy + 1.35 : (isDown ? gy - 1.75 : gy + 1.75);
            if (dist > -1.0 && dist < 11.5) {
              drawGuideLabel(lbl, gx, labelY, col, Math.max(12, Math.round(ppm * (isNow ? 0.34 : 0.28))), isNow ? 0.85 : 0.58);
            }

            if (dist >= -0.35 && dist <= 3.2 && Math.abs(dist) < bestPromptDist) {
              bestPromptDist = Math.abs(dist);
              activePrompt = isNow ? `NOW: ${lbl}` : lbl;
            }
          } else if (cmd.kind === 'hold') {
            const sx0 = toSX(cmd.x0);
            const sx1 = toSX(cmd.x1);
            const by = toSY((cmd.y !== undefined ? cmd.y : st.floorY) + 0.48);
            const bh = Math.max(14, ppm * 0.34);
            const active = p0.x >= cmd.x0 - 0.6 && p0.x <= cmd.x1;
            const col = active ? '#c8ff29' : '#3dfff0';
            const lbl = cmd.label || 'HOLD ──▶';

            ctx.save();
            const grad = ctx.createLinearGradient(sx0, 0, sx1, 0);
            grad.addColorStop(0, active ? 'rgba(200,255,41,0.52)' : 'rgba(61,255,240,0.30)');
            grad.addColorStop(1, active ? 'rgba(255,212,59,0.55)' : 'rgba(255,212,59,0.28)');
            ctx.shadowColor = col;
            ctx.shadowBlur = active ? 14 : 6;
            ctx.fillStyle = grad;
            ctx.strokeStyle = col;
            ctx.lineWidth = active ? 3 : 2;
            ctx.beginPath();
            ctx.roundRect(sx0, by - bh * 0.5, Math.max(18, sx1 - sx0), bh, bh * 0.5);
            ctx.fill();
            ctx.stroke();

            // Start chevron & release tick bar
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(sx0 + 12, by);
            ctx.lineTo(sx0 + 4, by - bh * 0.3);
            ctx.lineTo(sx0 + 4, by + bh * 0.3);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = '#ff6680';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(sx1, by - bh * 0.85);
            ctx.lineTo(sx1, by + bh * 0.85);
            ctx.stroke();
            ctx.restore();

            drawGuideLabel(lbl, (cmd.x0 + cmd.x1) * 0.5, (cmd.y !== undefined ? cmd.y : st.floorY) + 1.4, col, Math.max(12, Math.round(ppm * 0.3)), active ? 0.82 : 0.55);

            if (p0.x >= cmd.x0 - 2.6 && p0.x <= cmd.x1) {
              bestPromptDist = 0;
              activePrompt = p0.x >= cmd.x0 - 0.35 ? lbl : `READY: ${lbl}`;
            }
          }
        }

        // Connected dashed centerline for ship / wave / ufo / swing corridors
        if (pathCmds.length) {
          pathCmds.sort((a, b) => a.x0 - b.x0);
          ctx.save();
          ctx.strokeStyle = '#3dfff0';
          ctx.lineWidth = 3.5;
          ctx.shadowColor = '#ffd43b';
          ctx.shadowBlur = 10;
          ctx.setLineDash([10, 8]);
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          for (let i = 0; i < pathCmds.length; i++) {
            const pc = pathCmds[i];
            const sy = toSY(pc.y);
            if (i === 0) ctx.moveTo(toSX(pc.x0), sy);
            else ctx.lineTo(toSX(pc.x0), sy);
            ctx.lineTo(toSX(pc.x1), sy);
          }
          ctx.stroke();
          ctx.setLineDash([]);
          for (let i = 0; i < pathCmds.length; i++) {
            const pc = pathCmds[i];
            const mx = toSX((pc.x0 + pc.x1) * 0.5);
            const my = toSY(pc.y);
            ctx.fillStyle = '#ffd43b';
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(mx, my, 5.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        if (pathCuePos) {
          drawGuideLabel(pathPrompt, pathCuePos.x, pathCuePos.y, pathCuePos.col, Math.max(12, Math.round(ppm * 0.3)), 0.72);
          if (!activePrompt) activePrompt = pathPrompt;
        }
      }

      // Trails & Players
      for (let pi = 0; pi < st.players.length; pi++) {
        const pl = st.players[pi];
        if (!pl.alive) continue;
        const pc1 = pi === 0 ? kit.c1 : kit.c2;
        const pc2 = pi === 0 ? kit.c2 : kit.c1;

        // Wave crisp zigzag trail
        if (pl.mode === 'wave' && pl.wavePoints.length > 1) {
          ctx.save();
          ctx.strokeStyle = pc1;
          ctx.lineWidth = Math.max(4, pl.size * ppm * 0.28);
          ctx.lineJoin = 'round';
          if (!lowDetail) { ctx.shadowColor = pc2; ctx.shadowBlur = 12; }
          ctx.beginPath();
          for (let k = 0; k < pl.wavePoints.length; k++) {
            const wp = pl.wavePoints[k];
            if (k === 0) ctx.moveTo(toSX(wp.x), toSY(wp.y));
            else ctx.lineTo(toSX(wp.x), toSY(wp.y));
          }
          ctx.lineTo(toSX(pl.x + pl.size * 0.5), toSY(pl.y + pl.size * 0.5));
          ctx.stroke();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = Math.max(1.5, pl.size * ppm * 0.1);
          ctx.stroke();
          ctx.restore();
        } else if (pl.trail.length > 1) {
          // Standard trails (classic, rainbow, stars, fire, dots)
          const tStyle = kit.trail || 'classic';
          for (let k = 0; k < pl.trail.length - 1; k++) {
            const tp = pl.trail[k];
            const ratio = k / pl.trail.length;
            ctx.save();
            ctx.globalAlpha = ratio * 0.52;
            const col = tStyle === 'rainbow'
              ? `hsl(${(k * 18 + st.levelTime * 220) % 360}, 95%, 60%)`
              : tStyle === 'fire' ? (ratio > 0.6 ? '#ffe64d' : '#ff4d1a') : pc2;
            ctx.fillStyle = col;
            const r = Math.max(2, pl.size * ppm * (tStyle === 'dots' ? 0.16 : 0.34) * ratio);
            ctx.beginPath(); ctx.arc(toSX(tp.x), toSY(tp.y), r, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }

        // Icon body
        const cx = toSX(pl.x + pl.size * 0.5);
        const cy = toSY(pl.y + pl.size * 0.5);
        ctx.save();
        ctx.translate(cx, cy);
        if (pl.gravDir === -1 && pl.mode !== 'wave') ctx.scale(1, -1);
        ctx.rotate(-pl.rot);
        drawIcon(ctx, pl.mode, kit[pl.mode] || 0, pc1, pc2, lowDetail ? false : kit.glow, pl.size * ppm, st.levelTime, {
          held: !!opts.inputHeld, holding: !!opts.inputHeld, grounded: pl.grounded, swingDir: pl.swingDir
        });
        ctx.restore();
      }

      // Noclip Hit Edge Flash
      if (st.noclip && st.noclipFlash > 0) {
        const a = Math.min(1, st.noclipFlash / 0.18) * 0.24;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = `rgba(255, 45, 85, ${a})`;
        ctx.lineWidth = 26;
        ctx.strokeRect(0, 0, w, h);
        ctx.restore();
      }

      // 3-Life Mode Continue Beacon
      if (st.threeLifeMode && st.resumeFlash > 0) {
        const alpha = Math.min(1, st.resumeFlash / 0.75);
        const rx = toSX(st.lastResumeX + 0.5);
        ctx.save();
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = '#3dfff0';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, toSY(st.floorY)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = '#ffd43b';
        ctx.shadowColor = '#3dfff0';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 4;
        const pcx = toSX(p0.x + p0.size * 0.5);
        const pcy = toSY(p0.y + p0.size * 0.5);
        ctx.beginPath();
        ctx.arc(pcx, pcy, p0.size * ppm * (0.95 + (1 - alpha) * 1.15), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Particles & Shockwaves
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        const ps = p.size * ppm;
        ctx.fillRect(toSX(p.x) - ps * 0.5, toSY(p.y) - ps * 0.5, ps, ps);
        ctx.restore();
      }
      for (const sw of shockwaves) {
        const k = 1 - sw.life / sw.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = Math.max(2, 6 * (1 - k));
        ctx.beginPath(); ctx.arc(toSX(sw.x), toSY(sw.y), sw.maxR * k * ppm, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Optional Hitbox Viewer Overlay
      if (opts.showHitboxes) {
        for (const pl of st.players) {
          const px = toSX(pl.x), py = toSY(pl.y + pl.size), psz = pl.size * ppm;
          ctx.strokeStyle = '#4aff4a'; ctx.lineWidth = 2;
          ctx.strokeRect(px, py, psz, psz);
          const off = psz * (1 - CORE.PHYS.CORE_RATIO) * 0.5;
          ctx.strokeStyle = '#38c8ff';
          ctx.strokeRect(px + off, py + off, psz * CORE.PHYS.CORE_RATIO, psz * CORE.PHYS.CORE_RATIO);
        }
        ctx.lineWidth = 1.5;
        for (const o of st.objects) {
          if (o.fake || o.t === 'color_trigger' || o.t === 'hint' || o.t === 'deco') continue;
          const pos = o.move ? PHYS_MOD.resolveMovingPos(o, p0.x, st.levelTime) : o;
          if (pos.x < visMinX || pos.x > visMaxX) continue;
          if (o.t.startsWith('spike')) {
            ctx.strokeStyle = '#ff3344';
            ctx.strokeRect(toSX(pos.x + 0.37), toSY(pos.y + 0.50), 0.26 * ppm, 0.44 * ppm);
          } else if (o.t === 'saw') {
            ctx.strokeStyle = '#ff3344';
            ctx.beginPath(); ctx.arc(toSX(pos.x), toSY(pos.y), (o.r || 0.7) * 0.72 * ppm, 0, Math.PI * 2); ctx.stroke();
          } else if (o.t.startsWith('orb_') || o.t.startsWith('pad_')) {
            ctx.strokeStyle = '#38e6ff';
            ctx.strokeRect(toSX(pos.x), toSY(pos.y + 1), ppm, ppm);
          }
        }
      }

      ctx.restore();
      return { activePrompt };
    }

    // Live animated Menu & Level Select background with roaming clickable icons!
    function renderMenuBg(dt, targetColors, bgStyle, isSelect) {
      menuScroll += dt * 7.5;
      const ppm = Math.max(36, Math.min(62, h / 11));
      const fy = h * 0.78;
      drawBackground(targetColors, menuScroll, bgStyle || 0, 0, fy, ppm);
      drawFloorAndCeiling(targetColors, menuScroll, 0, null, (wy) => fy - wy * ppm, ppm, 0);

      // Spawn roaming icons on Main Menu
      if (!isSelect) {
        if (menuIcons.length < 5 && Math.random() < dt * 1.4) {
          const modes = ['cube', 'ship', 'ball', 'ufo', 'wave'];
          const m = modes[Math.floor(Math.random() * modes.length)];
          menuIcons.push({
            x: -60, y: m === 'cube' || m === 'ball' ? fy - ppm * 0.48 : h * (0.28 + Math.random() * 0.35),
            vx: 160 + Math.random() * 140,
            mode: m, style: Math.floor(Math.random() * 6),
            c1: CORE.ICON_COLORS[Math.floor(Math.random() * CORE.ICON_COLORS.length)],
            c2: CORE.ICON_COLORS[Math.floor(Math.random() * CORE.ICON_COLORS.length)],
            rot: 0, sz: ppm * 0.92, t: Math.random() * 10
          });
        }
        for (let i = menuIcons.length - 1; i >= 0; i--) {
          const mi = menuIcons[i];
          mi.x += mi.vx * dt;
          mi.t += dt;
          if (mi.mode === 'cube' || mi.mode === 'ball') mi.rot += dt * (mi.mode === 'ball' ? 4 : 0);
          else mi.y += Math.sin(mi.t * 3.5) * 0.8;
          ctx.save();
          ctx.translate(mi.x, mi.y);
          ctx.rotate(mi.rot);
          drawIcon(ctx, mi.mode, mi.style, mi.c1, mi.c2, true, mi.sz, mi.t, {});
          ctx.restore();
          if (mi.x > w + 80) menuIcons.splice(i, 1);
        }
      }
      // Menu pop particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 450 * dt;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        ctx.restore();
      }
    }

    function clickMenuIcon(cx, cy) {
      for (let i = menuIcons.length - 1; i >= 0; i--) {
        const mi = menuIcons[i];
        const dx = cx - mi.x, dy = cy - mi.y;
        if (dx * dx + dy * dy < mi.sz * mi.sz * 0.5) {
          for (let k = 0; k < 18; k++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 120 + Math.random() * 260;
            particles.push({
              x: mi.x, y: mi.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 80,
              life: 0.45, maxLife: 0.45, color: k % 2 === 0 ? mi.c1 : mi.c2, size: 8 + Math.random() * 8
            });
          }
          menuIcons.splice(i, 1);
          return true;
        }
      }
      return false;
    }

    resize();
    return { resize, getDpr: () => dpr, handleEvents, updateVfx, renderGame, renderMenuBg, clickMenuIcon, drawIcon, resetCamera: () => { camY = 4.2; particles = []; shockwaves = []; } };
  }

  root.GDRenderer = { createRenderer, drawIcon };
})(typeof window !== 'undefined' ? window : globalThis);