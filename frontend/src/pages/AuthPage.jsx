import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Loader2 } from 'lucide-react';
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const start = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await loginUser({ fullName, email });
      navigate('/cv');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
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
          <h2 className="font-display text-2xl font-extrabold leading-tight">
            Un pas înainte în cariera ta.
            <br />
            Începem cu tine.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#5C6660]">
            Discută cu agentul despre ce știi să faci și ce îți dorești. Căutăm
            joburi în România și pregătim un CV și o candidatură care te
            reprezintă.
          </p>
        </div>
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <p className="text-base text-[#5C6660]">
              Cum te numești? Prima întrebare va fi pregătită special pentru
              tine.
            </p>
            <form onSubmit={start} className="flex flex-col gap-4">
              <label className="flex flex-col gap-2 text-sm font-bold">
                Nume complet
                <Input
                  required
                  autoComplete="name"
                  placeholder="Numele tău"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-2 text-sm font-bold">
                Email (opțional)
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="nume@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </label>
              {error && (
                <p role="alert" className="text-sm text-[#B7433C]">
                  {error}
                </p>
              )}
              <Button3D fullWidth type="submit" disabled={busy}>
                {busy ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <ArrowRight className="size-5" />
                )}
                Începe discuția cu agentul
              </Button3D>
            </form>
          </CardContent>
        </Card>
        <p className="text-xs leading-relaxed text-[#5C6660]">
          CV-ul și răspunsurile se păstrează în spațiul tău de lucru pe serverul
          local. Poți continua din același browser.
        </p>
      </div>
    </MobileShell>
  );
}
