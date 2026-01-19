export type Vector2 = { x: number; y: number };

export enum HeroType {
  KNIGHT = 'KNIGHT',
  RANGER = 'RANGER',
  MAGE = 'MAGE'
}

export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  LEVEL_UP = 'LEVEL_UP',
  GAME_OVER = 'GAME_OVER'
}

export interface HeroStats {
  hp: number;
  maxHp: number;
  speed: number;
  damage: number; // Multiplier
  fireRate: number; // Cooldown in frames
  projectileSpeed: number;
  pickupRange: number;
  projectileCount: number;
  penetration: number;
}

export interface HeroConfig {
  type: HeroType;
  name: string;
  description: string;
  color: string;
  baseStats: HeroStats;
}

export interface Entity {
  id: string;
  pos: Vector2;
  radius: number;
  color: string;
  dead: boolean;
  hitFlash: number; // Frames to flash white
}

export interface Player extends Entity {
  stats: HeroStats;
  type: HeroType;
  level: number;
  xp: number;
  xpToNextLevel: number;
  weaponCooldown: number;
  invulnFrames: number;
  facing: Vector2;
}

export interface Enemy extends Entity {
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  xpValue: number;
  enemyType: 'BASIC' | 'FAST' | 'TANK' | 'SHOOTER';
  shootCooldown?: number;
}

export interface Projectile extends Entity {
  vel: Vector2;
  damage: number;
  duration: number;
  penetration: number;
  hitList: string[]; // IDs of enemies hit to prevent multi-hit on same frame
  isEnemy?: boolean;
}

export interface Particle extends Entity {
  vel: Vector2;
  life: number;
  maxLife: number;
  size: number;
}

export interface Gem extends Entity {
  value: number;
  vel: Vector2; // For magnet effect
  bobOffset: number;
}

export interface FloatingText {
  id: string;
  pos: Vector2;
  text: string;
  color: string;
  life: number;
  vel: Vector2;
  scale: number;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  rarity: 'COMMON' | 'RARE' | 'LEGENDARY';
  apply: (player: Player) => void;
}