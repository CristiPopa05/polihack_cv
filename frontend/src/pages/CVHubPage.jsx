import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  FileUp,
  Loader2,
  MessageCircle,
  Pencil,
  Save,
} from "lucide-react";
import { MobileShell } from "@/components/MobileShell";
import { InterviewPanel } from "@/components/InterviewPanel";
import { CVProgress } from "@/components/CVProgress";
import { Button3D } from "@/components/ui/Button3D";
import { Input, Textarea } from "@/components/ui/input";
import { useApp } from "@/context/AppContext";
const PDFPreview = lazy(() =>
  import("@/components/PDFPreview").then((module) => ({
    default: module.PDFPreview,
  })),
);

export function CVHubPage() {
  const {
    user,
    masterCV,
    readyForSearch,
    handleUploadCV,
    handleImportText,
    handleSaveCV,
  } = useApp();
  const [tab, setTab] = useState("chat");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const navigate = useNavigate();
  const upload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await handleUploadCV(file);
      setTab("chat");
    } catch {
      /* Error is displayed in shell. */
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };
  const importText = async () => {
    setBusy(true);
    try {
      await handleImportText(text);
      setText("");
      setTab("chat");
    } catch {
      /* Draft preserved. */
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    setBusy(true);
    try {
      await handleSaveCV(draft);
      setEditing(false);
    } catch {
      /* Draft preserved. */
    } finally {
      setBusy(false);
    }
  };
  const edit = () => {
    setDraft({ ...masterCV });
    setEditing(true);
  };
  return (
    <MobileShell title="CV-ul tău" step={1}>
      <div className="flex flex-col gap-5">
        <CVProgress />
        <div
          role="tablist"
          aria-label="Profil și CV"
          className="grid grid-cols-3 gap-1 rounded-2xl bg-muted p-1"
        >
          {[
            ["chat", "Discuție", MessageCircle],
            ["pdf", "CV & PDF", Briefcase],
            ["import", "Am un CV", FileUp],
          ].map(([value, label, Icon]) => (
            <button
              key={value}
              role="tab"
              type="button"
              aria-selected={tab === value}
              disabled={busy}
              onClick={() => setTab(value)}
              className={`flex min-h-[48px] items-center justify-center gap-1 rounded-xl px-2 text-sm font-bold ${tab === value ? "bg-card text-primary-ink shadow-sm" : "text-muted-foreground"}`}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
        {tab === "chat" && <InterviewPanel onReview={() => setTab("pdf")} />}
        {tab === "import" && (
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                Pornim de la CV-ul tău
              </h1>
              <p className="mt-2 text-base text-muted-foreground">
                Îl citim, păstrăm experiența reală și îți punem doar întrebările
                care ne ajută să înțelegem următorul pas.
              </p>
            </div>
            <label className="flex min-h-[130px] cursor-pointer flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-primary/40 bg-pink-soft/50 p-5 text-center font-bold">
              {busy ? (
                <Loader2
                  className="size-8 animate-spin text-primary"
                  aria-hidden="true"
                />
              ) : (
                <FileUp className="size-8 text-primary" />
              )}
              <span role="status" aria-live="polite">
                {busy
                  ? "Citim CV-ul… durează câteva secunde."
                  : "Alege PDF, DOCX sau TXT"}
              </span>
              <input
                aria-label="Fișier CV"
                type="file"
                accept=".pdf,.docx,.txt"
                disabled={busy}
                onChange={upload}
                className="w-full max-w-[240px] text-sm"
              />
              <span className="text-xs font-normal text-muted-foreground">
                Maximum 5 MiB. PDF-urile scanate au nevoie de text recunoscut.
              </span>
            </label>
            <label className="flex flex-col gap-2 text-sm font-bold">
              Sau lipește textul CV-ului
              <Textarea
                aria-label="Textul CV-ului"
                value={text}
                onChange={(event) => setText(event.target.value)}
                maxLength={60000}
                className="min-h-[190px]"
                disabled={busy}
              />
            </label>
            <Button3D
              fullWidth
              disabled={busy || !text.trim()}
              onClick={importText}
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <FileUp className="size-5" />
              )}
              Importă și continuă discuția
            </Button3D>
            {busy && (
              <p role="status" className="text-sm text-muted-foreground">
                Extragem datele și pregătim o întrebare pe baza CV-ului tău…
              </p>
            )}
          </div>
        )}
        {tab === "pdf" && (
          <div className="flex flex-col gap-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold">
                Un CV care te reprezintă
              </h1>
              <p className="mt-2 text-base text-muted-foreground">
                Alege template-ul și verifică documentul real. Pentru fiecare
                job, agentul creează o versiune separată.
              </p>
            </div>
            {masterCV && (
              <button
                className="flex min-h-[44px] items-center gap-2 self-end rounded-xl px-3 text-sm font-bold text-primary"
                onClick={edit}
              >
                <Pencil className="size-4" />
                Corectează datele de bază
              </button>
            )}
            {editing && draft && (
              <div className="flex flex-col gap-3 rounded-3xl border border-border bg-card p-4">
                {[
                  ["fullName", "Nume complet"],
                  ["email", "Email"],
                  ["phone", "Telefon"],
                  ["targetRole", "Rol dorit"],
                  ["location", "Oraș / zonă în care vrei să lucrezi"],
                  ["salaryExpectation", "Salariu dorit (monedă și net/brut)"],
                ].map(([key, label]) => (
                  <label key={key} className="text-sm font-semibold">
                    {label}
                    <Input
                      value={draft[key] || ""}
                      onChange={(event) =>
                        setDraft((value) => ({
                          ...value,
                          [key]: event.target.value,
                        }))
                      }
                    />
                  </label>
                ))}
                <p className="text-xs text-muted-foreground">
                  Pentru experiență, calificări sau schimbarea direcției
                  profesionale, spune-i agentului ce vrei să corectezi.
                </p>
                <Button3D fullWidth disabled={busy} onClick={save}>
                  <Save className="size-4" />
                  Salvează corecturile
                </Button3D>
              </div>
            )}
            <Suspense
              fallback={<p className="text-sm">Se încarcă previzualizarea…</p>}
            >
              <PDFPreview />
            </Suspense>
            <Button3D
              fullWidth
              disabled={!readyForSearch}
              onClick={() => navigate("/jobs")}
            >
              <Briefcase className="size-5" />
              Găsește joburi potrivite
            </Button3D>
            {!readyForSearch && (
              <p className="text-sm text-muted-foreground">
                Continuă discuția: clarificăm întâi rolul dorit, experiența și
                locația.
              </p>
            )}
          </div>
        )}
      </div>
    </MobileShell>
  );
}
