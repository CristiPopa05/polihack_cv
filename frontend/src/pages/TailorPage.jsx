import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  Map,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Switch } from '@/components/ui/switch';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export function TailorPage() {
  const {
    jobs,
    selectedJobIds,
    tailoredByJobId,
    tailoringLoading,
    generateTailoredForSelected,
    prepareApplicationQueue,
  } = useApp();
  const [selected, setSelected] = useState('');
  const [naturalMode, setNaturalMode] = useState(true);
  const navigate = useNavigate();

  const activeId = selectedJobIds.includes(selected)
    ? selected
    : selectedJobIds[0];
  const tailored = tailoredByJobId[activeId];

  const generate = async () => {
    try {
      await generateTailoredForSelected();
      toast.success('CV-urile personalizate sunt gata');
    } catch {
      /* Shared error shown in MobileShell. */
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(tailored.backendCV, null, 2)], {
        type: 'application/json',
      })
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = tailored.fileName;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Fișier descărcat', { description: tailored.fileName });
  };

  return (
    <MobileShell title="Adaptare CV" step={3}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
          >
            <Wand2 className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              CV-uri personalizate
            </h1>
            <p className="text-sm text-muted-foreground">
              Informații selectate din profilul tău pentru fiecare anunț.
              Profilul Master rămâne neschimbat.
            </p>
          </div>
        </div>

        {!selectedJobIds.length ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <Briefcase aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Niciun job selectat încă</EmptyTitle>
              <EmptyDescription>
                Selectează unul sau mai multe joburi ca să adaptăm CV-ul pe
                cerințele lor.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="w-full flex-col">
              <Button3D
                variant="primary"
                onClick={() => navigate('/jobs')}
                fullWidth
              >
                <Briefcase className="size-5" aria-hidden="true" />
                Alege joburi din listă
              </Button3D>
              <Button3D
                variant="secondary"
                size="sm"
                onClick={() => navigate('/')}
                fullWidth
              >
                <Map className="size-4 text-primary-ink" aria-hidden="true" />
                Înapoi la hartă
              </Button3D>
            </EmptyContent>
          </Empty>
        ) : (
          <>
            {/* Job Selector Pills */}
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {selectedJobIds.map((id) => (
                <Button3D
                  key={id}
                  size="sm"
                  variant={id === activeId ? 'primary' : 'secondary'}
                  onClick={() => setSelected(id)}
                  className="shrink-0 rounded-full"
                >
                  {jobs.find((job) => job.id === id)?.company || id}
                </Button3D>
              ))}
            </div>

            {tailoringLoading ? (
              <Card>
                <CardContent className="flex items-center justify-center gap-3 py-8">
                  <div
                    aria-hidden="true"
                    className="flex size-10 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                  >
                    <Loader2 className="size-5 animate-spin" />
                  </div>
                  <p
                    role="status"
                    className="font-display text-sm font-bold text-foreground"
                  >
                    Se personalizează CV-ul…
                  </p>
                </CardContent>
              </Card>
            ) : null}

            {!tailored ? (
              <Button3D
                variant="primary"
                fullWidth
                disabled={tailoringLoading}
                onClick={generate}
              >
                <Sparkles className="size-5" aria-hidden="true" />
                Generează CV-urile lipsă
              </Button3D>
            ) : (
              <>
                {/* Anti-Detection / Natural Format Card */}
                <Card
                  className={cn(
                    'transition-colors',
                    naturalMode
                      ? 'border-pink bg-pink-soft/80'
                      : 'border-border bg-card'
                  )}
                >
                  <CardContent className="flex flex-col gap-3 pt-4 pb-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <div
                          aria-hidden="true"
                          className={cn(
                            'flex size-10 shrink-0 items-center justify-center rounded-2xl transition-colors',
                            naturalMode
                              ? 'bg-teal text-primary-foreground'
                              : 'border border-pink bg-card text-primary-ink'
                          )}
                        >
                          <ShieldCheck className="size-5" />
                        </div>
                        <div>
                          <p className="font-display text-sm font-extrabold text-foreground">
                            Optimizare Anti-Detecție / Format Natural
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                            {naturalMode
                              ? 'Ton autentic, uman și structură curată ATS-safe.'
                              : 'Mod standard ATS — activează formatul natural pentru un ton mai uman.'}
                          </p>
                        </div>
                      </div>
                      <Switch
                        id="tailor-natural-mode"
                        checked={naturalMode}
                        onCheckedChange={setNaturalMode}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant={naturalMode ? 'solid' : 'outline'}>
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        {naturalMode
                          ? 'Text natural · Format ATS-safe'
                          : 'Mod standard ATS'}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>

                {/* Match Score & Reasoning Card */}
                <Card>
                  <CardContent className="flex flex-col gap-3 pt-5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-lg font-extrabold text-foreground">
                        {tailored.jobTitle} · {tailored.company}
                      </h2>
                      <div
                        aria-hidden="true"
                        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <TrendingUp className="size-4" />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Badge variant="solid" className="tabular-nums">
                        Scor AI: {tailored.afterScore}%
                      </Badge>
                      <Badge variant="outline" className="tabular-nums">
                        Estimare inițială: {tailored.beforeScore}%
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {tailored.matchReasoning}
                    </p>

                    <div className="flex items-start gap-2.5 rounded-2xl bg-pink-soft p-3 text-xs font-semibold text-foreground">
                      <ShieldCheck
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-primary-ink"
                      />
                      <span>
                        Realizările provin din profil. Scorul este o estimare,
                        fără garanții de angajare.
                      </span>
                    </div>
                  </CardContent>
                </Card>

                {/* Tailored Content Preview */}
                <Card>
                  <CardContent className="flex flex-col gap-4 pt-5">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="flex size-8 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <FileCheck2 className="size-4" />
                      </span>
                      <h2 className="font-display text-base font-extrabold text-foreground">
                        Rezumat personalizat
                      </h2>
                    </div>

                    <p className="whitespace-pre-wrap rounded-2xl bg-pink-soft/75 p-3.5 text-[15px] leading-relaxed text-foreground">
                      {tailored.naturalSummary}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {tailored.emphasizedSkills.map((skill) => (
                        <Badge key={skill} variant="solid">
                          {skill}
                        </Badge>
                      ))}
                    </div>

                    <h2 className="font-display text-base font-extrabold text-foreground">
                      Experiență și realizări relevante
                    </h2>

                    <div className="flex flex-col gap-2.5">
                      {tailored.adaptedHighlights.map((item) => (
                        <div
                          key={item.id}
                          className="rounded-2xl border border-border bg-pink-soft/65 p-3.5"
                        >
                          <h3 className="font-display text-xs font-extrabold text-primary-ink">
                            {item.section}
                          </h3>
                          <p className="mt-1 text-sm leading-relaxed text-foreground">
                            {item.naturalText}
                          </p>
                        </div>
                      ))}
                    </div>

                    <p className="text-xs font-medium text-muted-foreground">
                      Pentru corecturi, editează profilul Master și generează
                      din nou. Exportul PDF va fi adăugat separat.
                    </p>
                  </CardContent>
                </Card>

                <div className="flex flex-col gap-2.5">
                  <Button3D variant="secondary" onClick={download} fullWidth>
                    <Download className="size-5 text-primary-ink" aria-hidden="true" />
                    Descarcă CV-ul (JSON)
                  </Button3D>

                  <Button3D
                    variant="primary"
                    fullWidth
                    onClick={() => {
                      prepareApplicationQueue();
                      navigate('/apply');
                    }}
                  >
                    Pregătește aplicarea
                    <ArrowRight className="size-5" aria-hidden="true" />
                  </Button3D>

                  <Button3D
                    variant="soft"
                    size="sm"
                    fullWidth
                    onClick={() => navigate('/')}
                  >
                    <Map className="size-4 text-primary-ink" aria-hidden="true" />
                    Înapoi pe harta progresului
                  </Button3D>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
