import { TAU, clamp } from '../../core/utils.js';
import { BOX } from './content.js';
import { drawHead } from './heads.js';
import { BLADE_SIZE, BONE_GAP, BONE_SPACING, BONE_TRAIN, abilityOf, abilitiesOf, beamLine, beamWidth, boneGapAt, boneHead, isClock } from './battle.js';

/**
 * The Undertale battle box, made bigger: black, a thick white border, and
 * the fight happening inside it. Health sits underneath in the same style -
 * name, HP, a yellow bar on red.
 */

const FONT = '"Courier New", ui-monospace, monospace';

export function drawScreen(ctx, width, height) {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);
}

export function drawBox(ctx, pressure = 1, time = 0) {
  ctx.save();
  ctx.fillStyle = '#000';
  ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  // Once everything starts hitting harder, the border says so.
  const hot = clamp((pressure - 1) * 1.2, 0, 1) * (0.6 + 0.4 * Math.sin(time * 6));
  ctx.strokeStyle = hot > 0.02 ? `rgb(255, ${Math.round(255 - hot * 150)}, ${Math.round(255 - hot * 200)})` : '#fff';
  ctx.lineWidth = 5;
  ctx.strokeRect(BOX.x - 2.5, BOX.y - 2.5, BOX.w + 5, BOX.h + 5);
  ctx.restore();
}

