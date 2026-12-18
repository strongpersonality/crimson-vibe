export const CHARACTERS = [
  {
    id: 'paladin',
    name: 'Паладин',
    icon: '🛡️',
    color: 0x3b82f6,
    accentColor: 0x93c5fd,
    description: 'Живучий воин со Святой аурой.',
    model: './assets/models/characters/paladin.glb',
    startWeapon: 'holy_aura',
    stats: { maxHp: 130, speed: 6.0, armor: 2, might: 1.0, cooldownMult: 1.0 }
  },
  {
    id: 'pyromancer',
    name: 'Пиромант',
    icon: '🔥',
    color: 0xef4444,
    accentColor: 0xfdba74,
    description: '+15% урона. Бьёт Огненными стрелами.',
    model: './assets/models/characters/pyromancer.glb',
    startWeapon: 'firebolt',
    stats: { maxHp: 95, speed: 6.4, armor: 0, might: 1.15, cooldownMult: 1.0 }
  },
  {
    id: 'phantom',
    name: 'Тень',
    icon: '🗡️',
    color: 0xa855f7,
    accentColor: 0xe9d5ff,
    description: 'Быстрый бег и -12% перезарядки.',
    model: './assets/models/characters/phantom.glb',
    startWeapon: 'orbit_blades',
    stats: { maxHp: 100, speed: 7.3, armor: 0, might: 1.0, cooldownMult: 0.88 }
  }
];
