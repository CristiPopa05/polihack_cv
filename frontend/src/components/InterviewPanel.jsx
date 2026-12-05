import { useEffect, useState } from "react";
import { ArrowRight, Check, Loader2, Plus, Send } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button3D } from "@/components/ui/Button3D";
import { Input, Textarea } from "@/components/ui/input";
import { useApp } from "@/context/AppContext";

const POPULAR_ROLES = [
  'Vânzări',
  'Customer support',
  'Contabil',
  'Resurse umane',
  'Marketing',
  'Programator',
  'Asistent medical',
  'Asistent administrativ',
  'Șofer',
  'Ospătar',
];
const STUDENT_TYPES = ["Internship", "Part-time", "Junior"];
const STUDY_FIELDS = [
  "Orice domeniu",
  "IT / Informatică",
  "Economie / Finanțe",
  "Marketing / Comunicare",
  "Resurse umane",
  "Inginerie",
  "Drept",
  "Medicină / Farmacie",
  "Psihologie",
  "Limbi străine",
  "Arhitectură / Design",
];
// Short search keywords per study field (the job sites search by title).
const FIELD_KEYWORDS = {
  "Orice domeniu": "",
  "IT / Informatică": "IT",
  "Economie / Finanțe": "economist",
  "Marketing / Comunicare": "marketing",
  "Resurse umane": "HR",
  Inginerie: "inginer",
  Drept: "juridic",
  "Medicină / Farmacie": "medical",
  Psihologie: "psiholog",
  "Limbi străine": "limbi straine",
  "Arhitectură / Design": "design",
};
const studentRole = (type, field) =>
  [type, FIELD_KEYWORDS[field] ?? field].filter(Boolean).join(" ");
const chip = (active) =>
  `flex min-h-[40px] items-center gap-1 rounded-full border px-3 py-1.5 text-sm font-semibold ${active ? "border-primary bg-pink-soft text-primary-ink" : "border-border bg-surface-subtle"}`;

