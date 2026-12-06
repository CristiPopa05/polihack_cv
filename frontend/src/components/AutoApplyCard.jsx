import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Bot, Check, CircleAlert, Loader2, Send, Sparkles } from "lucide-react";
import { Button3D } from "@/components/ui/Button3D";
import { Card, CardContent } from "@/components/ui/card";
import { useApp } from "@/context/AppContext";
import { cn } from "@/lib/utils";

const COUNTS = [3, 5];

/* Agentul care pregătește singur candidaturi complete; tu le verifici și le trimiți. */
export function AutoApplyCard() {
  const { masterCV, autoApply, autoApplyState } = useApp();
  const [count, setCount] = useState(3);
  const navigate = useNavigate();
  const { running, steps, prepared, error } = autoApplyState;
  const ready = Boolean(masterCV?.isComplete);

  const start = async () => {
    try {
      const result = await autoApply({ count });
      if (result?.prepared) {
        toast.success("Candidaturile sunt pregătite", {
          description: "Verifică mesajele și trimite-le din pagina Aplicări.",
        });
      }
    } catch {
      /* Afișat în card. */
    }
  };

  return (
    <Card className="border-pink bg-pink-soft/70">
      <CardContent className="flex flex-col gap-3 pt-4 pb-4">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-teal text-primary-foreground"
          >
            <Bot className="size-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-extrabold text-foreground">
              Aplică automat cu agentul
            </h2>
            <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">
              {ready
                ? "Agentul caută joburile potrivite, adaptează CV-ul și scrie mesajul pentru fiecare. Tu doar verifici și trimiți."
                : "Completează întâi CV-ul (pasul 1), ca agentul să aibă datele tale."}
            </p>
          </div>
        </div>

        {ready && !running && !prepared ? (
          <div
            className="flex items-center gap-2"
            role="group"
            aria-label="Câte joburi"
          >
            <span className="text-sm font-bold text-foreground">
              Câte joburi:
            </span>
            {COUNTS.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={count === value}
                onClick={() => setCount(value)}
                className={cn(
                  "min-h-[40px] min-w-[48px] rounded-full border-2 px-3 text-sm font-bold transition-colors",
                  count === value
                    ? "border-teal bg-teal text-primary-foreground"
                    : "border-pink bg-card text-foreground hover:bg-pink-soft",
                )}
              >
                {value}
              </button>
            ))}
          </div>
        ) : null}

        {steps.length ? (
          <ol className="flex flex-col gap-1.5" aria-live="polite">
            {steps.map((item, index) => (
              <li key={index} className="flex items-start gap-2 text-sm">
                {item.state === "running" ? (
                  <Loader2
                    className="mt-0.5 size-4 shrink-0 animate-spin text-primary"
                    aria-hidden="true"
                  />
                ) : item.state === "failed" ? (
                  <CircleAlert
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                    aria-hidden="true"
                  />
                ) : (
                  <Check
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(item.state === "running" && "font-semibold")}
                >
                  {item.text}
                </span>
              </li>
            ))}
          </ol>
        ) : null}

        {error ? (
          <p
            role="alert"
            className="rounded-2xl bg-card px-3 py-2 text-sm font-semibold text-destructive"
          >
            {error}
          </p>
        ) : null}

        {prepared > 0 && !running ? (
          <Button3D
            variant="primary"
            fullWidth
            onClick={() => navigate("/apply")}
          >
            <Send className="size-5" aria-hidden="true" />
            Verifică și trimite candidaturile
          </Button3D>
        ) : (
          <Button3D
            variant="primary"
            fullWidth
            disabled={!ready || running}
            onClick={start}
          >
            {running ? (
              <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="size-5" aria-hidden="true" />
            )}
            {running
              ? "Agentul lucrează… (≈30 s / job)"
              : `Pornește agentul pentru ${count} joburi`}
          </Button3D>
        )}
      </CardContent>
    </Card>
  );
}
