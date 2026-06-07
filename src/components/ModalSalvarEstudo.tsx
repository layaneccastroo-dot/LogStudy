import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured, verifyUserSuspiciousActivity } from '../lib/supabase';

interface ModalSalvarEstudoProps {
  tempoInseridoMinutos: number;
  materiaId: string;
  subtema: string;
  metodologiaAtiva: string;
  onClose: () => void;
  onSaveLocalSession: (theoryMin: number, practiceMin: number, totalQ: number, correctQ: number) => void;
  initialFezQuestoes?: boolean;
  initialTotalQ?: number;
  initialCorrectQ?: number;
  initialTempoQuestoes?: number;
  isManual?: boolean;
  timerMode?: 'competitivo' | 'foco_total';
}

export default function ModalSalvarEstudo({ 
  tempoInseridoMinutos, 
  materiaId, 
  subtema,
  metodologiaAtiva, 
  onClose,
  onSaveLocalSession,
  initialFezQuestoes = false,
  initialTotalQ,
  initialCorrectQ,
  initialTempoQuestoes,
  isManual = false,
  timerMode = 'competitivo'
}: ModalSalvarEstudoProps) {
  const [fezQuestoes, setFezQuestoes] = useState(initialFezQuestoes);
  const [tempoQuestoesMinutos, setTempoQuestoesMinutos] = useState(
    initialTempoQuestoes !== undefined ? initialTempoQuestoes : (initialFezQuestoes ? Math.round(tempoInseridoMinutos / 2) : 0)
  );
  const [questoesRespondidas, setQuestoesRespondidas] = useState(
    initialTotalQ !== undefined ? String(initialTotalQ) : ''
  );
  const [questoesAcertadas, setQuestoesAcertadas] = useState(
    initialCorrectQ !== undefined ? String(initialCorrectQ) : ''
  );
  const [loading, setLoading] = useState(false);

  // Sync state if props change when opening
  useEffect(() => {
    setFezQuestoes(initialFezQuestoes);
    setTempoQuestoesMinutos(
      initialTempoQuestoes !== undefined ? initialTempoQuestoes : (initialFezQuestoes ? Math.round(tempoInseridoMinutos / 2) : 0)
    );
    setQuestoesRespondidas(initialTotalQ !== undefined ? String(initialTotalQ) : '');
    setQuestoesAcertadas(initialCorrectQ !== undefined ? String(initialCorrectQ) : '');
  }, [initialFezQuestoes, initialTotalQ, initialCorrectQ, initialTempoQuestoes, tempoInseridoMinutos]);

  const handleSalvarSessao = async () => {
    setLoading(true);
    try {
      const tempoTotalMinutos = tempoInseridoMinutos; 
      const tempoSimuladoMinutos = fezQuestoes ? tempoQuestoesMinutos : 0;
      const tempoMetodologiaMinutos = tempoTotalMinutos - tempoSimuladoMinutos;

      if (tempoSimuladoMinutos > tempoTotalMinutos) {
        alert('O tempo dedicado a questões não pode ser maior que o tempo total estudado!');
        setLoading(false);
        return;
      }

      const forcedToday = new Date().toISOString().split('T')[0];
      const currentHour = new Date().getHours();
      const periodoDia = currentHour < 12 ? 'AM' : 'PM';

      // anti-fraud checks (AM/PM limit and 16h total limit per day)
      if (isSupabaseConfigured && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          // If manually logged, prevent duplicates in the same AM/PM session of today
          if (isManual) {
            const { data: alreadyRegistered, error: checkError } = await supabase
              .from('historico_estudos')
              .select('id')
              .eq('user_id', user.id)
              .eq('data_registro', forcedToday)
              .eq('tipo_registro', 'manual')
              .eq('periodo_dia', periodoDia);

            if (checkError) {
              console.warn('Erro ao verificar registros anteriores:', checkError.message);
            } else if (alreadyRegistered && alreadyRegistered.length > 0) {
              alert(`Aviso de Segurança: Você já possui um registro de estudo manual hoje no período [${periodoDia}]. Pelas regras anti-fraude, é permitido apenas 1 registro manual AM (00:00-11:59) e 1 registro manual PM (12:00-23:59) por dia. Por favor, utilize o Cronômetro para registrar tempo adicional!`);
              setLoading(false);
              return;
            }
          }

          // 16-hour check
          const { data: studiesToday } = await supabase
            .from('historico_estudos')
            .select('tempo_liquido_minutos')
            .eq('user_id', user.id)
            .eq('data_registro', forcedToday);

          const { data: simuladosToday } = await supabase
            .from('historico_simulados')
            .select('tempo_gasto_minutos')
            .eq('user_id', user.id)
            .eq('data_realizacao', forcedToday);

          let minutesToday = 0;
          if (studiesToday) {
            studiesToday.forEach((row: any) => {
              minutesToday += Number(row.tempo_liquido_minutos) || 0;
            });
          }
          if (simuladosToday) {
            simuladosToday.forEach((row: any) => {
              minutesToday += Number(row.tempo_gasto_minutos) || 0;
            });
          }

          if (minutesToday + tempoTotalMinutos > 16 * 60) {
            alert(`Punição Preventiva / Limite Excedido: O limite total de estudos em um único dia é de 16 horas (960 minutos). Você já registrou ${(minutesToday / 60).toFixed(1)}h hoje, e este registro de ${(tempoTotalMinutos / 60).toFixed(1)}h ultrapassaria o teto de segurança.`);
            setLoading(false);
            return;
          }
        }
      }

      // 1. SALVA O TEMPO LÍQUIDO DA TEORIA (Vídeoaula, Resumo, etc.) NO SUPABASE
      if (isSupabaseConfigured && supabase && tempoMetodologiaMinutos > 0) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const numericMateriaId = /^\d+$/.test(materiaId) ? Number(materiaId) : null;
          const regType = isManual ? 'manual' : (timerMode === 'foco_total' ? 'foco_total' : 'cronometro');

          const { error: errSessao } = await supabase
            .from('historico_estudos')
            .insert([{
              user_id: user.id,
              materia_id: numericMateriaId,
              data_registro: forcedToday,
              tempo_liquido_minutos: tempoMetodologiaMinutos,
              tipo_registro: regType,
              periodo_dia: periodoDia
            }]);

          if (errSessao) throw errSessao;
        }
      }

      // 2. SALVA NO HISTÓRICO DE SIMULADOS (Com o nome do subtema e tempo fragmentado) NO SUPABASE
      if (isSupabaseConfigured && supabase && fezQuestoes && tempoSimuladoMinutos > 0) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const qRespondidasNum = parseInt(questoesRespondidas) || 0;
          const qAcertadasNum = parseInt(questoesAcertadas) || 0;
          const boundedTaxaAcerto = Math.max(0, Math.min(100, qRespondidasNum > 0 ? (qAcertadasNum / qRespondidasNum) * 100 : 0));
          const numericMateriaId = /^\d+$/.test(materiaId) ? Number(materiaId) : null;
          const rankContabilizar = timerMode !== 'foco_total';

          const { error: errSimulado } = await supabase
            .from('historico_simulados')
            .insert([{
              user_id: user.id,
              materia_id: numericMateriaId,
              nome_simulado: subtema || "Simulado sem Título",
              tempo_gasto_minutos: tempoSimuladoMinutos,
              acertos: qAcertadasNum,
              total_questes: qRespondidasNum,
              assertividade_estimada: Number(boundedTaxaAcerto.toFixed(2)),
              data_realizacao: forcedToday,
              contabilizou_ranking: rankContabilizar
            }]);

          if (errSimulado) throw errSimulado;
        }
      }

      // Check for suspicious patterns immediately after saving
      if (isSupabaseConfigured && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await verifyUserSuspiciousActivity(user.id);
        }
      }

      // 3. SALVA LOCALMENTE PARA ATUALIZAR OS GRÁFICOS DO FRONT-END E LOCALSTORAGE
      onSaveLocalSession(
          tempoMetodologiaMinutos, 
          tempoSimuladoMinutos, 
          fezQuestoes ? (parseInt(questoesRespondidas) || 0) : 0, 
          fezQuestoes ? (parseInt(questoesAcertadas) || 0) : 0
      );

      alert("Sua sessão de estudo foi arquivada e sincronizada com sucesso!");
      onClose();
    } catch (error: any) {
      console.error("Erro ao salvar dados:", error.message || error);
      alert("Erro ao salvar.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md bg-[#0d0d0d] border border-zinc-900 rounded-2xl p-6 text-white shadow-2xl relative animate-in fade-in zoom-in duration-200">
        
        <h3 className="text-lg font-bold tracking-wide mb-1">Finalizar e Registrar Estudo</h3>
        <div className="text-xs text-gray-400 mb-4 space-y-1">
          <p>Tempo total: <span className="text-[#39FF14] font-mono font-bold">{tempoInseridoMinutos} min</span> ({metodologiaAtiva})</p>
          <p>Conteúdo: <span className="text-white font-medium">{subtema || "Não informado"}</span></p>
        </div>

        {/* Checkbox */}
        <label className="flex items-center gap-3 bg-zinc-950 p-3 rounded-xl border border-zinc-900 cursor-pointer mb-4">
          <input 
            type="checkbox" 
            checked={fezQuestoes} 
            onChange={(e) => {
              setFezQuestoes(e.target.checked);
              if (e.target.checked && tempoQuestoesMinutos === 0) {
                setTempoQuestoesMinutos(Math.round(tempoInseridoMinutos / 2));
              }
            }}
            className="accent-[#39FF14] h-4 w-4"
          />
          <span className="text-sm font-medium">Dediquei parte deste tempo para Simulado/Questões</span>
        </label>

        {fezQuestoes && (
          <div className="space-y-4 bg-zinc-950/40 p-4 rounded-xl border border-zinc-900/50 mb-6">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Quantos minutos desse tempo total foram para o simulado?</label>
              <input 
                type="number" 
                value={tempoQuestoesMinutos}
                max={tempoInseridoMinutos}
                min={0}
                onChange={(e) => setTempoQuestoesMinutos(Math.min(parseInt(e.target.value) || 0, tempoInseridoMinutos))}
                className="w-full bg-black border border-zinc-800 rounded-lg p-2 text-sm text-[#39FF14] focus:outline-none"
              />
              <p className="text-[11px] text-zinc-500 mt-1 font-mono">
                Restarão {tempoInseridoMinutos - tempoQuestoesMinutos} min para a metodologia de {metodologiaAtiva}.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Qtd Questões:</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={questoesRespondidas}
                  onChange={(e) => setQuestoesRespondidas(e.target.value)}
                  className="w-full bg-black border border-zinc-800 rounded-lg p-2 text-sm focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Qtd Acertos:</label>
                <input 
                  type="number" 
                  placeholder="0"
                  value={questoesAcertadas}
                  onChange={(e) => setQuestoesAcertadas(e.target.value)}
                  className="w-full bg-black border border-zinc-800 rounded-lg p-2 text-sm text-emerald-400 focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex gap-3 justify-end mt-4">
          <button onClick={onClose} className="px-4 py-2 text-gray-400 text-sm hover:text-white cursor-pointer select-none">Cancelar</button>
          <button onClick={handleSalvarSessao} disabled={loading} className="px-5 py-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[#39FF14] text-sm font-semibold rounded-xl cursor-pointer select-none">
            {loading ? "Processando..." : "Confirmar Registro"}
          </button>
        </div>

      </div>
    </div>
  );
}