export function InterviewPanel({ onReview }) {
  const {
    handleInterview,
    handleSectionAnswer,
    handlePrepareMaster,
    interviewProgress: progress,
    conversation,
    readyForSearch,
    masterCV,
  } = useApp();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [contact, setContact] = useState({
    full_name: "",
    email: "",
    phone: "",
  });
  const [direction, setDirection] = useState({
    target_role: "",
    location: "",
    work_mode: "",
  });
  const [studentMode, setStudentMode] = useState(false);
  const [studentType, setStudentType] = useState("Internship");
  const [studyField, setStudyField] = useState("Orice domeniu");
  const [skills, setSkills] = useState([]);
  const [customSkill, setCustomSkill] = useState("");
  const [languagesText, setLanguagesText] = useState("");
  const [showAll, setShowAll] = useState(false);
  const navigate = useNavigate();
  const section = progress?.current_section;
  useEffect(() => {
    const profile = masterCV?.profile;
    if (!profile) return;
    setContact({
      full_name: profile.full_name || "",
      email: profile.email || "",
      phone: profile.phone || "",
    });
    const role = profile.target_roles?.[0] || "";
    setStudentMode(STUDENT_TYPES.some((type) => role.startsWith(type)));
    setDirection({
      target_role: role,
      location: profile.location_preference || "",
      work_mode: profile.work_mode || "",
    });
    setSkills(profile.skills || []);
    setLanguagesText((profile.languages || []).join("; "));
  }, [masterCV, section]);
  const send = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      await handleInterview(text);
      setMessage("");
    } catch {
      /* Shared error; response preserved. */
    } finally {
      setBusy(false);
    }
  };
  const saveSection = async (values) => {
    setBusy(true);
    try {
      await handleSectionAnswer(section, values);
      setMessage("");
    } catch {
      /* Shared error; inputs preserved. */
    } finally {
      setBusy(false);
    }
  };
  const createCV = async () => {
    setBusy(true);
    try {
      await handlePrepareMaster();
      onReview();
    } catch {
      /* Shared error. */
    } finally {
      setBusy(false);
    }
  };
  const addSkill = () => {
    const value = customSkill.trim();
    if (value) {
      setSkills((items) => [...new Set([...items, value])]);
      setCustomSkill("");
    }
  };
  if (!progress?.steps)
    return (
      <p className="text-sm text-muted-foreground">
        Pașii pentru CV se vor afișa după încărcarea profilului.
      </p>
    );
  const visible = showAll ? conversation : conversation.slice(-4);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
          Un CV complet, pas cu pas
        </p>
        <h1 className="font-display text-2xl font-extrabold">
          {section ? progress.current_label : "Profilul tău este conturat"}
        </h1>
        <p className="mt-2 text-base text-muted-foreground">
          Începem cu datele de bază, apoi adunăm exemple din experiență,
          proiecte și voluntariat. Întrebările se adaptează muncii pe care ți-o
          dorești.
        </p>
      </div>
      {conversation.length > 4 && (
        <button
          className="min-h-[44px] text-sm font-bold text-primary"
          onClick={() => setShowAll((value) => !value)}
        >
          {showAll
            ? "Arată doar ultimele mesaje"
            : "Vezi conversația anterioară"}
        </button>
      )}
      <div aria-live="polite" className="flex flex-col gap-3">
        {visible.map((item, index) => (
          <div
            key={`${conversation.length - visible.length + index}`}
            className={`rounded-3xl p-4 ${item.role === "assistant" ? "mr-3 border border-border bg-card" : "ml-5 bg-pink-soft"}`}
          >
            <p className="mb-1 text-xs font-bold text-primary">
              {item.role === "assistant" ? "Consilierul tău AI" : "Tu"}
            </p>
            <p className="whitespace-pre-wrap text-base leading-relaxed">
              {item.content}
            </p>
          </div>
        ))}
      </div>
      {section === "contact" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            saveSection(contact);
          }}
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
        >
          <label className="text-sm font-bold">
            Nume complet
            <Input
              required
              autoComplete="name"
              value={contact.full_name}
              onChange={(event) =>
                setContact((value) => ({
                  ...value,
                  full_name: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-sm font-bold">
            Email
            <Input
              type="email"
              autoComplete="email"
              placeholder="nume@example.com"
              value={contact.email}
              onChange={(event) =>
                setContact((value) => ({ ...value, email: event.target.value }))
              }
            />
          </label>
          <label className="text-sm font-bold">
            Număr de telefon
            <Input
              type="tel"
              autoComplete="tel"
              placeholder="+40 7xx xxx xxx"
              value={contact.phone}
              onChange={(event) =>
                setContact((value) => ({ ...value, phone: event.target.value }))
              }
            />
          </label>
          <p className="text-xs text-muted-foreground">
            Ai nevoie de cel puțin un mod de contact. Telefonul este opțional
            dacă alegi să folosești doar emailul.
          </p>
          <Button3D fullWidth type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}Confirmă datele
            de contact
          </Button3D>
        </form>
      ) : section === "direction" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            saveSection(direction);
          }}
          className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4"
        >
          <div className="grid grid-cols-2 gap-2">
            {[
              [false, "Știu ce vreau"],
              [true, "Sunt student / nu știu încă"],
            ].map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={studentMode === value}
                disabled={busy}
                onClick={() => {
                  setStudentMode(value);
                  setDirection((current) => ({
                    ...current,
                    target_role: value
                      ? studentRole(studentType, studyField)
                      : "",
                  }));
                }}
                className={`${chip(studentMode === value)} justify-center text-center`}
              >
                {label}
              </button>
            ))}
          </div>
          {studentMode ? (
            <>
              <p className="text-sm font-bold">Ce cauți?</p>
              <div className="flex flex-wrap gap-2">
                {STUDENT_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={studentType === type}
                    disabled={busy}
                    onClick={() => {
                      setStudentType(type);
                      setDirection((value) => ({
                        ...value,
                        target_role: studentRole(type, studyField),
                      }));
                    }}
                    className={chip(studentType === type)}
                  >
                    {studentType === type && <Check className="size-3" />}
                    {type}
                  </button>
                ))}
              </div>
              <p className="text-sm font-bold">Ce studiezi?</p>
              <div className="flex flex-wrap gap-2">
                {STUDY_FIELDS.map((field) => (
                  <button
                    key={field}
                    type="button"
                    aria-pressed={studyField === field}
                    disabled={busy}
                    onClick={() => {
                      setStudyField(field);
                      setDirection((value) => ({
                        ...value,
                        target_role: studentRole(studentType, field),
                      }));
                    }}
                    className={chip(studyField === field)}
                  >
                    {studyField === field && <Check className="size-3" />}
                    {field}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">
                Vom căuta: <strong>{direction.target_role}</strong>. Poți
                schimba oricând.
              </p>
            </>
          ) : (
            <>
              <label className="text-sm font-bold">
                Rolul sau ocupația dorită
                <Input
                  required
                  placeholder="De exemplu: contabil, asistent medical, agent vânzări"
                  value={direction.target_role}
                  onChange={(event) =>
                    setDirection((value) => ({
                      ...value,
                      target_role: event.target.value,
                    }))
                  }
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {POPULAR_ROLES.map((role) => (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={direction.target_role === role}
                    disabled={busy}
                    onClick={() =>
                      setDirection((value) => ({ ...value, target_role: role }))
                    }
                    className={chip(direction.target_role === role)}
                  >
                    {direction.target_role === role && (
                      <Check className="size-3" />
                    )}
                    {role}
                  </button>
                ))}
              </div>
            </>
          )}
          <label className="text-sm font-bold">
            Orașul sau zona în care vrei să lucrezi
            <Input
              required
              placeholder="București, Iași, remote…"
              value={direction.location}
              onChange={(event) =>
                setDirection((value) => ({
                  ...value,
                  location: event.target.value,
                }))
              }
            />
          </label>
          <label className="text-sm font-bold">
            Mod de lucru preferat
            <select
              value={direction.work_mode}
              onChange={(event) =>
                setDirection((value) => ({
                  ...value,
                  work_mode: event.target.value,
                }))
              }
              className="min-h-[48px] w-full rounded-2xl border border-border bg-surface-subtle px-3 text-base"
            >
              <option value="">Încă nu am o preferință</option>
              <option>La sediu</option>
              <option>Hibrid</option>
              <option>Remote</option>
            </select>
          </label>
          <Button3D fullWidth type="submit" disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}Confirmă rolul
            și locația
          </Button3D>
        </form>
      ) : section === "skills" ? (
        <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">
            Bifează numai competențele pe care le ai. Sugestiile sunt
            orientative pentru rolul dorit; nu sunt adăugate automat în CV.
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              ...new Set([...(progress.suggested_skills || []), ...skills]),
            ].map((skill) => (
              <button
                key={skill}
                type="button"
                aria-pressed={skills.includes(skill)}
                disabled={busy}
                onClick={() =>
                  setSkills((items) =>
                    items.includes(skill)
                      ? items.filter((value) => value !== skill)
                      : [...items, skill],
                  )
                }
                className={`flex min-h-[44px] items-center gap-1 rounded-full border px-3 py-2 text-sm font-semibold ${skills.includes(skill) ? "border-primary bg-pink-soft text-primary-ink" : "border-border"}`}
              >
                {skills.includes(skill) && <Check className="size-3" />}
                {skill}
              </button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              addSkill();
            }}
          >
            <Input
              aria-label="Altă competență"
              disabled={busy}
              value={customSkill}
              onChange={(event) => setCustomSkill(event.target.value)}
              placeholder="Adaugă o competență a ta"
            />
            <button
              aria-label="Adaugă competența"
              disabled={busy}
              type="submit"
              className="min-h-[48px] min-w-[48px] rounded-2xl border border-border"
            >
              <Plus className="mx-auto size-5" />
            </button>
          </form>
          <label className="flex flex-col gap-2 text-sm font-bold">
            Limbi vorbite și nivel (opțional)
            <Input
              value={languagesText}
              disabled={busy}
              onChange={(event) => setLanguagesText(event.target.value)}
              placeholder="Română - nativ; Engleză - B1"
            />
          </label>
          <Button3D
            fullWidth
            disabled={busy || !skills.length}
            onClick={() =>
              saveSection({
                skills,
                languages: languagesText
                  .split(/[;\n]+/)
                  .map((value) => value.trim())
                  .filter(Boolean),
              })
            }
          >
            {busy && <Loader2 className="size-4 animate-spin" />}Confirmă
            competențele mele
          </Button3D>
        </div>
      ) : (
        section && (
          <form onSubmit={send} className="flex flex-col gap-3">
            <label htmlFor="interview-message" className="text-sm font-bold">
              Răspunsul tău pentru {progress.current_label.toLowerCase()}
            </label>
            <Textarea
              id="interview-message"
              placeholder={
                section === "volunteering"
                  ? "De exemplu: am fost voluntar la…, unde m-am ocupat de…"
                  : section === "projects"
                    ? "Ce ai făcut, care a fost contribuția ta și ce rezultat ai obținut?"
                    : "Povestește în cuvintele tale, cu exemple concrete…"
              }
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={12000}
              disabled={busy}
            />
            <Button3D
              fullWidth
              type="submit"
              disabled={busy || !message.trim()}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <Send className="size-5" />
              )}
              {busy ? "Procesăm răspunsul…" : "Salvează răspunsul și continuă"}
            </Button3D>
          </form>
        )
      )}
      {section && (progress.can_mark_none || progress.can_skip) && (
        <div className="flex flex-col gap-2">
          {progress.can_mark_none && (
            <Button3D
              fullWidth
              variant="secondary"
              disabled={busy}
              onClick={() => saveSection({ action: "none" })}
            >
              {section === "experience"
                ? "Încă nu am experiență profesională"
                : section === "projects"
                  ? "Nu am proiecte de adăugat"
                  : "Nu am făcut voluntariat"}
            </Button3D>
          )}
          {progress.can_skip && (
            <button
              className="min-h-[44px] rounded-2xl px-3 text-sm font-semibold text-muted-foreground"
              disabled={busy}
              onClick={() => saveSection({ action: "skip" })}
            >
              Prefer să omit această secțiune
            </button>
          )}
        </div>
      )}
      {masterCV?.profile?.skills?.length > 0 && section && (
        <Button3D
          variant="secondary"
          fullWidth
          disabled={busy}
          onClick={onReview}
        >
          Vezi previzualizarea CV-ului în lucru
        </Button3D>
      )}
      {!section && (
        <div className="flex flex-col gap-3 rounded-3xl border border-primary/30 bg-pink-soft p-4">
          <p className="text-sm text-primary-ink">
            Datele sunt confirmate. Pregătim un rezumat profesionist, păstrând
            experiența și felul tău de a te exprima.
          </p>
          <Button3D fullWidth disabled={busy} onClick={createCV}>
            {busy ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <ArrowRight className="size-5" />
            )}
            {busy ? "Creăm CV-ul tău…" : "Creează CV-ul meu"}
          </Button3D>
          {readyForSearch && (
            <Button3D
              variant="secondary"
              fullWidth
              disabled={busy}
              onClick={() => navigate("/jobs")}
            >
              Continuă la joburile potrivite
            </Button3D>
          )}
        </div>
      )}
    </div>
  );
}
