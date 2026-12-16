// config.js — the mountain's cast list: nine regions, three quests,
// four pieces of gear and the creatures that object to visitors.

export const COLS = 39;          // 3 regions across, 13 tiles each
export const ROWS = 27;          // 3 regions down, 9 tiles each
export const REGION_W = 13;
export const REGION_H = 9;
export const PACK_LIMIT = 2;     // carry two of the four gear pieces

export const REGIONS = [
  'Trailhead Pines', 'Meltwater Steps', 'Wind Shoulder',
  'Pine Hollow', 'The Narrows', 'Black Ice Shelf',
  'Goat Ledges', 'Bell Hollow', 'Summit Shrine',
];

// The seed picks exactly one quest. Each quest names the gear that
// answers its final danger, and the clue (built from the real layout,
// so it is always true) says where that gear lies.
export const QUESTS = [
  {
    id: 'relic', title: 'RECOVER THE SUN BELL',
    goal: 'Take the Sun Bell (*) from the Summit Shrine, then walk home to the trailhead (<).',
    objectiveChar: '*', objectiveName: 'the Sun Bell',
    keyGear: 'pitons',
    clueVerb: 'sleeps past black ice',
  },
  {
    id: 'curse', title: 'BREAK THE HOLLOW CURSE',
    goal: 'Ring the Salt Bell at the curse stone (&) in the Summit Shrine, then walk home (<).',
    objectiveChar: '&', objectiveName: 'the curse stone',
    keyGear: 'saltbell',
    clueVerb: 'waits for a salt bell to silence it',
  },
  {
    id: 'beast', title: 'DRIVE OUT THE PALE BEAST',
    goal: 'Drive the Pale Beast (B) from the Summit Shrine, then walk home to the trailhead (<).',
    objectiveChar: 'B', objectiveName: 'the Pale Beast',
    keyGear: 'saltbell',
    clueVerb: 'flinches from a salt bell',
  },
];

export const GEAR = {
  pitons: {
    char: '!', name: 'Iron Pitons', short: 'PITONS',
    use: 'cross black ice % safely',
    gate: '%', gateName: 'black ice',
  },
  rope: {
    char: '(', name: 'Rope & Hook', short: 'ROPE',
    use: 'cross chasms : and climb',
    gate: ':', gateName: 'a chasm',
  },
  cloak: {
    char: ']', name: 'Storm Cloak', short: 'CLOAK',
    use: 'walk wind ridges " unblown',
    gate: '"', gateName: 'a wind ridge',
  },
  saltbell: {
    char: '+', name: 'Salt Bell', short: 'SALT BELL',
    use: 'wolves will not lunge; +1 vs beast & curse',
    gate: null, gateName: 'the dark things',
  },
};

// Where each gear piece is cached: region index (0-based) plus the
// flavour of its hiding place, named in the clue.
export const GEAR_HOMES = {
  pitons: { region: 1, spot: 'a cairn by the meltwater' },
  cloak: { region: 2, spot: 'a shepherd hut on the shoulder' },
  rope: { region: 3, spot: 'a pine cache in the hollow' },
  saltbell: { region: 4, spot: 'a wayside shrine in the Narrows' },
};

export const CREATURES = {
  wolf: { char: 'w', name: 'wolf', hp: 4, dmg: 2, lungeDmg: 3 },
  goat: { char: 'g', name: 'goat', hp: 3, dmg: 1, lungeDmg: 2 },
  marmot: { char: 'm', name: 'marmot', hp: 2, dmg: 0, lungeDmg: 0 },
  raven: { char: 'r', name: 'raven', hp: 2, dmg: 1, lungeDmg: 0 },
};

export const TILE_NAMES = {
  '#': 'rock', '.': 'path', ',': 'grass', 'T': 'pine', '^': 'scree (high ground)',
  '~': 'meltwater', '%': 'black ice', ':': 'chasm', '"': 'wind ridge',
  '=': 'bridge', '<': 'trailhead (home)', '*': 'the Sun Bell',
  '&': 'the curse stone', 'S': 'shrine stones',
};

export const HELP_LINES = [
  'Move / attack .... arrows, WASD or HJKL (bump to fight)',
  'Brace / wait ..... . or Space  (halves a lunge, rests stamina)',
  'Eat a ration ..... E  (+4 HP, but the turn still passes)',
  'Throw a ration ... F  (a lunging wolf stops to eat it)',
  'Pick up / swap ... G  (pack holds 2 of the 4 gear pieces)',
  'Look ............. X, then arrows  (names any tile)',
  'New seed ......... N        Restart seed ... R',
  'Sound ............ M        Help ........... ?',
  '',
  'Scree ^ is high ground: +1 damage striking from it.',
  'Meltwater ~ costs stamina; wolves will not enter it.',
  'Pines T block a wolf lunge. Black ice %, chasms : and',
  'wind ridges " each demand their gear — choose your two.',
];
