import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { 
  Trophy, 
  Flame, 
  School, 
  Search, 
  RefreshCw, 
  AlertCircle, 
  Award, 
  Medal, 
  UserPlus, 
  Users, 
  Check, 
  Plus, 
  X, 
  UserCheck,
  ChevronRight,
  Clock,
  Sparkles,
  HelpCircle
} from 'lucide-react';

interface RankingUser {
  id: string;
  name: string;
  username: string;
  course: string;
  institution: string;
  avatar: string;
  ofensiva_atual: number;
  maior_ofensiva_ano: number;
  status_conta: string;
  email: string;
  horas_mes_atual?: number;
}

interface Connection {
  id: string;
  id_enviador: string;
  id_recebidor: string;
  status: string;
}

export default function RankingGeral() {
  const [users, setUsers] = useState<RankingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Gamification Category: anual (Ofensiva) OR mensal (Horas)
  const [rankingCategory, setRankingCategory] = useState<'anual' | 'mensal'>('anual');

  // Friendship Toggles & Adding State
  const [rankingType, setRankingType] = useState<'geral' | 'amigos'>('geral');
  const [myConnections, setMyConnections] = useState<Connection[]>([]);
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set());
  const [pendingSentIds, setPendingSentIds] = useState<Set<string>>(new Set());
  const [pendingReceivedIds, setPendingReceivedIds] = useState<Set<string>>(new Set());

  // Search/Add Friends state
  const [showAddFriendPanel, setShowAddFriendPanel] = useState(false);
  const [addFriendSearch, setAddFriendSearch] = useState('');
  const [sendingRequestToId, setSendingRequestToId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Advanced Gamification States
  const [monthlyPeriod, setMonthlyPeriod] = useState<'atual' | 'anterior'>('atual');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [friendsSubTab, setFriendsSubTab] = useState<'buscar' | 'solicitacoes'>('buscar');

  // Load current user session, all rankings, monthly statistics & friendships
  const loadData = async () => {
    setLoading(true);
    try {
      let userId: string | null = null;
      // 1. Get current user
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setCurrentUserId(user.id);
          userId = user.id;
        }
      }

      // 2. Fetch all friendships connected to user
      if (supabase && userId) {
        const { data: connectionsData, error: connError } = await supabase
          .from('amizades')
          .select('*')
          .or(`id_enviador.eq.${userId},id_recebidor.eq.${userId}`);

        if (!connError && connectionsData) {
          setMyConnections(connectionsData);
          
          const friends = new Set<string>();
          const pendingSent = new Set<string>();
          const pendingReceived = new Set<string>();

          connectionsData.forEach((conn: Connection) => {
            if (conn.status === 'amigos') {
              if (conn.id_enviador === userId) friends.add(conn.id_recebidor);
              if (conn.id_recebidor === userId) friends.add(conn.id_enviador);
            } else if (conn.status === 'pendente') {
              if (conn.id_enviador === userId) {
                pendingSent.add(conn.id_recebidor);
              } else if (conn.id_recebidor === userId) {
                pendingReceived.add(conn.id_enviador);
              }
            }
          });

          // Always include current user in their friends list so they see themselves in "Only Friends"
          friends.add(userId);

          setFriendIds(friends);
          setPendingSentIds(pendingSent);
          setPendingReceivedIds(pendingReceived);
        }
      }

      // 2.5. Fetch configured month's total study minutes & mock tests from Supabase to compute standard ranking of hours
      const now = new Date();
      let year = now.getFullYear();
      let monthIndex = now.getMonth();

      if (monthlyPeriod === 'anterior') {
        monthIndex -= 1;
        if (monthIndex < 0) {
          monthIndex = 11;
          year -= 1;
        }
      }

      const monthStr = String(monthIndex + 1).padStart(2, '0');
      const startOfMonthIso = `${year}-${monthStr}-01`;
      const lastDay = new Date(year, monthIndex + 1, 0).getDate();
      const endOfMonthIso = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

      const monthMinutesByUser: Record<string, number> = {};

      if (supabase) {
        // Query individual studying sessions of this month (strictly contained within month start and end dates)
        const { data: estudosData, error: estudosErr } = await supabase
          .from('historico_estudos')
          .select('user_id, tempo_liquido_minutos, tipo_registro')
          .gte('data_registro', startOfMonthIso)
          .lte('data_registro', endOfMonthIso);

        if (!estudosErr && estudosData) {
          estudosData.forEach((row: any) => {
            if (row.tipo_registro === 'foco_total') return; // Exclude Modo Foco Total from month hours computation
            const uid = row.user_id;
            const mins = row.tempo_liquido_minutos || 0;
            monthMinutesByUser[uid] = (monthMinutesByUser[uid] || 0) + mins;
          });
        }

        // Query mock tests sessions of this month (strictly contained within month start and end dates)
        const { data: simuladosData, error: simuladosErr } = await supabase
          .from('historico_simulados')
          .select('user_id, tempo_gasto_minutos, contabilizou_ranking')
          .gte('data_realizacao', startOfMonthIso)
          .lte('data_realizacao', endOfMonthIso);

        if (!simuladosErr && simuladosData) {
          simuladosData.forEach((row: any) => {
            if (row.contabilizou_ranking === false) return; // Exclude focus mode simulated tests from monthly statistics
            const uid = row.user_id;
            const mins = row.tempo_gasto_minutos || 0;
            monthMinutesByUser[uid] = (monthMinutesByUser[uid] || 0) + mins;
          });
        }
      }

      // 3. Fetch all profiles
      if (supabase) {
        const { data: profiles, error } = await supabase
          .from('profiles')
          .select('*');

        if (error) throw error;

        if (profiles) {
          // Map profiles and append aggregated current month's hours
          const mapped: RankingUser[] = profiles
            .map((p: any) => {
              const uId = p.id;
              const totalMins = monthMinutesByUser[uId] || 0;

              const isBanned = p.status_conta === 'banido';
              const isAnalise = p.status_conta === 'analise';

              // Zeroing out stats of banned/under analysis users (Rule 3)
              const hrs = isBanned || isAnalise ? 0 : Number((totalMins / 60).toFixed(1));
              const ofensiva = isBanned || isAnalise ? 0 : (p.ofensiva_atual || 0);
              const maiorOfensiva = isBanned || isAnalise ? 0 : (p.maior_ofensiva_ano || 0);

              return {
                id: uId,
                name: p.name || p.full_name || p.username || 'Estudante Sem Nome',
                username: p.username || '',
                course: p.course || 'Estudante',
                institution: p.institution || 'Não especificada',
                avatar: p.avatar || p.avatar_url || '',
                ofensiva_atual: ofensiva,
                maior_ofensiva_ano: maiorOfensiva,
                status_conta: p.status_conta || 'ativo',
                email: p.email || '',
                horas_mes_atual: hrs,
              };
            })
            // Exclude under analysis and banned accounts completely to hide them from interface
            .filter((u: RankingUser) => u.status_conta !== 'analise' && u.status_conta !== 'banido');

          setUsers(mapped);
        }
      }
    } catch (err) {
      console.error('Erro ao buscar dados do ranking/comunidade:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [monthlyPeriod]);

  // Show Toast helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Add friend handler
  const handleAddFriend = async (targetId: string, targetName: string) => {
    if (!currentUserId || !supabase) return;
    setSendingRequestToId(targetId);
    try {
      const { error } = await supabase
        .from('amizades')
        .insert({
          id_enviador: currentUserId,
          id_recebidor: targetId,
          status: 'pendente'
        });

      if (error) throw error;

      showToast(`Solicitação de amizade enviada para ${targetName}!`);
      
      // Update local reactive sets immediately without full re-query
      setPendingSentIds(prev => {
        const next = new Set(prev);
        next.add(targetId);
        return next;
      });
    } catch (err) {
      console.error('Erro ao enviar solicitação de amizade:', err);
      showToast('Ocorreu um erro ao tentar adicionar o amigo.');
    } finally {
      setSendingRequestToId(null);
    }
  };

  const handleAcceptFriend = async (reqUserId: string) => {
    if (!currentUserId || !supabase) return;
    try {
      const { error } = await supabase
        .from('amizades')
        .update({ status: 'amigos' })
        .eq('id_enviador', reqUserId)
        .eq('id_recebidor', currentUserId)
        .eq('status', 'pendente');

      if (error) throw error;
      showToast('Solicitação de amizade aceita com sucesso!');
      await loadData();
    } catch (err: any) {
      console.error('Erro ao aceitar amizade:', err);
      showToast('Erro ao aceitar amizade.');
    }
  };

  const handleDeclineFriend = async (reqUserId: string) => {
    if (!currentUserId || !supabase) return;
    try {
      const { error } = await supabase
        .from('amizades')
        .delete()
        .eq('id_enviador', reqUserId)
        .eq('id_recebidor', currentUserId)
        .eq('status', 'pendente');

      if (error) throw error;
      showToast('Solicitação de amizade recusada.');
      await loadData();
    } catch (err: any) {
      console.error('Erro ao recusar amizade:', err);
      showToast('Erro ao recusar amizade.');
    }
  };

  // Search users for adding friends inside community
  const potentialFriendsToSeek = users.filter((u) => {
    if (u.id === currentUserId) return false;
    const isFriend = friendIds.has(u.id);
    const isSent = pendingSentIds.has(u.id);
    const isRecv = pendingReceivedIds.has(u.id);
    
    // Support filtering by input search term
    if (!addFriendSearch) {
      return !isFriend; // Show non-friends as suggestions by default
    }
    
    const term = addFriendSearch.toLowerCase();
    const matches = (
      u.name.toLowerCase().includes(term) ||
      u.course.toLowerCase().includes(term) ||
      u.institution.toLowerCase().includes(term) ||
      u.username.toLowerCase().includes(term) ||
      u.email.toLowerCase().includes(term)
    );
    return matches;
  });

  // Filter students based on ranking toggles (Geral vs Apenas Amigos) and search inputs
  const rawFilteredByRankingType = users.filter((u) => {
    if (rankingType === 'amigos') {
      return friendIds.has(u.id);
    }
    return true;
  });

  const searchedUsers = rawFilteredByRankingType.filter((u) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      u.name.toLowerCase().includes(term) ||
      u.course.toLowerCase().includes(term) ||
      u.institution.toLowerCase().includes(term) ||
      u.username.toLowerCase().includes(term)
    );
  });

  // Dynamic sorting based on active category
  const filteredUsers = [...searchedUsers].sort((a, b) => {
    if (rankingCategory === 'anual') {
      if (b.ofensiva_atual !== a.ofensiva_atual) {
        return b.ofensiva_atual - a.ofensiva_atual;
      }
      if (b.maior_ofensiva_ano !== a.maior_ofensiva_ano) {
        return b.maior_ofensiva_ano - a.maior_ofensiva_ano;
      }
      return a.name.localeCompare(b.name);
    } else {
      const hrsA = a.horas_mes_atual || 0;
      const hrsB = b.horas_mes_atual || 0;
      if (hrsB !== hrsA) {
        return hrsB - hrsA;
      }
      if (b.ofensiva_atual !== a.ofensiva_atual) {
        return b.ofensiva_atual - a.ofensiva_atual;
      }
      return a.name.localeCompare(b.name);
    }
  });

  const topThree = filteredUsers.slice(0, 3);

  // Compute the absolute leader of the annual ranking across all registered users
  const annualLeader = [...users].sort((a, b) => b.ofensiva_atual - a.ofensiva_atual)[0];
  const annualLeaderOfensiva = annualLeader ? annualLeader.ofensiva_atual : 0;

  // Jujutsu Kaisen scheme data for medals
  const jjkCharacters: Record<'anual' | 'mensal', Record<number, {
    name: string;
    badge: string;
    description: string;
    color: string;
    bgColor: string;
    borderColor: string;
    glow: string;
    characterTitle: string;
  }>> = {
    anual: {
      1: {
        name: 'Yuji Itadori',
        badge: '✊ O INABALÁVEL',
        description: `Técnica Suprema: Punho Divergente do Hábito. Eu herdei a determinação daqueles que caíram e superei o Rei das Maldições. ${annualLeaderOfensiva} dias de foco ininterrupto construíram o meu trono.`,
        color: 'text-red-500',
        bgColor: 'from-red-950/20 via-zinc-950/90 to-zinc-950',
        borderColor: 'border-red-650/45',
        glow: 'shadow-[0_0_35px_rgba(239,68,68,0.4)] animate-black-flash ring-2 ring-red-500/30',
        characterTitle: 'Medalha de "Yuji Itadori"'
      },
      2: {
        name: 'Ryomen Sukuna',
        badge: '💀 O REI DO FOCO',
        description: 'Domínio de Expansão: Santuário Maleável de Conhecimento. Cortei todas as distractions por meses a fio, mas a persistência do protagonista acabou me superando.',
        color: 'text-rose-400',
        bgColor: 'from-rose-950/20 via-zinc-950/90 to-zinc-950',
        borderColor: 'border-rose-500/50',
        glow: 'shadow-[0_0_35px_rgba(244,63,94,0.35)] animate-sukuna-cut ring-2 ring-rose-500/30',
        characterTitle: 'Medalha de "Ryomen Sukuna"'
      },
      3: {
        name: 'Yuta Okkotsu',
        badge: '🔮 O PRODÍGIO DA CONSTÂNCIA',
        description: 'Quantidade Imensa de Energia Mental. Consegui copiar as melhores rotinas de estudo e garantir o meu lugar entre os deuses do aplicativo.',
        color: 'text-teal-300',
        bgColor: 'from-zinc-900/40 via-zinc-950/90 to-zinc-950',
        borderColor: 'border-zinc-300/60',
        glow: 'shadow-[0_0_30px_rgba(255,255,255,0.4)] animate-yuta-copy ring-2 ring-teal-400/20',
        characterTitle: 'Medalha de "Yuta Okkotsu"'
      }
    },
    mensal: {
      1: {
        name: 'Satoru Gojo',
        badge: '⚡ FOCO INFINITO',
        description: 'O Feiticeiro Mais Forte. Domínio de Expansão: Foco Infinito. Ninguém chega perto do seu tempo de estudo!',
        color: 'text-cyan-400',
        bgColor: 'from-cyan-950/20 via-zinc-950/90 to-zinc-950',
        borderColor: 'border-cyan-400/55',
        glow: 'shadow-[0_0_35px_rgba(6,182,212,0.4)] animate-gojo-infinity ring-2 ring-cyan-400/40',
        characterTitle: 'Medalha de "Satoru Gojo"'
      },
      2: {
        name: 'Kento Nanami',
        badge: '💼 O MESTRE DAS HORAS EXTRAS',
        description: 'O mestre das horas extras e do trabalho duro. Estuda com precisão cirúrgica e eficiência máxima, sem perder o ritmo.',
        color: 'text-amber-400',
        bgColor: 'from-amber-950/20 via-zinc-950/90 to-zinc-950',
        borderColor: 'border-amber-500/50',
        glow: 'shadow-[0_0_30px_rgba(245,158,11,0.35)] animate-nanami-ratio ring-2 ring-amber-500/30',
        characterTitle: 'Medalha de "Kento Nanami"'
      },
      3: {
        name: 'Toji Fushiguro',
        badge: '⚔️ FORÇA BRUTA',
        description: 'Força Bruta. Zero energia amaldiçoada, mas um monstro na preparação física e disciplina. Garantiu o pódio no volume bruto de horas.',
        color: 'text-zinc-400',
        bgColor: 'from-zinc-900/50 via-zinc-950/95 to-zinc-950',
        borderColor: 'border-zinc-700/60',
        glow: 'shadow-[0_0_25px_rgba(115,115,115,0.3)] animate-toji-brute ring-1 ring-zinc-550/30',
        characterTitle: 'Medalha de "Toji Fushiguro"'
      }
    }
  };

  // Helper avatar rendering
  const renderAvatar = (url: string, name: string, sizeClass = "w-10 h-10") => {
    if (url) {
      return (
        <img
          src={url}
          alt={name}
          className={`${sizeClass} rounded-full object-cover border border-zinc-800 shadow-md`}
          referrerPolicy="no-referrer"
          onError={(e) => {
            (e.target as HTMLElement).style.display = 'none';
          }}
        />
      );
    }
    const initials = name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase() || 'ST';
    return (
      <div className={`${sizeClass} rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-xs font-bold font-mono text-zinc-400 shadow-inner`}>
        {initials}
      </div>
    );
  };

  return (
    <div id="ranking-geral-container" className="w-full text-white space-y-6 pb-[120px]">
      
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-24 right-6 z-50 bg-zinc-950 border border-[#39FF14]/20 px-4 py-3 rounded-xl shadow-2xl text-xs text-white flex items-center gap-2 animate-in slide-in-from-bottom-5 duration-300">
          <Check className="h-4 w-4 text-[#39FF14]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header bar within the subtab */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-950 border border-zinc-900 p-5 rounded-2xl shadow-xl">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold font-mono text-[#39FF14] uppercase tracking-wider mb-2">
            🏆 Comunidade & Rankings JJK
          </div>
          <h2 className="text-xl font-bold font-sans tracking-tight text-white mb-0.5">
            Rankings de Maestria Amaldiçoada
          </h2>
          <p className="text-[11px] text-zinc-400">
            Compare seu foco diário ou volume de horas do mês e conquiste patentes oficiais de Jujutsu Kaisen!
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setShowRulesModal(true)}
            className="px-3 py-2 bg-zinc-900 hover:bg-zinc-805 border border-zinc-800 hover:border-amber-500/30 text-amber-400 font-bold text-xs rounded-xl transition active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
            title="Regras do Jogo e Sistema Anti-Fraude"
          >
            <HelpCircle className="h-4 w-4 text-amber-400 animate-pulse" />
            <span>Regras do Jogo</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddFriendPanel(!showAddFriendPanel)}
            className={`px-3 py-2 rounded-xl text-xs font-bold font-sans border transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer ${
              showAddFriendPanel
                ? 'bg-[#39FF14]/10 border-[#39FF14]/30 text-[#39FF14]'
                : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-805'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Adicionar Amigos
          </button>
          
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="bg-zinc-900 hover:bg-zinc-800 text-zinc-350 font-bold text-xs p-2 rounded-xl border border-zinc-800 transition active:scale-95 flex items-center justify-center cursor-pointer disabled:opacity-55"
            title="Atualizar dados"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#39FF14]' : 'text-zinc-400'}`} />
          </button>
        </div>
      </div>

      {/* ADD FRIEND COLLAPSIBLE PANEL */}
      {showAddFriendPanel && (
        <div className="bg-zinc-950 border border-zinc-900 p-5 rounded-2xl shadow-2xl space-y-4 animate-in slide-in-from-top-4 duration-300">
          <div className="flex items-center justify-between pb-2 border-b border-zinc-900">
            <h3 className="text-xs font-bold font-mono text-zinc-350 uppercase tracking-widest flex items-center gap-1.5">
              <UserPlus className="h-4 w-4 text-[#39FF14]" />
              Painel de Conexões e Amizades
            </h3>
            <button
              onClick={() => setShowAddFriendPanel(false)}
              className="text-zinc-500 hover:text-white transition cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Subtabs to switch between Search and Requests */}
          <div className="flex bg-zinc-905 p-1 rounded-xl border border-zinc-900">
            <button
              type="button"
              onClick={() => setFriendsSubTab('buscar')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition ${
                friendsSubTab === 'buscar'
                  ? 'bg-zinc-900 border border-zinc-800 text-emerald-400 font-extrabold'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              🔍 Buscar Novos
            </button>
            <button
              type="button"
              onClick={() => setFriendsSubTab('solicitacoes')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg cursor-pointer transition relative flex items-center justify-center gap-1.5 ${
                friendsSubTab === 'solicitacoes'
                  ? 'bg-zinc-900 border border-zinc-800 text-indigo-400 font-extrabold'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              📩 Solicitações Recebidas
              {pendingReceivedIds.size > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[8px] bg-indigo-500 text-white font-mono font-bold animate-pulse">
                  {pendingReceivedIds.size}
                </span>
              )}
            </button>
          </div>

          {friendsSubTab === 'buscar' ? (
            <>
              {/* Quick Friend Input search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Digite o nome, e-mail, curso ou nome de usuário..."
                  value={addFriendSearch}
                  onChange={(e) => setAddFriendSearch(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 px-9 py-2 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:ring-1 focus:ring-[#39FF14] transition font-sans"
                />
              </div>

              {/* Suggestions or List */}
              <div className="max-h-60 overflow-y-auto divide-y divide-zinc-900 pr-1">
                {potentialFriendsToSeek.length === 0 ? (
                  <div className="py-6 text-center text-zinc-550 text-xs italic">
                    {addFriendSearch ? 'Nenhum estudante compatível encontrado.' : 'Sem sugestões de novos amigos no momento.'}
                  </div>
                ) : (
                  potentialFriendsToSeek.slice(0, 10).map((u) => {
                    const isSent = pendingSentIds.has(u.id);
                    const isRecv = pendingReceivedIds.has(u.id);

                    return (
                      <div key={u.id} className="flex items-center justify-between py-2.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderAvatar(u.avatar, u.name, "w-8 h-8")}
                          <div className="text-left min-w-0">
                            <span className="text-xs font-bold text-zinc-200 block truncate leading-tight">
                              {u.name}
                            </span>
                            <span className="text-[9px] text-zinc-500 block truncate capitalize">
                              {u.course} • {u.institution}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 ml-3">
                          {isSent ? (
                            <span className="inline-flex items-center gap-1 text-[9px] font-bold font-mono uppercase bg-zinc-900 text-zinc-500 px-2.5 py-1 rounded-lg border border-zinc-800">
                              Pendente
                            </span>
                          ) : isRecv ? (
                            <div className="flex gap-1.5 items-center">
                              <button
                                onClick={() => handleAcceptFriend(u.id)}
                                className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-[9px] font-bold rounded-lg transition active:scale-95 cursor-pointer"
                              >
                                ACEITAR
                              </button>
                              <button
                                onClick={() => handleDeclineFriend(u.id)}
                                className="px-2 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 font-mono text-[9px] font-bold rounded-lg transition active:scale-95 cursor-pointer"
                              >
                                RECUSAR
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => handleAddFriend(u.id, u.name)}
                              disabled={sendingRequestToId === u.id}
                              className="px-2.5 py-1 bg-[#39FF14] hover:bg-[#2ae00b] text-black font-black text-[10px] font-mono rounded-lg transition-all active:scale-95 cursor-pointer disabled:opacity-50 inline-flex items-center gap-1 shadow-md shadow-emerald-500/5"
                            >
                              {sendingRequestToId === u.id ? (
                                'Enviando...'
                              ) : (
                                <>
                                  <Plus className="h-3 w-3 text-black stroke-[3]" />
                                  ADICIONAR
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            /* SOLICITACOES RECEBIDAS ONLY */
            <div className="max-h-60 overflow-y-auto divide-y divide-[#1e1e1e] pr-1">
              {users.filter(u => pendingReceivedIds.has(u.id)).length === 0 ? (
                <div className="py-8 text-center text-zinc-500 text-xs italic">
                  Nenhuma solicitação de amizade pendente no momento.
                </div>
              ) : (
                users.filter(u => pendingReceivedIds.has(u.id)).map((u) => {
                  return (
                    <div key={u.id} className="flex items-center justify-between py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {renderAvatar(u.avatar, u.name, "w-8 h-8")}
                        <div className="text-left min-w-0">
                          <span className="text-xs font-bold text-zinc-200 block truncate leading-tight">
                            {u.name}
                          </span>
                          <span className="text-[9px] text-zinc-500 block truncate capitalize">
                            {u.course} • {u.institution}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ml-3">
                        <button
                          onClick={() => handleAcceptFriend(u.id)}
                          className="px-2.5 py-1.5 bg-[#39FF14] hover:bg-emerald-450 text-black font-black text-[9px] font-mono rounded-lg transition active:scale-95 cursor-pointer shadow-md"
                        >
                          ACEITAR
                        </button>
                        <button
                          onClick={() => handleDeclineFriend(u.id)}
                          className="px-2.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 font-mono text-[9px] font-bold rounded-lg transition active:scale-95 cursor-pointer"
                        >
                          RECUSAR
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* FILTER CONTROLS FOR RANKING (All Users VS Friends Only) & (Ofensiva Anual VS Horas do Mês) */}
      <div className="flex flex-col xl:flex-row gap-4 justify-between items-stretch xl:items-center bg-zinc-900/10 p-4 rounded-2xl border border-zinc-800/40">
        
        {/* Toggle General VS Friends */}
        <div id="ranking-toggle-container" className="bg-zinc-950 p-1 rounded-xl border border-zinc-900 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRankingType('geral')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              rankingType === 'geral'
                ? 'bg-[#39FF14] text-black font-extrabold shadow-md shadow-emerald-500/5'
                : 'text-zinc-400 hover:text-white bg-transparent'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            Geral ({filteredUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setRankingType('amigos')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
              rankingType === 'amigos'
                ? 'bg-[#39FF14] text-black font-extrabold shadow-md shadow-emerald-505/5'
                : 'text-zinc-400 hover:text-white bg-transparent'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Meus Amigos ({Array.from(friendIds).length ? Array.from(friendIds).length - 1 : 0})
          </button>
        </div>

        {/* JJK Switcher (Ofensiva Anual vs Horas Mensais) */}
        <div id="ranking-category-container" className="bg-zinc-950 p-1 rounded-xl border border-zinc-900 inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setRankingCategory('anual')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-none flex items-center justify-center gap-1.5 ${
              rankingCategory === 'anual'
                ? 'bg-orange-500/20 border border-orange-500/40 text-orange-400 font-extrabold shadow-[0_0_15px_rgba(249,115,22,0.15)]'
                : 'text-zinc-400 hover:text-white bg-transparent border border-transparent'
            }`}
          >
            <Flame className="h-3.5 w-3.5 text-orange-500 fill-orange-500" />
            Ofensiva Anual (Dias)
          </button>
          <button
            type="button"
            onClick={() => setRankingCategory('mensal')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex-1 sm:flex-none flex items-center justify-center gap-1.5 ${
              rankingCategory === 'mensal'
                ? 'bg-cyan-500/20 border border-cyan-500/40 text-cyan-400 font-extrabold shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                : 'text-zinc-400 hover:text-white bg-transparent border border-transparent'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-cyan-450" />
            Horas do Mês
          </button>
        </div>

        {/* MONTH INTERVAL SELECTION GROUP SHOWN CONDITIONALLY */}
        {rankingCategory === 'mensal' && (
          <div className="bg-zinc-950 p-1 rounded-xl border border-zinc-900 inline-flex items-center gap-1 animate-in fade-in slide-in-from-left-2 duration-150">
            <button
              type="button"
              onClick={() => setMonthlyPeriod('atual')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition active:scale-[0.98] cursor-pointer ${
                monthlyPeriod === 'atual'
                  ? 'bg-cyan-500/10 border border-cyan-500/25 text-cyan-400'
                  : 'text-zinc-500 hover:text-zinc-350 bg-transparent border border-transparent'
              }`}
            >
              📅 Mês Atual
            </button>
            <button
              type="button"
              onClick={() => setMonthlyPeriod('anterior')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black tracking-wider uppercase transition active:scale-[0.98] cursor-pointer ${
                monthlyPeriod === 'anterior'
                  ? 'bg-cyan-500/10 border border-cyan-500/25 text-cyan-400'
                  : 'text-zinc-500 hover:text-zinc-350 bg-transparent border border-transparent'
              }`}
            >
              ⏮️ Mês Anterior
            </button>
          </div>
        )}

        {/* Input for searching users in the active list */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
          <input
            type="text"
            placeholder="Filtrar nesta lista..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full xl:w-56 bg-zinc-950 border border-zinc-900 px-8 py-1.5 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-hidden focus:ring-1 focus:ring-[#39FF14] transition-all font-sans"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-r-2 border-emerald-500 mb-3" />
          <p className="text-xs font-semibold font-mono text-zinc-500 animate-pulse">Sincronizando energia amaldiçoada do Supabase...</p>
        </div>
      ) : (
        <>
          {/* Top 3 Spotlight Podium */}
          {topThree.length > 0 ? (
            <div className="flex flex-row items-end justify-center w-full gap-2 sm:gap-4 md:gap-6 pt-6 pb-2 max-w-3xl mx-auto select-none">
              
              {/* SECOND PLACE (Left Side) */}
              <div className="flex-1 flex flex-col justify-end h-full">
                {topThree[1] ? (() => {
                  const char = jjkCharacters[rankingCategory][2];
                  return (
                    <div key="podium-2" className={`bg-gradient-to-b ${char.bgColor} ${char.borderColor} border rounded-2xl p-3 sm:p-5 flex flex-col items-center text-center relative ${char.glow} transform hover:-translate-y-1.5 transition-all duration-300 min-h-[320px] sm:min-h-[380px] md:min-h-[400px]`}>
                      
                      {/* Character tag */}
                      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 text-[9px] sm:text-[10px] font-mono font-bold border border-zinc-850 bg-zinc-950/90 text-zinc-350 px-3 py-1 rounded-full flex items-center gap-1 shadow-md tracking-wider uppercase whitespace-nowrap z-10 transition-all">
                        <span>🥈 2º LUGAR</span>
                      </div>

                      <div className="relative mt-8">
                        <div className={`rounded-full p-0.5 relative ${rankingCategory === 'anual' ? 'animate-sukuna-cut' : 'animate-nanami-ratio'}`}>
                          {renderAvatar(topThree[1].avatar, topThree[1].name, `w-10 h-10 sm:w-14 sm:h-14 ring-4 ${rankingCategory === 'anual' ? 'ring-rose-500/50' : 'ring-amber-500/50'}`)}
                        </div>
                        <div className="absolute -bottom-1 -right-0.5 bg-zinc-400 text-black font-black font-mono text-[9px] sm:text-[10px] w-4.5 h-4.5 sm:w-5.5 sm:h-5.5 rounded-full flex items-center justify-center border-2 border-zinc-950 shadow-md z-10">
                          2
                        </div>
                      </div>

                      <h3 className="font-bold text-xs sm:text-sm text-white mt-3 truncate max-w-full">
                        {topThree[1].name}
                      </h3>
                      
                      <div className="flex flex-col items-center gap-1 mt-2 w-full">
                        {/* Linha 1: O Nome do Prêmio correspondente em destaque */}
                        <span className={`text-[9.5px] sm:text-[10.5px] font-black font-mono ${char.color} max-w-full truncate`}>
                          {char.characterTitle}
                        </span>
                        {/* Linha 2: O Título/Subtítulo correspondente em cor reativa ou verde do tema */}
                        <span className="text-[8.5px] sm:text-[10px] font-mono font-black tracking-wider text-[#39FF14] drop-shadow-[0_0_5px_rgba(57,255,20,0.3)] uppercase truncate max-w-full">
                          {char.badge}
                        </span>
                        {/* Linha 3: O texto descritivo e as aspas lógicas do personagem */}
                        <p className="text-[8px] sm:text-[9.5px]/snug text-zinc-400 italic px-1 line-clamp-3 mt-1 font-sans">
                          "{char.description}"
                        </p>
                      </div>

                      <div className="mt-auto pt-3 w-full flex justify-center">
                        <div className="bg-zinc-950/80 px-2 sm:px-4 py-1.5 border border-zinc-900 rounded-xl flex items-center gap-1.5 shadow-inner">
                          {rankingCategory === 'mensal' ? (
                            <>
                              <Clock className="h-3.5 w-3.5 text-amber-405 shrink-0" />
                              <span className="text-[10px] sm:text-xs font-black font-mono text-zinc-200">
                                {topThree[1].horas_mes_atual || 0} h
                              </span>
                            </>
                          ) : (
                            <>
                              <Flame className="h-3.5 w-3.5 text-orange-500 fill-orange-500 shrink-0" />
                              <span className="text-[10px] sm:text-xs font-black font-mono text-zinc-200">
                                {topThree[1].ofensiva_atual} d
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="border border-dashed border-zinc-800 rounded-2xl min-h-[320px] sm:min-h-[380px] flex items-center justify-center text-zinc-655 text-[10px] font-mono">
                    Vago
                  </div>
                )}
              </div>

              {/* FIRST PLACE (Exact Center, Visually Tallest!) */}
              <div className="flex-1 flex flex-col justify-end h-full z-10 scale-102 xs:scale-105">
                {topThree[0] && (() => {
                  const char = jjkCharacters[rankingCategory][1];
                  return (
                    <div key="podium-1" className={`bg-gradient-to-b ${char.bgColor} ${char.borderColor} border-2 rounded-2xl p-4 sm:p-6 flex flex-col items-center text-center relative ${char.glow} transform hover:-translate-y-2.5 transition-all duration-300 ring-4 ring-emerald-500/5 min-h-[370px] sm:min-h-[430px] md:min-h-[460px]`}>
                      
                      {/* Character tag */}
                      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 text-[9px] sm:text-[10px] font-mono font-bold border border-zinc-800 bg-zinc-950/90 text-zinc-300 px-3 py-1 rounded-full flex items-center gap-1 shadow-lg tracking-wider uppercase whitespace-nowrap z-10">
                        <span>🏆 1º LUGAR</span>
                      </div>

                      <div className="relative mt-8">
                        {rankingCategory === 'anual' ? (
                          <div className="rounded-full animate-black-flash p-0.5 relative">
                            {renderAvatar(topThree[0].avatar, topThree[0].name, "w-14 h-14 sm:w-20 sm:h-20")}
                          </div>
                        ) : (
                          <div className="rounded-full animate-gojo-infinity p-0.5 relative">
                            {renderAvatar(topThree[0].avatar, topThree[0].name, "w-14 h-14 sm:w-20 sm:h-20")}
                          </div>
                        )}
                        <div className="absolute -bottom-1 -right-0.5 bg-[#39FF14] text-black font-black font-mono text-xs w-5.5 h-5.5 sm:w-6.5 sm:h-6.5 rounded-full flex items-center justify-center border-2 border-zinc-950 shadow-md animate-bounce">
                          1
                        </div>
                      </div>

                      <h3 className="font-extrabold text-xs sm:text-base text-white mt-3 truncate max-w-full">
                        {topThree[0].name}
                      </h3>

                      <div className="flex flex-col items-center gap-1 mt-2 w-full">
                        {/* Linha 1: O Nome do Prêmio correspondente em destaque */}
                        <span className={`text-[10px] sm:text-xs font-black font-mono ${char.color} max-w-full truncate`}>
                          {char.characterTitle}
                        </span>
                        {/* Linha 2: O Título/Subtítulo correspondente em cor reativa ou verde do tema */}
                        <span className="text-[9px] sm:text-[11px] font-mono font-black tracking-widest text-[#39FF14] drop-shadow-[0_0_5px_rgba(57,255,20,0.3)] uppercase truncate max-w-full">
                          {char.badge}
                        </span>
                        {/* Linha 3: O texto descritivo e as aspas lógicas do personagem */}
                        <p className="text-[8px] sm:text-[9.5px]/snug text-zinc-400 italic px-2 line-clamp-3 mt-1 font-sans">
                          "{char.description}"
                        </p>
                      </div>

                      <div className="mt-auto pt-3 w-full flex justify-center">
                        <div className="bg-black px-3 sm:px-5 py-2 rounded-xl border border-[#39FF14]/15 flex items-center gap-1.5 shadow-md">
                          {rankingCategory === 'mensal' ? (
                            <>
                              <Clock className="h-4 w-4 text-[#39FF14] shrink-0" />
                              <span className="text-[10px] sm:text-sm font-black font-mono text-[#39FF14] drop-shadow-[0_0_8px_rgba(57,255,20,0.4)] animate-pulse">
                                {topThree[0].horas_mes_atual || 0} H!
                              </span>
                            </>
                          ) : (
                            <>
                              <Flame className="h-4 w-4 text-orange-500 fill-orange-500 shrink-0" />
                              <span className="text-[10px] sm:text-sm font-black font-mono text-[#39FF14] drop-shadow-[0_0_8px_rgba(57,255,20,0.4)]">
                                {topThree[0].ofensiva_atual} D!
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* THIRD PLACE (Right Side, Shortest) */}
              <div className="flex-1 flex flex-col justify-end h-full">
                {topThree[2] ? (() => {
                  const char = jjkCharacters[rankingCategory][3];
                  return (
                    <div key="podium-3" className={`bg-gradient-to-b ${char.bgColor} ${char.borderColor} border rounded-2xl p-3 sm:p-5 flex flex-col items-center text-center relative ${char.glow} transform hover:-translate-y-1.5 transition-all duration-300 min-h-[320px] sm:min-h-[380px] md:min-h-[400px]`}>
                      
                      {/* Character tag */}
                      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 text-[9px] sm:text-[10px] font-mono font-bold border border-zinc-850 bg-zinc-950/90 text-zinc-350 px-3 py-1 rounded-full flex items-center gap-1 shadow-md tracking-wider uppercase whitespace-nowrap z-10 transition-all">
                        <span>🥉 3º LUGAR</span>
                      </div>

                      <div className="relative mt-8">
                        <div className={`rounded-full p-0.5 relative ${rankingCategory === 'anual' ? 'animate-yuta-copy' : 'animate-toji-brute'}`}>
                          {renderAvatar(topThree[2].avatar, topThree[2].name, `w-10 h-10 sm:w-14 sm:h-14 ring-4 ${rankingCategory === 'anual' ? 'ring-slate-200/50' : 'ring-zinc-700/50'}`)}
                        </div>
                        <div className="absolute -bottom-1 -right-0.5 bg-zinc-600 text-white font-black font-mono text-[9px] sm:text-[10px] w-4.5 h-4.5 sm:w-5.5 sm:h-5.5 rounded-full flex items-center justify-center border-2 border-zinc-950 shadow-md z-10">
                          3
                        </div>
                      </div>

                      <h3 className="font-bold text-xs sm:text-sm text-white mt-3 truncate max-w-full">
                        {topThree[2].name}
                      </h3>
                      
                      <div className="flex flex-col items-center gap-1 mt-2 w-full">
                         {/* Linha 1: O Nome do Prêmio correspondente em destaque */}
                        <span className={`text-[9.5px] sm:text-[10.5px] font-black font-mono ${char.color} max-w-full truncate`}>
                          {char.characterTitle}
                        </span>
                        {/* Linha 2: O Título/Subtítulo correspondente em cor reativa ou verde do tema */}
                        <span className="text-[8.5px] sm:text-[10px] font-mono font-black tracking-wider text-[#39FF14] drop-shadow-[0_0_5px_rgba(57,255,20,0.3)] uppercase truncate max-w-full">
                          {char.badge}
                        </span>
                        {/* Linha 3: O texto descritivo e as aspas lógicas do personagem */}
                        <p className="text-[8px] sm:text-[9.5px]/snug text-zinc-400 italic px-1 line-clamp-3 mt-1 font-sans">
                          "{char.description}"
                        </p>
                      </div>

                      <div className="mt-auto pt-3 w-full flex justify-center">
                        <div className="bg-zinc-950/80 px-2 sm:px-4 py-1.5 border border-zinc-900 rounded-xl flex items-center gap-1.5 shadow-inner">
                          {rankingCategory === 'mensal' ? (
                            <>
                              <Clock className="h-3.5 w-3.5 text-cyan-405 shrink-0" />
                              <span className="text-[10px] sm:text-xs font-black font-mono text-zinc-200">
                                {topThree[2].horas_mes_atual || 0} h
                              </span>
                            </>
                          ) : (
                            <>
                              <Flame className="h-3.5 w-3.5 text-orange-550 fill-orange-555 shrink-0" />
                              <span className="text-[10px] sm:text-xs font-black font-mono text-zinc-200">
                                {topThree[2].ofensiva_atual} d
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })() : (
                  <div className="border border-dashed border-zinc-800 rounded-2xl min-h-[320px] sm:min-h-[380px] flex items-center justify-center text-zinc-655 text-[10px] font-mono">
                    Vago
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="p-12 text-center bg-zinc-950 border border-zinc-900 rounded-2xl">
              <AlertCircle className="h-8 w-8 text-zinc-650 mx-auto mb-2" />
              <p className="text-xs text-zinc-550 italic font-sans animate-pulse">Sua guilda de amigos está vazia. Adicione estudantes acima!</p>
            </div>
          )}

          {/* List display */}
          {filteredUsers.length > 0 && (
            <div className="bg-zinc-950 border border-zinc-900 rounded-2xl overflow-hidden shadow-xl">
              <div className="px-5 py-3.5 border-b border-zinc-900 bg-zinc-950 flex items-center justify-between">
                <span className="text-xs font-bold font-mono text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-yellow-400" />
                  Quadro Geral de Estudantes ({filteredUsers.length})
                </span>
                <span className="text-[10px] font-bold text-[#39FF14] font-mono tracking-wide uppercase bg-emerald-500/10 px-2.5 py-0.5 rounded-lg border border-emerald-500/20 whitespace-nowrap">
                  {rankingCategory === 'anual' ? '🔥 Por Ofensiva' : '⚡ Por Volume de Horas'}
                </span>
              </div>

              <div className="divide-y divide-zinc-900 overflow-y-auto max-h-[350px]">
                {filteredUsers.map((u, index) => {
                  const rank = index + 1;
                  const isSelf = u.id === currentUserId;
                  const isAFriend = friendIds.has(u.id);

                  return (
                    <div
                      key={u.id}
                      className={`flex items-center justify-between px-5 py-3.5 transition duration-150 ${
                        isSelf
                          ? 'bg-[#39FF14]/5 border-y border-[#39FF14]/10 shadow-inner'
                          : 'hover:bg-zinc-900/20'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Rank indicator */}
                        <div className="w-5 flex items-center justify-center shrink-0">
                          {rank === 1 ? (
                            <span className="text-xs font-black text-amber-400 font-mono">1º</span>
                          ) : rank === 2 ? (
                            <span className="text-xs font-black text-zinc-400 font-mono">2º</span>
                          ) : rank === 3 ? (
                            <span className="text-xs font-black text-orange-700 font-mono">3º</span>
                          ) : (
                            <span className="text-[10px] font-bold text-zinc-650 font-mono">{rank}º</span>
                          )}
                        </div>

                        {rank === 1 ? (
                          rankingCategory === 'anual' ? (
                            <div className="rounded-full animate-black-flash p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-red-500/35")}
                            </div>
                          ) : (
                            <div className="rounded-full animate-gojo-infinity p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-cyan-400/35")}
                            </div>
                          )
                        ) : rank === 2 ? (
                          rankingCategory === 'anual' ? (
                            <div className="rounded-full animate-sukuna-cut p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-rose-500/35")}
                            </div>
                          ) : (
                            <div className="rounded-full animate-nanami-ratio p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-amber-500/35")}
                            </div>
                          )
                        ) : rank === 3 ? (
                          rankingCategory === 'anual' ? (
                            <div className="rounded-full animate-yuta-copy p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-slate-200/35")}
                            </div>
                          ) : (
                            <div className="rounded-full animate-toji-brute p-0.5 relative">
                              {renderAvatar(u.avatar, u.name, "w-8.5 h-8.5 ring-2 ring-zinc-700/35")}
                            </div>
                          )
                        ) : (
                          renderAvatar(u.avatar, u.name, "w-8.5 h-8.5")
                        )}

                        <div className="min-w-0 text-left">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-xs font-bold truncate ${
                              u.status_conta === 'banido'
                                ? 'text-red-400/80 line-through'
                                : isSelf
                                  ? 'text-[#39FF14] font-black'
                                  : 'text-zinc-200'
                            }`}>
                              {u.name}
                            </span>
                            {u.status_conta === 'banido' && (
                              <span className="text-[7.5px] font-gray-500 font-extrabold font-mono tracking-wider px-1.5 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded">
                                🚫 SUSPENSO POR FRAUDE (7 Dias)
                              </span>
                            )}
                            {isSelf && u.status_conta !== 'banido' && (
                              <span className="text-[8px] font-bold font-mono tracking-widest uppercase px-1.5 py-0.2 bg-[#39FF14] text-black rounded-sm">
                                VOCÊ
                              </span>
                            )}
                            {!isSelf && isAFriend && u.status_conta !== 'banido' && (
                              <span className="text-[8px] font-bold font-mono tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1 py-0.1 rounded-sm">
                                Amigo
                              </span>
                            )}
                          </div>
                          
                          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 mt-0.5 text-[10px] text-zinc-500">
                            <span className="truncate max-w-[120px] sm:max-w-none text-zinc-400">{u.course}</span>
                            <span className="hidden sm:inline text-zinc-800">•</span>
                            <div className="flex items-center gap-1 truncate text-zinc-500">
                              <School className="h-2.5 w-2.5 shrink-0 text-zinc-550" />
                              <span className="truncate max-w-[100px] sm:max-w-none">{u.institution}</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 ml-4 font-mono">
                        {rankingCategory === 'mensal' ? (
                          <div className="text-right">
                            <div className="flex items-center justify-end gap-1 text-sm font-black text-[#39FF14] drop-shadow-[0_0_10px_rgba(57,255,20,0.35)]">
                              <Clock className="h-3.5 w-3.5 text-[#39FF14]" />
                              <span>{u.horas_mes_atual || 0}h</span>
                            </div>
                            <span className="text-[8.5px] font-bold uppercase tracking-wider text-zinc-500 block">
                              Mês Atual
                            </span>
                          </div>
                        ) : (
                          <div className="text-right">
                            <div className="flex items-center justify-end gap-1 text-xs font-bold text-orange-400">
                              <Flame className={`h-3 w-3 fill-orange-400 ${u.ofensiva_atual > 0 ? 'animate-pulse' : ''}`} />
                              <span className="font-extrabold">{u.ofensiva_atual}</span>
                            </div>
                            <span className="text-[8px] uppercase tracking-wider text-zinc-650 block">
                              Dias
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* TRANSPARENCY RULES MODAL POPUP */}
      {showRulesModal && (
        <div className="fixed inset-0 bg-black/93 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-zinc-950 border border-amber-500/30 p-6 sm:p-8 rounded-2xl max-w-lg w-full text-left space-y-5 shadow-[0_0_80px_rgba(245,158,11,0.15)] animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-zinc-900 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center">
                  <HelpCircle className="h-4.5 w-4.5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white font-sans uppercase tracking-wider">
                    📜 Regras Oficiais do Jogo
                  </h3>
                  <p className="text-[10px] text-zinc-500 font-mono">LogStudy Gamification & Anti-Fraud Suite</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="text-zinc-500 hover:text-white transition cursor-pointer p-1.5 rounded-lg bg-zinc-900 border border-zinc-850"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 text-zinc-300 text-xs font-sans leading-relaxed">
              {/* Section 1 */}
              <div className="space-y-1">
                <h4 className="font-bold text-amber-400 font-mono text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                  🔥 1. OFENSIVA ANUAL (STREAK - ANUAL)
                </h4>
                <p className="text-[11px] text-zinc-400 pl-4">
                  Zera no dia **1º de janeiro** de cada ano. Mede o número de dias seguidos que você estudou ativamente. Lançamentos manuais também contam para a Ofensiva (pelo esforço despendido), desde que efetuados estritamente na data de hoje.
                </p>
              </div>

              {/* Section 2 */}
              <div className="space-y-1">
                <h4 className="font-bold text-emerald-400 font-mono text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                  ⚡ 2. VOLUME DE HORAS (MENSAL)
                </h4>
                <p className="text-[11px] text-zinc-400 pl-4">
                  Zera no dia **1º de cada mês**. Separado nas abas **Mês Atual** e **Mês Anterior**. Conta a somatória líquida de todas as suas sessões de estudo. Estudantes em suspensão/banidos por fraude são zerados neste ranking e sua chama de ofensiva é apagada.
                </p>
              </div>

              {/* Section 3 */}
              <div className="space-y-1">
                <h4 className="font-bold text-indigo-400 font-mono text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                  🔒 3. SEGURANÇA E BLOQUEIO DE RETROATIVOS
                </h4>
                <div className="text-[11px] text-zinc-400 pl-4 space-y-1">
                  <p>• **Sem Lançamentos Retroativos**: O calendário de datas no registro manual é travado em "Hoje" para impedir que usuários lancem estudos fictícios de dias passados.</p>
                  <p>• **Janela AM/PM**: É permitido registrar no máximo **1 estudo manual para o período AM** e **1 estudo manual para o período PM** por dia.</p>
                  <p>• **Teto Diário de 16 horas**: Para coibir fraude extrema, o sistema limita a somatória diária de estudos de um estudante a no máximo **16 horas líquidas**. Qualquer tentativa de ultrapassar o teto gerará alerta e bloqueio.</p>
                </div>
              </div>

              {/* Section 4 */}
              <div className="space-y-1">
                <h4 className="font-bold text-purple-400 font-mono text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                  ⏱️ 4. CRONÔMETRO E MODOS DE CRONOMETRAGEM
                </h4>
                <div className="text-[11px] text-zinc-400 pl-4 space-y-1">
                  <p>• **Modo Competitivo (Padrão)**: Ativa o monitoramento "Modo Netflix" com auditorias periódicas em 1h, 3h e 5h de foco contínuo. Exige que o estudante clique em "Estou Presente" ao ouvir o som para manter o cronômetro rodando. Alimenta todos os rankings.</p>
                  <p>• **Modo Foco Total**: Silencioso e sem alertas de auditoria. Ideal para concentração profunda, mas os tempos registrados neste modo **não contam para o Ranking Mensal de Horas** por razões técnicas de segurança.</p>
                </div>
              </div>

              {/* Section 5 */}
              <div className="space-y-1">
                <h4 className="font-bold text-red-400 font-mono text-[11px] uppercase tracking-wide flex items-center gap-1.5">
                  🚫 5. SISTEMA DE CONEXÕES E BANIMENTOS
                </h4>
                <p className="text-[11px] text-zinc-400 pl-4">
                  O aplicativo possui auditoria autônoma de velocidade nas resoluções e tempo estudado. Contas suspensas perdem os pontos da semana, têm as chamas zeradas por **7 dias**, e levam a identificação visual de suspensão por fraude em toda a rede.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-900">
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="w-full bg-amber-550/20 border border-amber-500/30 hover:bg-amber-500 hover:text-black hover:border-transparent text-amber-400 font-extrabold text-xs py-3 rounded-xl transition duration-150 cursor-pointer uppercase tracking-widest font-mono"
              >
                Compreendi as Diretrizes
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
