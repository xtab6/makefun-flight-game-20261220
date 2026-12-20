// Cockpit HUD for Meridian Courier: lit instrument panels for altitude,
// speed and heading, a compass tape, fuel / hull / throttle bars, cargo
// progress, a minimap of the archipelago, and title / end-of-sortie cards.

import { ISLANDS, RUNWAY, ROUTES } from "./world.js";
import { compassLabel, formatTime, nextTarget } from "./flight.js";

function panel(ctx, x, y, w, h, title) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fillStyle = "rgba(13,22,40,0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,209,102,0.75)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd166";
  ctx.fillText(title, x + 14, y + 22);
  ctx.restore();
}

function bigValue(ctx, x, y, value, unit) {
  ctx.font = "800 38px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#fff7dd";
  ctx.shadowColor = "rgba(255,170,40,0.65)";
  ctx.shadowBlur = 10;
  ctx.fillText(value, x, y);
  const w = ctx.measureText(value).width;
  ctx.shadowBlur = 0;
  ctx.font = "700 15px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#9fd8e8";
  ctx.fillText(unit, x + w + 6, y);
}

function bar(ctx, x, y, w, frac, colour, warn) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, 13, 6);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), 13, 6);
  ctx.fillStyle = warn ? "#ff5d5d" : colour;
  ctx.fill();
}

function drawCompass(ctx, W, state) {
  const w = 460;
  const x = W / 2 - w / 2;
  const y = 18;
  panel(ctx, x, y, w, 58, "");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, w - 12, 46, 10);
  ctx.clip();
  const pxPerDeg = 4.4;
  for (let d = -70; d <= 70; d += 5) {
    const heading = ((Math.round(state.heading / 5) * 5 + d) % 360 + 360) % 360;
    const rel = ((heading - state.heading + 540) % 360) - 180;
    const sx = W / 2 + rel * pxPerDeg;
    const major = heading % 45 === 0;
    ctx.strokeStyle = major ? "#ffd166" : "rgba(220,235,255,0.55)";
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, y + 40);
    ctx.lineTo(sx, y + (major ? 22 : 31));
    ctx.stroke();
    if (major) {
      ctx.font = "800 17px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = heading === 0 ? "#ffe66d" : "#eaf6ff";
      ctx.fillText(compassLabel(heading), sx, y + 20);
    }
  }
  ctx.restore();
  // Centre caret + digital heading.
  ctx.fillStyle = "#ff8a5c";
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, y + 58);
  ctx.lineTo(W / 2 + 9, y + 58);
  ctx.lineTo(W / 2, y + 44);
  ctx.closePath(); ctx.fill();
  ctx.font = "800 21px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff7dd";
  ctx.fillText(
    `${String(Math.round(state.heading)).padStart(3, "0")}° ${compassLabel(state.heading)}`,
    W / 2, y + 92,
  );
}

