import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  Vector2, HeroType, GameState, Player, Enemy, Projectile, 
  Gem, Particle, FloatingText, Upgrade 
} from '../types';
import { HEROES, CANVAS_WIDTH, CANVAS_HEIGHT, WORLD_WIDTH, WORLD_HEIGHT, UPGRADE_POOL } from '../constants';

interface GameEngineProps {
  heroType: HeroType;
  onGameOver: (level: number) => void;
  onReturnToMenu: () => void;
}

export const GameEngine: React.FC<GameEngineProps> = ({ heroType, onGameOver, onReturnToMenu }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // React State for UI overlays
  const [gameState, setGameState] = useState<GameState>(GameState.PLAYING);
  const [hudStats, setHudStats] = useState({ hp: 100, maxHp: 100, level: 1, xp: 0, nextXp: 100, score: 0 });
  const [upgrades, setUpgrades] = useState<Upgrade[]>([]);
  
  // Mutable Game State (Refs)
  const playerRef = useRef<Player>({
    id: 'player',
    pos: { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 },
    radius: 16,
    color: '#fff',
    dead: false,
    stats: { ...HEROES[heroType].baseStats },
    type: heroType,
    level: 1,
    xp: 0,
    xpToNextLevel: 50,
    weaponCooldown: 0,
    invulnFrames: 0,
    facing: { x: 1, y: 0 },
    hitFlash: 0
  });

  const enemiesRef = useRef<Enemy[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const gemsRef = useRef<Gem[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const textsRef = useRef<FloatingText[]>([]);
  
  // Camera & Juice
  const cameraRef = useRef<Vector2>({ x: 0, y: 0 });
  const shakeRef = useRef<number>(0);
  
  const frameRef = useRef<number>(0);
  const keysRef = useRef<Record<string, boolean>>({});
  const scoreRef = useRef<number>(0);
  const spawnRateRef = useRef<number>(60);
  const difficultyMultiplierRef = useRef<number>(1);

  // --- Helper Math ---
  const getDist = (a: Vector2, b: Vector2) => Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
  const normalize = (v: Vector2): Vector2 => {
    const mag = Math.sqrt(v.x * v.x + v.y * v.y);
    return mag === 0 ? { x: 0, y: 0 } : { x: v.x / mag, y: v.y / mag };
  };

  const addShake = (amount: number) => {
    shakeRef.current = Math.min(shakeRef.current + amount, 20);
  };

  // --- Core Game Loop ---
  const update = useCallback(() => {
    if (gameState !== GameState.PLAYING) return;
    
    const player = playerRef.current;
    
    // 1. Input & Movement
    let dx = 0;
    let dy = 0;
    if (keysRef.current['KeyW'] || keysRef.current['ArrowUp']) dy -= 1;
    if (keysRef.current['KeyS'] || keysRef.current['ArrowDown']) dy += 1;
    if (keysRef.current['KeyA'] || keysRef.current['ArrowLeft']) dx -= 1;
    if (keysRef.current['KeyD'] || keysRef.current['ArrowRight']) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const moveDir = normalize({ x: dx, y: dy });
      player.pos.x += moveDir.x * player.stats.speed;
      player.pos.y += moveDir.y * player.stats.speed;
      player.facing = moveDir;
    }

    // World Boundary check
    player.pos.x = Math.max(player.radius, Math.min(WORLD_WIDTH - player.radius, player.pos.x));
    player.pos.y = Math.max(player.radius, Math.min(WORLD_HEIGHT - player.radius, player.pos.y));

    // Update Camera
    const targetCamX = player.pos.x - CANVAS_WIDTH / 2;
    const targetCamY = player.pos.y - CANVAS_HEIGHT / 2;
    
    // Smooth camera lerp
    cameraRef.current.x += (targetCamX - cameraRef.current.x) * 0.1;
    cameraRef.current.y += (targetCamY - cameraRef.current.y) * 0.1;

    // Clamp Camera
    cameraRef.current.x = Math.max(0, Math.min(WORLD_WIDTH - CANVAS_WIDTH, cameraRef.current.x));
    cameraRef.current.y = Math.max(0, Math.min(WORLD_HEIGHT - CANVAS_HEIGHT, cameraRef.current.y));

    // 2. Weapon Firing
    if (player.weaponCooldown > 0) player.weaponCooldown--;
    else {
      let nearest: Enemy | null = null;
      let minDst = 400; // Targeting range
      enemiesRef.current.forEach(e => {
        const d = getDist(player.pos, e.pos);
        if (d < minDst) { minDst = d; nearest = e; }
      });

      if (nearest || player.type === HeroType.KNIGHT) {
        player.weaponCooldown = player.stats.fireRate;
        const target = nearest ? (nearest as Enemy).pos : { x: player.pos.x + player.facing.x * 100, y: player.pos.y + player.facing.y * 100 };
        const dir = normalize({ x: target.x - player.pos.x, y: target.y - player.pos.y });

        // Update player facing to shoot target
        if (nearest) player.facing = dir;

        if (player.type === HeroType.KNIGHT) {
           // Melee Swipe
           projectilesRef.current.push({
             id: Math.random().toString(),
             pos: { ...player.pos },
             radius: 70,
             color: 'rgba(255, 255, 255, 0)', // Invisible, handled by slash visual
             dead: false,
             vel: { x: 0, y: 0 },
             damage: player.stats.damage,
             duration: 12,
             penetration: 999,
             hitList: [],
             hitFlash: 0
           });
           // Add slight lunge
           player.pos.x += dir.x * 10;
           player.pos.y += dir.y * 10;
        } else {
          // Projectiles
          for(let i=0; i<player.stats.projectileCount; i++) {
             const spread = (i - (player.stats.projectileCount-1)/2) * 0.2;
             const finalDir = { 
               x: dir.x * Math.cos(spread) - dir.y * Math.sin(spread),
               y: dir.x * Math.sin(spread) + dir.y * Math.cos(spread) 
             };
             
             projectilesRef.current.push({
              id: Math.random().toString(),
              pos: { x: player.pos.x + finalDir.x * 20, y: player.pos.y + finalDir.y * 20 },
              radius: 6,
              color: player.type === HeroType.MAGE ? '#d8b4fe' : '#ffff00',
              dead: false,
              vel: { x: finalDir.x * player.stats.projectileSpeed, y: finalDir.y * player.stats.projectileSpeed },
              damage: player.stats.damage,
              duration: 80,
              penetration: player.stats.penetration,
              hitList: [],
              hitFlash: 0
            });
          }
          // Kickback
          addShake(2);
        }
      }
    }

    // 3. Enemies Spawn
    if (frameRef.current % Math.floor(spawnRateRef.current) === 0) {
      const angle = Math.random() * Math.PI * 2;
      // Spawn just outside camera view
      const spawnDist = Math.max(CANVAS_WIDTH, CANVAS_HEIGHT) / 2 + 100;
      const startX = Math.min(Math.max(0, player.pos.x + Math.cos(angle) * spawnDist), WORLD_WIDTH);
      const startY = Math.min(Math.max(0, player.pos.y + Math.sin(angle) * spawnDist), WORLD_HEIGHT);
      
      const r = Math.random();
      let eType: 'BASIC' | 'FAST' | 'TANK' | 'SHOOTER' = 'BASIC';
      let hp = 15 + player.level * 3;
      let spd = 1.5;
      let size = 14;
      let col = '#ef4444'; 

      if (r > 0.95) { eType = 'TANK'; hp *= 4; spd = 0.8; size = 24; col = '#7f1d1d'; }
      else if (r > 0.85) { eType = 'SHOOTER'; hp *= 0.8; spd = 1.2; size = 16; col = '#f97316'; }
      else if (r > 0.70) { eType = 'FAST'; hp *= 0.6; spd = 3; size = 10; col = '#fca5a5'; }

      // Difficulty ramping
      hp *= difficultyMultiplierRef.current;

      enemiesRef.current.push({
        id: Math.random().toString(),
        pos: { x: startX, y: startY },
        radius: size,
        color: col,
        dead: false,
        hp, maxHp: hp, speed: spd, damage: 10, xpValue: eType === 'TANK' ? 5 : 1, 
        enemyType: eType,
        hitFlash: 0,
        shootCooldown: 120 + Math.random() * 60
      });
      
      if (spawnRateRef.current > 10) spawnRateRef.current -= 0.02;
      difficultyMultiplierRef.current += 0.001;
    }

    // 4. Update Entities
    // Projectiles
    projectilesRef.current.forEach(p => {
      p.pos.x += p.vel.x;
      p.pos.y += p.vel.y;
      p.duration--;
      if (p.duration <= 0) p.dead = true;
      if (p.pos.x < 0 || p.pos.x > WORLD_WIDTH || p.pos.y < 0 || p.pos.y > WORLD_HEIGHT) p.dead = true;
    });

    // Enemies
    enemiesRef.current.forEach(e => {
      // Logic per type
      if (e.enemyType === 'SHOOTER') {
        const d = getDist(e.pos, player.pos);
        if (d < 300) {
          // Keep distance
          const dir = normalize({ x: e.pos.x - player.pos.x, y: e.pos.y - player.pos.y }); // Run away
          e.pos.x += dir.x * e.speed * 0.5;
          e.pos.y += dir.y * e.speed * 0.5;
        } else {
          const dir = normalize({ x: player.pos.x - e.pos.x, y: player.pos.y - e.pos.y });
          e.pos.x += dir.x * e.speed;
          e.pos.y += dir.y * e.speed;
        }

        if (e.shootCooldown && e.shootCooldown > 0) e.shootCooldown--;
        else if (d < 400 && !player.dead) {
           // Shoot
           e.shootCooldown = 180;
           const dir = normalize({ x: player.pos.x - e.pos.x, y: player.pos.y - e.pos.y });
           projectilesRef.current.push({
             id: Math.random().toString(),
             pos: { ...e.pos },
             radius: 8,
             color: '#f97316',
             dead: false,
             vel: { x: dir.x * 4, y: dir.y * 4 },
             damage: 15,
             duration: 100,
             penetration: 1,
             hitList: [],
             isEnemy: true,
             hitFlash: 0
           });
        }

      } else {
        // Normal chase behavior
        const dir = normalize({ x: player.pos.x - e.pos.x, y: player.pos.y - e.pos.y });
        
        // Soft collision between enemies (Boids separation)
        let pushX = 0, pushY = 0;
        enemiesRef.current.forEach(other => {
          if (e === other) return;
          const dist = getDist(e.pos, other.pos);
          if (dist < e.radius + other.radius) {
            const push = normalize({ x: e.pos.x - other.pos.x, y: e.pos.y - other.pos.y });
            pushX += push.x;
            pushY += push.y;
          }
        });

        // Apply movement
        e.pos.x += (dir.x + pushX) * e.speed;
        e.pos.y += (dir.y + pushY) * e.speed;
      }
      
      // Collision with Player
      if (getDist(e.pos, player.pos) < e.radius + player.radius - 4) { // slightly generous hitbox
        if (player.invulnFrames <= 0) {
          player.stats.hp -= e.damage;
          player.invulnFrames = 30;
          player.hitFlash = 10;
          addShake(5);
          createDamageText(player.pos, `-${e.damage}`, '#ff0000', 2);
        }
      }

      // Flash decay
      if (e.hitFlash > 0) e.hitFlash--;
    });

    // Player Projectile Collisions
    projectilesRef.current.forEach(p => {
      if (p.dead) return;

      if (p.isEnemy) {
        if (getDist(p.pos, player.pos) < p.radius + player.radius) {
           if (player.invulnFrames <= 0) {
              player.stats.hp -= p.damage;
              player.invulnFrames = 30;
              player.hitFlash = 10;
              addShake(5);
              createDamageText(player.pos, `-${p.damage}`, '#ff0000', 2);
              p.dead = true;
           }
        }
        return;
      }

      // Player hitting enemies
      if (p.hitList.length < p.penetration) {
        enemiesRef.current.forEach(e => {
          if (p.dead || p.hitList.includes(e.id)) return;
          
          // Knight sword has huge radius, arrows small
          const hitRadius = p.radius + e.radius; 
          
          if (getDist(e.pos, p.pos) < hitRadius) {
            e.hp -= p.damage;
            e.hitFlash = 5;
            // Knockback
            const kbDir = normalize({ x: e.pos.x - player.pos.x, y: e.pos.y - player.pos.y });
            e.pos.x += kbDir.x * 10;
            e.pos.y += kbDir.y * 10;

            if (p.radius < 20) { // Only destroy small projectiles
              p.penetration--;
              if (p.penetration <= 0) p.dead = true;
            }
            p.hitList.push(e.id);
            createDamageText(e.pos, p.damage.toString(), '#fff', 1 + (p.damage > 20 ? 0.5 : 0));
            createParticles(e.pos, p.color, 3);
            addShake(1);
            
            if (e.hp <= 0) {
              e.dead = true;
              scoreRef.current += 10;
              createParticles(e.pos, e.color, 8);
              addShake(2);
              gemsRef.current.push({
                id: Math.random().toString(),
                pos: { ...e.pos },
                radius: 4,
                color: '#3b82f6',
                dead: false,
                value: e.xpValue,
                vel: { x: 0, y: 0 },
                hitFlash: 0,
                bobOffset: Math.random() * Math.PI * 2
              });
            }
          }
        });
      }
    });

    // Gems (Magnet)
    gemsRef.current.forEach(g => {
      const d = getDist(g.pos, player.pos);
      if (d < player.stats.pickupRange) {
        const pull = normalize({ x: player.pos.x - g.pos.x, y: player.pos.y - g.pos.y });
        g.vel.x += pull.x * 0.8;
        g.vel.y += pull.y * 0.8;
        g.pos.x += g.vel.x;
        g.pos.y += g.vel.y;
        
        if (d < player.radius + 10) {
          g.dead = true;
          player.xp += g.value;
          scoreRef.current += g.value * 5;
        }
      } else {
        g.vel.x *= 0.9;
        g.vel.y *= 0.9;
        g.pos.x += g.vel.x;
        g.pos.y += g.vel.y;
      }
    });

    // Level Up
    if (player.xp >= player.xpToNextLevel) {
      player.level++;
      player.xp -= player.xpToNextLevel;
      player.xpToNextLevel = Math.floor(player.xpToNextLevel * 1.3); // Curve
      player.stats.hp = Math.min(player.stats.hp + 10, player.stats.maxHp); // Small heal
      createDamageText(player.pos, "LEVEL UP!", "#fbbf24", 2.5);
      triggerLevelUp();
    }
    
    // Cleanup
    if (player.stats.hp <= 0) setGameState(GameState.GAME_OVER);
    if (player.invulnFrames > 0) player.invulnFrames--;
    if (player.hitFlash > 0) player.hitFlash--;
    if (shakeRef.current > 0) shakeRef.current *= 0.9;

    projectilesRef.current = projectilesRef.current.filter(p => !p.dead);
    enemiesRef.current = enemiesRef.current.filter(e => !e.dead);
    gemsRef.current = gemsRef.current.filter(g => !g.dead);
    particlesRef.current = particlesRef.current.filter(p => {
      p.pos.x += p.vel.x;
      p.pos.y += p.vel.y;
      p.life--;
      return p.life > 0;
    });
    textsRef.current = textsRef.current.filter(t => {
      t.pos.y -= 0.5; 
      t.life--;
      return t.life > 0;
    });

    setHudStats({
      hp: player.stats.hp,
      maxHp: player.stats.maxHp,
      level: player.level,
      xp: player.xp,
      nextXp: player.xpToNextLevel,
      score: scoreRef.current
    });
    
    frameRef.current++;
  }, [gameState]);

  // --- Drawing Helpers ---
  const drawSprite = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, flash: number, facing: Vector2, isEnemy = false, type: string = '') => {
    ctx.save();
    ctx.translate(x, y);
    
    // Squash and stretch
    const t = frameRef.current * 0.2;
    const squash = isEnemy ? Math.sin(t) * 0.05 : Math.sin(t*2) * 0.05;
    ctx.scale(1 + squash, 1 - squash);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, radius, radius * 0.8, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    if (flash > 0) {
      ctx.fillStyle = '#fff';
    } else {
      ctx.fillStyle = color;
    }
    
    // Shape based on type
    ctx.beginPath();
    if (type === 'TANK') {
      ctx.roundRect(-radius, -radius, radius*2, radius*2, 4);
    } else if (type === 'SHOOTER') {
      ctx.moveTo(0, -radius*1.2);
      ctx.lineTo(radius, radius);
      ctx.lineTo(-radius, radius);
    } else {
      // Standard circle/rounded box
      ctx.roundRect(-radius, -radius, radius*2, radius*2, 8);
    }
    ctx.fill();

    // Outline
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000';
    ctx.stroke();

    // Eyes
    if (!isEnemy || type !== 'BASIC') {
      const eyeX = facing.x * radius * 0.3;
      const eyeY = facing.y * radius * 0.3;
      
      ctx.fillStyle = isEnemy ? '#000' : '#fff'; // Enemy eyes black, Player white
      // Left eye
      ctx.beginPath();
      ctx.arc(-radius*0.3 + eyeX, -radius*0.2 + eyeY, radius*0.25, 0, Math.PI*2);
      ctx.fill();
      // Right eye
      ctx.beginPath();
      ctx.arc(radius*0.3 + eyeX, -radius*0.2 + eyeY, radius*0.25, 0, Math.PI*2);
      ctx.fill();

      // Pupils for player
      if (!isEnemy) {
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(-radius*0.3 + eyeX + facing.x*2, -radius*0.2 + eyeY + facing.y*2, radius*0.1, 0, Math.PI*2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(radius*0.3 + eyeX + facing.x*2, -radius*0.2 + eyeY + facing.y*2, radius*0.1, 0, Math.PI*2);
        ctx.fill();
      }
    }
    
    // Weapon (Player only)
    if (!isEnemy && type !== 'KNIGHT') { // Knight has slash effect, no held weapon needed visually for simplicity
       ctx.rotate(Math.atan2(facing.y, facing.x));
       ctx.fillStyle = '#888';
       ctx.fillRect(radius, -2, 10, 4);
       if (type === 'MAGE') { // Staff tip
          ctx.fillStyle = '#a855f7';
          ctx.beginPath(); ctx.arc(radius + 10, 0, 4, 0, Math.PI*2); ctx.fill();
       }
    }

    ctx.restore();
  };

  // --- Rendering ---
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Shake offset
    const shakeX = (Math.random() - 0.5) * shakeRef.current;
    const shakeY = (Math.random() - 0.5) * shakeRef.current;

    // Clear Screen
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.save();
    // Camera Translate
    ctx.translate(-cameraRef.current.x + shakeX, -cameraRef.current.y + shakeY);

    // World Background Pattern
    ctx.fillStyle = '#1e293b';
    const TILE_SIZE = 100;
    const startCol = Math.floor(cameraRef.current.x / TILE_SIZE);
    const endCol = startCol + (CANVAS_WIDTH / TILE_SIZE) + 1;
    const startRow = Math.floor(cameraRef.current.y / TILE_SIZE);
    const endRow = startRow + (CANVAS_HEIGHT / TILE_SIZE) + 1;

    for (let c = startCol; c <= endCol; c++) {
      for (let r = startRow; r <= endRow; r++) {
        if ((c + r) % 2 === 0) {
          ctx.fillRect(c * TILE_SIZE, r * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
      }
    }
    
    // World Borders
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Gems
    gemsRef.current.forEach(g => {
      const bob = Math.sin(frameRef.current * 0.1 + g.bobOffset) * 3;
      ctx.fillStyle = '#60a5fa';
      ctx.shadowBlur = 10;
      ctx.shadowColor = '#60a5fa';
      ctx.beginPath();
      // Diamond shape
      ctx.moveTo(g.pos.x, g.pos.y - g.radius + bob);
      ctx.lineTo(g.pos.x + g.radius, g.pos.y + bob);
      ctx.lineTo(g.pos.x, g.pos.y + g.radius + bob);
      ctx.lineTo(g.pos.x - g.radius, g.pos.y + bob);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    // Enemies
    enemiesRef.current.forEach(e => {
      drawSprite(ctx, e.pos.x, e.pos.y, e.radius, e.color, e.hitFlash, {x:0, y:0}, true, e.enemyType);
    });

    // Player
    const p = playerRef.current;
    if (!p.dead) {
      if (p.invulnFrames % 4 < 2) { 
        drawSprite(ctx, p.pos.x, p.pos.y, p.radius, p.type === HeroType.KNIGHT ? '#3b82f6' : (p.type === HeroType.RANGER ? '#22c55e' : '#a855f7'), p.hitFlash, p.facing, false, p.type);
      }
    }

    // Projectiles
    projectilesRef.current.forEach(proj => {
      // Special render for Knight Slash
      if (proj.radius > 30) { 
         // Slash arc
         ctx.save();
         ctx.translate(proj.pos.x, proj.pos.y);
         const angle = Math.atan2(p.facing.y, p.facing.x);
         ctx.rotate(angle);
         
         ctx.beginPath();
         ctx.arc(0, 0, proj.radius, -Math.PI/3, Math.PI/3);
         ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
         ctx.lineWidth = 4 + (proj.duration / 3); // Fade out width
         ctx.stroke();
         ctx.restore();
      } else {
        ctx.fillStyle = proj.color;
        ctx.beginPath();
        ctx.arc(proj.pos.x, proj.pos.y, proj.radius, 0, Math.PI*2);
        ctx.fill();
        // Trail
        ctx.beginPath();
        ctx.moveTo(proj.pos.x, proj.pos.y);
        ctx.lineTo(proj.pos.x - proj.vel.x * 3, proj.pos.y - proj.vel.y * 3);
        ctx.strokeStyle = proj.color;
        ctx.lineWidth = proj.radius;
        ctx.stroke();
      }
    });

    // Particles
    particlesRef.current.forEach(pt => {
      ctx.fillStyle = pt.color;
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillRect(pt.pos.x, pt.pos.y, pt.size, pt.size);
      ctx.globalAlpha = 1.0;
    });

    // Floating Text
    ctx.font = '700 12px "Press Start 2P"'; // Bold font
    ctx.textAlign = 'center';
    textsRef.current.forEach(t => {
      ctx.fillStyle = t.color;
      ctx.strokeStyle = 'black';
      ctx.lineWidth = 3;
      
      const scale = t.life > 35 ? 1.5 : 1; // Pop in
      ctx.save();
      ctx.translate(t.pos.x, t.pos.y);
      ctx.scale(scale * t.scale, scale * t.scale);
      ctx.strokeText(t.text, 0, 0);
      ctx.fillText(t.text, 0, 0);
      ctx.restore();
    });

    ctx.restore(); // End Camera

    // Vignette
    const grad = ctx.createRadialGradient(CANVAS_WIDTH/2, CANVAS_HEIGHT/2, 300, CANVAS_WIDTH/2, CANVAS_HEIGHT/2, 600);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = grad;
    ctx.fillRect(0,0,CANVAS_WIDTH, CANVAS_HEIGHT);

  }, []);

  const tick = useCallback(() => {
    update();
    draw();
    if (gameState !== GameState.GAME_OVER) {
      requestAnimationFrame(tick);
    }
  }, [update, draw, gameState]);

  useEffect(() => {
    const t = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(t);
  }, [tick]);

  // --- Systems ---
  const createDamageText = (pos: Vector2, text: string, color: string, scale: number = 1) => {
    textsRef.current.push({
      id: Math.random().toString(),
      pos: { x: pos.x + (Math.random()-0.5)*20, y: pos.y - 20 },
      text,
      color,
      life: 50,
      vel: { x: 0, y: -0.5 },
      scale
    });
  };

  const createParticles = (pos: Vector2, color: string, count: number) => {
    for(let i=0; i<count; i++) {
      particlesRef.current.push({
        id: Math.random().toString(),
        pos: { ...pos },
        radius: 0,
        color,
        dead: false,
        vel: { x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 5 },
        life: 20 + Math.random() * 20,
        maxLife: 40,
        size: 3 + Math.random() * 4,
        hitFlash: 0
      });
    }
  };

  const triggerLevelUp = () => {
    setGameState(GameState.LEVEL_UP);
    const choices: Upgrade[] = [];
    const pool = [...UPGRADE_POOL];
    for(let i=0; i<3; i++) {
      if(pool.length === 0) break;
      const idx = Math.floor(Math.random() * pool.length);
      choices.push(pool[idx]);
    }
    setUpgrades(choices);
  };

  const selectUpgrade = (upgrade: Upgrade) => {
    upgrade.apply(playerRef.current);
    setGameState(GameState.PLAYING);
    requestAnimationFrame(tick);
  };

  // --- Input Handlers ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.code] = true; if(e.code === 'Space' && gameState === GameState.PLAYING) setGameState(GameState.PAUSED); };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [gameState]);

  return (
    <div className="relative w-full h-full flex justify-center items-center bg-zinc-900">
      <canvas 
        ref={canvasRef} 
        width={CANVAS_WIDTH} 
        height={CANVAS_HEIGHT}
        className="border-8 border-slate-800 shadow-2xl rounded-lg bg-black cursor-crosshair"
        style={{ width: '100%', maxWidth: '800px', imageRendering: 'pixelated' }}
      />
      
      {/* HUD */}
      <div className="absolute top-6 left-6 right-6 flex justify-between pointer-events-none text-white font-mono">
        <div className="flex flex-col gap-2 drop-shadow-lg">
           {/* HP BAR */}
           <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-red-600 rounded-full border-2 border-white flex items-center justify-center font-bold text-xs">HP</div>
             <div className="w-64 h-8 bg-slate-900 border-4 border-slate-700 relative rounded-full overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-red-800 to-red-500 transition-all duration-200" 
                  style={{ width: `${(hudStats.hp / hudStats.maxHp) * 100}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-xs font-bold tracking-wider">
                  {Math.floor(hudStats.hp)}/{hudStats.maxHp}
                </span>
             </div>
           </div>

           {/* XP BAR */}
           <div className="w-full h-3 bg-slate-900 border border-slate-700 relative mt-1 rounded-full overflow-hidden">
              <div 
                className="h-full bg-yellow-400 transition-all duration-200" 
                style={{ width: `${(hudStats.xp / hudStats.nextXp) * 100}%` }}
              />
           </div>
           <div className="text-yellow-400 text-xs pixel-text">LVL {hudStats.level}</div>
        </div>

        <div className="text-right drop-shadow-lg">
          <div className="text-yellow-400 text-2xl font-bold tracking-widest">{hudStats.score.toString().padStart(6, '0')}</div>
          <div className="text-slate-400 text-xs mt-1">TIME: {Math.floor(frameRef.current / 60)}s</div>
        </div>
      </div>

      {/* PAUSE MENU */}
      {gameState === GameState.PAUSED && (
        <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center z-50 backdrop-blur-sm">
          <h2 className="text-4xl text-white mb-8 pixel-text text-shadow-lg">PAUSED</h2>
          <button 
            onClick={() => setGameState(GameState.PLAYING)}
            className="px-8 py-4 bg-blue-600 text-white border-b-4 border-blue-800 active:border-b-0 active:translate-y-1 hover:bg-blue-500 pixel-text mb-4 rounded"
          >
            RESUME
          </button>
          <button 
            onClick={onReturnToMenu}
            className="px-8 py-4 bg-red-600 text-white border-b-4 border-red-800 active:border-b-0 active:translate-y-1 hover:bg-red-500 pixel-text rounded"
          >
            QUIT
          </button>
        </div>
      )}

      {/* LEVEL UP MODAL */}
      {gameState === GameState.LEVEL_UP && (
        <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center z-50 animate-in fade-in duration-300">
          <h2 className="text-yellow-400 text-4xl mb-4 pixel-text animate-bounce drop-shadow-glow">LEVEL UP!</h2>
          <p className="text-slate-300 mb-8 pixel-text text-sm">CHOOSE YOUR BOON</p>
          <div className="flex flex-wrap gap-4 justify-center max-w-3xl">
            {upgrades.map((u, i) => (
              <button 
                key={i}
                onClick={() => selectUpgrade(u)}
                className={`
                  w-56 p-6 border-4 flex flex-col items-center text-center transition-all hover:scale-105 hover:shadow-2xl
                  ${u.rarity === 'LEGENDARY' ? 'bg-orange-950 border-orange-500 text-orange-100' : 
                    u.rarity === 'RARE' ? 'bg-purple-950 border-purple-500 text-purple-100' : 
                    'bg-slate-900 border-slate-500 text-slate-100'}
                  rounded-xl
                `}
              >
                <div className={`text-xs font-bold mb-2 px-2 py-1 rounded bg-black/30 uppercase tracking-widest text-${u.rarity === 'LEGENDARY' ? 'orange' : u.rarity === 'RARE' ? 'purple' : 'slate'}-300`}>{u.rarity}</div>
                <h3 className="text-lg font-bold mb-4 pixel-text h-12 flex items-center">{u.name}</h3>
                <p className="text-xs leading-5 pixel-text opacity-80">{u.description}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* GAME OVER */}
      {gameState === GameState.GAME_OVER && (
        <div className="absolute inset-0 bg-red-950/90 flex flex-col items-center justify-center z-50">
          <h1 className="text-6xl text-red-500 mb-4 pixel-text drop-shadow-lg">YOU DIED</h1>
          <div className="bg-black/50 p-8 rounded-lg border-2 border-red-800 mb-8 text-center">
            <p className="text-white mb-4 pixel-text text-xl">LEVEL {hudStats.level}</p>
            <p className="text-yellow-400 pixel-text text-2xl">SCORE: {hudStats.score}</p>
          </div>
          <button 
            onClick={onReturnToMenu}
            className="px-8 py-4 bg-white text-black border-b-4 border-slate-400 active:border-b-0 active:translate-y-1 hover:bg-gray-200 pixel-text rounded"
          >
            MAIN MENU
          </button>
        </div>
      )}
    </div>
  );
};