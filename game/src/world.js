// The archipelago Meridian Courier flies over: islands, harbour, lighthouse,
// rock stacks, storm cells, delivery rings and the home runway. All positions
// are metres in a flat world: x east, z north, y up. Sea level is y = 0.

export const SEA = 0;

export const ISLANDS = [
  { x: 0, z: 0, r: 620, h: 46, name: "Harbour Isle", hue: 96 },
  { x: -1500, z: 1700, r: 520, h: 88, name: "Kite Island", hue: 108 },
  { x: 1450, z: 2300, r: 600, h: 112, name: "Amber Peak", hue: 84 },
  { x: -400, z: 3900, r: 720, h: 96, name: "Tern Atoll", hue: 118 },
  { x: 2100, z: 4300, r: 480, h: 74, name: "Copper Cay", hue: 76 },
  { x: -2300, z: 5200, r: 640, h: 128, name: "Widow's Tooth", hue: 100 },
  { x: 700, z: 6100, r: 780, h: 104, name: "Lantern Island", hue: 110 },
  { x: -1200, z: 7600, r: 560, h: 90, name: "Saffron Shoal", hue: 88 },
  { x: 2600, z: 7900, r: 660, h: 118, name: "Vesper Rock", hue: 102 },
  { x: 200, z: 9300, r: 900, h: 82, name: "Home Field Isle", hue: 94 },
  { x: -3300, z: 3000, r: 430, h: 66, name: "Pale Reef", hue: 122 },
  { x: 3400, z: 6200, r: 500, h: 92, name: "Gullwatch", hue: 106 },
];

export const LIGHTHOUSE = { x: 480, z: 640, h: 58 };
export const HARBOUR = { x: -260, z: 330 };

export const ROCK_STACKS = [
  { x: -820, z: 1250, r: 46, h: 150 },
  { x: 900, z: 1750, r: 54, h: 185 },
  { x: 250, z: 3050, r: 42, h: 140 },
  { x: -1550, z: 3450, r: 60, h: 205 },
  { x: 1500, z: 3650, r: 48, h: 165 },
  { x: -650, z: 4850, r: 52, h: 190 },
  { x: 1350, z: 5450, r: 44, h: 155 },
  { x: -300, z: 6850, r: 58, h: 200 },
  { x: 1750, z: 7050, r: 46, h: 160 },
  { x: -1450, z: 8450, r: 50, h: 175 },
  { x: 1150, z: 8750, r: 42, h: 145 },
];

export const RUNWAY = {
  x: 200, z: 9300, heading: 0, length: 720, width: 64, y: 34,
};

export const ROUTES = [
  {
    id: 1,
    name: "Route 1 · Harbour Post",
    blurb: "Five gentle rings over the harbour islands. Learn the crate.",
    fuel: 100,
    par: 150,
    rings: [
      { x: 120, y: 150, z: 1050 },
      { x: -900, y: 185, z: 2050 },
      { x: 850, y: 210, z: 2950 },
      { x: -250, y: 195, z: 4300 },
      { x: 650, y: 175, z: 5650 },
    ],
    storms: [{ x: 1700, z: 3400, r: 420 }],
  },
  {
    id: 2,
    name: "Route 2 · Lantern Run",
    blurb: "Seven rings, two storm cells, tighter fuel. Mind the stacks.",
    fuel: 86,
    par: 210,
    rings: [
      { x: 250, y: 165, z: 1100 },
      { x: -1150, y: 230, z: 2150 },
      { x: 1150, y: 255, z: 3200 },
      { x: -700, y: 220, z: 4550 },
      { x: 1050, y: 240, z: 5600 },
      { x: -450, y: 205, z: 6900 },
      { x: 500, y: 180, z: 8000 },
    ],
    storms: [
      { x: -150, z: 3700, r: 480 },
      { x: 1500, z: 6500, r: 460 },
    ],
  },
  {
    id: 3,
    name: "Route 3 · Widow's Circuit",
    blurb: "Nine low rings through the teeth of the archipelago.",
    fuel: 74,
    par: 270,
    rings: [
      { x: -350, y: 140, z: 1000 },
      { x: 950, y: 190, z: 1950 },
      { x: -1400, y: 215, z: 2900 },
      { x: 650, y: 175, z: 3950 },
      { x: -1050, y: 230, z: 5000 },
      { x: 1250, y: 200, z: 6000 },
      { x: -750, y: 180, z: 7100 },
      { x: 850, y: 215, z: 8100 },
      { x: 150, y: 165, z: 8750 },
    ],
    storms: [
      { x: 300, z: 3400, r: 520 },
      { x: -1400, z: 6200, r: 500 },
      { x: 1300, z: 7600, r: 480 },
    ],
  },
];

export function islandHeightAt(x, z) {
  let best = SEA;
  for (const isle of ISLANDS) {
    const dx = x - isle.x;
    const dz = z - isle.z;
    const d = Math.hypot(dx, dz);
    if (d < isle.r) {
      const t = 1 - d / isle.r;
      const h = isle.h * t * t * (3 - 2 * t);
      if (h > best) best = h;
    }
  }
  return best;
}

export function rockAt(x, z) {
  for (const rock of ROCK_STACKS) {
    if (Math.hypot(x - rock.x, z - rock.z) < rock.r) return rock;
  }
  return null;
}

export function stormAt(route, x, z) {
  for (const storm of route.storms) {
    if (Math.hypot(x - storm.x, z - storm.z) < storm.r) return storm;
  }
  return null;
}

export function runwayFrame() {
  const h = (RUNWAY.heading * Math.PI) / 180;
  return {
    along: { x: Math.sin(h), z: Math.cos(h) },
    across: { x: Math.cos(h), z: -Math.sin(h) },
  };
}

export function runwayLocal(x, z) {
  const { along, across } = runwayFrame();
  const dx = x - RUNWAY.x;
  const dz = z - RUNWAY.z;
  return {
    along: dx * along.x + dz * along.z,
    across: dx * across.x + dz * across.z,
  };
}
