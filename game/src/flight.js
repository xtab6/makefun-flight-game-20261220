// Flight model and sortie state for Meridian Courier. Arcade-honest: throttle
// sets target speed, pitch trades speed for altitude, banking turns the crate,
// fuel burns with throttle, and the sea / terrain / rock stacks end sorties.

import { ROUTES, RUNWAY, islandHeightAt, rockAt, stormAt, runwayLocal } from "./world.js";

export const RING_RADIUS = 46;

export function newSortie(routeIndex) {
  const route = ROUTES[routeIndex];
  return {
    routeIndex,
    route,
    mode: "title", // title | flying | paused | landed | crashed
    x: -180, y: 150, z: -650,
    heading: 8, // degrees, 0 = north
    pitch: 0, // degrees, + climbs
    roll: 0, // degrees, + banks right
    speed: 62, // m/s
    throttle: 0.62,
    fuel: route.fuel,
    hull: 100,
    ringIndex: 0,
    score: 0,
    time: 0,
    message: "",
    messageT: 0,
    shake: 0,
    nearMissArmed: true,
    particles: [],
    events: [],
    endTitle: "",
    endLines: [],
  };
}

export function headingVector(headingDeg) {
  const h = (headingDeg * Math.PI) / 180;
  return { x: Math.sin(h), z: Math.cos(h) };
}

export function compassLabel(headingDeg) {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const norm = ((headingDeg % 360) + 360) % 360;
  return names[Math.round(norm / 45) % 8];
}

function say(state, text) {
  state.message = text;
  state.messageT = 3.2;
}

function burst(state, x, y, z, colour, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = 6 + Math.random() * 22;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * v, vy: (Math.random() - 0.3) * 18, vz: Math.sin(a) * v,
      life: 0.9 + Math.random() * 0.7, colour,
    });
  }
}

function endSortie(state, mode, title, lines) {
  state.mode = mode;
  state.endTitle = title;
  state.endLines = lines;
  state.events.push(mode === "landed" ? "victory" : "crash");
}

