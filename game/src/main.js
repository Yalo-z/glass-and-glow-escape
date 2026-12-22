// Glass & Glow — escape a neon sign workshop at closing time.
// One room, three locks, and a clue hiding in plain sight: four neon signs
// and four numbered cables. Turn the fuse dials the way the signs point,
// unlock the glass cabinet, repair the dead green sign, then read the
// shutter keypad code off the cables in order. Keyboard + mouse, zero
// assets, zero network. ?shot=play|dial|keypad|win shows showcase states.
"use strict";

const W = 1280, H = 720;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
canvas.width = W; canvas.height = H;
const statusEl = document.getElementById("status");
const params = new URLSearchParams((globalThis.location && location.search) || "");
const SHOT = params.get("shot");

let seed = 11;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// Saturated night palette: indigo brick, four neon colours, warm wood.
const C = {
  ink: "#0b0f2a", wall: "#232c63", wallDk: "#161e4a", brick: "#2c3878",
  floor: "#7a4a2a", floorDk: "#4d2c16", wood: "#a06a3a", woodDk: "#6e4525",
  cream: "#fff6e0", paper: "#f3e5c3", brass: "#e8b64c", brassDk: "#9a741f",
  cyan: "#29f4ff", gold: "#ffc93c", magenta: "#ff3ea5", green: "#39ff88",
  coral: "#ff6a3c", violet: "#9d6bff", steel: "#7d8fb3", steelDk: "#46587e",
  glass: "#bfe9ff", red: "#ff4655",
};
const SIGN_COLS = [C.gold, C.cyan, C.green, C.magenta]; // cable order 1..4
const CODE = "3759"; // gold 3, cyan 7, green 5, magenta 9
const DIAL_TARGET = [1, 2, 0]; // right, down, up — the arrows on the signs

const S = {
  mode: "title", t: 0, lights: true, panel: null, hover: null,
  dials: [0, 3, 2], fuseOpen: false, hasKey: false, keyUsed: false,
  cabinetOpen: false, hasTube: false, tubeUsed: false, signFixed: false,
  code: "", codeShake: 0, door: 0, escaped: false,
  selected: null, msg: "", msgT: 0, clicks: 0, hints: 0, elapsed: 0,
  sparks: [], dust: [], rain: [], flicker: 0, muted: false, hintAt: 0,
};
for (let i = 0; i < 42; i++) S.dust.push({ x: rnd() * W, y: 70 + rnd() * 540, r: 1 + rnd() * 2.2, ph: rnd() * 6.3 });
for (let i = 0; i < 90; i++) S.rain.push({ x: rnd(), y: rnd(), v: 0.5 + rnd() * 0.7 });

function locksDone() {
  return (S.fuseOpen ? 1 : 0) + (S.cabinetOpen ? 1 : 0) + (S.escaped ? 1 : 0);
}
function objective() {
  if (S.escaped) return "Out into the rainy street. You did it.";
  if (!S.fuseOpen) return "Lock 1 of 3: the fuse box dials. The signs point the way.";
  if (!S.hasKey) return "Take the brass key from the fuse box.";
  if (!S.cabinetOpen) return "Lock 2 of 3: a padlocked glass cabinet. Try the key.";
  if (!S.hasTube && !S.tubeUsed) return "Take the green neon tube from the cabinet.";
  if (!S.signFixed) return "One sign is dead. A fresh tube might wake it.";
  return "Lock 3 of 3: the shutter keypad. Read the cables in order.";
}
function say(text) {
  S.msg = text; S.msgT = 4.2;
  if (statusEl) statusEl.textContent = text;
}
function hint() {
  S.hints++;
  if (!S.fuseOpen) say("Hint: ROOM 7 points right, 3RD AVE points down, 9 PM points up.");
  else if (!S.cabinetOpen) say("Hint: select the brass key, then click the cabinet padlock.");
  else if (!S.signFixed) say("Hint: select the green tube, then click the dead 5c sign.");
  else if (!S.escaped) say("Hint: cables run gold, cyan, green, magenta. Read each sign's number.");
  else say("Hint: press R to play again, faster this time.");
  blip(660, 0.09, "sine");
}

// ---------- tiny synthesized sound ----------
let AC = null;
function blip(freq, dur, type, gain) {
  if (S.muted || SHOT) return;
  try {
    AC = AC || new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "square"; o.frequency.value = freq;
    g.gain.setValueAtTime(gain || 0.05, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + dur);
  } catch (e) { /* sound is decoration */ }
}
function chord() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.35, "triangle", 0.07), i * 110)); }

// ---------- drawing helpers (layered alpha glow, no shadowBlur) ----------
function rect(x, y, w, h, col, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
}
function rr(x, y, w, h, r, col, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.fillStyle = col; ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
}
function strokeRR(x, y, w, h, r, col, lw, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
}
function line(x1, y1, x2, y2, col, lw, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.globalAlpha = 1;
}
function circ(x, y, r, col, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}
function ring(x, y, r, col, lw, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.strokeStyle = col; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
}
function text(str, x, y, size, col, align, bold, alpha) {
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.fillStyle = col;
  ctx.font = (bold ? "bold " : "") + size + "px DejaVu Sans, sans-serif";
  ctx.textAlign = align || "left"; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y); ctx.globalAlpha = 1;
}
// Neon lettering: three widening alpha passes under a near-white core.
function neonText(str, x, y, size, col, align, strength) {
  const k = strength === undefined ? 1 : strength;
  if (k <= 0.03) { text(str, x, y, size, "#3a4470", align, true); return; }
  for (const [a, s] of [[0.14, 1.10], [0.20, 1.05], [0.34, 1.02]])
    text(str, x, y, size * s, col, align, true, a * k);
  text(str, x, y, size, col, align, true, Math.min(1, k));
  text(str, x, y, size, "#ffffff", align, true, 0.72 * k);
}
function arrow(x, y, dir, len, col, lw, alpha) {
  const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir];
  const tx = x + d[0] * len, ty = y + d[1] * len;
  line(x - d[0] * len * 0.6, y - d[1] * len * 0.6, tx, ty, col, lw, alpha);
  const px = -d[1], py = d[0], s = len * 0.42;
  line(tx, ty, tx - d[0] * s + px * s * 0.7, ty - d[1] * s + py * s * 0.7, col, lw, alpha);
  line(tx, ty, tx - d[0] * s - px * s * 0.7, ty - d[1] * s - py * s * 0.7, col, lw, alpha);
}
function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return m + ":" + (s < 10 ? "0" : "") + s;
}

