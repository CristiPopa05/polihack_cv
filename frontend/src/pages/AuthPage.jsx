import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRight,
  Loader2,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { AppLogo } from '@/components/AppLogo';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs } from '@/components/ui/tabs';
import { useApp } from '@/context/AppContext';

const AUTH_MODES = [
  { value: 'login', label: 'Autentificare' },
  { value: 'register', label: 'Cont nou' },
];

export function AuthPage() {
  const { loginUser } = useApp();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('login');
  const isRegister = mode === 'register';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const start = async (isDemo = false) => {
    setLoading(true);
    setError('');
    try {
      await loginUser({ fullName, email, password, isDemo, mode });
      toast.success(
        isDemo
          ? 'Ai intrat în modul demo'
          : isRegister
            ? 'Contul a fost creat'
            : 'Autentificare reușită'
      );
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <MobileShell showNav={false}>
      <div className="flex min-h-dvh flex-col justify-between gap-6 px-5 pt-8 pb-8 sm:min-h-[calc(100dvh-3rem)]">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-4">
            <AppLogo
              size="lg"
              subtitle="Agentul tău ghidat pentru carieră"
            />

            <div className="rounded-3xl border border-border bg-pink-soft px-5 py-4">
              <h1 className="font-display text-[23px] font-extrabold tracking-[-0.02em] leading-tight text-foreground text-balance">
                CV-ul tău, pregătit pas cu pas pentru următorul job.
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Urmează harta în 4 etape: profil CV, potrivire joburi, adaptare
                naturală și aplicare.
              </p>

              <div className="mt-3.5 flex flex-wrap gap-2">
                <Badge variant="solid">
                  <Sparkles className="size-3.5" aria-hidden="true" />
                  CV ghidat
                </Badge>
                <Badge variant="outline">
                  <Target
                    className="size-3.5 text-primary-ink"
                    aria-hidden="true"
                  />
                  Scor potrivire
                </Badge>
                <Badge variant="outline">
                  <Zap
                    className="size-3.5 text-primary-ink"
                    aria-hidden="true"
                  />
                  Adaptare rapidă
                </Badge>
              </div>
            </div>
          </div>

          <Card>
            <CardContent className="flex flex-col gap-4 pt-5">
              <Tabs
                ariaLabel="Mod autentificare"
                items={AUTH_MODES}
                value={mode}
                onValueChange={(nextMode) => {
                  setMode(nextMode);
                  setError('');
                }}
              />

              <form
                className="flex flex-col gap-3.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  start();
                }}
              >
                {isRegister ? (
                  <label className="flex flex-col gap-1.5 text-sm font-bold text-foreground">
                    Nume complet
                    <Input
                      required
                      autoComplete="name"
                      value={fullName}
                      onChange={(event) => setFullName(event.target.value)}
                      placeholder="Numele tău"
                    />
                  </label>
                ) : null}

                <label className="flex flex-col gap-1.5 text-sm font-bold text-foreground">
                  Email
                  <Input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="nume@example.com"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-bold text-foreground">
                  Parolă
                  <Input
                    required
                    type="password"
                    minLength={isRegister ? 6 : undefined}
                    autoComplete={
                      isRegister ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={isRegister ? 'Minim 6 caractere' : 'Parola ta'}
                  />
                </label>

                {error ? (
                  <p
                    role="alert"
                    className="rounded-2xl border-2 border-pink bg-pink-soft px-3.5 py-2.5 text-sm font-semibold text-destructive"
                  >
                    {error}
                  </p>
                ) : null}

                <Button3D
                  type="submit"
                  variant="primary"
                  disabled={loading}
                  fullWidth
                >
                  {loading ? (
                    <Loader2
                      className="size-5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <ArrowRight className="size-5" aria-hidden="true" />
                  )}
                  {isRegister ? 'Creează contul' : 'Intră în cont'}
                </Button3D>
              </form>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-border" />
                <span className="text-xs font-semibold text-muted-foreground">
                  sau intră imediat
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <Button3D
                variant="secondary"
                fullWidth
                disabled={loading}
                onClick={() => start(true)}
              >
                <PlayCircle
                  className="size-5 text-primary-ink"
                  aria-hidden="true"
                />
                Continuă în mod demo
              </Button3D>
            </CardContent>
          </Card>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground">
          <span
            aria-hidden="true"
            className="flex size-6 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
          >
            <ShieldCheck className="size-3.5" />
          </span>
          <span>Datele tale rămân controlate de tine.</span>
        </div>
      </div>
    </MobileShell>
  );
}
