import React, { useState, useEffect } from 'react';
import { supabase, supabaseService } from '../lib/supabase';
import { User, Mail, School, BookOpen, LogOut, Check, ShieldAlert, Sparkles, RefreshCw, Upload } from 'lucide-react';
import AdminPanel from './AdminPanel';

interface SettingsViewProps {
  currentEmail: string;
  onLogout: () => void;
  onNavigateToTab: (tab: any) => void;
  userName: string;
  setUserName: (name: string) => void;
  userCourse: string;
  setUserCourse: (course: string) => void;
  userInstitution: string;
  setUserInstitution: (institution: string) => void;
  userAvatar: string;
  setUserAvatar: (avatar: string) => void;
}

export default function SettingsView({
  currentEmail,
  onLogout,
  onNavigateToTab,
  userName,
  setUserName,
  userCourse,
  setUserCourse,
  userInstitution,
  setUserInstitution,
  userAvatar,
  setUserAvatar,
}: SettingsViewProps) {
  const [loading, setLoading] = useState(false);
  const [successToast, setSuccessToast] = useState(false);

  // Form states initialized with props
  const [inputName, setInputName] = useState(userName || 'Layane de Carvalho Castro');
  const [inputCourse, setInputCourse] = useState(userCourse || 'Estudante de Medicina');
  const [inputInstitution, setInputInstitution] = useState(userInstitution || 'UBA');
  const [inputAvatar, setInputAvatar] = useState(userAvatar || '');

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  // Synchronize from props when changed
  useEffect(() => {
    if (userName) setInputName(userName);
  }, [userName]);

  useEffect(() => {
    if (userCourse) setInputCourse(userCourse);
  }, [userCourse]);

  useEffect(() => {
    if (userInstitution) setInputInstitution(userInstitution);
  }, [userInstitution]);

  useEffect(() => {
    if (userAvatar) setInputAvatar(userAvatar);
  }, [userAvatar]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Verificar limite de tamanho (5MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('O arquivo de imagem deve ter no máximo 5MB.');
      return;
    }

    setIsUploading(true);
    setUploadError('');

    try {
      if (supabase && supabaseService) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          // Upload real de arquivos do Supabase
          const publicUrl = await supabaseService.uploadAvatar(user.id, file);
          
          // Atualiza automaticamente as colunas 'avatar' e 'avatar_url'
          const { error } = await supabase
            .from('profiles')
            .update({
              avatar: publicUrl,
              avatar_url: publicUrl,
              updated_at: new Date().toISOString()
            })
            .eq('id', user.id);

          if (error) {
            console.error('Erro ao salvar avatar no banco:', error);
            throw error;
          }

          // Atualiza os estados locais imediatamente
          setInputAvatar(publicUrl);
          setUserAvatar(publicUrl);
          localStorage.setItem('logstudy_useravatar', publicUrl);
        }
      }
    } catch (err: any) {
      console.error('Erro geral no fluxo de upload:', err);
      setUploadError('Falha ao processar o upload do avatar. Verifique sua conexão.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveSettings = async () => {
    setLoading(true);
    try {
      if (supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { error } = await supabase
            .from('profiles')
            .update({
              name: inputName,
              course: inputCourse,
              institution: inputInstitution,
              avatar: inputAvatar,
              avatar_url: inputAvatar,
              updated_at: new Date().toISOString()
            })
            .eq('id', user.id);

          if (error) {
            console.error('Error updating profile in Supabase:', error);
          }
        }
      }
    } catch (err) {
      console.error('Error in handleSaveSettings:', err);
    } finally {
      // Update local storage and react states immediately
      setUserName(inputName);
      setUserCourse(inputCourse);
      setUserInstitution(inputInstitution);
      setUserAvatar(inputAvatar);

      localStorage.setItem('logstudy_fullname', inputName);
      localStorage.setItem('logstudy_username', inputName);
      localStorage.setItem('logstudy_usercourse', inputCourse);
      localStorage.setItem('logstudy_userinstitution', inputInstitution);
      localStorage.setItem('logstudy_useravatar', inputAvatar);

      setLoading(false);
      setSuccessToast(true);
      setTimeout(() => setSuccessToast(false), 3000);
    }
  };

  const isAdminEmail = 
    currentEmail.toLowerCase() === 'layaneccastroo@gmail.com' || 
    currentEmail.toLowerCase() === 'layanecastrooba@gmail.com' ||
    currentEmail.toLowerCase() === 'layanecastrouba@gmail.com';

  return (
    <div className="relative space-y-8 pb-32 max-w-2xl mx-auto w-full animate-in fade-in slide-in-from-bottom-4 duration-300">
      
      {/* Background glow effects */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-3xl -z-10 bg-radial from-amber-950/10 via-zinc-950 to-zinc-950">
        <div className="absolute top-[10%] right-[25%] w-60 h-60 bg-amber-500/5 rounded-full blur-[80px]" />
      </div>

      {/* Success Toast */}
      {successToast && (
        <div className="framer-motion fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-amber-500 text-black px-5 py-3 rounded-full flex items-center gap-2 font-bold shadow-[0_4px_24px_rgba(245,158,11,0.4)] animate-bounce font-sans text-xs">
          <Check className="h-4 w-4 stroke-[3]" />
          <span>Configurações salvas e sincronizadas com sucesso!</span>
        </div>
      )}

      {/* Header section */}
      <div className="text-left space-y-1 border-b border-zinc-900 pb-4">
        <span className="text-[10px] uppercase font-mono tracking-widest text-amber-500 font-extrabold flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-amber-400 animate-pulse" />
          Gerenciamento e Privacidade de Dados
        </span>
        <h2 className="text-2xl font-black text-white font-sans uppercase">
          ⚙️ Painel de Configurações
        </h2>
        <p className="text-xs text-zinc-400 font-sans">
          Ajuste seus dados cadastrais, as credenciais acadêmicas e acesse as ferramentas de moderação geral.
        </p>
      </div>

      {/* BLOCO 1: FORMULÁRIO DE ALTERAÇÃO DE DADOS CADASTRAIS */}
      <div className="bg-zinc-900/40 border border-zinc-800/80 backdrop-blur-xl p-6 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all text-left space-y-5">
        <div className="flex items-center gap-2 border-b border-zinc-800/60 pb-3">
          <div className="w-8 h-8 rounded-full bg-amber-500/10 text-amber-400 flex items-center justify-center">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-widest">
              Identidade e Dados Cadastrais
            </h3>
            <p className="text-[10px] text-zinc-500 font-mono">Modifique os dados de exibição do estudante</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5">
              Nome de Exibição
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-550" />
              <input
                type="text"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                placeholder="Seu nome completo"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5">
              E-mail de Acesso (Não Editável)
            </label>
            <div className="relative opacity-60">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-550" />
              <input
                type="email"
                value={currentEmail}
                disabled
                className="w-full bg-zinc-950 border border-zinc-900 rounded-xl pl-10 pr-4 py-2.5 text-sm text-zinc-500 font-sans cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5">
              Curso / Especialização
            </label>
            <div className="relative">
              <BookOpen className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-550" />
              <input
                type="text"
                value={inputCourse}
                onChange={(e) => setInputCourse(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                placeholder="Exemplo: Estudante de Medicina"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5">
              Instituição / Faculdade
            </label>
            <div className="relative">
              <School className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-550" />
              <input
                type="text"
                value={inputInstitution}
                onChange={(e) => setInputInstitution(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-850 hover:border-zinc-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:ring-1 focus:ring-amber-500 transition-all font-sans"
                placeholder="Exemplo: UBA"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5">
            Foto de Perfil (Upload do Dispositivo)
          </label>
          <div className="flex flex-col sm:flex-row items-center gap-4 bg-zinc-950 p-4 rounded-xl border border-zinc-850">
            {/* Visual Avatar preview with animated spinner */}
            <div className="relative group shrink-0">
              <img
                src={inputAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=156&auto=format&fit=crop'}
                alt="Avatar"
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-full object-cover border border-zinc-800 bg-zinc-900"
                referrerPolicy="no-referrer"
              />
              {isUploading && (
                <div className="absolute inset-0 bg-black/70 rounded-full flex items-center justify-center">
                  <RefreshCw className="h-5 w-5 text-amber-500 animate-spin" />
                </div>
              )}
            </div>

            <div className="flex-1 w-full text-center sm:text-left space-y-1.5">
              <div className="flex justify-center sm:justify-start">
                <label className="px-4.5 py-2 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-bold font-mono rounded-xl transition duration-150 cursor-pointer flex items-center gap-2">
                  <Upload className="h-3.5 w-3.5 text-amber-500" />
                  <span>Selecionar Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    disabled={isUploading}
                    className="hidden"
                  />
                </label>
              </div>
              <p className="text-[10px] text-zinc-550 font-mono leading-relaxed">
                Arraste ou envie imagens PNG, JPG ou GIF de até 5MB. O upload atualiza automaticamente as configurações públicas do seu avatar.
              </p>
              {uploadError && (
                <p className="text-[10px] text-red-500 font-mono font-bold animate-pulse">
                  {uploadError}
                </p>
              )}
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-[9px] uppercase font-mono text-zinc-500 block font-bold mr-1">Atalhos Rápidos:</span>
            {[
              { name: 'Gojo Satoru', url: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAaCmDC0beQAx3AdaI1WP6BlgJ930jAOIrUFy9x4rxO-M8YtsLIzZnfh_9Pf6DL-U_QuEizQf6bf_zAFjJijQvELS-rLalnDhBY1jPkRc-9Ld7pNcsSnLx9urJasZGQW-yBwre3MU4CsnQXFMenGCM5e_7O33S7P9BTm0Ssa9lRVhlh-vF_q8X-oIT67dN6RBF0YchEFUYJ-QNS4gWYyS18RITpjVTTZt9MhwPOeJbUQK_j9vKlK4v8XxGtC7WN7SSM9T1oYxwSX3eZ' },
              { name: 'Alternativo 1', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?q=80&w=256&auto=format&fit=crop' },
              { name: 'Alternativo 2', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=256&auto=format&fit=crop' }
            ].map((v, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setInputAvatar(v.url)}
                className={`text-[10px] py-1 px-2.5 rounded-lg border transition-all ${
                  inputAvatar === v.url
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-400 font-bold'
                    : 'bg-zinc-950 border-zinc-850 text-zinc-400 hover:text-white'
                }`}
              >
                {v.name}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-zinc-800/40 flex justify-end">
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={loading}
            className="w-full sm:w-auto px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black rounded-xl font-bold text-xs transition duration-150 flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-amber-500/15 disabled:opacity-50"
          >
            {loading ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-4 w-4 stroke-[2.5]" />
            )}
            <span>Salvar Alterações Acadêmicas</span>
          </button>
        </div>
      </div>

      {/* BLOCO 2: CONTROLE DE USUÁRIOS (ADM) - RESTREITO AOS EMAILS AUTORIZADOS */}
      {isAdminEmail && (
        <div className="bg-zinc-900/40 border border-zinc-800/80 backdrop-blur-xl p-6 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.5)] transition-all text-left space-y-4">
          <div className="flex items-center gap-2 border-b border-zinc-800/60 pb-3">
            <div className="w-8 h-8 rounded-full bg-red-500/10 text-red-400 flex items-center justify-center">
              <ShieldAlert className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-mono text-zinc-300 uppercase tracking-widest">
                Controle de Usuários (ADM)
              </h3>
              <p className="text-[10px] text-zinc-500 font-mono">Moderação de Estudantes e Auditoria de Fraudes</p>
            </div>
          </div>

          <div className="border border-zinc-900 rounded-xl overflow-hidden bg-zinc-950">
            <AdminPanel currentAdminEmail={currentEmail} onNavigateToTab={onNavigateToTab} />
          </div>
        </div>
      )}

      {/* BLOCO 3: BOTÃO DE SAIR / DESCONECTAR */}
      <div className="bg-zinc-900/30 border border-zinc-850/50 p-6 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4 text-left">
        <div>
          <h4 className="text-xs font-bold font-mono text-zinc-400 uppercase tracking-wide">Desconectar da Conta</h4>
          <p className="text-[11px] text-zinc-550 leading-relaxed mt-0.5 font-sans">
            Encerra o acesso autenticado ao LogStudy neste dispositivo. Seus dados continuam sincronizados de forma segura no Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full sm:w-auto px-5 py-3 bg-red-550/10 hover:bg-red-500/10 hover:text-red-400 border border-red-500/30 hover:border-red-500/50 text-red-500 font-bold text-xs rounded-xl transition duration-150 flex items-center justify-center gap-2 cursor-pointer uppercase tracking-widest font-mono"
        >
          <LogOut className="h-4 w-4" />
          <span>Sair da Conta</span>
        </button>
      </div>

    </div>
  );
}