// ---------- the room ----------
function drawWall() {
  rect(0, 54, W, 506, S.lights ? C.wall : "#0d1233");
  // brick courses, offset every other row
  for (let row = 0; row < 17; row++) {
    const y = 62 + row * 30;
    line(0, y, W, y, C.wallDk, 2, S.lights ? 0.8 : 0.5);
    for (let x = (row % 2) * 44; x < W; x += 88)
      line(x, y, x, y + 30, C.wallDk, 2, S.lights ? 0.55 : 0.35);
  }
  // warm wash from the hanging lamps, or neon spill in the dark
  // neon spill pools behind every sign, lights on or off
  circ(395, 160, 260, C.cyan, S.lights ? 0.07 : 0.10);
  circ(670, 160, 260, C.gold, S.lights ? 0.07 : 0.10);
  circ(925, 160, 240, C.magenta, S.lights ? 0.07 : 0.10);
  circ(367, 272, 210, C.green, S.lights ? 0.06 : 0.11);
  circ(140, 330, 190, "#ffb347", S.lights ? 0.08 : 0.05);
  if (S.lights) {
    for (const lx of [330, 700]) {
      for (let i = 5; i >= 1; i--) circ(lx, 150, i * 62, "#ffd98a", 0.028);
    }
  } else {
    circ(395, 155, 250, C.cyan, 0.10); circ(670, 155, 250, C.gold, 0.10);
    circ(925, 155, 230, C.magenta, 0.10);
    if (S.signFixed) circ(360, 265, 200, C.green, 0.11);
  }
  // ceiling beams + hanging lamps
  rect(0, 54, W, 16, "#0a0e28");
  for (const bx of [120, 470, 820, 1140]) rect(bx, 54, 26, 30, "#0a0e28");
  for (const lx of [330, 700]) {
    line(lx, 70, lx, 104, "#0a0e28", 4);
    ctx.fillStyle = S.lights ? "#2c3a75" : "#1a2250";
    ctx.beginPath(); ctx.moveTo(lx - 34, 128); ctx.lineTo(lx + 34, 128);
    ctx.lineTo(lx + 14, 102); ctx.lineTo(lx - 14, 102); ctx.closePath(); ctx.fill();
    circ(lx, 132, 9, S.lights ? "#ffe9a8" : "#39406e");
    if (S.lights) circ(lx, 132, 22, "#ffe9a8", 0.25);
  }
}
function ellipse(x, y, rx, ry, col, alpha) {
  ctx.globalAlpha = alpha; ctx.fillStyle = col; ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}
