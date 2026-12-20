// Chase-view renderer for Meridian Courier. Hand-written canvas projection:
// world points are transformed into camera space behind the courier plane and
// drawn far-to-near — sea, islands, harbour, stacks, storms, rings, runway,
// then the aircraft itself, big in frame with its lamps lit.

import { ISLANDS, LIGHTHOUSE, HARBOUR, ROCK_STACKS, RUNWAY, runwayFrame } from "./world.js";
import { RING_RADIUS } from "./flight.js";

function seeded(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function makeCamera(state, W, H, time) {
  const h = (state.heading * Math.PI) / 180;
  const p = (state.pitch * 0.52 * Math.PI) / 180;
  const fwd = { x: Math.sin(h) * Math.cos(p), y: Math.sin(p), z: Math.cos(h) * Math.cos(p) };
  const right = { x: Math.cos(h), y: 0, z: -Math.sin(h) };
  const up = {
    x: fwd.y * right.z - fwd.z * right.y,
    y: fwd.z * right.x - fwd.x * right.z,
    z: fwd.x * right.y - fwd.y * right.x,
  };
  const back = 36;
  const cam = {
    x: state.x - Math.sin(h) * back,
    y: state.y + 12.5,
    z: state.z - Math.cos(h) * back,
  };
  const focal = H * 1.12;
  const rollRad = (-state.roll * 0.5 * Math.PI) / 180;
  const cosR = Math.cos(rollRad);
  const sinR = Math.sin(rollRad);
  const shakeX = state.shake * Math.sin(time * 47) * 7;
  const shakeY = state.shake * Math.cos(time * 39) * 6;
  return {
    cam, fwd, right, up,
    project(pt) {
      const dx = pt.x - cam.x;
      const dy = pt.y - cam.y;
      const dz = pt.z - cam.z;
      const cz = dx * fwd.x + dy * fwd.y + dz * fwd.z;
      if (cz < 3) return null;
      const cx = dx * right.x + dy * right.y + dz * right.z;
      const cy = dx * up.x + dy * up.y + dz * up.z;
      const s = focal / cz;
      let sx = cx * s;
      let sy = -cy * s;
      const rx = sx * cosR - sy * sinR;
      const ry = sx * sinR + sy * cosR;
      return { x: W / 2 + rx + shakeX, y: H * 0.54 + ry + shakeY, s, depth: cz };
    },
  };
}

function poly(ctx, points, fill) {
  const pts = points.filter(Boolean);
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, W, H, state, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#2e4a7d");
  g.addColorStop(0.34, "#7f7fb8");
  g.addColorStop(0.52, "#f2a65a");
  g.addColorStop(0.62, "#ffd29b");
  g.addColorStop(0.66, "#2e7f8f");
  g.addColorStop(1, "#14586e");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Low sun, fixed to the west so turning swings it across the frame.
  const sunBearing = ((262 - state.heading + 540) % 360) - 180;
  const sunX = W / 2 + (sunBearing / 55) * (W / 2);
  const sunY = H * 0.56 + state.pitch * 3.2;
  if (sunX > -260 && sunX < W + 260) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 340);
    glow.addColorStop(0, "rgba(255,236,190,0.95)");
    glow.addColorStop(0.18, "rgba(255,190,110,0.55)");
    glow.addColorStop(1, "rgba(255,160,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 340, sunY - 340, 680, 680);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fillStyle = "#fff3cf";
    ctx.fill();
  }

  // Parallax cloud banks, warm underneath.
  for (let i = 0; i < 26; i++) {
    const bearing = seeded(i * 3 + 1) * 360;
    const rel = ((bearing - state.heading + 540) % 360) - 180;
    if (Math.abs(rel) > 85) continue;
    const cx = W / 2 + (rel / 55) * (W / 2) + Math.sin(time * 0.02 + i) * 8;
    const cy = H * (0.1 + seeded(i * 7) * 0.34) + state.pitch * 2.4;
    const w = 90 + seeded(i * 11) * 210;
    const warm = cy > H * 0.3;
    ctx.fillStyle = warm ? "rgba(255,183,140,0.5)" : "rgba(240,238,255,0.42)";
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + (j - 2) * w * 0.22, cy + Math.sin(j * 2.1 + i) * 7,
        w * (0.34 - Math.abs(j - 2) * 0.055), w * 0.105, 0, 0, Math.PI * 2,
      );
      ctx.fill();
    }
  }
}

