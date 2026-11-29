// Canvas renderer for Duel Dapur Panas. Pure drawing from the match state
// plus a frame counter; nothing here touches Math.random() or the clock, so
// a screenshot of a given tick is always the same pixels.

import { VIEW_W, VIEW_H, FLOOR_Y, FIGHTERS, CONTROLS, MOVES } from './data.js';

const SKY_TOP = '#2b1a4d';
const SKY_MID = '#7a2d4d';
const SKY_LOW = '#e8682a';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(ctx, frame) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(0.55, SKY_MID);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, FLOOR_Y + 2);
  // Low sun.
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.arc(1050, 150, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 217, 122, 0.25)';
  ctx.beginPath();
  ctx.arc(1050, 150, 62, 0, Math.PI * 2);
  ctx.fill();
  // Distant rooftops.
  ctx.fillStyle = '#3a2150';
  const roofs = [[0, 300, 210, 110], [190, 322, 260, 88], [430, 306, 200, 104], [620, 326, 240, 84], [850, 312, 220, 98], [1060, 324, 220, 86]];
  for (const [x, y, w, h] of roofs) {
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 8, y);
    ctx.lineTo(x + w / 2, y - 26);
    ctx.lineTo(x + w + 8, y);
    ctx.closePath();
    ctx.fill();
  }
  // String lights across the top.
  ctx.strokeStyle = '#1d1030';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(VIEW_W / 2, 78, VIEW_W, 22);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const x = t * VIEW_W;
    const y = 26 + Math.sin(t * Math.PI) * 44 - 6 + Math.sin(frame * 0.03 + i * 1.3) * 2;
    ctx.fillStyle = ['#ffd23f', '#ff5a5a', '#7CFC98', '#9fd8ff'][i % 4];
    ctx.beginPath();
    ctx.arc(x, y + 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Warung stalls left and right.
  drawStall(ctx, 28, 258, 'SATE', '#ff8c42');
  drawStall(ctx, 1080, 258, 'SOTO', '#2ec4b6');
  // Floor: warm tiles.
  ctx.fillStyle = '#5a2e1e';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, VIEW_H - FLOOR_Y);
  ctx.fillStyle = '#6e3a26';
  for (let x = 0; x < VIEW_W; x += 80) ctx.fillRect(x, FLOOR_Y, 2, VIEW_H - FLOOR_Y);
  ctx.fillStyle = '#7d452e';
  ctx.fillRect(0, FLOOR_Y, VIEW_W, 4);
  ctx.fillStyle = 'rgba(255, 220, 150, 0.12)';
  ctx.fillRect(0, FLOOR_Y + 4, VIEW_W, 3);
  // Centre line + chalk circle.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(VIEW_W / 2, FLOOR_Y + 8);
  ctx.lineTo(VIEW_W / 2, VIEW_H - 4);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, FLOOR_Y + 34, 150, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Steam from the pots.
  for (let i = 0; i < 3; i++) {
    const sx = 90 + i * 26;
    const rise = (frame * 0.6 + i * 31) % 46;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.22 - rise * 0.004})`;
    ctx.beginPath();
    ctx.arc(sx + Math.sin(frame * 0.05 + i * 2) * 4, 252 - rise, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStall(ctx, x, y, label, color) {
  ctx.fillStyle = '#3d1f14';
  ctx.fillRect(x, y + 62, 172, 82);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 8, y + 66);
  ctx.lineTo(x + 86, y + 22);
  ctx.lineTo(x + 180, y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + 86, y + 58);
  ctx.fillStyle = '#2a140c';
  ctx.fillRect(x + 14, y + 74, 144, 56);
  // Pots and chili baskets on the counter.
  ctx.fillStyle = '#c9c9c9';
  ctx.fillRect(x + 30, y + 52, 34, 18);
  ctx.fillStyle = '#ff5a3c';
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(x + 108 + i * 9, y + 66, 5, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Draw one fighter. Local space faces +x; caller mirrors with scale().
function drawFighter(ctx, f, frame) {
  const def = f.def;
  const bob = f.state === 'idle' ? Math.sin(frame * 0.08 + f.x * 0.01) * 1.5 : 0;
  ctx.save();
  ctx.translate(f.x, f.y);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.scale(f.facing, 1);

  if (f.state === 'ko') {
    // Fallen chef: lying on the floor, hat off, X eyes.
    ctx.rotate(-0.12);
    ctx.fillStyle = def.color;
    rr(ctx, -44, -26, 88, 26, 10);
    ctx.fill();
    ctx.fillStyle = def.skin;
    ctx.beginPath();
    ctx.arc(52, -14, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(66, -22, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(47, -18); ctx.lineTo(57, -10);
    ctx.moveTo(57, -18); ctx.lineTo(47, -10);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const crouch = f.state === 'block' ? 6 : 0;
  const lean = f.state === 'hit' ? -0.18 : f.state === 'walk' ? 0.08 : 0;
  ctx.translate(0, -crouch + bob);
  ctx.rotate(lean);

  // Legs.
  ctx.fillStyle = '#2b2b3a';
  ctx.fillRect(-16, -34, 13, 34);
  ctx.fillRect(4, -34, 13, 34);
  // Apron body.
  ctx.fillStyle = def.color;
  rr(ctx, -24, -78, 48, 48, 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(-24, -58, 48, 6);
  // Belt + pocket.
  ctx.fillStyle = def.dark;
  ctx.fillRect(-24, -36, 48, 6);
  ctx.fillStyle = def.accent;
  ctx.fillRect(8, -52, 12, 12);

  // Arms depend on state.
  const armY = -66;
  ctx.strokeStyle = def.skin;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  if (f.state === 'attack' && f.atk) {
    const move = MOVES[f.atk.move];
    const t = f.atk.t;
    const ext = t <= move.startup ? (t / move.startup) * 0.6 : t <= move.startup + move.active ? 1 : 0.7;
    const reach = f.atk.move === 'kick' ? 66 * ext : 52 * ext;
    // Rear arm stays guarding.
    ctx.beginPath(); ctx.moveTo(-6, armY); ctx.lineTo(-20, armY + 16); ctx.stroke();
    // Strike arm + weapon.
    ctx.beginPath(); ctx.moveTo(8, armY); ctx.lineTo(8 + reach, armY - 4); ctx.stroke();
    drawWeapon(ctx, f, 8 + reach, armY - 4);
  } else if (f.state === 'block') {
    ctx.beginPath(); ctx.moveTo(-6, armY); ctx.lineTo(16, armY - 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, armY + 4); ctx.lineTo(20, armY + 14); ctx.stroke();
    drawWeapon(ctx, f, 20, armY + 12);
  } else if (f.state === 'win') {
    ctx.beginPath(); ctx.moveTo(8, armY); ctx.lineTo(26, armY - 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, armY); ctx.lineTo(-22, armY + 12); ctx.stroke();
    drawWeapon(ctx, f, 26, armY - 32);
  } else {
    // Guard: both fists up, slight bounce while walking.
    const swing = f.state === 'walk' ? Math.sin(frame * 0.35) * 4 : 0;
    ctx.beginPath(); ctx.moveTo(6, armY); ctx.lineTo(20, armY - 12 + swing); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-6, armY); ctx.lineTo(-16, armY - 6 - swing); ctx.stroke();
    drawWeapon(ctx, f, 20, armY - 14 + swing);
  }

  // Head.
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(4, -92, 16, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1c1c1c';
  if (f.state === 'hit') {
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('×', 12, -92);
    ctx.fillText('×', 20, -92);
  } else {
    ctx.beginPath(); ctx.arc(11, -94, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(19, -94, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Hat.
  if (def.hat === 'tall') {
    ctx.fillStyle = '#fff';
    rr(ctx, -12, -124, 32, 22, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, -124, 18, 8, 0, Math.PI, 0);
    ctx.fill();
  } else {
    ctx.fillStyle = '#d92038';
    ctx.beginPath();
    ctx.arc(4, -98, 17, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-13, -100, 34, 6);
    ctx.beginPath();
    ctx.moveTo(18, -100); ctx.lineTo(30, -88); ctx.lineTo(16, -90);
    ctx.closePath();
    ctx.fill();
  }
  // Hit flash: the first ticks of a hit flash the fighter white.
  if (f.state === 'hit' && f.stateT < 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    rr(ctx, -26, -126, 52, 126, 12);
    ctx.fill();
  }
  ctx.restore();
}

function drawWeapon(ctx, f, x, y) {
  if (f.def.weapon === 'wok') {
    ctx.fillStyle = '#22242e';
    ctx.beginPath();
    ctx.arc(x + 8, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d4152';
    ctx.beginPath();
    ctx.arc(x + 5, y - 3, 9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#8a6d3b';
    ctx.fillRect(x, y - 3, 22, 5);
    ctx.fillStyle = '#c9c9c9';
    ctx.fillRect(x + 20, y - 7, 16, 13);
  }
}

function drawProjectile(ctx, p, frame) {
  const flick = Math.sin(frame * 0.6) * 3;
  ctx.fillStyle = 'rgba(255, 90, 60, 0.35)';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 18 + flick, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(p.x - 2, p.y - 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d7a35';
  ctx.fillRect(p.x - 3, p.y - 16, 6, 7);
}

function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function healthBar(ctx, x, y, w, h, frac, color, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  const fw = Math.max(0, w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffe259');
  grad.addColorStop(1, color);
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - fw, y, fw, h);
  else ctx.fillRect(x, y, fw, h);
  // Low-health pulse line.
  if (frac < 0.25) {
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillRect(x, y, w, 2);
  }
}

function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${a.def.name} · ${a.def.title}`, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(`${b.def.name} · ${b.def.title}`, 1240, 34);
  healthBar(ctx, 40, 44, 520, 22, a.hp / 100, a.def.color, false);
  healthBar(ctx, 720, 44, 520, 22, b.hp / 100, b.def.color, true);
  // Timer.
  ctx.fillStyle = '#1d1030';
  ctx.beginPath();
  ctx.arc(640, 56, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timer / 60))), 640, 65);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.wins ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(56 + i * 22, 82, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i < b.wins ? '#ffd23f' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(1224 - i * 22, 82, 7, 0, Math.PI * 2); ctx.fill();
  }
  // Meters.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(40, 92, 220, 8);
  ctx.fillRect(1020, 92, 220, 8);
  ctx.fillStyle = '#7ec8ff';
  ctx.fillRect(40, 92, 220 * (a.meter / 100), 8);
  ctx.fillRect(1020 + 220 * (1 - b.meter / 100), 92, 220 * (b.meter / 100), 8);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#cfe8ff';
  ctx.textAlign = 'left';
  ctx.fillText('METER · H = jurus', 40, 112);
  ctx.textAlign = 'right';
  ctx.fillText('METER · / = jurus', 1240, 112);
  // Combo badges: a live streak is worth shouting about.
  ctx.font = 'bold 15px sans-serif';
  if (a.combo >= 2) {
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'left';
    ctx.fillText(`KOMBO x${a.combo}!`, 40, 130);
  }
  if (b.combo >= 2) {
    ctx.fillStyle = '#ffd23f';
    ctx.textAlign = 'right';
    ctx.fillText(`KOMBO x${b.combo}!`, 1240, 130);
  }
  ctx.textAlign = 'center';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = '#ffd23f';
  const modeLabel = match.mode === '2p' ? '2 PEMAIN' : match.mode === 'cpu' ? 'LAWAN CPU' : 'DEMO CPU';
  ctx.fillText(`RONDE ${match.round} · ${modeLabel}`, 640, 112);
}