function drawFloor() {
  rect(0, 560, W, 88, S.lights ? C.floor : "#3a2010");
  for (let i = 0; i < 9; i++) line(0, 570 + i * 10, W, 570 + i * 10, C.floorDk, 2, 0.7);
  for (let x = 30; x < W; x += 150) line(x, 560, x - 26, 648, C.floorDk, 2, 0.5);
  // neon light pools spilled on the polished floor under each sign
  const pools = [[398, C.cyan], [670, C.gold], [923, C.magenta]];
  if (S.signFixed) pools.push([367, C.green]);
  for (const [px, col] of pools)
    for (const [rx, ry, a] of [[170, 30, 0.08], [118, 21, 0.12], [64, 12, 0.17]])
      ellipse(px, 602, rx, ry, col, a * (S.lights ? 0.8 : 1.35));
  ellipse(150, 596, 150, 26, "#ffb347", S.lights ? 0.13 : 0.05);
  for (const [px, col] of pools)
    for (let i = 0; i < 5; i++)
      line(px - 70 + i * 34, 578 + i * 13, px + 26 + i * 34, 578 + i * 13, col, 3.4, 0.20);
  if (S.door > 0.3) { // cold street light slanting in through the open shutter
    ctx.fillStyle = C.cyan;
    for (const a of [0.10, 0.15]) {
      ctx.globalAlpha = a; ctx.beginPath();
      ctx.moveTo(1040, 560); ctx.lineTo(1240, 560);
      ctx.lineTo(1280, 648); ctx.lineTo(880, 648); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  rect(0, 556, W, 6, "#0a0e28");
  // rug with a woven border
  rr(440, 606, 390, 36, 8, S.lights ? "#7a2048" : "#45122c", 0.92);
  strokeRR(412, 600, 446, 32, 6, C.gold, 2, 0.55);
  for (let x = 440; x < 850; x += 46) {
    ctx.fillStyle = C.cyan; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.moveTo(x, 608); ctx.lineTo(x + 10, 616); ctx.lineTo(x, 624);
    ctx.lineTo(x - 10, 616); ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
  }
}
function drawCables() {
  // Four numbered cables run over the signs: the code order, in plain sight.
  for (let i = 0; i < 4; i++) {
    const y = 82 + i * 0; // one trunk line, four coloured strands below it
    const yy = 84 + (i - 1.5) * 5;
    const flow = S.lights ? 0.85 : 1;
    line(46, yy, 1018, yy, SIGN_COLS[i], 3, 0.35 * flow);
    line(46, yy, 1018, yy, SIGN_COLS[i], 1.6, 0.95 * flow);
    if (!S.lights) { // pulses of light travelling the strand
      for (let p = 0; p < 3; p++) {
        const fx = 60 + ((S.t * 130 + p * 330 + i * 80) % 940);
        circ(fx, yy, 3.4, "#ffffff", 0.85); circ(fx, yy, 8, SIGN_COLS[i], 0.35);
      }
    }
    const tx = 196 + i * 118;
    rr(tx - 15, 92, 30, 24, 5, "#0d1338"); rr(tx - 15, 92, 30, 24, 5, SIGN_COLS[i], 0.20);
    strokeRR(tx - 15, 92, 30, 24, 5, SIGN_COLS[i], 2);
    text(String(i + 1), tx, 105, 16, SIGN_COLS[i], "center", true);
    line(tx, 92, tx, yy, SIGN_COLS[i], 2, 0.8);
  }
  text("CABLE ORDER", 46, 105, 12, "#8fa3d9", "left", true, 0.9);
}
function neonSign(x, y, w, h, label, col, dir, lit, sub) {
  // dark acrylic backplate on chains, so the tube glow does the talking
  line(x + 26, y, x + 26, y - 18, "#333d59", 3); line(x + w - 26, y, x + w - 26, y - 18, "#333d59", 3);
  const k = lit ? (S.lights ? 0.95 : 1) : 0;
  if (lit) for (const [pad, lw, a] of [[16, 16, 0.07], [9, 10, 0.13], [4, 6, 0.22]])
    strokeRR(x - pad, y - pad, w + pad * 2, h + pad * 2, 20, col, lw, a * k);
  rr(x, y, w, h, 10, "#090c14", 0.96);
  strokeRR(x, y, w, h, 10, lit ? col : "#39406e", 2, lit ? 0.55 : 0.8);
  neonText(label, x + w / 2 - (dir === null ? 0 : 28), y + h / 2 - (sub ? 10 : 0),
    label.length > 6 ? 38 : 50, col, "center", k);
  if (dir !== null) {
    const ax = x + w - 44, ay = y + h / 2 - (sub ? 10 : 0);
    if (lit) { arrow(ax, ay, dir, 23, col, 13, 0.30); arrow(ax, ay, dir, 23, col, 8, 0.95); }
    arrow(ax, ay, dir, 23, lit ? "#ffffff" : "#39406e", lit ? 3 : 6, lit ? 0.9 : 0.8);
  }
  if (sub) text(sub, x + w / 2, y + h - 18, 13, lit ? col : "#5a6699", "center", true, 0.9);
  // mounting screws
  for (const [sx, sy] of [[x + 12, y + 12], [x + w - 12, y + 12], [x + 12, y + h - 12], [x + w - 12, y + h - 12]])
    circ(sx, sy, 3, C.steelDk);
}
function drawSigns() {
  const flick = S.flicker > 0 && Math.sin(S.t * 40) > 0 ? 0.25 : 1;
  neonSign(272, 128, 252, 94, "ROOM 7", C.cyan, 1, true, "VACANCY");
  neonSign(544, 128, 252, 94, "3RD AVE", C.gold, 2, true, "DINER");
  neonSign(816, 128, 214, 94, "9 PM", C.magenta, 0, true, "OPEN LATE");
  // the dead green sign: cracked tube until repaired
  if (S.signFixed) {
    neonSign(272, 238, 190, 82, "5c", C.green, null, true, "COFFEE");
  } else {
    neonSign(272, 238, 190, 82, "5c", C.green, null, false, "COFFEE");
    line(330, 252, 356, 282, "#5a6699", 2, 0.9);
    line(356, 282, 344, 304, "#5a6699", 2, 0.9);
    if (flick < 1) neonText("5c", 367, 269, 46, C.green, "center", 0.3);
    text("DEAD TUBE", 367, 306, 11, "#8fa3d9", "center", true, 0.85);
  }
  // small extras for density: clock at nine, poster, open sign arrow board
  circ(108, 168, 40, C.cream); ring(108, 168, 40, C.woodDk, 6);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    line(108 + Math.cos(a) * 32, 168 + Math.sin(a) * 32,
      108 + Math.cos(a) * 37, 168 + Math.sin(a) * 37, C.ink, 2);
  }
  line(108, 168, 108, 142, C.ink, 4); line(108, 168, 126, 168, C.red, 3);
  circ(108, 168, 4, C.ink);
  rr(486, 238, 150, 104, 6, C.paper);
  text("GLASS &", 561, 266, 24, "#7a2048", "center", true);
  text("GLOW", 561, 294, 30, "#7a2048", "center", true);
  text("NEON REPAIRS", 561, 320, 12, "#5f3a1e", "center", true);
  line(500, 306, 622, 306, "#7a2048", 2, 0.6);
  rr(656, 238, 176, 62, 10, "#0c1130", 0.92);
  strokeRR(656, 238, 176, 62, 10, C.violet, 3, 0.9);
  neonText("BAR", 724, 269, 34, C.violet, "center", S.lights ? 0.9 : 1);
  line(774, 252, 802, 252, C.violet, 4, 0.95); line(774, 252, 788, 272, C.violet, 4, 0.95);
  line(802, 252, 788, 272, C.violet, 4, 0.95); line(788, 272, 788, 288, C.violet, 4, 0.95);
  line(776, 288, 800, 288, C.violet, 4, 0.95); circ(788, 246, 5, C.magenta, 0.95);
  // string of warm bulbs under the signs
  for (let i = 0; i <= 16; i++) {
    const x = 262 + i * 48, y = 338 + Math.sin(i * 0.9) * 7;
    if (i > 0) line(x - 48, 338 + Math.sin((i - 1) * 0.9) * 7, x, y, "#0a0e28", 2, 0.8);
    const cols = [C.gold, C.cyan, C.magenta, C.green];
    circ(x, y + 6, 4.5, S.lights ? cols[i % 4] : cols[i % 4], 0.95);
    circ(x, y + 6, 10, cols[i % 4], S.lights ? 0.14 : 0.3);
  }
}
function drawShelfAndBench() {
  // shelf of spare tubes, top left
  rect(44, 262, 196, 10, C.woodDk);
  const tubeCols = [C.cyan, C.magenta, C.gold, C.violet, C.coral, C.green];
  for (let i = 0; i < 6; i++) {
    const x = 62 + i * 30;
    rr(x, 216, 14, 46, 6, tubeCols[i], S.lights ? 0.85 : 0.95);
    rr(x + 3, 220, 4, 38, 2, "#ffffff", 0.5);
    rect(x + 2, 258, 10, 6, C.steelDk);
  }
  text("SPARE TUBES", 142, 284, 11, "#8fa3d9", "center", true, 0.85);
  // workbench with tools, drawer, stool
  rect(44, 486, 392, 18, C.wood); rect(44, 504, 392, 8, C.woodDk);
  for (const lx of [58, 404]) rect(lx, 512, 16, 52, C.woodDk);
  rr(70, 516, 150, 40, 4, "#6e4525"); strokeRR(70, 516, 150, 40, 4, C.woodDk, 2);
  circ(145, 536, 6, C.brass);
  text("DRAWER", 145, 536, 11, "#e8d9b0", "center", true, 0.0);
  // bench-top clutter: tube bender, jars, pliers, mug, blueprint
  rr(66, 448, 92, 38, 6, C.steelDk); circ(86, 467, 12, C.steel); circ(86, 467, 5, C.ink);
  line(98, 460, 146, 446, C.coral, 6); circ(148, 445, 7, C.coral);
  for (let i = 0; i < 3; i++) {
    const x = 176 + i * 34;
    rr(x, 452, 26, 34, 4, C.glass, 0.35); strokeRR(x, 452, 26, 34, 4, C.glass, 2, 0.7);
    circ(x + 13, 474, 6, [C.gold, C.magenta, C.cyan][i], 0.9);
  }
  rr(288, 458, 104, 28, 3, "#dceaff");
  line(296, 472, 330, 466, C.steelDk, 2); line(330, 466, 356, 476, C.steelDk, 2);
  line(356, 476, 384, 464, C.magenta, 2);
  text("WIRING", 340, 482, 10, C.steelDk, "center", true);
  rr(404, 462, 24, 24, 4, C.red); line(428, 468, 438, 474, C.red, 4);
  // goose-neck bench lamp at the bench end: warm pool against cold neon
  line(430, 486, 430, 448, "#2c3a75", 6); line(430, 448, 468, 428, "#2c3a75", 6);
  ctx.fillStyle = "#c95b2b"; ctx.beginPath();
  ctx.moveTo(446, 444); ctx.lineTo(492, 444); ctx.lineTo(478, 416); ctx.lineTo(460, 416);
  ctx.closePath(); ctx.fill();
  circ(469, 446, 7, S.lights ? "#ffe9a8" : "#8a6a3a");
  if (S.lights) {
    ctx.fillStyle = "#ffb347";
    for (const [spread, a] of [[92, 0.07], [62, 0.11], [34, 0.15]]) {
      ctx.globalAlpha = a; ctx.beginPath();
      ctx.moveTo(456, 448); ctx.lineTo(482, 448);
      ctx.lineTo(469 + spread, 548); ctx.lineTo(469 - spread, 548);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // stool + crates + plant
  circ(486, 540, 30, "#7a2048"); rect(478, 544, 16, 34, C.woodDk);
  line(462, 578, 510, 578, C.woodDk, 6);
  rr(856, 500, 74, 64, 4, "#6e4525"); strokeRR(856, 500, 74, 64, 4, C.woodDk, 3);
  line(856, 500, 930, 564, C.woodDk, 3, 0.7); line(930, 500, 856, 564, C.woodDk, 3, 0.7);
  rr(872, 446, 58, 54, 4, "#7d5230"); strokeRR(872, 446, 58, 54, 4, C.woodDk, 3);
  text("TUBES", 901, 473, 12, "#e8d9b0", "center", true, 0.9);
  rr(788, 522, 44, 42, 6, "#a84a2a");
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i - 3) * 0.34;
    line(810, 524, 810 + Math.cos(a) * 52, 524 + Math.sin(a) * 52, "#2e9e5b", 5);
    circ(810 + Math.cos(a) * 54, 524 + Math.sin(a) * 54, 7, "#3fbf72");
  }
}

function drawFuseBox() {
  const x = 64, y = 300, w = 156, h = 172;
  rr(x, y, w, h, 10, "#2c3a75"); strokeRR(x, y, w, h, 10, C.steel, 3);
  text("FUSE BOX", x + w / 2, y + 24, 17, C.cream, "center", true);
  text("LOCK 1", x + w / 2, y + 46, 12, C.gold, "center", true);
  if (S.fuseOpen) {
    rr(x + 14, y + 60, w - 28, 92, 8, "#141c44");
    if (!S.hasKey) { drawKey(x + w / 2, y + 100, 1.5); text("BRASS KEY", x + w / 2, y + 138, 13, C.brass, "center", true); }
    else {
      for (let i = 0; i < 3; i++) {
        const cx = x + 34 + i * 44, cy = y + 96;
        circ(cx, cy, 17, "#0c1130"); ring(cx, cy, 17, [C.cyan, C.gold, C.magenta][i], 3);
        arrow(cx, cy, DIAL_TARGET[i], 10, [C.cyan, C.gold, C.magenta][i], 4);
      }
      text("UNLOCKED", x + w / 2, y + 136, 13, C.green, "center", true);
    }
    circ(x + w - 18, y + 24, 7, C.green); circ(x + w - 18, y + 24, 14, C.green, 0.3);
  } else {
    for (let i = 0; i < 3; i++) {
      const cx = x + 34 + i * 44, cy = y + 104;
      circ(cx, cy, 19, "#141c44"); ring(cx, cy, 19, [C.cyan, C.gold, C.magenta][i], 3);
      arrow(cx, cy, S.dials[i], 11, [C.cyan, C.gold, C.magenta][i], 4);
      text(["ROOM", "AVE", "9 PM"][i], cx, cy + 34, 10, "#8fa3d9", "center", true);
    }
    text("CLICK TO TURN DIALS", x + w / 2, y + 156, 11, "#8fa3d9", "center", true);
    circ(x + w - 18, y + 24, 7, C.red); circ(x + w - 18, y + 24, 14, C.red, 0.3);
  }
  // conduit pipes running down to the bench
  line(x + 30, y + h, x + 30, 486, C.steelDk, 7);
  line(x + w - 30, y + h, x + w - 30, 486, C.steelDk, 7);
}
function drawKey(x, y, s) {
  ring(x - 16 * s, y, 9 * s, C.brass, 4 * s);
  line(x - 8 * s, y, x + 22 * s, y, C.brass, 5 * s);
  line(x + 14 * s, y, x + 14 * s, y + 9 * s, C.brass, 4 * s);
  line(x + 22 * s, y, x + 22 * s, y + 11 * s, C.brass, 4 * s);
}
function drawCabinet() {
  const x = 548, y = 372, w = 216, h = 188;
  rr(x, y, w, h, 10, "#3a2a18"); strokeRR(x, y, w, h, 10, C.wood, 4);
  rr(x + 14, y + 14, w - 28, h - 28, 6, "#101a42");
  // shelves of glowing tubes behind glass
  const cols = [C.magenta, C.cyan, C.gold, C.violet, C.coral, C.green];
  for (let shelf = 0; shelf < 2; shelf++) {
    const sy = y + 92 + shelf * 58;
    rect(x + 20, sy, w - 40, 7, C.woodDk);
    for (let i = 0; i < 5; i++) {
      const tx = x + 38 + i * 34;
      const isPrize = shelf === 0 && i === 2;
      if (isPrize && (S.hasTube || S.tubeUsed)) continue;
      rr(tx, sy - 44, 15, 44, 7, isPrize ? C.green : cols[(i + shelf * 2) % 6],
        isPrize ? 1 : 0.75);
      rr(tx + 3, sy - 40, 4, 36, 2, "#ffffff", 0.55);
      if (isPrize) { circ(tx + 7, sy - 22, 30, C.green, 0.16); }
    }
  }
  if (S.cabinetOpen) {
    // door swung open to the left, glass catching the light
    ctx.fillStyle = "rgba(160,220,255,0.20)";
    ctx.beginPath(); ctx.moveTo(x + 8, y + 10); ctx.lineTo(x - 58, y + 34);
    ctx.lineTo(x - 58, y + h - 22); ctx.lineTo(x + 8, y + h - 10); ctx.closePath(); ctx.fill();
    strokeRR(x - 58, y + 30, 8, h - 56, 3, C.wood, 3);
    text("OPEN", x + w / 2, y + h - 20, 13, C.green, "center", true);
  } else {
    // glass reflections + padlock
    ctx.fillStyle = "rgba(190,233,255,0.16)";
    ctx.beginPath(); ctx.moveTo(x + 40, y + h - 16); ctx.lineTo(x + 110, y + 14);
    ctx.lineTo(x + 148, y + 14); ctx.lineTo(x + 78, y + h - 16); ctx.closePath(); ctx.fill();
    line(x + w / 2, y + 14, x + w / 2, y + h - 14, C.woodDk, 5);
    const px = x + w / 2, py = y + h / 2 + 16;
    ring(px, py - 22, 17, C.steel, 7);
    rr(px - 26, py - 14, 52, 46, 8, C.brass); strokeRR(px - 26, py - 14, 52, 46, 8, C.brassDk, 3);
    circ(px, py + 4, 7, C.ink); rect(px - 3, py + 6, 6, 13, C.ink);
    text("LOCK 2", px, y + 30, 13, C.gold, "center", true);
  }
}
function drawDoor() {
  const x = 1032, y = 128, w = 212, h = 432;
  // street behind the shutter
  rr(x, y, w, h, 8, "#0a1a3d");
  circ(x + 168, y + 52, 24, "#f4f9ff"); circ(x + 158, y + 46, 20, "#0a1a3d");
  for (let i = 0; i < 5; i++) { // rooftops + lit windows
    const bx = x + 6 + i * 42, bh = 90 + (i % 3) * 46;
    rect(bx, y + 210 - bh, 38, bh + 120, "#12265c");
    for (let wy = 0; wy < 5; wy++) for (let wx = 0; wx < 2; wx++)
      if ((i * 7 + wy * 3 + wx) % 3) rect(bx + 7 + wx * 16, y + 222 - bh + wy * 24, 9, 12, C.gold, 0.9);
  }
  rect(x, y + 330, w, h - 330, "#16294f"); // wet street
  for (let i = 0; i < 6; i++) rect(x + 14 + i * 34, y + 352 + (i % 3) * 26, 22, 4,
    [C.cyan, C.magenta, C.gold][i % 3], 0.4);
  neonText("CAFE", x + 58, y + 120, 26, C.magenta, "center", 0.95);
  neonText("HOTEL", x + 160, y + 168, 22, C.cyan, "center", 0.95);
  if (S.door > 0.05) { // rain
    for (const r of S.rain) {
      const rx = x + 8 + r.x * (w - 16);
      const ry = y + ((r.y + S.t * r.v * 0.55) % 1) * h;
      line(rx, ry, rx - 4, ry + 13, "#bfe9ff", 1.6, 0.55);
    }
  }
  // shutter slats, rolled up by S.door; three-tone corrugation + sheen
  const openH = S.door * (h - 46);
  for (let sy = y + openH; sy < y + h - 8; sy += 22) {
    rect(x + 4, sy, w - 8, 22, "#5d72ab");
    rect(x + 4, sy, w - 8, 5, "#9db1d9");
    rect(x + 4, sy + 17, w - 8, 5, "#2c3a63");
  }
  if (S.door < 0.9) { // diagonal sheen across the closed shutter
    ctx.fillStyle = "#ffffff";
    for (const [ox, a] of [[30, 0.07], [96, 0.05]]) {
      ctx.globalAlpha = a; ctx.beginPath();
      ctx.moveTo(x + ox, y + h); ctx.lineTo(x + ox + 44, y + h);
      ctx.lineTo(x + ox + 120, y + openH); ctx.lineTo(x + ox + 76, y + openH);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    rr(x + w / 2 - 36, y + h - 30, 72, 12, 6, "#8fa3d9"); // pull handle
  }
  if (S.door < 0.95) {
    rr(x + 22, y + h - 84, w - 44, 40, 6, "#0c1130", 0.9);
    neonText("EXIT", x + w / 2, y + h - 64, 30, C.green, "center", 0.95);
  }
  strokeRR(x, y, w, h, 8, C.steelDk, 6);
  // roller drum housing above the shutter + status lamp
  rr(x - 8, y - 34, w + 16, 32, 10, "#343e5c");
  rect(x - 8, y - 30, w + 16, 7, "#56668f"); rect(x - 8, y - 10, w + 16, 7, "#181e2e");
  const lampCol = S.escaped ? C.green : C.red;
  circ(x + 26, y - 18, 8, lampCol); circ(x + 26, y - 18, 17, lampCol, 0.30);
  text(S.escaped ? "OPEN" : "LOCKED", x + 44, y - 18, 15, lampCol, "left", true);
  text("EXIT", x + w - 10, y - 18, 14, "#b9c6ee", "right", true);
  // wall keypad beside the door
  const kx = 948, ky = 330;
  rr(kx, ky, 66, 104, 8, "#1a2250"); strokeRR(kx, ky, 66, 104, 8, C.steel, 3);
  rr(kx + 9, ky + 10, 48, 24, 4, "#0a2e1e");
  text(S.escaped ? "OPEN" : (S.code || "----"), kx + 33, ky + 23, 15,
    S.escaped ? C.green : "#7dffb0", "center", true);
  for (let r2 = 0; r2 < 3; r2++) for (let c2 = 0; c2 < 3; c2++)
    circ(kx + 18 + c2 * 15, ky + 50 + r2 * 16, 5, C.steel);
  text("LOCK 3", kx + 33, ky - 14, 12, C.gold, "center", true);
  // pull cord for the lights
  line(250, 84, 250, 232, "#c9b48a", 3);
  circ(250, 240, 9, C.coral); ring(250, 240, 9, "#a83c1c", 2);
  text(S.lights ? "LIGHTS" : "NEON", 250, 264, 11, "#8fa3d9", "center", true);
}
function drawSparksAndDust() {
  for (const d of S.dust) {
    const tw = 0.25 + 0.2 * Math.sin(S.t * 1.4 + d.ph);
    circ(d.x, d.y + Math.sin(S.t * 0.5 + d.ph) * 6, d.r, "#ffe9a8", S.lights ? tw : tw * 0.5);
  }
  for (const p of S.sparks) {
    circ(p.x, p.y, p.r, p.col, clamp(p.life, 0, 1));
    circ(p.x, p.y, p.r * 2.6, p.col, clamp(p.life, 0, 1) * 0.3);
  }
}
function burst(x, y, col, n) {
  for (let i = 0; i < (n || 26); i++) {
    const a = rnd() * Math.PI * 2, v = 40 + rnd() * 170;
    S.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50,
      r: 1.6 + rnd() * 2.6, col, life: 0.7 + rnd() * 0.7 });
  }
}