function drawSeaSparkle(ctx, cam, state, time) {
  ctx.lineWidth = 2;
  for (let i = 0; i < 130; i++) {
    const gx = Math.floor(state.x / 260) * 260 + (seeded(i * 13) - 0.5) * 5200;
    const gz = Math.floor(state.z / 260) * 260 + seeded(i * 17) * 5600 - 500;
    const a = cam.project({ x: gx, y: 0, z: gz });
    const b = cam.project({ x: gx + 46 + seeded(i) * 70, y: 0, z: gz });
    if (!a || !b || a.y < 0) continue;
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.7 + i * 2.3));
    ctx.strokeStyle = `rgba(255,214,150,${tw * 0.55})`;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

function drawIsland(ctx, cam, isle, index, state) {
  const ringPts = [];
  const midPts = [];
  const peakPts = [];
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const wobble = 0.86 + seeded(index * 31 + i) * 0.26;
    ringPts.push(cam.project({
      x: isle.x + Math.cos(a) * isle.r * wobble, y: 1, z: isle.z + Math.sin(a) * isle.r * wobble,
    }));
    midPts.push(cam.project({
      x: isle.x + Math.cos(a) * isle.r * 0.87 * wobble,
      y: isle.h * 0.42, z: isle.z + Math.sin(a) * isle.r * 0.87 * wobble,
    }));
    peakPts.push(cam.project({
      x: isle.x + Math.cos(a) * isle.r * 0.55 * wobble,
      y: isle.h * 0.88, z: isle.z + Math.sin(a) * isle.r * 0.55 * wobble,
    }));
  }
  poly(ctx, ringPts, "#e8c98f"); // beach
  poly(ctx, midPts, `hsl(${isle.hue}, 42%, 34%)`);
  poly(ctx, peakPts, `hsl(${isle.hue}, 48%, 42%)`);
  const summit = cam.project({ x: isle.x, y: isle.h, z: isle.z });
  if (summit && summit.depth < 5200) {
    // Tree speckle on the slopes.
    ctx.fillStyle = `hsl(${isle.hue}, 55%, 24%)`;
    for (let i = 0; i < 46; i++) {
      const a = seeded(index * 101 + i * 3) * Math.PI * 2;
      const rr = seeded(index * 57 + i * 7) * 0.72;
      const pt = cam.project({
        x: isle.x + Math.cos(a) * isle.r * rr,
        y: isle.h * (1 - rr * rr) * 0.92 + 3,
        z: isle.z + Math.sin(a) * isle.r * rr,
      });
      if (!pt) continue;
      const s = Math.max(1.4, pt.s * 5);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y - s * 2.1);
      ctx.lineTo(pt.x - s, pt.y);
      ctx.lineTo(pt.x + s, pt.y);
      ctx.closePath(); ctx.fill();
    }
    if (summit.depth < 3400) {
      ctx.font = "600 15px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(20,32,48,0.72)";
      ctx.fillText(isle.name, summit.x, summit.y - 14);
    }
  }
  void state;
}

