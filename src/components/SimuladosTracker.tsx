import React, { useState } from 'react';
import { Award, Plus, Minus, Info, ClipboardCheck, Trash2, Clock } from './Icons';
import { GlobalState, Simulado } from '../types';
import { supabase, isSupabaseConfigured, verifyUserSuspiciousActivity } from '../lib/supabase';

interface SimuladosTrackerProps {
  state: GlobalState;
  onAddSimulado: (sim: Omit<Simulado, 'id'>) => void;
  onDeleteSimulado: (id: string) => void;
  preselectedSimName?: string;
  preselectedSimDisc?: string;
  onClearPreselected?: () => void;
}

export default function SimuladosTracker({
  state,
  onAddSimulado,
  onDeleteSimulado,
  preselectedSimName,
  preselectedSimDisc,
  onClearPreselected,
}: SimuladosTrackerProps) {
  const { simulados, disciplines } = state;

  // Left Form State (Local / Manual entry)
  const [examName, setExamName] = useState('');
  const [selectedDisc, setSelectedDisc] = useState(disciplines[0]?.name || 'Histologia');
  const [correctCount, setCorrectCount] = useState(70);
  const [totalCount, setTotalCount] = useState(80);
  const [examDate, setExamDate] = useState(new Date().toISOString().substring(0, 10));
  const [tempoGasto, setTempoGasto] = useState(60); // Novo campo de tempo para o form esquerdo
  const [isSavingLeft, setIsSavingLeft] = useState(false);

  // Prefill effect
  React.useEffect(() => {
    if (preselectedSimName) {
      setExamName(preselectedSimName);
    }
    const matchingDisc = disciplines.find(
      (d) => d.name === preselectedSimDisc || d.id === preselectedSimDisc
    );
    if (matchingDisc) {
      setSelectedDisc(matchingDisc.name);
    } else if (preselectedSimDisc) {
      setSelectedDisc(preselectedSimDisc);
    }
    if (preselectedSimName || preselectedSimDisc) {
      if (onClearPreselected) onClearPreselected();
    }
  }, [preselectedSimName, preselectedSimDisc, disciplines, onClearPreselected]);

  // New Exam External Modal Form State
  const [showExternoModal, setShowExternoModal] = useState(false);
  const [extSubtema, setExtSubtema] = useState('');
  const [extMateria, setExtMateria] = useState('');
  const [extTempoGasto, setExtTempoGasto] = useState(60);
  const [extTotalQ, setExtTotalQ] = useState(10);
  const [extCorrectQ, setExtCorrectQ] = useState(8);
  const [extDate, setExtDate] = useState(new Date().toISOString().substring(0, 10));
  const [extLoading, setExtLoading] = useState(false);

  // Auto-initialize extMateria once disciplines are loaded
  React.useEffect(() => {
    if (disciplines.length > 0 && !extMateria) {
      setExtMateria(disciplines[0].name);
    }
  }, [disciplines, extMateria]);

  const handleSubmitLeft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim()) {
      alert('Favor inserir o nome do simulado!');
      return;
    }
    if (correctCount > totalCount) {
      alert('As respostas corretas não podem ultrapassar o total de questões!');
      return;
    }

    setIsSavingLeft(true);
    const calculatedScore = Math.round((correctCount / totalCount) * 100);

    try {
      // 1. Salva no banco de dados na tabela 'historico_simulados'
      if (isSupabaseConfigured && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const discObj = disciplines.find(d => d.name === selectedDisc);
          const materiaId = discObj ? discObj.id : selectedDisc;
          const numericMateriaId = /^\d+$/.test(String(materiaId)) ? Number(materiaId) : null;

          const { error } = await supabase
            .from('historico_simulados')
            .insert([{
              user_id: user.id,
              materia_id: numericMateriaId,
              nome_simulado: examName,
              tempo_gasto_minutos: Number(tempoGasto) || 45,
              total_questes: Number(totalCount),
              acertos: Number(correctCount),
              assertividade_estimada: calculatedScore,
              data_realizacao: examDate || new Date().toISOString().split('T')[0],
              contabilizou_ranking: true
            }]);

          if (error) {
            console.warn('Erro ao inserir no historico_simulados:', error.message);
          }
          
          await verifyUserSuspiciousActivity(user.id);
        }
      }

      // 2. Salva localmente via callback (sincroniza o state que atualiza graficos e o table 'simulados')
      onAddSimulado({
        name: examName,
        discipline: selectedDisc,
        score: calculatedScore,
        totalQuestions: totalCount,
        correctAnswers: correctCount,
        date: examDate,
        tempo_dedicado: Number(tempoGasto)
      });

      // Reset
      setExamName('');
      alert('Simulado registrado com sucesso!');
    } catch (err: any) {
      console.error(err);
      alert('Erro ao registrar.');
    } finally {
      setIsSavingLeft(false);
    }
  };

  const handleSaveExterno = async () => {
    if (!extSubtema.trim()) {
      alert('Por favor, informe o nome do simulado / subtema!');
      return;
    }
    if (extCorrectQ > extTotalQ) {
      alert('As respostas corretas não podem ultrapassar o total de questões!');
      return;
    }

    setExtLoading(true);
    const calculatedScore = Math.round((extCorrectQ / extTotalQ || 0) * 100);

    try {
      // 1. Salva no Supabase 'historico_simulados'
      if (isSupabaseConfigured && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const discObj = disciplines.find(d => d.name === extMateria);
          const materiaId = discObj ? discObj.id : extMateria;
          const numericMateriaId = /^\d+$/.test(String(materiaId)) ? Number(materiaId) : null;

          const { error } = await supabase
            .from('historico_simulados')
            .insert([{
              user_id: user.id,
              materia_id: numericMateriaId,
              nome_simulado: extSubtema,
              tempo_gasto_minutos: Number(extTempoGasto) || 45,
              total_questes: Number(extTotalQ),
              acertos: Number(extCorrectQ),
              assertividade_estimada: calculatedScore,
              data_realizacao: extDate || new Date().toISOString().split('T')[0],
              contabilizou_ranking: true
            }]);

          if (error) {
            console.warn('Erro ao inserir no historico_simulados:', error.message);
          }

          await verifyUserSuspiciousActivity(user.id);
        }
      }

      // 2. Salva localmente via callback para atualizar abas
      onAddSimulado({
        name: extSubtema,
        discipline: extMateria,
        score: calculatedScore,
        totalQuestions: Number(extTotalQ),
        correctAnswers: Number(extCorrectQ),
        date: extDate,
        tempo_dedicado: Number(extTempoGasto)
      });

      alert('Simulado externo registrado com sucesso!');
      setShowExternoModal(false);
    } catch (err: any) {
      console.error(err);
      alert('Erro ao salvar simulado externo.');
    } finally {
      setExtLoading(false);
    }
  };

  const getPercentageColor = (percent: number) => {
    if (percent >= 85) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/10';
    if (percent >= 65) return 'text-amber-400 bg-amber-500/10 border-amber-500/10';
    return 'text-rose-400 bg-rose-500/10 border-rose-500/10';
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-28 animate-in fade-in duration-300">
      {/* LEFT FORM TO ADD NEW SIMULADO */}
      <div className="lg:col-span-1 bg-zinc-900/60 border border-zinc-850 p-6 rounded-2xl h-fit space-y-5 text-white">
        <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono flex items-center gap-2">
          <Award className="text-amber-400 h-4 w-4" />
          Registrar Simulado
        </h4>

        <form onSubmit={handleSubmitLeft} className="space-y-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Nome do Simulado</label>
            <input
              type="text"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Ex: Simulado Geral Acadêmico I"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-hidden focus:border-amber-450 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Disciplina Associada</label>
            <select
              value={selectedDisc}
              onChange={(e) => setSelectedDisc(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-hidden text-zinc-300 focus:outline-none"
            >
              <option value="Biologia">Biologia</option>
              <option value="Química">Química</option>
              <option value="Física">Física</option>
              <option value="Matemática">Matemática</option>
              {disciplines.filter(d => d.status === 'Cursando').map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          {/* TEMPO GASTO EM MINUTOS */}
          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Tempo Gasto (em minutos)</label>
            <div className="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-1">
              <Clock className="text-[#39FF14] h-4 w-4 shrink-0" />
              <input
                type="number"
                min="1"
                value={tempoGasto}
                onChange={(e) => setTempoGasto(Math.max(1, parseInt(e.target.value) || 1))}
                className="w-full bg-transparent border-none text-sm text-white font-mono focus:outline-none"
              />
            </div>
          </div>

          {/* REAL TIME CONVENIENT STEPPERS */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Acertos</label>
              <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-lg py-1 px-1.5">
                <button
                  type="button"
                  onClick={() => setCorrectCount(Math.max(0, correctCount - 1))}
                  className="p-1 px-2 text-zinc-455 hover:text-white"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-mono font-bold text-zinc-200">{correctCount}</span>
                <button
                  type="button"
                  onClick={() => setCorrectCount(Math.min(totalCount, correctCount + 1))}
                  className="p-1 px-2 text-zinc-455 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5 font-medium">Total Questões</label>
              <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 rounded-lg py-1 px-1.5">
                <button
                  type="button"
                  onClick={() => setTotalCount(Math.max(1, totalCount - 5))}
                  className="p-1 px-2 text-zinc-455 hover:text-white"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-mono font-bold text-zinc-200">{totalCount}</span>
                <button
                  type="button"
                  onClick={() => setTotalCount(totalCount + 5)}
                  className="p-1 px-2 text-zinc-455 hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1 font-medium">Data de Realização</label>
            <input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-xs font-mono text-white focus:outline-hidden focus:border-amber-450 focus:outline-none"
            />
          </div>

          {totalCount > 0 && (
            <div className="bg-zinc-950 border border-zinc-850 p-3 rounded-lg flex items-center justify-between">
              <span className="text-[10px] text-zinc-500 font-mono">Assertividade estimada:</span>
              <span className="text-xs font-bold text-amber-400 font-mono">
                {Math.round((correctCount / totalCount) * 100)}%
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSavingLeft}
            className="w-full bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs py-3 rounded-xl transition-all shadow-lg shadow-amber-500/10 cursor-pointer flex items-center justify-center gap-1.5 font-sans"
          >
            <ClipboardCheck className="h-4 w-4" />
            {isSavingLeft ? 'Gravando...' : 'Salvar e Logar Simulado'}
          </button>
        </form>
      </div>

      {/* RIGHT SIDE EXAMS LOG & ALERTS */}
      <div className="lg:col-span-2 space-y-5 text-white">
        {/* INFO ADVICE BLOCK */}
        <div className="bg-zinc-950 border border-zinc-850 p-4.5 rounded-2xl flex items-start gap-3 shadow-xs">
          <div className="h-8 w-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Info className="h-4 w-4 text-amber-400" />
          </div>
          <div>
            <h5 className="text-xs font-bold text-white mb-0.5">Metodologia Base de Retenção</h5>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              Fazer simulados regularmente aciona o efeito do teste (Testing Effect), reduzindo a curva de esquecimento. O ideal é atingir acima de <span className="text-emerald-400 font-bold font-mono">75%</span> de acertos nas revisões de ciclo.
            </p>
          </div>
        </div>

        {/* RECENT SCORES LIST */}
        <div className="bg-zinc-900/40 border border-zinc-855 p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="text-zinc-400 h-4.5 w-4.5" />
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest font-mono">
                Histórico Geral de Avaliações
              </h4>
            </div>
            
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-zinc-550 font-mono">Simulados: {simulados.length}</span>
              <button
                onClick={() => {
                  setExtSubtema('');
                  setExtTempoGasto(60);
                  setExtTotalQ(10);
                  setExtCorrectQ(8);
                  setExtDate(new Date().toISOString().substring(0, 10));
                  setShowExternoModal(true);
                }}
                className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold text-[11px] rounded-lg cursor-pointer transition-all flex items-center gap-1.5 uppercase font-mono select-none"
              >
                <Plus className="h-3.5 w-3.5" />
                Registrar Simulado Externo
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {simulados.length === 0 ? (
              <p className="text-zinc-500 text-xs py-12 text-center">Nenhum simulado cadastrado ainda.</p>
            ) : (
              simulados.map((sim) => {
                const percent = sim.totalQuestions > 0 ? Math.round((sim.correctAnswers / sim.totalQuestions) * 100) : sim.score;
                return (
                  <div
                    key={sim.id}
                    className="bg-zinc-950 border border-zinc-855 p-4 rounded-xl flex items-center justify-between hover:border-zinc-800 transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.3)] shrink-0" />
                      <div className="min-w-0">
                        <h5 className="text-xs font-bold text-zinc-100 truncate">{sim.name}</h5>
                        <div className="flex items-center gap-2.5 mt-1.5 flex-wrap">
                          <span className="text-[9px] text-zinc-500 font-mono shrink-0">
                            {sim.date}
                          </span>
                          <span className="text-[10px] bg-zinc-900 px-2 py-0.5 border border-zinc-800 rounded-md text-zinc-400 shrink-0">
                            {sim.discipline}
                          </span>
                          
                          {/* VISUAL TIME DEDICATED WITH CLOCK EMOJI */}
                          <span className="text-[10px] text-[#39FF14] font-mono flex items-center gap-1 bg-[#39FF14]/5 border border-[#39FF14]/10 px-2 py-0.5 rounded-md">
                            ⏱️ Tempo dedicado: {sim.tempo_dedicado !== undefined ? sim.tempo_dedicado : 0} minutos
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <p className="text-xs font-bold text-white font-mono">
                          {sim.correctAnswers} <span className="text-zinc-550 text-[10px] font-normal">/ {sim.totalQuestions}</span>
                        </p>
                        <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded border inline-block mt-1 ${getPercentageColor(percent)}`}>
                          {percent}% Acertos
                        </span>
                      </div>

                      <button
                        onClick={() => onDeleteSimulado(sim.id)}
                        className="p-1.5 text-zinc-650 hover:text-rose-500 hover:bg-zinc-90 w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                        title="Remover avaliação"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* MODAL SIMULADO EXTERNO */}
      {showExternoModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="w-full max-w-md bg-[#0d0d0d] border border-zinc-900 rounded-2xl p-6 text-white shadow-2xl relative animate-in fade-in zoom-in duration-200">
            <h3 className="text-base font-bold tracking-wide mb-1 flex items-center gap-2">
              <Award className="text-amber-400 h-5 w-5" />
              Registrar Simulado Externo
            </h3>
            <p className="text-[11px] text-zinc-500 mb-4 font-sans">
              Insira os dados obtidos em avaliações extracurriculares ou físicas.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-medium">Nome do Simulado / Subtema</label>
                <input
                  type="text"
                  value={extSubtema}
                  onChange={(e) => setExtSubtema(e.target.value)}
                  placeholder="Ex: Prova Geral ou Subtema X"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-450"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-medium">Matéria / Disciplina</label>
                <select
                  value={extMateria}
                  onChange={(e) => setExtMateria(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none text-zinc-300"
                >
                  <option value="Biologia">Biologia</option>
                  <option value="Química">Química</option>
                  <option value="Física">Física</option>
                  <option value="Matemática">Matemática</option>
                  {disciplines.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-medium">Tempo Gasto (em minutos)</label>
                <input
                  type="number"
                  value={extTempoGasto}
                  onChange={(e) => setExtTempoGasto(Math.max(1, parseInt(e.target.value) || 1))}
                  placeholder="Ex: 60"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-[#39FF14] font-bold focus:outline-none focus:border-amber-450"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1 font-medium">Total de Questões</label>
                  <input
                    type="number"
                    value={extTotalQ}
                    onChange={(e) => setExtTotalQ(Math.max(1, parseInt(e.target.value) || 1))}
                    placeholder="Ex: 10"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-zinc-300 focus:outline-none focus:border-amber-450"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1 font-medium">Acertos</label>
                  <input
                    type="number"
                    value={extCorrectQ}
                    onChange={(e) => setExtCorrectQ(Math.min(extTotalQ, Math.max(0, parseInt(e.target.value) || 0)))}
                    placeholder="Ex: 8"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-emerald-400 focus:outline-none focus:border-amber-450"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1 font-medium">Data de Realização</label>
                <input
                  type="date"
                  value={extDate}
                  onChange={(e) => setExtDate(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2 text-xs font-mono text-white focus:outline-none focus:border-amber-450"
                />
              </div>
            </div>

            <div className="flex gap-3 justify-end mt-6">
              <button
                onClick={() => setShowExternoModal(false)}
                className="px-4 py-2 text-gray-400 text-sm hover:text-white cursor-pointer select-none"
              >
                Cancelar
              </button>
              <button
                onClick={handleSaveExterno}
                disabled={extLoading}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold rounded-xl cursor-pointer select-none transition-all"
              >
                {extLoading ? "Registrando..." : "Confirmar Registro"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