// ---------- HUD, inventory, panels ----------
function drawHUD() {
  rect(0, 0, W, 54, "#0a0e28");
  line(0, 54, W, 54, C.magenta, 2, 0.7);
  neonText("GLASS & GLOW", 22, 28, 20, C.cyan, "left", 0.95);
  text(objective(), 668, 28, 16, C.cream, "center", true);
  // three lock pips
  for (let i = 0; i < 3; i++) {
    const x = 1024 + i * 34;
    ring(x, 22, 9, i < locksDone() ? C.green : C.steelDk, 4);
    rr(x - 10, 26, 20, 16, 4, i < locksDone() ? C.green : C.steelDk);
    circ(x, 34, 3.4, C.ink);
  }
  text(fmtTime(S.elapsed), 1150, 28, 20, C.gold, "center", true);
  rr(1196, 12, 68, 30, 8, "#1a2250"); strokeRR(1196, 12, 68, 30, 8, C.gold, 2);
  text("HINT", 1230, 28, 15, C.gold, "center", true);
}
function inventoryItems() {
  const items = [];
  if (S.hasKey) items.push({ id: "key", name: S.keyUsed ? "Brass key (used)" : "Brass key" });
  if (S.hasTube) items.push({ id: "tube", name: "Green neon tube" });
  if (S.signFixed) items.push({ id: "note", name: "Cable order note" });
  return items;
}
function drawInventory() {
  rect(0, 648, W, 72, "#0a0e28");
  line(0, 648, W, 648, C.cyan, 2, 0.6);
  text("INVENTORY", 24, 684, 15, "#8fa3d9", "left", true);
  const items = inventoryItems();
  for (let i = 0; i < 4; i++) {
    const x = 150 + i * 92, y = 656;
    rr(x, y, 80, 56, 10, "#141c44");
    const it = items[i];
    strokeRR(x, y, 80, 56, 10,
      it && S.selected === it.id ? C.gold : "#2c3a75", it && S.selected === it.id ? 4 : 2);
    if (!it) { text("-", x + 40, y + 28, 18, "#39406e", "center", true); continue; }
    if (it.id === "key") {
      ctx.globalAlpha = S.keyUsed ? 0.38 : 1; drawKey(x + 40, y + 28, 1.15); ctx.globalAlpha = 1;
      if (S.keyUsed) text("USED", x + 40, y + 48, 10, C.green, "center", true);
    }
    if (it.id === "tube") {
      rr(x + 30, y + 8, 20, 40, 9, C.green); rr(x + 35, y + 12, 5, 32, 2, "#ffffff", 0.6);
      circ(x + 40, y + 28, 30, C.green, 0.15);
    }
    if (it.id === "note") {
      rr(x + 16, y + 10, 48, 36, 3, C.paper);
      SIGN_COLS.forEach((c, j) => circ(x + 26 + j * 10, y + 24, 4, c));
      text("1 2 3 4", x + 40, y + 38, 11, C.ink, "center", true);
    }
  }
  const sel = items.find(i => i.id === S.selected);
  text(sel ? "Selected: " + sel.name : (items.length ? "Click an item to select it" : "Nothing yet - search the room"),
    540, 684, 16, sel ? C.gold : "#8fa3d9", "left", true);
  text("H hint   L lights   R restart   M mute", 1256, 684, 14, "#8fa3d9", "right", true);
  if (S.msgT > 0 && S.msg) {
    const w = Math.min(860, 60 + S.msg.length * 9.4);
    rr(640 - w / 2, 600, w, 40, 12, "#0c1130", 0.94);
    strokeRR(640 - w / 2, 600, w, 40, 12, C.gold, 2);
    text(S.msg, 640, 621, 17, C.cream, "center", true);
  }
  if (S.hover && S.mode === "play" && !S.panel) {
    text(S.hover, 640, 584, 14, C.cyan, "center", true, 0.95);
  }
}
function panelFrame(title, sub) {
  rect(0, 54, W, 594, "#05071a", 0.62);
  rr(320, 128, 640, 452, 20, "#141c44");
  strokeRR(320, 128, 640, 452, 20, C.cyan, 3);
  neonText(title, 640, 172, 34, C.cyan, "center", 0.95);
  text(sub, 640, 208, 16, "#b9c6ee", "center", true);
  rr(896, 144, 44, 44, 10, "#1a2250"); strokeRR(896, 144, 44, 44, 10, C.steel, 2);
  text("X", 918, 167, 20, C.cream, "center", true);
}
function drawFusePanel() {
  panelFrame("FUSE BOX DIALS", "Turn each dial the way its sign points. Click a dial to rotate it.");
  const names = ["ROOM 7", "3RD AVE", "9 PM"], cols = [C.cyan, C.gold, C.magenta];
  for (let i = 0; i < 3; i++) {
    const cx = 480 + i * 160, cy = 360;
    circ(cx, cy, 66, "#0c1130"); ring(cx, cy, 66, cols[i], 5);
    ring(cx, cy, 52, cols[i], 2, 0.45);
    for (let d = 0; d < 4; d++) {
      const a = d * Math.PI / 2 - Math.PI / 2;
      circ(cx + Math.cos(a) * 58, cy + Math.sin(a) * 58, 4, "#8fa3d9");
    }
    arrow(cx, cy, S.dials[i], 34, cols[i], 11);
    circ(cx, cy, 10, C.steel);
    neonText(names[i], cx, 466, 24, cols[i], "center", 0.9);
    text(["UP", "RIGHT", "DOWN", "LEFT"][S.dials[i]], cx, 498, 15, C.cream, "center", true);
  }
  text("The arrows on the wall are the combination.", 640, 542, 16, C.gold, "center", true);
}
function drawKeypadPanel() {
  panelFrame("SHUTTER KEYPAD", "Four digits. The numbered cables know the order.");
  const shake = S.codeShake > 0 ? Math.sin(S.t * 46) * 7 * S.codeShake : 0;
  rr(490 + shake, 226, 300, 58, 12, "#0a2e1e");
  strokeRR(490 + shake, 226, 300, 58, 12, C.green, 3);
  const shown = (S.code + "----").slice(0, 4).split("").join(" ");
  text(shown, 640 + shake, 256, 42, "#7dffb0", "center", true);
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "GO"];
  keys.forEach((k, i) => {
    const x = 520 + (i % 3) * 88, y = 298 + Math.floor(i / 3) * 58;
    rr(x, y, 72, 50, 12, k === "GO" ? "#14532d" : "#1a2250");
    strokeRR(x, y, 72, 50, 12, k === "GO" ? C.green : C.steel, 2);
    text(k, x + 36, y + 26, 24, k === "GO" ? C.green : C.cream, "center", true);
  });
  // cable colour reminder along the bottom of the panel
  SIGN_COLS.forEach((c, i) => {
    circ(556 + i * 56, 542, 13, c);
    text(String(i + 1), 556 + i * 56, 543, 15, C.ink, "center", true);
  });
  text("gold    cyan    green    magenta", 640, 574, 13, "#8fa3d9", "center", true);
}
function drawTitle() {
  rect(0, 54, W, 594, "#05071a", 0.45);
  rr(290, 150, 700, 392, 24, "#0c1130", 0.94);
  strokeRR(290, 150, 700, 392, 24, C.magenta, 3);
  neonText("GLASS & GLOW", 640, 226, 66, C.magenta, "center", 1);
  neonText("a neon sign workshop escape", 640, 282, 26, C.cyan, "center", 0.95);
  text("Closing time. The shutter is down, the street is wet,", 640, 336, 19, C.cream, "center", true);
  text("and every sign in the shop is pointing at something.", 640, 364, 19, C.cream, "center", true);
  text("Three locks. One room. A clue in plain sight.", 640, 404, 19, C.gold, "center", true);
  rr(500, 436, 280, 58, 16, "#14532d"); strokeRR(500, 436, 280, 58, 16, C.green, 3);
  text("CLICK TO ESCAPE", 640, 466, 24, C.green, "center", true);
  text("Mouse + keyboard - H for a hint if you stall", 640, 520, 15, "#8fa3d9", "center", true);
}
function drawWin() {
  // slim floor banner only: signs, open shutter and rainy street stay in frame
  rr(190, 552, 780, 88, 18, "#0a0e1c", 0.93);
  strokeRR(190, 552, 780, 88, 18, C.green, 3);
  strokeRR(184, 546, 792, 100, 20, C.green, 8, 0.16);
  neonText("YOU ESCAPED", 420, 588, 44, C.green, "center", 1);
  text("Time " + fmtTime(S.elapsed) + "  -  Clicks " + S.clicks + "  -  Hints " + S.hints,
    420, 622, 18, C.gold, "center", true);
  rr(700, 570, 230, 52, 14, "#1a2250"); strokeRR(700, 570, 230, 52, 14, C.cyan, 3);
  text("PLAY AGAIN (R)", 815, 597, 20, C.cyan, "center", true);
  ctx.save(); ctx.translate(1138, 596); ctx.rotate(-0.18);
  strokeRR(-92, -28, 184, 56, 10, C.coral, 5, 0.9);
  text("OPEN LATE", 0, 2, 27, C.coral, "center", true, 0.9);
  ctx.restore();
}

