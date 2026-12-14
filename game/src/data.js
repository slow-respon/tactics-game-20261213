// Ember Banner Tactics — static data: unit classes, terrain, and the two battles.
// Everything original: names, numbers and maps were written for this game.

export const COLS = 11;
export const ROWS = 8;
export const TILE = 76;
export const BOARD_X = 28;
export const BOARD_Y = 118;

export const TERRAIN = {
  '.': { name: 'Emberfield', cost: 1, def: 0, avoid: 0, pass: true, blurb: 'Open ground. No bonus.' },
  'F': { name: 'Ashwood', cost: 2, def: 1, avoid: 15, pass: true, blurb: '+1 DEF, +15 avoid. Costs 2 to enter.' },
  'H': { name: 'Cinder Hill', cost: 2, def: 1, avoid: 10, pass: true, high: true, blurb: '+1 DEF, +10 avoid, +1 ATK and +1 range for ranged units.' },
  '~': { name: 'Blackwater', cost: 99, def: 0, avoid: 0, pass: false, blurb: 'Impassable. Archers and mages shoot over it.' },
  'K': { name: 'Banner Keep', cost: 1, def: 2, avoid: 20, pass: true, heal: 4, blurb: '+2 DEF, +20 avoid. Restores 4 HP at turn start.' },
  'R': { name: 'Old Road', cost: 1, def: 0, avoid: -5, pass: true, blurb: 'Fast but exposed: -5 avoid.' },
  'W': { name: 'Ruined Wall', cost: 99, def: 0, avoid: 0, pass: false, blurb: 'Impassable rubble. Blocks movement, not arrows.' },
};

export const CLASSES = {
  knight: {
    title: 'Banner Knight', hp: 30, atk: 10, def: 5, move: 4, range: [1, 1], speed: 6, hit: 92,
    weapon: 'Emberbrand', ability: 'Shield Slam', abilityText: 'Strike for 70% damage and stun: the target loses its next turn.',
    glyph: 'K', cloak: '#3f6fb5', trim: '#ffd98a', skin: '#e8b48c',
  },
  archer: {
    title: 'Ashwood Archer', hp: 20, atk: 9, def: 2, move: 5, range: [2, 3], speed: 9, hit: 88,
    weapon: 'Longbow', ability: 'Volley', abilityText: 'Rain arrows on a tile: 60% damage to the target and every foe beside it.',
    glyph: 'A', cloak: '#4d8a4a', trim: '#e8f0c8', skin: '#d99e72',
  },
  mage: {
    title: 'Cinder Mage', hp: 18, atk: 12, def: 1, move: 4, range: [1, 2], speed: 7, hit: 86,
    weapon: 'Cinder Tome', ability: 'Kindle', abilityText: 'Set a foe burning: 3 damage at the start of its next two turns.',
    glyph: 'M', cloak: '#8a4fb5', trim: '#ffb37a', skin: '#eec39b',
  },
  cleric: {
    title: 'Lantern Cleric', hp: 21, atk: 7, def: 3, move: 5, range: [1, 2], speed: 8, hit: 90,
    weapon: 'Lantern Staff', ability: 'Mend', abilityText: 'Restore 12 HP to an ally within 3 tiles. Cannot target self.',
    glyph: 'C', cloak: '#e8e2d2', trim: '#e8a83c', skin: '#f0c8a0',
  },
  rogue: {
    title: 'Ember Rogue', hp: 22, atk: 9, def: 3, move: 6, range: [1, 1], speed: 11, hit: 94,
    weapon: 'Twin Fangs', ability: 'Backstab', abilityText: 'Strike from behind or beside an ally of yours: double damage, guaranteed hit.',
    glyph: 'R', cloak: '#37414f', trim: '#ff7a5c', skin: '#c98a5e',
  },
  brute: {
    title: 'Cinder Brute', hp: 34, atk: 11, def: 4, move: 4, range: [1, 1], speed: 4, hit: 84,
    weapon: 'Slag Maul', ability: 'Crush', abilityText: 'Heavy swing that also shoves the target one tile back.',
    glyph: 'B', cloak: '#a03c30', trim: '#ffb37a', skin: '#b57a52',
  },
  stalker: {
    title: 'Ash Stalker', hp: 20, atk: 9, def: 2, move: 6, range: [1, 1], speed: 10, hit: 90,
    weapon: 'Glass Knives', ability: 'Hamstring', abilityText: 'Wound a foe: -2 movement next turn.',
    glyph: 'S', cloak: '#5c3a4a', trim: '#d8b8e8', skin: '#a87a62',
  },
  hexer: {
    title: 'Hex Slinger', hp: 18, atk: 11, def: 1, move: 4, range: [1, 2], speed: 7, hit: 85,
    weapon: 'Hex Stones', ability: 'Hex', abilityText: 'Curse a foe: -3 ATK for two turns.',
    glyph: 'X', cloak: '#6a2f5c', trim: '#9fe8d8', skin: '#c9a07a',
  },
  warlord: {
    title: 'Warlord Vex', hp: 44, atk: 13, def: 6, move: 4, range: [1, 1], speed: 5, hit: 90,
    weapon: 'Bannerbreaker', ability: 'Rally', abilityText: 'His warband fights harder while he stands: +1 ATK to every foe.',
    glyph: 'V', cloak: '#7a1f1f', trim: '#ffd98a', skin: '#d99e72', boss: true,
  },
};

export const BATTLES = [
  {
    name: 'Battle I — The Ashwood Crossing',
    objective: 'Defeat every foe. Keep your banner standing.',
    map: [
      '..F....F...',
      '.FF..~~..F.',
      '...R.~~.HH.',
      '.K.RR....H.',
      '....R.W....',
      '.F..R.W.F..',
      '.FF.R...FF.',
      '....R......',
    ],
    heroes: [
      ['knight', 'Bram', 1, 3], ['archer', 'Sella', 0, 5], ['mage', 'Odric', 1, 6],
      ['cleric', 'Miren', 0, 3], ['rogue', 'Tamsin', 2, 4],
    ],
    foes: [
      ['brute', 'Ghor', 8, 2], ['stalker', 'Veska', 9, 5], ['hexer', 'Moth', 10, 3],
      ['stalker', 'Rill', 7, 6], ['brute', 'Dun', 10, 6], ['hexer', 'Pell', 9, 1],
    ],
  },
  {
    name: 'Battle II — The Banner Keep',
    objective: 'Break Warlord Vex and his warband at the keep.',
    map: [
      '..F...K....',
      '.FF..KKK.F.',
      '....W.K.HH.',
      '.~~.W....H.',
      '.~~....FF..',
      '...R.W.....',
      '.F.RR..F.F.',
      '....R......',
    ],
    heroes: [
      ['knight', 'Bram', 1, 6], ['archer', 'Sella', 0, 4], ['mage', 'Odric', 1, 7],
      ['cleric', 'Miren', 0, 6], ['rogue', 'Tamsin', 2, 5],
    ],
    foes: [
      ['warlord', 'Vex', 7, 1], ['brute', 'Ghor', 6, 2], ['hexer', 'Moth', 8, 0],
      ['stalker', 'Veska', 8, 4], ['brute', 'Dun', 9, 6], ['stalker', 'Rill', 6, 6],
      ['hexer', 'Pell', 10, 2],
    ],
  },
];

export const HERO_LINES = {
  knight: 'For the banner!',
  archer: 'Wind is with me.',
  mage: 'Cinders, wake.',
  cleric: 'Light keep you.',
  rogue: 'Behind you.',
};