function drawMinimap(ctx, W, H, state) {
  const size = 196;
  const x = W - size - 22;
  const y = H - size - 22;
  panel(ctx, x, y, size, size, "CHART");
  const mapX = (wx) => x + size / 2 + wx * 0.021;
  const mapY = (wz) => y + size - 24 - wz * 0.0165;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 30, size - 12, size - 38, 10);
  ctx.clip();
  ctx.fillStyle = "rgba(24,84,110,0.85)";
  ctx.fillRect(x, y, size, size);
  for (const isle of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(mapX(isle.x), mapY(isle.z), isle.r * 0.021, isle.r * 0.0165, 0, 0, Math.PI * 2);
    ctx.fillStyle = `hsl(${isle.hue}, 45%, 42%)`;
    ctx.fill();
  }
  for (const storm of state.route.storms) {
    ctx.beginPath();
    ctx.arc(mapX(storm.x), mapY(storm.z), storm.r * 0.019, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(60,66,96,0.75)";
    ctx.fill();
  }
  state.route.rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), i === state.ringIndex ? 7 : 5, 0, Math.PI * 2);
    ctx.strokeStyle = i < state.ringIndex ? "#3dff7a" : "#ffd166";
    ctx.lineWidth = i === state.ringIndex ? 3.4 : 2.2;
    ctx.stroke();
  });
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(mapX(RUNWAY.x) - 3, mapY(RUNWAY.z) - 13, 6, 26);
  // Plane wedge.
  const px = mapX(state.x);
  const py = mapY(state.z);
  const a = (state.heading * Math.PI) / 180;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = "#ff8a5c";
  ctx.strokeStyle = "#fff7dd"; ctx.lineWidth = 1.6;
  ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawTargetArrow(ctx, W, H, state) {
  const target = nextTarget(state);
  const dx = target.x - state.x;
  const dz = target.z - state.z;
  const bearing = ((Math.atan2(dx, dz) * 180) / Math.PI + 360) % 360;
  const rel = ((bearing - state.heading + 540) % 360) - 180;
  const dist = Math.round(Math.hypot(dx, dz));
  const cx = W / 2;
  const cy = H - 118;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(13,22,40,0.72)"; ctx.fill();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
  ctx.rotate((rel * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -24); ctx.lineTo(10, 8); ctx.lineTo(0, 2); ctx.lineTo(-10, 8);
  ctx.closePath();
  ctx.fillStyle = "#ffe66d"; ctx.fill();
  ctx.restore();
  ctx.font = "800 17px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff7dd";
  ctx.shadowColor = "rgba(20,30,50,0.9)"; ctx.shadowBlur = 6;
  ctx.fillText(`${target.label} · ${dist} m`, cx, cy + 56);
  ctx.shadowBlur = 0;
}

export function drawHud(ctx, state, W, H) {
  ctx.textAlign = "left";
  // Left instrument stack: altitude + speed, the two numbers that matter.
  panel(ctx, 22, 22, 218, 96, "ALTITUDE");
  bigValue(ctx, 38, 92, String(Math.max(0, Math.round(state.y * 3.281))), "ft");
  ctx.font = "600 14px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#9fd8e8";
  ctx.fillText(`${Math.max(0, Math.round(state.y))} m above the sea`, 38, 112);

  panel(ctx, 22, 132, 218, 96, "AIRSPEED");
  bigValue(ctx, 38, 202, String(Math.round(state.speed * 1.944)), "kt");
  ctx.font = "600 14px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = state.speed < 36 ? "#ff8a8a" : "#9fd8e8";
  ctx.fillText(
    state.speed < 36 ? "STALL WARNING — nose down" : `${Math.round(state.speed)} m/s · pitch ${Math.round(state.pitch)}°`,
    38, 222,
  );

  // Right stack: score, time, cargo.
  panel(ctx, W - 240, 22, 218, 96, "SCORE · TIME");
  bigValue(ctx, W - 224, 92, String(Math.round(state.score)), "");
  ctx.font = "700 17px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#9fd8e8";
  ctx.fillText(`${formatTime(state.time)} / par ${formatTime(state.route.par)}`, W - 224, 112);

  panel(ctx, W - 240, 132, 218, 96, "CARGO RINGS");
  const total = state.route.rings.length;
  const ringStep = total > 7 ? 19 : 24;
  for (let i = 0; i < total; i++) {
    const cx = W - 204 + i * ringStep;
    ctx.beginPath(); ctx.arc(cx, 182, 9, 0, Math.PI * 2);
    if (i < state.ringIndex) { ctx.fillStyle = "#3dff7a"; ctx.fill(); }
    ctx.strokeStyle = i === state.ringIndex ? "#ffe66d" : "#ffd166";
    ctx.lineWidth = i === state.ringIndex ? 3.6 : 2.2;
    ctx.stroke();
  }
  ctx.font = "700 16px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#fff7dd";
  ctx.fillText(
    state.ringIndex >= total ? "All delivered — land!" : `${state.ringIndex} of ${total} delivered`,
    W - 224, 216,
  );

  drawCompass(ctx, W, state);

  // Bottom-left gauges: fuel, hull, throttle.
  panel(ctx, 22, H - 168, 252, 146, "ENGINE · AIRFRAME");
  ctx.textAlign = "left";
  ctx.font = "700 14px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#eaf6ff";
  ctx.fillText(`FUEL ${Math.round(state.fuel)}%`, 38, H - 112);
  bar(ctx, 38, H - 104, 218, state.fuel / 100, "#ffb703", state.fuel < 18);
  ctx.fillText(`HULL ${Math.max(0, Math.round(state.hull))}%`, 38, H - 72);
  bar(ctx, 38, H - 64, 218, state.hull / 100, "#3dff7a", state.hull < 35);
  ctx.fillText(`THROTTLE ${Math.round(state.throttle * 100)}%`, 38, H - 34);
  bar(ctx, 150, H - 46, 106, state.throttle, "#53d8fb", false);

  drawMinimap(ctx, W, H, state);
  if (state.mode === "flying") drawTargetArrow(ctx, W, H, state);

  if (state.messageT > 0 && state.message) {
    ctx.font = "800 25px 'Trebuchet MS', sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(state.message).width + 44;
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, 128, w, 46, 23);
    ctx.fillStyle = "rgba(13,22,40,0.82)"; ctx.fill();
    ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#fff7dd";
    ctx.fillText(state.message, W / 2, 159);
  }
}

