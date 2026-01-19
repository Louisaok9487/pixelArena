import React, { useState } from 'react';
import { GameEngine } from './components/GameEngine';
import { HeroType } from './types';
import { HEROES } from './constants';
import { Swords, Zap, Shield, Play } from 'lucide-react';

export default function App() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedHero, setSelectedHero] = useState<HeroType>(HeroType.KNIGHT);

  const startGame = () => setIsPlaying(true);
  const backToMenu = () => setIsPlaying(false);

  if (isPlaying) {
    return (
      <div className="w-screen h-screen bg-zinc-950 flex items-center justify-center">
        <GameEngine 
          heroType={selectedHero} 
          onGameOver={() => {}} 
          onReturnToMenu={backToMenu} 
        />
      </div>
    );
  }

  // --- Main Menu ---
  const hero = HEROES[selectedHero];

  return (
    <div className="w-screen h-screen bg-zinc-950 text-white flex flex-col items-center justify-center relative overflow-hidden">
      {/* Background Grid Decoration */}
      <div className="absolute inset-0 opacity-10 pointer-events-none" 
           style={{ 
             backgroundImage: 'linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)', 
             backgroundSize: '40px 40px' 
           }}>
      </div>

      <div className="z-10 flex flex-col items-center max-w-4xl w-full px-4">
        <h1 className="text-5xl md:text-7xl mb-12 text-center pixel-text text-transparent bg-clip-text bg-gradient-to-b from-yellow-300 to-yellow-600 drop-shadow-md">
          PIXEL<br/>VANGUARD
        </h1>

        <div className="flex flex-col md:flex-row gap-8 w-full justify-center items-stretch mb-12">
          {/* Hero Selection Cards */}
          {(Object.values(HEROES) as any[]).map((h) => {
            const isSelected = selectedHero === h.type;
            let Icon = Swords;
            if (h.type === HeroType.RANGER) Icon = Zap;
            if (h.type === HeroType.MAGE) Icon = Shield; // Using generic icons for visualization

            return (
              <button
                key={h.type}
                onClick={() => setSelectedHero(h.type)}
                className={`
                  relative flex-1 p-6 border-4 transition-all duration-200 group text-left
                  ${isSelected 
                    ? `bg-slate-800 border-${h.color === '#3b82f6' ? 'blue' : h.color === '#22c55e' ? 'green' : 'purple'}-500 translate-y-[-10px] shadow-xl shadow-${h.color === '#3b82f6' ? 'blue' : h.color === '#22c55e' ? 'green' : 'purple'}-900/50` 
                    : 'bg-black border-slate-700 hover:border-slate-500 hover:-translate-y-2 opacity-70 hover:opacity-100'}
                `}
              >
                <div className="flex items-center justify-between mb-4">
                  <div 
                    className="w-12 h-12 flex items-center justify-center text-black"
                    style={{ backgroundColor: h.color }}
                  >
                    <Icon size={24} />
                  </div>
                  {isSelected && <div className="text-xs animate-pulse text-yellow-400 pixel-text">SELECTED</div>}
                </div>
                
                <h2 className="text-xl mb-2 pixel-text" style={{ color: h.color }}>{h.name}</h2>
                <p className="text-xs text-slate-400 mb-4 h-10 pixel-text leading-5">{h.description}</p>
                
                <div className="space-y-2 text-[10px] pixel-text text-slate-500">
                  <div className="flex justify-between">
                    <span>HP</span>
                    <div className="w-20 h-2 bg-slate-900"><div className="h-full bg-slate-400" style={{ width: `${(h.baseStats.maxHp / 100) * 100}%`}}></div></div>
                  </div>
                  <div className="flex justify-between">
                    <span>SPD</span>
                    <div className="w-20 h-2 bg-slate-900"><div className="h-full bg-slate-400" style={{ width: `${(h.baseStats.speed / 5) * 100}%`}}></div></div>
                  </div>
                  <div className="flex justify-between">
                    <span>DMG</span>
                    <div className="w-20 h-2 bg-slate-900"><div className="h-full bg-slate-400" style={{ width: `${(h.baseStats.damage / 20) * 100}%`}}></div></div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <button 
          onClick={startGame}
          className="group relative px-12 py-6 bg-yellow-500 hover:bg-yellow-400 text-black border-b-8 border-yellow-700 active:border-b-0 active:translate-y-2 transition-all"
        >
          <div className="flex items-center gap-4 text-2xl pixel-text font-bold">
            START GAME <Play className="fill-current" />
          </div>
          <div className="absolute inset-0 border-2 border-white/20 pointer-events-none group-hover:border-white/40"></div>
        </button>
        
        <p className="mt-8 text-slate-600 text-[10px] pixel-text text-center">
          USE WASD or ARROWS to Move. Auto-Attack Enabled.<br/>SPACE to Pause.
        </p>
      </div>
    </div>
  );
}