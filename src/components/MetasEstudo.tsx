import React from 'react';
import { GlobalState } from '../types';

interface MetasEstudoProps {
  state: GlobalState;
  onNavigateToTab: (tab: 'home' | 'tempo' | 'simulados' | 'agenda' | 'analise' | 'materias') => void;
}

export default function MetasEstudo({ state, onNavigateToTab }: MetasEstudoProps) {
  const { disciplines, sessions } = state;

  // 1. Get dates range of current week (Monday to Sunday) for calculation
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

  // 2. Filter daily study sessions belonging to the active week
  const weeklySessions = sessions.filter(
    (s) => s.date >= weekStartStr && s.date <= weekEndStr
  );

  // 3. Filter disciplines that have weekly goal set (> 0) and are cursando (status === 'Cursando')
  const disciplinesWithGoals = disciplines.filter(
    (disc) => (disc.weeklyGoalHours || 0) > 0 && disc.status === 'Cursando'
  );

  return (
    <div id="painel-metas-dashboard" className="w-full bg-[#0d0d0d] border border-zinc-850 rounded-2xl p-6 text-white shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-bold tracking-wide font-sans text-zinc-100">
            Metas de Estudo Semanais
          </h2>
          <p className="text-xs text-zinc-500 mt-1 font-sans">Acompanhe seu desempenho de horas por matéria</p>
        </div>
        <button 
          id="btn-gerenciar-metas"
          onClick={() => onNavigateToTab('tempo')}
          className="text-xs font-semibold px-4 py-2 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 hover:border-zinc-700 text-pink-400 hover:text-pink-300 transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
        >
          Gerenciar Metas
        </button>
      </div>

      {disciplinesWithGoals.length === 0 ? (
        <div id="aviso-nenhuma-meta" className="text-center py-10 px-4 border border-zinc-800 border-dashed rounded-xl bg-black/40">
          <p className="text-zinc-500 text-xs sm:text-sm font-sans max-w-sm mx-auto leading-relaxed">
            Nenhuma meta definida para esta semana. Vá até o Bloco Tempo para configurar seus horários.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {disciplinesWithGoals.map((disc) => {
            // Find total minutes studied in this discipline during this week
            const discSessions = weeklySessions.filter((s) => s.disciplineId === disc.id);
            const totalMin = discSessions.reduce((acc, s) => acc + s.durationMin, 0);
            const concluidoHrs = parseFloat((totalMin / 60).toFixed(1));
            const metaHrs = disc.weeklyGoalHours;
            
            const porcentagem = Math.min((concluidoHrs / metaHrs) * 100, 100);
            const isConcluida = concluidoHrs >= metaHrs;

            return (
              <div key={disc.id} id={`meta-home-card-${disc.id}`} className="bg-black/30 border border-zinc-900 p-4 rounded-xl transition-all hover:border-zinc-850">
                <div className="flex justify-between items-center mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: disc.color }} />
                    <span className="font-semibold text-xs sm:text-sm text-zinc-200">{disc.name}</span>
                  </div>
                  <span className="text-xs font-mono text-zinc-400">
                    <strong style={{ color: disc.color }}>{concluidoHrs}h</strong> / {metaHrs}h 
                    {isConcluida && (
                      <span className="ml-2 text-[9px] bg-emerald-950 border border-emerald-800 text-emerald-400 font-bold px-1.5 py-0.5 rounded">
                        Meta Batida!
                      </span>
                    )}
                  </span>
                </div>
                <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden p-[1px] border border-zinc-900">
                  <div 
                    className="h-full rounded-full transition-all duration-500"
                    style={{ 
                      width: `${porcentagem}%`, 
                      backgroundColor: disc.color,
                      boxShadow: `0 0 6px ${disc.color}50`
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
