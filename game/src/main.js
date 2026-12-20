// Meridian Courier entry point: input (keyboard + mouse), the frame loop,
// route selection, pause/restart, and deterministic screenshot presets
// (?shot=1..4) that pose the real game for its cover renders.

import { newSortie, stepFlight } from "./flight.js";
import { drawScene } from "./render.js";
import { drawHud, drawTitle, drawEndCard, drawPaused } from "./hud.js";
import { SoundKit } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const sound = new SoundKit();

let state = newSortie(0);
const keys = new Set();
const mouse = { x: 0, y: 0, active: false };
let wheelDelta = 0;

function startSortie(routeIndex) {
  state = newSortie(routeIndex);
  state.mode = "flying";
  state.message = `${state.route.name} — follow the golden beacon!`;
  state.messageT = 3.4;
  sound.wake();
}

function toTitle(routeIndex) {
  state = newSortie(routeIndex);
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);
  sound.wake();
  if (key === "m") {
    const muted = sound.toggleMute();
    state.message = muted ? "Sound muted." : "Sound on.";
    state.messageT = 1.6;
  }
  if (key === "1" || key === "2" || key === "3") {
    const routeIndex = Number(key) - 1;
    if (state.mode === "flying" || state.mode === "paused") startSortie(routeIndex);
    else toTitle(routeIndex);
  }
  if (key === "enter") {
    if (state.mode === "title" || state.mode === "landed" || state.mode === "crashed") {
      startSortie(state.routeIndex);
    } else if (state.mode === "paused") {
      state.mode = "flying";
    }
  }
  if (key === "p" || key === "escape") {
    if (state.mode === "flying") state.mode = "paused";
    else if (state.mode === "paused") state.mode = "flying";
  }
  if (key === "r" && state.mode !== "title") startSortie(state.routeIndex);
});
window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener("pointerdown", () => {
  sound.wake();
  if (state.mode === "title" || state.mode === "landed" || state.mode === "crashed") {
    startSortie(state.routeIndex);
  }
});
canvas.addEventListener("wheel", (event) => {
  event.preventDefault();
  wheelDelta += event.deltaY < 0 ? 0.05 : -0.05;
}, { passive: false });

function readInput() {
  const dead = 0.16;
  const mouseRoll = mouse.active && Math.abs(mouse.x) > dead ? (mouse.x - Math.sign(mouse.x) * dead) * 0.9 : 0;
  const mousePitch = mouse.active && Math.abs(mouse.y) > dead ? -(mouse.y - Math.sign(mouse.y) * dead) * 0.75 : 0;
  const input = {
    pitchUp: keys.has("arrowup") || keys.has("w"),
    pitchDown: keys.has("arrowdown") || keys.has("s"),
    rollLeft: keys.has("arrowleft") || keys.has("a"),
    rollRight: keys.has("arrowright") || keys.has("d"),
    throttleUp: keys.has("shift") || keys.has("e"),
    throttleDown: keys.has("control") || keys.has("q"),
    mouseRoll,
    mousePitch,
    wheel: wheelDelta,
  };
  wheelDelta = 0;
  return input;
}

// Screenshot presets: pose the genuine simulation at four story beats so the
// entry's renders show harbour departure, a lighthouse ring, a storm dodge
// with cargo bursting, and the lit final approach.
function applyShotPreset(n) {
  if (n === 1) {
    state = newSortie(0);
    state.x = -70; state.y = 168; state.z = 60;
    state.heading = 9; state.roll = -9; state.pitch = 3;
    state.speed = 71; state.throttle = 0.68;
  } else if (n === 2) {
    state = newSortie(1);
    state.mode = "flying";
    state.x = 60; state.y = 188; state.z = -60;
    state.heading = 6; state.roll = 14; state.pitch = 2;
    state.speed = 82; state.throttle = 0.78; state.fuel = 79;
    state.score = 1450; state.time = 48;
    state.message = "Ring delivered +812. Next beacon lit.";
    state.messageT = 3;
  } else if (n === 3) {
    state = newSortie(2);
    state.mode = "flying";
    state.x = -420; state.y = 228; state.z = 2380;
    state.heading = 344; state.roll = -24; state.pitch = 6;
    state.speed = 88; state.throttle = 0.86; state.fuel = 57; state.hull = 84;
    state.ringIndex = 3; state.score = 3260; state.time = 104; state.shake = 0.45;
    state.message = "Storm cell! Hull groaning — climb or turn out.";
    state.messageT = 3;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      state.particles.push({
        x: state.x + Math.cos(a) * 42, y: state.y + Math.sin(a) * 34,
        z: state.z + 130 + Math.sin(a * 3) * 18,
        vx: Math.cos(a) * 8, vy: 4, vz: 0, life: 1.1,
        colour: i % 3 ? "#ffd166" : "#53d8fb",
      });
    }
  } else if (n === 4) {
    state = newSortie(0);
    state.mode = "flying";
    state.x = 172; state.y = 102; state.z = 8480;
    state.heading = 3; state.roll = 5; state.pitch = -4;
    state.speed = 49; state.throttle = 0.34; state.fuel = 38;
    state.ringIndex = state.route.rings.length;
    state.score = 5210; state.time = 138;
    state.message = "All cargo delivered! Line up on the lit runway, northbound.";
    state.messageT = 3;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = Number(params.get("shot") || 0);
if (shot >= 1 && shot <= 4) applyShotPreset(shot);

let last = performance.now();
let elapsed = shot ? 7.3 : 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  if (!shot) {
    stepFlight(state, readInput(), dt);
    for (const event of state.events) {
      if (event === "ring") sound.ring();
      if (event === "near") sound.near();
      if (event === "victory") sound.victory();
      if (event === "crash") sound.crash();
    }
    sound.setEngine(state.throttle, state.speed, state.mode === "flying");
  }
  drawScene(ctx, state, elapsed, W, H);
  drawHud(ctx, state, W, H);
  if (state.mode === "title") drawTitle(ctx, state, W, H, elapsed);
  if (state.mode === "landed" || state.mode === "crashed") drawEndCard(ctx, state, W, H);
  if (state.mode === "paused") drawPaused(ctx, W, H);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