// ---------- interaction ----------
const HOTSPOTS = [
  { id: "fuse", label: "Fuse box - lock 1", x: 64, y: 300, w: 156, h: 172 },
  { id: "cabinet", label: "Glass cabinet - lock 2", x: 548, y: 372, w: 216, h: 188 },
  { id: "keypad", label: "Shutter keypad - lock 3", x: 948, y: 330, w: 66, h: 104 },
  { id: "door", label: "Shutter door", x: 1032, y: 128, w: 212, h: 432 },
  { id: "greensign", label: "Dead green sign: 5c COFFEE", x: 272, y: 238, w: 190, h: 82 },
  { id: "cord", label: "Pull cord - lights on / neon only", x: 228, y: 200, w: 46, h: 76 },
  { id: "signs", label: "Neon signs - look at the arrows", x: 272, y: 128, w: 758, h: 94 },
  { id: "drawer", label: "Workbench drawer", x: 70, y: 516, w: 150, h: 40 },
  { id: "hintbtn", label: "Hint", x: 1196, y: 12, w: 68, h: 30 },
];
function hotspotAt(x, y) {
  for (const h of HOTSPOTS)
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  return null;
}
function tryCode() {
  if (S.code.length < 4) { say("Four digits. The cables are numbered 1 to 4."); blip(220, 0.12); return; }
  if (S.code === CODE && !S.signFixed) {
    S.codeShake = 1; S.code = ""; blip(200, 0.2, "sawtooth", 0.05);
    say("The keypad accepts it, but the shutter motor is dead. Something green is still dark.");
  } else if (S.code === CODE) {
    S.escaped = true; S.panel = null; chord();
    burst(1138, 300, C.green, 44); burst(1138, 420, C.cyan, 30);
    say("3759. The shutter rattles up into the rain.");
  } else {
    S.codeShake = 1; S.code = ""; blip(160, 0.25, "sawtooth", 0.06);
    say("Buzz. Wrong code. Read the signs in cable order: gold, cyan, green, magenta.");
  }
}
function pressKey(k) {
  if (k === "C") { S.code = ""; blip(440, 0.06); }
  else if (k === "GO") tryCode();
  else if (S.code.length < 4) { S.code += k; blip(520 + Number(k) * 40, 0.07); if (S.code.length === 4) tryCode(); }
}
function checkDials() {
  if (S.dials.every((d, i) => d === DIAL_TARGET[i])) {
    S.fuseOpen = true; S.panel = null; chord();
    burst(142, 386, C.gold, 36);
    say("Right, down, up. The fuse box clicks open - a brass key!");
  }
}
function clickRoom(x, y) {
  const h = hotspotAt(x, y);
  if (!h) { say("Just brick, dust and somebody else's signs."); return; }
  if (h.id === "hintbtn") { hint(); return; }
  if (h.id === "cord") {
    S.lights = !S.lights; blip(S.lights ? 740 : 380, 0.1, "triangle");
    say(S.lights ? "Lights on. The cables still glow faintly." :
      "Neon only. Watch the numbered cables pulse - that order matters.");
    return;
  }
  if (h.id === "fuse") {
    if (!S.fuseOpen) { S.panel = "fuse"; blip(500, 0.07); }
    else if (!S.hasKey) {
      S.hasKey = true; S.selected = "key"; blip(880, 0.14, "triangle");
      burst(142, 400, C.brass, 20);
      say("Brass key taken. It is selected in your inventory.");
    } else say("The fuse box is empty. The dials still point right, down, up.");
    return;
  }
  if (h.id === "cabinet") {
    if (S.cabinetOpen) {
      if (!S.hasTube && !S.tubeUsed) {
        S.hasTube = true; S.selected = "tube"; blip(880, 0.14, "triangle");
        burst(656, 430, C.green, 24);
        say("Green neon tube taken, still warm. One sign out there is dead.");
      } else say("Rows of spare tubes. You already took the green one.");
    } else if (S.selected === "key" && S.hasKey) {
      S.cabinetOpen = true; S.keyUsed = true; chord();
      burst(656, 470, C.brass, 34);
      say("The padlock snaps open. Inside: a fresh green tube.");
    } else if (S.hasKey) say("Select the brass key in your inventory first.");
    else say("Padlocked. The green tube inside glows through the glass.");
    return;
  }
  if (h.id === "greensign") {
    if (S.signFixed) say("5c COFFEE, glowing green. Gold 3, cyan 7, green 5, magenta 9.");
    else if (S.selected === "tube" && S.hasTube) {
      S.signFixed = true; S.hasTube = false; S.tubeUsed = true; S.selected = "note";
      chord(); burst(367, 279, C.green, 46);
      say("The new tube hums, catches, and blazes: 5c COFFEE!");
    } else if (S.hasTube) say("Select the green tube, then click the dead sign.");
    else say("Cracked and dark. It needs a fresh green tube.");
    return;
  }
  if (h.id === "keypad" || h.id === "door") {
    if (S.escaped) say("Rainy street, cafe light. Freedom smells like coffee.");
    else { S.panel = "keypad"; blip(500, 0.07); }
    return;
  }
  if (h.id === "signs") {
    say("ROOM 7 points right. 3RD AVE points down. 9 PM points up. Numbers: 7, 3, 9.");
    return;
  }
  if (h.id === "drawer") {
    say("Screws, wire offcuts, and a note: 'cables tell the order'.");
    return;
  }
}
function clickPanel(x, y) {
  if (x >= 896 && x <= 940 && y >= 144 && y <= 188) { S.panel = null; blip(400, 0.06); return; }
  if (S.panel === "fuse") {
    for (let i = 0; i < 3; i++) {
      const cx = 480 + i * 160, cy = 360;
      if (Math.hypot(x - cx, y - cy) <= 70) {
        S.dials[i] = (S.dials[i] + 1) % 4;
        blip(560 + i * 120, 0.08, "triangle");
        checkDials();
        return;
      }
    }
  } else if (S.panel === "keypad") {
    const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "GO"];
    for (let i = 0; i < 12; i++) {
      const kx = 520 + (i % 3) * 88, ky = 298 + Math.floor(i / 3) * 58;
      if (x >= kx && x <= kx + 72 && y >= ky && y <= ky + 50) { pressKey(keys[i]); return; }
    }
  }
}
function clickInventory(x, y) {
  const items = inventoryItems();
  for (let i = 0; i < items.length; i++) {
    const sx = 150 + i * 92;
    if (x >= sx && x <= sx + 80 && y >= 656 && y <= 712) {
      S.selected = S.selected === items[i].id ? null : items[i].id;
      blip(700, 0.06, "triangle");
      say(items[i].name + (S.selected ? " selected." : " put away."));
      return true;
    }
  }
  return false;
}
function onClick(x, y) {
  S.clicks++;
  if (S.mode === "title") {
    S.mode = "play"; S.elapsed = 0;
    say("The shutter is down. Three locks between you and the street.");
    blip(660, 0.12, "triangle");
    return;
  }
  if (S.mode === "win") { reset(); return; }
  if (y >= 648 && clickInventory(x, y)) return;
  if (S.panel) { clickPanel(x, y); return; }
  clickRoom(x, y);
}
function reset() {
  Object.assign(S, {
    mode: "play", lights: true, panel: null, dials: [0, 3, 2], fuseOpen: false,
    hasKey: false, keyUsed: false, cabinetOpen: false, hasTube: false,
    tubeUsed: false, signFixed: false, code: "", door: 0, escaped: false,
    selected: null, clicks: 0, hints: 0, elapsed: 0, sparks: [],
  });
  say("Back inside. Three locks, one room, signs pointing.");
}

