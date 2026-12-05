import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle2,
  Code2,
  FileUp,
  FolderGit2,
  Github,
  GraduationCap,
  Linkedin,
  Loader2,
  Map,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UploadCloud,
  UserRound,
} from 'lucide-react';
import { InterviewPanel } from '@/components/InterviewPanel';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { StepProgress } from '@/components/ui/StepProgress';
import { useApp } from '@/context/AppContext';
import { EMPTY_CV, SUGGESTED_SKILLS } from '@/mocks/cvMock';
import { cn } from '@/lib/utils';

const WIZARD_STEPS = [
  { id: 1, label: 'Contact', title: 'Date de contact și linkuri' },
  { id: 2, label: 'Educație', title: 'Unde studiezi sau ai absolvit?' },
  { id: 3, label: 'Proiecte', title: 'Proiecte personale relevante' },
  { id: 4, label: 'Skill-uri', title: 'Ce tehnologii folosești?' },
  {
    id: 5,
    label: 'Experiență',
    title: 'Experiență, voluntariat sau coordonare',
  },
];

const EXTRACTION_STAGES = [
  'Citire structură PDF / DOCX',
  'Extragere experiență, educație și proiecte',
  'Mapare skill-uri tehnice compatibile ATS',
  'Pregătire profil principal JobPilot',
];