/** One fighter as a ball, with its name on it. */
export function drawBall(ctx, who, { flash = 0, trail = [] } = {}) {
  ctx.save();
  for (let i = 0; i < trail.length; i += 1) {
    const t = (i + 1) / trail.length;
    ctx.globalAlpha = t * 0.25;
    ctx.fillStyle = who.spec.colour;
    ctx.beginPath();
    ctx.arc(trail[i].x, trail[i].y, who.radius * t, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The head is the fighter. A dark disc behind it and a white ring around it
  // keep the edge you are watching for collisions easy to see.
  // Goku's form glows around him in its own colour.
  if (who.form) {
    const glow = ctx.createRadialGradient(who.x, who.y, who.radius * 0.8, who.x, who.y, who.radius * 1.7);
    glow.addColorStop(0, who.form.colour);
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(who.x, who.y, who.radius * 1.7, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#1a1a22';
  ctx.beginPath();
  ctx.arc(who.x, who.y, who.radius, 0, TAU);
  ctx.fill();
  const head = who.undying ? 'undying' : who.kind === 'whis' ? 'whis' : who.form ? `${who.id}-${who.form.id}` : who.reborn ? who.spec.rebirth.head : who.halfForm ? who.spec.halfHead : who.blindfoldOff ? `${who.id}-eyes` : who.id;
  drawHead(ctx, head, who.x, who.y, who.radius * 0.95);
  // A dash leaves streaks of water behind it.
  if (who.dash) {
    ctx.strokeStyle = 'rgba(150, 210, 255, 0.7)';
    ctx.lineCap = 'round';
    for (const [off, len] of [[-12, 70], [0, 95], [12, 70]]) {
      const px = -who.dash.dy * off;
      const py = who.dash.dx * off;
      ctx.lineWidth = off === 0 ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(who.x + px - who.dash.dx * who.radius, who.y + py - who.dash.dy * who.radius);
      ctx.lineTo(who.x + px - who.dash.dx * len, who.y + py - who.dash.dy * len);
      ctx.stroke();
    }
  }

  // The ring says what is happening to it: blue when Sans has thrown it,
  // orange while it burns.
  ctx.strokeStyle = who.launched ? '#4aa8ff' : who.burn ? '#f93' : '#fff';
  ctx.lineWidth = who.launched || who.burn ? 3.5 : 2;
  ctx.beginPath();
  ctx.arc(who.x, who.y, who.radius, 0, TAU);
  ctx.stroke();

  if (flash > 0) {
    ctx.globalAlpha = clamp(flash, 0, 1) * 0.8;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(who.x, who.y, who.radius, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = '#fff';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText((who.name || '').toUpperCase(), who.x, who.y - who.radius - 8);
  ctx.restore();
}

/**
 * The Undertale health line: NAME  HP [yellow on red]  n / max. For a fighter
 * with dodges left, the count shows where the bar would be no use.
 */
export function drawStatus(ctx, who, x, y, align = 'left', helper = null) {
  if (!who) return;
  const w = 330;
  const left = align === 'right' ? x - w : x;
  ctx.save();
  ctx.font = `bold 18px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  // Long names (Saitama Full Power) shrink to fit before the HP label.
  const name = who.name.toUpperCase();
  const room = 114;
  const width = ctx.measureText(name).width;
  if (width > room) ctx.font = `bold ${Math.max(10, Math.floor(18 * room / width))}px ${FONT}`;
  ctx.fillText(name, left, y);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('HP', left + 120, y + 1);

  const barX = left + 146;
  const barW = 100;
  ctx.fillStyle = '#c00';
  ctx.fillRect(barX, y - 9, barW, 18);
  ctx.fillStyle = '#ff0';
  if (helper) {
    // One bar shared: the fighter's half on the left, the helper's on the right.
    const half = barW / 2;
    ctx.fillRect(barX, y - 9, half * clamp(who.hp / who.maxHp, 0, 1), 18);
    ctx.fillStyle = helper.spec.colour;
    ctx.fillRect(barX + half, y - 9, half * clamp(helper.hp / helper.maxHp, 0, 1), 18);
    ctx.fillStyle = '#000';
    ctx.fillRect(barX + half - 1, y - 9, 2, 18);
  } else {
    ctx.fillRect(barX, y - 9, barW * clamp(who.hp / who.maxHp, 0, 1), 18);
  }

  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  const hpText = helper
    ? `${Math.ceil(who.hp)}+${Math.ceil(helper.hp)} / ${who.maxHp + helper.maxHp}`
    : `${Math.ceil(who.hp)} / ${who.maxHp}`;
  ctx.fillText(hpText, barX + barW + 10, y);
  if (helper) {
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillStyle = helper.spec.colour;
    ctx.fillText(`+ ${helper.name.toUpperCase()}`, left, y - 18);
  }
  if (who.dodgesLeft > 0) {
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = '#9be8ff';
    ctx.fillText(`dodges left ${who.dodgesLeft}`, left, y + 20);
  } else if (who.livesLeft > 1 || who.lv > 1) {
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillStyle = '#ff6a8a';
    ctx.fillText(`LV ${who.lv}  lives ${who.livesLeft}`, left, y + 20);
  }
  ctx.font = `bold 12px ${FONT}`;
  const notes = [];
  for (const ability of abilitiesOf(who).filter(isClock)) {
    const left = Math.ceil(Math.max(0, ability.every - (who.timers[ability.kind] || 0)));
    notes.push({ text: `${ability.name} ${left}s`, colour: '#8f8' });
  }
  if (who.burn) notes.push({ text: `burning ${Math.ceil(who.burn.left)}s`, colour: '#f93' });
  // Under the health bar, wrapping onto a second line rather than running off
  // the edge - Sans has a dodge count and three countdowns.
  const edge = Math.min(left + w + 40, 950);
  let at = left + (who.dodgesLeft > 0 || who.livesLeft > 1 || who.lv > 1 ? 160 : 0);
  let line = y + 20;
  for (const note of notes) {
    const width = ctx.measureText(note.text).width;
    if (at + width > edge && at > left) {
      at = left;
      line += 16;
    }
    ctx.fillStyle = note.colour;
    ctx.fillText(note.text, at, line);
    at += width + 18;
  }
  ctx.restore();
}

/** The ones waiting, as small dots with names. */
export function drawBench(ctx, lane, x, y, align = 'left') {
  ctx.save();
  ctx.font = `bold 12px ${FONT}`;
  ctx.textBaseline = 'middle';
  let at = 0;
  lane.team.forEach((who, i) => {
    if (i === lane.front) return;
    const cx = align === 'right' ? x - at * 110 - 8 : x + at * 110 + 8;
    ctx.globalAlpha = who.hp > 0 ? 1 : 0.3;
    drawHead(ctx, who.id, cx, y, 11);
    ctx.fillStyle = '#fff';
    ctx.textAlign = align === 'right' ? 'right' : 'left';
    ctx.fillText(who.hp > 0 ? who.name.toUpperCase() : `${who.name.toUpperCase()} X`, align === 'right' ? cx - 16 : cx + 16, y);
    at += 1;
  });
  ctx.restore();
}

export function drawPopup(ctx, popup) {
  const t = clamp(popup.life / popup.maxLife, 0, 1);
  ctx.save();
  ctx.globalAlpha = t;
  ctx.fillStyle = popup.colour;
  ctx.font = `bold ${popup.size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(popup.text, popup.x, popup.y - (1 - t) * 30);
  ctx.restore();
}

export function drawSpark(ctx, spark) {
  const t = clamp(spark.life / spark.maxLife, 0, 1);
  ctx.save();
  ctx.globalAlpha = t;
  ctx.fillStyle = '#fff';
  ctx.fillRect(spark.x - 2, spark.y - 2, 4, 4);
  ctx.restore();
}

export function drawText(ctx, text, x, y, { size = 16, colour = '#fff', align = 'center' } = {}) {
  ctx.save();
  ctx.fillStyle = colour;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Big words across the middle of the box: the countdown and the verdict. */
export function drawBanner(ctx, text, sub) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.fillRect(BOX.x, BOX.y + BOX.h / 2 - 50, BOX.w, sub ? 100 : 76);
  drawText(ctx, text, BOX.x + BOX.w / 2, BOX.y + BOX.h / 2 - 14, { size: 34 });
  if (sub) drawText(ctx, sub, BOX.x + BOX.w / 2, BOX.y + BOX.h / 2 + 24, { size: 15, colour: '#ccc' });
  ctx.restore();
}

/**
 * Gojo's Infinity: a faint ring at its range, brighter while someone is
 * inside it and being slowed.
 */
export function drawInfinity(ctx, who, active, time = 0) {
  const aura = abilityOf(who, 'infinity');
  if (!aura || who.hp <= 0) return;
  ctx.save();
  // Kept inside the box - at this size it would otherwise run over the
  // health bars underneath.
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  ctx.strokeStyle = '#9fd8ff';
  ctx.globalAlpha = active ? 0.55 + 0.25 * Math.sin(time * 10) : 0.18;
  ctx.lineWidth = active ? 3 : 1.5;
  ctx.setLineDash(active ? [] : [6, 6]);
  ctx.beginPath();
  ctx.arc(who.x, who.y, aura.range, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** A slowed ball gets a blue rim, so you can see Infinity doing its job. */
export function drawSlowed(ctx, who) {
  ctx.save();
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.8;
  ctx.beginPath();
  ctx.arc(who.x, who.y, who.radius + 4, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

/** A shot in flight: a long streak, brightest at the head. */
/** A missile: a grey body with a red nose and fins, and a flame behind it. */
function drawMissile(ctx, shot) {
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(Math.atan2(shot.dy, shot.dx));
  const flame = ctx.createLinearGradient(-30, 0, -10, 0);
  flame.addColorStop(0, 'rgba(255, 120, 20, 0)');
  flame.addColorStop(1, '#ffb030');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-10, -4);
  ctx.lineTo(-30, 0);
  ctx.lineTo(-10, 4);
  ctx.fill();
  ctx.fillStyle = shot.colour || '#d0d4dc';
  ctx.fillRect(-11, -3.5, 16, 7);
  ctx.fillStyle = '#d0302a';
  ctx.beginPath();
  ctx.moveTo(5, -3.5);
  ctx.lineTo(12, 0);
  ctx.lineTo(5, 3.5);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -3.5); ctx.lineTo(-15, -7); ctx.lineTo(-7, -3.5);
  ctx.moveTo(-11, 3.5); ctx.lineTo(-15, 7); ctx.lineTo(-7, 3.5);
  ctx.fill();
  ctx.restore();
}

export function drawShot(ctx, shot) {
  if (shot.style === 'ball') { drawFireball(ctx, shot); return; }
  if (shot.style === 'spear') { drawSpear(ctx, shot); return; }
  if (shot.style === 'missile') { drawMissile(ctx, shot); return; }
  if (shot.style === 'table') { drawTable(ctx, shot.x, shot.y, shot.size || 26, (shot.spin = (shot.spin || 0) + 0.35)); return; }
  ctx.save();
  const tailX = shot.x - shot.dx * shot.length;
  const tailY = shot.y - shot.dy * shot.length;
  const grad = ctx.createLinearGradient(tailX, tailY, shot.x, shot.y);
  grad.addColorStop(0, 'rgba(255, 40, 40, 0)');
  grad.addColorStop(1, shot.colour);
  ctx.strokeStyle = grad;
  ctx.lineCap = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY);
  ctx.lineTo(shot.x, shot.y);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 220, 220, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shot.x - shot.dx * shot.length * 0.5, shot.y - shot.dy * shot.length * 0.5);
  ctx.lineTo(shot.x, shot.y);
  ctx.stroke();
  ctx.restore();
}

/** Dismantle landing: a few clean cuts across the target, fading out. */
export function drawSlash(ctx, slash) {
  const t = clamp(slash.life / slash.maxLife, 0, 1);
  ctx.save();
  ctx.globalAlpha = t;
  ctx.lineCap = 'round';
  for (const [angle, offset] of [[-0.7, -10], [-0.6, 4], [-0.8, 16]]) {
    const len = 34 + (1 - t) * 16;
    const cx = slash.x + offset * 0.6;
    const cy = slash.y + offset * 0.4;
    ctx.strokeStyle = '#ff3355';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(angle) * len, cy - Math.sin(angle) * len);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export { beamLine };

/** A Gaster Blaster: a skull on the wall and a white beam across the box. */
export function drawBlaster(ctx, blaster, time = 0) {
  const { start, end, angle } = beamLine(blaster);
  const width = beamWidth(blaster);
  const size = Math.min(width / 26, 3.6);   // the skull grows with its beam, up to a point
  ctx.save();
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);     // the beam stays inside the box
  ctx.clip();
  const flicker = 0.75 + 0.25 * Math.sin(time * 40);
  ctx.globalAlpha = flicker;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineCap = 'butt';
  ctx.lineWidth = width;
  ctx.beginPath();
  // Start back behind the skull so the beam comes out of the wall (the clip trims it).
  ctx.moveTo(start.x - Math.cos(angle) * 60, start.y - Math.sin(angle) * 60);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = width * 0.55;
  ctx.stroke();
  ctx.restore();

  // The skull, pointing along the beam.
  ctx.translate(start.x, start.y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  ctx.fillStyle = '#f2f2f2';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2 / size;
  ctx.beginPath();
  ctx.moveTo(-22, -14);
  ctx.lineTo(10, -16);
  ctx.lineTo(24, -6);
  ctx.lineTo(24, 6);
  ctx.lineTo(10, 16);
  ctx.lineTo(-22, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(-4, -7, 4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(-4, 7, 4, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7ab8ff';
  ctx.beginPath(); ctx.arc(-4, -7, 1.6, 0, TAU); ctx.fill();
  ctx.restore();
}

/** One bone: a white rod with a knob at each end, from y1 to y2. */
function bone(ctx, x, y1, y2) {
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'butt';
  ctx.beginPath();
  ctx.moveTo(x, y1);
  ctx.lineTo(x, y2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  for (const y of [y1, y2]) {
    ctx.beginPath();
    ctx.arc(x - 3, y, 4.5, 0, TAU);
    ctx.arc(x + 3, y, 4.5, 0, TAU);
    ctx.fill();
  }
}

/**
 * A Bone Wave: a long row of bones from the floor and the ceiling sliding
 * across the box, with a gap between them weaving up and down.
 */
export function drawBones(ctx, wave) {
  const head = boneHead(wave);
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  for (let back = 0; back <= BONE_TRAIN; back += BONE_SPACING) {
    const along = head - back;
    if (along < -10 || along > BOX.w + 10) continue;
    const x = wave.from === 'left' ? BOX.x + along : BOX.x + BOX.w - along;
    const gap = boneGapAt(back);
    bone(ctx, x, BOX.y + 4, gap - BONE_GAP / 2);
    bone(ctx, x, gap + BONE_GAP / 2, BOX.y + BOX.h - 4);
  }
  ctx.restore();
}

/**
 * Bones jutting out of a wall where Sans slammed someone into it: a row of
 * them along that wall, shooting out and sinking back.
 */
export function drawSpikes(ctx, spike, lasts = 0.45) {
  const t = clamp(spike.left / lasts, 0, 1);
  const reach = 60 * Math.sin(t * Math.PI);    // out, then back in
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  const across = spike.wall === 'left' || spike.wall === 'right';
  const length = across ? BOX.h : BOX.w;
  for (let at = 10; at < length; at += 20) {
    if (spike.wall === 'left') sideBone(ctx, BOX.x + 4, BOX.y + at, BOX.x + reach, BOX.y + at);
    else if (spike.wall === 'right') sideBone(ctx, BOX.x + BOX.w - 4, BOX.y + at, BOX.x + BOX.w - reach, BOX.y + at);
    else if (spike.wall === 'up') bone(ctx, BOX.x + at, BOX.y + 4, BOX.y + reach);
    else bone(ctx, BOX.x + at, BOX.y + BOX.h - 4, BOX.y + BOX.h - reach);
  }
  ctx.restore();
}

/** A bone lying sideways, from (x1, y) to (x2, y). */
function sideBone(ctx, x1, y, x2) {
  ctx.save();
  ctx.translate(x1, y);
  ctx.rotate(-Math.PI / 2);
  bone(ctx, 0, 0, x2 - x1);
  ctx.restore();
}

/**
 * Infinite Void: the box becomes endless space - stars, a bright ring in the
 * middle - while the fight is frozen. After the answer, how it went.
 */
export function drawVoid(ctx, time, text = '') {
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  const cx = BOX.x + BOX.w / 2;
  const cy = BOX.y + BOX.h / 2;
  const space = ctx.createRadialGradient(cx, cy, 10, cx, cy, BOX.w * 0.6);
  space.addColorStop(0, '#2a3a8a');
  space.addColorStop(0.35, '#120a3a');
  space.addColorStop(1, '#020208');
  ctx.fillStyle = space;
  ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  // Stars streaming out from the middle.
  for (let i = 0; i < 140; i += 1) {
    const angle = i * 2.399;
    const reach = ((i * 37 + time * 60) % 520) / 520;
    const x = cx + Math.cos(angle) * reach * BOX.w * 0.6;
    const y = cy + Math.sin(angle) * reach * BOX.w * 0.6;
    ctx.globalAlpha = 0.3 + reach * 0.7;
    ctx.fillStyle = i % 5 === 0 ? '#9fd8ff' : '#fff';
    ctx.fillRect(x, y, 1 + reach * 2, 1 + reach * 2);
  }
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = '#cfe8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 46 + Math.sin(time * 3) * 4, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9fd8ff';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('DOMAIN EXPANSION: INFINITE VOID', cx, BOX.y + 26);
  if (text) {
    ctx.fillStyle = '#fff';
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillText(text, cx, BOX.y + BOX.h - 22);
  }
  ctx.restore();
}

/** A six-pointed star: purple, outlined in white, with a white heart. */
function knightStar(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.58 : r;
    if (i) ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(120, 50, 190, 0.85)';
  ctx.fill();
  ctx.strokeStyle = '#f2e8ff';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.3); ctx.lineTo(r * 0.22, 0); ctx.lineTo(0, r * 0.3); ctx.lineTo(-r * 0.22, 0);
  ctx.closePath();
  ctx.fillStyle = '#fff';
  ctx.fill();
}

/**
 * The Roaring Knight's final attack: the box glows purple round the Knight,
 * and six-pointed stars come in to it, then fly back out, turning as they go.
 */
export function drawConverge(ctx, c, time = 0) {
  const knight = c.owner;
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  const glow = ctx.createRadialGradient(knight.x, knight.y, 10, knight.x, knight.y, BOX.w * 0.6);
  glow.addColorStop(0, 'rgba(190, 110, 255, 0.75)');
  glow.addColorStop(0.45, 'rgba(110, 40, 180, 0.55)');
  glow.addColorStop(1, 'rgba(40, 10, 70, 0.5)');
  ctx.fillStyle = glow;
  ctx.fillRect(BOX.x, BOX.y, BOX.w, BOX.h);
  c.blades.forEach((b, i) => {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(time * 2 + i);
    knightStar(ctx, BLADE_SIZE * 0.75);
    ctx.restore();
  });
  ctx.restore();
}

/**
 * A Red Slice: a thin red line across the box first, then the slice itself -
 * a broad red glow with a dark line down its middle.
 */
export function drawSlice(ctx, slice, time = 0) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  ctx.lineCap = 'butt';
  const line = () => {
    ctx.beginPath();
    ctx.moveTo(slice.x1, slice.y1);
    ctx.lineTo(slice.x2, slice.y2);
    ctx.stroke();
  };
  if (!slice.struck) {
    ctx.strokeStyle = `rgba(255, 30, 30, ${0.35 + 0.25 * Math.sin(time * 30)})`;
    ctx.lineWidth = 2;
    line();
  } else {
    const fade = clamp(slice.strike / 0.25, 0, 1);
    ctx.globalAlpha = 0.35 * fade;
    ctx.strokeStyle = '#ff1a1a';
    ctx.lineWidth = 22;
    line();
    ctx.globalAlpha = fade;
    ctx.lineWidth = 9;
    line();
    ctx.strokeStyle = '#1a0000';
    ctx.lineWidth = 3;
    line();
  }
  ctx.restore();
}

/** A Slice Ambush ring: a red-glowing white circle spreading out from the Knight. */
export function drawRing(ctx, ring) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
  ctx.clip();
  const { x, y } = ring.owner;
  ctx.beginPath();
  ctx.arc(x, y, ring.radius, 0, TAU);
  ctx.strokeStyle = 'rgba(255, 30, 30, 0.45)';
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();
}

/** One of the Knight's swords, drawn pointing along +x from its hilt at 0. */
function knightSword(ctx, length = 96) {
  const INK = '#050508';
  ctx.fillStyle = INK;
  ctx.strokeStyle = '#f4f6ff';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'miter';
  // Blade.
  ctx.beginPath();
  ctx.moveTo(30, -5);
  ctx.lineTo(length - 14, -4);
  ctx.lineTo(length, 0);
  ctx.lineTo(length - 14, 4);
  ctx.lineTo(30, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Ragged, spiky crossguard.
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.lineTo(26, -20);
  ctx.lineTo(30, -10);
  ctx.lineTo(36, -24);
  ctx.lineTo(38, -8);
  ctx.lineTo(38, 8);
  ctx.lineTo(36, 24);
  ctx.lineTo(30, 10);
  ctx.lineTo(26, 20);
  ctx.lineTo(18, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // The eye set in the guard.
  ctx.beginPath();
  ctx.ellipse(29, 0, 5.5, 4, 0, 0, TAU);
  ctx.fillStyle = '#f4f6ff';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(29, 0, 1.8, 0, TAU);
  ctx.fillStyle = INK;
  ctx.fill();
  // Grip and pommel.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.rect(2, -3, 16, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(2, -6); ctx.lineTo(-6, 0); ctx.lineTo(2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

/**
 * Sword Dance: a sword waits at the edge of the box, pointing in; then it
 * slashes across, leaving a white line that fades.
 */
export function drawSword(ctx, sword, time = 0) {
  if (sword.style === 'slice') { drawSlice(ctx, sword, time); return; }
  const angle = Math.atan2(sword.y2 - sword.y1, sword.x2 - sword.x1);
  const length = Math.hypot(sword.x2 - sword.x1, sword.y2 - sword.y1);
  ctx.save();
  if (!sword.struck) {
    // Waiting just outside the box, pointing in, with a little tremble.
    const shake = Math.sin(time * 60) * 1.5;
    ctx.translate(sword.x1 - Math.cos(angle) * 70 + shake, sword.y1 - Math.sin(angle) * 70);
    ctx.rotate(angle);
    knightSword(ctx);
  } else {
    // The slash: a thin white line across the box, and the sword at its end.
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOX.x, BOX.y, BOX.w, BOX.h);
    ctx.clip();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.globalAlpha = clamp(sword.strike / 0.22, 0, 1);
    ctx.beginPath();
    ctx.moveTo(sword.x1, sword.y1);
    ctx.lineTo(sword.x2, sword.y2);
    ctx.stroke();
    ctx.restore();
    const t = 1 - clamp(sword.strike / 0.22, 0, 1);
    ctx.translate(sword.x1 + Math.cos(angle) * length * t - Math.cos(angle) * 70, sword.y1 + Math.sin(angle) * length * t - Math.sin(angle) * 70);
    ctx.rotate(angle);
    knightSword(ctx);
  }
  ctx.restore();
}

/** A fireball: a hot core in a glow, with flame trailing behind it. */
export function drawFireball(ctx, shot) {
  const r = shot.size || 13;
  ctx.save();
  for (let i = 5; i >= 1; i -= 1) {
    const back = i * r * 0.7;
    ctx.globalAlpha = 0.12 * (6 - i);
    ctx.fillStyle = i > 3 ? '#ff4a1a' : '#ff8a1a';
    ctx.beginPath();
    ctx.arc(shot.x - shot.dx * back, shot.y - shot.dy * back, r * (1 - i * 0.12), 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const glow = ctx.createRadialGradient(shot.x, shot.y, 1, shot.x, shot.y, r * 1.6);
  glow.addColorStop(0, '#fff6c0');
  glow.addColorStop(0.4, '#ffb030');
  glow.addColorStop(1, 'rgba(255, 70, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(shot.x, shot.y, r * 1.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** One of Undyne's spears: a shaft with a head, pointing where it flies. */
export function drawSpear(ctx, shot) {
  const len = shot.length || 46;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  ctx.rotate(Math.atan2(shot.dy, shot.dx));
  ctx.strokeStyle = shot.colour;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.lineTo(-6, 0);
  ctx.stroke();
  ctx.fillStyle = '#cfe6ff';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.lineTo(-8, -6);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-8, 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = shot.colour;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * A Kamehameha: a glowing ball at the fighter's hands and a blue beam from it
 * to the target, pulsing.
 */
export function drawBeam(ctx, beam, from, target, time = 0) {
  if (!from || !target) return;
  const angle = Math.atan2(target.y - from.y, target.x - from.x);
  const sx = from.x + Math.cos(angle) * (from.radius + 4);
  const sy = from.y + Math.sin(angle) * (from.radius + 4);
  const pulse = 0.85 + 0.15 * Math.sin(time * 30);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = beam.colour;
  const width = beam.width || 1;
  ctx.lineWidth = 30 * pulse * width;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 14 * pulse * width;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = width > 1 ? '#fff4d0' : '#eaf8ff';
  ctx.lineWidth = 5 * width;
  ctx.stroke();
  const glow = ctx.createRadialGradient(sx, sy, 1, sx, sy, 22);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.4, beam.colour);
  glow.addColorStop(1, 'rgba(106, 200, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 22, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** The big triangle - Saitama's table - centred on x, y, turned by `angle`. */
export function drawTable(ctx, x, y, size, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#d9a35a';
  ctx.strokeStyle = '#5a3a14';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.95, size * 0.7);
  ctx.lineTo(-size * 0.95, size * 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 58, 20, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.45);
  ctx.lineTo(size * 0.5, size * 0.42);
  ctx.lineTo(-size * 0.5, size * 0.42);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

/**
 * Saitama winding up: the triangle hangs over his head, rising as the hold
 * runs down, with a bar under it filling towards the throw.
 */
export function drawWindup(ctx, who) {
  if (!who?.windup) return;
  const done = 1 - who.windup.left / who.windup.hold;
  const lift = done * 8;
  const tx = who.x;
  // Clear of his name label, which sits just over the ball.
  const ty = who.y - who.radius - 46 - lift;
  drawTable(ctx, tx, ty, 24, Math.sin(done * 12) * 0.05);
  ctx.save();
  const barY = ty - 34;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(tx - 28, barY, 56, 5);
  ctx.fillStyle = '#ffe07a';
  ctx.fillRect(tx - 28, barY, 56 * clamp(done, 0, 1), 5);
  ctx.restore();
}

/** A Hakai square: a purple outline over a faint fill, flickering. */
export function drawZone(ctx, zone, time = 0) {
  const size = zone.stages[zone.stage]?.size || 0;
  if (!size) return;
  const half = size / 2;
  ctx.save();
  ctx.globalAlpha = 0.16 + 0.06 * Math.sin(time * 12);
  ctx.fillStyle = zone.colour;
  ctx.fillRect(zone.x - half, zone.y - half, size, size);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = zone.colour;
  ctx.lineWidth = 4;
  ctx.strokeRect(zone.x - half, zone.y - half, size, size);
  ctx.globalAlpha = 0.5;
  ctx.strokeStyle = '#efe0ff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(zone.x - half + 6, zone.y - half + 6, size - 12, size - 12);
  ctx.restore();
}