// ---------- update / draw ----------
function update(dt) {
  S.t += dt;
  if (S.mode === "play" && !S.escaped) S.elapsed += dt;
  if (S.msgT > 0) S.msgT -= dt;
  if (S.codeShake > 0) S.codeShake = Math.max(0, S.codeShake - dt * 2.2);
  S.flicker = (!S.signFixed && Math.sin(S.t * 0.7) > 0.93) ? 1 : 0;
  if (S.escaped && S.door < 1) S.door = Math.min(1, S.door + dt * 0.45);
  if (S.escaped && S.door >= 1 && S.mode === "play") S.mode = "win";
  for (const p of S.sparks) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt;
  }
  S.sparks = S.sparks.filter(p => p.life > 0);
  // a gentle nudge if the room stalls for a while
  if (S.mode === "play" && !S.escaped && S.elapsed > 75 && S.hints === 0 && S.hintAt === 0) {
    S.hintAt = 1; say("Stuck? Press H - the signs are more talkative than they look.");
  }
}
function draw() {
  drawWall(); drawCables(); drawSigns(); drawShelfAndBench();
  drawFuseBox(); drawCabinet(); drawDoor(); drawFloor();
  drawSparksAndDust();
  if (!S.lights) rect(0, 54, W, 594, "#04061a", 0.18);
  drawHUD(); drawInventory();
  if (S.panel === "fuse") drawFusePanel();
  if (S.panel === "keypad") drawKeypadPanel();
  if (S.mode === "title") drawTitle();
  if (S.mode === "win") drawWin();
}

