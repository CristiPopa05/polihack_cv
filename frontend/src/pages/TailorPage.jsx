import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Download,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { useApp } from '@/context/AppContext';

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
  const navigate = useNavigate();
  const activeId = selectedJobIds.includes(selected)
    ? selected
    : selectedJobIds[0];
  const tailored = tailoredByJobId[activeId];
  const generate = () => generateTailoredForSelected().catch(() => {});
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
  };
  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-extrabold">
          CV-uri personalizate
        </h1>
        <p className="text-base text-[#5C6660]">
          Informații selectate din profilul tău pentru fiecare anunț. Profilul
          Master rămâne neschimbat.
        </p>
        {!selectedJobIds.length ? (
          <Button3D onClick={() => navigate('/jobs')} fullWidth>
            <Briefcase />
            Alege joburi din listă
          </Button3D>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {selectedJobIds.map((id) => (
                <Button3D
                  key={id}
                  size="sm"
                  variant={id === activeId ? 'primary' : 'surface'}
                  onClick={() => setSelected(id)}
                >
                  {jobs.find((job) => job.id === id)?.company || id}
                </Button3D>
              ))}
            </div>
            {tailoringLoading && (
              <p role="status" className="flex items-center gap-2">
                <Loader2 className="size-5 animate-spin" />
                Se personalizează CV-ul…
              </p>
            )}
            {!tailored ? (
              <Button3D
                fullWidth
                disabled={tailoringLoading}
                onClick={generate}
              >
                Generează CV-urile lipsă
              </Button3D>
            ) : (
              <>
                <Card>
                  <CardContent className="flex flex-col gap-3 pt-5">
                    <h2 className="font-display text-lg font-bold">
                      {tailored.jobTitle} · {tailored.company}
                    </h2>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="lavender">
                        Scor AI: {tailored.afterScore}%
                      </Badge>
                      <Badge variant="neutral">
                        Estimare inițială: {tailored.beforeScore}%
                      </Badge>
                    </div>
                    <p className="text-sm text-[#5C6660]">
                      {tailored.matchReasoning}
                    </p>
                    <p className="flex items-start gap-2 text-sm text-[#2A7B6F]">
                      <ShieldCheck className="size-5 shrink-0" />
                      Realizările provin din profil. Scorul este o estimare,
                      fără garanții de angajare.
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="flex flex-col gap-4 pt-5">
                    <h2 className="font-display font-bold">
                      Rezumat personalizat
                    </h2>
                    <p className="whitespace-pre-wrap text-base">
                      {tailored.naturalSummary}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {tailored.emphasizedSkills.map((skill) => (
                        <Badge key={skill}>{skill}</Badge>
                      ))}
                    </div>
                    <h2 className="font-display font-bold">
                      Experiență și realizări relevante
                    </h2>
                    {tailored.adaptedHighlights.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#E4DFD3] p-3"
                      >
                        <h3 className="text-sm font-bold text-[#2A7B6F]">
                          {item.section}
                        </h3>
                        <p className="mt-1 text-base">{item.naturalText}</p>
                      </div>
                    ))}
                    <p className="text-sm text-[#5C6660]">
                      Pentru corecturi, editează profilul Master și generează
                      din nou. Exportul PDF va fi adăugat separat.
                    </p>
                  </CardContent>
                </Card>
                <Button3D variant="surface" onClick={download} fullWidth>
                  <Download className="size-5" />
                  Descarcă CV-ul (JSON)
                </Button3D>
                <Button3D
                  fullWidth
                  onClick={() => {
                    prepareApplicationQueue();
                    navigate('/apply');
                  }}
                >
                  Pregătește aplicarea
                  <ArrowRight className="size-5" />
                </Button3D>
              </>
            )}
          </>
        )}
      </div>
    </MobileShell>
  );
}
