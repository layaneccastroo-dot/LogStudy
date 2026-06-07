import React from 'react';
import { BarChart3, Clock, Flame, HelpCircle, Activity, Award, CheckCircle } from './Icons';
import { GlobalState, StudyType, Discipline } from '../types';

interface AnaliseEstudosProps {
  state: GlobalState;
}

export default function AnaliseEstudos({ state }: AnaliseEstudosProps) {
  const { sessions, disciplines } = state;

  // Filter to keep only active (Cursando) disciplines on Analysis metrics and charts
  const activeDisciplines = disciplines.filter(d => d.status === 'Cursando');
  const activeSessions = sessions.filter(s => {
    const d = disciplines.find(disc => disc.id === s.disciplineId);
    return d ? d.status === 'Cursando' : true;
  });
  const activeSimulados = state.simulados.filter(sm => {
    const d = disciplines.find(disc => disc.name === sm.discipline);
    return d ? d.status === 'Cursando' : true;
  });

  // 1. Calculate general durations and totals of studying over active subjects
  const totalMin = activeSessions.reduce((acc, s) => acc + s.durationMin, 0);
  const totalHours = Math.floor(totalMin / 60);
  const remainingMinutes = totalMin % 60;

  // 1b. Calculate weekly metrics (Monday to Sunday) based on activeSessions against total Materias weekly goals (Suporte offline & Supabase)
  const getLocalWeekRange = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const d = now.getDate();
    const localToday = new Date(y, m, d);
    const day = localToday.getDay(); // 0 is Sunday, 1 is Monday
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

  const weeklySessions = activeSessions.filter(
    (s) => s.date >= weekStartStr && s.date <= weekEndStr
  );

  const weeklyHours = weeklySessions.reduce((acc, s) => acc + s.durationMin, 0) / 60;

  const disciplinesWithGoals = activeDisciplines.filter(
    (disc) => (disc.weeklyGoalHours || 0) > 0
  );

  const totalWeeklyGoal = disciplinesWithGoals.reduce((acc, d) => acc + (d.weeklyGoalHours || 0), 0);
  const goalProgressPct = totalWeeklyGoal > 0 ? Math.round((weeklyHours / totalWeeklyGoal) * 100) : 0;

  // Filter dedicated simulados (non-replicas) to calculate pure question effort
  const dedicatedSimulados = activeSimulados.filter((sm) => {
    const isReplica = activeSessions.some(
      (s) =>
        s.date === sm.date &&
        s.questionsTotal === sm.totalQuestions &&
        s.questionsCorrect === sm.correctAnswers &&
        s.hadQuestions
    );
    return !isReplica;
  });

  // 2. Classify by Methodology (aligned with study history as Teoria, and simulations as Pratica)
  const effortVideoaula = activeSessions
    .filter(s => s.type === 'Videoaula')
    .reduce((acc, s) => acc + s.durationMin, 0);

  const effortLeituraPDF = activeSessions
    .filter(s => s.type === 'Leitura PDF')
    .reduce((acc, s) => acc + s.durationMin, 0);

  const effortRevisao = activeSessions
    .filter(s => s.type === 'Revisão')
    .reduce((acc, s) => acc + s.durationMin, 0);

  const effortResumo = activeSessions
    .filter(s => s.type === 'Resumo')
    .reduce((acc, s) => acc + s.durationMin, 0);

  // Simulado effort/value in minutes comes directly from the sum of tempo_dedicado of activeSimulados
  const effortSimulado = activeSimulados
    .reduce((acc, sm) => acc + (sm.tempo_dedicado || 0), 0);

  const totalEffort = effortVideoaula + effortLeituraPDF + effortRevisao + effortResumo + effortSimulado;

  const methodMetricsCounts = {
    Videoaula: effortVideoaula,
    'Leitura PDF': effortLeituraPDF,
    'Revisão': effortRevisao,
    Resumo: effortResumo,
    Simulado: effortSimulado,
  } as Record<StudyType, number>;

  const getMethodologyPercentage = (type: StudyType) => {
    if (totalEffort === 0) return 0;
    return Math.round((methodMetricsCounts[type] / totalEffort) * 100);
  };

  // Group by duration/effort spent in active sessions/simulados
  const methodMetrics = {
    Videoaula: effortVideoaula,
    'Leitura PDF': effortLeituraPDF,
    'Revisão': effortRevisao,
    Resumo: effortResumo,
    Simulado: effortSimulado,
  } as Record<StudyType, number>;

  // 3. Questions and correct answer analytics: compute exclusively from activeSimulados as our comprehensive source of truth for questions
  const questionsTotal = activeSimulados.reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
  const questionsCorrect = activeSimulados.reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
  const globalAssertividade = questionsTotal > 0 ? Math.round((questionsCorrect / questionsTotal) * 100) : 0;

  const getPercentageColor = (percent: number) => {
    if (percent >= 80) return 'text-emerald-400';
    if (percent >= 60) return 'text-amber-400';
    return 'text-rose-500';
  };

  // 4b. Calculate actual consecutive weeks of studying based on sequential 7-day calendar blocks (Monday to Sunday)
  const getConsecutiveWeeks = () => {
    const allDates = new Set<string>();
    activeSessions.forEach(s => {
      if (s.date) allDates.add(s.date);
    });
    activeSimulados.forEach(sm => {
      if (sm.date) allDates.add(sm.date);
    });

    if (allDates.size === 0) return 0;

    const getMondayOfDate = (dateStr: string) => {
      const parts = dateStr.split('-');
      if (parts.length !== 3) return '';
      const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      const day = d.getUTCDay();
      const diff = day === 0 ? -6 : 1 - day;
      d.setUTCDate(d.getUTCDate() + diff);
      return d.toISOString().split('T')[0];
    };

    const mondays = new Set<string>();
    allDates.forEach(d => {
      const m = getMondayOfDate(d);
      if (m) mondays.add(m);
    });

    if (mondays.size === 0) return 0;

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const currentMonday = getMondayOfDate(todayStr);

    const getPreviousMonday = (mDateStr: string) => {
      const parts = mDateStr.split('-');
      const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      d.setUTCDate(d.getUTCDate() - 7);
      return d.toISOString().split('T')[0];
    };

    const lastMonday = getPreviousMonday(currentMonday);

    let startWeek = currentMonday;
    if (!mondays.has(currentMonday) && mondays.has(lastMonday)) {
      startWeek = lastMonday;
    }

    let streak = 0;
    let tempMonday = startWeek;
    while (mondays.has(tempMonday)) {
      streak++;
      tempMonday = getPreviousMonday(tempMonday);
    }

    return streak;
  };

  const consecutiveWeeks = getConsecutiveWeeks();
  const formatWeeksText = (weeks: number) => {
    if (weeks === 0) return '0 Semanas';
    if (weeks === 1) return '1 Semana Completa';
    return `${weeks} Semanas Completas`;
  };

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-300">
      {/* 1. TOP CUMULATIVE STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-zinc-900/50 border border-zinc-850 p-5 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="h-4.5 w-4.5 text-indigo-400" />
            <span className="text-zinc-455 text-[10px] tracking-wider uppercase font-mono">Tempo Consumido</span>
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">
            {totalHours}h <span className="text-zinc-500 font-medium text-lg">{remainingMinutes}m</span>
          </p>
          <span className="text-[10px] text-zinc-500 font-mono block mt-1">Sessões: {activeSessions.length} registradas</span>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-850 p-5 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <HelpCircle className="h-4.5 w-4.5 text-emerald-450" />
            <span className="text-zinc-455 text-[10px] tracking-wider uppercase font-mono">Assertividade Global</span>
          </div>
          <p className="text-2xl font-extrabold text-white font-mono">
            {globalAssertividade}% <span className="text-zinc-500 font-medium text-lg">Acertos</span>
          </p>
          <span className="text-[10px] text-zinc-500 font-mono block mt-1">
            Resolvidas: {questionsCorrect}/{questionsTotal} Questões
          </span>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-850 p-5 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center gap-2 mb-2">
            <Flame className="h-4.5 w-4.5 text-pink-500" />
            <span className="text-zinc-455 text-[10px] tracking-wider uppercase font-mono">Constância Semanal</span>
          </div>
          <p className="text-2xl font-extrabold text-[#39FF14] font-mono">
            {formatWeeksText(consecutiveWeeks)}
          </p>
          <span className="text-[10px] text-zinc-500 font-mono block mt-1">
            Ofensiva consecutiva de estudos por blocos de 7 dias
          </span>
        </div>
      </div>

      {/* 2. METHODOLOGY ACCURACY RADIALS & CHART BLOCK */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Radial percentages panel */}
        <div className="lg:col-span-1 bg-zinc-900/30 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono mb-4">
              Distribuição Relativa (%)
            </h4>

            {/* Dynamic Donut Layout using SVG circles and stacked cumulative rotations */}
            <div className="relative w-40 h-40 mx-auto flex items-center justify-center my-4">
              <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="38" stroke="#18181b" strokeWidth="8" fill="transparent" />
                {totalEffort > 0 ? (
                  (() => {
                    let cumulativeFraction = 0;
                    const circumference = 2 * Math.PI * 38; // 238.76
                    const studyTypesList = [
                      { type: 'Videoaula' as StudyType, color: '#6366F1' }, // indigo-500
                      { type: 'Leitura PDF' as StudyType, color: '#4ADE80' }, // green-400
                      { type: 'Revisão' as StudyType, color: '#EC4899' }, // pink-500
                      { type: 'Resumo' as StudyType, color: '#FBBF24' }, // amber-400
                      { type: 'Simulado' as StudyType, color: '#EF4444' }, // rose-500
                    ];

                    return studyTypesList.map((item) => {
                      const pct = getMethodologyPercentage(item.type) / 100;
                      if (pct <= 0) return null;
                      const dashArray = `${(pct * circumference).toFixed(2)} ${circumference.toFixed(2)}`;
                      const rotation = cumulativeFraction * 360;
                      cumulativeFraction += pct;
                      return (
                        <circle
                          key={item.type}
                          cx="50"
                          cy="50"
                          r="38"
                          stroke={item.color}
                          strokeWidth="8"
                          fill="transparent"
                          strokeDasharray={dashArray}
                          className="transition-all duration-300"
                          style={{
                            transform: `rotate(${rotation}deg)`,
                            transformOrigin: '50px 50px',
                          }}
                        />
                      );
                    });
                  })()
                ) : (
                  <circle cx="50" cy="50" r="38" stroke="#27272a" strokeWidth="2" strokeDasharray="4 4" fill="transparent" />
                )}
              </svg>
              <div className="absolute text-center px-4">
                {totalEffort > 0 ? (
                  (() => {
                    const studyTypesList = [
                      { type: 'Videoaula' as StudyType, name: 'Videoaulas' },
                      { type: 'Leitura PDF' as StudyType, name: 'Leitura PDF' },
                      { type: 'Revisão' as StudyType, name: 'Revisão' },
                      { type: 'Resumo' as StudyType, name: 'Resumo' },
                      { type: 'Simulado' as StudyType, name: 'Simulado' },
                    ];
                    // Find the largest study type
                    const sorted = studyTypesList
                      .map((item) => ({ ...item, pct: getMethodologyPercentage(item.type) }))
                      .sort((a, b) => b.pct - a.pct);
                    const top = sorted[0];

                    return (
                      <>
                        <span className="text-2xl font-extrabold text-white font-mono">{top.pct}%</span>
                        <span className="block text-[8px] text-zinc-500 uppercase tracking-wider font-mono truncate max-w-[80px]">
                          {top.name}
                        </span>
                      </>
                    );
                  })()
                ) : (
                  <>
                    <span className="text-sm font-bold text-zinc-500">0%</span>
                    <span className="block text-[8px] text-zinc-650 uppercase tracking-wider font-mono">Sem dados</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3.5 pt-4 border-t border-zinc-805">
            {[
              { type: 'Videoaula' as StudyType, color: 'bg-indigo-500' },
              { type: 'Leitura PDF' as StudyType, color: 'bg-green-400' },
              { type: 'Revisão' as StudyType, color: 'bg-pink-500' },
              { type: 'Resumo' as StudyType, color: 'bg-amber-400' },
              { type: 'Simulado' as StudyType, color: 'bg-rose-500' },
            ].map((item) => {
              const value = methodMetrics[item.type];
              const pct = getMethodologyPercentage(item.type);

              return (
                <div key={item.type} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                    <span className="text-zinc-350">{item.type}</span>
                  </div>
                  <div className="text-right font-mono">
                    <span className="text-white font-bold">{pct}% </span>
                    {item.type === 'Simulado' ? (
                      <span className="text-zinc-500">
                        ({Math.floor(value / 60)}h{value % 60 > 0 ? `${value % 60}m` : value === 0 ? '0m' : ''} • {questionsTotal} q)
                      </span>
                    ) : (
                      <span className="text-zinc-500">
                        ({Math.floor(value / 60)}h{value % 60 > 0 ? `${value % 60}m` : value === 0 ? '0m' : ''})
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* DIVISÃO DE TEORIA VS PRÁTICA */}
          <div className="pt-4 border-t border-zinc-805 mt-4 space-y-3.5">
            <h5 className="text-[10px] uppercase tracking-wider font-mono font-bold text-zinc-450">
              Foco do Tempo (Teoria vs Prática)
            </h5>
            {(() => {
              // Teoria: Sum of all study sessions (historico_estudos) of types Videoaula, PDF, Revisão, Resumo
              const totalTheoryMin = activeSessions
                .filter(s => ['Videoaula', 'Leitura PDF', 'Revisão', 'Resumo'].includes(s.type))
                .reduce((acc, s) => acc + s.durationMin, 0);

              // Prática: Sum of all simulados (historico_simulados) tempo_dedicado
              const totalPracticeMin = activeSimulados
                .reduce((acc, sm) => acc + (sm.tempo_dedicado || 0), 0);

              const totalSplitMin = totalTheoryMin + totalPracticeMin;
              const adjustedTheoryPct = totalSplitMin > 0 ? Math.round((totalTheoryMin / totalSplitMin) * 100) : 0;
              const practicePct = totalSplitMin > 0 ? (100 - adjustedTheoryPct) : 0;
              
              const formatHrs = (minutes: number) => {
                const hrs = Math.floor(minutes / 60);
                const mins = minutes % 60;
                return hrs > 0 ? `${hrs}h${mins > 0 ? ` ${mins}m` : ''}` : `${mins}m`;
              };

              return (
                <div id="teoria-pratica-telemetria" className="space-y-2">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="text-indigo-400 font-semibold">📘 Teoria: {adjustedTheoryPct}%</span>
                    <span className="text-[#39FF14] font-semibold">🎯 Prática: {practicePct}%</span>
                  </div>
                  <div className="w-full h-2 bg-zinc-950 p-[1px] rounded-full flex overflow-hidden border border-zinc-850">
                    <div className="h-full bg-indigo-500 rounded-l transition-all duration-500" style={{ width: `${adjustedTheoryPct}%` }} />
                    <div className="h-full bg-[#39FF14] rounded-r transition-all duration-500" style={{ width: `${practicePct}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                    <span>{formatHrs(totalTheoryMin)} assistidas/lidas</span>
                    <span>{formatHrs(totalPracticeMin)} em simulados/exercícios</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* 3. DETAILED DISCIPLINE ACCURACY BARS */}
        <div className="lg:col-span-2 bg-zinc-900/30 border border-zinc-850 p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono mb-4 flex items-center justify-between">
              <span>Métodos de Estudo por Matéria</span>
              <span className="text-[10px] text-zinc-500 lowercase">mícro-divisão proporcional</span>
            </h4>

            <div className="space-y-5">
              {activeDisciplines.map((disc) => {
                const subSessions = activeSessions.filter((s) => s.disciplineId === disc.id);
                const subTotalMin = subSessions.reduce((acc, s) => acc + s.durationMin, 0);

                // Calculate specific study styles ratios of non-question/non-simulado timed efforts
                const videos = subSessions.filter((s) => s.type === 'Videoaula').reduce((acc, s) => acc + s.durationMin, 0);
                const pdfs = subSessions.filter((s) => s.type === 'Leitura PDF').reduce((acc, s) => acc + s.durationMin, 0);
                const reviews = subSessions.filter((s) => s.type === 'Revisão').reduce((acc, s) => acc + s.durationMin, 0);
                const resumos = subSessions.filter((s) => s.type === 'Resumo').reduce((acc, s) => acc + s.durationMin, 0);
                
                // Simulado weight = actual minutes of simulation (tempo_dedicado) in historico_simulados for this subject name
                const simulados = activeSimulados
                  .filter(sm => sm.discipline === disc.name)
                  .reduce((acc, sm) => acc + (sm.tempo_dedicado || 0), 0);

                const subTotalEffort = videos + pdfs + reviews + resumos + simulados;

                // Accuracy and Question metrics are based on the actual count of questions from activeSimulados (comprehensive source)
                const subTotalQ = activeSimulados.filter(sm => sm.discipline === disc.name).reduce((acc, sm) => acc + (sm.totalQuestions || 0), 0);
                const subCorrectQ = activeSimulados.filter(sm => sm.discipline === disc.name).reduce((acc, sm) => acc + (sm.correctAnswers || 0), 0);
                const accuracy = subTotalQ > 0 ? Math.round((subCorrectQ / subTotalQ) * 100) : null;

                const vPct = subTotalEffort > 0 ? Math.round((videos / subTotalEffort) * 100) : 0;
                const pPct = subTotalEffort > 0 ? Math.round((pdfs / subTotalEffort) * 100) : 0;
                const rPct = subTotalEffort > 0 ? Math.round((reviews / subTotalEffort) * 100) : 0;
                const rePct = subTotalEffort > 0 ? Math.round((resumos / subTotalEffort) * 100) : 0;
                const sPct = subTotalEffort > 0 ? Math.round((simulados / subTotalEffort) * 100) : 0;

                return (
                  <div key={disc.id} className="bg-zinc-950/40 p-4 border border-zinc-855 rounded-xl space-y-3 hover:border-zinc-800 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: disc.color }} />
                        <span className="text-sm font-bold text-zinc-200">{disc.name}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">
                          {Math.floor(subTotalMin / 60)}h {subTotalMin % 60}m estudo
                        </span>
                      </div>

                      {accuracy !== null ? (
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-zinc-500 font-mono">Assertividade:</span>
                          <span className={`text-xs font-mono font-bold ${getPercentageColor(accuracy)}`}>
                            {accuracy}%
                          </span>
                        </div>
                      ) : (
                        <span className="text-[10px] text-zinc-500 font-mono italic">Sem questões registradas</span>
                      )}
                    </div>

                    {/* Proportional Segment Line */}
                    {subTotalEffort > 0 ? (
                      <div className="w-full bg-zinc-900 h-2.5 rounded-full flex overflow-hidden">
                        {vPct > 0 && <div className="h-full bg-indigo-500" style={{ width: `${vPct}%` }} title={`Videoaula: ${vPct}%`} />}
                        {pPct > 0 && <div className="h-full bg-green-400" style={{ width: `${pPct}%` }} title={`PDF: ${pPct}%`} />}
                        {rPct > 0 && <div className="h-full bg-pink-500" style={{ width: `${rPct}%` }} title={`Revisão: ${rPct}%`} />}
                        {rePct > 0 && <div className="h-full bg-amber-400" style={{ width: `${rePct}%` }} title={`Resumo: ${rePct}%`} />}
                        {sPct > 0 && <div className="h-full bg-rose-500" style={{ width: `${sPct}%` }} title={`Simulado: ${sPct}%`} />}
                      </div>
                    ) : (
                      <div className="w-full bg-zinc-900 h-2.5 rounded-full text-center text-[9px] text-zinc-600 font-sans flex items-center justify-center">
                        Nenhum registro de estudo nessa disciplina
                      </div>
                    )}

                    {/* Proportional Labels */}
                    {subTotalEffort > 0 && (
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[9px] font-mono text-zinc-500">
                        {vPct > 0 && <span className="flex items-center gap-1">● Videoaulas: {vPct}%</span>}
                        {pPct > 0 && <span className="flex items-center gap-1">● PDF: {pPct}%</span>}
                        {rPct > 0 && <span className="flex items-center gap-1">● Revisão: {rPct}%</span>}
                        {rePct > 0 && <span className="flex items-center gap-1">● Resumo: {rePct}%</span>}
                        {sPct > 0 && <span className="flex items-center gap-1">● Simulado: {sPct}% ({Math.floor(simulados / 60)}h{simulados % 60 > 0 ? `${simulados % 60}m` : simulados === 0 ? '0m' : ''} • {subTotalQ} q)</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
