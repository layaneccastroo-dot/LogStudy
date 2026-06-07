import React, { useState, useEffect, useRef } from 'react';
import { Timer, FileEdit, Milestone, Play, Pause, RotateCcw, Save, MessageSquarePlus, Activity, Award, Plus, Minus, Info, Trash2 } from './Icons';
import { GlobalState, StudyType, StudySession, Discipline } from '../types';
import ModalSalvarEstudo from './ModalSalvarEstudo';
import { supabase } from '../supabaseClient';

interface TempoTrackerProps {
  state: GlobalState;
  onSaveSession: (session: Omit<StudySession, 'id'>) => void;
  onUpdateWeeklyGoal: (hours: number) => void;
  onUpdateDisciplineGoals: (disciplineId: string, weekly: number, monthly: number) => void;
  preselectedDisciplineId?: string;
}

export default function TempoTracker({
  state,
  onSaveSession,
  onUpdateWeeklyGoal,
  onUpdateDisciplineGoals,
  preselectedDisciplineId,
}: TempoTrackerProps) {
  const { disciplines } = state;

  const [activeSubTab, setActiveSubTab] = useState<'cronometro' | 'manual' | 'metas'>('cronometro');

  // CRONOMETRO STATE
  const [timerRunning, setTimerRunning] = useState(false);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [selectedDiscipline, setSelectedDiscipline] = useState(preselectedDisciplineId || disciplines.find(d => d.status === 'Cursando')?.id || disciplines[0]?.id || '');
  const [subtheme, setSubtheme] = useState('');
  const [studyType, setStudyType] = useState<StudyType>('Videoaula');
  const [cronQuestionsTotal, setCronQuestionsTotal] = useState(10);
  const [cronQuestionsCorrect, setCronQuestionsCorrect] = useState(8);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // New configurations for Anti-Fraud of Cronômetro
  const [timerMode, setTimerMode] = useState<'competitivo' | 'foco_total'>('competitivo');
  const [showNetflixAudit, setShowNetflixAudit] = useState(false);
  const [lastAuditedHour, setLastAuditedHour] = useState<number | null>(null);

  const playAudibleBeep = () => {
    try {
      const AudioContextClass = (window.AudioContext || (window as any).webkitAudioContext);
      if (!AudioContextClass) return;
      const audioCtx = new AudioContextClass();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(880, audioCtx.currentTime); // A5 pitch

      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1.2);

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + 1.2);
    } catch (e) {
      console.warn('Audio check delayed:', e);
    }
  };

  // MANUALLY STATE
  const [manualHours, setManualHours] = useState(1);
  const [manualMinutes, setManualMinutes] = useState(0);
  const [manualDate, setManualDate] = useState(new Date().toISOString().substring(0, 10));
  const [manualDiscipline, setManualDiscipline] = useState(preselectedDisciplineId || disciplines.find(d => d.status === 'Cursando')?.id || disciplines[0]?.id || '');
  const [manualSubtheme, setManualSubtheme] = useState('');
  const [manualStudyType, setManualStudyType] = useState<StudyType>('Videoaula');
  const [logQuestions, setLogQuestions] = useState(false);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [correctQuestions, setCorrectQuestions] = useState(8);
  const [manualTempoQuestoes, setManualTempoQuestoes] = useState(0);

  // METAS/GOALS PERSISTED IN SUPABASE WITH STATE BACKUP
  const [formDisciplineId, setFormDisciplineId] = useState(disciplines.filter(d => d.status === 'Cursando')[0]?.id || disciplines[0]?.id || '');
  const [formWeeklyGoal, setFormWeeklyGoal] = useState<number>(4);
  const [goalsRecord, setGoalsRecord] = useState<Record<string, { weekly: number; monthly: number }>>({});
  const [loadingMetas, setLoadingMetas] = useState(false);

  // Sync active metas from Supabase on load/disciplines changes
  useEffect(() => {
    const fetchMetasReal = async () => {
      setLoadingMetas(true);
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('disciplines')
          .select('id, weekly_goal_hours, monthly_goal_hours')
          .eq('profile_id', user.id);

        if (error) throw error;

        if (data) {
          const record: Record<string, { weekly: number; monthly: number }> = {};
          data.forEach((item: any) => {
            record[String(item.id)] = {
              weekly: Number(item.weekly_goal_hours || 0),
              monthly: Number(item.monthly_goal_hours || 0)
            };
          });
          setGoalsRecord(record);
          localStorage.setItem(`logstudy_metas_${user.id}`, JSON.stringify(record));
        }
      } catch (err) {
        console.warn('Erro ao sincronizar metas do Supabase, tentando local storage:', err);
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const cached = localStorage.getItem(`logstudy_metas_${user.id}`);
            if (cached) {
              setGoalsRecord(JSON.parse(cached));
            }
          }
        } catch (e) {
          console.error(e);
        }
      } finally {
        setLoadingMetas(false);
      }
    };

    fetchMetasReal();
  }, [disciplines]);

  // Synchronize goals record with state to show persistent values
  const mergedDisciplines = disciplines.map(d => {
    const dbGoal = goalsRecord[d.id];
    return {
      ...d,
      weeklyGoalHours: dbGoal ? dbGoal.weekly : (d.weeklyGoalHours || 4)
    };
  });

  useEffect(() => {
    if (!formDisciplineId && mergedDisciplines.length > 0) {
      const active = mergedDisciplines.filter(d => d.status === 'Cursando');
      setFormDisciplineId(active[0]?.id || mergedDisciplines[0]?.id || '');
    }
  }, [mergedDisciplines, formDisciplineId]);

  // SYNC PRESELECTED SUBJECT
  useEffect(() => {
    if (preselectedDisciplineId) {
      setSelectedDiscipline(preselectedDisciplineId);
      setManualDiscipline(preselectedDisciplineId);
    }
  }, [preselectedDisciplineId]);

  // CRONOMETRO SYSTEM EFFECT
  useEffect(() => {
    if (timerRunning) {
      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerRunning]);

  // Periodic audit checker for Modo Competitivo (Modo Netflix at 1h, 3h, 5h)
  useEffect(() => {
    if (timerRunning && timerMode === 'competitivo') {
      // 1 hour = 3600s, 3 hours = 10800s, 5 hours = 18000s
      if ((secondsElapsed === 3600 || secondsElapsed === 10800 || secondsElapsed === 18000)) {
        const exactHours = Math.round(secondsElapsed / 3600);
        if (lastAuditedHour !== exactHours) {
          setLastAuditedHour(exactHours);
          setTimerRunning(false); // Pause stopwatch
          setShowNetflixAudit(true);
          playAudibleBeep();
        }
      }
    }
  }, [secondsElapsed, timerRunning, timerMode, lastAuditedHour]);

  // Lock manualDate strictly to today's date upon active subtab changes
  useEffect(() => {
    const today = new Date().toISOString().substring(0, 10);
    setManualDate(today);
  }, [activeSubTab]);

  // Format Helper for Digital Clock Display
  const formatTime = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    return {
      hours: hrs.toString().padStart(2, '0'),
      minutes: mins.toString().padStart(2, '0'),
      seconds: secs.toString().padStart(2, '0'),
    };
  };

  const { hours, minutes, seconds } = formatTime(secondsElapsed);

  // Formatting Helper for exhibit histories (Criterion 3: 130 min -> 2h 10min)
  const formatStudyTime = (minutesCount: number) => {
    const hrs = Math.floor(minutesCount / 60);
    const mins = minutesCount % 60;
    if (hrs > 0) {
      return mins > 0 ? `${hrs}h ${mins}min` : `${hrs}h`;
    }
    return `${minutesCount}min`;
  };

  // Save Chronometer or manual Log Popup State
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [modalTotalMinutos, setModalTotalMinutos] = useState(0);

  // Target Parameters for pending study session
  const [modalDisciplineId, setModalDisciplineId] = useState('');
  const [modalSubtheme, setModalSubtheme] = useState('');
  const [modalStudyType, setModalStudyType] = useState<StudyType>('Videoaula');
  const [modalDate, setModalDate] = useState('');
  const [modalIsManual, setModalIsManual] = useState(false);

  const handleStartPause = () => {
    setTimerRunning(!timerRunning);
  };

  const handleReset = () => {
    setTimerRunning(false);
    setSecondsElapsed(0);
  };

  const handleCronometroSubmit = () => {
    const durationMin = Math.max(1, Math.round(secondsElapsed / 60));
    setModalTotalMinutos(durationMin);
    setModalDisciplineId(selectedDiscipline);
    setModalSubtheme(subtheme || (studyType === 'Simulado' ? 'Sessão de Simulado' : 'Sessão por Cronômetro'));
    setModalStudyType(studyType);
    setModalDate(new Date().toISOString().substring(0, 10));
    setModalIsManual(false);

    setShowSaveModal(true);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const durationMin = manualHours * 60 + manualMinutes;
    if (durationMin <= 0) {
      alert('Selecione uma duração válida.');
      return;
    }

    setModalTotalMinutos(durationMin);
    setModalDisciplineId(manualDiscipline);
    setModalSubtheme(manualSubtheme || (manualStudyType === 'Simulado' ? 'Sessão de Simulado' : 'Sessão Manual'));
    setModalStudyType(manualStudyType);
    setModalDate(manualDate);
    setModalIsManual(true);

    setShowSaveModal(true);
  };

  // Keep local memory graph updated in parent dynamically without duplicate insert block
  const onSaveLocalSession = (theoryMin: number, practiceMin: number, totalQ: number, correctQ: number) => {
    // 1. SALVA O TEMPO LÍQUIDO DA METODOLOGIA (se houver)
    if (theoryMin > 0) {
      onSaveSession({
        disciplineId: modalDisciplineId,
        subtheme: modalSubtheme,
        durationMin: theoryMin,
        date: modalDate,
        type: modalStudyType,
        hadQuestions: false,
        questionsTotal: 0,
        questionsCorrect: 0,
        tempo_total: modalTotalMinutos,
        tempo_questoes: practiceMin,
        materia_id: modalDisciplineId,
      });
    }

    // 2. SALVA O TEMPO LÍQUIDO DO SIMULADO (se houver tempo puramente dedicado)
    if (practiceMin > 0) {
      onSaveSession({
        disciplineId: modalDisciplineId,
        subtheme: modalSubtheme.includes('Simulado') ? modalSubtheme : `${modalSubtheme} (Questões)`,
        durationMin: practiceMin,
        date: modalDate,
        type: 'Simulado', // Categoria simulado para classificar no gráfico
        hadQuestions: true,
        questionsTotal: totalQ,
        questionsCorrect: correctQ,
        tempo_total: modalTotalMinutos,
        tempo_questoes: practiceMin,
        materia_id: modalDisciplineId,
      });
    }

    // Limpa parâmetros conforme fluxo de origem
    if (!modalIsManual) {
      setSecondsElapsed(0);
      setTimerRunning(false);
      setSubtheme('');
    } else {
      setManualSubtheme('');
      setManualHours(1);
      setManualMinutes(0);
      setLogQuestions(false);
    }
  };

  // Persists Goals to Supabase (tabela disciplines com fallback local)
  const handleSaveMetas = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formDisciplineId) {
      alert('Selecione uma matéria cadastrada para definir a meta.');
      return;
    }
    if (formWeeklyGoal <= 0) {
      alert('Por favor, informe uma meta válida em horas (maior que zero).');
      return;
    }

    setLoadingMetas(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        alert('Usuário não autenticado.');
        setLoadingMetas(false);
        return;
      }

      const discObj = disciplines.find(d => d.id === formDisciplineId);
      const name = discObj ? discObj.name : 'Matéria';
      const color = discObj ? discObj.color : '#39FF14';

      // Updates 'disciplines' table in Supabase
      const { error } = await supabase
        .from('disciplines')
        .upsert({
          id: formDisciplineId,
          profile_id: user.id,
          name: name,
          color: color,
          weekly_goal_hours: formWeeklyGoal,
          monthly_goal_hours: formWeeklyGoal * 4,
          status: discObj?.status || 'Cursando'
        });

      if (error) throw error;

      // Update parent hooks
      onUpdateDisciplineGoals(formDisciplineId, formWeeklyGoal, formWeeklyGoal * 4);

      // Local state and cache synchronization
      const updatedGoals = {
        ...goalsRecord,
        [formDisciplineId]: { weekly: formWeeklyGoal, monthly: formWeeklyGoal * 4 }
      };
      setGoalsRecord(updatedGoals);
      localStorage.setItem(`logstudy_metas_${user.id}`, JSON.stringify(updatedGoals));

      alert('Meta semanal salva e sincronizada com sucesso no Supabase!');
    } catch (err: any) {
      console.error('Erro ao salvar meta no Supabase:', err.message || err);
      alert('Sua meta foi salva temporariamente de forma local devido a limites de conexão offline.');
      onUpdateDisciplineGoals(formDisciplineId, formWeeklyGoal, formWeeklyGoal * 4);
    } finally {
      setLoadingMetas(false);
    }
  };

  const handleEliminarMeta = async (discId: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('disciplines')
          .update({
            weekly_goal_hours: 0,
            monthly_goal_hours: 0
          })
          .eq('id', discId)
          .eq('profile_id', user.id);

        if (error) throw error;

        // Update parent hooks
        onUpdateDisciplineGoals(discId, 0, 0);

        // State update
        const updatedGoals = { ...goalsRecord };
        delete updatedGoals[discId];
        setGoalsRecord(updatedGoals);
        localStorage.setItem(`logstudy_metas_${user.id}`, JSON.stringify(updatedGoals));

        alert('Meta removida com sucesso!');
      }
    } catch (err: any) {
      console.error('Erro ao excluir meta no Supabase:', err.message || err);
      onUpdateDisciplineGoals(discId, 0, 0);
    }
  };

  const activeGoalsCount = mergedDisciplines.filter(d => d.weeklyGoalHours > 0 && d.status === 'Cursando').length;

  return (
    <div className="space-y-6 pb-28 min-h-[500px] animate-in fade-in duration-300">
      {/* Dynamic Selector Header */}
      <div className="flex border-b border-zinc-800 p-1 bg-zinc-950/60 rounded-xl max-w-md mx-auto">
        <button
          onClick={() => setActiveSubTab('cronometro')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'cronometro'
              ? 'bg-zinc-900 border border-zinc-750 text-emerald-400 font-extrabold'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Timer className="h-4 w-4" />
          Cronômetro
        </button>
        <button
          onClick={() => setActiveSubTab('manual')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'manual'
              ? 'bg-zinc-900 border border-zinc-750 text-indigo-400 font-extrabold'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <FileEdit className="h-4 w-4" />
          Registro Manual
        </button>
        <button
          onClick={() => setActiveSubTab('metas')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'metas'
              ? 'bg-zinc-900 border border-zinc-750 text-pink-400 font-extrabold'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <Milestone className="h-4 w-4" />
          Metas {activeGoalsCount > 0 && <span className="text-[9px] bg-pink-500/10 text-pink-400 border border-pink-400/20 px-1.5 rounded-full">{activeGoalsCount}</span>}
        </button>
      </div>

      {/* SUBTAB 1: TIMER STOPWATCH */}
      {activeSubTab === 'cronometro' && (
        <div className="max-w-xl mx-auto space-y-6">
          {/* DIGITAL GLOW DISPLAY */}
          <div className="bg-radial from-zinc-900 via-zinc-950 to-zinc-950 border border-zinc-850 py-10 rounded-2xl text-center relative shadow-inner overflow-hidden flex flex-col items-center">
            {/* Ambient Background Grid Elements */}
            <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-emerald-500/5 to-transparent blur-xl pointer-events-none" />

            <span className="text-zinc-500 uppercase text-[10px] tracking-widest font-mono mb-2">
              Sessão de Estudo em Andamento
            </span>

            <div className="text-5xl sm:text-6xl font-extrabold font-mono text-white tracking-widest drop-shadow-[0_0_15px_rgba(52,211,153,0.15)] flex justify-center py-4 my-1 select-none">
              <span>{hours}</span>
              <span className="mx-2 text-emerald-500 animate-pulse">:</span>
              <span>{minutes}</span>
              <span className="mx-2 text-emerald-500 animate-pulse">:</span>
              <span>{seconds}</span>
            </div>

            {/* CONTROLS */}
            <div className="flex items-center gap-4 mt-4 relative z-10">
              <button
                onClick={handleReset}
                disabled={secondsElapsed === 0}
                className="p-3 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-400 hover:text-white rounded-full transition-all cursor-pointer border border-zinc-800 flex items-center justify-center"
                title="Zerar Cronômetro"
              >
                <RotateCcw className="h-4.5 w-4.5" />
              </button>

              <button
                onClick={handleStartPause}
                className={`px-8 py-3.5 rounded-full font-bold text-sm tracking-wide transition-all duration-300 scale-102 flex items-center gap-2 cursor-pointer shadow-lg ${
                  timerRunning
                    ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-amber-500/10'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/15'
                }`}
              >
                {timerRunning ? (
                  <>
                    <Pause className="h-4.5 w-4.5 fill-black" />
                    Pausar Sessão
                  </>
                ) : (
                  <>
                    <Play className="h-4.5 w-4.5 fill-black" />
                    Iniciar Cronômetro
                  </>
                )}
              </button>

              <button
                onClick={handleCronometroSubmit}
                disabled={secondsElapsed < 10 && !timerRunning}
                className="p-3 bg-zinc-900 border border-zinc-800 hover:border-emerald-500/30 text-emerald-400 hover:text-emerald-300 disabled:opacity-40 disabled:border-zinc-800 disabled:text-zinc-650 rounded-full transition-all cursor-pointer flex items-center justify-center"
                title="Salvar Sessão"
              >
                <Save className="h-4.5 w-4.5" />
              </button>
            </div>
            {secondsElapsed < 60 && secondsElapsed > 0 && (
              <span className="text-[10px] text-zinc-500 block mt-2 font-mono">
                Mínimo de 1 minuto para salvar no log de sessões
              </span>
            )}
          </div>

          {/* PARAMETERS CONFIGURATION */}
          <div className="bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono mb-2">
              Configurações do Estudo Atual
            </h4>

            {/* SELETOR DE MODO DE ESTUDO (ANTI-FRAUDE E GAMIFICAÇÃO COGNITIVA) */}
            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs text-zinc-400 font-bold uppercase tracking-wider">Modo de Cronometragem</label>
                <span className={`text-[9px] font-black font-semi border uppercase tracking-wider px-2 py-0.5 rounded font-mono ${
                  timerMode === 'competitivo'
                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    : 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20'
                }`}>
                  {timerMode === 'competitivo' ? '🔓 Amplo e Competitivo' : '🔒 Foco Puro / Privado'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 p-1 bg-zinc-900/80 rounded-lg border border-zinc-800">
                <button
                  type="button"
                  disabled={timerRunning}
                  onClick={() => setTimerMode('competitivo')}
                  className={`py-2 text-xs font-bold rounded cursor-pointer transition-all flex flex-col items-center justify-center gap-0.5 ${
                    timerMode === 'competitivo'
                      ? 'bg-amber-550/15 border border-amber-500/25 text-amber-400'
                      : 'text-zinc-500 hover:text-zinc-400 border border-transparent'
                  }`}
                >
                  <span className="font-extrabold flex items-center gap-1">🏆 Competitivo</span>
                  <span className="text-[8px] opacity-75 font-mono">Controle Netflix Ativo</span>
                </button>
                <button
                  type="button"
                  disabled={timerRunning}
                  onClick={() => setTimerMode('foco_total')}
                  className={`py-2 text-xs font-bold rounded cursor-pointer transition-all flex flex-col items-center justify-center gap-0.5 ${
                    timerMode === 'foco_total'
                      ? 'bg-indigo-550/15 border border-indigo-500/25 text-indigo-400'
                      : 'text-zinc-500 hover:text-zinc-400 border border-transparent'
                  }`}
                >
                  <span className="font-extrabold flex items-center gap-1">🤫 Foco Total</span>
                  <span className="text-[8px] opacity-75 font-mono">Silencioso Antifraude</span>
                </button>
              </div>

              <p className="text-[10px] text-zinc-500 font-mono mt-1 leading-normal">
                {timerMode === 'competitivo'
                  ? '• Competitivo: Inclui som de auditoria espaçada no tempo (1h, 3h, 5h). Conta para ambos os rankings (Horas e Ofensiva).'
                  : '• Foco Total: Silencioso, sem alertas. Valida sua Ofensiva Anual normalmente (pelo esforço), mas NÃO acumula horas no Ranking de Horas por segurança antimanipulação.'}
              </p>
            </div>

            {/* Disciplina dropdown */}
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Disciplina</label>
              <select
                value={selectedDiscipline}
                onChange={(e) => setSelectedDiscipline(e.target.value)}
                disabled={timerRunning}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500 font-sans cursor-pointer"
              >
                {disciplines.filter(d => d.status === 'Cursando').map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Subtema Input */}
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Subtema / Conteúdo estudado</label>
              <input
                type="text"
                value={subtheme}
                onChange={(e) => setSubtheme(e.target.value)}
                placeholder="Ex: Anatomia Cardíaca, Sistema de Condução"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* CONDICIONAL DE SIMULADO (GATILHO DE INTERFACE) */}
            {studyType === 'Simulado' && (
              <div className="bg-zinc-950/60 border border-[#39FF14]/25 p-4 rounded-xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
                <div className="text-[11px] font-mono text-[#39FF14] font-bold uppercase tracking-wide flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-[#39FF14] animate-pulse" />
                  <span>Mini-Formulário de Desempenho (Simulado)</span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1.5 font-medium">Total de Questões</label>
                    <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl py-1 px-1.5">
                      <button
                        type="button"
                        onClick={() => setCronQuestionsTotal(Math.max(1, cronQuestionsTotal - 1))}
                        className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-mono font-bold text-zinc-200">{cronQuestionsTotal}</span>
                      <button
                        type="button"
                        onClick={() => setCronQuestionsTotal(cronQuestionsTotal + 1)}
                        className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1.5 font-medium">Acertos</label>
                    <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl py-1 px-1.5">
                      <button
                        type="button"
                        onClick={() => setCronQuestionsCorrect(Math.max(0, cronQuestionsCorrect - 1))}
                        className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-xs font-mono font-bold text-[#39FF14]">{cronQuestionsCorrect}</span>
                      <button
                        type="button"
                        onClick={() => setCronQuestionsCorrect(Math.min(cronQuestionsTotal, cronQuestionsCorrect + 1))}
                        className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Assertividade Indicator */}
                {cronQuestionsTotal > 0 && (
                  <div className="flex items-center justify-between pt-1.5 border-t border-zinc-850/60 font-mono text-[10px]">
                    <span className="text-zinc-500">Aproveitamento Real:</span>
                    {(() => {
                      const pct = Math.round((cronQuestionsCorrect / cronQuestionsTotal) * 100);
                      const isHigh = pct >= 80;
                      return (
                        <span className={`font-extrabold px-2.5 py-0.5 rounded border transition-all ${
                          isHigh
                            ? 'text-[#39FF14] bg-[#39FF14]/10 border-[#39FF14]/35 shadow-[0_0_10px_rgba(57,255,20,0.15)]'
                            : 'text-zinc-400 bg-zinc-950/80 border-zinc-800'
                        }`}>
                          Assertividade: {pct}%
                        </span>
                      );
                    })()}
                  </div>
                )}
                
                <div className="text-[10px] text-zinc-500 font-sans italic flex items-center gap-1">
                  <Info className="h-3.5 w-3.5 text-[#39FF14] shrink-0" />
                  <span>Conexão ativa: Resultados alimentam diretamente os históricos na nuvem.</span>
                </div>
              </div>
            )}

            {/* Tipo de Estudo Grid Checkbox */}
            <div>
              <label className="block text-xs text-zinc-400 mb-2.5 font-medium">Metodologia de Estudo</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Videoaula', 'Leitura PDF', 'Resumo', 'Revisão'] as StudyType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setStudyType(type)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      studyType === type
                        ? 'bg-[#39FF14]/10 border-[#39FF14] text-[#39FF14] shadow-[0_0_8px_rgba(57,255,20,0.08)]'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-250'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: MANUAL LOG ENTRY */}
      {activeSubTab === 'manual' && (
        <form onSubmit={handleManualSubmit} className="max-w-xl mx-auto bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl space-y-5">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="text-zinc-400 h-4.5 w-4.5" />
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
              Registrar Estudo Manualmente
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1 font-medium">Disciplina</label>
              <select
                value={manualDiscipline}
                onChange={(e) => setManualDiscipline(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                {disciplines.filter(d => d.status === 'Cursando').map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1 font-medium">Subtema / Conteúdo estudado</label>
              <input
                type="text"
                value={manualSubtheme}
                onChange={(e) => setManualSubtheme(e.target.value)}
                placeholder="Ex: Farmacodinâmica, Interações de receptores"
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* CONDICIONAL DE SIMULADO (GATILHO DE INTERFACE) */}
          {manualStudyType === 'Simulado' && (
            <div className="bg-zinc-950/60 border border-[#39FF14]/25 p-4 rounded-xl space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
              <div className="text-[11px] font-mono text-[#39FF14] font-bold uppercase tracking-wide flex items-center gap-1.5">
                <Award className="h-4 w-4 text-[#39FF14] animate-pulse" />
                <span>Mini-Formulário de Desempenho (Simulado)</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1.5 font-medium">Total de Questões</label>
                  <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl py-1 px-1.5">
                    <button
                      type="button"
                      onClick={() => setTotalQuestions(Math.max(1, totalQuestions - 1))}
                      className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-mono font-bold text-zinc-200">{totalQuestions}</span>
                    <button
                      type="button"
                      onClick={() => setTotalQuestions(totalQuestions + 1)}
                      className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1.5 font-medium">Acertos</label>
                  <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-xl py-1 px-1.5">
                    <button
                      type="button"
                      onClick={() => setCorrectQuestions(Math.max(0, correctQuestions - 1))}
                      className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-mono font-bold text-[#39FF14]">{correctQuestions}</span>
                    <button
                      type="button"
                      onClick={() => setCorrectQuestions(Math.min(totalQuestions, correctQuestions + 1))}
                      className="p-1 px-2 text-zinc-500 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Assertividade Indicator */}
              {totalQuestions > 0 && (
                <div className="flex items-center justify-between pt-1.5 border-t border-zinc-850/60 font-mono text-[10px]">
                  <span className="text-zinc-500">Aproveitamento Real:</span>
                  {(() => {
                    const pct = Math.round((correctQuestions / totalQuestions) * 100);
                    const isHigh = pct >= 80;
                    return (
                      <span className={`font-extrabold px-2.5 py-0.5 rounded border transition-all ${
                        isHigh
                          ? 'text-[#39FF14] bg-[#39FF14]/10 border-[#39FF14]/35 shadow-[0_0_10px_rgba(57,255,20,0.15)]'
                          : 'text-zinc-400 bg-zinc-950/80 border-zinc-800'
                      }`}>
                        Assertividade: {pct}%
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1 font-medium">Horas de Estudo</label>
              <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setManualHours(Math.max(0, manualHours - 1))}
                  className="px-3 py-2 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  value={manualHours}
                  onChange={(e) => setManualHours(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full bg-transparent border-0 text-center text-sm font-mono text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setManualHours(manualHours + 1)}
                  className="px-3 py-2 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1 font-medium">Minutos de Estudo</label>
              <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => setManualMinutes(Math.max(0, manualMinutes - 5))}
                  className="px-3 py-2 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  value={manualMinutes}
                  onChange={(e) => setManualMinutes(Math.min(59, Math.max(0, parseInt(e.target.value) || 0)))}
                  className="w-full bg-transparent border-0 text-center text-sm font-mono text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setManualMinutes(Math.min(59, manualMinutes + 5))}
                  className="px-3 py-2 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-zinc-400 font-medium">Data do Estudo</label>
                <span className="text-[9px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded font-mono font-black flex items-center gap-1 shrink-0">
                  🔒 DATA REGISTRO FIXA
                </span>
              </div>
              <input
                type="date"
                value={manualDate}
                disabled
                className="w-full bg-zinc-950/70 border border-zinc-850 rounded-xl px-4 py-3 text-xs font-mono text-zinc-500 cursor-not-allowed opacity-80"
              />
              <p className="text-[10px] text-zinc-550 font-mono mt-1">
                • Anti-Fraude: Para manter o ranking íntegro e prevenir registros retroativos fictícios, o calendário manual é travado no dia de hoje.
              </p>
            </div>
          </div>

          <div>
              <label className="block text-xs text-zinc-400 mb-2 font-medium">Metodologia de Estudo</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['Videoaula', 'Leitura PDF', 'Resumo', 'Revisão'] as StudyType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setManualStudyType(type)}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                      manualStudyType === type
                        ? 'bg-indigo-500/10 border-indigo-500 text-indigo-400 shadow-[0_0_8px_rgba(99,102,241,0.08)]'
                        : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
          </div>

          {/* QUESTIONS LOGGER SYSTEM BLOCK */}
          {manualStudyType !== 'Simulado' && (
            <div className="border-t border-zinc-800 pt-4 mt-2">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-zinc-250 flex items-center gap-1.5 font-sans">
                  <Award className="h-4.5 w-4.5 text-indigo-400 animate-pulse" />
                  Dediquei parte deste tempo para Simulado/Questões
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = !logQuestions;
                    setLogQuestions(nextVal);
                    if (nextVal && manualTempoQuestoes === 0) {
                      setManualTempoQuestoes(Math.round((manualHours * 60 + manualMinutes) / 2));
                    }
                  }}
                  className={`text-[11px] font-mono px-3 py-1 rounded-md border cursor-pointer select-none transition-all ${
                    logQuestions
                      ? 'bg-indigo-500/15 border-indigo-500 text-indigo-400 font-bold'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {logQuestions ? 'Ativado' : 'Desativado'}
                </button>
              </div>

              {logQuestions && (
                <div className="bg-zinc-950/40 border border-zinc-850 p-4 rounded-xl space-y-4 animate-in fade-in duration-200">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1 font-medium">
                      Quantos minutos desse tempo total foram para o simulado?
                    </label>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg max-w-[200px]">
                      <button
                        type="button"
                        onClick={() => setManualTempoQuestoes(Math.max(0, manualTempoQuestoes - 5))}
                        className="px-3 py-1.5 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        value={manualTempoQuestoes}
                        onChange={(e) => {
                          const totalMin = manualHours * 60 + manualMinutes;
                          setManualTempoQuestoes(Math.min(totalMin, Math.max(0, parseInt(e.target.value) || 0)));
                        }}
                        className="w-full bg-transparent border-0 text-center text-xs font-mono text-zinc-200 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const totalMin = manualHours * 60 + manualMinutes;
                          setManualTempoQuestoes(Math.min(totalMin, manualTempoQuestoes + 5));
                        }}
                        className="px-3 py-1.5 text-zinc-505 hover:text-zinc-300 font-bold cursor-pointer"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <p className="text-[10px] text-zinc-500 mt-1 font-mono">
                      Tempo restante para a metodologia ({manualStudyType}): {(manualHours * 60 + manualMinutes) - manualTempoQuestoes} min.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-1 font-mono">Questões Totais</label>
                      <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setTotalQuestions(Math.max(1, totalQuestions - 1))}
                          className="px-2.5 py-1.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          value={totalQuestions}
                          onChange={(e) => setTotalQuestions(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full bg-transparent border-0 text-center text-xs font-mono text-zinc-200 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setTotalQuestions(totalQuestions + 1)}
                          className="px-2.5 py-1.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-zinc-500 mb-1 font-mono">Respostas Corretas</label>
                      <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg">
                        <button
                          type="button"
                          onClick={() => setCorrectQuestions(Math.max(0, correctQuestions - 1))}
                          className="px-2.5 py-1.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <input
                          type="number"
                          value={correctQuestions}
                          onChange={(e) => setCorrectQuestions(Math.min(totalQuestions, Math.max(0, parseInt(e.target.value) || 0)))}
                          className="w-full bg-transparent border-0 text-center text-xs font-mono text-zinc-200 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setCorrectQuestions(Math.min(totalQuestions, correctQuestions + 1))}
                          className="px-2.5 py-1.5 text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-indigo-500 hover:bg-indigo-400 text-black font-extrabold text-xs py-3.5 rounded-xl transition-all shadow-lg shadow-indigo-500/10 cursor-pointer flex items-center justify-center gap-2 mt-4"
          >
            <Save className="h-4 w-4" />
            Salvar Registro de Estudo
          </button>
        </form>
      )}

      {/* SUBTAB 3: GOALS AND SETTINGS */}
      {activeSubTab === 'metas' && (
        <div id="secao-metas-gerenciador" className="max-w-xl mx-auto space-y-6">
          {/* DEFINIR META FORM */}
          <form id="form-definir-meta" onSubmit={handleSaveMetas} className="bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl space-y-4">
            <div className="flex items-center gap-2 justify-between">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
                Definir Nova Meta Semanal
              </h4>
              <span className="text-[10px] text-[#39FF14] bg-[#39FF14]/5 px-2.5 py-0.5 rounded-full border border-[#39FF14]/15 font-mono">
                Banco Real
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-350 mb-1.5 font-sans">
                  Selecione a Matéria
                </label>
                <select
                  id="select-materia-meta"
                  value={formDisciplineId}
                  onChange={(e) => setFormDisciplineId(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 text-zinc-200 rounded-xl px-3 py-2.5 text-xs font-sans focus:outline-none focus:border-pink-500/50 cursor-pointer"
                  required
                >
                  <option value="" disabled>Escolha uma matéria...</option>
                  {disciplines.map((disc) => (
                    <option key={disc.id} value={disc.id}>
                      {disc.name} {disc.status === 'Aprovada' ? '(Aprovada)' : ''}
                    </option>
                  ))}
                </select>
                {disciplines.length === 0 && (
                  <p className="text-[10px] text-zinc-500 mt-1">Nenhuma matéria registrada. Cadastre primeiro.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-350 mb-1.5 font-sans">
                  Meta Semanal (Horas)
                </label>
                <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setFormWeeklyGoal(Math.max(1, formWeeklyGoal - 1))}
                    className="px-3.5 py-2.5 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <input
                    id="input-horas-meta"
                    type="number"
                    value={formWeeklyGoal}
                    onChange={(e) => setFormWeeklyGoal(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-full bg-transparent border-0 text-center text-xs font-mono text-zinc-200 focus:outline-none"
                    min="1"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setFormWeeklyGoal(formWeeklyGoal + 1)}
                    className="px-3.5 py-2.5 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <button
              id="submit-salvar-meta"
              type="submit"
              disabled={loadingMetas}
              className="w-full bg-pink-500 hover:bg-pink-400 disabled:opacity-50 text-black font-extrabold text-xs py-3 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 mt-2 shadow-lg shadow-pink-500/10"
            >
              <Save className="h-4 w-4" />
              {loadingMetas ? 'Salvando no Supabase...' : 'Salvar Meta Semanal'}
            </button>
          </form>

          {/* LIST OF ACTIVE GOALS */}
          <div className="bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl space-y-4">
            <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
              Metas Ativas
            </h4>

            {activeGoalsCount === 0 ? (
              <div id="sem-metas-ativas" className="text-center py-8 border border-zinc-800 border-dashed rounded-xl bg-black/30">
                <p className="text-zinc-500 text-xs font-sans max-w-xs mx-auto">
                  Nenhuma meta semanal configurada no momento. Use o formulário acima para registrar no banco.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {mergedDisciplines
                  .filter(d => d.weeklyGoalHours > 0 && d.status === 'Cursando')
                  .map((disc) => (
                    <div
                      key={disc.id}
                      id={`card-meta-ativa-${disc.id}`}
                      className="bg-zinc-950/60 border border-zinc-850 p-4 rounded-xl flex items-center justify-between gap-4 hover:border-zinc-800 transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: disc.color }} />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-zinc-200 truncate font-sans">{disc.name}</span>
                          <span className="block text-[10px] text-zinc-500 font-mono mt-0.5">
                            Meta: {disc.weeklyGoalHours}h semanais
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleEliminarMeta(disc.id)}
                        className="p-2 bg-red-950/20 hover:bg-red-950/60 text-red-400 hover:text-red-300 border border-red-900/30 hover:border-red-500/40 rounded-lg transition-all shrink-0 cursor-pointer active:scale-95 flex items-center justify-center"
                        title="Eliminar Meta"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CORE DISPLAY HISTORICAL SESSIONS FEED (Solving Criterion 3 flawlessly) */}
      <div className="max-w-xl mx-auto">
        <div className="bg-zinc-900/40 border border-zinc-850 p-6 rounded-2xl space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="text-emerald-400 h-4 w-4 animate-pulse" />
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
                Atividades de Estudo Recentes (Histórico)
              </h4>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono">
              Total: {state.sessions.length}
            </span>
          </div>

          {state.sessions.length === 0 ? (
            <div className="text-center py-8 border border-zinc-800 border-dashed rounded-xl bg-black/10">
              <p className="text-zinc-500 text-xs font-sans max-w-sm mx-auto">
                Nenhuma atividade foi encontrada nos registros. Seus estudos cronometrados ou manuais aparecerão aqui formatados em horas líquidos.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
              {[...state.sessions].slice(-5).reverse().map((sess) => {
                const disciplineObj = disciplines.find(d => d.id === sess.disciplineId);
                const disciplineName = disciplineObj ? disciplineObj.name : 'Geral';
                const disciplineColor = disciplineObj ? disciplineObj.color : '#39FF14';

                return (
                  <div
                    key={sess.id}
                    className="bg-zinc-950/60 border border-zinc-900 hover:border-zinc-850 p-3.5 rounded-xl flex items-center justify-between gap-4 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: disciplineColor }} />
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-zinc-200 truncate font-sans">
                          {sess.subtheme || `${sess.type} de ${disciplineName}`}
                        </span>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[9px] bg-zinc-900 text-zinc-400 px-1.5 py-0.5 rounded border border-zinc-800 font-mono">
                            {sess.type}
                          </span>
                          <span className="text-[10px] text-zinc-500 font-mono">
                            {sess.date}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <span className="text-xs font-mono font-extrabold text-[#39FF14] bg-[#39FF14]/5 pl-2.5 pr-2.5 py-1 rounded border border-[#39FF14]/10 shadow-[0_0_8px_rgba(57,255,20,0.05)]">
                        {formatStudyTime(sess.durationMin)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* CHRONOMETER SAVE MODAL POPUP (SMART TIME-SPLITTING CONFIRMATION) */}
      {showSaveModal && (
        <ModalSalvarEstudo
          tempoInseridoMinutos={modalTotalMinutos}
          materiaId={modalDisciplineId}
          subtema={modalSubtheme}
          metodologiaAtiva={modalStudyType}
          onClose={() => setShowSaveModal(false)}
          onSaveLocalSession={onSaveLocalSession}
          initialFezQuestoes={modalIsManual ? logQuestions : false}
          initialTotalQ={modalIsManual && logQuestions ? totalQuestions : undefined}
          initialCorrectQ={modalIsManual && logQuestions ? correctQuestions : undefined}
          initialTempoQuestoes={modalIsManual && logQuestions ? manualTempoQuestoes : undefined}
          isManual={modalIsManual}
          timerMode={timerMode}
        />
      )}

      {/* NETFLIX SYSTEM PRESENCE VERIFICATION POPUP */}
      {showNetflixAudit && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-amber-500/40 p-7 rounded-2xl max-w-sm text-center space-y-4 shadow-[0_0_60px_rgba(245,158,11,0.2)] animate-in scale-in duration-200">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/10 text-amber-400 mb-1">
              <Timer className="h-6 w-6 animate-pulse" />
            </div>
            <h3 className="text-base font-extrabold text-white font-sans">
              ⚠️ Verificação de Foco Ativo! (Anti-Fraude)
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed font-sans">
              Você atingiu <span className="text-amber-400 font-extrabold font-mono">{lastAuditedHour} hora(s)</span> de estudo contínuo no **Modo Competitivo**.
            </p>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              O cronômetro foi congelado preventivamente por segurança. Clique no botão de reflexo abaixo para continuar registrando seu tempo!
            </p>
            <button
              onClick={() => {
                setShowNetflixAudit(false);
                setTimerRunning(true); // resume
                playAudibleBeep();
              }}
              className="w-full bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs py-3 rounded-xl transition-all duration-155 cursor-pointer shadow-lg shadow-amber-500/10 uppercase tracking-widest"
            >
              🙋 Estou Presente, Continuar!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
