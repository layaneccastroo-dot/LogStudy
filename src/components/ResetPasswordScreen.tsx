import React, { useState } from 'react';
import { Lock, Eye, EyeOff, ShieldAlert, CheckCircle2 } from './Icons';
import mascotSun from '../assets/images/mascot_sun_correct_1779893581238.png';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

interface ResetPasswordScreenProps {
  onBackToLogin: () => void;
}

export default function ResetPasswordScreen({ onBackToLogin }: ResetPasswordScreenProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!newPassword) {
      setErrorMsg('Por favor, informe a nova senha.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMsg('A senha precisa ter no mínimo 6 caracteres.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg('As senhas informadas não correspondem.');
      return;
    }

    setIsLoading(true);

    try {
      if (isSupabaseConfigured && supabase) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) throw error;
        
        setSuccessMsg('Senha atualizada com sucesso!');
        // Keep the success screen open briefly so they read it, then send back to login
        setTimeout(() => {
          onBackToLogin();
        }, 3000);
      } else {
        // Mock success in Sandbox mode
        setSuccessMsg('Senha atualizada com sucesso! (Modo de Simulação Sandbox)');
        setTimeout(() => {
          onBackToLogin();
        }, 3000);
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Erro ao redefinir a sua senha no Supabase.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-4 relative font-sans overflow-hidden select-none antialiased">
      {/* Background Visual Blurs */}
      <div className="fixed -top-40 -left-40 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="fixed -bottom-40 -right-40 w-96 h-96 bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Outer Card */}
      <div className="w-full max-w-md bg-zinc-900/40 backdrop-blur-md border border-zinc-900 p-8 sm:p-10 rounded-2xl shadow-2xl relative z-10 text-center">
        
        {/* --- SOLZINHO EM MODO FIGURINHA (SEM FUNDO) --- */}
        <div className="flex flex-col items-center justify-center mb-6 w-full">
          {/* Apenas a imagem do bonequinho solta, sem boxes ou fundos pretos ao redor */}
          <img 
            src={mascotSun} 
            alt="LogStudy SKB Logo" 
            className="w-24 h-24 object-contain mb-3" 
            style={{ mixBlendMode: 'screen' }}
          />
          
          {/* Nome do Aplicativo */}
          <h1 className="text-3xl font-extrabold tracking-tight text-white text-center mb-0">
            Log<span className="text-emerald-400">Study</span>
          </h1>
        </div>

        {/* Mensagens de Subtexto Centralizadas */}
        <div className="text-center mb-6">
          <p className="text-xs uppercase tracking-widest text-[#39FF14] font-mono font-bold">
            Redefinição de Senha
          </p>
          <p className="text-sm text-zinc-400 mt-1 lines-normal px-2">
            Insira sua nova senha de acesso seguro abaixo
          </p>
        </div>

        {/* FEEDBACK STATUS MSG */}
        {errorMsg && (
          <div className="mb-4 bg-rose-500/10 border border-rose-500/20 px-3 py-2.5 rounded-xl text-xs text-rose-400 flex items-center gap-2 text-left">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-4 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2.5 rounded-xl text-xs text-[#39FF14] flex items-center gap-2 text-left">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#39FF14]" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* REDEFINE PASSWORD FORM */}
        <form onSubmit={handleUpdatePassword} className="space-y-4 text-left">
          
          {/* PASSWORD INPUT 1 */}
          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
              Nova Senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="No mínimo 6 caracteres"
                className="w-full bg-zinc-950/70 border border-zinc-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:outline-hidden focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* PASSWORD CONFIRMATION */}
          <div>
            <label className="block text-[10px] uppercase font-mono tracking-widest text-zinc-400 mb-1.5 font-bold">
              Confirme a Nova Senha
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
              <input
                type={showConfirmPassword ? 'text' : 'password'}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repita a nova senha"
                className="w-full bg-zinc-950/70 border border-zinc-800 rounded-xl pl-10 pr-10 py-2.5 text-sm text-white focus:outline-hidden focus:border-emerald-500/80 focus:ring-1 focus:ring-emerald-500/40 transition-all font-sans"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
              >
                {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* ACTION SUBMIT BUTTON */}
          <button
            type="submit"
            disabled={isLoading || !!successMsg}
            style={{ backgroundColor: isLoading ? '#14532d' : '#39FF14' }}
            className="w-full py-3.5 text-black font-extrabold text-xs uppercase tracking-wider rounded-xl hover:bg-emerald-350 transition-all duration-300 cursor-pointer shadow-[0_4px_20px_rgba(57,255,20,0.3)] hover:shadow-[0_4px_25px_rgba(57,255,20,0.45)] outline-hidden active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <span className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin"></span>
                Atualizando Senha...
              </>
            ) : (
              'Atualizar Senha'
            )}
          </button>

          {/* DISCRETE LINK BACK */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={onBackToLogin}
              className="text-xs text-zinc-400 hover:text-[#39FF14] transition-colors underline font-medium cursor-pointer"
            >
              Voltar para a tela de login
            </button>
          </div>
        </form>

      </div>
      
      {/* Footer Tag */}
      <span className="text-[10px] text-zinc-650 font-mono select-none mt-8 block">
        Plataforma LogStudy de Alta Performance • Versão Criptográfica 1.0
      </span>
    </div>
  );
}
