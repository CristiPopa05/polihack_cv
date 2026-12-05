import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Eye,
  EyeOff,
  Loader2,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export function AuthPage() {
  const { loginUser, registerUser } = useApp();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginUser({ email, password });
      } else {
        await registerUser({ fullName, email, password });
      }
      navigate('/cv');
    } catch (err) {
      setError(err.message || 'Nu am putut procesa cererea.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await loginUser({ isDemo: true });
      navigate('/cv');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <MobileShell showNav={false}>
      <div className="flex min-h-dvh flex-col justify-between px-5 pt-10 pb-8 sm:min-h-[calc(100dvh-2rem)]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col items-start gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-2xl bg-[#2A7B6F] border-b-4 border-[#1E5C53] text-[#FAF8F4]">
                <Compass className="size-6" />
              </div>
              <div>
                <p className="font-display text-xl font-extrabold text-[#1F2421] leading-tight">
                  JobPilot AI
                </p>
                <p className="text-xs font-medium text-[#5C6660]">
                  Agentul tău de carieră, direct de pe telefon
                </p>
              </div>
            </div>

            <div className="mt-1">
              <h1 className="font-display text-[26px] font-extrabold leading-tight text-[#1F2421]">
                CV curat, joburi potrivite și aplicări fără stres.
              </h1>
              <p className="mt-2 text-[15px] leading-relaxed text-[#5C6660]">
                Încarci sau construiești CV-ul în 3 minute, alegi joburile care
                ți se potrivesc și trimiți aplicații adaptate natural.
              </p>
            </div>
          </div>

          <Card>
            <CardContent className="pt-5">
              <div
                role="tablist"
                aria-label="Tip autentificare"
                className="mb-5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[#ECE7DC] p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'login'}
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                  className={cn(
                    'min-h-[42px] rounded-xl font-display text-sm font-bold transition-all cursor-pointer',
                    mode === 'login'
                      ? 'bg-[#FAF8F4] text-[#1F2421] shadow-xs border border-[#E4DFD3]'
                      : 'text-[#5C6660] hover:text-[#1F2421]'
                  )}
                >
                  Autentificare
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'register'}
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                  className={cn(
                    'min-h-[42px] rounded-xl font-display text-sm font-bold transition-all cursor-pointer',
                    mode === 'register'
                      ? 'bg-[#FAF8F4] text-[#1F2421] shadow-xs border border-[#E4DFD3]'
                      : 'text-[#5C6660] hover:text-[#1F2421]'
                  )}
                >
                  Creează cont
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
                {mode === 'register' ? (
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#5C6660]">
                      Nume complet
                    </span>
                    <Input
                      name="fullName"
                      autoComplete="name"
                      placeholder="Ex: Alex Popescu"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </label>
                ) : null}

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#5C6660]">
                    Adresă de email
                  </span>
                  <Input
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="alex@universitate.ro"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-[#5C6660]">
                    Parolă
                  </span>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete={
                        mode === 'login' ? 'current-password' : 'new-password'
                      }
                      placeholder="Minim 6 caractere"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-12"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Ascunde parola' : 'Arată parola'
                      }
                      className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-xl text-[#5C6660] hover:bg-[#ECE7DC] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </label>

                {error ? (
                  <p className="rounded-2xl border border-[#DF5E56]/30 bg-[#FBECEB] px-3.5 py-2.5 text-sm font-medium text-[#B7433C]">
                    {error}
                  </p>
                ) : null}

                <Button3D
                  type="submit"
                  variant="cta"
                  fullWidth
                  disabled={submitting || demoLoading}
                  className="mt-1"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      Se verifică...
                    </>
                  ) : (
                    <>
                      {mode === 'login' ? 'Intră în cont' : 'Creează contul'}
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button3D>
              </form>

              <div className="my-4 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E4DFD3]" />
                <span className="text-xs font-semibold text-[#5C6660]">
                  sau testează instant
                </span>
                <div className="h-px flex-1 bg-[#E4DFD3]" />
              </div>

              <Button3D
                variant="surface"
                fullWidth
                disabled={submitting || demoLoading}
                onClick={handleDemo}
              >
                {demoLoading ? (
                  <>
                    <Loader2 className="size-5 animate-spin text-[#2A7B6F]" />
                    Se pregătește contul demo...
                  </>
                ) : (
                  <>
                    <PlayCircle className="size-5 text-[#2A7B6F]" />
                    Continuă în mod demo
                  </>
                )}
              </Button3D>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs font-medium text-[#5C6660]">
          <ShieldCheck className="size-4 text-[#2A7B6F]" />
          <span>Datele tale rămân controlate de tine. Fără spam.</span>
        </div>
      </div>
    </MobileShell>
  );
}
