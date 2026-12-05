import { lazy, Suspense, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { useApp } from '@/context/AppContext';
const PDFPreview = lazy(() =>
  import('@/components/PDFPreview').then((module) => ({
    default: module.PDFPreview,
  }))
);
export function TailorPage() {
  const {
    jobs,
    selectedJobIds,
    tailoredByJobId,
    tailoringLoading,
    generateTailoredForSelected,
    preparePersonalApplication,
  } = useApp();
  const [selected, setSelected] = useState('');
  const [preparing, setPreparing] = useState(false);
  const navigate = useNavigate();
  const ids = selectedJobIds.length
    ? selectedJobIds
    : Object.keys(tailoredByJobId);
  const activeId = ids.includes(selected) ? selected : ids[0];
  const tailored = tailoredByJobId[activeId];
  const generate = (force = false) =>
    generateTailoredForSelected(ids, force).catch(() => {});
  const prepare = async () => {
    setPreparing(true);
    try {
      await preparePersonalApplication(activeId);
      navigate('/apply');
    } catch {
      /* Shared error. */
    } finally {
      setPreparing(false);
    }
  };
  return (
    <MobileShell title="Adaptare CV" step={3}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
            Experiența ta, pusă în context
          </p>
          <h1 className="font-display text-2xl font-extrabold">
            CV adaptat pentru fiecare job
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            Agentul folosește faptele confirmate și exprimarea ta. Verifică
            rezultatul exact în PDF înainte de aplicare.
          </p>
        </div>
        {!ids.length ? (
          <Button3D fullWidth onClick={() => navigate('/jobs')}>
            <Briefcase className="size-5" />
            Găsește joburi potrivite
          </Button3D>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {ids.map((id) => (
                <Button3D
                  key={id}
                  size="sm"
                  variant={id === activeId ? 'primary' : 'secondary'}
                  onClick={() => setSelected(id)}
                >
                  {tailoredByJobId[id]?.company ||
                    jobs.find((job) => job.id === id)?.company ||
                    'Job selectat'}
                </Button3D>
              ))}
            </div>
            {tailoringLoading && (
              <p role="status" className="flex items-center gap-2 text-sm">
                <Loader2 className="size-5 animate-spin" />
                Adaptăm CV-ul și verificăm afirmațiile…
              </p>
            )}
            {!tailored ? (
              <Button3D
                fullWidth
                disabled={tailoringLoading}
                onClick={() => generate()}
              >
                Generează CV-urile selectate
              </Button3D>
            ) : (
              <>
                <section className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4">
                  <h2 className="font-display text-lg font-bold">
                    {tailored.jobTitle}
                  </h2>
                  <p className="text-sm font-bold text-primary">
                    {tailored.company}
                  </p>
                  <Badge variant="soft">
                    Potrivire evaluată de AI: {tailored.afterScore}%
                  </Badge>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {tailored.matchReasoning}
                  </p>
                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="size-4 shrink-0 text-primary" />
                    Scorul explică relevanța profilului, fără să promită
                    angajarea. Datele neconfirmate nu sunt adăugate în CV.
                  </p>
                </section>
                <Suspense
                  fallback={
                    <p className="text-sm">Se încarcă previzualizarea…</p>
                  }
                >
                  <PDFPreview
                    jobId={activeId}
                    refreshKey={tailored.backendCV.summary}
                  />
                </Suspense>
                <Button3D
                  fullWidth
                  disabled={preparing || tailoringLoading}
                  onClick={prepare}
                >
                  {preparing ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <ArrowRight className="size-5" />
                  )}
                  {preparing
                    ? 'Scriem candidatura în stilul tău…'
                    : 'Pregătește candidatura pentru acest job'}
                </Button3D>
                <Button3D
                  fullWidth
                  variant="secondary"
                  disabled={tailoringLoading}
                  onClick={() => generate(true)}
                >
                  <RefreshCw className="size-4" />
                  Regenerează din profilul actual
                </Button3D>
              </>
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
