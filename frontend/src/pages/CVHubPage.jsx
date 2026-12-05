import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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

  // 'hub' | 'upload' | 'wizard'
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
      setView('hub');
    } catch {
      // Keep the draft and display the shared API error.
    } finally {
      setSavingWizard(false);
    }
  };

  if (view === 'interview')
    return (
      <MobileShell>
        <InterviewPanel onBack={() => setView('hub')} />
      </MobileShell>
    );

  // --- UPLOAD SUB-VIEW ---
  if (view === 'upload') {
    return (
      <MobileShell>
        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={() => !extracting && setView('hub')}
            className="inline-flex w-fit items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-[#5C6660] hover:bg-[#ECE7DC] cursor-pointer"
          >
            <ArrowLeft className="size-4" />
            Înapoi la CV Hub
          </button>

          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
              Încarcă CV-ul tău
            </h1>
            <p className="mt-1 text-sm text-[#5C6660]">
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
                    className="flex min-h-[190px] w-full flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-[#2A7B6F]/45 bg-[#E5F1EE]/45 p-6 text-center transition-colors hover:bg-[#E5F1EE]/75 cursor-pointer"
                  >
                    <div className="flex size-14 items-center justify-center rounded-2xl bg-[#2A7B6F] border-b-4 border-[#1E5C53] text-[#FAF8F4]">
                      <UploadCloud className="size-7" />
                    </div>
                    <div>
                      <p className="font-display text-base font-bold text-[#1F2421]">
                        Atinge pentru a alege un fișier
                      </p>
                      <p className="mt-1 text-xs text-[#5C6660]">
                        PDF, DOCX sau TXT • maxim 5 MiB
                      </p>
                    </div>
                  </button>

                  <label className="flex flex-col gap-2 text-sm font-bold">
                    Sau lipește textul CV-ului
                    <Textarea
                      aria-label="Textul CV-ului"
                      value={cvText}
                      onChange={(event) => setCvText(event.target.value)}
                      maxLength={60000}
                      className="min-h-[160px]"
                    />
                  </label>
                  <label className="flex flex-col gap-2 text-sm font-bold">
                    Rol dorit (opțional)
                    <Input
                      value={importRole}
                      onChange={(event) => setImportRole(event.target.value)}
                      placeholder="Backend Python Developer"
                    />
                  </label>
                  <Button3D
                    fullWidth
                    disabled={!cvText.trim()}
                    onClick={importText}
                  >
                    Importă textul CV-ului
                  </Button3D>
                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-[#E4DFD3]" />
                    <span className="text-xs font-semibold text-[#5C6660]">
                      testare rapidă
                    </span>
                    <div className="h-px flex-1 bg-[#E4DFD3]" />
                  </div>

                  <Button3D
                    variant="cta"
                    fullWidth
                    onClick={() => runExtraction(null)}
                  >
                    <FileUp className="size-5" />
                    Încarcă profilul demo (date fictive)
                  </Button3D>
                </div>
              ) : (
                <div className="flex flex-col gap-4 py-3">
                  <div className="flex items-center gap-3 rounded-2xl bg-[#E5F1EE] p-3.5">
                    <Loader2 className="size-6 shrink-0 animate-spin text-[#2A7B6F]" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold text-[#1E5C53]">
                        Analizăm {uploadedName}
                      </p>
                      <p className="text-xs text-[#2A7B6F]">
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
                            'flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all',
                            done
                              ? 'border-[#2A7B6F]/30 bg-[#E5F1EE]/60 text-[#1E5C53]'
                              : active
                                ? 'border-[#8B78C9]/45 bg-[#F1EEF9] text-[#6C5AA6]'
                                : 'border-[#E4DFD3] bg-[#F5F2EB] text-[#5C6660]'
                          )}
                        >
                          {done ? (
                            <CheckCircle2 className="size-5 shrink-0 text-[#2A7B6F]" />
                          ) : active ? (
                            <Loader2 className="size-5 shrink-0 animate-spin text-[#8B78C9]" />
                          ) : (
                            <span className="size-5 shrink-0 rounded-full border-2 border-[#E4DFD3]" />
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
      <MobileShell>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() =>
                step === 1 ? setView('hub') : setStep((s) => s - 1)
              }
              className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-sm font-semibold text-[#5C6660] hover:bg-[#ECE7DC] cursor-pointer"
            >
              <ArrowLeft className="size-4" />
              {step === 1 ? 'Înapoi' : 'Pasul anterior'}
            </button>
            <Badge variant="lavender">Builder ghidat</Badge>
          </div>

          <StepProgress
            currentStep={step}
            totalSteps={WIZARD_STEPS.length}
            stepLabel={activeMeta.label}
          />

          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
              {activeMeta.title}
            </h1>
          </div>

          <Card>
            <CardContent className="pt-5">
              {step === 1 ? (
                <div className="flex flex-col gap-3.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-xs font-semibold text-[#5C6660]">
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
                    <span className="text-xs font-semibold text-[#5C6660]">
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
                      <span className="text-xs font-semibold text-[#5C6660]">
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
                      <span className="text-xs font-semibold text-[#5C6660]">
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
                    <span className="text-xs font-semibold text-[#5C6660]">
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
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5C6660]">
                        <Github className="size-3.5" /> GitHub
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
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#5C6660]">
                        <Linkedin className="size-3.5" /> LinkedIn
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
                      className="flex flex-col gap-3 rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#2A7B6F]">
                          Educație #{index + 1}
                        </span>
                        {draft.education.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeListItem('education', index)}
                            className="flex size-8 items-center justify-center rounded-xl text-[#DF5E56] hover:bg-[#FBECEB] cursor-pointer"
                            aria-label="Șterge educație"
                          >
                            <Trash2 className="size-4" />
                          </button>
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
                        className="bg-[#FAF8F4]"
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
                        className="bg-[#FAF8F4]"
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
                        className="bg-[#FAF8F4]"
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
                        className="bg-[#FAF8F4]"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      addListItem('education', {
                        institution: '',
                        degree: '',
                        period: '',
                        highlights: '',
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[#2A7B6F]/50 bg-[#E5F1EE]/40 px-4 text-sm font-semibold text-[#1E5C53] hover:bg-[#E5F1EE] cursor-pointer"
                  >
                    <Plus className="size-4" />
                    Adaugă încă o instituție
                  </button>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="flex flex-col gap-4">
                  <p className="text-xs leading-relaxed text-[#5C6660]">
                    Include 1–2 proiecte de facultate, hackathon sau personale.
                    Menționează rezultatul (utilizatori, timp economisit,
                    premiu).
                  </p>
                  {draft.projects.map((proj, index) => (
                    <div
                      key={proj.id}
                      className="flex flex-col gap-3 rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#2A7B6F]">
                          Proiect #{index + 1}
                        </span>
                        {draft.projects.length > 1 ? (
                          <button
                            type="button"
                            onClick={() => removeListItem('projects', index)}
                            className="flex size-8 items-center justify-center rounded-xl text-[#DF5E56] hover:bg-[#FBECEB] cursor-pointer"
                            aria-label="Șterge proiect"
                          >
                            <Trash2 className="size-4" />
                          </button>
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
                        className="bg-[#FAF8F4]"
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
                        className="min-h-[88px] bg-[#FAF8F4]"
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
                        className="bg-[#FAF8F4]"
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
                        className="bg-[#FAF8F4]"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      addListItem('projects', {
                        name: '',
                        description: '',
                        tech: '',
                        link: '',
                      })
                    }
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[#2A7B6F]/50 bg-[#E5F1EE]/40 px-4 text-sm font-semibold text-[#1E5C53] hover:bg-[#E5F1EE] cursor-pointer"
                  >
                    <Plus className="size-4" />
                    Adaugă încă un proiect
                  </button>
                </div>
              ) : null}

              {step === 4 ? (
                <div className="flex flex-col gap-4">
                  <p className="text-xs leading-relaxed text-[#5C6660]">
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
                          onClick={() => toggleSkill(skill)}
                          className={cn(
                            'inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-all cursor-pointer',
                            active
                              ? 'border-[#1E5C53] bg-[#2A7B6F] text-[#FAF8F4] border-b-2'
                              : 'border-[#E4DFD3] bg-[#F5F2EB] text-[#1F2421] hover:bg-[#ECE7DC]'
                          )}
                        >
                          {active ? <Check className="size-3.5" /> : null}
                          {skill}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-2">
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
                      size="sm"
                      onClick={addCustomSkill}
                      className="shrink-0 min-h-[48px] px-4"
                    >
                      <Plus className="size-4" />
                      Adaugă
                    </Button3D>
                  </div>

                  {draft.skills.length > 0 ? (
                    <div className="rounded-2xl bg-[#E5F1EE]/65 p-3">
                      <p className="mb-2 text-xs font-bold text-[#1E5C53]">
                        Selectate ({draft.skills.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {draft.skills.map((skill) => (
                          <Badge key={skill} variant="default">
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
                    onClick={() => setNoFormalExp((prev) => !prev)}
                    className={cn(
                      'flex min-h-[46px] items-center justify-between rounded-2xl border px-4 py-2.5 text-left text-sm font-semibold transition-colors cursor-pointer',
                      noFormalExp
                        ? 'border-[#2A7B6F] bg-[#E5F1EE] text-[#1E5C53]'
                        : 'border-[#E4DFD3] bg-[#F5F2EB] text-[#5C6660]'
                    )}
                  >
                    <span>
                      Încă nu am experiență formală (pun accent pe proiecte)
                    </span>
                    <span
                      className={cn(
                        'flex size-6 shrink-0 items-center justify-center rounded-full border',
                        noFormalExp
                          ? 'border-[#2A7B6F] bg-[#2A7B6F] text-[#FAF8F4]'
                          : 'border-[#D5CFC0] bg-[#FAF8F4]'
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
                          className="flex flex-col gap-3 rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#2A7B6F]">
                              Experiență / Voluntariat #{index + 1}
                            </span>
                            {draft.experience.length > 1 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  removeListItem('experience', index)
                                }
                                className="flex size-8 items-center justify-center rounded-xl text-[#DF5E56] hover:bg-[#FBECEB] cursor-pointer"
                                aria-label="Șterge experiență"
                              >
                                <Trash2 className="size-4" />
                              </button>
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
                            className="bg-[#FAF8F4]"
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
                            className="bg-[#FAF8F4]"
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
                            className="bg-[#FAF8F4]"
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
                            className="min-h-[84px] bg-[#FAF8F4]"
                          />
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() =>
                          addListItem('experience', {
                            role: '',
                            organization: '',
                            period: '',
                            impact: '',
                          })
                        }
                        className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl border border-dashed border-[#2A7B6F]/50 bg-[#E5F1EE]/40 px-4 text-sm font-semibold text-[#1E5C53] hover:bg-[#E5F1EE] cursor-pointer"
                      >
                        <Plus className="size-4" />
                        Adaugă încă o experiență
                      </button>
                    </>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="pt-1">
            {step < WIZARD_STEPS.length ? (
              <Button3D
                variant="cta"
                fullWidth
                onClick={() => setStep((s) => s + 1)}
              >
                Continuă
                <ArrowRight className="size-4" />
              </Button3D>
            ) : (
              <Button3D
                variant="cta"
                fullWidth
                disabled={savingWizard}
                onClick={finishWizard}
              >
                {savingWizard ? (
                  <>
                    <Loader2 className="size-5 animate-spin" />
                    Salvăm CV-ul tău...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="size-5" />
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
    <MobileShell>
      <Button3D
        variant="lavender"
        fullWidth
        onClick={() => setView('interview')}
        className="mb-4"
      >
        <Sparkles className="size-5" />
        Discută cu agentul AI
      </Button3D>
      {!masterCV ? (
        <div className="flex flex-col gap-5">
          <div>
            <Badge variant="default" className="mb-2">
              Pasul 1 • Profilul tău
            </Badge>
            <h1 className="font-display text-2xl font-extrabold leading-tight text-[#1F2421]">
              Ai deja un CV sau îl construim împreună?
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-[#5C6660]">
              Alege varianta cea mai rapidă. Din acest profil principal, agentul
              va găsi și personaliza joburile pentru tine.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setView('upload')}
            className="group flex w-full flex-col gap-3 rounded-3xl border-2 border-[#E4DFD3] border-b-4 border-b-[#D5CFC0] bg-[#FAF8F4] p-5 text-left transition-all active:translate-y-0.5 hover:border-[#2A7B6F] cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex size-13 items-center justify-center rounded-2xl bg-[#E5F1EE] text-[#2A7B6F]">
                <FileUp className="size-7" />
              </div>
              <Badge variant="blue">Cel mai rapid • 30 sec</Badge>
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#1F2421]">
                Încarcă CV-ul tău
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#5C6660]">
                Încarcă un fișier PDF, DOCX sau TXT existent, iar agentul
                extrage automat datele structurate.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#2A7B6F]">
              Încarcă document
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>

          <button
            type="button"
            onClick={() => openWizard(false)}
            className="group flex w-full flex-col gap-3 rounded-3xl border-2 border-[#E4DFD3] border-b-4 border-b-[#D5CFC0] bg-[#FAF8F4] p-5 text-left transition-all active:translate-y-0.5 hover:border-[#E87A3E] cursor-pointer"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex size-13 items-center justify-center rounded-2xl bg-[#FDEFE6] text-[#E87A3E]">
                <Sparkles className="size-7" />
              </div>
              <Badge variant="cta">5 pași simpli • 3 min</Badge>
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#1F2421]">
                Construiește CV pas cu pas
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[#5C6660]">
                Răspunzi la 5 pași scurți (contact, studii, proiecte, skill-uri,
                experiență) și generăm un CV clar, gata de ATS.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-[#E87A3E]">
              Începe ghidul interactiv
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
            </div>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
                CV-ul tău principal
              </h1>
              <p className="text-xs font-medium text-[#5C6660]">
                {masterCV.fileName} • {masterCV.updatedAt}
              </p>
            </div>
            <Badge variant="default">{masterCV.completeness}% complet</Badge>
          </div>

          <Card className="border-[#2A7B6F]/35 bg-[#E5F1EE]/45">
            <CardContent className="pt-5 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex size-10 items-center justify-center rounded-2xl bg-[#2A7B6F] text-[#FAF8F4]">
                    <CheckCircle2 className="size-5" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#1E5C53]">
                      {masterCV.isComplete
                        ? 'Profil pregătit pentru potrivire'
                        : 'Completează rolul, skill-urile și realizările'}
                    </p>
                    <p className="text-xs text-[#2A7B6F]">
                      {masterCV.skills?.length || 0} skill-uri •{' '}
                      {masterCV.projects?.length || 0} proiecte •{' '}
                      {masterCV.experience?.length || 0} experiențe
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openWizard(true)}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 text-xs font-bold text-[#1F2421] hover:bg-[#ECE7DC] cursor-pointer"
                >
                  <Pencil className="size-3.5 text-[#2A7B6F]" />
                  Editează rapid
                </button>
                <button
                  type="button"
                  onClick={() => setView('upload')}
                  className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] px-3 text-xs font-bold text-[#1F2421] hover:bg-[#ECE7DC] cursor-pointer"
                >
                  <FileUp className="size-3.5 text-[#4A90B8]" />
                  Încarcă alt PDF
                </button>
              </div>
            </CardContent>
          </Card>

          <Button3D variant="cta" fullWidth onClick={() => navigate('/jobs')}>
            <Briefcase className="size-5" />
            Vezi joburile compatibile
            <ArrowRight className="size-4" />
          </Button3D>

          {/* Clean Master CV Preview */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-xl">{masterCV.fullName}</CardTitle>
                  <p className="mt-0.5 text-sm font-semibold text-[#2A7B6F]">
                    {masterCV.targetRole || 'Candidat Tehnic'}
                  </p>
                </div>
                <div className="flex size-10 items-center justify-center rounded-2xl bg-[#ECE7DC] text-[#5C6660]">
                  <UserRound className="size-5" />
                </div>
              </div>
              <p className="mt-1 text-xs text-[#5C6660]">
                {[masterCV.location, masterCV.email, masterCV.phone]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
              {masterCV.summary ? (
                <div>
                  <p className="mb-1.5 text-xs font-bold text-[#5C6660]">
                    Rezumat
                  </p>
                  <p className="text-sm leading-relaxed text-[#1F2421]">
                    {masterCV.summary}
                  </p>
                </div>
              ) : null}

              {masterCV.skills?.length > 0 ? (
                <div>
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5C6660]">
                    <Code2 className="size-3.5 text-[#2A7B6F]" />
                    Skill-uri tehnice
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {masterCV.skills.map((skill) => (
                      <Badge key={skill} variant="neutral">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}

              {masterCV.projects?.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#5C6660]">
                    <FolderGit2 className="size-3.5 text-[#2A7B6F]" />
                    Proiecte
                  </p>
                  {masterCV.projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3"
                    >
                      <p className="font-display text-sm font-bold text-[#1F2421]">
                        {proj.name}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6660]">
                        {proj.description}
                      </p>
                      {proj.tech ? (
                        <p className="mt-1.5 text-[11px] font-semibold text-[#2A7B6F]">
                          {proj.tech}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              {masterCV.experience?.length > 0 ? (
                <div className="flex flex-col gap-2.5">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#5C6660]">
                    <Briefcase className="size-3.5 text-[#2A7B6F]" />
                    Experiență & Voluntariat
                  </p>
                  {masterCV.experience.map((exp) => (
                    <div
                      key={exp.id}
                      className="rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-display text-sm font-bold text-[#1F2421]">
                          {exp.role}
                        </p>
                        <span className="shrink-0 text-[11px] font-medium text-[#5C6660]">
                          {exp.period}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#2A7B6F]">
                        {exp.organization}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#5C6660]">
                        {exp.impact}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}

              {masterCV.education?.length > 0 ? (
                <div className="flex flex-col gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-[#5C6660]">
                    <GraduationCap className="size-3.5 text-[#2A7B6F]" />
                    Educație
                  </p>
                  {masterCV.education.map((edu) => (
                    <div
                      key={edu.id}
                      className="rounded-2xl border border-[#E4DFD3] bg-[#F5F2EB] p-3"
                    >
                      <p className="font-display text-sm font-bold text-[#1F2421]">
                        {edu.institution}
                      </p>
                      <p className="text-xs font-medium text-[#5C6660]">
                        {edu.degree} {edu.period ? `• ${edu.period}` : ''}
                      </p>
                      {edu.highlights ? (
                        <p className="mt-1 text-xs font-semibold text-[#2A7B6F]">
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
    </MobileShell>
  );
}
