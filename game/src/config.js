// LANTERN BAY GP — race constants, palette, roster and item definitions.
// A sunset-harbor kart racer: 8 karts, 3 laps, drift-charge boost, item boxes.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // road half-width in world units
export const LANES = 3;
export const CAM_H = 1180;           // camera height above the road
export const CAM_DEPTH = 0.84;       // camera depth (field of view)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const DRAW_DIST = 170;        // segments drawn ahead
export const FOG_DENSITY = 4.2;

export const MAX_SPEED = SEG_LEN * 62;        // 12,400 units/s at full throttle
export const ACCEL = MAX_SPEED / 4.2;
export const BRAKING = -MAX_SPEED * 0.85;
export const DECEL = -MAX_SPEED / 6;
export const OFFROAD_LIMIT = MAX_SPEED * 0.34;
export const OFFROAD_DECEL = -MAX_SPEED * 0.9;
export const BOOST_MULT = 1.42;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

export const PALETTE = {
  skyTop: '#2b1055', skyMid: '#7b2d8b', skyLow: '#ff7e47', sun: '#ffd166',
  sea: '#1d6f77', seaSparkle: '#ffd9a0', mountain: '#3a1c5e',
  roadA: '#4a4360', roadB: '#443d59', rumbleA: '#ff5964', rumbleB: '#fff3e4',
  lane: '#ffe8c9', groundA: '#14666b', groundB: '#125c63',
  pierA: '#8a5a3b', pierB: '#7d5134', ink: '#1c1033', paper: '#fff6e9',
  gold: '#ffc53d', teal: '#2ec4b6', coral: '#ff5964',
};

// The eight racers. You are YOU (coral); rivals are distinct by colour + helmet.
export const ROSTER = [
  { name: 'YOU',   body: '#ff5964', dark: '#c73e4b', helmet: '#fff3e4', stripe: '#ff5964' },
  { name: 'MIRA',  body: '#2ec4b6', dark: '#1d9488', helmet: '#0e4d4a', stripe: '#2ec4b6' },
  { name: 'JUN',   body: '#ffc53d', dark: '#d99a16', helmet: '#5e3d00', stripe: '#ffc53d' },
  { name: 'SABLE', body: '#7b5cff', dark: '#5a3ed1', helmet: '#e6e0ff', stripe: '#7b5cff' },
  { name: 'PIKE',  body: '#38b000', dark: '#2a8500', helmet: '#eaffea', stripe: '#38b000' },
  { name: 'ROOK',  body: '#ff8fab', dark: '#e05d82', helmet: '#6e1030', stripe: '#ff8fab' },
  { name: 'OTTO',  body: '#4cc9f0', dark: '#2d9bc4', helmet: '#08324a', stripe: '#4cc9f0' },
  { name: 'WREN',  body: '#f4f1de', dark: '#c9c2a8', helmet: '#e07a2f', stripe: '#e07a2f' },
];

// Items you pick up from the glowing boxes. Each reads at a glance: one big
// icon, one word. TURBO boosts, SHIELD blocks one hit, OIL drops a slick
// behind you, FIREWORK rockets ahead and spins the first kart it meets.
export const ITEMS = {
  turbo:    { label: 'TURBO',    color: '#ff8c42', blurb: 'Boost!' },
  shield:   { label: 'SHIELD',   color: '#4cc9f0', blurb: 'Blocks one hit' },
  oil:      { label: 'OIL',      color: '#3a3a4a', blurb: 'Drop a slick' },
  firework: { label: 'FIREWORK', color: '#ff5964', blurb: 'Spin a rival' },
};
export const ITEM_KEYS = Object.keys(ITEMS);