// ---------- showcase states for screenshots ----------
function setupShot(name) {
  S.mode = "play"; S.t = 3.2; S.elapsed = 96; S.clicks = 14;
  if (name === "title") { S.mode = "title"; S.elapsed = 0; }
  if (name === "play" || name === "neon") {
    // cover: warm workshop, every sign lit; neon: same room, lights killed
    S.lights = name === "play";
    S.fuseOpen = true; S.dials = [1, 2, 0]; S.hasKey = true; S.keyUsed = true;
    S.cabinetOpen = true; S.tubeUsed = true; S.signFixed = true;
    S.selected = "note"; S.code = "37";
    say(S.lights ? "All four signs humming. Match the cable numbers to the neon digits."
      : "Neon only. Watch the numbered cables pulse - that order matters.");
  }
  if (name === "dial") {
    S.dials = [1, 0, 2]; S.panel = "fuse"; S.elapsed = 38; S.clicks = 5;
    say("ROOM 7 points right. 3RD AVE points down. 9 PM points up.");
  }
  if (name === "keypad") {
    S.fuseOpen = true; S.dials = [1, 2, 0]; S.hasKey = true; S.keyUsed = true;
    S.cabinetOpen = true; S.tubeUsed = true; S.signFixed = true;
    S.selected = "note"; S.panel = "keypad"; S.code = "37";
    say("Green sign lit: 5c. Now read the cables in order.");
  }
  if (name === "win") {
    S.fuseOpen = true; S.dials = [1, 2, 0]; S.hasKey = true; S.keyUsed = true;
    S.cabinetOpen = true; S.tubeUsed = true; S.signFixed = true;
    S.escaped = true; S.door = 1; S.mode = "win"; S.elapsed = 187; S.hints = 1;
    burst(1138, 200, C.green, 22);
  }
}
if (SHOT) { setupShot(SHOT); draw(); }
else {
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt); draw(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// ---------- input ----------
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
}
if (canvas.addEventListener) {
  canvas.addEventListener("pointerdown", e => { const [x, y] = toGame(e); onClick(x, y); });
  canvas.addEventListener("pointermove", e => {
    const [x, y] = toGame(e);
    const h = S.panel ? null : hotspotAt(x, y);
    S.hover = h ? h.label : null;
    canvas.style.cursor = h ? "pointer" : "default";
  });
}
if (typeof document !== "undefined" && document.addEventListener) {
  document.addEventListener("keydown", e => {
    const k = e.key;
    if (S.mode === "title" && (k === "Enter" || k === " ")) { onClick(640, 466); return; }
    if ((k === "r" || k === "R") && !S.panel) { reset(); return; }
    if (k === "m" || k === "M") { S.muted = !S.muted; say(S.muted ? "Muted." : "Sound on."); return; }
    if (k === "h" || k === "H") { hint(); return; }
    if (k === "l" || k === "L") { clickRoom(250, 240); return; }
    if (k === "Escape") { S.panel = null; return; }
    if (S.panel === "keypad" && /^[0-9]$/.test(k)) pressKey(k);
    if (S.panel === "keypad" && k === "Enter") tryCode();
    if (S.panel === "keypad" && k === "Backspace") S.code = S.code.slice(0, -1);
    if (S.panel === "fuse" && ["1", "2", "3"].includes(k)) {
      const i = Number(k) - 1; S.dials[i] = (S.dials[i] + 1) % 4; checkDials();
    }
  });
}
