// Fighter definitions and move data for Duel Dapur Panas (Hot Kitchen Duel).
// Two chefs settle who runs the night-market warung: Bimo the wok master
// against Sari the chili queen. Same keyboard, best of 3 rounds, 60 seconds.

export const VIEW_W = 1280;
export const VIEW_H = 480;
export const FLOOR_Y = 402;
export const STAGE_LEFT = 70;
export const STAGE_RIGHT = 1210;
export const GRAVITY = 0.9;
export const WALK_SPEED = 3.4;
export const JUMP_V = -13.2;
export const ROUND_TIME_SEC = 60;
export const TICK = 1 / 60;

export const FIGHTERS = [
  {
    id: 'bimo',
    name: 'BIMO',
    title: 'Raja Wajan',
    color: '#e8491d', // wok-fire orange-red
    dark: '#8f1f0a',
    accent: '#ffb347',
    skin: '#f2c29b',
    hat: 'tall', // tall white chef hat
    weapon: 'wok',
    taunt: 'Wajanku tak pernah dingin!',
    specialName: 'Sambal Meteor',
  },
  {
    id: 'sari',
    name: 'SARI',
    title: 'Ratu Sambal',
    color: '#1d9e4b', // chili green
    dark: '#0b5c28',
    accent: '#ff5a5a',
    skin: '#e8b184',
    hat: 'bandana', // red bandana + small hat
    weapon: 'spatula',
    taunt: 'Satu gigitan, langsung KO!',
    specialName: 'Cabe Rawit Terbang',
  },
];

// Move table. Ranges are in pixels from the fighter's centre; damage in HP.
// startup/active/recover are in ticks at 60 ticks per second.
export const MOVES = {
  jab: {
    label: 'Sodok Spatula',
    range: 62,
    damage: 6,
    startup: 4,
    active: 5,
    recover: 9,
    push: 3.5,
    hitstun: 11,
    hitstop: 3, // freeze frames on hit: pukulan terasa "nempel"
    meterGain: 8,
    height: 118,
  },
  kick: {
    label: 'Ayun Wajan',
    range: 88,
    damage: 11,
    startup: 8,
    active: 5,
    recover: 15,
    push: 6.5,
    hitstun: 17,
    hitstop: 5,
    meterGain: 11,
    height: 112,
  },
  special: {
    label: 'Jurus Spesial',
    range: 0, // projectile, no melee range
    damage: 14,
    startup: 12,
    active: 2,
    recover: 18,
    push: 8,
    hitstun: 20,
    hitstop: 7,
    meterCost: 50,
    meterGain: 0,
    projectileSpeed: 9.5,
    projectileY: 96,
  },
};

export const CONTROLS = {
  p1: [
    ['A / D', 'Gerak'],
    ['W', 'Lompat'],
    ['S', 'Blok'],
    ['F', 'Sodok Spatula'],
    ['G', 'Ayun Wajan'],
    ['H', 'Jurus Spesial'],
  ],
  p2: [
    ['<- ->', 'Gerak'],
    ['^', 'Lompat'],
    ['v', 'Blok'],
    [',', 'Sodok Spatula'],
    ['.', 'Ayun Wajan'],
    ['/', 'Jurus Spesial'],
  ],
};
