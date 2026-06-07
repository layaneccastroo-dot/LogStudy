import React, { useState, useEffect } from 'react';
import { Mail, Lock, User, BookOpen, School, Eye, EyeOff, ShieldAlert, CheckCircle2 } from './Icons';
import mascotSun from '../assets/images/mascot_sun_correct_1779893581238.png';
import { supabase, isSupabaseConfigured, supabaseService } from '../lib/supabase';
import { GlobalState } from '../types';
import { INITIAL_STATE } from '../data';

interface AuthScreensProps {
  onLoginSuccess: (
    email: string,
    name: string,
    avatar: string,
    course: string,
    institution: string,
    userState: GlobalState,
    isNewUser?: boolean
  ) => void;
  externalError?: string;
}

export default function AuthScreens({ onLoginSuccess, externalError }: AuthScreensProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'recovery'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [course, setCourse] = useState('Biologia / Medicina / Vestibular');
  const [institution, setInstitution] = useState('Histologia e Cinesiologia');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Fallback local persistence system helper for sandbox execution
  const getRegisteredUsers = () => {
    try {
      const savedAccounts = localStorage.getItem('logstudy_user_accounts');
      if (savedAccounts) {
        return JSON.parse(savedAccounts);
      }
    } catch (e) {
      console.error('Error fetching registered users', e);
    }
    
    // Seed default offline test account
    const defaultUserSeed = {
      'layaneccastroo@gmail.com': {
        email: 'layaneccastroo@gmail.com',
        name: 'Layane Castro',
        course: 'Estudante de Ciências Biológicas',
        institution: 'Histologia e Cinesiologia',
        password: '123456',
        avatar: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAaCmDC0beQAx3AdaI1WP6BlgJ930jAOIrUFy9x4rxO-M8YtsLIzZnfh_9Pf6DL-U_QuEizQf6bf_zAFjJijQvELS-rLalnDhBY1jPkRc-9Ld7pNcsSnLx9urJasZGQW-yBwre3MU4CsnQXFMenGCM5e_7O33S7P9BTm0Ssa9lRVhlh-vF_q8X-oIT67dN6RBF0YchEFUYJ-QNS4gWYyS18RITpjVTTZt9MhwPOeJbUQK_j9vKlK4v8XxGtC7WN7SSM9T1oYxwSX3eZ',
        state: INITIAL_STATE,
      }
    };
    localStorage.setItem('logstudy_user_accounts', JSON.stringify(defaultUserSeed));
    return defaultUserSeed;
  };

  const saveUserRecord = (emailStr: string, record: any) => {
    const users = getRegisteredUsers();
    users[emailStr.toLowerCase()] = {
      ...record,
      email: emailStr.toLowerCase()
    };
    localStorage.setItem('logstudy_user_accounts', JSON.stringify(users));
  };

  useEffect(() => {
    if (externalError) {
      setMessage({ type: 'error', text: externalError });
    }
  }, [externalError]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    if (!email || !password) {
      setMessage({ type: 'error', text: 'Por favor, preencha todos os campos do perfil.' });
      setLoading(false);
      return;
    }

    try {
      if (isSupabaseConfigured) {
        // Log in to our production database
        const { user, profile } = await supabaseService.signIn(email, password);
        
        if (profile && profile.status_conta === 'banido') {
          if (supabase) {
            await supabase.auth.signOut();
          }
          setMessage({
            type: 'error',
            text: 'Sua conta foi suspensa por violação dos termos de uso (Suspeita de fraude nos registros).'
          });
          setLoading(false);
          return;
        }
        
        let loadedState: GlobalState = INITIAL_STATE;
        const pulled = await supabaseService.pullUserState(user.id);
        if (pulled) {
          loadedState = {
            ...INITIAL_STATE,
            ...pulled
          };
        }

        onLoginSuccess(
          user.email || email,
          profile?.name || user.user_metadata?.name || 'Layane de Carvalho Castro',
          profile?.avatar || user.user_metadata?.avatar_url || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop',
          profile?.course || user.user_metadata?.course || 'Estudante Geral',
          profile?.institution || user.user_metadata?.institution || 'Geral',
          loadedState
        );
      } else {
        // Offline persistent simulation layer
        const lowercaseEmail = email.toLowerCase();
        const users = getRegisteredUsers();
        const matchedAccount = users[lowercaseEmail];

        if (!matchedAccount) {
          setMessage({ type: 'error', text: 'E-mail não cadastrado na base local do LogStudy.' });
          setLoading(false);
          return;
        }

        if (matchedAccount.password !== password) {
          setMessage({ type: 'error', text: 'Senha informada incorreta.' });
          setLoading(false);
          return;
        }

        onLoginSuccess(
          matchedAccount.email,
          matchedAccount.name,
          matchedAccount.avatar,
          matchedAccount.course,
          matchedAccount.institution,
          matchedAccount.state || INITIAL_STATE
        );
      }
    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: err.message || 'Erro de autenticação no banco Supabase.' });
    } finally {
      setLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    if (!name || !email || !password) {
      setMessage({ type: 'error', text: 'Preencha Nome Completo, E-mail e Senha para criar seu perfil.' });
      setLoading(false);
      return;
    }

    try {
      if (isSupabaseConfigured) {
        // Create actual Supabase session and user row
        const data = await supabaseService.signUp(email, password, name, course, institution);
        if (data.user) {
          await supabaseService.pushUserState(data.user.id, INITIAL_STATE, {
            name: name,
            course: course,
            institution: institution
          });

          onLoginSuccess(
            email.toLowerCase(),
            name,
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop',
            course,
            institution,
            INITIAL_STATE,
            true
          );
        } else {
          throw new Error('Não foi possível gerar novo usuário nos registros.');
        }
      } else {
        // Seed inside client local storage persistence
        const lowercaseEmail = email.toLowerCase();
        const users = getRegisteredUsers();

        if (users[lowercaseEmail]) {
          setMessage({ type: 'error', text: 'Este e-mail já está cadastrado drento do LogStudy.' });
          setLoading(false);
          return;
        }

        const newUserRecord = {
          name: name,
          email: lowercaseEmail,
          password: password,
          course: course || 'Estudante Geral',
          institution: institution || 'Geral',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop',
          state: {
            ...INITIAL_STATE,
            sessions: [],
            simulados: [],
            streak: 0,
            recordStreak: 0
          }
        };

        saveUserRecord(lowercaseEmail, newUserRecord);

        onLoginSuccess(
          newUserRecord.email,
          newUserRecord.name,
          newUserRecord.avatar,
          newUserRecord.course,
          newUserRecord.institution,
          newUserRecord.state,
          true
        );
      }
    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: err.message || 'Erro ao registrar nova conta no Supabase.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    if (!email) {
      setMessage({ type: 'error', text: 'Por favor, informe seu e-mail de recuperação.' });
      setLoading(false);
      return;
    }

    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/redefinir-senha`
        });
        if (error) throw error;
        setMessage({ type: 'success', text: 'Link seguro de redefinição enviado! Verifique sua caixa de entrada.' });
      } else {
        const users = getRegisteredUsers();
        if (users[email.toLowerCase()]) {
          setMessage({ type: 'success', text: 'Link seguro de redefinição enviado! Verifique sua caixa de entrada. (Simulação Sandbox)' });
        } else {
          setMessage({ type: 'error', text: 'E-mail não está cadastrado na base local do LogStudy.' });
        }
      }
    } catch (err: any) {
      console.error(err);
      setMessage({ type: 'error', text: err.message || 'Erro ao enviar e-mail de recuperação.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4 selection:bg-emerald-500 selection:text-black font-sans relative overflow-hidden">
      
      {/* Dynamic Cosmic Background mesh */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10 bg-radial from-emerald-950/20 via-zinc-950 to-zinc-950">
        <svg className="absolute w-full h-full opacity-30 top-0 left-0" viewBox="0 0 1440 900" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M0 200C300 100 600 300 900 200C1200 100 1350 250 1440 280V0H0V200Z" fill="url(#neon-emerald-mesh-log)" />
          <path d="M0 400C350 300 700 500 1050 400C1250 350 1380 430 1440 450V0H0V400Z" fill="url(#neon-neon-wave-log)" opacity="0.6" />
          <defs>
            <linearGradient id="neon-emerald-mesh-log" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.3" />
              <stop offset="50%" stopColor="#059669" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="neon-neon-wave-log" x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.2" />
              <stop offset="70%" stopColor="#047857" stopOpacity="0.07" />
              <stop offset="100%" stopColor="#000" stopOpacity="0.0" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute top-[20%] left-[10%] w-72 h-72 bg-emerald-500/8 rounded-full blur-[100px] animate-pulse" />
        <div className="absolute bottom-[20%] right-[10%] w-80 h-80 bg-emerald-500/6 rounded-full blur-[120px]" />
      </div>

      {/* Main glassmorphic container panel */}
      <div className="w-full max-w-md bg-zinc-900/40 border border-zinc-850 backdrop-blur-2xl p-6 sm:p-8 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.65)] relative overflow-hidden animate-in fade-in duration-300">
        
        {/* --- CABEÇALHO COM NOME DO APLICATIVO (SOL REMOVIDO) --- */}
        <div className="flex flex-col items-center justify-center mb-6 w-full">
          <h1 className="text-4xl font-extrabold tracking-tight text-white text-center mb-0">
            Log<span className="text-[#00ff37]">Study</span>
          </h1>
        </div>

        {/* Mensagens de Subtexto Centralizadas */}
        <div className="text-center mb-6 font-sans">
          <p className="text-xs uppercase tracking-widest text-[#00ff37] font-mono font-bold">
            {mode === 'recovery' 
              ? 'Recuperar Acesso' 
              : mode === 'signup' 
              ? 'Cadastro Livre' 
              : 'Acesso ao Ciclo Inteligente'}
          </p>
          <p className="text-sm text-zinc-400 mt-1 pb-1">
            {mode === 'recovery' 
              ? 'Recupere o acesso à sua conta de estudos' 
              : mode === 'signup' 
              ? 'Crie sua conta livre e comece a estudar' 
              : 'Entre para acompanhar o seu ciclo de estudos'}
          </p>
        </div>

        {/* FEEDBACK STATUS MSG */}
        {message.text && (
          <div className={`mb-4 border px-3 py-2.5 rounded-xl text-xs flex items-center gap-2 text-left ${
            message.type === 'error' 
              ? 'bg-rose-500/10 border-rose-500/20 text-rose-400' 
              : 'bg-emerald-500/10 border-emerald-500/20 text-[#39FF14]'
          }`}>
            {message.type === 'error' ? <ShieldAlert className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-[#39FF14]" />}
            <span>{message.text}</span>
          </div>
        )}

        {/* SUBMIT FORM FORMULATION */}
        <form onSubmit={mode === 'recovery' ? handleRecovery : mode === 'signup' ? handleSignUp : handleLogin} className="space-y-4">
          
          {mode === 'signup' && (
            <div>
              <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
                Nome Completo
              </label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome Completo"
                  className="w-full bg-zinc-950/70 border border-zinc-805 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-hidden focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
              E-mail de acesso
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu-email@exemplo.com"
                className="w-full bg-zinc-950/70 border border-zinc-855 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-hidden focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
              />
            </div>
          </div>

          {mode !== 'recovery' && (
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 font-bold">
                  Sua Senha
                </label>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-zinc-950/70 border border-zinc-805 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:outline-hidden focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {mode === 'login' && (
                <div className="flex justify-end mt-2">
                  <button
                    type="button"
                    onClick={() => { setMode('recovery'); setMessage({ type: '', text: '' }); }}
                    className="text-xs text-zinc-500 hover:text-zinc-300 underline cursor-pointer transition-all font-medium font-sans"
                  >
                    Esqueceu sua senha?
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === 'signup' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
              <div>
                <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
                  Curso ou Área
                </label>
                <div className="relative">
                  <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder="Biologia / Medicina"
                    className="w-full bg-zinc-950/70 border border-zinc-805 rounded-xl pl-8.5 pr-3 py-2 text-xs text-white focus:outline-hidden focus:border-emerald-500/80 transition-all font-sans"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
                  Foco Central
                </label>
                <div className="relative">
                  <School className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-500" />
                  <input
                    type="text"
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="Histologia / Cinesiologia"
                    className="w-full bg-zinc-950/70 border border-zinc-805 rounded-xl pl-8.5 pr-3 py-2 text-xs text-white focus:outline-hidden focus:border-emerald-500/80 transition-all font-sans"
                  />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{ backgroundColor: loading ? '#047857' : '#39FF14' }}
            className="w-full py-3.5 text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-emerald-350 transition-all duration-300 cursor-pointer shadow-[0_4px_20px_rgba(57,255,20,0.3)] hover:shadow-[0_4px_25px_rgba(57,255,20,0.45)] outline-hidden active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                Processando...
              </>
            ) : mode === 'recovery' ? (
              'Enviar Link de Recuperação'
            ) : mode === 'signup' ? (
              'Cadastrar Perfil'
            ) : (
              'Entrar'
            )}
          </button>
        </form>

        {/* ALTERNÂNCIA DE MODOS (LOGIN / CADASTRO / RECUPERAÇÃO) */}
        <div className="mt-6 text-center border-t border-zinc-800/60 pt-4 font-sans">
          {mode === 'recovery' ? (
            <button
              type="button"
              onClick={() => { setMode('login'); setMessage({ type: '', text: '' }); }}
              className="text-xs text-zinc-400 hover:text-white underline cursor-pointer transition-all"
            >
              Voltar para o Login
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setMessage({ type: '', text: '' }); }}
              className="text-xs text-zinc-400 hover:text-white underline cursor-pointer transition-all"
            >
              {mode === 'signup' ? 'Já tem uma conta? Faça login' : 'Não tem uma conta? Cadastre-se livremente'}
            </button>
          )}
        </div>

      </div>

      <span className="text-[10px] text-zinc-700 font-mono select-none mt-8 block absolute bottom-4">
        Plataforma LogStudy de Alta Performance • Versão Criptográfica 1.0
      </span>
    </div>
  );
}
