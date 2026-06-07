import React, { useState } from 'react';
import { Settings, User, Bell, Award, CheckCircle, Calendar } from './Icons';
import { TabType } from './Navigation';
import { AgendaEvent } from '../types';
import mascotSun from '../assets/images/logo_sol_perfect_dark_1779894598247.png';

interface HeaderProps {
  userName: string;
  setUserName: (name: string) => void;
  userAvatar: string;
  setUserAvatar: (avatar: string) => void;
  streak: number;
  recordStreak: number;
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
  events?: AgendaEvent[];
  isAnnualLeader?: boolean;
  isMonthlyLeader?: boolean;
  annualRank?: number | null;
  monthlyRank?: number | null;
}

export default function Header({
  userName,
  setUserName,
  userAvatar,
  setUserAvatar,
  streak,
  recordStreak,
  activeTab,
  setActiveTab,
  events = [],
  isAnnualLeader = false,
  isMonthlyLeader = false,
  annualRank = null,
  monthlyRank = null,
}: HeaderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tempName, setTempName] = useState(userName);
  const [tempAvatar, setTempAvatar] = useState(userAvatar);

  // Determine avatar border / glow effect class for active user
  let buttonBorderClass = "bg-gradient-to-tr from-[#39FF14] to-emerald-600 shadow-[0_0_10px_rgba(57,255,20,0.3)]";
  if (annualRank === 1) {
    buttonBorderClass = "animate-black-flash border border-red-600 shadow-[0_0_15px_rgba(239,68,68,0.7)]";
  } else if (annualRank === 2) {
    buttonBorderClass = "animate-sukuna-cut border border-rose-500 shadow-[0_0_15px_rgba(219,39,119,0.7)]";
  } else if (annualRank === 3) {
    buttonBorderClass = "animate-yuta-copy border border-zinc-200 shadow-[0_0_15px_rgba(255,255,255,0.7)]";
  } else if (monthlyRank === 1) {
    buttonBorderClass = "animate-gojo-infinity border border-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.8)]";
  } else if (monthlyRank === 2) {
    buttonBorderClass = "animate-nanami-ratio border border-amber-500 shadow-[0_0_15px_rgba(234,179,8,0.7)]";
  } else if (monthlyRank === 3) {
    buttonBorderClass = "animate-toji-brute border border-zinc-700 shadow-[0_0_12px_rgba(75,85,99,0.6)]";
  }

  // Find nearest future event
  const getNearestFutureEvent = () => {
    if (!events || events.length === 0) return null;
    const now = new Date();
    
    const parsed = events
      .map(e => {
        const dtStr = `${e.date}T${e.time || '00:00'}:00`;
        const dateObj = new Date(dtStr);
        return { event: e, dateObj };
      })
      .filter(item => item.dateObj >= now)
      .sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
      
    return parsed.length > 0 ? parsed[0] : null;
  };

  const nearest = getNearestFutureEvent();

  const getCountdownString = (targetDate: Date) => {
    const now = new Date();
    const diffMs = targetDate.getTime() - now.getTime();
    if (diffMs <= 0) return 'Agora';

    const diffHrs = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHrs / 24);

    if (diffDays >= 1) {
      return `-${diffDays} ${diffDays === 1 ? 'dia' : 'dias'}`;
    } else {
      return `-${diffHrs}h`;
    }
  };

  const handleSave = () => {
    setUserName(tempName);
    setUserAvatar(tempAvatar);
    setIsOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-gray-900 bg-black px-6 py-2 relative">
      <div className="max-w-7xl mx-auto flex items-center justify-between relative gap-3">
        {/* Brand identity block with "L" shape alignment */}
        <div className="flex items-center gap-0 bg-transparent shrink-0">
          
          {/* 1. O SOL: Um pouco maior e sem recortes */}
          <div className="w-28 h-28 flex items-center justify-center overflow-hidden bg-transparent relative shrink-0">
            <img 
               src={mascotSun} 
              alt="LogStudy Mascot"
              className="w-full h-full object-contain hover:scale-105 transition-transform duration-300 cursor-pointer"
              style={{
                mixBlendMode: 'screen',
                filter: 'contrast(1.1) brightness(1.05)'
              }}
              referrerPolicy="no-referrer"
              onClick={() => setActiveTab('home')}
            />
          </div>

          {/* 2. ESTRUTURA EM L: Textos empilhados verticalmente com -ml-4 para colar no sol */}
          <div className="flex flex-col justify-start items-start gap-1 pb-2 -ml-4">
            
            {/* LogStudy um pouco mais acima */}
            <h1 className="text-3xl font-bold text-white tracking-wide leading-none mb-1 select-none">
              LogStudy
            </h1>
            
            {/* Saudação dinamicamente posicionada logo abaixo com badges de Títulos caso seja líder */}
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-semibold tracking-wide text-[#39FF14] drop-shadow-[0_0_8px_rgba(57,255,20,0.5)] leading-none whitespace-nowrap">
                Olá, {userName || 'Layane de Carvalho Castro'} !
              </p>
              {isAnnualLeader && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-950/40 border border-red-500/40 text-[10px] font-mono font-bold text-red-500 shadow-md">
                  [🏆 Título: O Inabalável]
                </span>
              )}
              {isMonthlyLeader && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-950/40 border border-cyan-450/50 text-[10px] font-mono font-bold text-cyan-400 shadow-md">
                  [⚡ Título: Foco Infinito]
                </span>
              )}
            </div>
            
          </div>

        </div>

        {/* CENTERED TITLE */}
        {activeTab === 'perfil' && (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none sm:block">
            <h2 className="text-xs sm:text-sm font-bold text-white tracking-widest uppercase font-sans bg-emerald-500/10 border border-emerald-500/25 px-4 py-1.5 rounded-full shadow-[0_0_20px_rgba(16,185,129,0.15)] select-none">
              Meu Perfil
            </h2>
          </div>
        )}

        {/* RIGHT SIDE SETTINGS AND PROFILE */}
        <div className="flex items-center gap-4 h-full shrink-0">
          {/* COMPACT EVENT COUNTDOWN */}
          {activeTab !== 'perfil' && (
            <div 
              className="px-4 py-2 bg-[#0d0d0d] border border-red-900/40 rounded-xl flex items-center gap-2 text-sm text-red-400 font-medium shrink-0 max-w-[150px] sm:max-w-xs truncate"
              title={nearest ? `Próximo Compromisso: ${nearest.event.title} em ${nearest.dateObj.toLocaleString()}` : 'Nenhum compromisso agendado'}
            >
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0"></span>
              <span className="truncate">
                {nearest ? `${nearest.event.title}: ${getCountdownString(nearest.dateObj)}` : 'Nenhum evento próximo'}
              </span>
            </div>
          )}

          {/* OFENSIVA STREAK CHIP */}
          {activeTab !== 'perfil' && (
            <div 
              id="ofensiva-atual-header-badge" 
              className="px-4 py-2 bg-[#0d0d0d] border border-emerald-950 rounded-xl flex items-center gap-2 text-sm text-[#39FF14] font-medium shrink-0"
              title={`Ofensiva Atual: ${streak} dias | Recorde: ${recordStreak} dias`}
            >
              <span>🔥 {streak} {streak === 1 ? 'Dia' : 'Dias'}</span>
            </div>
          )}

          <div className="flex items-center gap-3.5">
            {activeTab !== 'perfil' && (
              <button
                id="avatarButton"
                onClick={() => setActiveTab('perfil')}
                className={`relative w-12 h-12 rounded-full p-[2px] cursor-pointer hover:scale-105 transition-transform shrink-0 ${buttonBorderClass}`}
              >
                <div className="w-full h-full rounded-full overflow-hidden bg-black">
                  {userAvatar ? (
                    <img
                      src={userAvatar}
                      alt={userName}
                      className="h-full w-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="h-full w-full bg-zinc-800 flex items-center justify-center">
                      <User className="h-5 w-5 text-zinc-400" />
                    </div>
                  )}
                </div>
              </button>
            )}

            <button
              id="settingsButton"
              onClick={() => setActiveTab('configuracoes')}
              className="text-gray-400 hover:text-white transition-colors p-1 cursor-pointer shrink-0"
              title="Configurações do Perfil"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