export function CVHubPage() {
  const { user, masterCV, handleUploadCV, handleSaveCV, handleImportText } =
    useApp();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // 'hub' | 'upload' | 'wizard' | 'interview'
  const [view, setView] = useState('hub');
  const [extracting, setExtracting] = useState(false);
  const [extractionStep, setExtractionStep] = useState(0);
  const [uploadedName, setUploadedName] = useState('');
  const [cvText, setCvText] = useState('');
  const [importRole, setImportRole] = useState('');

  // Wizard state
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => ({
    ...EMPTY_CV,
    fullName: user?.fullName || '',
    email: user?.email || '',
  }));
  const [customSkill, setCustomSkill] = useState('');
  const [noFormalExp, setNoFormalExp] = useState(false);
  const [savingWizard, setSavingWizard] = useState(false);

  const openWizard = (prefillFromMaster = false) => {
    if (prefillFromMaster && masterCV) {
      setDraft({
        ...EMPTY_CV,
        ...masterCV,
        education:
          masterCV.education?.length > 0
            ? masterCV.education
            : EMPTY_CV.education,
        projects:
          masterCV.projects?.length > 0 ? masterCV.projects : EMPTY_CV.projects,
        experience:
          masterCV.experience?.length > 0
            ? masterCV.experience
            : EMPTY_CV.experience,
        skills: masterCV.skills || [],
      });
    } else {
      setDraft({
        ...EMPTY_CV,
        fullName: user?.fullName || '',
        email: user?.email || '',
      });
    }
    setStep(1);
    setNoFormalExp(false);
    setView('wizard');
  };

  const runExtraction = async (file) => {
    setUploadedName(file?.name || 'Profil demonstrativ');
    setExtracting(true);
    setExtractionStep(1);
    try {
      await handleUploadCV(file);
      toast.success('CV-ul a fost încărcat în profil');
      setView('hub');
    } catch {
      /* API errors are shown in the shared shell. */
    } finally {
      setExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const importText = async () => {
    setExtracting(true);
    setUploadedName('CV introdus ca text');
    try {
      await handleImportText(cvText, importRole);
      toast.success('Textul CV-ului a fost importat');
      setView('hub');
    } catch {
      /* Preserve text for retry. */
    } finally {
      setExtracting(false);
    }
  };

  const handleFileSelected = (event) => {
    const selected = event.target.files?.[0];
    if (selected) {
      runExtraction(selected);
    }
  };

  const updateListField = (listKey, index, field, value) => {
    setDraft((prev) => ({
      ...prev,
      [listKey]: prev[listKey].map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addListItem = (listKey, template) => {
    setDraft((prev) => ({
      ...prev,
      [listKey]: [
        ...prev[listKey],
        { ...template, id: `${listKey}_${Date.now()}` },
      ],
    }));
  };

  const removeListItem = (listKey, index) => {
    setDraft((prev) => {
      if (prev[listKey].length <= 1) return prev;
      return {
        ...prev,
        [listKey]: prev[listKey].filter((_, idx) => idx !== index),
      };
    });
  };

  const toggleSkill = (skill) => {
    setDraft((prev) => {
      const exists = prev.skills.includes(skill);
      return {
        ...prev,
        skills: exists
          ? prev.skills.filter((s) => s !== skill)
          : [...prev.skills, skill],
      };
    });
  };

  const addCustomSkill = () => {
    const trimmed = customSkill.trim();
    if (!trimmed) return;
    if (!draft.skills.includes(trimmed)) {
      setDraft((prev) => ({ ...prev, skills: [...prev.skills, trimmed] }));
    }
    setCustomSkill('');
  };

  const finishWizard = async () => {
    setSavingWizard(true);
    try {
      const cleaned = {
        ...draft,
        summary: draft.summary || '',
        education: draft.education.filter((item) => item.institution.trim()),
        projects: draft.projects.filter((item) => item.name.trim()),
        experience: noFormalExp
          ? []
          : draft.experience.filter(
              (item) => item.role.trim() || item.organization.trim()
            ),
      };
      await handleSaveCV(cleaned);
      toast.success('CV-ul tău principal a fost salvat');
      setView('hub');
    } catch {
      // Keep the draft and display the shared API error.
    } finally {
      setSavingWizard(false);
    }
  };

  if (view === 'interview') {
    return (
      <MobileShell title="CV-ul tău" step={1}>
        <InterviewPanel onBack={() => setView('hub')} />
      </MobileShell>
    );
  }

  // --- UPLOAD SUB-VIEW ---
  if (view === 'upload') {
    return (
      <MobileShell title="Încarcă CV" step={1}>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Button3D
                variant="secondary"
                shape="round"
                disabled={extracting}
                onClick={() => !extracting && setView('hub')}
                aria-label="Înapoi la CV Hub"
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </Button3D>
              <span className="font-display text-sm font-bold text-muted-foreground">
                Înapoi la CV Hub
              </span>
            </div>
            <Badge variant="default">Import rapid</Badge>
          </div>

          <div>
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              Încarcă CV-ul tău
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Acceptăm PDF, DOCX sau TXT. Agentul extrage automat experiența,
              proiectele și skill-urile tale.
            </p>
          </div>

          <Card>
            <CardContent className="pt-5">
              {!extracting ? (
                <div className="flex flex-col gap-4">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileSelected}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex min-h-[188px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-pink bg-pink-soft/75 p-6 text-center transition-colors hover:border-teal hover:bg-pink-soft cursor-pointer"
                  >
                    <div
                      aria-hidden="true"
                      className="flex size-16 items-center justify-center rounded-full border-b-4 border-teal-edge bg-teal text-primary-foreground"
                    >
                      <UploadCloud className="size-8" />
                    </div>
                    <div>
                      <p className="font-display text-base font-extrabold text-foreground">
                        Atinge pentru a alege un fișier
                      </p>
                      <p className="mt-1 text-xs font-semibold text-muted-foreground">
                        PDF, DOCX sau TXT · maxim 5 MiB
                      </p>
                    </div>
                  </button>

                  <label className="flex flex-col gap-2 text-sm font-bold text-foreground">
                    Sau lipește textul CV-ului
                    <Textarea
                      aria-label="Textul CV-ului"
                      value={cvText}
                      onChange={(event) => setCvText(event.target.value)}
                      maxLength={60000}
                      placeholder="Lipește aici conținutul CV-ului tău..."
                      className="min-h-[150px]"
                    />
                  </label>

                  <label className="flex flex-col gap-2 text-sm font-bold text-foreground">
                    Rol dorit (opțional)
                    <Input
                      value={importRole}
                      onChange={(event) => setImportRole(event.target.value)}
                      placeholder="Backend Python Developer"
                    />
                  </label>

                  <Button3D
                    variant="secondary"
                    fullWidth
                    disabled={!cvText.trim()}
                    onClick={importText}
                  >
                    Importă textul CV-ului
                  </Button3D>

                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-border" />
                    <span className="text-xs font-semibold text-muted-foreground">
                      testare rapidă
                    </span>
                    <div className="h-px flex-1 bg-border" />
                  </div>

                  <Button3D
                    variant="primary"
                    fullWidth
                    onClick={() => runExtraction(null)}
                  >
                    <FileUp className="size-5" aria-hidden="true" />
                    Încarcă profilul demo (date fictive)
                  </Button3D>
                </div>
              ) : (
                <div className="flex flex-col gap-4 py-3">
                  <div className="flex items-center gap-3 rounded-3xl border border-border bg-pink-soft p-4">
                    <div
                      aria-hidden="true"
                      className="flex size-11 shrink-0 items-center justify-center rounded-full bg-teal text-primary-foreground"
                    >
                      <Loader2 className="size-6 animate-spin" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-extrabold text-foreground">
                        Analizăm {uploadedName}
                      </p>
                      <p className="text-xs font-medium text-muted-foreground">
                        Structurare automată fără invenții
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {EXTRACTION_STAGES.map((label, idx) => {
                      const done = idx < extractionStep;
                      const active = idx === extractionStep;
                      return (
                        <div
                          key={label}
                          className={cn(
                            'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-semibold transition-colors',
                            done
                              ? 'border-teal bg-teal text-primary-foreground'
                              : active
                                ? 'border-pink bg-pink-soft text-foreground'
                                : 'border-border bg-card text-muted-foreground'
                          )}
                        >
                          {done ? (
                            <CheckCircle2
                              aria-hidden="true"
                              className="size-5 shrink-0 text-primary-foreground"
                            />
                          ) : active ? (
                            <Loader2
                              aria-hidden="true"
                              className="size-5 shrink-0 animate-spin text-primary-ink"
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="size-5 shrink-0 rounded-full border-2 border-pink"
                            />
                          )}
                          <span>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </MobileShell>
    );
  }

  // --- DUOLINGO-STYLE STEP WIZARD ---
  if (view === 'wizard') {
    const activeMeta = WIZARD_STEPS[step - 1];

    return (
      <MobileShell title="Construiește CV" step={1}>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Button3D
                variant="secondary"
                shape="round"
                onClick={() =>
                  step === 1 ? setView('hub') : setStep((s) => s - 1)
                }
                aria-label={step === 1 ? 'Înapoi' : 'Pasul anterior'}
              >
                <ArrowLeft className="size-5" aria-hidden="true" />
              </Button3D>
              <span className="font-display text-sm font-bold text-muted-foreground">
                {step === 1 ? 'Înapoi' : 'Pasul anterior'}
              </span>
            </div>
            <Badge variant="default">Builder ghidat</Badge>
          </div>

          <StepProgress
            currentStep={step}
            totalSteps={WIZARD_STEPS.length}
            stepLabel={activeMeta.label}
          />

          <div>
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              {activeMeta.title}
            </h1>
          </div>

          <Card>
            <CardContent className="pt-5">
              {step === 1 ? (
                <div className="flex flex-col gap-3.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-muted-foreground">
                      Nume complet *
                    </span>
                    <Input
                      placeholder="Ex: Alex Popescu"
                      value={draft.fullName}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, fullName: e.target.value }))
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-muted-foreground">
                      Rol dorit
                    </span>
                    <Input
                      placeholder="Ex: Junior Frontend Developer"
                      value={draft.targetRole}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, targetRole: e.target.value }))
                      }
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold text-muted-foreground">
                        Email *
                      </span>
                      <Input
                        type="email"
                        placeholder="alex@email.ro"
                        value={draft.email}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, email: e.target.value }))
                        }
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold text-muted-foreground">
                        Telefon
                      </span>
                      <Input
                        placeholder="+40 7xx xxx xxx"
                        value={draft.phone}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, phone: e.target.value }))
                        }
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-bold text-muted-foreground">
                      Locație preferată / Remote
                    </span>
                    <Input
                      placeholder="Cluj-Napoca, România"
                      value={draft.location}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, location: e.target.value }))
                      }
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3.5">
                    <label className="flex flex-col gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        <Github
                          aria-hidden="true"
                          className="size-3.5 text-primary-ink"
                        />{' '}
                        GitHub
                      </span>
                      <Input
                        placeholder="github.com/utilizator"
                        value={draft.github}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, github: e.target.value }))
                        }
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
                        <Linkedin
                          aria-hidden="true"
                          className="size-3.5 text-primary-ink"
                        />{' '}
                        LinkedIn
                      </span>
                      <Input
                        placeholder="linkedin.com/in/utilizator"
                        value={draft.linkedin}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, linkedin: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="flex flex-col gap-4">
                  {draft.education.map((edu, index) => (
                    <div
                      key={edu.id}
                      className="flex flex-col gap-3 rounded-3xl border border-border bg-pink-soft/75 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="solid">Educație #{index + 1}</Badge>
                        {draft.education.length > 1 ? (
                          <Button3D
                            variant="secondary"
                            shape="round"
                            onClick={() => removeListItem('education', index)}
                            aria-label="Șterge educație"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button3D>
                        ) : null}
                      </div>
                      <Input
                        placeholder="Universitate / Facultate (ex: UTCN)"
                        value={edu.institution}
                        onChange={(e) =>
                          updateListField(
                            'education',
                            index,
                            'institution',
                            e.target.value
                          )
                        }
                      />
                      <Input
                        placeholder="Specializare (ex: Calculatoare și IT)"
                        value={edu.degree}
                        onChange={(e) =>
                          updateListField(
                            'education',
                            index,
                            'degree',
                            e.target.value
                          )
                        }
                      />
                      <Input
                        placeholder="Perioadă (ex: 2023 – 2027)"
                        value={edu.period}
                        onChange={(e) =>
                          updateListField(
                            'education',
                            index,
                            'period',
                            e.target.value
                          )
                        }
                      />
                      <Input
                        placeholder="Realizări (ex: bursă, hackathon, proiecte)"
                        value={edu.highlights}
                        onChange={(e) =>
                          updateListField(
                            'education',
                            index,
                            'highlights',
                            e.target.value
                          )
                        }
                      />
                    </div>
                  ))}

                  <Button3D
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() =>
                      addListItem('education', {
                        institution: '',
                        degree: '',
                        period: '',
                        highlights: '',
                      })
                    }
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Adaugă încă o instituție
                  </Button3D>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="flex flex-col gap-4">
                  <p className="rounded-2xl bg-pink-soft px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-muted-foreground">
                    Include 1–2 proiecte de facultate, hackathon sau personale.
                    Menționează rezultatul (utilizatori, timp economisit,
                    premiu).
                  </p>
                  {draft.projects.map((proj, index) => (
                    <div
                      key={proj.id}
                      className="flex flex-col gap-3 rounded-3xl border border-border bg-pink-soft/75 p-4"
                    >
                      <div className="flex items-center justify-between">
                        <Badge variant="solid">Proiect #{index + 1}</Badge>
                        {draft.projects.length > 1 ? (
                          <Button3D
                            variant="secondary"
                            shape="round"
                            onClick={() => removeListItem('projects', index)}
                            aria-label="Șterge proiect"
                          >
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button3D>
                        ) : null}
                      </div>
                      <Input
                        placeholder="Nume proiect (ex: CampusFlow)"
                        value={proj.name}
                        onChange={(e) =>
                          updateListField(
                            'projects',
                            index,
                            'name',
                            e.target.value
                          )
                        }
                      />
                      <Textarea
                        placeholder="Ce problemă rezolvă și ce impact a avut?"
                        value={proj.description}
                        onChange={(e) =>
                          updateListField(
                            'projects',
                            index,
                            'description',
                            e.target.value
                          )
                        }
                        className="min-h-[88px]"
                      />
                      <Input
                        placeholder="Tehnologii (ex: React, Tailwind, SQL)"
                        value={proj.tech}
                        onChange={(e) =>
                          updateListField(
                            'projects',
                            index,
                            'tech',
                            e.target.value
                          )
                        }
                      />
                      <Input
                        placeholder="Link GitHub sau demo (opțional)"
                        value={proj.link}
                        onChange={(e) =>
                          updateListField(
                            'projects',
                            index,
                            'link',
                            e.target.value
                          )
                        }
                      />
                    </div>
                  ))}

                  <Button3D
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={() =>
                      addListItem('projects', {
                        name: '',
                        description: '',
                        tech: '',
                        link: '',
                      })
                    }
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Adaugă încă un proiect
                  </Button3D>
                </div>
              ) : null}

              {step === 4 ? (
                <div className="flex flex-col gap-4">
                  <p className="text-xs font-semibold leading-relaxed text-muted-foreground">
                    Atinge skill-urile pe care le stăpânești sau adaugă altele
                    noi mai jos.
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {SUGGESTED_SKILLS.map((skill) => {
                      const active = draft.skills.includes(skill);
                      return (
                        <button
                          key={skill}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleSkill(skill)}
                          className={cn(
                            'inline-flex min-h-[44px] items-center gap-1.5 rounded-full border-2 px-4 text-sm font-bold transition-[background-color,transform,border-width] active:translate-y-[2px] cursor-pointer',
                            active
                              ? 'border-teal border-b-4 border-b-teal-edge bg-teal text-primary-foreground'
                              : 'border-pink border-b-4 border-b-pink-edge bg-card text-foreground hover:bg-pink-soft'
                          )}
                        >
                          {active ? (
                            <Check className="size-3.5" aria-hidden="true" />
                          ) : null}
                          {skill}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      placeholder="Adaugă alt skill (ex: TypeScript, C++)"
                      value={customSkill}
                      onChange={(e) => setCustomSkill(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomSkill();
                        }
                      }}
                    />
                    <Button3D
                      variant="primary"
                      shape="round"
                      onClick={addCustomSkill}
                      aria-label="Adaugă skill"
                      title="Adaugă skill"
                    >
                      <Plus className="size-5" aria-hidden="true" />
                    </Button3D>
                  </div>

                  {draft.skills.length > 0 ? (
                    <div className="rounded-3xl border border-border bg-pink-soft p-4">
                      <p className="mb-2 text-xs font-bold text-primary-ink tabular-nums">
                        Selectate ({draft.skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {draft.skills.map((skill) => (
                          <Badge key={skill} variant="solid">
                            {skill}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {step === 5 ? (
                <div className="flex flex-col gap-4">
                  <button
                    type="button"
                    aria-pressed={noFormalExp}
                    onClick={() => setNoFormalExp((prev) => !prev)}
                    className={cn(
                      'flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 text-left text-sm font-bold transition-colors cursor-pointer',
                      noFormalExp
                        ? 'border-teal bg-teal text-primary-foreground'
                        : 'border-pink bg-card text-foreground hover:bg-pink-soft'
                    )}
                  >
                    <span>
                      Încă nu am experiență formală (pun accent pe proiecte)
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border-2',
                        noFormalExp
                          ? 'border-card bg-card text-teal'
                          : 'border-pink bg-card'
                      )}
                    >
                      {noFormalExp ? <Check className="size-3.5" /> : null}
                    </span>
                  </button>

                  {!noFormalExp ? (
                    <>
                      {draft.experience.map((exp, index) => (
                        <div
                          key={exp.id}
                          className="flex flex-col gap-3 rounded-3xl border border-border bg-pink-soft/75 p-4"
                        >
                          <div className="flex items-center justify-between">
                            <Badge variant="solid">
                              Experiență / Voluntariat #{index + 1}
                            </Badge>
                            {draft.experience.length > 1 ? (
                              <Button3D
                                variant="secondary"
                                shape="round"
                                onClick={() =>
                                  removeListItem('experience', index)
                                }
                                aria-label="Șterge experiență"
                              >
                                <Trash2 className="size-4" aria-hidden="true" />
                              </Button3D>
                            ) : null}
                          </div>
                          <Input
                            placeholder="Rol (ex: Web Intern / Coordonator Tehnic)"
                            value={exp.role}
                            onChange={(e) =>
                              updateListField(
                                'experience',
                                index,
                                'role',
                                e.target.value
                              )
                            }
                          />
                          <Input
                            placeholder="Companie / Organizație studențească"
                            value={exp.organization}
                            onChange={(e) =>
                              updateListField(
                                'experience',
                                index,
                                'organization',
                                e.target.value
                              )
                            }
                          />
                          <Input
                            placeholder="Perioadă (ex: Iul 2025 – Sep 2025)"
                            value={exp.period}
                            onChange={(e) =>
                              updateListField(
                                'experience',
                                index,
                                'period',
                                e.target.value
                              )
                            }
                          />
                          <Textarea
                            placeholder="Ce ai construit și ce rezultat concret ai obținut?"
                            value={exp.impact}
                            onChange={(e) =>
                              updateListField(
                                'experience',
                                index,
                                'impact',
                                e.target.value
                              )
                            }
                            className="min-h-[84px]"
                          />
                        </div>
                      ))}

                      <Button3D
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() =>
                          addListItem('experience', {
                            role: '',
                            organization: '',
                            period: '',
                            impact: '',
                          })
                        }
                      >
                        <Plus className="size-4" aria-hidden="true" />
                        Adaugă încă o experiență
                      </Button3D>
                    </>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="pt-1">
            {step < WIZARD_STEPS.length ? (
              <Button3D
                variant="primary"
                fullWidth
                onClick={() => setStep((s) => s + 1)}
              >
                Continuă
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button3D>
            ) : (
              <Button3D
                variant="primary"
                fullWidth
                disabled={savingWizard}
                onClick={finishWizard}
              >
                {savingWizard ? (
                  <>
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                    Salvăm CV-ul tău...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-5" aria-hidden="true" />
                    Finalizează și salvează CV-ul
                  </>
                )}
              </Button3D>
            )}
          </div>
        </div>
      </MobileShell>
    );
  }

  // --- MAIN HUB VIEW ---
  return (
    <MobileShell title="CV-ul tău" step={1}>
      <div className="flex flex-col gap-4">
        <Button3D
          variant="soft"
          fullWidth
          onClick={() => setView('interview')}
        >
          <Sparkles className="size-5 text-primary-ink" aria-hidden="true" />
          Discută cu agentul AI
        </Button3D>

        {!masterCV ? (
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold leading-tight text-foreground text-balance">
                Ai deja un CV sau îl construim împreună?
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                Alege varianta cea mai rapidă. Din acest profil principal,
                agentul va găsi și personaliza joburile pentru tine.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setView('upload')}
              className="group flex w-full flex-col gap-3.5 rounded-3xl border-2 border-pink border-b-[5px] border-b-pink-edge bg-card p-5 text-left transition-[background-color,transform,border-width] active:translate-y-[2px] active:border-b-2 hover:bg-pink-soft/60 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  aria-hidden="true"
                  className="flex size-14 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
                >
                  <FileUp className="size-7" />
                </div>
                <Badge variant="solid">Cel mai rapid · 30 sec</Badge>
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Încarcă CV-ul tău
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Încarcă un fișier PDF, DOCX sau TXT existent, iar agentul
                  extrage automat datele structurate.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 font-display text-sm font-extrabold text-primary-ink">
                <span>Încarcă document</span>
                <span
                  aria-hidden="true"
                  className="flex size-7 items-center justify-center rounded-full bg-teal text-primary-foreground transition-transform group-hover:translate-x-0.5"
                >
                  <ArrowRight className="size-4" />
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openWizard(false)}
              className="group flex w-full flex-col gap-3.5 rounded-3xl border-2 border-pink border-b-[5px] border-b-pink-edge bg-card p-5 text-left transition-[background-color,transform,border-width] active:translate-y-[2px] active:border-b-2 hover:bg-pink-soft/60 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div
                  aria-hidden="true"
                  className="flex size-14 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
                >
                  <Sparkles className="size-7" />
                </div>
                <Badge variant="default">5 pași simpli · 3 min</Badge>
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold text-foreground">
                  Construiește CV pas cu pas
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                  Răspunzi la 5 pași scurți (contact, studii, proiecte,
                  skill-uri, experiență) și generăm un CV clar, gata de ATS.
                </p>
              </div>
              <div className="inline-flex items-center gap-2 font-display text-sm font-extrabold text-primary-ink">
                <span>Începe ghidul interactiv</span>
                <span
                  aria-hidden="true"
                  className="flex size-7 items-center justify-center rounded-full bg-teal text-primary-foreground transition-transform group-hover:translate-x-0.5"
                >
                  <ArrowRight className="size-4" />
                </span>
              </div>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-extrabold text-foreground">
                  CV-ul tău principal
                </h1>
                <p className="truncate text-xs font-semibold text-muted-foreground">
                  {masterCV.fileName} · {masterCV.updatedAt}
                </p>
              </div>
              <Badge variant="solid" className="tabular-nums">
                {masterCV.completeness}% complet
              </Badge>
            </div>

            <Card className="border-pink bg-pink-soft/75">
              <CardContent className="flex flex-col gap-3.5 pt-5">
                <div className="flex items-center gap-3">
                  <div
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full border-b-4 border-teal-edge bg-teal text-primary-foreground"
                  >
                    <CheckCircle2 className="size-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-extrabold text-foreground">
                      {masterCV.isComplete
                        ? 'Profil pregătit pentru potrivire'
                        : 'Completează rolul, skill-urile și realizările'}
                    </p>
                    <p className="text-xs font-semibold text-muted-foreground tabular-nums">
                      {masterCV.skills?.length || 0} skill-uri ·{' '}
                      {masterCV.projects?.length || 0} proiecte ·{' '}
                      {masterCV.experience?.length || 0} experiențe
                    </p>
                  </div>
                </div>

                <Progress value={masterCV.completeness} className="bg-card" />

                <div className="grid grid-cols-2 gap-2.5">
                  <Button3D
                    variant="secondary"
                    size="sm"
                    onClick={() => openWizard(true)}
                  >
                    <Pencil className="size-3.5" aria-hidden="true" />
                    Editează rapid
                  </Button3D>
                  <Button3D
                    variant="secondary"
                    size="sm"
                    onClick={() => setView('upload')}
                  >
                    <FileUp className="size-3.5" aria-hidden="true" />
                    Încarcă alt PDF
                  </Button3D>
                </div>
              </CardContent>
            </Card>

            <div className="flex flex-col gap-2.5">
              <Button3D
                variant="primary"
                fullWidth
                onClick={() => navigate('/jobs')}
              >
                <Briefcase className="size-5" aria-hidden="true" />
                Vezi joburile compatibile
                <ArrowRight className="size-4" aria-hidden="true" />
              </Button3D>
              <Button3D
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => navigate('/')}
              >
                <Map className="size-4 text-primary-ink" aria-hidden="true" />
                Înapoi pe harta progresului
              </Button3D>
            </div>

            {/* Clean Master CV Preview */}
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-xl">{masterCV.fullName}</CardTitle>
                    <p className="mt-0.5 text-sm font-semibold text-primary-ink">
                      {masterCV.targetRole || 'Candidat Tehnic'}
                    </p>
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex size-11 shrink-0 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                  >
                    <UserRound className="size-5" />
                  </div>
                </div>
                <p className="mt-1 text-xs font-medium text-muted-foreground">
                  {[masterCV.location, masterCV.email, masterCV.phone]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </CardHeader>

              <CardContent className="flex flex-col gap-5">
                {masterCV.summary ? (
                  <div>
                    <p className="mb-1.5 text-xs font-bold text-muted-foreground">
                      Rezumat
                    </p>
                    <p className="rounded-2xl bg-pink-soft/75 p-3.5 text-sm leading-relaxed text-foreground">
                      {masterCV.summary}
                    </p>
                  </div>
                ) : null}

                {masterCV.skills?.length > 0 ? (
                  <div>
                    <p className="mb-2 flex items-center gap-2 text-xs font-bold text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="flex size-6 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <Code2 className="size-3.5" />
                      </span>
                      Skill-uri tehnice
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {masterCV.skills.map((skill) => (
                        <Badge key={skill} variant="secondary">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}

                {masterCV.projects?.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="flex size-6 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <FolderGit2 className="size-3.5" />
                      </span>
                      Proiecte
                    </p>
                    {masterCV.projects.map((proj) => (
                      <div
                        key={proj.id}
                        className="rounded-2xl border border-border bg-pink-soft/65 p-3.5"
                      >
                        <p className="font-display text-sm font-extrabold text-foreground">
                          {proj.name}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {proj.description}
                        </p>
                        {proj.tech ? (
                          <p className="mt-1.5 text-[11px] font-bold text-primary-ink">
                            {proj.tech}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                {masterCV.experience?.length > 0 ? (
                  <div className="flex flex-col gap-2.5">
                    <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="flex size-6 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <Briefcase className="size-3.5" />
                      </span>
                      Experiență & Voluntariat
                    </p>
                    {masterCV.experience.map((exp) => (
                      <div
                        key={exp.id}
                        className="rounded-2xl border border-border bg-pink-soft/65 p-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="font-display text-sm font-extrabold text-foreground">
                            {exp.role}
                          </p>
                          <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">
                            {exp.period}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-primary-ink">
                          {exp.organization}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {exp.impact}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {masterCV.education?.length > 0 ? (
                  <div className="flex flex-col gap-2">
                    <p className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                      <span
                        aria-hidden="true"
                        className="flex size-6 items-center justify-center rounded-full bg-pink-soft text-primary-ink"
                      >
                        <GraduationCap className="size-3.5" />
                      </span>
                      Educație
                    </p>
                    {masterCV.education.map((edu) => (
                      <div
                        key={edu.id}
                        className="rounded-2xl border border-border bg-pink-soft/65 p-3.5"
                      >
                        <p className="font-display text-sm font-extrabold text-foreground">
                          {edu.institution}
                        </p>
                        <p className="text-xs font-semibold text-muted-foreground">
                          {edu.degree} {edu.period ? `· ${edu.period}` : ''}
                        </p>
                        {edu.highlights ? (
                          <p className="mt-1 text-xs font-bold text-primary-ink">
                            {edu.highlights}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </MobileShell>
  );
}
