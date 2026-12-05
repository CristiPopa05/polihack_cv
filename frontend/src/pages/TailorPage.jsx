import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  FileCheck2,
  Loader2,
  Pencil,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export function TailorPage() {
  const {
    jobs,
    selectedJobIds,
    tailoredByJobId,
    tailoringLoading,
    selectJobsPreset,
    generateTailoredForSelected,
    updateTailoredCV,
    prepareApplicationQueue,
  } = useApp();
  const navigate = useNavigate();

  const [activeJobId, setActiveJobId] = useState(selectedJobIds[0] || '');
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [editingBulletId, setEditingBulletId] = useState(null);
  const [bulletDraft, setBulletDraft] = useState('');

  useEffect(() => {
    if (selectedJobIds.length === 0) {
      setActiveJobId('');
      return;
    }
    if (!selectedJobIds.includes(activeJobId)) {
      setActiveJobId(selectedJobIds[0]);
    }
    const missingAny = selectedJobIds.some((id) => !tailoredByJobId[id]);
    if (missingAny && !tailoringLoading) {
      generateTailoredForSelected(selectedJobIds);
    }
  }, [
    selectedJobIds,
    activeJobId,
    tailoredByJobId,
    tailoringLoading,
    generateTailoredForSelected,
  ]);

  const activeTailored = activeJobId ? tailoredByJobId[activeJobId] : null;

  const handleQuickDemoSelect = async () => {
    const topIds = jobs.slice(0, 2).map((job) => job.id);
    selectJobsPreset(topIds);
    setActiveJobId(topIds[0]);
    await generateTailoredForSelected(topIds);
  };

  const handleToggleNatural = (checked) => {
    if (!activeTailored) return;
    updateTailoredCV(activeTailored.jobId, {
      naturalMode: checked,
      naturalScore: checked ? 96 : 68,
      aiClichéCount: checked ? 0 : 4,
    });
  };

  const startEditSummary = () => {
    if (!activeTailored) return;
    setSummaryDraft(
      activeTailored.naturalMode
        ? activeTailored.naturalSummary
        : activeTailored.rawAtsSummary
    );
    setEditingSummary(true);
  };

  const saveSummaryEdit = () => {
    if (!activeTailored) return;
    const key = activeTailored.naturalMode ? 'naturalSummary' : 'rawAtsSummary';
    updateTailoredCV(activeTailored.jobId, { [key]: summaryDraft });
    setEditingSummary(false);
  };

  const startEditBullet = (hl) => {
    setEditingBulletId(hl.id);
    setBulletDraft(
      activeTailored?.naturalMode ? hl.naturalText : hl.rawAtsText
    );
  };

  const saveBulletEdit = (hlId) => {
    if (!activeTailored) return;
    updateTailoredCV(activeTailored.jobId, (current) => ({
      ...current,
      adaptedHighlights: current.adaptedHighlights.map((item) => {
        if (item.id !== hlId) return item;
        return current.naturalMode
          ? { ...item, naturalText: bulletDraft }
          : { ...item, rawAtsText: bulletDraft };
      }),
    }));
    setEditingBulletId(null);
  };

  const handlePrepareApply = () => {
    prepareApplicationQueue();
    navigate('/apply');
  };

  if (selectedJobIds.length === 0) {
    return (
      <MobileShell>
        <div className="flex flex-col items-center justify-center gap-4 pt-12 text-center">
          <div className="flex size-16 items-center justify-center rounded-3xl bg-[#F1EEF9] text-[#8B78C9]">
            <Wand2 className="size-8" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
              Niciun job selectat încă
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C6660]">
              Alege 1 sau mai multe joburi din listă pentru a genera CV-uri
              adaptate și naturalizate pentru fiecare anunț.
            </p>
          </div>
          <div className="mt-2 flex w-full flex-col gap-2.5">
            <Button3D
              variant="cta"
              fullWidth
              onClick={() => navigate('/jobs')}
            >
              <Briefcase className="size-5" />
              Alege joburi din listă
            </Button3D>
            <Button3D
              variant="surface"
              fullWidth
              onClick={handleQuickDemoSelect}
            >
              <Sparkles className="size-5 text-[#8B78C9]" />
              Selectează top 2 joburi (demo rapid)
            </Button3D>
          </div>
        </div>
      </MobileShell>
    );
  }

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
            CV-uri personalizate
          </h1>
          <p className="mt-0.5 text-sm text-[#5C6660]">
            Verifică adaptarea pentru fiecare job și ajustează rapid dacă vrei.
          </p>
        </div>

        {/* Job Selector Tabs / Chips */}
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {selectedJobIds.map((jobId) => {
            const job = jobs.find((item) => item.id === jobId);
            const tailored = tailoredByJobId[jobId];
            if (!job) return null;
            const active = jobId === activeJobId;

            return (
              <button
                key={jobId}
                type="button"
                onClick={() => {
                  setActiveJobId(jobId);
                  setEditingSummary(false);
                  setEditingBulletId(null);
                }}
                className={cn(
                  'flex min-h-[46px] shrink-0 items-center gap-2 rounded-2xl border-2 px-3.5 py-2 text-left transition-all cursor-pointer',
                  active
                    ? 'border-[#2A7B6F] bg-[#2A7B6F] text-[#FAF8F4]'
                    : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#1F2421] hover:bg-[#ECE7DC]'
                )}
              >
                <div className="flex flex-col">
                  <span className="font-display text-xs font-extrabold leading-tight">
                    {job.company}
                  </span>
                  <span
                    className={cn(
                      'text-[11px] font-semibold',
                      active ? 'text-[#E5F1EE]' : 'text-[#5C6660]'
                    )}
                  >
                    {tailored
                      ? `${tailored.beforeScore}% → ${tailored.afterScore}%`
                      : `${job.matchScore}%`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {tailoringLoading || !activeTailored ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <Loader2 className="size-8 animate-spin text-[#8B78C9]" />
              <p className="font-display text-base font-bold text-[#1F2421]">
                Adaptăm CV-ul pe cerințele jobului...
              </p>
              <p className="text-xs text-[#5C6660]">
                Aliniem cuvintele-cheie și eliminăm formulările artificiale.
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Anti-Detection / Natural Format Card */}
            <Card
              className={cn(
                'border-2 transition-colors',
                activeTailored.naturalMode
                  ? 'border-[#2A7B6F]/45 bg-[#E5F1EE]/45'
                  : 'border-[#E5A93B]/50 bg-[#FCF4E3]/55'
              )}
            >
              <CardContent className="pt-4 pb-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div
                      className={cn(
                        'mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-2xl',
                        activeTailored.naturalMode
                          ? 'bg-[#2A7B6F] text-[#FAF8F4]'
                          : 'bg-[#E5A93B] text-[#FAF8F4]'
                      )}
                    >
                      <ShieldCheck className="size-5" />
                    </div>
                    <div>
                      <p className="font-display text-sm font-extrabold text-[#1F2421]">
                        Optimizare Anti-Detecție / Format Natural
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#5C6660]">
                        {activeTailored.naturalMode
                          ? 'Ton autentic, uman — elimină clișeele AI și trece sigur de filtrele ATS.'
                          : 'Mod standard ATS — păstrează formulări mai rigide, cu risc de a suna robotic.'}
                      </p>
                    </div>
                  </div>
                  <Switch
                    id="natural-mode-switch"
                    checked={activeTailored.naturalMode}
                    onCheckedChange={handleToggleNatural}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    variant={activeTailored.naturalMode ? 'default' : 'amber'}
                  >
                    {activeTailored.naturalMode
                      ? 'Text natural • Format ATS-safe'
                      : 'Formulări standard • Verifică tonul'}
                  </Badge>
                  <Badge variant="lavender">
                    Scor natural: {activeTailored.naturalScore}%
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Score Uplift & Keywords */}
            <Card>
              <CardContent className="pt-4 pb-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileCheck2 className="size-5 shrink-0 text-[#8B78C9]" />
                    <span className="truncate font-display text-xs font-bold text-[#1F2421]">
                      {activeTailored.fileName}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#E5F1EE] px-2.5 py-1 font-display text-xs font-extrabold text-[#1E5C53]">
                    <TrendingUp className="size-3.5" />
                    {activeTailored.beforeScore}% → {activeTailored.afterScore}%
                  </span>
                </div>

                <div>
                  <p className="mb-1.5 text-[11px] font-bold text-[#5C6660]">
                    Cuvinte-cheie evidențiate din anunț
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeTailored.keywordsAdded.map((kw) => (
                      <Badge key={kw} variant="lavender">
                        + {kw}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Tailored CV Preview with Quick Inline Editing */}
            <Card>
              <CardContent className="pt-5 flex flex-col gap-5">
                {/* Summary */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#2A7B6F]">
                      Rezumat adaptat pentru {activeTailored.company}
                    </span>
                    {!editingSummary ? (
                      <button
                        type="button"
                        onClick={startEditSummary}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#ECE7DC] px-2.5 py-1 text-xs font-bold text-[#1F2421] hover:bg-[#E4DFD3] cursor-pointer"
                      >
                        <Pencil className="size-3" />
                        Editează
                      </button>
                    ) : null}
                  </div>

                  {editingSummary ? (
                    <div className="flex flex-col gap-2">
                      <Textarea
                        value={summaryDraft}
                        onChange={(e) => setSummaryDraft(e.target.value)}
                        className="min-h-[110px]"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSummary(false)}
                          className="min-h-[38px] rounded-xl bg-[#ECE7DC] px-3 text-xs font-bold text-[#5C6660] cursor-pointer"
                        >
                          Anulează
                        </button>
                        <button
                          type="button"
                          onClick={saveSummaryEdit}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#2A7B6F] px-3.5 text-xs font-bold text-[#FAF8F4] cursor-pointer"
                        >
                          <Check className="size-3.5" />
                          Salvează
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="rounded-2xl border border-[#8B78C9]/30 bg-[#F1EEF9]/50 p-3.5 text-sm leading-relaxed text-[#1F2421]">
                      {activeTailored.naturalMode
                        ? activeTailored.naturalSummary
                        : activeTailored.rawAtsSummary}
                    </p>
                  )}
                </div>

                {/* Adapted Bullets */}
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-bold text-[#5C6660]">
                    Puncte rescrise pentru cerințele jobului
                  </span>

                  {activeTailored.adaptedHighlights.map((hl) => {
                    const isEditing = editingBulletId === hl.id;
                    const textValue = activeTailored.naturalMode
                      ? hl.naturalText
                      : hl.rawAtsText;

                    return (
                      <div
                        key={hl.id}
                        className="rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3.5"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-[#1F2421]">
                            {hl.section}
                          </span>
                          {!isEditing ? (
                            <button
                              type="button"
                              onClick={() => startEditBullet(hl)}
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#5C6660] hover:bg-[#ECE7DC] hover:text-[#1F2421] cursor-pointer"
                            >
                              <Pencil className="size-3" />
                              Editează
                            </button>
                          ) : null}
                        </div>

                        {isEditing ? (
                          <div className="flex flex-col gap-2">
                            <Textarea
                              value={bulletDraft}
                              onChange={(e) => setBulletDraft(e.target.value)}
                              className="min-h-[84px] bg-[#FAF8F4]"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingBulletId(null)}
                                className="min-h-[36px] rounded-xl bg-[#ECE7DC] px-3 text-xs font-bold text-[#5C6660] cursor-pointer"
                              >
                                Anulează
                              </button>
                              <button
                                type="button"
                                onClick={() => saveBulletEdit(hl.id)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#2A7B6F] px-3 text-xs font-bold text-[#FAF8F4] cursor-pointer"
                              >
                                <Check className="size-3.5" />
                                Salvează
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm leading-relaxed text-[#1F2421]">
                            {textValue}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap gap-1">
                          {hl.addedKeywords.map((kw) => (
                            <Badge key={kw} variant="lavender" className="text-[11px]">
                              {kw}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Changes Summary */}
                <div className="rounded-2xl bg-[#E5F1EE]/50 p-3.5">
                  <p className="mb-2 text-xs font-bold text-[#1E5C53]">
                    Ce a adaptat agentul
                  </p>
                  <ul className="flex flex-col gap-1.5">
                    {activeTailored.changesLog.map((note) => (
                      <li
                        key={note}
                        className="flex items-start gap-2 text-xs text-[#1F2421]"
                      >
                        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-[#2A7B6F]" />
                        <span>{note}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Button3D
              variant="cta"
              fullWidth
              onClick={handlePrepareApply}
              className="mt-1"
            >
              Pregătește aplicarea ({selectedJobIds.length}{' '}
              {selectedJobIds.length === 1 ? 'job' : 'joburi'})
              <ArrowRight className="size-4" />
            </Button3D>
          </>
        )}
      </div>
    </MobileShell>
  );
}
