import React from 'react';
import { Home, Timer, Award, Calendar, BarChart3, BookOpen, Users } from './Icons';

export type TabType = 'home' | 'tempo' | 'simulados' | 'agenda' | 'analise' | 'materias' | 'perfil' | 'admin' | 'ranking' | 'configuracoes';

interface NavigationProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

export default function Navigation({ activeTab, setActiveTab }: NavigationProps) {
  const items = [
    { id: 'home', label: 'Home', icon: Home, color: 'text-emerald-400 border-emerald-500/30' },
    { id: 'tempo', label: 'Tempo', icon: Timer, color: 'text-indigo-400 border-indigo-500/30' },
    { id: 'simulados', label: 'Simulados', icon: Award, color: 'text-amber-400 border-amber-500/30' },
    { id: 'agenda', label: 'Agenda', icon: Calendar, color: 'text-rose-400 border-rose-500/30' },
    { id: 'analise', label: 'Análise', icon: BarChart3, color: 'text-sky-400 border-sky-500/30' },
    { id: 'materias', label: 'Matérias', icon: BookOpen, color: 'text-pink-400 border-pink-500/30' },
  ] as const;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-lg px-4 md:px-0">
      <nav className="flex items-center justify-around bg-zinc-950/80 border border-zinc-800/80 backdrop-blur-xl px-2 py-2.5 rounded-3xl shadow-[0_10px_35px_rgba(0,0,0,0.8)]">
        {items.map((item) => {
          const IconObj = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`navTab-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              className="relative flex flex-col items-center group px-3 py-1.5 rounded-2xl transition-all duration-200 hover:bg-zinc-900/50 cursor-pointer"
            >
              <div
                className={`flex items-center justify-center p-2.5 rounded-xl transition-all ${
                  isActive
                    ? 'bg-zinc-900 border border-emerald-500/30 shadow-[0_0_12px_rgba(57,255,20,0.18)] scale-105'
                    : 'text-zinc-400 group-hover:text-zinc-200'
                }`}
              >
                <IconObj className={`h-5 w-5 ${isActive ? 'text-[#39FF14]' : 'text-zinc-400'}`} />
              </div>
              <span
                className={`text-[10px] mt-1 font-medium font-sans select-none transition-colors ${
                  isActive ? 'text-zinc-100 font-semibold' : 'text-zinc-500 group-hover:text-zinc-350'
                }`}
              >
                {item.label}
              </span>
              
              {isActive && (
                <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.5)] animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