export function stepFlight(state, input, dt) {
  state.events.length = 0;
  if (state.messageT > 0) state.messageT -= dt;
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 9 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.mode !== "flying") return;

  state.time += dt;

  // Throttle: Shift / Ctrl, or R / F, nudged by the mouse wheel too.
  if (input.throttleUp) state.throttle = Math.min(1, state.throttle + dt * 0.45);
  if (input.throttleDown) state.throttle = Math.max(0, state.throttle - dt * 0.45);
  state.throttle = Math.max(0, Math.min(1, state.throttle + (input.wheel || 0)));

  const powered = state.fuel > 0;
  if (powered) state.fuel = Math.max(0, state.fuel - dt * (0.16 + state.throttle * 0.52));
  const targetSpeed = powered ? 26 + state.throttle * 78 : 24;
  // Pitching up bleeds speed; diving buys it back. That is the whole game.
  const pitchDrag = Math.sin((state.pitch * Math.PI) / 180) * 26;
  state.speed += ((targetSpeed - pitchDrag) - state.speed) * Math.min(1, dt * 0.55);
  state.speed = Math.max(14, Math.min(128, state.speed));

  // Controls: arrows / WASD, mouse position steers when it is off-centre.
  const pitchInput = (input.pitchUp ? 1 : 0) - (input.pitchDown ? 1 : 0) + (input.mousePitch || 0);
  const rollInput = (input.rollRight ? 1 : 0) - (input.rollLeft ? 1 : 0) + (input.mouseRoll || 0);
  const authority = Math.min(1, state.speed / 55);
  state.pitch += pitchInput * dt * 34 * authority;
  state.pitch -= state.pitch * dt * (pitchInput === 0 ? 0.55 : 0.08);
  state.pitch = Math.max(-32, Math.min(30, state.pitch));
  if (state.speed < 34 && state.pitch > 4) state.pitch -= dt * 22; // stall nose-drop
  const targetRoll = Math.max(-1, Math.min(1, rollInput)) * 52;
  state.roll += (targetRoll - state.roll) * Math.min(1, dt * 4.2);
  state.heading += Math.sin((state.roll * Math.PI) / 180) * dt * 30 * authority;
  state.heading = ((state.heading % 360) + 360) % 360;

  const dir = headingVector(state.heading);
  const climb = Math.sin((state.pitch * Math.PI) / 180) * state.speed;
  const ground = state.speed * Math.cos((state.pitch * Math.PI) / 180);
  state.x += dir.x * ground * dt;
  state.z += dir.z * ground * dt;
  state.y += climb * dt;
  if (state.y > 620) { state.y = 620; state.pitch = Math.min(state.pitch, 0); }

  // Storm cells: shake, hull wear, extra fuel burn, and a score drip for nerve.
  const storm = stormAt(state.route, state.x, state.z);
  if (storm && state.y < 330) {
    state.shake = Math.min(1, state.shake + dt * 2.4);
    state.hull -= dt * 3.4;
    state.fuel = Math.max(0, state.fuel - dt * 0.35);
    state.score += dt * 6;
    if (Math.random() < dt * 0.7) say(state, "Storm cell! Hull groaning — climb or turn out.");
    if (state.hull <= 0) {
      endSortie(state, "crashed", "Broken up in the storm", [
        "The cell tore the little courier apart.",
        `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
      ]);
      return;
    }
  } else {
    state.shake = Math.max(0, state.shake - dt * 1.6);
  }

  // Delivery rings, in sequence.
  const ring = state.route.rings[state.ringIndex];
  if (ring) {
    const d = Math.hypot(state.x - ring.x, state.y - ring.y, state.z - ring.z);
    if (d < RING_RADIUS) {
      state.ringIndex += 1;
      const centred = Math.max(0, 1 - d / RING_RADIUS);
      const points = Math.round(300 + centred * 400 + state.speed * 2);
      state.score += points;
      burst(state, ring.x, ring.y, ring.z, "#ffd166", 42);
      state.events.push("ring");
      if (state.ringIndex >= state.route.rings.length) {
        say(state, "All cargo delivered! Line up on the lit runway, northbound.");
      } else {
        say(state, `Ring delivered +${points}. Next beacon lit.`);
      }
    }
  }

  // Near misses on rock stacks pay, once per pass.
  const rock = rockAt(state.x, state.z);
  let nearRock = false;
  for (const r of [rock]) {
    if (r && state.y < r.h + 26) nearRock = true;
  }
  if (!rock) {
    // Wider near-miss scan without importing the whole list twice.
    nearRock = false;
  }
  if (rock && state.y <= rock.h) {
    burst(state, state.x, state.y, state.z, "#ff8a5c", 60);
    endSortie(state, "crashed", "Clipped a rock stack", [
      "The stack was exactly where the chart said. It usually is.",
      `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
    ]);
    return;
  }
  if (nearRock && state.nearMissArmed) {
    state.nearMissArmed = false;
    state.score += 150;
    say(state, "Near miss +150. The gulls applaud.");
    state.events.push("near");
  }
  if (!rock) state.nearMissArmed = true;

  // Terrain and sea.
  const terrain = islandHeightAt(state.x, state.z);
  const local = runwayLocal(state.x, state.z);
  const overRunway =
    Math.abs(local.across) < RUNWAY.width / 2 &&
    Math.abs(local.along) < RUNWAY.length / 2;
  if (state.y <= Math.max(terrain, 2) + 2) {
    if (overRunway && state.ringIndex >= state.route.rings.length) {
      const headingErr = Math.min(
        Math.abs(state.heading - RUNWAY.heading),
        360 - Math.abs(state.heading - RUNWAY.heading),
      );
      if (state.speed < 58 && headingErr < 22 && state.pitch > -14) {
        const timeBonus = Math.max(0, Math.round((state.route.par - state.time) * 8));
        const fuelBonus = Math.round(state.fuel * 9);
        const hullBonus = Math.round(state.hull * 4);
        state.score += 800 + timeBonus + fuelBonus + hullBonus;
        state.y = RUNWAY.y + 3;
        endSortie(state, "landed", "Delivered and down safe", [
          `${state.route.name} complete in ${formatTime(state.time)} (par ${formatTime(state.route.par)}).`,
          `Landing +800 · time bonus +${timeBonus} · fuel +${fuelBonus} · hull +${hullBonus}`,
          `Final score ${Math.round(state.score)} — press Enter for another sortie.`,
        ]);
      } else {
        endSortie(state, "crashed", "Heavy arrival on the runway", [
          state.speed >= 58
            ? "Too fast: bleed speed below 58 m/s on final."
            : "Off the centreline heading: line up northbound, wings level.",
          `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
        ]);
      }
    } else if (overRunway) {
      endSortie(state, "crashed", "Landed with cargo still aboard", [
        "The runway is for after the last ring. The postmaster is furious.",
        `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
      ]);
    } else if (terrain > 4) {
      endSortie(state, "crashed", "Forced landing on the hillside", [
        state.fuel <= 0 ? "Out of fuel, out of sky." : "Terrain always wins the argument.",
        `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
      ]);
    } else {
      endSortie(state, "crashed", "Ditched in the sea", [
        "The crate floats. The cargo, sadly, does not.",
        `Rings delivered: ${state.ringIndex} of ${state.route.rings.length}`,
      ]);
    }
    return;
  }
  if (state.fuel <= 0 && state.messageT <= 0) {
    say(state, "Fuel dry — glide for the runway or a soft hillside.");
  }
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function nextTarget(state) {
  const ring = state.route.rings[state.ringIndex];
  if (ring) return { ...ring, kind: "ring", label: `RING ${state.ringIndex + 1}` };
  return { x: RUNWAY.x, y: RUNWAY.y + 30, z: RUNWAY.z, kind: "runway", label: "RUNWAY" };
}
