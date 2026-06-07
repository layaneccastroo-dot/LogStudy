import React, { useState, useEffect, useCallback } from 'react';
import { Bell, X } from './components/Icons';
import Header from './components/Header';
import Navigation, { TabType } from './components/Navigation';
import HomeDashboard from './components/HomeDashboard';
import TempoTracker from './components/TempoTracker';
import SimuladosTracker from './components/SimuladosTracker';
import AgendaCalendar from './components/AgendaCalendar';
import AnaliseEstudos from './components/AnaliseEstudos';
import MateriasManager from './components/MateriasManager';
import UserProfile from './components/UserProfile';
import SettingsView from './components/SettingsView';
import AuthScreens from './components/AuthScreens';
import AdminPanel from './components/AdminPanel';
import RankingGeral from './components/RankingGeral';
import ResetPasswordScreen from './components/ResetPasswordScreen';

import { GlobalState, StudySession, Simulado, AgendaEvent, Discipline } from './types';
import { INITIAL_STATE } from './data';
import { isSupabaseConfigured, supabase, supabaseService } from './lib/supabase';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('home');

  // Path Router for Strict Redirection or /redefinir-senha checking
  const [currentPath, setCurrentPath] = useState<string>(() => {
    return window.location.pathname;
  });

  useEffect(() => {
    const handleUrlChange = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handleUrlChange);
    
    // Check if the URL has Supabase hash fragment indicating a recovery token (e.g. type=recovery)
    const hash = window.location.hash;
    if (hash.includes('type=recovery') || hash.includes('access_token=')) {
      window.history.replaceState({}, '', '/redefinir-senha');
      setCurrentPath('/redefinir-senha');
    }
    
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
    };
  }, []);

  // Auth States
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('logstudy_authenticated') === 'true';
  });

  const [bannedMessage, setBannedMessage] = useState<string | null>(null);

  const [userEmail, setUserEmail] = useState<string>(() => {
    return localStorage.getItem('logstudy_useremail') || 'layaneccastroo@gmail.com';
  });

  const [userCourse, setUserCourse] = useState<string>(() => {
    return localStorage.getItem('logstudy_usercourse') || 'Estudante de Ciências Biológicas';
  });

  const [userInstitution, setUserInstitution] = useState<string>(() => {
    return localStorage.getItem('logstudy_userinstitution') || 'Histologia e Cinesiologia';
  });

  // Load state from localStorage or fallback
  const [state, setState] = useState<GlobalState>(() => {
    try {
      const saved = localStorage.getItem('logstudy_state');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading state', e);
    }
    return INITIAL_STATE;
  });

  // Load profile from localStorage or fallback
  const [userName, setUserName] = useState(() => {
    return localStorage.getItem('logstudy_username') || 'Layane de Carvalho Castro';
  });

  const [userAvatar, setUserAvatar] = useState(() => {
    return (
      localStorage.getItem('logstudy_useravatar') ||
      'https://lh3.googleusercontent.com/aida-public/AB6AXuAaCmDC0beQAx3AdaI1WP6BlgJ930jAOIrUFy9x4rxO-M8YtsLIzZnfh_9Pf6DL-U_QuEizQf6bf_zAFjJijQvELS-rLalnDhBY1jPkRc-9Ld7pNcsSnLx9urJasZGQW-yBwre3MU4CsnQXFMenGCM5e_7O33S7P9BTm0Ssa9lRVhlh-vF_q8X-oIT67dN6RBF0YchEFUYJ-QNS4gWYyS18RITpjVTTZt9MhwPOeJbUQK_j9vKlK4v8XxGtC7WN7SSM9T1oYxwSX3eZ'
    );
  });

  const [isAnnualLeader, setIsAnnualLeader] = useState<boolean>(false);
  const [isMonthlyLeader, setIsMonthlyLeader] = useState<boolean>(false);
  const [annualRank, setAnnualRank] = useState<number | null>(null);
  const [monthlyRank, setMonthlyRank] = useState<number | null>(null);

  // Track preselected discipline triggers in Cronometro
  const [preselectedDiscId, setPreselectedDiscId] = useState<string | undefined>(undefined);

  // Track preselected simulated values from scheduling redirects
  const [preselectedSimName, setPreselectedSimName] = useState<string | undefined>(undefined);
  const [preselectedSimDisc, setPreselectedSimDisc] = useState<string | undefined>(undefined);

  // Notifications State
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);

  // Fetch real notifications dynamically from Supabase and verify active modules/Anki
  const loadRealNotifications = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const userId = session?.user?.id;
      if (!userId) return;

      // 1. Fetch user profile config to verify Anki & settings
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      // Check dismissed IDs
      const dismissedIds = JSON.parse(localStorage.getItem(`dismissed_notifs_${userId}`) || '[]');

      // 2. Fetch pending friend requests from 'amizades' table
      let rawRequests: any[] = [];
      let usedTable = 'amizades';
      
      const { data: amizadesData, error: amizadesError } = await supabase
        .from('amizades')
        .select('*')
        .eq('id_recebidor', userId)
        .eq('status', 'pendente');

      if (!amizadesError && amizadesData) {
        rawRequests = amizadesData;
      } else {
        // Fallback to 'friends' table
        const { data: friendsData, error: friendsError } = await supabase
          .from('friends')
          .select('*')
          .eq('receiver_id', userId)
          .eq('status', 'pending');
          
        if (!friendsError && friendsData) {
          usedTable = 'friends';
          rawRequests = friendsData.map(f => ({
            id: f.id,
            id_enviador: f.sender_id || f.id_enviador,
            id_recebidor: f.receiver_id || f.id_recebidor,
            status: f.status,
            created_at: f.created_at
          }));
        }
      }

      let parsedFriendRequests: any[] = [];
      if (rawRequests.length > 0) {
        const senderIds = rawRequests.map(r => r.id_enviador).filter(Boolean);
        if (senderIds.length > 0) {
          const { data: profilesData } = await supabase
            .from('profiles')
            .select('id, full_name, username, avatar_url, email')
            .in('id', senderIds);
            
          if (profilesData) {
            parsedFriendRequests = rawRequests.map(req => {
              const p = profilesData.find(u => u.id === req.id_enviador);
              return {
                id: String(req.id),
                dbTable: usedTable,
                type: 'friend_request',
                user: p?.full_name || p?.username || 'Estudante do LogStudy',
                email: p?.email || 'estudante@logstudy.com',
                avatar: p?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150',
                text: 'enviou uma solicitação de amizade para você.',
                time: 'Solicitação pendente',
                read: false,
                status: 'pending' as const
              };
            });
          }
        }
      }

      // 3. Compute dynamic Ranking alert
      const now = new Date();
      // Calculate start of current week (Monday)
      const dayOfWeek = now.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const startOfWeek = new Date(now.setDate(now.getDate() + diffToMonday));
      startOfWeek.setHours(0, 0, 0, 0);
      const startOfWeekIso = startOfWeek.toISOString().split('T')[0];

      // Fetch study logs of this week for comparison
      const { data: weekStudies, error: studiesError } = await supabase
        .from('historico_estudos')
        .select('user_id, tempo_liquido_minutos')
        .gte('data_registro', startOfWeekIso);

      // Check if there are other friendships or users connected
      const { data: activeFriendships } = await supabase
        .from('amizades')
        .select('*')
        .or(`id_enviador.eq.${userId},id_recebidor.eq.${userId}`);

      const friendIds = (activeFriendships || [])
        .map(f => f.id_enviador === userId ? f.id_recebidor : f.id_enviador)
        .filter(Boolean);

      let parsedRankingAlerts: any[] = [];
      const hasRealFriends = friendIds.length > 0;

      if (hasRealFriends && !studiesError && weekStudies && weekStudies.length > 0) {
        const totals: { [uid: string]: number } = {};
        weekStudies.forEach(s => {
          const uid = s.user_id;
          const mins = Number(s.tempo_liquido_minutos || 0);
          totals[uid] = (totals[uid] || 0) + mins;
        });

        const userMinutes = totals[userId] || 0;
        // Only compare against friends
        const higherFriendIds = Object.keys(totals).filter(uid => friendIds.includes(uid) && totals[uid] > userMinutes);

        if (higherFriendIds.length > 0) {
          const { data: compProfiles } = await supabase
            .from('profiles')
            .select('id, full_name, username')
            .in('id', higherFriendIds);

          if (compProfiles && compProfiles.length > 0) {
            const sortedComps = compProfiles.map(p => ({
              ...p,
              minutes: totals[p.id] || 0
            })).sort((a, b) => b.minutes - a.minutes);

            const chiefComp = sortedComps[0];
            const chiefHours = (chiefComp.minutes / 60).toFixed(1);
            const userHours = (userMinutes / 60).toFixed(1);

            parsedRankingAlerts.push({
              id: `ranking_${chiefComp.id}`,
              type: 'ranking_alert',
              text: `⚠️ Alerta de Competitividade: ${chiefComp.full_name || chiefComp.username || 'Um amigo'} subiu no ranking e está na sua frente com ${chiefHours}h líquidas de estudo esta semana! Você tem ${userHours}h. Ative o cronômetro para retomar o foco!`,
              time: 'Visto agora',
              read: false
            });
          }
        }
      }

      // Default Motivational Alert (for Solo status or leader status)
      if (parsedRankingAlerts.length === 0) {
        if (hasRealFriends) {
          parsedRankingAlerts.push({
            id: 'ranking_leader',
            type: 'ranking_alert',
            text: '🏆 Parabéns! Você é o líder em foco entre seus amigos esta semana! Continue firme registrando seus estudos para segurar o primeiro lugar.',
            time: 'Mensagem diária de foco',
            read: false
          });
        } else {
          const motivationalMessages = [
            "✨ Foque no progresso, não na perfeição. Cada minuto cronometrado aproxima você dos seus objetivos!",
            "🚀 Seu único oponente é você mesmo ontem. Registre seus tempos e veja sua evolução diária!",
            "💡 Consistência bate talento: continue alimentando seu cronômetro do LogStudy todos os dias para bater suas metas!"
          ];
          const randomMsg = motivationalMessages[Math.floor(new Date().getDate() % motivationalMessages.length)];
          parsedRankingAlerts.push({
            id: 'ranking_solo',
            type: 'ranking_alert',
            text: randomMsg,
            time: 'Mensagem diária de foco',
            read: false
          });
        }
      }

      // 4. Dynamic Goal Notification based on REAL materias and real active goals > 0
      let goalNotification = null;
      const activeDisciplines = state.disciplines || [];
      const disciplinesWithGoals = activeDisciplines.filter(d => Number(d.weeklyGoalHours || 0) > 0);

      if (disciplinesWithGoals.length > 0) {
        // Compute progress for each matter listed in user State
        const progresses = disciplinesWithGoals.map(d => {
          const disciplineSessions = (state.sessions || []).filter(s => 
            s.disciplineId === d.id && 
            s.date >= startOfWeekIso
          );
          const totalMinutes = disciplineSessions.reduce((acc, s) => acc + Number(s.durationMin || 0), 0);
          const completedHrs = parseFloat((totalMinutes / 60).toFixed(1));
          const goalHrs = Number(d.weeklyGoalHours);
          const pct = Math.round((completedHrs / goalHrs) * 100);
          return { d, completedHrs, goalHrs, pct };
        });

        // Get one active progress that has some minutes logged
        const activeProgresses = progresses.filter(p => p.pct > 0).sort((a, b) => b.pct - a.pct);
        if (activeProgresses.length > 0) {
          const best = activeProgresses[0];
          goalNotification = {
            id: `goal_alert_${best.d.id}`,
            type: 'goal_alert',
            text: best.pct >= 100
              ? `🔥 Excelente trabalho! Meta Batida! Você concluiu 100% da sua meta semanal de ${best.d.name} (${best.completedHrs}h de ${best.goalHrs}h planejadas).`
              : `🔥 Muito bem! Você já cumpriu ${best.pct}% da sua meta semanal de ${best.d.name} (${best.completedHrs}h de ${best.goalHrs}h planejadas). Continue firme!`,
            time: 'Progresso dinâmico',
            read: localStorage.getItem(`read_notif_goal_${best.d.id}_${userId}`) === 'true'
          };
        }
      }

      // 5. Dynamic Local Anki Connection check
      let ankiNotification = null;
      if (profile && profile.anki_conectado) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 1200); // 1.2s rapid abort timeout so we don't block
          const res = await fetch('http://127.0.0.1:8765', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'deckNames', version: 6 }),
            signal: controller.signal
          });
          clearTimeout(timeoutId);
          if (res.ok) {
            const responseData = await res.json();
            const decks = responseData.result || [];
            if (decks.length > 0) {
              const realDeck = decks[0]; // grab the user's real deck from local Anki Connect
              ankiNotification = {
                id: 'anki_alert_dynamic',
                type: 'anki_alert',
                text: `📅 Integração Anki: Detectamos cartões para revisar no seu deck real "${realDeck}". Que tal dar uma revisada rápida?`,
                time: 'Sincronizado via HTTP local',
                read: localStorage.getItem(`read_notif_anki_alert_dynamic_${userId}`) === 'true'
              };
            }
          }
        } catch (ankiErr) {
          console.log('Anki local is offline or CORS blocked. Notification will not be shown.');
        }
      }

      const rawCombined = [...parsedFriendRequests, ...parsedRankingAlerts].filter(n => !dismissedIds.includes(n.id));

      // 6. Fetch agenda events for today of category 'Prova'
      let agendaNotification = null;
      if (isSupabaseConfigured && supabase) {
        try {
          const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
          const { data: agendaEvents } = await supabase
            .from('agenda')
            .select('*')
            .eq('user_id', userId)
            .eq('categoria', 'Prova')
            .eq('data_evento', todayStr);

          if (agendaEvents && agendaEvents.length > 0) {
            const firstExam = agendaEvents[0];
            agendaNotification = {
              id: `agenda_exam_${firstExam.id}`,
              type: 'agenda_exam_alert',
              text: `📝 Sua prova de "${firstExam.titulo}" está próxima (HOJE)! Deseja iniciar um Simulado focado nesta matéria agora?`,
              time: 'Hoje',
              read: localStorage.getItem(`read_notif_agenda_exam_${firstExam.id}_${userId}`) === 'true',
              materia_id: firstExam.materia_id,
              titulo: firstExam.titulo
            };
          }
        } catch (agendaErr) {
          console.warn('Erro ao carregar alertas de agenda:', agendaErr);
        }
      }

      const extraAlerts = [];
      if (goalNotification && !dismissedIds.includes(goalNotification.id)) {
        extraAlerts.push(goalNotification);
      }
      if (ankiNotification && !dismissedIds.includes(ankiNotification.id)) {
        extraAlerts.push(ankiNotification);
      }
      if (agendaNotification && !dismissedIds.includes(agendaNotification.id)) {
        extraAlerts.push(agendaNotification);
      }

      setNotifications([...rawCombined, ...extraAlerts]);
    } catch (e) {
      console.warn('Erro ao carregar notificações reais:', e);
    }
  }, [state, isSupabaseConfigured]);

  const checkLeadershipStatuses = useCallback(async (userId: string) => {
    if (!supabase) return;
    try {
      // 1. Fetch profiles
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, name, full_name, username, ofensiva_atual, maior_ofensiva_ano, status_conta');
      
      if (error) throw error;
      if (!profiles) return;

      const activeProfiles = profiles.filter(
        p => p.status_conta !== 'analise' && p.status_conta !== 'banido'
      );

      // 2. Fetch monthly stats
      const now = new Date();
      const year = now.getFullYear();
      const monthIndex = now.getMonth();
      const monthStr = String(monthIndex + 1).padStart(2, '0');
      const startOfMonthIso = `${year}-${monthStr}-01`;
      const lastDay = new Date(year, monthIndex + 1, 0).getDate();
      const endOfMonthIso = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;

      const monthMinutesByUser: Record<string, number> = {};

      const { data: estudosData } = await supabase
        .from('historico_estudos')
        .select('user_id, tempo_liquido_minutos, tipo_registro')
        .gte('data_registro', startOfMonthIso)
        .lte('data_registro', endOfMonthIso);

      if (estudosData) {
        estudosData.forEach((row: any) => {
          if (row.tipo_registro === 'foco_total') return;
          const uid = row.user_id;
          const mins = row.tempo_liquido_minutos || 0;
          monthMinutesByUser[uid] = (monthMinutesByUser[uid] || 0) + mins;
        });
      }

      const { data: simuladosData } = await supabase
        .from('historico_simulados')
        .select('user_id, tempo_gasto_minutos, contabilizou_ranking')
        .gte('data_realizacao', startOfMonthIso)
        .lte('data_realizacao', endOfMonthIso);

      if (simuladosData) {
        simuladosData.forEach((row: any) => {
          if (row.contabilizou_ranking === false) return;
          const uid = row.user_id;
          const mins = row.tempo_gasto_minutos || 0;
          monthMinutesByUser[uid] = (monthMinutesByUser[uid] || 0) + mins;
        });
      }

      // --- ANNUAL RANK SORTING ---
      const sortedAnnual = [...activeProfiles].sort((a, b) => {
        const oA = a.ofensiva_atual || 0;
        const oB = b.ofensiva_atual || 0;
        if (oB !== oA) return oB - oA;

        const moA = a.maior_ofensiva_ano || 0;
        const moB = b.maior_ofensiva_ano || 0;
        if (moB !== moA) return moB - moA;

        const nameA = a.name || a.full_name || a.username || '';
        const nameB = b.name || b.full_name || b.username || '';
        return nameA.localeCompare(nameB);
      });

      // Find user rank
      const myAnnualIndex = sortedAnnual.findIndex(p => p.id === userId);
      if (myAnnualIndex !== -1) {
        const u = sortedAnnual[myAnnualIndex];
        const score = u.ofensiva_atual || 0;
        if (score > 0 && myAnnualIndex < 3) {
          const rank = myAnnualIndex + 1;
          setAnnualRank(rank);
          setIsAnnualLeader(rank === 1);
        } else {
          setAnnualRank(null);
          setIsAnnualLeader(false);
        }
      } else {
        setAnnualRank(null);
        setIsAnnualLeader(false);
      }

      // --- MONTHLY RANK SORTING ---
      const mappedMonthly = activeProfiles.map(p => {
        const totalMins = monthMinutesByUser[p.id] || 0;
        const hrs = Number((totalMins / 60).toFixed(1));
        return {
          ...p,
          horas: hrs
        };
      });

      const sortedMonthly = mappedMonthly.sort((a, b) => {
        if (b.horas !== a.horas) return b.horas - a.horas;

        const oA = a.ofensiva_atual || 0;
        const oB = b.ofensiva_atual || 0;
        if (oB !== oA) return oB - oA;

        const nameA = a.name || a.full_name || a.username || '';
        const nameB = b.name || b.full_name || b.username || '';
        return nameA.localeCompare(nameB);
      });

      const myMonthlyIndex = sortedMonthly.findIndex(p => p.id === userId);
      if (myMonthlyIndex !== -1) {
        const u = sortedMonthly[myMonthlyIndex];
        const score = u.horas || 0;
        if (score > 0 && myMonthlyIndex < 3) {
          const rank = myMonthlyIndex + 1;
          setMonthlyRank(rank);
          setIsMonthlyLeader(rank === 1);
        } else {
          setMonthlyRank(null);
          setIsMonthlyLeader(false);
        }
      } else {
        setMonthlyRank(null);
        setIsMonthlyLeader(false);
      }

    } catch (err) {
      console.error('Error checking leadership auras in App:', err);
    }
  }, []);

  const handleApproveFriend = async (id: string, name: string) => {
    if (isSupabaseConfigured && supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const notif = notifications.find(n => n.id === id);
        const tbl = notif?.dbTable || 'amizades';
        const isAmizades = tbl === 'amizades';

        const { error } = await supabase
          .from(tbl)
          .update({ status: isAmizades ? 'amigos' : 'accepted' })
          .eq('id', id);

        if (error) {
          console.error('Erro ao aceitar amizade no Supabase:', error);
        }
      }
    }

    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, status: 'accepted' as const, read: true, text: `Você aceitou a solicitação de amizade de ${name}!` } : n)
    );
  };

  const handleDeclineFriend = async (id: string, name: string) => {
    if (isSupabaseConfigured && supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const notif = notifications.find(n => n.id === id);
        const tbl = notif?.dbTable || 'amizades';
        const isAmizades = tbl === 'amizades';

        const { error } = await supabase
          .from(tbl)
          .update({ status: isAmizades ? 'recusado' : 'declined' })
          .eq('id', id);

        if (error) {
          console.error('Erro ao recusar amizade no Supabase:', error);
        }
      }
    }

    setNotifications(prev =>
      prev.map(n => n.id === id ? { ...n, status: 'declined' as const, text: `Solicitação de amizade de ${name} recusada.` } : n)
    );
  };

  const handleDismissNotification = async (id: string) => {
    if (isSupabaseConfigured && supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const dismissedIds = JSON.parse(localStorage.getItem(`dismissed_notifs_${user.id}`) || '[]');
        if (!dismissedIds.includes(id)) {
          dismissedIds.push(id);
          localStorage.setItem(`dismissed_notifs_${user.id}`, JSON.stringify(dismissedIds));
        }
      }
    }
    setNotifications(prev => prev.filter(n => n.id !== id));
  };

  const handleMarkAllRead = async () => {
    if (isSupabaseConfigured && supabase) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        notifications.forEach(n => {
          if (!n.read) {
            localStorage.setItem(`read_notif_${n.id}_${user.id}`, 'true');
          }
        });
      }
    }
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  // Supabase Initial Auth & Fetch Sync Check
  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          // Verify user status on database before allowing entry (anti-cheat verification)
          supabase
            .from('profiles')
            .select('status_conta, name, course, institution, avatar_url')
            .eq('id', session.user.id)
            .maybeSingle()
            .then(async ({ data: profile }) => {
              if (profile && profile.status_conta === 'banido') {
                setBannedMessage("Sua conta foi suspensa por violação dos termos de uso (Suspeita de fraude nos registros).");
                setIsAuthenticated(false);
                localStorage.setItem('logstudy_authenticated', 'false');
                await supabase.auth.signOut();
                return;
              }

              // Normal flow
              setIsAuthenticated(true);
              localStorage.setItem('logstudy_authenticated', 'true');
              setUserEmail(session.user.email || '');
              loadRealNotifications();
              checkLeadershipStatuses(session.user.id);

              if (profile) {
                if (profile.name) setUserName(profile.name);
                if (profile.course) setUserCourse(profile.course);
                if (profile.institution) setUserInstitution(profile.institution);
                if (profile.avatar_url) setUserAvatar(profile.avatar_url);
              }

              // Re-pull and override in background if there's latest remote data
              supabaseService.pullUserState(session.user.id).then((pulled) => {
                if (pulled) {
                  setState(prev => ({
                    ...prev,
                    ...pulled
                  }));
                  checkLeadershipStatuses(session.user.id);
                }
              });
            });
        }
      });
    }
  }, [loadRealNotifications]);

  // Persistence triggers
  useEffect(() => {
    localStorage.setItem('logstudy_state', JSON.stringify(state));
    
    // Also save in user accounts mapping so they remain 100% isolated!
    if (isAuthenticated && userEmail) {
      try {
        const savedAccounts = localStorage.getItem('logstudy_user_accounts');
        if (savedAccounts) {
          const accounts = JSON.parse(savedAccounts);
          const emailLower = userEmail.toLowerCase();
          if (accounts[emailLower]) {
            accounts[emailLower].state = state;
            accounts[emailLower].name = userName;
            accounts[emailLower].avatar = userAvatar;
            accounts[emailLower].course = userCourse;
            accounts[emailLower].institution = userInstitution;
            localStorage.setItem('logstudy_user_accounts', JSON.stringify(accounts));
          }
        }

        // Automatic Background replication to Supabase when active
        if (isSupabaseConfigured && supabase) {
          supabase.auth.getUser().then(({ data }) => {
            if (data.user) {
              supabaseService.pushUserState(data.user.id, state, {
                name: userName,
                course: userCourse,
                institution: userInstitution,
                avatar: userAvatar
              });
            }
          });
        }
      } catch (e) {
        console.error('Error in side effects sync', e);
      }
    }
  }, [state, isAuthenticated, userEmail, userName, userAvatar, userCourse, userInstitution]);

  useEffect(() => {
    localStorage.setItem('logstudy_username', userName);
  }, [userName]);

  useEffect(() => {
    localStorage.setItem('logstudy_useravatar', userAvatar);
  }, [userAvatar]);

  // Auth Callbacks
  const handleLoginSuccess = useCallback((
    email: string,
    name: string,
    avatar: string,
    course: string,
    institution: string,
    userState: GlobalState,
    isNewUser?: boolean
  ) => {
    setUserEmail(email);
    setUserName(name);
    setUserAvatar(avatar);
    setUserCourse(course);
    setUserInstitution(institution);
    setState(userState);
    setIsAuthenticated(true);

    localStorage.setItem('logstudy_useremail', email);
    localStorage.setItem('logstudy_username', name);
    localStorage.setItem('logstudy_useravatar', avatar);
    localStorage.setItem('logstudy_usercourse', course);
    localStorage.setItem('logstudy_userinstitution', institution);
    localStorage.setItem('logstudy_state', JSON.stringify(userState));
    localStorage.setItem('logstudy_authenticated', 'true');
    setActiveTab(isNewUser ? 'perfil' : 'home');
  }, []);

  const handleLogout = useCallback(async () => {
    setIsAuthenticated(false);
    localStorage.setItem('logstudy_authenticated', 'false');
    if (isSupabaseConfigured && supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Error signing out of Supabase:', err);
      }
    }
  }, []);

  // Handle study quick launches
  const handleEstudarAgora = useCallback((disciplineId: string) => {
    setPreselectedDiscId(disciplineId);
    setActiveTab('tempo');
  }, []);

  // Update streak logic on session additions
  const updateStreakOnSessionSaved = (sessionDate: string) => {
    const todayStr = new Date().toISOString().substring(0, 10);
    setState((prev) => {
      // Check if logged study is today
      if (sessionDate === todayStr) {
        const alreadyStuddedToday = prev.sessions.some((s) => s.date === todayStr && s.id !== 'temp');
        if (!alreadyStuddedToday) {
          const nextStreak = prev.streak + 1;
          const nextRecord = Math.max(prev.recordStreak, nextStreak);
          return {
            ...prev,
            streak: nextStreak,
            recordStreak: nextRecord,
          };
        }
      }
      return prev;
    });
  };

  // Add Dynamic Study Session Callback
  const handleSaveSession = useCallback((newSession: Omit<StudySession, 'id'>) => {
    const sessionObj: StudySession = {
      ...newSession,
      id: `session-${Date.now()}`,
    };

    setState((prev) => {
      let nextSimulados = prev.simulados;
      const possessesQuestions = newSession.type === 'Simulado' || (newSession.hadQuestions && newSession.questionsTotal > 0);

      if (possessesQuestions) {
        const disc = prev.disciplines.find((d) => d.id === newSession.disciplineId);
        const disciplineName = disc ? disc.name : 'Geral';
        const score = newSession.questionsTotal > 0 ? Math.round((newSession.questionsCorrect / newSession.questionsTotal) * 100) : 0;

        // Custom clean name logic to inherit subtheme name or fallback
        let simuladoName = newSession.subtheme || `Simulado de ${disciplineName}`;
        if (
          simuladoName === 'Sessão de Simulado' ||
          simuladoName === 'Sessão por Cronômetro' ||
          simuladoName === 'Sessão Manual'
        ) {
          simuladoName = `Questões de ${disciplineName}`;
        }

        const simuladoObj: Simulado = {
          id: `sim-${Date.now()}`,
          name: simuladoName,
          discipline: disciplineName,
          score,
          totalQuestions: newSession.questionsTotal,
          correctAnswers: newSession.questionsCorrect,
          date: newSession.date,
          tempo_dedicado: newSession.tempo_questoes || newSession.durationMin,
        };
        nextSimulados = [simuladoObj, ...prev.simulados];
      }

      return {
        ...prev,
        sessions: [sessionObj, ...prev.sessions],
        simulados: nextSimulados,
      };
    });

    updateStreakOnSessionSaved(newSession.date);
    setPreselectedDiscId(undefined); // Clear preselect variables
  }, []);

  // Simulate Studies Action to easily view charts loading up
  const handleAddSampleSession = useCallback(() => {
    const randomSubtheme = [
      'Glandulas salivares maiores',
      'Neurogênese cortical',
      'Farmacodinâmica de Receptores',
      'Curva Hemoglobina-Oxigênio',
      'Metabolismo Hepático de drogas',
    ];
    const types = ['Videoaula', 'Leitura PDF', 'Resumo', 'Revisão'] as const;
    const items = state.disciplines;
    if (items.length === 0) return;

    const disc = items[Math.floor(Math.random() * items.length)];
    const duration = [15, 30, 45, 60, 90][Math.floor(Math.random() * 5)];
    const type = types[Math.floor(Math.random() * 4)];
    const subtheme = randomSubtheme[Math.floor(Math.random() * randomSubtheme.length)];

    const date = new Date().toISOString().substring(0, 10);

    const questionsTotal = Math.floor(Math.random() * 15) + 5;
    const questionsCorrect = Math.floor(Math.random() * (questionsTotal + 1));

    handleSaveSession({
      disciplineId: disc.id,
      subtheme,
      durationMin: duration,
      date,
      type,
      hadQuestions: true,
      questionsTotal,
      questionsCorrect,
    });
  }, [state.disciplines, handleSaveSession]);

  // Weekly aggregate updates
  const handleUpdateWeeklyGoal = useCallback((hours: number) => {
    // Add dynamically or configure in disciplines accordingly or as general stats
    setState((prev) => {
      // Update individual disciplines with default target share
      const updated = prev.disciplines.map((d) => ({
        ...d,
        weeklyGoalHours: Math.round(hours / (prev.disciplines.length || 1)),
      }));
      return {
        ...prev,
        disciplines: updated,
      };
    });
  }, []);

  const handleUpdateDisciplineGoals = useCallback((disciplineId: string, weekly: number, monthly: number) => {
    setState((prev) => ({
      ...prev,
      disciplines: prev.disciplines.map((d) =>
        d.id === disciplineId ? { ...d, weeklyGoalHours: weekly, monthlyGoalHours: monthly } : d
      ),
    }));
  }, []);

  // Simulados callbacks
  const handleAddSimulado = useCallback((simObj: Omit<Simulado, 'id'>) => {
    const item: Simulado = {
      ...simObj,
      id: `sim-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      simulados: [item, ...prev.simulados],
    }));
  }, []);

  const handleDeleteSimulado = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      simulados: prev.simulados.filter((s) => s.id !== id),
    }));
  }, []);

  // Events callbacks
  const handleAddEvent = useCallback((evtObj: Omit<AgendaEvent, 'id'>) => {
    const item: AgendaEvent = {
      ...evtObj,
      id: `evt-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      events: [item, ...prev.events],
    }));
  }, []);

  const handleDeleteEvent = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.filter((e) => e.id !== id),
    }));
  }, []);

  // Flashcards callbacks
  const handleCompleteFlashcard = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: prev.flashcards.filter((f) => f.id !== id),
    }));
  }, []);

  const handleAddFlashcard = useCallback((title: string, dueDate: string) => {
    setState((prev) => ({
      ...prev,
      flashcards: [
        ...prev.flashcards,
        {
          id: `fcard-${Date.now()}`,
          title,
          dueDate,
        },
      ],
    }));
  }, []);

  // Disciplines callbacks
  const handleAddDiscipline = useCallback((discObj: Omit<Discipline, 'topics'>) => {
    setState((prev) => ({
      ...prev,
      disciplines: [
        ...prev.disciplines,
        {
          ...discObj,
          topics: [],
        },
      ],
    }));
  }, []);

  const handleDeleteDiscipline = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      disciplines: prev.disciplines.filter((d) => d.id !== id),
      sessions: prev.sessions.filter((s) => s.disciplineId !== id),
    }));
  }, []);

  // Topics callbacks
  const handleAddTopic = useCallback((disciplineId: string, topicName: string) => {
    setState((prev) => ({
      ...prev,
      disciplines: prev.disciplines.map((d) =>
        d.id === disciplineId
          ? {
              ...d,
              topics: [
                ...d.topics,
                {
                  id: `topic-${Date.now()}`,
                  name: topicName,
                  completed: false,
                },
              ],
            }
          : d
      ),
    }));
  }, []);

  const handleToggleTopic = useCallback((disciplineId: string, topicId: string) => {
    setState((prev) => ({
      ...prev,
      disciplines: prev.disciplines.map((d) =>
        d.id === disciplineId
          ? {
              ...d,
              topics: d.topics.map((t) => (t.id === topicId ? { ...t, completed: !t.completed } : t)),
            }
          : d
      ),
    }));
  }, []);

  const handleDeleteTopic = useCallback((disciplineId: string, topicId: string) => {
    setState((prev) => ({
      ...prev,
      disciplines: prev.disciplines.map((d) =>
        d.id === disciplineId
          ? {
              ...d,
              topics: d.topics.filter((t) => t.id !== topicId),
            }
          : d
      ),
    }));
  }, []);

  const handleToggleDisciplineStatus = useCallback(async (disciplineId: string) => {
    let nextStatus: 'Cursando' | 'Aprovada' = 'Cursando';
    setState((prev) => {
      const target = prev.disciplines.find(d => d.id === disciplineId);
      if (target) {
        nextStatus = target.status === 'Aprovada' ? 'Cursando' : 'Aprovada';
      }
      return {
        ...prev,
        disciplines: prev.disciplines.map((d) =>
          d.id === disciplineId ? { ...d, status: nextStatus } : d
        ),
      };
    });

    if (isSupabaseConfigured && supabase) {
      try {
        const isNumeric = /^\d+$/.test(disciplineId);
        if (isNumeric) {
          await supabase
            .from('materias')
            .update({ status: nextStatus })
            .eq('id', Number(disciplineId));
        } else {
          const target = state.disciplines.find(d => d.id === disciplineId);
          if (target) {
            await supabase
              .from('materias')
              .update({ status: nextStatus })
              .eq('nome', target.name);
          }
        }
      } catch (err) {
        console.error('Erro ao atualizar status do Supabase diretamente:', err);
      }
    }
  }, [state.disciplines]);

  if (currentPath === '/redefinir-senha') {
    return (
      <ResetPasswordScreen
        onBackToLogin={() => {
          window.history.pushState({}, '', '/');
          setCurrentPath('/');
        }}
      />
    );
  }

  if (!isAuthenticated) {
    return <AuthScreens onLoginSuccess={handleLoginSuccess} externalError={bannedMessage || undefined} />;
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans select-none antialiased">
      {/* Visual Ambient Background Radial Blur Circles */}
      <div className="fixed -top-40 -left-40 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed -bottom-40 -right-40 w-96 h-96 bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* STICKY TOP NAVIGATION BAR */}
      <Header
        userName={userName}
        setUserName={setUserName}
        userAvatar={userAvatar}
        setUserAvatar={setUserAvatar}
        streak={state.streak}
        recordStreak={state.recordStreak}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        events={state.events}
        isAnnualLeader={isAnnualLeader}
        isMonthlyLeader={isMonthlyLeader}
        annualRank={annualRank}
        monthlyRank={monthlyRank}
      />

      {/* CORE BODY SCREEN WRAPPER */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 overflow-x-hidden">
        {activeTab === 'home' && (
          <HomeDashboard
            state={state}
            onEstudarAgora={handleEstudarAgora}
            onAddSampleSession={handleAddSampleSession}
            onNavigateToTab={setActiveTab}
          />
        )}

        {activeTab === 'tempo' && (
          <TempoTracker
            state={state}
            onSaveSession={handleSaveSession}
            onUpdateWeeklyGoal={handleUpdateWeeklyGoal}
            onUpdateDisciplineGoals={handleUpdateDisciplineGoals}
            preselectedDisciplineId={preselectedDiscId}
          />
        )}

        {activeTab === 'simulados' && (
          <SimuladosTracker
            state={state}
            onAddSimulado={handleAddSimulado}
            onDeleteSimulado={handleDeleteSimulado}
            preselectedSimName={preselectedSimName}
            preselectedSimDisc={preselectedSimDisc}
            onClearPreselected={() => {
              setPreselectedSimName(undefined);
              setPreselectedSimDisc(undefined);
            }}
          />
        )}

        {activeTab === 'agenda' && (
          <AgendaCalendar
            state={state}
            onAddEvent={handleAddEvent}
            onDeleteEvent={handleDeleteEvent}
            onCompleteFlashcard={handleCompleteFlashcard}
            onAddFlashcard={handleAddFlashcard}
            onNavigateToTab={setActiveTab}
            onSetPreselectedSim={({ name, discipline }) => {
              setPreselectedSimName(name);
              setPreselectedSimDisc(discipline);
            }}
          />
        )}

        {activeTab === 'analise' && <AnaliseEstudos state={state} />}

        {activeTab === 'materias' && (
          <MateriasManager
            state={state}
            onAddDiscipline={handleAddDiscipline}
            onDeleteDiscipline={handleDeleteDiscipline}
            onAddTopic={handleAddTopic}
            onToggleTopic={handleToggleTopic}
            onDeleteTopic={handleDeleteTopic}
            onToggleDisciplineStatus={handleToggleDisciplineStatus}
          />
        )}

        {activeTab === 'perfil' && (
          <UserProfile
            state={state}
            userName={userName}
            setUserName={setUserName}
            userAvatar={userAvatar}
            setUserAvatar={setUserAvatar}
            onNavigateToTab={setActiveTab}
            onLogout={handleLogout}
            userCourse={userCourse}
            setUserCourse={setUserCourse}
            userInstitution={userInstitution}
            setUserInstitution={setUserInstitution}
            annualRank={annualRank}
            monthlyRank={monthlyRank}
          />
        )}

        {activeTab === 'configuracoes' && (
          <SettingsView
            currentEmail={userEmail}
            onLogout={handleLogout}
            onNavigateToTab={setActiveTab}
            userName={userName}
            setUserName={setUserName}
            userCourse={userCourse}
            setUserCourse={setUserCourse}
            userInstitution={userInstitution}
            setUserInstitution={setUserInstitution}
            userAvatar={userAvatar}
            setUserAvatar={setUserAvatar}
          />
        )}

        {activeTab === 'admin' && (
          <AdminPanel
            currentAdminEmail={userEmail}
            onNavigateToTab={setActiveTab}
          />
        )}
      </main>

      {/* BOTTOM FLOATING MACOS STYLE DOCK NAVIGATION */}
      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* FLOATING ACTION NOTIFICATION BUTTON (BELL) IN THE BOTTOM RIGHT CORNER */}
      <div className="fixed bottom-6 right-6 md:right-8 z-50">
        <button
          id="floating-notifications"
          onClick={() => {
            const nextState = !showNotifications;
            setShowNotifications(nextState);
            if (nextState) {
              loadRealNotifications();
            }
          }}
          style={{ backgroundColor: '#39FF14' }}
          className="flex items-center justify-center w-12 h-12 rounded-full text-black shadow-[0_4px_20px_rgba(57,255,20,0.4)] hover:shadow-[0_4px_25px_rgba(57,255,20,0.6)] hover:scale-110 active:scale-95 transition-all duration-300 cursor-pointer relative"
          title="Notificações"
        >
          <Bell className="h-5.5 w-5.5 text-black stroke-[2.5]" />
          {notifications.filter(n => !n.read).length > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 border-2 border-zinc-950 rounded-full flex items-center justify-center text-[9px] font-black text-white font-mono animate-bounce">
              {notifications.filter(n => !n.read).length}
            </span>
          )}
        </button>

        {/* ELEGANT NOTIFICATION LIST POPUP */}
        {showNotifications && (
          <div className="absolute bottom-16 right-0 w-[310px] sm:w-[360px] bg-zinc-950 border border-zinc-850 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-6 fade-in duration-200 z-[100]">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-900 mb-3">
              <div className="flex items-center gap-1.5">
                <Bell className="h-4 w-4 text-[#39FF14] animate-pulse" />
                <span className="text-xs font-extrabold text-white uppercase tracking-wider font-mono">Notificações</span>
                {notifications.filter(n => !n.read).length > 0 && (
                  <span className="text-[9px] font-bold font-mono text-black bg-[#39FF14] px-1.5 py-0.2 rounded-full">
                    {notifications.filter(n => !n.read).length} novas
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {notifications.filter(n => !n.read).length > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-[10px] font-bold text-zinc-400 hover:text-white transition-colors cursor-pointer font-sans"
                  >
                    Marcar tudo como lido
                  </button>
                )}
                <button
                  onClick={() => setShowNotifications(false)}
                  className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {notifications.length === 0 ? (
              <div className="py-8 text-center bg-zinc-900/10 border border-dashed border-zinc-850 rounded-xl">
                <p className="text-xs text-zinc-500 italic">Sua bandeja de notificações está vazia.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[310px] overflow-y-auto pr-1">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`p-3 rounded-xl border transition-all text-xs relative group ${
                      !n.read ? 'bg-zinc-900/40 border-zinc-800 shadow-[inset_0_1px_3px_rgba(255,255,255,0.01)]' : 'bg-transparent border-zinc-900/50'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      {n.type === 'friend_request' ? (
                        <>
                          <img src={n.avatar} alt="Avatar" className="w-8 h-8 rounded-full border border-zinc-800 object-cover shrink-0" referrerPolicy="no-referrer" />
                          <div className="space-y-2 flex-1 min-w-0 text-left">
                            <p className="text-zinc-300 leading-normal text-xs">
                              <strong className="text-white font-bold">{n.user}</strong> <span className="text-zinc-500 text-[10px] font-mono block sm:inline">({n.email})</span> {n.text}
                            </p>
                            {n.status === 'pending' && (
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleApproveFriend(n.id, n.user)}
                                  className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-[10px] rounded-lg cursor-pointer active:scale-95 transition-all text-center flex-1"
                                >
                                  Aceitar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeclineFriend(n.id, n.user)}
                                  className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-400 border border-zinc-700/50 rounded-lg font-normal text-[10px] cursor-pointer active:scale-95 transition-all text-center flex-1"
                                >
                                  Recusar
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      ) : n.type === 'agenda_exam_alert' ? (
                        <div className="flex-1 min-w-0 pr-5 text-left font-sans text-xs space-y-2">
                          <p className="text-zinc-350 leading-relaxed">{n.text}</p>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTab('simulados');
                              setShowNotifications(false);
                            }}
                            className="w-full text-center py-1.5 px-3 bg-[#39FF14] hover:bg-[#25e602] font-black text-[10px] text-black font-mono rounded-lg transition-all active:scale-95 cursor-pointer shadow-md shadow-emerald-500/10"
                          >
                            INICIAR SIMULADO AGORA ⚡
                          </button>
                        </div>
                      ) : (
                        <div className="flex-1 min-w-0 pr-5 text-left font-sans text-xs">
                          <p className="text-zinc-300 leading-relaxed">{n.text}</p>
                        </div>
                      )}

                      <button
                        onClick={() => handleDismissNotification(n.id)}
                        className="text-zinc-500 hover:text-red-400 transition-all shrink-0 cursor-pointer self-start p-0.5"
                        title="Dismiss"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-1.5 flex justify-end border-t border-zinc-900/20 pt-1">
                      <span className="text-[9px] text-zinc-500 font-mono tracking-wide">{n.time}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