function drawHarbour(ctx, cam, time) {
  const colours = ["#f4e3c2", "#e8a87c", "#c96f4a", "#f7f0dc", "#d98c5f", "#efe0bd"];
  for (let i = 0; i < 22; i++) {
    const bx = HARBOUR.x + (seeded(i * 19) - 0.5) * 460;
    const bz = HARBOUR.z + (seeded(i * 23) - 0.5) * 340;
    const bh = 20 + seeded(i * 29) * 42;
    const bw = 26 + seeded(i * 31) * 30;
    const baseL = cam.project({ x: bx - bw / 2, y: 14, z: bz });
    const baseR = cam.project({ x: bx + bw / 2, y: 14, z: bz });
    const topL = cam.project({ x: bx - bw / 2, y: 14 + bh, z: bz });
    const topR = cam.project({ x: bx + bw / 2, y: 14 + bh, z: bz });
    if (!baseL || !baseR || !topL || !topR) continue;
    poly(ctx, [baseL, baseR, topR, topL], colours[i % colours.length]);
    // Lit windows.
    ctx.fillStyle = "rgba(255,214,120,0.95)";
    const rows = 3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 3; c++) {
        if (seeded(i * 41 + r * 7 + c) < 0.42) continue;
        const wx = baseL.x + (baseR.x - baseL.x) * (0.22 + c * 0.28);
        const wy = topL.y + (baseL.y - topL.y) * (0.24 + r * 0.26);
        const s = Math.max(1.2, baseL.s * 2.4);
        ctx.fillRect(wx - s / 2, wy - s / 2, s, s * 1.3);
      }
    }
    // Terracotta roof.
    const peak = cam.project({ x: bx, y: 14 + bh + 11, z: bz });
    if (peak) poly(ctx, [topL, topR, peak], "#a44a32");
  }
  // Moored boats with white sails.
  for (let i = 0; i < 7; i++) {
    const bx = HARBOUR.x - 330 + i * 92;
    const bz = HARBOUR.z - 300 + Math.sin(i * 2.4) * 46;
    const hull = cam.project({ x: bx, y: 2, z: bz });
    const mast = cam.project({ x: bx, y: 34, z: bz });
    if (!hull || !mast) continue;
    const w = Math.max(4, hull.s * 15);
    ctx.strokeStyle = "#5b3a2a"; ctx.lineWidth = Math.max(1.4, hull.s * 1.6);
    ctx.beginPath(); ctx.moveTo(hull.x, hull.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
    poly(ctx, [mast, { x: hull.x + w, y: hull.y - 2 }, hull], "rgba(255,250,238,0.94)");
    ctx.fillStyle = "#7a4630";
    ctx.fillRect(hull.x - w * 0.8, hull.y - 2, w * 1.6, Math.max(2, hull.s * 3));
  }
  void time;
}