export function drawTitle(ctx, state, W, H, time) {
  ctx.fillStyle = "rgba(10,16,34,0.34)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.font = "900 84px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#fff7dd";
  ctx.shadowColor = "rgba(160,70,10,0.85)";
  ctx.shadowBlur = 22;
  ctx.fillText("MERIDIAN COURIER", W / 2, 150);
  ctx.shadowBlur = 0;
  ctx.font = "700 25px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffe6b3";
  ctx.fillText("Fly the post through glowing rings over a golden archipelago — then land it.", W / 2, 192);

  ROUTES.forEach((route, i) => {
    const x = W / 2 - 480 + i * 330;
    const y = 512;
    const selected = i === state.routeIndex;
    ctx.beginPath();
    ctx.roundRect(x, y, 300, 104, 16);
    ctx.fillStyle = selected ? "rgba(255,183,3,0.92)" : "rgba(13,22,40,0.8)";
    ctx.fill();
    ctx.strokeStyle = selected ? "#fff7dd" : "rgba(255,209,102,0.7)";
    ctx.lineWidth = selected ? 3.4 : 2;
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.font = "800 21px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = selected ? "#3a2403" : "#ffd166";
    ctx.fillText(route.name, x + 18, y + 36);
    ctx.font = "600 16px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = selected ? "#5a3c08" : "#eaf6ff";
    wrapText(ctx, route.blurb, x + 18, y + 58, 264, 20);
    ctx.font = "700 15px 'Trebuchet MS', sans-serif";
    ctx.fillText(`${route.rings.length} rings · fuel ${route.fuel}% · par ${formatTime(route.par)}`, x + 18, y + 92);
  });

  ctx.textAlign = "center";
  ctx.font = "800 27px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = Math.sin(time * 3.4) > -0.25 ? "#ffe66d" : "#fff7dd";
  ctx.shadowColor = "rgba(20,30,50,0.9)"; ctx.shadowBlur = 8;
  ctx.fillText("Press ENTER or click to take off · 1 / 2 / 3 picks the route", W / 2, 656);
  ctx.shadowBlur = 0;
  ctx.font = "600 19px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#eaf6ff";
  ctx.fillText("Arrows / WASD fly · mouse steers · Shift / Ctrl throttle · P pause · M mute · R restart", W / 2, 688);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export function drawEndCard(ctx, state, W, H) {
  ctx.fillStyle = state.mode === "landed" ? "rgba(12,40,30,0.42)" : "rgba(44,14,14,0.46)";
  ctx.fillRect(0, 0, W, H);
  const w = 720;
  const h = 300;
  const x = W / 2 - w / 2;
  const y = H / 2 - h / 2 - 40;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.fillStyle = "rgba(13,22,40,0.92)";
  ctx.fill();
  ctx.strokeStyle = state.mode === "landed" ? "#3dff7a" : "#ff8a5c";
  ctx.lineWidth = 3.4;
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.font = "900 52px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#fff7dd";
  ctx.fillText(state.endTitle, W / 2, y + 84);
  ctx.font = "600 23px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#eaf6ff";
  state.endLines.forEach((line, i) => ctx.fillText(line, W / 2, y + 142 + i * 40));
  ctx.font = "800 24px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffe66d";
  ctx.fillText("ENTER — fly again · 1 / 2 / 3 — change route", W / 2, y + h - 34);
}

export function drawPaused(ctx, W, H) {
  ctx.fillStyle = "rgba(10,16,34,0.5)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.font = "900 64px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#fff7dd";
  ctx.fillText("PAUSED", W / 2, H / 2 - 8);
  ctx.font = "700 24px 'Trebuchet MS', sans-serif";
  ctx.fillStyle = "#ffe6b3";
  ctx.fillText("P or Enter to resume · the post can wait a moment", W / 2, H / 2 + 40);
}
