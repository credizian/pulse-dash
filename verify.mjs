import fs from 'node:fs';
import vm from 'node:vm';

const HTML_URL = new URL('./index.html', import.meta.url);
const html = fs.readFileSync(HTML_URL, 'utf8');

function extractScript(id) {
  const re = new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`);
  const m = html.match(re);
  if (!m) throw new Error(`Missing script #${id}`);
  return m[1];
}

// 0. Syntax check for all 5 inline scripts & dead DOM ID check
const scriptIds = ['gd-core', 'gd-physics', 'gd-levels', 'gd-renderer', 'gd-app'];
for (const id of scriptIds) {
  new vm.Script(extractScript(id), { filename: `${id}.js` });
}
const deadIds = [];
for (const m of html.matchAll(/\$\(['"]([^'"]+)['"]\)/g)) {
  if (!html.includes(`id="${m[1]}"`)) deadIds.push(m[1]);
}
if (deadIds.length) {
  throw new Error(`Dead DOM ID references: ${[...new Set(deadIds)].join(', ')}`);
}
console.log(`Syntax & DOM IDs: 5/5 SYNTAX OK, 0 dead IDs`);

// Verify zero external asset CDNs/scripts/stylesheets; allow only SVG ns & repo links.
const extMatches = [...new Set(html.match(/https?:\/\/[^\s"'<>)]+/g) || [])];
const disallowedUrls = extMatches.filter(u =>
  u !== 'http://www.w3.org/2000/svg' &&
  !u.startsWith('https://github.com/credizian/pulse-dash') &&
  !u.startsWith('https://credizian.github.io/pulse-dash/')
);
const badEmbeds = /<script[^>]+src=["']https?:|<link[^>]+rel=["']stylesheet["'][^>]+href=["']https?:|fetch\(["']https?:/i.test(html);
console.log(`External URLs found: ${extMatches.length}`, extMatches);
if (disallowedUrls.length || badEmbeds) {
  throw new Error(`Disallowed external URLs/embeds: ${JSON.stringify({ disallowedUrls, badEmbeds })}`);
}

// Verify Pulse Dash branding & original 22-level catalog (positive assertions)
if (!html.includes('<title>Pulse Dash') || !html.includes('aria-label="PULSE DASH"')) {
  throw new Error('Missing expected Pulse Dash title or logo aria-label');
}

const sandbox = { console, Math, Set, Map, JSON, Date, Object, Array, Number, String, Boolean, parseInt, parseFloat, isNaN, Buffer, TextEncoder, TextDecoder, Uint8Array };
sandbox.globalThis = sandbox;
sandbox.window = sandbox;
vm.createContext(sandbox);

vm.runInContext(extractScript('gd-core'), sandbox);
vm.runInContext(extractScript('gd-physics'), sandbox);
vm.runInContext(extractScript('gd-levels'), sandbox);

const { GDCore, GDPhysics, GDLevels } = sandbox;
const levelNames = GDCore.LEVEL_META.map(m => (m.name || '').trim());
if (GDCore.LEVEL_META.length !== 22 || levelNames.some(n => !n) || new Set(levelNames).size !== 22) {
  throw new Error('LEVEL_META must contain 22 unique non-empty level names');
}
if (levelNames[0] !== 'Neon Genesis' || levelNames[21] !== 'Final Velocity') {
  throw new Error(`Unexpected boundary level names: ${levelNames[0]} .. ${levelNames[21]}`);
}
console.log('Branding audit: PASS (Pulse Dash + 22 unique original level titles)');

// 1. Mechanics, 3-Life, Noclip, Share Codec & Store Suite
function testMechanics() {
  const errs = [];
  const check = (name, cond, info) => { if (!cond) errs.push(`${name}: ${info}`); };
  const modes = ['cube', 'ship', 'ball', 'ufo', 'wave', 'robot', 'spider', 'swing'];
  for (const m of modes) {
    const lvl = { id: 0, name: m, endX: 40, startMode: m, startSpeed: 1, objects: [] };
    const eng = GDPhysics.createEngine(lvl);
    for (let i = 0; i < 60; i++) eng.step(1 / 60, i % 10 < 5);
    check(`mode:${m}`, eng.state.players[0].x > 5 && eng.state.status === 'playing', `status=${eng.state.status} x=${eng.state.players[0].x}`);
  }
  // Dual + Mirror + Mini + Breakable + Slopes + Teleport + Checkpoint
  const fx = {
    id: 0, name: 'fx', endX: 60, startMode: 'cube', startSpeed: 1,
    objects: [
      { t: 'mini', x: 3, y: 0, w: 1, h: 6 },
      { t: 'spd_3', x: 6, y: 0, w: 1, h: 6 },
      { t: 'breakable', x: 10, y: 0, w: 1, h: 2 },
      { t: 'slope_up', x: 14, y: 0, w: 1, h: 1 },
      { t: 'slope_down', x: 16, y: 0, w: 1, h: 1 },
      { t: 'mirror_on', x: 20, y: 0, w: 1, h: 6 },
      { t: 'dual_on', x: 24, y: 0, w: 1, h: 10, floorY: 0, ceilingY: 10 },
      { t: 'tp_in', x: 30, y: 0, w: 1, h: 10, targetY: 4 }
    ]
  };
  const eng = GDPhysics.createEngine(fx);
  let sawDual = false, sawMini = false, sawBreak = false, sawMirror = false, sawSpd = false;
  for (let i = 0; i < 180; i++) {
    eng.step(1 / 60, false);
    if (eng.state.dual) sawDual = true;
    if (eng.state.players[0].mini) sawMini = true;
    if (eng.state.broken.size > 0) sawBreak = true;
    if (eng.state.mirrorTarget === -1) sawMirror = true;
    if (eng.state.speedIdx === 3) sawSpd = true;
    if (i === 50) eng.saveCheckpoint();
  }
  check('mini', sawMini, 'did not shrink');
  check('speed3', sawSpd, 'did not hit 3x');
  check('breakable', sawBreak, 'did not shatter breakable');
  check('mirror', sawMirror, 'did not trigger mirror');
  check('dual', sawDual, 'did not spawn dual player');
  check('checkpoint', eng.state.checkpoints.length === 1, 'did not save cp');

  // Test all pads and orbs
  for (const p of ['pad_y', 'pad_p', 'pad_r', 'pad_b', 'pad_sp']) {
    const e = GDPhysics.createEngine({ endX: 30, startMode: 'cube', objects: [{ t: p, x: 4, y: 0 }] });
    for (let i = 0; i < 30; i++) e.step(1 / 60, false);
    check(p, e.state.triggered.size > 0, 'pad did not trigger');
  }
  for (const o of ['orb_y', 'orb_p', 'orb_r', 'orb_b', 'orb_g', 'orb_k', 'orb_d', 'orb_sp']) {
    const e = GDPhysics.createEngine({ endX: 30, startMode: 'cube', objects: [{ t: o, x: 4, y: 0.2 }] });
    for (let i = 0; i < 25; i++) e.step(1 / 60, i === 18 || i === 19 || i === 20);
    check(o, e.state.triggered.size > 0, `orb did not trigger (x=${e.state.players[0].x.toFixed(1)})`);
  }

  // Test 3-Life Mode (3 continues near crash spot, then full reset at 0 lives)
  const sm = GDLevels.getLevel(1);
  const e3 = GDPhysics.createEngine(sm, { threeLifeMode: true });
  const smCtrl = GDLevels.createDemoController(sm);
  const stepDemo = (target, secs) => {
    let lh = false;
    for (let i = 0; i < Math.round(240 * secs); i++) {
      const h = smCtrl(target.state);
      const fr = h && !lh;
      if (fr) target.state.inputBuffer = GDCore.PHYS.BUFFER_WINDOW;
      if (target.state.inputBuffer > 0) target.state.inputBuffer = Math.max(0, target.state.inputBuffer - GDCore.PHYS.FIXED_DT);
      target.stepSub(GDCore.PHYS.FIXED_DT, h, fr);
      lh = h;
    }
  };
  stepDemo(e3, 4.5);
  check('3life:initial', e3.state.lives === 3 && e3.state.players[0].x > 30, `lives=${e3.state.lives} x=${e3.state.players[0].x.toFixed(1)}`);
  const crashAtCur = () => {
    e3.state.events.length = 0;
    e3.state.deathX = e3.state.players[0].x;
    e3.state.status = 'dead';
    const prevX = e3.state.deathX;
    const ok = e3.continueFromLife();
    const contEv = e3.state.events.some(ev => ev.type === 'life_continue');
    return { ok, prevX, x: e3.state.players[0].x, contEv };
  };
  const c1 = crashAtCur();
  check('3life:crash1', c1.ok && e3.state.lives === 2 && e3.state.status === 'playing' && c1.x > 10 && c1.x <= c1.prevX - 10 && e3.state.resumeFlash > 0 && c1.contEv, JSON.stringify(c1));
  stepDemo(e3, 2.2);
  const c2 = crashAtCur();
  check('3life:crash2', c2.ok && e3.state.lives === 1 && e3.state.status === 'playing' && c2.x > 10 && c2.x <= c2.prevX - 10 && e3.state.resumeFlash > 0 && c2.contEv, JSON.stringify(c2));
  const c3 = crashAtCur();
  check('3life:crash3_repeat', c3.ok && e3.state.lives === 0 && e3.state.status === 'playing' && c3.x > 0 && c3.x < c2.x && e3.state.resumeFlash > 0 && c3.contEv, JSON.stringify(c3));
  e3.state.deathX = e3.state.players[0].x;
  e3.state.status = 'dead';
  const ok4 = e3.continueFromLife();
  check('3life:exhausted', !ok4 && e3.state.lives === 0, `ok4=${ok4} lives=${e3.state.lives}`);
  e3.reset(false);
  check('3life:fullReset', e3.state.lives === 3 && e3.state.players[0].x === 0, `lives=${e3.state.lives} x=${e3.state.players[0].x}`);

  // Test Noclip Practice Mode (spike pass-through, hit count, accuracy %, OOB clamp)
  const ncLvl = {
    id: 0, name: 'noclip_test', endX: 30, startMode: 'cube', startSpeed: 1,
    objects: [{ t: 'spike', x: 5, y: 0 }]
  };
  const nc = GDPhysics.createEngine(ncLvl, { noclip: true });
  for (let i = 0; i < 240; i++) nc.stepSub(GDCore.PHYS.FIXED_DT, false, false);
  const acc = nc.noclipAccuracy();
  check('noclip:spike',
    nc.state.status === 'playing' && nc.state.usedNoclip === true && nc.state.noclipHits === 1 && acc < 100 && acc > 0,
    `status=${nc.state.status} hits=${nc.state.noclipHits} acc=${acc.toFixed(2)}`);
  nc.state.players[0].y = -10;
  nc.stepSub(GDCore.PHYS.FIXED_DT, false, false);
  check('noclip:oobClamp', nc.state.status === 'playing' && nc.state.players[0].y >= nc.state.floorY, `y=${nc.state.players[0].y}`);

  // Test Practice trapped-checkpoint auto-escape, safeOnly auto-checkpoint, safe warpToPct & 50% Speed Adjust
  const trapLvl = {
    id: 0, name: 'trap_test', endX: 50, startMode: 'cube', startSpeed: 1,
    objects: [{ t: 'spike', x: 8, y: 0 }, { t: 'spike', x: 20, y: 0 }]
  };
  const trap = GDPhysics.createEngine(trapLvl, { practiceMode: true });
  check('cp:safeRunway', trap.saveCheckpoint({ safeOnly: true }) === true, 'should allow safe runway checkpoint');
  trap.reset(false);
  trap.state.players[0].x = 6.5;
  trap.state.players[0].y = 0;
  trap.state.players[0].grounded = true;
  check('cp:unsafeBlocked', trap.saveCheckpoint({ safeOnly: true }) === false, 'safeOnly should block checkpoint before spike');
  // Force a manual trapped checkpoint at x=6.8 right before spike at x=8
  trap.state.players[0].x = 6.8;
  check('cp:manualSaved', trap.saveCheckpoint() === true && trap.state.checkpoints.length === 1, 'manual save failed');
  trap.reset(true);
  for (let i = 0; i < 120 && trap.state.status === 'playing'; i++) trap.stepSub(GDCore.PHYS.FIXED_DT, false, false);
  const firstDead = trap.state.status === 'dead' && trap.state.checkpoints.length === 1 && trap.state.cpRapidDeaths === 1;
  trap.reset(true);
  for (let i = 0; i < 120 && trap.state.status === 'playing'; i++) trap.stepSub(GDCore.PHYS.FIXED_DT, false, false);
  const autoPopped = trap.state.events.some(ev => ev.type === 'cp_autopop');
  check('cp:autoEscape', firstDead && trap.state.checkpoints.length === 0 && autoPopped,
    `firstDead=${firstDead} cps=${trap.state.checkpoints.length} autoPopped=${autoPopped}`);

  // Test obstacle-aware warpToPct (target spike at x=20 -> pct=40)
  trap.warpToPct(40);
  const warpX = trap.state.players[0].x;
  for (let i = 0; i < Math.round(0.3 * 240) && trap.state.status === 'playing'; i++) trap.stepSub(GDCore.PHYS.FIXED_DT, false, false);
  check('cp:safeWarp', warpX < 19 && trap.state.status === 'playing', `warpX=${warpX.toFixed(1)} status=${trap.state.status}`);

  // Test 50% speed adjust on Level 1 demo
  const slowEng = GDPhysics.createEngine(sm, { demoMode: true });
  for (let i = 0; i < 300; i++) slowEng.step((1 / 60) * 0.5, smCtrl(slowEng.state));
  check('speed:slow50', slowEng.state.status === 'playing' && slowEng.state.players[0].x > 20, `status=${slowEng.state.status} x=${slowEng.state.players[0].x.toFixed(1)}`);

  // Test Shareable Level URL Codec round-trip & invalid payload rejection
  const sampleLvl = {
    name: 'Demo Share ★',
    objects: [
      { t: 'block', x: 6, y: 0, w: 3, h: 1 },
      { t: 'spike', x: 10, y: 0 },
      { t: 'saw', x: 14.5, y: 2.5, r: 0.7 },
      { t: 'coin', x: 16, y: 3, idx: 0 }
    ]
  };
  const encoded = GDCore.encodeShareLevel(sampleLvl);
  const decoded = GDCore.decodeShareLevel(encoded);
  check('share:roundtrip',
    decoded.name === 'Demo Share ★' &&
    decoded.objects.length === 4 &&
    decoded.objects[0].w === 3 &&
    decoded.objects[2].r === 0.7 &&
    decoded.objects[3].idx === 0,
    JSON.stringify(decoded));
  let shareRejected = false;
  try { GDCore.decodeShareLevel('not-valid-base64!!!'); } catch (e) { shareRejected = true; }
  check('share:rejectInvalid', shareRejected, 'did not reject malformed payload');

  // Test GDStore exportJson / importJson round-trip (including new settings)
  const store = GDCore.GDStore;
  store.reset();
  const l1 = store.getLevel(1);
  l1.completed = true; l1.normalBest = 100; l1.coins = [true, false, true];
  store.data.kit.c1 = '#ff3b52';
  store.data.settings.trainingLayer = 'hard';
  store.data.settings.lockCamera = true;
  store.data.settings.noclip = true;
  store.data.settings.decimalPct = true;
  store.data.settings.lowDetail = true;
  store.data.settings.showPerf = true;
  store.data.customLevels = [{ name: 'TestLvl', objects: [{ t: 'spike', x: 5, y: 0 }] }];
  const exported = store.exportJson();
  store.reset();
  check('store:cleared', !store.getLevel(1).completed && store.data.settings.trainingLayer === 'off' && store.data.settings.noclip === false, 'reset did not clear');
  store.importJson(exported);
  check('store:roundtrip',
    store.getLevel(1).completed === true &&
    store.getLevel(1).coins[0] === true &&
    store.getLevel(1).coins[2] === true &&
    store.data.kit.c1 === '#ff3b52' &&
    store.data.settings.trainingLayer === 'hard' &&
    store.data.settings.lockCamera === true &&
    store.data.settings.noclip === true &&
    store.data.settings.decimalPct === true &&
    store.data.settings.lowDetail === true &&
    store.data.settings.showPerf === true &&
    store.data.customLevels.length === 1 &&
    store.data.customLevels[0].name === 'TestLvl',
    'round-trip mismatch');

  console.log(`Mechanics Suite: ${errs.length === 0 ? 'ALL PASS' : errs.length + ' FAILED'}`);
  if (errs.length) console.log(errs.join('\n'));
  return errs.length === 0;
}

const mechOk = testMechanics();

// 2. Full 0% -> 100% solvability + guide metadata test for ALL 22 levels
let passCount = 0;
let totalHardCues = 0, totalEasyCues = 0;
console.log('\n--- 22 Pulse Dash Full-Length Levels Playthrough (240Hz) ---');
for (const meta of GDCore.LEVEL_META) {
  const lvl = GDLevels.getLevel(meta.id);
  const eng = GDPhysics.createEngine(lvl, { demoMode: true });
  const ctrl = GDLevels.createDemoController(lvl);
  const coins = lvl.objects.filter(o => o.t === 'coin').length;
  const maxSteps = 140 * 240;
  let steps = 0;
  let lastHeld = false;
  let seenModes = new Set([eng.state.players[0].mode]);

  while (eng.state.status === 'playing' && steps < maxSteps) {
    const held = ctrl(eng.state);
    const fresh = held && !lastHeld;
    if (fresh) eng.state.inputBuffer = GDCore.PHYS.BUFFER_WINDOW;
    if (eng.state.inputBuffer > 0) eng.state.inputBuffer = Math.max(0, eng.state.inputBuffer - GDCore.PHYS.FIXED_DT);
    eng.stepSub(GDCore.PHYS.FIXED_DT, held, fresh);
    lastHeld = held;
    steps++;
    for (const pl of eng.state.players) seenModes.add(pl.mode);
  }

  const st = eng.state;
  const dur = st.levelTime.toFixed(1);
  const coinIdxs = lvl.objects.filter(o => o.t === 'coin').map(o => o.idx).sort();
  const has3DistinctCoins = coinIdxs.length === 3 && coinIdxs[0] === 0 && coinIdxs[1] === 1 && coinIdxs[2] === 2;
  const durOk = st.levelTime >= 72 && st.levelTime <= 112;
  const missingModes = (meta.modes || []).filter(m => !seenModes.has(m));
  const guideArr = Array.isArray(lvl.guide) ? lvl.guide : [];
  const badGuide = guideArr.filter(g => typeof g.hard !== 'boolean' || typeof g.label !== 'string' || !g.label.trim());
  const hardCount = guideArr.filter(g => g.hard).length;
  totalHardCues += hardCount;
  totalEasyCues += (guideArr.length - hardCount);
  const guideOk = guideArr.length > 0 && badGuide.length === 0;
  if (st.status === 'victory' && has3DistinctCoins && durOk && missingModes.length === 0 && guideOk) {
    passCount++;
    console.log(`PASS #${String(meta.id).padStart(2, '0')} ${meta.name.padEnd(18)} | ${dur}s | ${lvl.endX} blk | ${coins} coins | ${guideArr.length} cues (${hardCount} hard) | modes: ${[...seenModes].join(',')}`);
  } else if (st.status === 'victory') {
    console.log(`FAIL #${String(meta.id).padStart(2, '0')} ${meta.name.padEnd(18)} | META CHECK: dur=${dur}s(${durOk}) coins=${JSON.stringify(coinIdxs)} missingModes=${JSON.stringify(missingModes)} guideOk=${guideOk}(bad=${badGuide.length},n=${guideArr.length}) seen=${[...seenModes].join(',')}`);
  } else {
    const p0 = st.players[0];
    const near = lvl.objects
      .filter(o => Math.abs(o.x - p0.x) < 3.5 && o.t !== 'deco' && o.t !== 'color_trigger' && o.t !== 'hint')
      .map(o => `${o.t}@(${o.x.toFixed(1)},${o.y.toFixed(1)}${o.w ? ` w${o.w}` : ''}${o.h ? ` h${o.h}` : ''})`)
      .join(' ');
    console.log(`FAIL #${String(meta.id).padStart(2, '0')} ${meta.name.padEnd(18)} | ${st.pct.toFixed(1)}% x=${p0.x.toFixed(1)} y=${p0.y.toFixed(2)} vy=${p0.vy.toFixed(1)} g=${p0.gravDir} mode=${p0.mode}${p0.mini ? '(mini)' : ''}${st.dual ? '(dual)' : ''} spd=${st.speedIdx} | near: ${near}`);
  }
}

const cueDistOk = totalHardCues > 0 && totalEasyCues > 0;
console.log(`\nGuide cues total: ${totalHardCues + totalEasyCues} (${totalHardCues} hard, ${totalEasyCues} standard) -> ${cueDistOk ? 'PASS' : 'FAIL'}`);
console.log(`SUMMARY: ${passCount}/22 levels PASS, Mechanics=${mechOk ? 'PASS' : 'FAIL'}, Guides=${cueDistOk ? 'PASS' : 'FAIL'}`);
process.exit(passCount === 22 && mechOk && cueDistOk ? 0 : 1);