function drawLighthouse(ctx, cam, time) {
  const base = cam.project({ x: LIGHTHOUSE.x, y: 30, z: LIGHTHOUSE.z });
  const top = cam.project({ x: LIGHTHOUSE.x, y: 30 + LIGHTHOUSE.h, z: LIGHTHOUSE.z });
  if (!base || !top) return;
  const w = Math.max(3, base.s * 13);
  for (let i = 0; i < 5; i++) {
    const y1 = base.y + (top.y - base.y) * (i / 5);
    const y2 = base.y + (top.y - base.y) * ((i + 1) / 5);
    const w1 = w * (1 - i * 0.09);
    const w2 = w * (1 - (i + 1) * 0.09);
    poly(ctx, [
      { x: base.x - w1, y: y1 }, { x: base.x + w1, y: y1 },
      { x: top.x + w2, y: y2 }, { x: top.x - w2, y: y2 },
    ], i % 2 ? "#f6efe2" : "#c93b3b");
  }
  // Rotating beam.
  const beamA = time * 0.7;
  const lamp = { x: top.x, y: top.y - Math.max(3, base.s * 5) };
  for (const dir of [1, -1]) {
    const ex = lamp.x + Math.cos(beamA) * dir * Math.max(60, base.s * 260);
    const ey = lamp.y + Math.sin(beamA) * dir * Math.max(10, base.s * 42);
    const g = ctx.createLinearGradient(lamp.x, lamp.y, ex, ey);
    g.addColorStop(0, "rgba(255,240,180,0.5)");
    g.addColorStop(1, "rgba(255,240,180,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(ex, ey - Math.max(6, base.s * 18));
    ctx.lineTo(ex, ey + Math.max(6, base.s * 18));
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(3, base.s * 6), 0, Math.PI * 2);
  ctx.fillStyle = "#fff2b0"; ctx.fill();
  ctx.fillStyle = "#26324a";
  ctx.fillRect(top.x - w * 0.75, top.y - Math.max(8, base.s * 13), w * 1.5, Math.max(4, base.s * 5));
}

function drawRock(ctx, cam, rock) {
  const baseL = cam.project({ x: rock.x - rock.r, y: 0, z: rock.z });
  const baseR = cam.project({ x: rock.x + rock.r, y: 0, z: rock.z });
  const mid = cam.project({ x: rock.x - rock.r * 0.22, y: rock.h * 0.62, z: rock.z });
  const peak = cam.project({ x: rock.x + rock.r * 0.12, y: rock.h, z: rock.z });
  const shoulder = cam.project({ x: rock.x + rock.r * 0.55, y: rock.h * 0.48, z: rock.z });
  if (!baseL || !baseR || !peak) return;
  poly(ctx, [baseL, mid, peak, shoulder, baseR], "#5d4a52");
  poly(ctx, [mid, peak, shoulder], "#7d6470");
  // Foam ring.
  ctx.strokeStyle = "rgba(255,255,255,0.65)";
  ctx.lineWidth = Math.max(1.4, baseL.s * 2);
  ctx.beginPath();
  ctx.ellipse((baseL.x + baseR.x) / 2, baseL.y, Math.abs(baseR.x - baseL.x) * 0.62,
    Math.abs(baseR.x - baseL.x) * 0.13, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawStorm(ctx, cam, storm, time) {
  const centre = cam.project({ x: storm.x, y: 300, z: storm.z });
  const edge = cam.project({ x: storm.x + storm.r, y: 300, z: storm.z });
  if (!centre || !edge) return;
  const w = Math.abs(edge.x - centre.x);
  // Rain curtain.
  ctx.strokeStyle = "rgba(190,215,240,0.4)";
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 44; i++) {
    const rx = centre.x + (seeded(i * 7 + Math.floor(time * 3)) - 0.5) * w * 1.7;
    const ry = centre.y + seeded(i * 11) * w * 0.72;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 7, ry + 30); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const cx = centre.x + (i - 4) * w * 0.19;
    const cy = centre.y + Math.sin(i * 1.7 + time * 0.4) * w * 0.045;
    ctx.fillStyle = i % 2 ? "rgba(52,58,84,0.92)" : "rgba(70,76,104,0.92)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.24, w * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Lightning flicker.
  if (Math.sin(time * 2.7 + storm.x) > 0.965) {
    ctx.strokeStyle = "rgba(255,246,190,0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    let lx = centre.x + w * 0.12;
    let ly = centre.y + w * 0.08;
    ctx.moveTo(lx, ly);
    for (let i = 0; i < 5; i++) { lx += (seeded(i * 3 + time) - 0.5) * 36; ly += w * 0.13; ctx.lineTo(lx, ly); }
    ctx.stroke();
  }
}

function drawRing(ctx, cam, ring, isNext, done, time, label) {
  const pts = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    pts.push(cam.project({
      x: ring.x + Math.cos(a) * RING_RADIUS,
      y: ring.y + Math.sin(a) * RING_RADIUS,
      z: ring.z,
    }));
  }
  if (pts.some((p) => !p)) return;
  const centre = cam.project(ring);
  if (!centre) return;
  if (isNext) {
    // Beacon column so the next ring reads from kilometres away.
    const foot = cam.project({ x: ring.x, y: 0, z: ring.z });
    if (foot) {
      const g = ctx.createLinearGradient(0, centre.y, 0, foot.y);
      g.addColorStop(0, "rgba(255,209,102,0.34)");
      g.addColorStop(1, "rgba(255,209,102,0.02)");
      ctx.fillStyle = g;
      const bw = Math.max(5, centre.s * 16);
      ctx.fillRect(centre.x - bw / 2, centre.y, bw, foot.y - centre.y);
    }
  }
  const pulse = isNext ? 1 + Math.sin(time * 4.2) * 0.05 : 1;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.scale(pulse, pulse);
  ctx.translate(-centre.x, -centre.y);
  const strokeRing = (width, style) => {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.lineWidth = width;
    ctx.strokeStyle = style;
    ctx.stroke();
  };
  if (done) {
    strokeRing(Math.max(2, centre.s * 4), "rgba(140,230,170,0.55)");
  } else if (isNext) {
    strokeRing(Math.max(7, centre.s * 15), "rgba(255,170,40,0.4)");
    strokeRing(Math.max(4, centre.s * 8), "#ffb703");
    strokeRing(Math.max(1.6, centre.s * 3), "#fff3cf");
    // Chevrons pointing through.
    ctx.fillStyle = "#fff3cf";
    const cs = Math.max(6, centre.s * 13);
    for (const off of [-0.5, 0, 0.5]) {
      const cy = centre.y + off * RING_RADIUS * centre.s * 0.9;
      ctx.beginPath();
      ctx.moveTo(centre.x - cs, cy - cs * 0.55);
      ctx.lineTo(centre.x + cs * 0.4, cy);
      ctx.lineTo(centre.x - cs, cy + cs * 0.55);
      ctx.lineTo(centre.x - cs * 0.35, cy);
      ctx.closePath(); ctx.fill();
    }
    ctx.font = `700 ${Math.max(14, Math.min(26, centre.s * 30))}px 'Trebuchet MS', sans-serif`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff7dd";
    ctx.shadowColor = "rgba(90,40,0,0.8)"; ctx.shadowBlur = 6;
    ctx.fillText(label, centre.x, centre.y - RING_RADIUS * centre.s - 16);
    ctx.shadowBlur = 0;
  } else {
    strokeRing(Math.max(3, centre.s * 6), "rgba(255,183,3,0.6)");
  }
  ctx.restore();
}

function drawRunway(ctx, cam, time, active) {
  const { along, across } = runwayFrame();
  const corner = (a, c, y = RUNWAY.y) => cam.project({
    x: RUNWAY.x + along.x * a + across.x * c,
    y,
    z: RUNWAY.z + along.z * a + across.z * c,
  });
  const hl = RUNWAY.length / 2;
  const hw = RUNWAY.width / 2;
  poly(ctx, [corner(-hl, -hw), corner(-hl, hw), corner(hl, hw), corner(hl, -hw)], "#39404e");
  poly(ctx, [corner(-hl, -hw - 14), corner(-hl, hw + 14), corner(hl, hw + 14), corner(hl, -hw - 14)],
    "rgba(70,110,70,0.0)");
  // Centreline dashes and threshold bars.
  ctx.fillStyle = "#f5f2e6";
  for (let a = -hl + 50; a < hl - 30; a += 84) {
    poly(ctx, [corner(a, -2.4), corner(a, 2.4), corner(a + 42, 2.4), corner(a + 42, -2.4)], "#f5f2e6");
  }
  for (let c = -hw + 7; c < hw - 4; c += 11) {
    poly(ctx, [corner(-hl + 8, c), corner(-hl + 8, c + 6), corner(-hl + 52, c + 6), corner(-hl + 52, c)], "#ffffff");
  }
  // Edge lights, chasing toward the threshold when the runway is the target.
  for (let a = -hl; a <= hl; a += 60) {
    for (const side of [-hw - 5, hw + 5]) {
      const pt = corner(a, side, RUNWAY.y + 2);
      if (!pt) continue;
      const chase = active && Math.sin(time * 6 - a * 0.03) > 0.2;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1.8, pt.s * (chase ? 5.5 : 3.4)), 0, Math.PI * 2);
      ctx.fillStyle = chase ? "#ffe66d" : "#ffd166";
      ctx.fill();
    }
  }
  const labelPt = corner(-hl - 90, 0, RUNWAY.y + 46);
  if (labelPt && labelPt.depth < 5200) {
    ctx.font = "700 22px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = active ? "#ffe66d" : "rgba(255,247,221,0.85)";
    ctx.shadowColor = "rgba(20,30,50,0.85)"; ctx.shadowBlur = 7;
    ctx.fillText(active ? "RUNWAY — LAND NORTHBOUND" : "HOME FIELD RUNWAY", labelPt.x, labelPt.y);
    ctx.shadowBlur = 0;
  }
}

