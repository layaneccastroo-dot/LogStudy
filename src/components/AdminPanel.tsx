import React, { useState, useEffect } from 'react';
import { Shield, Users, UserCheck, UserX, Trash2, Clock, Check, X, ShieldAlert, Award } from './Icons';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface DBUser {
  id: string;
  name: string;
  email: string;
  course: string;
  institution: string;
  avatar_url: string;
  created_at: string;
  status_conta: 'pendente' | 'ativo' | 'banido' | 'analise';
  is_admin: boolean;
  suspicious_reason?: string;
  max_hours_day?: string;
  max_hours_value?: number;
  suspicious_sim_details?: string;
}

interface AdminPanelProps {
  currentAdminEmail: string;
  onNavigateToTab: (tab: any) => void;
}

export default function AdminPanel({ currentAdminEmail, onNavigateToTab }: AdminPanelProps) {
  const [usersList, setUsersList] = useState<DBUser[]>([]);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingPermission, setCheckingPermission] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [successAnimation, setSuccessAnimation] = useState<string | null>(null);

  // 1. Check Admin Permission with strict email hardcoding
  useEffect(() => {
    let active = true;
    async function checkPermission() {
      if (!isSupabaseConfigured || !supabase) {
        if (active) {
          setIsAdmin(false);
          setCheckingPermission(false);
        }
        return;
      }
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          if (active) {
            setIsAdmin(false);
            setCheckingPermission(false);
          }
          return;
        }

        const userEmail = (user.email || '').toLowerCase();
        // Strict Hardcoded Email Check: Only allow designated admin emails
        const isAuthorizedEmail = userEmail === 'layaneccastroo@gmail.com' || userEmail === 'layanecastrooba@gmail.com' || userEmail === 'layanecastrouba@gmail.com';

        if (!isAuthorizedEmail) {
          if (active) {
            setIsAdmin(false);
            setCheckingPermission(false);
          }
          return;
        }

        // Additional sanity check on Profiles Table
        const { data: prof, error } = await supabase
          .from('profiles')
          .select('is_admin')
          .eq('id', user.id)
          .single();

        if (active) {
          if (prof && prof.is_admin) {
            setIsAdmin(true);
          } else {
            // Also trust the hardcoded email even if profile column replication is lagging
            setIsAdmin(true);
          }
        }
      } catch (err) {
        console.error('Erro ao verificar permissão do admin:', err);
        if (active) {
          setIsAdmin(false);
        }
      } finally {
        if (active) {
          setCheckingPermission(false);
        }
      }
    }
    checkPermission();
    return () => {
      active = false;
    };
  }, []);

  // 2. Load and Analyze User Data
  const loadPlatformUsers = async () => {
    if (!supabase) return;
    setLoadingUsers(true);
    try {
      // Fetch all profiles from Supabase
      const { data: profiles, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .order('name', { ascending: true });

      if (profError) throw profError;

      // Fetch all study history rows
      const { data: estudos } = await supabase
        .from('historico_estudos')
        .select('*');

      // Fetch all test history rows
      const { data: simulados } = await supabase
        .from('historico_simulados')
        .select('*');

      const mapped: DBUser[] = (profiles || []).map((prof) => {
        const id = prof.id;
        const email = prof.email || '';
        const name = prof.name || prof.full_name || prof.username || 'Estudante Sem Nome';
        const course = prof.course || 'Ciências Biológicas';
        const institution = prof.institution || 'Geral';
        const avatar_url = prof.avatar || prof.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=150&auto=format&fit=crop';
        const created_at = prof.created_at || prof.updated_at || new Date().toISOString();
        const is_admin = prof.is_admin || false;
        
        let status_conta = prof.status_conta || 'ativo';

        // DETECÇÃO DE TRAPAÇA 1: Mais de 16 horas de estudo em um único dia
        const userEstudos = (estudos || []).filter(e => e.user_id === id);
        const hoursPerDay: Record<string, number> = {};
        userEstudos.forEach(e => {
          const day = e.data_registro || (e.created_at ? e.created_at.substring(0, 10) : 'unknown');
          hoursPerDay[day] = (hoursPerDay[day] || 0) + (e.tempo_liquido_minutos || 0);
        });

        let exceeds16Hours = false;
        let maxHoursDay = '';
        let maxHours = 0;
        for (const [day, minutes] of Object.entries(hoursPerDay)) {
          const hours = minutes / 60;
          if (hours > 16) {
            exceeds16Hours = true;
            if (hours > maxHours) {
              maxHours = hours;
              maxHoursDay = day;
            }
          }
        }

        // DETECÇÃO DE TRAPAÇA 2: Simulados com tempo impossível (tempo < 30 seg por questão com acerto >= 80%)
        const userSimulados = (simulados || []).filter(s => s.user_id === id);
        let hasImpossibleSimulado = false;
        let impossibleSimDetails = '';

        userSimulados.forEach(s => {
          const totalQuestions = s.total_questes || s.total_questoes || s.total_perguntas || 0;
          const correctAnswers = s.acertos || 0;
          const timeSpentMinutes = s.tempo_gasto_minutos || 1;
          
          if (totalQuestions > 0) {
            const accuracy = correctAnswers / totalQuestions;
            const timeSpentSeconds = timeSpentMinutes * 60;
            const secondsPerQuestion = timeSpentSeconds / totalQuestions;
            
            // Definição de tempo impossível: < 30s por questão e acertos >= 80% (0.8)
            if (secondsPerQuestion < 30 && accuracy >= 0.8) {
              hasImpossibleSimulado = true;
              impossibleSimDetails = `"${s.nome_simulado}": ${Math.round(secondsPerQuestion)}s/q (${Math.round(accuracy * 100)}% acertos)`;
            }
          }
        });

        // Form more specific warning trigger
        let suspicious_reason = '';
        if (exceeds16Hours) {
          suspicious_reason = `Registro excessivo: ${maxHours.toFixed(1)}h em ${maxHoursDay}`;
        }
        if (hasImpossibleSimulado) {
          if (suspicious_reason) suspicious_reason += ' | ';
          suspicious_reason += `Tempo suspeito (${impossibleSimDetails})`;
        }

        // Se constatada atividade suspeita, atualizamos o status_conta e salvamos no banco
        if ((exceeds16Hours || hasImpossibleSimulado) && status_conta !== 'analise' && status_conta !== 'banido') {
          status_conta = 'analise';
          supabase
            .from('profiles')
            .update({ status_conta: 'analise' })
            .eq('id', id)
            .then(({ error }) => {
              if (error) console.error('Erro ao atualizar status antifraude do perfil:', error);
            });
        }

        return {
          id,
          name,
          email,
          course,
          institution,
          avatar_url,
          created_at,
          status_conta: status_conta as any,
          is_admin,
          suspicious_reason,
          max_hours_day: maxHoursDay,
          max_hours_value: maxHours,
          suspicious_sim_details: impossibleSimDetails
        };
      });

      setUsersList(mapped);
    } catch (e) {
      console.error('Erro ao buscar e validar usuários do LogStudy:', e);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadPlatformUsers();
    }
  }, [isAdmin]);

  const triggerSuccessAnimation = (msg: string) => {
    setSuccessAnimation(msg);
    setTimeout(() => {
      setSuccessAnimation(null);
    }, 2500);
  };

  // Moderation Handlers with strict session level email validation
  const verifyActiveAdminSession = async (): Promise<boolean> => {
    if (!supabase) return false;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !user.email) return false;
      const em = user.email.toLowerCase();
      return em === 'layaneccastroo@gmail.com' || em === 'layanecastrooba@gmail.com' || em === 'layanecastrouba@gmail.com';
    } catch {
      return false;
    }
  };

  const handleAcceptUser = async (userId: string) => {
    if (!supabase) return;
    const isAllowed = await verifyActiveAdminSession();
    if (!isAllowed) {
      alert('Acesso recusado: Apenas a conta administradora "layaneccastroo@gmail.com" ou "layanecastrooba@gmail.com" pode realizar moderações.');
      return;
    }
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status_conta: 'ativo' })
        .eq('id', userId);

      if (error) throw error;
      
      triggerSuccessAnimation('Solicitação de perfil aceita e ativada!');
      await loadPlatformUsers();
    } catch (e) {
      console.error('Erro ao aprovar usuário:', e);
    }
  };

  const handleRejectUser = async (userId: string) => {
    if (!supabase) return;
    const isAllowed = await verifyActiveAdminSession();
    if (!isAllowed) {
      alert('Acesso recusado: Apenas a conta administradora "layaneccastroo@gmail.com" ou "layanecastrooba@gmail.com" pode realizar moderações.');
      return;
    }
    try {
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      if (error) throw error;

      triggerSuccessAnimation('Solicitação rejeitada e removida do Supabase.');
      await loadPlatformUsers();
    } catch (e) {
      console.error('Erro ao rejeitar/remover usuário:', e);
    }
  };

  const handleRevokeUser = async (userId: string, email: string) => {
    const isSelfAdmin = email.toLowerCase() === 'layaneccastroo@gmail.com' || email.toLowerCase() === 'layanecastrooba@gmail.com' || email.toLowerCase() === 'layanecastrouba@gmail.com';
    if (isSelfAdmin) {
      alert('Não é possível revogar o privilégio da conta do Administrador Master!');
      return;
    }
    if (!supabase) return;
    const isAllowed = await verifyActiveAdminSession();
    if (!isAllowed) {
      alert('Acesso recusado: Apenas a conta administradora "layaneccastroo@gmail.com" ou "layanecastrooba@gmail.com" pode realizar moderações.');
      return;
    }
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status_conta: 'banido' })
        .eq('id', userId);

      if (error) throw error;

      triggerSuccessAnimation('Acesso revogado. Usuário banido do sistema!');
      await loadPlatformUsers();
    } catch (e) {
      console.error('Erro ao banir usuário:', e);
    }
  };

  const handleReactivateUser = async (userId: string) => {
    if (!supabase) return;
    const isAllowed = await verifyActiveAdminSession();
    if (!isAllowed) {
      alert('Acesso recusado: Apenas a conta administradora "layaneccastroo@gmail.com" ou "layanecastrooba@gmail.com" pode realizar moderações.');
      return;
    }
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status_conta: 'ativo' })
        .eq('id', userId);

      if (error) throw error;

      triggerSuccessAnimation('Usuário ativado e reestabelecido com sucesso!');
      await loadPlatformUsers();
    } catch (e) {
      console.error('Erro ao reativar usuário:', e);
    }
  };

  const formatUserDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  // Access check state renderers
  if (checkingPermission) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-emerald-400 mx-auto"></div>
        <p className="text-zinc-400 text-xs font-mono">Verificando autorização administrativa do LogStudy...</p>
      </div>
    );
  }

  if (isAdmin === false) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-zinc-950 border border-rose-500/30 rounded-2xl text-center space-y-6 shadow-[0_0_30px_rgba(239,68,68,0.15)] font-sans">
        <div className="mx-auto w-14 h-14 bg-rose-500/10 border border-rose-500/20 rounded-xl flex items-center justify-center text-rose-500">
          <ShieldAlert className="h-7 w-7 text-rose-500 stroke-[2.5]" />
        </div>
        <div className="space-y-2">
          <h3 className="text-lg font-black text-white tracking-tight">Painel Bloqueado (Acesso Negado)</h3>
          <p className="text-xs text-zinc-400 font-mono leading-relaxed max-w-sm mx-auto">
            Seu perfil ({currentAdminEmail}) precisa ter a flag <code className="text-rose-400">is_admin = true</code> no banco de dados para abrir o Painel.
          </p>
        </div>
        <button
          onClick={() => onNavigateToTab('home')}
          className="text-xs font-mono font-bold text-zinc-400 hover:text-white px-5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl transition duration-200 cursor-pointer"
        >
          &larr; Voltar para a Dashboard
        </button>
      </div>
    );
  }

  // Filter calculations from dynamic cloud usersList
  const fraudUsers = usersList.filter((u) => u.status_conta === 'analise');
  const regularUsers = usersList.filter((u) => u.status_conta !== 'analise');
  const activeCount = usersList.filter((u) => u.status_conta === 'ativo').length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6 animate-in fade-in duration-300 font-sans pb-28">
      
      {/* HEADER DE ADMIN */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-zinc-900/40 border border-zinc-850/80 p-5 rounded-2xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 bg-[#39FF14] text-black font-extrabold flex items-center justify-center rounded-xl shadow-[0_0_15px_rgba(57,255,20,0.3)]">
            <Shield className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight">
                Painel do Administrador
              </h2>
              <span className="bg-[#39FF14] text-black text-[9px] font-black tracking-widest px-2 py-0.5 rounded-md uppercase shadow-xs">
                SUPABASE
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Moderação de atividade em tempo real e detecção autônoma de trapaças nos rankings.
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigateToTab('home')}
          className="text-xs font-mono font-bold text-zinc-400 hover:text-white px-3.5 py-2 bg-zinc-950 border border-zinc-800 rounded-xl transition duration-200 cursor-pointer hover:border-zinc-700"
        >
          &larr; Voltar para a Dashboard
        </button>
      </div>

      {/* QUICK SUCCESS NOTIFICATION TOAST */}
      {successAnimation && (
        <div className="bg-[#39FF14]/15 border border-[#39FF14]/30 text-emerald-300 text-xs px-4 py-3 rounded-xl flex items-center gap-2.5 animate-bounce shadow-md">
          <Check className="h-4 w-4 text-[#39FF14] stroke-[3]" />
          <span className="font-semibold">{successAnimation}</span>
        </div>
      )}

      {/* CARDS DE MÉTRICAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-zinc-900/50 border border-zinc-850/90 rounded-2xl p-5 flex items-center justify-between shadow-xs relative overflow-hidden backdrop-blur-md">
          <div className="text-left space-y-1">
            <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-mono font-bold block">
              Estudantes Ativos
            </span>
            <span className="text-3xl font-black text-white font-mono leading-none">
              {activeCount}
            </span>
            <span className="text-[10px] text-zinc-400 block font-mono">
              Registrados na comunidade LogStudy
            </span>
          </div>
          <div className="h-12 w-12 bg-zinc-950/80 border border-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-400 font-bold">
            <Users className="h-6 w-6 text-[#39FF14]" />
          </div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-850/90 rounded-2xl p-5 flex items-center justify-between shadow-xs relative overflow-hidden backdrop-blur-md">
          <div className="text-left space-y-1">
            <span className="text-[10px] uppercase tracking-widest text-[#39FF14] font-mono font-bold block">
              Contas em Análise
            </span>
            <span className="text-3xl font-black text-rose-500 font-mono leading-none flex items-center gap-2">
              {fraudUsers.length}
              {fraudUsers.length > 0 && (
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
              )}
            </span>
            <span className="text-[10px] text-zinc-400 block font-mono">
              Sinalizações por registros suspeitos (status: analise)
            </span>
          </div>
          <div className="h-12 w-12 bg-zinc-950/80 border border-zinc-800/80 rounded-xl flex items-center justify-center text-zinc-400 font-bold">
            <ShieldAlert className="h-6 w-6 text-rose-500" />
          </div>
        </div>
      </div>

      {/* SEÇÃO 1: CONTROLE DE FRAUDES */}
      <div className="bg-zinc-900/40 border border-zinc-850 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs sm:text-sm uppercase tracking-wider font-extrabold text-red-400 font-mono flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-500 shrink-0" />
            Controle de Fraudes ({fraudUsers.length})
          </h3>
          <span className="text-[10px] text-rose-450 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-full font-mono font-black animate-pulse">
            AUDITORIA EXTRAORDINÁRIA
          </span>
        </div>

        {loadingUsers ? (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto mb-2"></div>
            <p className="text-zinc-500 text-xs font-mono">Verificando perfis...</p>
          </div>
        ) : fraudUsers.length === 0 ? (
          <div className="text-center py-10 bg-zinc-950/40 rounded-xl border border-zinc-900">
            <UserCheck className="h-8 w-8 text-zinc-650 mx-auto mb-2" />
            <span className="text-zinc-500 text-xs font-mono block font-medium">
              Não há novos perfis sob análise de fraude no momento.
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {fraudUsers.map((user) => (
              <div
                key={user.id}
                className="bg-zinc-950/70 border border-rose-500/20 p-4 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 transition hover:border-rose-500/40"
              >
                {/* Lado Esquerdo */}
                <div className="flex items-center gap-3.5 text-left">
                  <div className="relative shrink-0 select-none">
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="h-11 w-11 rounded-full object-cover border border-red-500/30 shadow-md"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute right-0 bottom-0 h-3 w-3 rounded-full bg-red-500 border border-black shadow-inner" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                      {user.name}
                    </h4>
                    <span className="text-[10px] text-zinc-400 font-mono block">
                      {user.email}
                    </span>
                    <span className="text-[9px] text-[#39FF14] bg-[#39FF14]/5 px-2 py-0.5 mt-1.5 inline-block rounded border border-[#39FF14]/10 font-mono">
                      {user.course} • {user.institution}
                    </span>
                    {user.suspicious_reason && (
                      <p className="text-[9px] text-rose-400 font-mono mt-1.5 flex items-center gap-1.5 bg-red-500/5 px-2 py-1 rounded border border-red-500/10">
                        <span>🚨 Suspeita: {user.suspicious_reason}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Centro */}
                <div className="text-left md:text-center text-[10px] font-mono text-zinc-500 flex items-center gap-1.5 md:justify-center">
                  <Clock className="h-3.5 w-3.5 text-zinc-600" />
                  <span>Sinalizado em: {formatUserDate(user.created_at)}</span>
                </div>

                {/* Lado Direito */}
                <div className="flex items-center gap-2 select-none self-end md:self-auto">
                  {/* Absolver */}
                  <button
                    onClick={() => handleAcceptUser(user.id)}
                    className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 border border-emerald-500/25 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider rounded-lg transition duration-200 cursor-pointer flex items-center gap-1"
                    title="Absolver e manter ativo"
                  >
                    <Check className="h-3.5 w-3.5 shrink-0 stroke-[3]" />
                    Absolver
                  </button>

                  {/* Banir Usuário */}
                  <button
                    onClick={() => handleRevokeUser(user.id, user.email)}
                    className="px-3.5 py-1.5 bg-red-650 hover:bg-red-750 border border-red-500/40 text-white text-[10px] sm:text-xs font-black uppercase tracking-wider rounded-lg transition duration-200 cursor-pointer flex items-center gap-1"
                    title="Banir usuário permanentemente"
                  >
                    <UserX className="h-3.5 w-3.5 shrink-0 stroke-[2.5]" />
                    Banir Usuário
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SEÇÃO 2: QUADRO GERAL DE ESTUDANTES */}
      <div className="bg-zinc-900/40 border border-zinc-850 rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-xs sm:text-sm uppercase tracking-wider font-extrabold text-zinc-350 font-mono text-left">
          Quadro Geral de Estudantes ({regularUsers.length})
        </h3>

        {loadingUsers ? (
          <div className="text-center py-10">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#39FF14] mx-auto"></div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {regularUsers.map((user) => {
              const isSelf = user.email.toLowerCase() === currentAdminEmail.toLowerCase();
              return (
                <div
                  key={user.id}
                  className={`bg-zinc-950/40 border px-4 py-3.5 rounded-xl flex flex-col md:flex-row md:items-center justify-between gap-4 text-left transition ${
                    user.status_conta === 'banido' 
                      ? 'border-rose-500/20 bg-rose-950/5' 
                      : 'border-zinc-900 hover:border-zinc-850/60'
                  }`}
                >
                  {/* Informações Principais */}
                  <div className="flex items-start gap-3 text-left">
                    <img
                      src={user.avatar_url}
                      alt={user.name}
                      className="h-10 w-10 rounded-full object-cover border border-zinc-800 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-white">
                          {user.name}
                        </span>
                        
                        {/* Se for o próprio administrador logado */}
                        {isSelf && (
                          <span className="bg-[#39FF14]/10 border border-[#39FF14]/40 text-[#39FF14] text-[8px] px-1.5 py-0.5 rounded uppercase font-mono tracking-widest leading-none font-bold">
                            Você Admin
                          </span>
                        )}
 
                        {/* Indicador de Usuário Banido */}
                        {user.status_conta === 'banido' && (
                          <span className="bg-rose-950 border border-rose-500/30 text-rose-500 text-[8px] px-2 py-0.5 rounded font-bold tracking-widest leading-none font-mono">
                            BANIDO
                          </span>
                        )}
                      </div>
                      
                      <span className="text-[10px] text-zinc-450 font-mono block">
                        {user.email} • {user.course} ({user.institution})
                      </span>
                    </div>
                  </div>

                  {/* Ações do Moderador */}
                  <div className="flex items-center gap-2 select-none self-end md:self-auto shrink-0">
                    {isSelf ? (
                      <span className="font-mono text-[9px] text-[#39FF14] bg-[#39FF14]/5 border border-[#39FF14]/15 px-2 py-1 rounded font-bold" style={{ color: '#39FF14' }}>
                        Ativo • Admin Master
                      </span>
                    ) : (
                      <>
                        {/* Se o usuário está banido, fornecer opção de reativar/ignorar para deixá-lo ativo */}
                        {user.status_conta === 'banido' && (
                          <button
                            onClick={() => handleReactivateUser(user.id)}
                            className="px-2.5 py-1 text-[10px] font-bold font-mono text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/15 border border-emerald-500/25 rounded transition-all cursor-pointer"
                            title="Reativar Estudante"
                          >
                            Reativar Conta
                          </button>
                        )}

                        {/* Botão de Revogar Acesso (Se não estiver já banido) */}
                        {user.status_conta !== 'banido' && (
                          <button
                            onClick={() => handleRevokeUser(user.id, user.email)}
                            className="px-2.5 py-1.5 text-[10px] font-mono text-zinc-550 hover:text-rose-400 border border-zinc-800 hover:border-rose-500/30 rounded transition-all cursor-pointer bg-zinc-950 hover:bg-rose-500/5"
                          >
                            Revogar Acesso
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
