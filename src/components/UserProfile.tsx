import React, { useState, useEffect } from 'react';
import { GlobalState } from '../types';
import { supabase } from '../lib/supabase';
import RankingGeral from './RankingGeral';
import { Flame, Clock, User, School } from 'lucide-react';

interface UserProfileProps {
  state: GlobalState;
  userName: string;
  setUserName: (name: string) => void;
  userAvatar: string;
  setUserAvatar: (avatar: string) => void;
  onNavigateToTab: (tab: any) => void;
  onLogout?: () => void;
  userCourse?: string;
  setUserCourse?: (course: string) => void;
  userInstitution?: string;
  setUserInstitution?: (institution: string) => void;
  annualRank?: number | null;
  monthlyRank?: number | null;
}

export default function UserProfile({
  state,
  userName,
  setUserName,
  userAvatar,
  setUserAvatar,
  onNavigateToTab,
  onLogout,
  userCourse,
  setUserCourse,
  userInstitution,
  setUserInstitution,
  annualRank = null,
  monthlyRank = null,
}: UserProfileProps) {
  // Real DB Loading state
  const [loadingProfile, setLoadingProfile] = useState(true);

  // Persistence for structural fields with proper defaults
  const [fullName, setFullName] = useState(() => {
    return localStorage.getItem('logstudy_fullname') || userName || 'Layane de Carvalho Castro';
  });

  const [institution, setInstitution] = useState(() => {
    return userInstitution || localStorage.getItem('logstudy_userinstitution') || 'UBA';
  });

  const [course, setCourse] = useState(() => {
    return userCourse || localStorage.getItem('logstudy_usercourse') || 'Estudante de Medicina';
  });

  // Load real profile from DB to dynamically sync with Supabase profiles table
  useEffect(() => {
    let active = true;
    async function fetchDBProfile() {
      if (supabase) {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user && active) {
            const { data: prof } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', user.id)
              .single();

            if (prof && active) {
              const dbName = prof.name || 'Layane de Carvalho Castro';
              const dbInstitution = prof.institution || 'UBA';
              const dbCourse = prof.course || 'Estudante de Medicina';

              setFullName(dbName);
              setInstitution(dbInstitution);
              setCourse(dbCourse);

              if (setUserName) setUserName(dbName);
              if (setUserCourse) setUserCourse(dbCourse);
              if (setUserInstitution) setUserInstitution(dbInstitution);

              if (prof.avatar) {
                setUserAvatar(prof.avatar);
              }
            }
          }
        } catch (err) {
          console.error('Error fetching Supabase profile in UserProfile:', err);
        } finally {
          if (active) {
            setLoadingProfile(false);
          }
        }
      } else {
        setLoadingProfile(false);
      }
    }
    fetchDBProfile();
    return () => {
      active = false;
    };
  }, [setUserName, setUserAvatar, setUserCourse, setUserInstitution]);

  // Synchronize dynamic changes from parent
  useEffect(() => {
    if (userName) setFullName(userName);
  }, [userName]);

  useEffect(() => {
    if (userCourse) setCourse(userCourse);
  }, [userCourse]);

  useEffect(() => {
    if (userInstitution) setInstitution(userInstitution);
  }, [userInstitution]);

  // Calculate dynamic hour stats from study sessions
  const totalMin = state.sessions ? state.sessions.reduce((acc, s) => acc + s.durationMin, 0) : 0;
  const totalHrs = Math.round(totalMin / 60);

  // Active JJK visual properties mapping representing pódios (Yuji, Sukuna, Yuta, Gojo, Nanami, Toji)
  let hasSpecialAura = false;
  let auraGlowClass = "";
  let avatarBorderClass = "border border-zinc-800 bg-zinc-950 shadow-md";
  let badgeText = "";
  let badgeClass = "";

  if (annualRank === 1) {
    hasSpecialAura = true;
    auraGlowClass = "bg-red-500/30 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-red-600 shadow-[0_0_35px_rgba(239,68,68,0.7)] animate-black-flash";
    badgeText = "✊ O Inabalável";
    badgeClass = "bg-gradient-to-r from-red-700 via-zinc-950 to-red-700 text-red-100 border border-red-500/50 shadow-[0_0_15px_rgba(239,68,68,0.5)]";
  } else if (annualRank === 2) {
    hasSpecialAura = true;
    auraGlowClass = "bg-pink-500/25 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-pink-500 shadow-[0_0_35px_rgba(219,39,119,0.7)] animate-sukuna-cut";
    badgeText = "💀 Rei do Foco";
    badgeClass = "bg-gradient-to-r from-pink-700 via-zinc-950 to-pink-700 text-pink-100 border border-pink-500/50 shadow-[0_0_15px_rgba(219,39,119,0.5)]";
  } else if (annualRank === 3) {
    hasSpecialAura = true;
    auraGlowClass = "bg-teal-500/20 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-zinc-200 shadow-[0_0_30px_rgba(255,255,255,0.75)] animate-yuta-copy";
    badgeText = "🔮 Prodígio da Constância";
    badgeClass = "bg-gradient-to-r from-zinc-700 via-zinc-950 to-zinc-700 text-white border border-teal-500/50 shadow-[0_0_15px_rgba(45,212,191,0.4)]";
  } else if (monthlyRank === 1) {
    hasSpecialAura = true;
    auraGlowClass = "bg-cyan-500/25 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-cyan-500 shadow-[0_0_35px_rgba(6,182,212,0.75)] animate-gojo-infinity";
    badgeText = "🌀 Foco Infinito";
    badgeClass = "bg-gradient-to-r from-cyan-600 via-zinc-950 to-cyan-600 text-white border border-cyan-500/50 shadow-[0_0_15px_rgba(6,182,212,0.5)]";
  } else if (monthlyRank === 2) {
    hasSpecialAura = true;
    auraGlowClass = "bg-amber-500/20 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-amber-500 shadow-[0_0_30px_rgba(245,158,11,0.7)] animate-nanami-ratio";
    badgeText = "💼 Precisão Extrema";
    badgeClass = "bg-gradient-to-r from-amber-600 via-zinc-950 to-amber-600 text-amber-100 border border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.5)]";
  } else if (monthlyRank === 3) {
    hasSpecialAura = true;
    auraGlowClass = "bg-zinc-600/25 rounded-full blur-xl scale-125 pointer-events-none animate-pulse";
    avatarBorderClass = "p-1 bg-zinc-950 ring-4 ring-offset-2 ring-zinc-700 shadow-[0_0_25px_rgba(75,85,99,0.5)] animate-toji-brute";
    badgeText = "⚔️ Disciplina Suprema";
    badgeClass = "bg-gradient-to-r from-zinc-800 via-zinc-950 to-zinc-800 text-zinc-300 border border-zinc-700/50 shadow-[0_0_15px_rgba(75,85,99,0.3)]";
  }

  return (
    <div className="relative space-y-8 pb-32 max-w-2xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-300">
      
      {/* GLOWING FLUID MESH BACKGROUND */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl -z-10 bg-radial from-emerald-950/20 via-zinc-950 to-zinc-950">
        <svg className="absolute w-full h-full opacity-35 top-0 left-0" viewBox="0 0 1440 800" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0 150C320 50 640 250 960 150C1280 50 1380 180 1440 220V0H0V150Z" fill="url(#neon-emerald-mesh-profile)" />
          <path d="M0 300C400 200 800 400 1200 300C1320 270 1400 310 1440 330V0H0V300Z" fill="url(#neon-wave-profile)" opacity="0.6" />
          <defs>
            <linearGradient id="neon-emerald-mesh-profile" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.25" />
              <stop offset="50%" stopColor="#059669" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#022c22" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="neon-wave-profile" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.15" />
              <stop offset="70%" stopColor="#047857" stopOpacity="0.05" />
              <stop offset="100%" stopColor="#000000" stopOpacity="0.0" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute top-[10%] left-[25%] w-60 h-60 bg-emerald-500/8 rounded-full blur-[80px] animate-pulse" />
      </div>

      {/* 1. TOP: CENTRALIZED HERO AVATAR CARD */}
      <div className="flex flex-col items-center text-center pt-8 relative">
        <div className="relative">
          {/* JJK Special Aura Glow Behind Avatar */}
          {hasSpecialAura && (
            <div className={`absolute inset-0 pointer-events-none ${auraGlowClass}`} />
          )}
          
          {/* Circular Image Container */}
          <div className={`relative h-32 w-32 rounded-full transition-all duration-300 ${avatarBorderClass}`}>
            <div className="h-full w-full rounded-full overflow-hidden bg-zinc-950">
              {userAvatar ? (
                <img
                  src={userAvatar}
                  alt={fullName}
                  className="h-full w-full object-cover select-none"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-zinc-900">
                  <User className="h-12 w-12 text-zinc-600" />
                </div>
              )}
            </div>
          </div>

          {/* Floating special JJK status/rank badge */}
          {hasSpecialAura && (
            <div className={`absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[9px] uppercase tracking-widest font-black font-mono flex items-center gap-1 select-none whitespace-nowrap ${badgeClass}`}>
              <span>{badgeText}</span>
            </div>
          )}
        </div>

        {/* Dynamic DB Information */}
        <div className="mt-6 space-y-1.5 flex flex-col items-center">
          <h2 className="text-3xl font-black text-white tracking-tight font-sans drop-shadow-md">
            {fullName}
          </h2>
          <p className="text-xs font-bold text-[#39FF14] font-mono tracking-widest uppercase">
            {course}
          </p>
          <div className="inline-flex items-center gap-1.5 bg-zinc-900/80 border border-zinc-800/80 px-4 py-1.5 rounded-full text-xs text-zinc-350 select-none shadow-sm">
            <School className="h-3.5 w-3.5 text-emerald-400" />
            <span className="font-semibold">{institution}</span>
          </div>
        </div>
      </div>

      {/* 2. MEIO: MEU PROGRESSO (Immediately below the avatar card) */}
      <div className="bg-zinc-900/45 border border-zinc-805/80 backdrop-blur-xl p-5 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)]">
        <h3 className="text-[10px] font-bold font-mono text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-2">
          <Flame className="h-4.5 w-4.5 text-emerald-400 animate-pulse" />
          Meu Progresso & Rendimento
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          
          {/* Streak details */}
          <div className="bg-gradient-to-br from-zinc-950 to-zinc-900 border border-zinc-855 p-4.5 rounded-xl flex items-center justify-between shadow-inner">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-[#39FF14]/10 border border-[#39FF14]/20 flex items-center justify-center">
                <Flame className="h-5 w-5 text-[#39FF14] fill-[#39FF14]/40" />
              </div>
              <div className="text-left">
                <span className="block text-[9px] text-zinc-500 font-mono uppercase tracking-wider">Foco Diário</span>
                <span className="text-sm font-extrabold text-emerald-400 block mt-0.5">Ofensiva: {state.streak} dias</span>
              </div>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">Recorde: {state.recordStreak}d</span>
          </div>

          {/* Dedicated Clocks details */}
          <div className="bg-gradient-to-br from-zinc-950 to-zinc-900 border border-zinc-855 p-4.5 rounded-xl flex items-center justify-between shadow-inner">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
                <Clock className="h-5 w-5 text-emerald-400" />
              </div>
              <div className="text-left">
                <span className="block text-[9px] text-zinc-500 font-mono uppercase tracking-wider">Tempo Estudado</span>
                <span className="text-sm font-extrabold text-white block mt-0.5">Total: {totalHrs}h registradas</span>
              </div>
            </div>
            <span className="text-[9px] text-emerald-500 font-mono font-bold bg-emerald-500/10 px-2 py-0.5 rounded-full">Total Geral</span>
          </div>

        </div>
      </div>

      {/* 3. BASE: COMUNIDADE & RANKINGS GENERAL LEADERBOARD */}
      <div className="border-t border-zinc-900/60 pt-6">
        <RankingGeral />
      </div>

    </div>
  );
}
