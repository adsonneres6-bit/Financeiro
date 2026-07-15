import { useState } from 'react';
import { Wallet, Loader2, Phone, AlertCircle, ArrowRight, UserCog } from 'lucide-react';
import { formatPhoneMask } from '../hooks/useAuth';

interface LoginScreenProps {
  onLogin: (phone: string) => Promise<boolean>;
  error: string | null;
}

interface WelcomeScreenProps {
  userName: string;
  onEnter: () => void;
  onSwitchUser: () => void;
}

export function LoginScreen({ onLogin, error }: LoginScreenProps) {
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setLoading(true);
    await onLogin(phone);
    setLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
            <Wallet size={32} />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white">Fluxo</h1>
            <p className="text-sm text-slate-400">Controle Financeiro</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-300">
                Informe seu telefone
              </label>
              <div className="relative">
                <Phone size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneMask(e.target.value))}
                  placeholder="(11) 91234-5678"
                  type="tel"
                  autoFocus
                  className="w-full rounded-lg border border-slate-600 bg-slate-900 py-3 pl-11 pr-4 text-white placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
                <AlertCircle size={16} className="flex-shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || phone.replace(/\D/g, '').length < 10}
              className="w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 size={16} className="animate-spin" /> Verificando...
                </span>
              ) : (
                'Continuar'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function WelcomeScreen({ userName, onEnter, onSwitchUser }: WelcomeScreenProps) {
  const isFemale = userName.toLowerCase() === 'esposa';
  const emoji = isFemale ? '👩' : '👨';
  const welcomeText = isFemale ? 'Bem-vinda novamente' : 'Bem-vindo novamente';

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
            <Wallet size={32} />
          </div>
          <div className="text-center">
            <h1 className="text-2xl font-bold text-white">Fluxo</h1>
            <p className="text-sm text-slate-400">Controle Financeiro</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700 bg-slate-800/50 p-8 space-y-6">
          <div className="flex flex-col items-center gap-4">
            <span className="text-6xl">{emoji}</span>
            <div className="text-center">
              <p className="text-sm text-slate-400">{welcomeText}</p>
              <p className="text-xl font-bold text-white">{userName}</p>
            </div>
          </div>

          <button
            onClick={onEnter}
            className="w-full rounded-lg bg-blue-600 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            <span className="flex items-center justify-center gap-2">
              Entrar <ArrowRight size={16} />
            </span>
          </button>

          <button
            onClick={onSwitchUser}
            className="w-full text-center text-sm text-slate-500 transition-colors hover:text-slate-300"
          >
            <span className="inline-flex items-center gap-1.5">
              <UserCog size={14} /> Trocar usuário
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
