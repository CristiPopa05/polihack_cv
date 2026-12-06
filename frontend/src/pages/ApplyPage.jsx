import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileText,
  Loader2,
  Mail,
  Send,
} from "lucide-react";
import { AutoApplyCard } from "@/components/AutoApplyCard";
import { MobileShell } from "@/components/MobileShell";
import { Button3D } from "@/components/ui/Button3D";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/context/AppContext";
import { pdfDownloadUrl } from "@/services/api";
const PDFPreview = lazy(() =>
  import("@/components/PDFPreview").then((module) => ({
    default: module.PDFPreview,
  })),
);
const LABELS = {
  ready: "Pregătită",
  applied: "Trimisă de tine",
  interview: "Interviu",
  rejected: "Închisă",
};
export function ApplyPage() {
  const {
    user,
    applicationHistory,
    preparePersonalApplication,
    sendApplication,
    submitResults,
    markApplication,
  } = useApp();
  const [busy, setBusy] = useState("");
  const [viewPdf, setViewPdf] = useState("");
  const [copied, setCopied] = useState("");
  const [clipboardError, setClipboardError] = useState("");
  const navigate = useNavigate();
  const prepare = async (id) => {
    setBusy(id);
    try {
      await preparePersonalApplication(id);
    } catch {
      /* Shared error. */
    } finally {
      setBusy("");
    }
  };
  const mark = async (id, status) => {
    setBusy(id);
    try {
      await markApplication(id, status);
    } catch {
      /* Shared error. */
    } finally {
      setBusy("");
    }
  };
  const autoSend = async (id, mode = "submit") => {
    setBusy(id);
    try {
      await sendApplication(id, mode);
    } catch {
      /* Shared error. */
    } finally {
      setBusy("");
    }
  };
  const sendNow = async (item) => {
    // Deschidem pagina imediat (în gestul utilizatorului), apoi copiem mesajul.
    if (item.applyUrl)
      window.open(item.applyUrl, "_blank", "noopener,noreferrer");
    await copy(item);
  };
  const copy = async (item) => {
    try {
      await navigator.clipboard.writeText(`${item.subject}\n\n${item.message}`);
      setCopied(item.jobId);
      setClipboardError("");
    } catch {
      setClipboardError(
        "Copierea automată nu este disponibilă în acest browser. Poți selecta și copia textul mesajului.",
      );
    }
  };
  return (
    <MobileShell title="Aplicări" step={4}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
            Candidatura ta, în cuvintele tale
          </p>
          <h1 className="font-display text-2xl font-extrabold">
            Pregătită să te reprezinte
          </h1>
          <p className="mt-2 text-base text-muted-foreground">
            CV-ul și mesajul pornesc din experiența ta și din felul în care ai
            vorbit cu agentul. Citește-le înainte de a le trimite.
          </p>
        </div>
        <AutoApplyCard />
        {!applicationHistory.length && (
          <div className="rounded-3xl border border-border bg-card p-5">
            <p className="mb-4">
              Când alegi un job, pregătim aici CV-ul adaptat și candidatura
              pentru acel angajator.
            </p>
            <Button3D fullWidth onClick={() => navigate("/jobs")}>
              Găsește joburi pentru profilul meu
            </Button3D>
          </div>
        )}
        {clipboardError && (
          <p role="alert" className="rounded-2xl bg-warning-soft p-3 text-sm">
            {clipboardError}
          </p>
        )}
        {applicationHistory.map((item) => (
          <article
            key={item.jobId}
            className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <Badge variant={item.status === "applied" ? "solid" : "default"}>
                {LABELS[item.status] || "Pregătită"}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {item.platform}
              </span>
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold">
                {item.jobTitle}
              </h2>
              <p className="text-sm font-semibold text-primary">
                {item.company}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-border px-3 text-sm font-bold"
                onClick={() =>
                  setViewPdf((value) =>
                    value === item.jobId ? "" : item.jobId,
                  )
                }
              >
                <FileText className="size-4" />
                Vezi CV-ul
              </button>
              <a
                className="flex min-h-[48px] items-center justify-center rounded-2xl border border-border px-3 text-sm font-bold"
                href={pdfDownloadUrl(user, { jobId: item.jobId })}
                download
              >
                Descarcă PDF
              </a>
            </div>
            {viewPdf === item.jobId && (
              <Suspense fallback={<p>Se încarcă PDF-ul…</p>}>
                <PDFPreview jobId={item.jobId} />
              </Suspense>
            )}
            {item.message ? (
              <div className="flex flex-col gap-3 rounded-2xl bg-surface-subtle p-4">
                <h3 className="font-bold">{item.subject}</h3>
                <p className="select-text whitespace-pre-wrap text-base leading-relaxed">
                  {item.message}
                </p>
                <button
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-border px-3 text-sm font-bold"
                  onClick={() => copy(item)}
                >
                  {copied === item.jobId ? (
                    <Check className="size-4" />
                  ) : (
                    <Copy className="size-4" />
                  )}
                  {copied === item.jobId ? "Mesaj copiat" : "Copiază mesajul"}
                </button>
              </div>
            ) : (
              <Button3D
                fullWidth
                variant="soft"
                disabled={Boolean(busy)}
                onClick={() => prepare(item.jobId)}
              >
                {busy === item.jobId ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Mail className="size-5" />
                )}
                Pregătește mesajul în stilul meu
              </Button3D>
            )}
            {submitResults[item.jobId] ? (
              <p
                role="status"
                className={
                  submitResults[item.jobId].status === "submitted"
                    ? "rounded-2xl bg-pink-soft p-3 text-sm font-semibold text-primary-ink"
                    : "rounded-2xl border-2 border-pink bg-card p-3 text-sm font-semibold text-foreground"
                }
              >
                {submitResults[item.jobId].message}
              </p>
            ) : null}
            {item.message && item.status === "ready" ? (
              <div className="flex flex-col gap-2 rounded-2xl border-2 border-pink p-3">
                <p className="text-sm font-bold text-foreground">
                  Totul e pregătit.
                </p>
                {item.applyUrl && !/bestjobs/i.test(item.applyUrl) ? (
                  <Button3D
                    fullWidth
                    disabled={Boolean(busy)}
                    onClick={() => autoSend(item.jobId)}
                  >
                    {busy === item.jobId ? (
                      <Loader2
                        className="size-5 animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Send className="size-5" aria-hidden="true" />
                    )}
                    {busy === item.jobId
                      ? "Agentul aplică… (dacă apare login în Chrome, conectează-te acolo)"
                      : `Trimite automat pe ${item.platform || "site"}`}
                  </Button3D>
                ) : null}
                <Button3D
                  fullWidth
                  variant="secondary"
                  onClick={() => sendNow(item)}
                >
                  <ArrowUpRight
                    className="size-5 text-primary-ink"
                    aria-hidden="true"
                  />
                  {item.applyUrl
                    ? "Aplic eu: copiază mesajul și deschide anunțul"
                    : "Copiază mesajul"}
                </Button3D>
                <Button3D
                  fullWidth
                  variant="secondary"
                  size="sm"
                  disabled={Boolean(busy)}
                  onClick={() => mark(item.jobId, "applied")}
                >
                  <Check
                    className="size-4 text-primary-ink"
                    aria-hidden="true"
                  />
                  Am trimis candidatura
                </Button3D>
              </div>
            ) : null}
            {item.applyUrl && (
              <a
                className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-b-4 border-pink-edge bg-warning px-4 py-3 font-bold text-primary-foreground"
                href={item.applyUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Continuă aplicarea pe {item.platform || "platformă"}
                <ArrowUpRight className="size-5" />
              </a>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Transmiterea finală se face pe platforma angajatorului. Statusul
              se schimbă doar când confirmi tu că ai aplicat.
            </p>
            <label className="flex flex-col gap-2 text-sm font-bold">
              Stadiul candidaturii
              <select
                aria-label={`Stadiu ${item.company}`}
                value={item.status}
                disabled={Boolean(busy)}
                onChange={(event) => mark(item.jobId, event.target.value)}
                className="min-h-[48px] rounded-2xl border border-border bg-surface-subtle px-3 text-base"
              >
                {Object.entries(LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </article>
        ))}
      </div>
    </MobileShell>
  );
}