function banner(ctx, lines, sub) {
  ctx.fillStyle = 'rgba(20, 8, 32, 0.55)';
  ctx.fillRect(0, 150, VIEW_W, 120);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText(lines, 640, 216);
  if (sub) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(sub, 640, 250);
  }
}

export function drawMenu(ctx, frame, selectedMode) {
  drawBackground(ctx, frame);
  // Title.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText('DUEL DAPUR PANAS', 640, 108);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Dua koki. Satu warung. Wajan terakhir yang berbicara.', 640, 142);
  // Fighter cards.
  const cards = [
    { def: FIGHTERS[0], x: 300, keys: CONTROLS.p1, tag: 'PEMAIN 1' },
    { def: FIGHTERS[1], x: 980, keys: CONTROLS.p2, tag: 'PEMAIN 2' },
  ];
  for (const card of cards) {
    ctx.fillStyle = 'rgba(15, 8, 28, 0.72)';
    rr(ctx, card.x - 200, 168, 400, 190, 14);
    ctx.fill();
    ctx.strokeStyle = card.def.color;
    ctx.lineWidth = 3;
    rr(ctx, card.x - 200, 168, 400, 190, 14);
    ctx.stroke();
    // Mini fighter drawn standing on the card.
    const fake = { def: card.def, x: card.x - 130, y: 330, facing: card.x < 640 ? 1 : -1, state: 'idle', stateT: 0, atk: null, onGround: true, ko: false };
    drawFighter(ctx, fake, frame);
    ctx.textAlign = 'left';
    ctx.fillStyle = card.def.color;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(card.def.name, card.x - 62, 216);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(card.def.title, card.x - 62, 240);
    ctx.font = 'italic 14px sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText(`"${card.def.taunt}"`, card.x - 62, 264);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = '#d8d8e8';
    let cy = 288;
    for (const [key, label] of card.keys) {
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(key, card.x - 62, cy);
      ctx.fillStyle = '#d8d8e8';
      ctx.fillText(label, card.x + 22, cy);
      cy += 17;
    }
    ctx.fillStyle = '#9fd8ff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(card.tag, card.x - 62, 186);
  }
  // Mode select.
  const modes = [
    ['1', '2 PEMAIN', 'Duel di keyboard yang sama'],
    ['2', 'LAWAN CPU', 'Kamu vs koki komputer'],
    ['3', 'DEMO CPU', 'Dua CPU saling adu wajan'],
  ];
  ctx.textAlign = 'center';
  modes.forEach(([key, name, desc], i) => {
    const x = 340 + i * 300;
    const sel = selectedMode === i;
    ctx.fillStyle = sel ? 'rgba(255, 210, 63, 0.9)' : 'rgba(255,255,255,0.12)';
    rr(ctx, x - 130, 378, 260, 52, 10);
    ctx.fill();
    ctx.fillStyle = sel ? '#1d1030' : '#fff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${key} · ${name}`, x, 400);
    ctx.font = '13px sans-serif';
    ctx.fillStyle = sel ? '#3a2a00' : '#cfcfe0';
    ctx.fillText(desc, x, 420);
  });
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('ENTER = mulai  ·  R = ulang  ·  M = menu', 640, 462);
}

