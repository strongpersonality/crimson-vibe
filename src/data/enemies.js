export const ENEMIES = {
  imp: {
    id: 'imp', name: 'Бес', model: './assets/models/enemies/imp.glb',
    color: 0xdc2626, hp: 22, speed: 3.4, damage: 8, scale: 0.75, xp: 2
  },
  skeleton: {
    id: 'skeleton', name: 'Скелет-страж', model: './assets/models/enemies/skeleton.glb',
    color: 0xd1d5db, hp: 48, speed: 2.7, damage: 12, scale: 1.0, xp: 4
  },
  golem: {
    id: 'golem', name: 'Каменный голем', model: './assets/models/enemies/golem.glb',
    color: 0x64748b, hp: 130, speed: 1.9, damage: 20, scale: 1.45, xp: 10
  },
  elite_warden: {
    id: 'elite_warden', name: 'Хранитель Сундука', model: './assets/models/enemies/elite_warden.glb',
    color: 0xf59e0b, hp: 340, speed: 2.9, damage: 22, scale: 1.85, xp: 30, dropsChest: true
  }
};
