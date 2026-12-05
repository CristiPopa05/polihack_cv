import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Loader2, PlayCircle } from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';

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
      navigate('/cv');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <MobileShell showNav={false}>
      <div className="flex min-h-dvh flex-col justify-center gap-6 px-5 py-10">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-2xl border-b-4 border-[#1E5C53] bg-[#2A7B6F] text-[#FAF8F4]">
            <Compass />
          </div>
          <h1 className="font-display text-2xl font-extrabold">JobPilot AI</h1>
        </div>
        <div>
          <h2 className="font-display text-xl font-extrabold">
            CV-ul tău, pregătit pentru următorul job.
          </h2>
          <p className="mt-2 text-base text-[#5C6660]">
            Importă un CV, completează profilul sau discută cu agentul AI. Apoi
            personalizează-l pentru fiecare anunț.
          </p>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="grid grid-cols-2 gap-2">
              {[
                ['login', 'Autentificare'],
                ['register', 'Cont nou'],
              ].map(([value, label]) => (
                <Button3D
                  key={value}
                  type="button"
                  variant={mode === value ? undefined : 'surface'}
                  disabled={loading}
                  onClick={() => {
                    setMode(value);
                    setError('');
                  }}
                >
                  {label}
                </Button3D>
              ))}
            </div>
            <form
              className="flex flex-col gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                start();
              }}
            >
              {isRegister && (
                <label className="flex flex-col gap-2 text-sm font-semibold">
                  Nume complet
                  <Input
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    placeholder="Numele tău"
                  />
                </label>
              )}
              <label className="flex flex-col gap-2 text-sm font-semibold">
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
              <label className="flex flex-col gap-2 text-sm font-semibold">
                Parolă
                <Input
                  required
                  type="password"
                  minLength={isRegister ? 6 : undefined}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={isRegister ? 'Minim 6 caractere' : 'Parola ta'}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-[#B7433C]">
                  {error}
                </p>
              )}
              <Button3D type="submit" disabled={loading} fullWidth>
                {loading ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <ArrowRight className="size-5" />
                )}
                {isRegister ? 'Creează contul' : 'Intră în cont'}
              </Button3D>
            </form>
            <Button3D
              variant="surface"
              fullWidth
              disabled={loading}
              onClick={() => start(true)}
            >
              <PlayCircle className="size-5" />
              Continuă în mod demo
            </Button3D>
          </CardContent>
        </Card>
      </div>
    </MobileShell>
  );
}