export function drawMatch(ctx, match, frame, paused = false) {
  ctx.save();
  if (match.shake > 0) {
    ctx.translate(Math.sin(match.tick * 1.7) * match.shake, Math.cos(match.tick * 2.3) * match.shake * 0.6);
  }
  drawBackground(ctx, frame);
  for (const p of match.projectiles) drawProjectile(ctx, p, frame);
  const [a, b] = match.fighters;
  // Draw the farther fighter first (jump order irrelevant; draw P2 then P1).
  drawFighter(ctx, b, frame);
  drawFighter(ctx, a, frame);
  drawParticles(ctx, match.particles);
  ctx.restore();
  drawHud(ctx, match);

  if (paused) {
    ctx.fillStyle = 'rgba(20, 8, 32, 0.6)';
    ctx.fillRect(0, 150, VIEW_W, 120);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 56px sans-serif';
    ctx.fillText('JEDA', 640, 216);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Tekan P untuk lanjut bertarung', 640, 250);
    return;
  }

  if (match.phase === 'intro') {
    const n = match.round;
    if (match.phaseT < 55) banner(ctx, `RONDE ${n}`, 'Siap-siap... wajan sudah panas');
    else banner(ctx, 'MULAI!', 'Bertarung!');
  } else if (match.phase === 'roundEnd') {
    const w = match.roundWinner;
    if (w >= 0) {
      const def = match.fighters[w].def;
      banner(ctx, match.roundReason === 'KO' ? 'KO!' : 'WAKTU HABIS!', `${def.name} memenangkan ronde ${match.round}`);
    } else {
      banner(ctx, 'SERI!', 'Ronde diulang');
    }
  } else if (match.phase === 'matchEnd') {
    const w = match.matchWinner;
    const def = match.fighters[w].def;
    ctx.fillStyle = 'rgba(20, 8, 32, 0.6)';
    ctx.fillRect(0, 120, VIEW_W, 200);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText(`PEMENANG: ${def.name}`, 640, 196);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`${def.title} · "${def.taunt}"`, 640, 236);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#d8d8e8';
    ctx.fillText('Tekan R untuk tanding ulang · M untuk kembali ke menu', 640, 276);
  }
}
