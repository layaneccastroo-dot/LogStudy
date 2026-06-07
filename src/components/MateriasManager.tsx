import React, { useState, useEffect } from 'react';
import { BookOpen, RefreshCw, Plus, Trash2, CheckSquare, Square, ChevronDown, ChevronUp, Save, CheckCircle2, ListPlus } from './Icons';
import { GlobalState, Discipline, Topic } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface MateriasManagerProps {
  state: GlobalState;
  onAddDiscipline: (disc: Omit<Discipline, 'topics'>) => void;
  onDeleteDiscipline: (id: string) => void;
  onAddTopic: (disciplineId: string, topicName: string) => void;
  onToggleTopic: (disciplineId: string, topicId: string) => void;
  onDeleteTopic: (disciplineId: string, topicId: string) => void;
  onToggleDisciplineStatus: (id: string) => void;
}

export default function MateriasManager({
  state,
  onAddDiscipline,
  onDeleteDiscipline,
  onAddTopic,
  onToggleTopic,
  onDeleteTopic,
  onToggleDisciplineStatus,
}: MateriasManagerProps) {
  const { disciplines, sessions } = state;

  const [activeSubTab, setActiveSubTab] = useState<'disciplinas' | 'ciclo'>('disciplinas');

  // Database-fetched aggregated subthemes state (loaded from Supabase)
  const [dbSubthemes, setDbSubthemes] = useState<Record<string, Array<{ name: string; minutes: number }>>>({});
  const [isLoadingDb, setIsLoadingDb] = useState(false);

  useEffect(() => {
    async function fetchSubthemesFromDB() {
      if (!isSupabaseConfigured || !supabase) return;
      setIsLoadingDb(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const userId = session?.user?.id;
        if (!userId) {
          setIsLoadingDb(false);
          return;
        }

        // 1. SELECT grouped by user from 'historico_estudos'
        const { data: estudosData, error: estudosErr } = await supabase
          .from('historico_estudos')
          .select('materia_id, tempo_liquido_minutos, tipo_registro')
          .eq('user_id', userId);

        if (estudosErr) console.error('Erro ao ler estudos:', estudosErr);

        // 2. SELECT grouped by user from 'historico_simulados'
        const { data: simuladosData, error: simuladosErr } = await supabase
          .from('historico_simulados')
          .select('materia_id, tempo_gasto_minutos, nome_simulado')
          .eq('user_id', userId);

        if (simuladosErr) console.error('Erro ao ler simulados:', simuladosErr);

        const aggMap: Record<string, Record<string, number>> = {};

        // Aggregate Study Sessions (since it does not have a textual subtheme column in schema, we map its tipo_registro)
        if (estudosData) {
          estudosData.forEach((row: any) => {
            const mId = String(row.materia_id || '');
            if (!mId) return;
            if (!aggMap[mId]) aggMap[mId] = {};
            
            let term = row.tipo_registro || 'Videoaula';
            // Translate clean human labels
            if (term === 'teoria') term = 'Foco em Teoria';
            else if (term === 'questoes') term = 'Exercícios Práticos';
            else if (term === 'Simulado') term = 'Simulado Realizado';
            
            aggMap[mId][term] = (aggMap[mId][term] || 0) + Number(row.tempo_liquido_minutos || 0);
          });
        }

        // Aggregate Simulados (using original 'nome_simulado' which stores the subtema names)
        if (simuladosData) {
          simuladosData.forEach((row: any) => {
            const mId = String(row.materia_id || '');
            if (!mId) return;
            if (!aggMap[mId]) aggMap[mId] = {};
            const term = row.nome_simulado || 'Topografia de Questões';
            aggMap[mId][term] = (aggMap[mId][term] || 0) + Number(row.tempo_gasto_minutos || 0);
          });
        }

        const finalGrouped: Record<string, Array<{ name: string; minutes: number }>> = {};
        Object.entries(aggMap).forEach(([mId, subthemesMap]) => {
          finalGrouped[mId] = Object.entries(subthemesMap)
            .map(([name, minutes]) => ({ name, minutes }))
            .sort((a, b) => b.minutes - a.minutes);
        });

        setDbSubthemes(finalGrouped);
      } catch (err) {
        console.error('Erro geral ao processar agregação:', err);
      } finally {
        setIsLoadingDb(false);
      }
    }

    fetchSubthemesFromDB();
  }, [disciplines, sessions, state.simulados]);

  // New Subject Form State
  const [newDiscName, setNewDiscName] = useState('');
  const [selectedColor, setSelectedColor] = useState('#39FF14');
  const [customColor, setCustomColor] = useState('#39FF14');

  // Topic Addition State (mapped per discipline)
  const [newTopicInputs, setNewTopicInputs] = useState<Record<string, string>>({});

  // Accordion Expand state mapping
  const [expandedDiscs, setExpandedDiscs] = useState<Record<string, boolean>>(
    disciplines.reduce((acc, curr) => {
      acc[curr.id] = true; // Open on startup
      return acc;
    }, {} as Record<string, boolean>)
  );

  const toggleAccordion = (id: string) => {
    setExpandedDiscs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Helper to calculate total hours accumulated for a discipline
  const getDisciplineTotalHours = (discId: string, discName: string) => {
    let minutes = 0;
    const dbData = dbSubthemes[discId];
    if (dbData && dbData.length > 0) {
      minutes = dbData.reduce((acc, cur) => acc + cur.minutes, 0);
    } else {
      const subSessions = sessions.filter((s) => s.disciplineId === discId);
      minutes = subSessions.reduce((acc, s) => acc + s.durationMin, 0);
      
      const subSims = state.simulados.filter(
        (sm) => sm.discipline === discName || sm.discipline === discId
      );
      const simsMin = subSims.reduce((acc, sm) => acc + (sm.tempo_dedicado || 0), 0);
      minutes += simsMin;
    }
    return (minutes / 60).toFixed(1);
  };

  const handleCreateDiscipline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDiscName.trim()) {
      alert('Favor preencher o nome da disciplina!');
      return;
    }

    onAddDiscipline({
      id: newDiscName.toLowerCase().replace(/\s+/g, '-'),
      name: newDiscName,
      color: selectedColor === 'custom' ? customColor : selectedColor,
      weeklyGoalHours: 4,
      monthlyGoalHours: 16,
      status: 'Cursando'
    });

    setNewDiscName('');
    alert('Disciplina cadastrada com sucesso!');
  };

  const colorPresets = [
    { name: 'Amarelo Padrão', hex: '#FBC02D' },
    { name: 'Verde Glow', hex: '#39FF14' },
    { name: 'Rosa Vibrante', hex: '#EC4899' },
    { name: 'Azul Celeste', hex: '#3B82F6' },
    { name: 'Laranja Flame', hex: '#F97316' },
    { name: 'Roxo Cyber', hex: '#A855F7' },
  ];

  // Topic input change helper
  const handleTopicInputChange = (discId: string, val: string) => {
    setNewTopicInputs((prev) => ({ ...prev, [discId]: val }));
  };

  const handleAddTopicSubmit = (discId: string, e: React.FormEvent) => {
    e.preventDefault();
    const txt = newTopicInputs[discId] || '';
    if (!txt.trim()) return;

    onAddTopic(discId, txt.trim());
    setNewTopicInputs((prev) => ({ ...prev, [discId]: '' }));
  };

  // Group durations dynamically to build Cycle percentage values
  const totalMin = sessions.reduce((acc, s) => acc + s.durationMin, 0);

  return (
    <div className="space-y-6 pb-28 animate-in fade-in duration-300">
      {/* Tab Select Header */}
      <div className="flex border-b border-zinc-800 p-1 bg-zinc-950/60 rounded-xl max-w-md mx-auto">
        <button
          onClick={() => setActiveSubTab('disciplinas')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'disciplinas'
              ? 'bg-zinc-900 border border-zinc-750 text-pink-400 font-extrabold'
              : 'text-zinc-500 hover:text-zinc-350'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          Disciplinas & Edital
        </button>
        <button
          onClick={() => setActiveSubTab('ciclo')}
          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'ciclo'
              ? 'bg-zinc-900 border border-zinc-750 text-pink-400 font-extrabold'
              : 'text-zinc-500 hover:text-zinc-350'
          }`}
        >
          <RefreshCw className="h-4 w-4" />
          Ciclo de Estudos
        </button>
      </div>

      {/* TABS 1: DISCIPLINES CHEEKS AND EDITAL */}
      {activeSubTab === 'disciplinas' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* CREATE DISCIPLINE PANEL */}
          <div className="lg:col-span-1 bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl h-fit space-y-5">
            <h4 className="text-xs font-bold text-zinc-450 uppercase tracking-widest font-mono flex items-center gap-2">
              <BookOpen className="text-pink-450 h-4.5 w-4.5" />
              Adicionar Matéria
            </h4>

            <form onSubmit={handleCreateDiscipline} className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Nome da Matéria (Disciplina)</label>
                <input
                  type="text"
                  value={newDiscName}
                  onChange={(e) => setNewDiscName(e.target.value)}
                  placeholder="Ex: Farmacologia Básica"
                  className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-hidden focus:border-pink-500"
                />
              </div>

              {/* COLORS DOT SELECTION */}
              <div>
                <label className="block text-xs text-zinc-400 mb-2 font-medium">Indicador de Cor</label>
                <div className="grid grid-cols-6 gap-2 mb-3">
                  {colorPresets.map((p) => (
                    <button
                      key={p.hex}
                      type="button"
                      onClick={() => setSelectedColor(p.hex)}
                      className={`h-8 w-8 rounded-full border transition-all relative cursor-pointer ${
                        selectedColor === p.hex ? 'border-zinc-100 scale-108' : 'border-transparent hover:scale-103'
                      }`}
                      style={{ backgroundColor: p.hex }}
                      title={p.name}
                    >
                      {selectedColor === p.hex && (
                        <CheckCircle2 className="h-4.5 w-4.5 text-black bg-white rounded-full absolute -top-1 -right-1" />
                      )}
                    </button>
                  ))}
                </div>

                {/* Optional Raw Input */}
                <div className="flex items-center gap-2.5 bg-zinc-950/60 p-2.5 rounded-xl border border-zinc-850/50">
                  <input
                    type="radio"
                    name="colorOpt"
                    checked={selectedColor === 'custom'}
                    onChange={() => setSelectedColor('custom')}
                    className="text-pink-500 focus:ring-0 cursor-pointer"
                  />
                  <span className="text-xs text-zinc-400 font-mono">Personalizar:</span>
                  <input
                    type="color"
                    value={customColor}
                    onChange={(e) => {
                      setCustomColor(e.target.value);
                      setSelectedColor('custom');
                    }}
                    className="w-10 h-7 bg-transparent border-0 rounded-md cursor-pointer p-0 shrink-0"
                  />
                  <input
                    type="text"
                    value={customColor}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.startsWith('#') && val.length <= 7) {
                        setCustomColor(val);
                        setSelectedColor('custom');
                      }
                    }}
                    placeholder="#39FF14"
                    className="w-full bg-zinc-900 border border-zinc-805 rounded-lg px-2.5 py-1 text-xs text-zinc-300 font-mono focus:outline-hidden focus:border-pink-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-pink-500 hover:bg-pink-400 text-black font-extrabold text-xs py-3 rounded-xl transition-all shadow-lg cursor-pointer"
              >
                Cadastrar Disciplina
              </button>
            </form>
          </div>

          {/* EDITALS LIST AND ACCORDIONS */}
          <div className="lg:col-span-2 space-y-4">
            {(() => {
              const cursandoDiscs = disciplines.filter(d => d.status !== 'Aprovada');
              const aprovadaDiscs = disciplines.filter(d => d.status === 'Aprovada');

              return (
                <>
                  <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
                    Syllabus / Quadro de Tópicos do Edital
                  </h4>

                  {cursandoDiscs.length === 0 ? (
                    <div className="bg-zinc-950/20 p-6 text-center border border-zinc-900 rounded-2xl">
                      <p className="text-zinc-500 text-xs py-2">Nenhuma matéria ativa (Cursando) registrada ainda.</p>
                    </div>
                  ) : (
                    cursandoDiscs.map((disc) => {
                const isOpen = expandedDiscs[disc.id];
                const completedCount = disc.topics.filter((t) => t.completed).length;
                const totalCount = disc.topics.length;
                const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

                return (
                  <div
                    key={disc.id}
                    className={`rounded-2xl overflow-hidden transition-all duration-300 ${
                      disc.status === 'Aprovada'
                        ? 'bg-[#39FF14]/5 border border-[#39FF14]/25 shadow-[0_0_15px_rgba(57,255,20,0.05)]'
                        : 'bg-zinc-900/30 border border-zinc-850'
                    }`}
                  >
                    {/* Header accordion trigger */}
                    <div
                      onClick={() => toggleAccordion(disc.id)}
                      className="p-4 bg-zinc-950/40 hover:bg-zinc-950/70 border-b border-zinc-850/60 flex items-center justify-between cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: disc.color }} />
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h5 className="text-sm font-bold text-zinc-100">{disc.name}</h5>
                            {disc.status === 'Aprovada' && (
                              <span className="flex items-center gap-1 text-[8px] font-mono font-bold tracking-wider text-[#39FF14] bg-[#39FF14]/10 border border-[#39FF14]/30 px-1.5 py-0.5 rounded-md select-none">
                                <CheckCircle2 className="h-2.5 w-2.5 text-[#39FF14]" />
                                APROVADA
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-zinc-550 font-mono block mt-0.5">
                            {completedCount} de {totalCount} tópicos salvos ({progressPercent}%)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {/* Selector de status visível e elegante */}
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleDisciplineStatus(disc.id);
                          }}
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono text-[9px] uppercase font-extrabold tracking-wider transition-all cursor-pointer select-none active:scale-95 ${
                            disc.status === 'Aprovada'
                              ? 'bg-[#39FF14]/15 border-[#39FF14]/40 text-[#39FF14]'
                              : 'bg-zinc-900/80 border-zinc-800 text-zinc-400 hover:text-white hover:border-zinc-700'
                          }`}
                          title="Alternar Status (Cursando ou Aprovada)"
                        >
                          <span>{disc.status === 'Aprovada' ? 'Aprovada' : 'Cursando'}</span>
                          <span className={`w-1.5 h-1.5 rounded-full ${disc.status === 'Aprovada' ? 'bg-[#39FF14]' : 'bg-zinc-550'}`} />
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Remover disciplina ${disc.name}? Todos os registros serão desvinculados.`)) {
                              onDeleteDiscipline(disc.id);
                            }
                          }}
                          className="p-1 text-zinc-650 hover:text-rose-500 hover:bg-zinc-900 rounded-md transition-all cursor-pointer"
                          title="Remover matéria"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        {isOpen ? <ChevronUp className="h-4 w-4 text-zinc-500" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
                      </div>
                    </div>

                    {/* Accordion Content */}
                    {isOpen && (
                      <div className="p-4.5 space-y-4 bg-zinc-950/10">
                        {/* Topic creation input */}
                        <form
                          onSubmit={(e) => handleAddTopicSubmit(disc.id, e)}
                          className="flex gap-2"
                        >
                          <input
                            type="text"
                            value={newTopicInputs[disc.id] || ''}
                            onChange={(e) => handleTopicInputChange(disc.id, e.target.value)}
                            placeholder="Anexar nome do tópico do edital..."
                            className="flex-1 bg-zinc-952 border border-zinc-850 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-hidden focus:border-pink-500"
                          />
                          <button
                            type="submit"
                            className="bg-zinc-900 hover:bg-zinc-850 hover:text-pink-400 text-zinc-300 border border-zinc-800 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0"
                          >
                            <ListPlus className="h-3.5 w-3.5" />
                            Anexar
                          </button>
                        </form>

                        {/* Topics Lists checklist */}
                        <div className="space-y-2 mt-4">
                          {disc.topics.length === 0 ? (
                            <p className="text-[11px] text-zinc-500 italic py-2">Defina os tópicos do edital desta disciplina acima.</p>
                          ) : (
                            disc.topics.map((topic) => (
                              <div
                                key={topic.id}
                                className="flex items-center justify-between p-2.5 rounded-lg bg-zinc-950/40 border border-zinc-900 hover:border-zinc-800 transition-colors"
                              >
                                <button
                                  type="button"
                                  onClick={() => onToggleTopic(disc.id, topic.id)}
                                  className="flex items-center gap-2.5 text-left text-xs cursor-pointer text-zinc-300 hover:text-white"
                                >
                                  {topic.completed ? (
                                    <CheckSquare className="h-4 w-4 text-emerald-400 fill-emerald-500/10" />
                                  ) : (
                                    <Square className="h-4 w-4 text-zinc-700 hover:text-zinc-550" />
                                  )}
                                  <span className={topic.completed ? 'line-through text-zinc-550 font-mono text-[11px]' : 'font-medium'}>
                                    {topic.name}
                                  </span>
                                </button>

                                <button
                                  onClick={() => onDeleteTopic(disc.id, topic.id)}
                                  className="p-1 text-zinc-700 hover:text-rose-500 hover:bg-zinc-900 rounded-md transition-colors"
                                  title="Remover tópico"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>

                        {/* Elegant Botão de Sucesso inside active cards */}
                        <div className="pt-4 mt-3 border-t border-zinc-850/65 flex items-center justify-between">
                          <span className="text-[10px] text-zinc-550 font-mono">Status: Cursando</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleDisciplineStatus(disc.id);
                            }}
                            className="flex items-center gap-2 px-4 shadow-[0_0_12px_rgba(57,255,20,0.12)] py-2 text-xs font-extrabold text-[#39FF14] bg-[#39FF14]/10 hover:bg-[#39FF14]/20 hover:border-[#39FF14]/70 border border-[#39FF14]/35 rounded-xl transition-all cursor-pointer active:scale-95"
                          >
                            <CheckCircle2 className="h-4 w-4 text-[#39FF14]" />
                            Marcar como Aprovada
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {/* HISTÓRICO DE VITÓRIAS: MATÉRIAS APROVADAS */}
            <div className="mt-8 pt-6 border-t border-zinc-800/85 space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-sm">🏆</span>
                <h4 className="text-xs font-bold text-[#39FF14] uppercase tracking-widest font-mono">
                  Histórico de Vitórias: Matérias Aprovadas
                </h4>
              </div>

              {aprovadaDiscs.length === 0 ? (
                <div className="bg-zinc-950/20 border border-zinc-900 rounded-2xl p-6 text-center">
                  <p className="text-zinc-500 text-xs italic">
                    Nenhuma matéria aprovada ainda. Domine seus tópicos do edital e comemore suas conquistas marcando "Aprovada"!
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3">
                  {aprovadaDiscs.map((disc) => {
                    const totalHours = getDisciplineTotalHours(disc.id, disc.name);
                    const completedCount = disc.topics.filter((t) => t.completed).length;
                    const totalCount = disc.topics.length;
                    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

                    return (
                      <div
                        key={disc.id}
                        className="bg-[#39FF14]/5 border border-[#39FF14]/20 hover:border-[#39FF14]/35 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all shadow-[0_0_15px_rgba(57,255,20,0.03)]"
                      >
                        <div className="flex items-center gap-3.5">
                          <div className="p-2.5 bg-[#39FF14]/10 rounded-xl border border-[#39FF14]/15 shrink-0 text-center select-none">
                            <span className="text-lg">🏆</span>
                          </div>
                          <div>
                            <h5 className="text-sm font-extrabold text-zinc-150 flex items-center gap-2">
                              {disc.name}
                              <span className="text-[8px] bg-[#39FF14]/20 text-[#39FF14] px-1.5 py-0.5 rounded-md font-mono font-bold tracking-wider select-none">
                                CONCLUÍDA
                              </span>
                            </h5>
                            <div className="flex items-center gap-3 mt-1 text-[10px] text-zinc-550 font-mono">
                              <span>{completedCount} de {totalCount} tópicos concluídos ({progressPercent}%)</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 border-t border-zinc-900 sm:border-0 pt-3 sm:pt-0">
                          <div className="text-left sm:text-right">
                            <span className="text-[9px] text-zinc-500 uppercase tracking-widest block font-mono">
                              Total Acumulado
                            </span>
                            <span className="text-xs font-bold text-[#39FF14] font-mono">
                              {totalHours} horas estudadas
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onToggleDisciplineStatus(disc.id)}
                            className="px-3 py-1.5 text-[9px] font-bold font-mono text-zinc-400 bg-zinc-950 hover:bg-zinc-900 border border-zinc-800 hover:text-white rounded-lg transition-colors active:scale-95 cursor-pointer"
                            title="Voltar para a lista de cursando"
                          >
                            Reativar Matéria
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        );
      })()}
          </div>
        </div>
      )}

      {/* TABS 2: STUDY CYCLE WHEELS */}
      {activeSubTab === 'ciclo' && (() => {
        const formatStudyTime = (minutes: number) => {
          const hrs = Math.floor(minutes / 60);
          const mins = minutes % 60;
          if (hrs > 0) {
            return mins > 0 ? `${hrs}h ${mins}min` : `${hrs}h`;
          }
          return `${minutes}min`;
        };

        return (
          <div className="max-w-2xl mx-auto space-y-6 animate-in fade-in duration-300">
            <div className="bg-zinc-900/40 border border-zinc-850 p-6 rounded-2xl text-center relative shadow-xs overflow-hidden flex flex-col items-center">
              <span className="text-zinc-500 uppercase text-[10px] tracking-widest font-mono mb-2">
                Visão Geral do Ciclo de Estudos
              </span>
              <h3 className="text-xl font-bold text-white select-none">Carga Horária e Subtemas</h3>
              <p className="text-xs text-zinc-400 max-w-sm mt-1.5 lines-normal">
                Análise com barras segmentadas para acompanhamento detalhado da divisão de esforço por subtemas em cada matéria.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-left">
              {(() => {
                const activeDisciplines = disciplines.filter(d => d.status === 'Cursando');
                if (activeDisciplines.length === 0) {
                  return (
                    <div className="col-span-full">
                      <p className="text-zinc-500 text-xs py-8 text-center font-mono bg-zinc-950/40 rounded-xl border border-zinc-900 w-full">
                        Nenhuma disciplina ativa (Cursando) cadastrada ainda.
                      </p>
                    </div>
                  );
                }
                return activeDisciplines.map((disc) => {
                  // Fallback standard aggregation of local memory
                  const localSubthemeMinutes: Record<string, number> = {};
                  
                  const subSessions = sessions.filter((s) => s.disciplineId === disc.id);
                  subSessions.forEach((s) => {
                    const sName = s.subtheme?.trim() || 'Tópico Geral';
                    localSubthemeMinutes[sName] = (localSubthemeMinutes[sName] || 0) + s.durationMin;
                  });

                  // We should also map the local dedicated simulados as subthemes in fallback
                  const subSims = state.simulados.filter(sm => sm.discipline === disc.name || sm.discipline === disc.id);
                  subSims.forEach(sm => {
                    const sName = sm.name || 'Simulado Geral';
                    localSubthemeMinutes[sName] = (localSubthemeMinutes[sName] || 0) + (sm.tempo_dedicado || 0);
                  });

                  let subthemesArray: Array<{ name: string; min: number; percentage: number }> = [];
                  let totalMin = 0;

                  // Read from the real DB SELECT state if populated, else use aggregated local fallback
                  const dbData = dbSubthemes[disc.id];
                  if (dbData && dbData.length > 0) {
                    totalMin = dbData.reduce((acc, cur) => acc + cur.minutes, 0);
                    subthemesArray = dbData.map(item => ({
                      name: item.name,
                      min: item.minutes,
                      percentage: totalMin > 0 ? Math.round((item.minutes / totalMin) * 100) : 0
                    }));
                  } else {
                    totalMin = Object.values(localSubthemeMinutes).reduce((acc, cur) => acc + cur, 0);
                    subthemesArray = Object.entries(localSubthemeMinutes).map(([name, min]) => ({
                      name,
                      min,
                      percentage: totalMin > 0 ? Math.round((min / totalMin) * 100) : 0
                    })).sort((a, b) => b.min - a.min);
                  }

                  return (
                    <div
                      key={disc.id}
                      className="bg-zinc-900/60 border border-zinc-850 rounded-2xl text-left relative overflow-hidden transition-all hover:border-zinc-805 max-h-[360px] flex flex-col pt-5 pb-4"
                    >
                      {/* Left visual strip color coding */}
                      <div className="absolute top-0 left-0 w-1.5 h-full" style={{ backgroundColor: disc.color }} />

                      {/* Header block containing subject title and total study hours (Not scrollable) */}
                      <div className="px-5 pb-4 border-b border-zinc-850/60 flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-2 max-w-[65%]">
                          <div className="w-2.5 h-2.5 rounded-full shadow-md shrink-0" style={{ backgroundColor: disc.color }} />
                          <h4 className="text-sm font-bold text-white tracking-tight truncate" title={disc.name}>
                            {disc.name}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1.5 font-mono text-[10px]">
                          <span className="font-extrabold text-[#39FF14] bg-[#39FF14]/10 border border-[#39FF14]/20 px-2.5 py-1 rounded-full shrink-0">
                            {formatStudyTime(totalMin)}
                          </span>
                        </div>
                      </div>

                      {/* Scrollable contents: distribution bar and individual subtheme list with internal scroll */}
                      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 pr-1.5 mr-0.5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
                        <div className="space-y-3">
                          <div className="flex justify-between items-center text-[9px] uppercase tracking-wider font-mono font-bold text-zinc-500">
                            <span>Distribuição de Subtemas</span>
                            <span>{subthemesArray.length} itens</span>
                          </div>

                          {totalMin > 0 ? (
                            <div className="space-y-3">
                              {/* Segmented bar - coloring by user-defined custom study color and various opacities for cohesive look */}
                              <div className="flex h-3 w-full rounded-full bg-zinc-950 overflow-hidden border border-zinc-850/60 shadow-inner">
                                {subthemesArray.map((subtheme, index) => {
                                  const pctWidth = subtheme.percentage;
                                  if (pctWidth <= 0) return null;
                                  const op = Math.max(0.25, 1 - (index * 0.15));
                                  return (
                                    <div
                                      key={subtheme.name}
                                      style={{
                                        width: `${pctWidth}%`,
                                        backgroundColor: disc.color,
                                        opacity: op
                                      }}
                                      className="h-full hover:brightness-110 active:opacity-90 transition-all cursor-pointer relative group border-r border-zinc-950/25 last:border-0"
                                      title={`${subtheme.name}: ${pctWidth}%`}
                                    />
                                  );
                                })}
                              </div>

                              {/* Bullet indicators row */}
                              <div className="flex flex-wrap gap-x-2.5 gap-y-1 select-none font-mono text-[9px]">
                                {subthemesArray.slice(0, 3).map((subtheme, index) => {
                                  const op = Math.max(0.25, 1 - (index * 0.15));
                                  return (
                                    <div key={subtheme.name} className="flex items-center gap-1 text-zinc-400">
                                      <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: disc.color, opacity: op }} />
                                      <span className="truncate max-w-[80px]">{subtheme.name}</span>
                                    </div>
                                  );
                                })}
                                {subthemesArray.length > 3 && (
                                  <span className="text-zinc-550">+{subthemesArray.length - 3} mais</span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="h-2.5 w-full rounded-full bg-zinc-952 border border-zinc-900 overflow-hidden">
                                <div className="bg-zinc-800/40 w-1/3 h-full animate-pulse rounded-full" />
                              </div>
                              <span className="text-[10px] text-zinc-550 italic mt-2.5 block">
                                Nenhuma sessão de estudo ou simulado anexados.
                              </span>
                            </div>
                          )}
                        </div>

                        {/* List of subthemes with exact hours/minutes summations logged on remote DB and locally */}
                        {totalMin > 0 && (
                          <div className="border-t border-zinc-850/50 pt-2.5">
                            <div className="space-y-1">
                              {subthemesArray.map((subtheme, index) => {
                                const op = Math.max(0.25, 1 - (index * 0.15));
                                return (
                                  <div
                                    key={subtheme.name}
                                    className="flex items-center justify-between py-1.5 border-b border-zinc-900/60 last:border-0 hover:bg-zinc-950/20 px-1.5 rounded-lg transition-colors"
                                  >
                                    <div className="flex items-center gap-2 max-w-[70%]">
                                      <span
                                        className="h-1.5 w-1.5 rounded-full shrink-0"
                                        style={{ backgroundColor: disc.color, opacity: op }}
                                      />
                                      <span className="text-[11px] font-semibold text-zinc-200 truncate" title={subtheme.name}>
                                        {subtheme.name}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-2 font-mono text-[10px]">
                                      <span className="font-extrabold text-[#39FF14]">
                                        {formatStudyTime(subtheme.min)}
                                      </span>
                                      <span className="text-[8px] text-zinc-550 bg-zinc-950 border border-zinc-900 px-1 rounded font-normal shrink-0">
                                        {subtheme.percentage}%
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  );
                })
              })()}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
