import React from 'react';
import { Award, BookOpen, Clock, Calendar, ChevronRight, HelpCircle, Flame, CheckCircle2, Play } from './Icons';
import { GlobalState, StudySession, Discipline } from '../types';
import MetasEstudo from './MetasEstudo';

interface HomeDashboardProps {
  state: GlobalState;
  onEstudarAgora: (disciplineId: string) => void;
  onAddSampleSession: () => void;
  onNavigateToTab: (tab: 'home' | 'tempo' | 'simulados' | 'agenda' | 'analise' | 'materias') => void;
}

export default function HomeDashboard({
  state,
  onEstudarAgora,
  onAddSampleSession,
  onNavigateToTab,
}: HomeDashboardProps) {
  const { disciplines, sessions, streak, recordStreak, events } = state;

  // Filter to keep only active (Cursando) disciplines on Home Dashboard metrics and charts
  const activeDisciplines = disciplines.filter(d => d.status === 'Cursando');
  const activeSessions = sessions.filter(s => {
    const d = disciplines.find(disc => disc.id === s.disciplineId);
    return d ? d.status === 'Cursando' : true;
  });
  const activeSimulados = state.simulados.filter(sm => {
    const d = disciplines.find(disc => disc.name === sm.discipline);
    return d ? d.status === 'Cursando' : true;
  });

  // Helper to get local date bounds for the current week (Monday to Sunday)
  const getLocalWeekRange = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    const localToday = new Date(y, m, d);
    const day = localToday.getDay(); // 0 is Sunday, 1 is Monday...
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(y, m, d + mondayOffset);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    
    const formatLocalDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const dayOfMonth = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${dayOfMonth}`;
    };
    
    return {
      startStr: formatLocalDate(monday),
      endStr: formatLocalDate(sunday)
    };
  };

  const { startStr: weekStartStr, endStr: weekEndStr } = getLocalWeekRange();

  // Filter study sessions strictly within the current week (Monday to Sunday)
  const weeklySessions = activeSessions.filter(
    (s) => s.date >= weekStartStr && s.date <= weekEndStr
  );

  // Calculate stats dynamically based on weekly sessions
  const totalMin = weeklySessions.reduce((acc, s) => acc + s.durationMin, 0);
  const totalHrs = Math.floor(totalMin / 60);
  const remainingMin = totalMin % 60;

  // Calculate total assertividade rate from consolidated evaluations
  const questionsTotal = activeSimulados.reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
  const questionsCorrect = activeSimulados.reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
  const globalAssertividade = questionsTotal > 0 ? Math.round((questionsCorrect / questionsTotal) * 105 / 105) : 0; // standard clean indicator
  const trueGlobalAssertividade = questionsTotal > 0 ? Math.round((questionsCorrect / questionsTotal) * 100) : 0;

  // Local week is this week. Let's calculate last week's Monday and Sunday.
  const getPreviousWeekRange = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    const localToday = new Date(y, m, d);
    const day = localToday.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    // Monday of this week:
    const thisMonday = new Date(y, m, d + mondayOffset);
    // Monday of last week:
    const prevMonday = new Date(thisMonday);
    prevMonday.setDate(thisMonday.getDate() - 7);
    // Sunday of last week:
    const prevSunday = new Date(prevMonday);
    prevSunday.setDate(prevMonday.getDate() + 6);

    const formatLocalDate = (date: Date) => {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const dayOfMonth = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${dayOfMonth}`;
    };

    return {
      startStr: formatLocalDate(prevMonday),
      endStr: formatLocalDate(prevSunday)
    };
  };

  // 1. Current week simulados
  const currentWeekSimulados = activeSimulados.filter(
    (sm) => sm.date >= weekStartStr && sm.date <= weekEndStr
  );

  // 2. Previous week simulados
  const { startStr: prevWeekStartStr, endStr: prevWeekEndStr } = getPreviousWeekRange();
  const prevWeekSimulados = activeSimulados.filter(
    (sm) => sm.date >= prevWeekStartStr && sm.date <= prevWeekEndStr
  );

  // 3. Current week stats
  const currentWeekQuestions = currentWeekSimulados.reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
  const currentWeekCorrect = currentWeekSimulados.reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
  const currentWeekAssertividade = currentWeekQuestions > 0 ? Math.round((currentWeekCorrect / currentWeekQuestions) * 100) : 0;

  // 4. Previous week stats
  const prevWeekQuestions = prevWeekSimulados.reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
  const prevWeekCorrect = prevWeekSimulados.reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
  const prevWeekAssertividade = prevWeekQuestions > 0 ? Math.round((prevWeekCorrect / prevWeekQuestions) * 100) : 0;

  let comparisonText = '';
  let showComparison = false;
  let diff = 0;

  if (currentWeekQuestions > 0 && prevWeekQuestions > 0) {
    diff = currentWeekAssertividade - prevWeekAssertividade;
    if (diff > 0) {
      comparisonText = `+${diff}% vs semana anterior`;
    } else {
      comparisonText = `${diff}% vs semana anterior`;
    }
    showComparison = true;
  }

  // Group study methods using current week's sessions
  const typeCounts = weeklySessions.reduce(
    (acc, s) => {
      acc[s.type] = (acc[s.type] || 0) + s.durationMin;
      return acc;
    },
    {} as Record<string, number>
  );
  const methodTotal = Object.values(typeCounts).reduce((a, b) => a + b, 0);

  // Format date helper
  const formatDateString = (dtStr: string) => {
    try {
      const parts = dtStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}`;
      }
      return dtStr;
    } catch {
      return dtStr;
    }
  };

  // Days of current week for Ofensiva
  const weekdays = [
    { label: 'D', name: 'Domingo', num: 0 },
    { label: 'S', name: 'Segunda', num: 1 },
    { label: 'T', name: 'Terça', num: 2 },
    { label: 'Q', name: 'Quarta', num: 3 },
    { label: 'Q', name: 'Quinta', num: 4 },
    { label: 'S', name: 'Sexta', num: 5 },
    { label: 'S', name: 'Sábado', num: 6 },
  ];

  // Helper to check if a weekday has a logged session dynamically based on current week date
  const hasSessionOnWeekday = (dayNum: number) => {
    const now = new Date();
    const currentDay = now.getDay(); // 0 is Sunday, 1 is Monday, etc.
    const diff = dayNum - currentDay;
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + diff);
    const targetDateStr = targetDate.toISOString().substring(0, 10);

    return activeSessions.some((s) => s.date === targetDateStr) || activeSimulados.some((sm) => sm.date === targetDateStr);
  };

  // Filter and sort events chronologically to bring only future events
  const nowTime = new Date();
  const futureEvents = events
    .filter((e) => {
      const eventDateTime = new Date(`${e.date}T${e.time || '00:00'}:00`);
      return eventDateTime >= nowTime;
    })
    .sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time || '00:00'}:00`).getTime();
      const dateB = new Date(`${b.date}T${b.time || '00:00'}:00`).getTime();
      return dateA - dateB;
    });

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-300">
      {/* 1. HERO OFENSIVA & QUICK SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Streak card */}
        <div className="lg:col-span-2 bg-gradient-to-br from-zinc-900 to-zinc-950 border border-zinc-800 p-6 rounded-2xl relative overflow-hidden shadow-xs">
          <div className="absolute top-0 right-0 w-44 h-44 bg-emerald-500/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-32 h-32 bg-green-500/5 rounded-full blur-2xl" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Flame className="h-6 w-6 text-emerald-400 fill-emerald-400" />
                <span className="text-zinc-400 text-xs font-mono uppercase tracking-widest">Ofensiva Atual</span>
              </div>
              <p className="text-4xl font-extrabold text-white">
                {streak} {streak === 1 ? 'dia' : 'dias'} <span className="text-zinc-600 text-lg font-normal">estudados</span>
              </p>
              <p className="text-xs text-emerald-400/80 font-mono mt-1">
                🔥 Seu recorde atual é de {recordStreak} dias. Continue assim!
              </p>
            </div>

            {/* Streak Week Visualizer */}
            <div className="bg-zinc-905/85 border border-zinc-800 p-3.5 rounded-xl">
              <span className="block text-[10px] text-zinc-400 uppercase tracking-widest font-mono mb-2 text-center">
                Registro desta Semana
              </span>
              <div className="flex gap-2">
                {weekdays.map((d) => {
                  const active = hasSessionOnWeekday(d.num);
                  return (
                    <div key={d.num} className="flex flex-col items-center gap-1">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs border transition-all ${
                          active
                            ? 'bg-emerald-500 border-emerald-400 text-black shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                            : 'bg-zinc-900/60 border-zinc-800 text-zinc-500'
                        }`}
                      >
                        {d.label}
                      </div>
                      <span className="text-[9px] text-zinc-500 font-mono">{d.name.substring(0, 3)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic hour index widget */}
        <div className="bg-zinc-900/90 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between shadow-xs relative">
          <div className="flex items-center justify-between">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
              <Clock className="text-indigo-400 h-5 w-5" />
            </div>
            <span className="text-[10px] text-indigo-400 font-mono uppercase bg-indigo-500/5 border border-indigo-500/10 px-2 py-0.5 rounded-full">
              Tempo Total
            </span>
          </div>

          <div className="mt-4">
            <h4 className="text-3xl font-bold text-white font-mono">
              {totalHrs}h <span className="text-zinc-500 text-xl font-medium">{remainingMin}m</span>
            </h4>
            <p className="text-xs text-zinc-400 mt-1">Tempo total investido em estudos nesta semana.</p>
          </div>

          <div className="mt-4 pt-3 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-500 font-mono">
            <span>Sessões: {weeklySessions.length}</span>
            <button
              onClick={onAddSampleSession}
              className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 cursor-pointer"
            >
              + Simular Estudo
            </button>
          </div>
        </div>
      </div>

      {/* METAS DE ESTUDO SEMANAIS */}
      <MetasEstudo state={state} onNavigateToTab={onNavigateToTab} />

      {/* 2. CORE SUBJECT CARDS WITH META CONTROLS */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-md font-bold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="text-emerald-400 h-5 w-5" />
            Progresso Geral por Disciplina
          </h3>
          <button
            onClick={() => onNavigateToTab('materias')}
            className="text-xs text-emerald-400 hover:text-emerald-300 font-mono flex items-center gap-0.5 cursor-pointer"
          >
            Configurar Edital <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeDisciplines.map((disc) => {
            const completedTopicsCount = disc.topics.filter((t) => t.completed).length;
            const totalTopicsCount = disc.topics.length || 1;
            const progressPercent = Math.round((completedTopicsCount / totalTopicsCount) * 100);

            // Calculate duration logged for this discipline
            const disciplineSessions = activeSessions.filter((s) => s.disciplineId === disc.id);
            const discDuration = disciplineSessions.reduce((acc, s) => acc + s.durationMin, 0);
            const dHours = Math.floor(discDuration / 60);
            const dMinutes = discDuration % 60;

            return (
              <div
                key={disc.id}
                className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl hover:border-zinc-700 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full shadow-[0_0_8px_currentColor]" style={{ color: disc.color, backgroundColor: disc.color }} />
                      <h4 className="text-sm font-bold text-zinc-100">{disc.name}</h4>
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono">
                      {dHours}h {dMinutes > 0 ? `${dMinutes}m` : ''}
                    </span>
                  </div>

                  <p className="text-[11px] text-zinc-400 mb-3">
                    {completedTopicsCount} de {totalTopicsCount} tópicos concluídos ({progressPercent}%)
                  </p>

                  <div className="w-full bg-zinc-900 rounded-full h-1.5 overflow-hidden mb-5">
                    <div
                      className="h-full rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(16,185,129,0.2)]"
                      style={{ width: `${progressPercent}%`, backgroundColor: disc.color }}
                    />
                  </div>
                </div>

                <div className="flex gap-2 border-t border-zinc-900/80 pt-3 mt-auto">
                  <button
                    onClick={() => {
                      onEstudarAgora(disc.id);
                      onNavigateToTab('tempo');
                    }}
                    className="flex-1 bg-zinc-900 hover:bg-zinc-850 hover:text-emerald-400 text-zinc-300 font-semibold text-xs py-2 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 border border-zinc-800/80"
                  >
                    <Play className="h-3 w-3 text-emerald-400 fill-emerald-450" />
                    Estudar agora
                  </button>
                  <button
                    onClick={() => onNavigateToTab('materias')}
                    className="text-[11px] text-zinc-500 hover:text-zinc-350 px-2 py-1 h-8 rounded-lg font-mono"
                  >
                    Ajustar meta
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. ASSERTIVIDADE GENERAL GAUGE & RECENT SESSIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assertividade Widget */}
        <div className="bg-zinc-900/50 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <HelpCircle className="text-amber-400 h-4 w-4" />
                Assertividade Total
              </h4>
              {showComparison ? (
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${
                  diff > 0 
                    ? 'bg-[#39FF14]/10 border border-[#39FF14]/20 text-[#39FF14]' 
                    : diff < 0 
                    ? 'bg-rose-500/10 border border-rose-500/20 text-rose-450'
                    : 'bg-zinc-500/10 border border-zinc-500/20 text-zinc-400'
                }`}>
                  {comparisonText}
                </span>
              ) : null}
            </div>

            <div className="flex flex-col items-center justify-center py-6 relative">
              {/* Radial representation */}
              <div className="relative w-36 h-36 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="#18181B"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    stroke="#10B981"
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={`${2 * Math.PI * 40}`}
                    strokeDashoffset={`${2 * Math.PI * 40 * (1 - globalAssertividade / 100)}`}
                    className="transition-all duration-1000"
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-3xl font-extrabold text-white font-mono">{globalAssertividade}%</span>
                  <span className="block text-[9px] text-zinc-500 uppercase tracking-widest font-mono">Taxa Acertos</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-zinc-800">
            {activeDisciplines.map((disc) => {
              // Calculate specific assertiveness for this subject from activeSimulados (unifying both)
              const subjSimulados = activeSimulados.filter((sm) => sm.discipline === disc.name);
              const subTotalQ = subjSimulados.reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
              const subCorrectQ = subjSimulados.reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
              const rate = subTotalQ > 0 ? Math.round((subCorrectQ / subTotalQ) * 100) : null;

              if (rate === null) return null;

              return (
                <div key={disc.id} className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">{disc.name}</span>
                  <div className="flex items-center gap-2">
                    <div className="w-20 bg-zinc-950 h-1.5 rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${rate}%`, backgroundColor: disc.color }} />
                    </div>
                    <span className="text-zinc-300 font-mono font-bold w-8 text-right">{rate}%</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Sessions List */}
        <div className="lg:col-span-2 bg-zinc-900/50 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between shadow-xs">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Clock className="text-indigo-400 h-4 w-4" />
                Histórico de Sessões Recentes
              </h4>
              <button
                onClick={() => onNavigateToTab('tempo')}
                className="text-xs text-indigo-450 hover:text-indigo-300 font-mono flex items-center gap-1 cursor-pointer"
              >
                Nova Sessão
              </button>
            </div>

            <div className="space-y-3.5 max-h-[290px] overflow-y-auto pr-1">
              {weeklySessions.length === 0 ? (
                <div className="text-center py-12">
                  <p className="text-zinc-500 text-sm">Nenhuma sessão registrada nesta semana.</p>
                  <button
                    onClick={onAddSampleSession}
                    className="mt-3 text-xs bg-zinc-800 text-zinc-300 px-3 py-1.5 rounded-xl block mx-auto text-center cursor-pointer"
                  >
                    Adicionar Sessão Amostra
                  </button>
                </div>
              ) : (
                [...weeklySessions]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 5)
                  .map((session, index) => {
                    const discipline = activeDisciplines.find((d) => d.id === session.disciplineId);
                    const accuracy = session.hadQuestions && session.questionsTotal > 0
                      ? Math.round((session.questionsCorrect / session.questionsTotal) * 100)
                      : null;

                    const sHrs = Math.floor(session.durationMin / 60);
                    const sMins = session.durationMin % 60;
                    const durationStr = `${sHrs}h ${sMins}m`;

                    return (
                      <div
                        key={session.id || index}
                        className="bg-zinc-950/70 border border-zinc-800 p-3.5 rounded-xl hover:border-zinc-750 transition-all flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="w-1.5 h-10 rounded-full"
                            style={{ backgroundColor: discipline?.color || '#3B82F6' }}
                          />
                          <div>
                            <p className="text-xs font-bold text-zinc-100 truncate max-w-[150px] sm:max-w-[200px]">
                              {session.subtheme || 'Tópico Geral'}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] text-zinc-400 font-medium px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800">
                                {discipline?.name || 'Matéria'}
                              </span>
                              <span className="text-[10px] text-zinc-500 font-mono">
                                {session.type}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-xs font-bold text-zinc-200 font-mono">
                            {durationStr}
                          </p>
                          <div className="flex items-center justify-end gap-1.5 mt-1">
                            <span className="text-[9px] text-zinc-500 font-mono">
                              {formatDateString(session.date)}
                            </span>
                            {session.hadQuestions && session.questionsTotal > 0 && (
                              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-sm bg-indigo-500/10 text-indigo-450 border border-indigo-500/10">
                                {session.questionsTotal} q
                              </span>
                            )}
                            {accuracy !== null && (
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.5 rounded-sm font-semibold ${
                                  accuracy >= 80
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10'
                                    : accuracy >= 60
                                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/10'
                                    : 'bg-rose-500/10 text-rose-450 border border-rose-500/10'
                                }`}
                              >
                                {accuracy}%
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. METHODOLOGIES & UPCOMING PREVIEW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-4">
        {/* Metodologias grid */}
        <div className="bg-zinc-900/40 border border-zinc-850 p-6 rounded-2xl">
          <h4 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
            <Award className="text-pink-400 h-4.5 w-4.5" />
            Metodologias de Estudo Recentes
          </h4>

          <div className="grid grid-cols-2 gap-3.5">
            {['Videoaula', 'Leitura PDF', 'Revisão', 'Resumo'].map((method) => {
              const minutes = typeCounts[method] || 0;
              const percent = methodTotal > 0 ? Math.round((minutes / methodTotal) * 100) : 0;
              let labelCol = 'text-indigo-400 bg-indigo-500/5';
              if (method === 'Leitura PDF') labelCol = 'text-green-400 bg-green-500/5';
              if (method === 'Revisão') labelCol = 'text-pink-400 bg-pink-500/5';
              if (method === 'Resumo') labelCol = 'text-amber-400 bg-amber-500/5';

              return (
                <div key={method} className="bg-zinc-950 border border-zinc-800/80 p-4 rounded-xl">
                  <div className="flex items-center justify-between mb-2">
                    <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${labelCol}`}>
                      {method}
                    </span>
                    <span className="text-xs font-bold text-zinc-350 font-mono">{percent || 0}%</span>
                  </div>
                  <p className="text-lg font-bold text-white font-mono">
                    {Math.floor(minutes / 60)}h <span className="text-xs text-zinc-500 font-medium">{minutes % 60}m</span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Calendar upcomings */}
        <div className="bg-zinc-900/40 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <Calendar className="text-rose-400 h-4.5 w-4.5" />
                Próximos Compromissos & Eventos
              </h4>
              <button
                onClick={() => onNavigateToTab('agenda')}
                className="text-xs text-rose-450 hover:text-rose-350 font-mono flex items-center gap-0.5 cursor-pointer"
              >
                Ver Agenda
              </button>
            </div>

            <div className="space-y-3">
              {futureEvents.length === 0 ? (
                <p className="text-zinc-500 text-xs text-center py-8">Nenhum evento registrado.</p>
              ) : (
                futureEvents.map((evt) => (
                  <div
                    key={evt.id}
                    className="bg-zinc-950 border border-zinc-850 p-3.5 rounded-xl flex items-center justify-between hover:border-zinc-800 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-2.5 w-2.5 rounded-sm ${
                          evt.type === 'simulado'
                            ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.3)]'
                            : evt.type === 'prova'
                            ? 'bg-rose-500 shadow-[0_0_8px_rgba(239,68,68,0.3)]'
                            : 'bg-zinc-500'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-bold text-zinc-200">{evt.title}</p>
                        <p className="text-[10px] text-zinc-500 mt-0.5 font-mono">
                          {formatDateString(evt.date)} às {evt.time}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`text-[9px] font-mono px-2 py-0.5 rounded-sm uppercase tracking-wider ${
                        evt.type === 'simulado'
                          ? 'bg-amber-500/5 text-amber-400 border border-amber-500/10'
                          : 'bg-rose-500/5 text-rose-450 border border-rose-500/10'
                      }`}
                    >
                      {evt.type}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-850 p-3 rounded-xl mt-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-400 shadow-xs" />
              <span className="text-[11px] text-zinc-400">Revisões automáticas sugeridas:</span>
            </div>
            <span className="text-[11px] font-bold text-white font-mono bg-zinc-900 px-2.5 py-1 rounded-md border border-zinc-800">
              {state.flashcards.length} Pendentes
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
