import { createClient } from '@supabase/supabase-js';
import { GlobalState, Discipline, StudySession, Simulado, AgendaEvent } from '../types';

// Retrieve values directly from Vite meta environment with real defaults
const supabaseUrl = (import.meta as any).env?.VITE_SUPABASE_URL || 'https://onltpfioiojtpgnbjhch.supabase.co';
const supabaseAnonKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || 'sb_publishable_PN7yFcRqrrMri0Qj6R2PTA_SfoyRwgH';

// This is connected to a genuine and active Supabase instance
export const isSupabaseConfigured = true;

// Safe instancing helper
const createSafeClient = () => {
  try {
    return createClient(supabaseUrl, supabaseAnonKey);
  } catch (error) {
    console.warn('Falha ao inicializar o cliente do Supabase:', error);
    return null;
  }
};

export const supabase = createSafeClient();

// High level API definitions to easily fetch and sync data with Supabase
export const supabaseService = {
  /**
   * Logs in a user with email and password via Supabase Auth
   */
  async signIn(email: string, password: string) {
    if (!supabase) throw new Error('Supabase não está configurado no ambiente.');
    
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (authError) throw authError;
    if (!authData.user) throw new Error('Usuário inválido ou nulo.');

    // Fetch user profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError && profileError.code !== 'PGRST116') {
      console.warn('Profile not found, returning raw auth user.', profileError);
    }

    return {
      user: authData.user,
      profile: profile || null
    };
  },

  /**
   * Registers a brand new user on Supabase Auth & triggers profiles creation
   */
  async signUp(email: string, password: string, name: string, course: string, institution: string) {
    if (!supabase) throw new Error('Supabase não está configurado no ambiente.');

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          course,
          institution,
          avatar_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop'
        }
      }
    });

    if (error) throw error;
    return data;
  },

  /**
   * Performs quick login using Google OAuth
   */
  async signInWithGoogle() {
    if (!supabase) throw new Error('Supabase não está configurado no ambiente.');

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    });

    if (error) throw error;
    return data;
  },

  /**
   * Pulls the user state from user relational tables (profiles, materias, historico_estudos, etc.)
   */
  async pullUserState(userId: string): Promise<Partial<GlobalState> | null> {
    if (!supabase) return null;

    try {
      // 1. Fetch Profile info (streaks and settings)
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      // 2. Fetch Materias (disciplines)
      const { data: materiasData } = await supabase
        .from('materias')
        .select('*')
        .eq('user_id', userId);

      // 3. Fetch Study Hours (historico_estudos)
      const { data: estudosData } = await supabase
        .from('historico_estudos')
        .select('*')
        .eq('user_id', userId);

      // 4. Fetch Tests History (historico_simulados)
      const { data: simuladosData } = await supabase
        .from('historico_simulados')
        .select('*')
        .eq('user_id', userId);

      // 5. Fetch Agenda Events (agenda)
      const { data: agendaData } = await supabase
        .from('agenda')
        .select('*')
        .eq('user_id', userId);

      // Fallback colors for disciplines
      const defaultColors = ['#39FF14', '#FBC02D', '#EC4899', '#3B82F6', '#F97316', '#A855F7'];

      const mappedDisciplines: Discipline[] = (materiasData || []).map((m: any, idx: number) => ({
        id: String(m.id),
        name: m.nome || 'Matéria',
        color: m.cor || defaultColors[idx % defaultColors.length],
        weeklyGoalHours: 4,
        monthlyGoalHours: 16,
        topics: Array.isArray(m.topics) ? m.topics : [],
        status: m.status || 'Cursando'
      }));

      const mappedSessions: StudySession[] = (estudosData || []).map((s: any) => ({
        id: String(s.id),
        disciplineId: String(s.materia_id || ''),
        subtheme: '',
        durationMin: Number(s.tempo_liquido_minutos || 0),
        date: s.data_registro || new Date().toISOString().split('T')[0],
        type: (s.tipo_registro || 'teoria') as any,
        hadQuestions: false,
        questionsTotal: 0,
        questionsCorrect: 0
      }));

      const mappedSimulados: Simulado[] = (simuladosData || []).map((sm: any) => ({
        id: String(sm.id),
        name: sm.nome_simulado || 'Simulado',
        discipline: String(sm.materia_id || ''),
        score: Math.round(Number(sm.assertividade_estimada || 0)),
        totalQuestions: Number(sm.total_questes || 50),
        correctAnswers: Number(sm.acertos || 0),
        date: sm.data_realizacao || new Date().toISOString().split('T')[0],
        tempo_dedicado: Number(sm.tempo_gasto_minutos || 45)
      }));

      const mappedEvents: AgendaEvent[] = (agendaData || []).map((ev: any) => {
        const mat = mappedDisciplines.find(d => d.id === String(ev.materia_id));
        return {
          id: String(ev.id),
          title: ev.titulo || '',
          date: ev.data_evento || new Date().toISOString().split('T')[0],
          time: ev.horario_inicio ? ev.horario_inicio.substring(0, 5) : '14:00',
          type: (ev.categoria ? ev.categoria.toLowerCase() : 'outro') as any,
          materia_id: String(ev.materia_id || ''),
          materia_nome: mat ? mat.name : 'Geral'
        };
      });

      return {
        streak: profile?.ofensiva_atual !== undefined && profile?.ofensiva_atual !== null ? profile.ofensiva_atual : 0,
        recordStreak: profile?.maior_ofensiva_ano !== undefined && profile?.maior_ofensiva_ano !== null ? profile.maior_ofensiva_ano : 0,
        disciplines: mappedDisciplines,
        sessions: mappedSessions,
        simulados: mappedSimulados,
        events: mappedEvents,
        flashcards: [] // flashcards is optional and kept in localStorage as needed
      };

    } catch (err) {
      console.error('Erro ao buscar dados do Supabase:', err);
      return null;
    }
  },

  /**
   * Pushes entire structural client state to remote Supabase database tables efficiently
   */
  async pushUserState(userId: string, state: GlobalState, profileDetails?: { name?: string; course?: string; institution?: string; avatar?: string }) {
    if (!supabase) return;

    try {
      // 1. Fetch current status_conta to avoid safety overrides
      const { data: currentProfile } = await supabase
        .from('profiles')
        .select('status_conta')
        .eq('id', userId)
        .single();
      
      const nextStatus = currentProfile?.status_conta && (currentProfile.status_conta === 'analise' || currentProfile.status_conta === 'banido')
        ? currentProfile.status_conta
        : 'ativo';

      // 1. Update Profile fields with protection
      await supabase
        .from('profiles')
        .upsert({
          id: userId,
          status_conta: nextStatus,
          ofensiva_atual: state.streak || 0,
          maior_ofensiva_ano: state.recordStreak || 0,
          username: profileDetails?.name || undefined,
          full_name: profileDetails?.name || undefined,
          avatar_url: profileDetails?.avatar || undefined,
          anki_conectado: localStorage.getItem('logstudy_anki_integration_active') === 'true'
        });

      // 2. Synchronize disciplinas to 'materias'
      if (state.disciplines && state.disciplines.length > 0) {
        for (const d of state.disciplines) {
          const isNumeric = /^\d+$/.test(d.id);
          const payload: any = {
            nome: d.name,
            user_id: userId,
            cor: d.color,
            status: d.status || 'Cursando',
            topics: d.topics || []
          };
          
          if (isNumeric) {
            payload.id = Number(d.id);
            await supabase.from('materias').upsert(payload);
          } else {
            // Avoid inserting double rows or update existing to sync color/status/topics edits
            const { data: existing } = await supabase
              .from('materias')
              .select('id')
              .eq('nome', d.name)
              .eq('user_id', userId)
              .maybeSingle();

            if (existing) {
              await supabase
                .from('materias')
                .update({ 
                  cor: d.color, 
                  status: d.status || 'Cursando', 
                  topics: d.topics || [] 
                })
                .eq('id', existing.id);
            } else {
              await supabase.from('materias').insert(payload);
            }
          }
        }
      }

      // 3. Synchronize study sessions to 'historico_estudos'
      if (state.sessions && state.sessions.length > 0) {
        for (const s of state.sessions) {
          const isNumericId = /^\d+$/.test(s.id);
          const isNumericMateria = /^\d+$/.test(s.disciplineId);
          const payload: any = {
            user_id: userId,
            materia_id: isNumericMateria ? Number(s.disciplineId) : null,
            data_registro: s.date || new Date().toISOString().split('T')[0],
            tempo_liquido_minutos: Number(s.durationMin) || 0,
            tipo_registro: s.type || 'teoria',
            periodo_dia: 'Manhã'
          };
          if (isNumericId) {
            payload.id = Number(s.id);
            await supabase.from('historico_estudos').upsert(payload);
          } else {
            await supabase.from('historico_estudos').insert(payload);
          }
        }
      }

      // 4. Synchronize simulados to 'historico_simulados'
      if (state.simulados && state.simulados.length > 0) {
        for (const sm of state.simulados) {
          const isNumericId = /^\d+$/.test(sm.id);
          const isNumericMateria = /^\d+$/.test(sm.discipline);
          const payload: any = {
            user_id: userId,
            materia_id: isNumericMateria ? Number(sm.discipline) : null,
            nome_simulado: sm.name || 'Simulado',
            tempo_gasto_minutos: Number((sm as any).tempo_dedicado || 45) || 45,
            acertos: Number(sm.correctAnswers) || 0,
            total_questes: Number(sm.totalQuestions) || 50,
            assertividade_estimada: Number(sm.score) || 0,
            data_realizacao: sm.date || new Date().toISOString().split('T')[0],
            contabilizou_ranking: true
          };
          if (isNumericId) {
            payload.id = Number(sm.id);
            await supabase.from('historico_simulados').upsert(payload);
          } else {
            await supabase.from('historico_simulados').insert(payload);
          }
        }
      }

      // 5. Synchronize events to 'agenda'
      if (state.events && state.events.length > 0) {
        for (const ev of state.events) {
          const isNumericId = /^\d+$/.test(ev.id);
          const isNumericMateria = /^\d+$/.test(ev.materia_id);
          const payload: any = {
            user_id: userId,
            materia_id: isNumericMateria ? Number(ev.materia_id) : null,
            titulo: ev.title,
            categoria: ev.type,
            data_evento: ev.date,
            horario_inicio: ev.time ? `${ev.time}:00` : '14:00:00'
          };
          if (isNumericId) {
            payload.id = Number(ev.id);
            await supabase.from('agenda').upsert(payload);
          } else {
            await supabase.from('agenda').insert(payload);
          }
        }
      }

      // Also trigger fraud inspection check at the end of full sync
      await verifyUserSuspiciousActivity(userId);

    } catch (err) {
      console.error('Erro ao sincronizar dados com o Supabase:', err);
    }
  },

  /**
   * Realiza o upload de uma imagem real para o bucket 'avatars' da conta e retorna o link público.
   */
  async uploadAvatar(userId: string, file: File): Promise<string> {
    if (!supabase) throw new Error('Supabase não está configurado.');

    try {
      await supabase.storage.createBucket('avatars', {
        public: true
      });
    } catch (e) {
      // Ignora erro se o bucket já existir ou se for negado pela RLS anterior
    }

    const fileExt = file.name.split('.').pop() || 'png';
    const filePath = `user-avatars/${userId}-${Date.now()}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('avatars')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: true
      });

    if (error) {
      console.error('Erro ao enviar imagem ao Storage:', error);
      throw error;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    return publicUrl;
  }
};

/**
 * Automatically inspects a user's logged data for suspicious patterns:
 * - If total hours in a single day exceeds 16
 * - If a simulate test is submitted with impossible speeds (< 30 seconds per question with >= 80% accuracy)
 * Silently marks status_conta as 'analise' which hides them from all rankings.
 */
export async function verifyUserSuspiciousActivity(userId: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    // 1. Fetch study sessions for daily sum check
    const { data: estudos } = await supabase
      .from('historico_estudos')
      .select('data_registro, tempo_liquido_minutos')
      .eq('user_id', userId);

    // 2. Fetch simulate tests for speed and daily sum check
    const { data: simulados } = await supabase
      .from('historico_simulados')
      .select('data_realizacao, tempo_gasto_minutos, total_questes, acertos, nome_simulado')
      .eq('user_id', userId);

    // Group study + simulate hour values per day
    const hoursPerDay: Record<string, number> = {};

    if (estudos) {
      estudos.forEach((h: any) => {
        const date = h.data_registro;
        if (date) {
          hoursPerDay[date] = (hoursPerDay[date] || 0) + (Number(h.tempo_liquido_minutos) || 0) / 60;
        }
      });
    }

    if (simulados) {
      simulados.forEach((s: any) => {
        const date = s.data_realizacao;
        if (date) {
          hoursPerDay[date] = (hoursPerDay[date] || 0) + (Number(s.tempo_gasto_minutos) || 0) / 60;
        }
      });
    }

    // A. Detect over 16 hours in a single day
    const exceeds16Hours = Object.values(hoursPerDay).some(hours => hours > 16);

    // B. Detect simulate resolved at humanly impossible speed (< 30 sec per question and >= 80% correct answers)
    let hasImpossibleSimulado = false;
    if (simulados) {
      for (const s of simulados) {
        const total = Number(s.total_questes) || 0;
        const correct = Number(s.acertos) || 0;
        const mins = Number(s.tempo_gasto_minutos) || 0;

        if (total > 0) {
          const accuracy = correct / total;
          const secondsPerQuestion = (mins * 60) / total;

          if (secondsPerQuestion < 30 && accuracy >= 0.8) {
            hasImpossibleSimulado = true;
            break;
          }
        }
      }
    }

    if (exceeds16Hours || hasImpossibleSimulado) {
      // Execute silent SQL Update to change status_conta to 'analise'
      await supabase
        .from('profiles')
        .update({ status_conta: 'analise' })
        .eq('id', userId);
      return true;
    }
  } catch (error) {
    console.error('Falha ao rodar verificação de atividade suspeita:', error);
  }
  return false;
}