function drawPlane(ctx, W, H, state, time) {
  const cx = W / 2;
  const cy = H * 0.705 + Math.sin(time * 2.1) * 3 - state.pitch * 1.15;
  const roll = (state.roll * Math.PI) / 180;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll * 0.92);
  const bob = Math.sin(time * 9) * (0.6 + state.throttle);

  // Main wing: cream with scarlet tips and lit navigation lamps.
  const wing = (side) => {
    const tipX = side * 318;
    const tipY = -34 + side * Math.sin(roll) * 6;
    const grad = ctx.createLinearGradient(0, 0, tipX, 0);
    grad.addColorStop(0, "#f7ead2");
    grad.addColorStop(0.78, "#f2ddba");
    grad.addColorStop(0.8, "#c93b3b");
    grad.addColorStop(1, "#a52f2f");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -16 + bob);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(tipX - side * 16, tipY + 30);
    ctx.lineTo(side * 30, 26 + bob);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(90,50,30,0.45)"; ctx.lineWidth = 2; ctx.stroke();
    // Aileron line + roundel.
    ctx.strokeStyle = "rgba(120,80,50,0.5)";
    ctx.beginPath();
    ctx.moveTo(side * 150, -8); ctx.lineTo(side * 292, tipY + 16); ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 205, 2, 17, 0, Math.PI * 2);
    ctx.fillStyle = "#2e6f8e"; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 205, 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#ffd166"; ctx.fill();
    // Nav lamp: red port, green starboard, strobing.
    const blink = Math.sin(time * 6) > 0.55;
    ctx.beginPath(); ctx.arc(tipX - side * 6, tipY + 14, blink ? 8 : 5, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? "#ff4d4d" : "#3dff7a";
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = blink ? 22 : 8;
    ctx.fill(); ctx.shadowBlur = 0;
  };
  wing(-1); wing(1);

  // Tailplane and fin.
  ctx.fillStyle = "#e9d6b4";
  ctx.beginPath();
  ctx.moveTo(-118, 92); ctx.lineTo(118, 92); ctx.lineTo(96, 122); ctx.lineTo(-96, 122);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c93b3b";
  ctx.beginPath();
  ctx.moveTo(-13, 34); ctx.lineTo(0, -62); ctx.lineTo(15, 34); ctx.lineTo(15, 104); ctx.lineTo(-13, 104);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#fff3cf";
  ctx.font = "700 25px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("M", 1, 6);

  // Fuselage from behind: tapered body, spine stripe, cargo door.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, "#d9c39c");
  body.addColorStop(0.5, "#fff4dc");
  body.addColorStop(1, "#cdb287");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, 38, 54, 96, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.strokeStyle = "rgba(90,50,30,0.5)"; ctx.stroke();
  ctx.fillStyle = "#2e6f8e";
  ctx.fillRect(-54, 62, 108, 13);
  ctx.strokeStyle = "rgba(70,90,110,0.75)"; ctx.lineWidth = 2.4;
  ctx.strokeRect(-30, 84, 60, 42);
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(-22, 92, 44, 26);
  ctx.strokeStyle = "#5f3d20"; ctx.strokeRect(-22, 92, 44, 26);
  ctx.beginPath(); ctx.moveTo(-22, 105); ctx.lineTo(22, 105); ctx.stroke();

  // Canopy with lit instruments glowing through it.
  const canopy = ctx.createRadialGradient(-12, -38, 6, 0, -26, 58);
  canopy.addColorStop(0, "rgba(190,235,255,0.96)");
  canopy.addColorStop(0.55, "rgba(70,140,180,0.92)");
  canopy.addColorStop(1, "rgba(28,60,96,0.96)");
  ctx.fillStyle = canopy;
  ctx.beginPath(); ctx.ellipse(0, -28, 40, 52, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#31435f"; ctx.lineWidth = 3; ctx.stroke();
  // Instrument dots: amber, green, cyan — the panel is awake.
  const lamps = ["#ffb703", "#3dff7a", "#53d8fb", "#ffb703", "#ff8a5c", "#3dff7a"];
  lamps.forEach((colour, i) => {
    const lx = -24 + (i % 3) * 24;
    const ly = -6 + Math.floor(i / 3) * 17;
    ctx.beginPath(); ctx.arc(lx, ly, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.shadowColor = colour; ctx.shadowBlur = 12;
    ctx.fill(); ctx.shadowBlur = 0;
  });
  // Pilot silhouette.
  ctx.fillStyle = "rgba(24,32,52,0.88)";
  ctx.beginPath(); ctx.arc(0, -40, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-17, -30, 34, 24);
  ctx.fillStyle = "#e8b07d";
  ctx.beginPath(); ctx.arc(0, -42, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a3b2e";
  ctx.beginPath(); ctx.arc(0, -47, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(-15, -49, 30, 5);

  // Struts, fixed gear, exhaust puffs.
  ctx.strokeStyle = "#6b5138"; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-38, 44); ctx.lineTo(-150, 6);
  ctx.moveTo(38, 44); ctx.lineTo(150, 6);
  ctx.moveTo(-30, 96); ctx.lineTo(-58, 142);
  ctx.moveTo(30, 96); ctx.lineTo(58, 142);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#26324a";
    ctx.beginPath(); ctx.ellipse(side * 62, 150, 15, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c9d4e2";
    ctx.beginPath(); ctx.arc(side * 62, 150, 6, 0, Math.PI * 2); ctx.fill();
  }
  if (state.mode === "flying" || state.mode === "title") {
    for (let i = 0; i < 5; i++) {
      const t = (time * 2.6 + i * 0.2) % 1;
      ctx.beginPath();
      ctx.arc(-46 - t * 30, 78 + t * 66, 5 + t * 15, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(245,240,230,${0.34 * (1 - t) * (0.4 + state.throttle)})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawParticles(ctx, cam, state) {
  for (const p of state.particles) {
    const pt = cam.project(p);
    if (!pt) continue;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.min(9, Math.max(2, pt.s * 4.4)), 0, Math.PI * 2);
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = Math.min(1, p.life);
    ctx.shadowColor = p.colour; ctx.shadowBlur = 14;
    ctx.fill();
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }
}

function drawBirds(ctx, W, H, state, time) {
  ctx.strokeStyle = "rgba(30,40,66,0.75)";
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    const bx = ((seeded(i * 13) * W + time * (14 + i * 3) - state.heading * 2) % (W + 120)) - 60;
    const by = H * (0.18 + seeded(i * 7) * 0.2) + Math.sin(time * 2 + i) * 8;
    const flap = Math.sin(time * 7 + i * 1.8) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 13, by + flap);
    ctx.quadraticCurveTo(bx - 4, by - 5, bx, by);
    ctx.quadraticCurveTo(bx + 4, by - 5, bx + 13, by + flap);
    ctx.stroke();
  }
}

export function drawScene(ctx, state, time, W, H) {
  const cam = makeCamera(state, W, H, time);
  drawSky(ctx, W, H, state, time);
  drawSeaSparkle(ctx, cam, state, time);

  const sortedIslands = ISLANDS
    .map((isle, index) => ({ isle, index, d: Math.hypot(isle.x - state.x, isle.z - state.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { isle, index, d } of sortedIslands) {
    if (d < 9500) drawIsland(ctx, cam, isle, index, state);
  }
  drawHarbour(ctx, cam, time);
  drawLighthouse(ctx, cam, time);
  const rocks = [...ROCK_STACKS].sort(
    (a, b) => Math.hypot(b.x - state.x, b.z - state.z) - Math.hypot(a.x - state.x, a.z - state.z),
  );
  for (const rock of rocks) drawRock(ctx, cam, rock);
  for (const storm of state.route.storms) drawStorm(ctx, cam, storm, time);
  drawRunway(ctx, cam, time, state.ringIndex >= state.route.rings.length);
  state.route.rings.forEach((ring, i) => {
    drawRing(
      ctx, cam, ring,
      i === state.ringIndex, i < state.ringIndex, time,
      `RING ${i + 1} · ${Math.max(0, Math.round(Math.hypot(ring.x - state.x, ring.z - state.z)))} m`,
    );
  });
  drawParticles(ctx, cam, state);
  drawBirds(ctx, W, H, state, time);
  drawPlane(ctx, W, H, state, time);
  return cam;
}
