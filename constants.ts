import { HeroConfig, HeroType, Upgrade } from './types';

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
export const WORLD_WIDTH = 2000;
export const WORLD_HEIGHT = 2000;

export const HEROES: Record<HeroType, HeroConfig> = {
  [HeroType.KNIGHT]: {
    type: HeroType.KNIGHT,
    name: "Ironclad",
    description: "High health, sweeping claymore.",
    color: "#3b82f6", // Blue
    baseStats: {
      hp: 120, maxHp: 120, speed: 3, damage: 20, fireRate: 40, 
      projectileSpeed: 0, pickupRange: 80, projectileCount: 1, penetration: 999
    }
  },
  [HeroType.RANGER]: {
    type: HeroType.RANGER,
    name: "Swift",
    description: "Fast, machine-gun crossbow.",
    color: "#22c55e", // Green
    baseStats: {
      hp: 60, maxHp: 60, speed: 5, damage: 10, fireRate: 10, 
      projectileSpeed: 12, pickupRange: 100, projectileCount: 1, penetration: 1
    }
  },
  [HeroType.MAGE]: {
    type: HeroType.MAGE,
    name: "Arcane",
    description: "Homing missiles & magic shield.",
    color: "#a855f7", // Purple
    baseStats: {
      hp: 50, maxHp: 50, speed: 3.5, damage: 15, fireRate: 30, 
      projectileSpeed: 6, pickupRange: 150, projectileCount: 3, penetration: 1
    }
  }
};

export const UPGRADE_POOL: Upgrade[] = [
  {
    id: 'dmg_up',
    name: "Sharpen Blade",
    description: "Increase Damage by 20%",
    rarity: 'COMMON',
    apply: (p) => { p.stats.damage = Math.ceil(p.stats.damage * 1.2); }
  },
  {
    id: 'speed_up',
    name: "Light Boots",
    description: "Increase Move Speed by 10%",
    rarity: 'COMMON',
    apply: (p) => { p.stats.speed *= 1.1; }
  },
  {
    id: 'hp_up',
    name: "Heart Container",
    description: "Max HP +25 and Full Heal",
    rarity: 'RARE',
    apply: (p) => { 
      p.stats.maxHp += 25; 
      p.stats.hp = p.stats.maxHp; 
    }
  },
  {
    id: 'atk_spd',
    name: "Frenzy Potion",
    description: "Attack Speed +15%",
    rarity: 'RARE',
    apply: (p) => { p.stats.fireRate = Math.max(5, p.stats.fireRate * 0.85); }
  },
  {
    id: 'multi_shot',
    name: "Twin Shot",
    description: "+1 Projectile",
    rarity: 'LEGENDARY',
    apply: (p) => { p.stats.projectileCount += 1; }
  },
  {
    id: 'magnet',
    name: "Attractor",
    description: "+50% Pickup Range",
    rarity: 'COMMON',
    apply: (p) => { p.stats.pickupRange *= 1.5; }
  },
  {
    id: 'pierce',
    name: "Spectral Ammo",
    description: "+1 Projectile Penetration",
    rarity: 'RARE',
    apply: (p) => { p.stats.penetration += 1; }
  }
];