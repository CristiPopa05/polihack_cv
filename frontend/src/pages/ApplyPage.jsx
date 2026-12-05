import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Briefcase,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Map,
  MessageSquareText,
  Send,
  Sparkles,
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
import { Textarea } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';

export function ApplyPage() {
  const { applicationHistory, applyQueue, requestAnswers } = useApp();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState(
    'Ce salariu dorești?\nCând poți începe?'
  );
  const [answers, setAnswers] = useState(null);
  const [busy, setBusy] = useState(false);

  const generate = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await requestAnswers(
        questions
          .split('\n')
          .map((question) => question.trim())
          .filter(Boolean)
      );
      setAnswers(result.answers);
      toast.success('Răspunsurile au fost generate din profil');
    } catch {
      /* Shared error shown in MobileShell. */
    } finally {
      setBusy(false);
    }
  };

  const items = [
    ...applyQueue,
    ...applicationHistory.filter(
      (item) => !applyQueue.some((queued) => queued.jobId === item.jobId)
    ),
  ];

  return (
    <MobileShell title="Aplicări" step={4}>
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
          >
            <Send className="size-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              Aplicări pregătite
            </h1>
            <p className="text-sm text-muted-foreground">
              CV-urile tale adaptate și răspunsurile pentru formulare.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-3xl bg-pink-soft p-4 text-sm font-medium text-foreground">
          <span
            aria-hidden="true"
            className="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal text-primary-foreground"
          >
            <Info className="size-4" />
          </span>
          <p className="leading-relaxed text-muted-foreground">
            CV-urile sunt pregătite. Trimiterea automată și PDF-ul vor fi
            adăugate ulterior; nicio aplicație nu a fost trimisă de acest modul.
          </p>
        </div>

        {!items.length ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia>
                <Briefcase aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>Încă nu ai aplicări pregătite</EmptyTitle>
              <EmptyDescription>
                Selectează joburile potrivite și generează CV-urile adaptate
                pentru a pregăti pachetul de aplicare.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent className="w-full flex-col">
              <Button3D
                variant="primary"
                fullWidth
                onClick={() => navigate('/jobs')}
              >
                <Briefcase className="size-5" aria-hidden="true" />
                Alege joburi și personalizează CV-ul
              </Button3D>
            </EmptyContent>
          </Empty>
        ) : null}

        {items.map((item) => {
          const isSent = item.status === 'Trimis';
          return (
            <Card key={item.jobId}>
              <CardContent className="flex flex-col gap-3 pt-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
                    >
                      <CheckCircle2 className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-extrabold leading-snug text-foreground">
                        {item.jobTitle}
                      </h2>
                      <p className="text-xs font-semibold text-muted-foreground">
                        {item.company}
                      </p>
                    </div>
                  </div>
                  <Badge variant={isSent ? 'solid' : 'default'}>
                    {item.status}
                  </Badge>
                </div>

                <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-pink-soft px-3 py-1.5 text-xs font-bold text-primary-ink break-all">
                  <FileText className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{item.fileName}</span>
                </div>

                {item.message ? (
                  <p className="whitespace-pre-wrap rounded-2xl border border-border bg-pink-soft/65 p-3.5 text-sm leading-relaxed text-foreground">
                    {item.message}
                  </p>
                ) : null}
              </CardContent>
            </Card>
          );
        })}

        {/* Application Form Answers Card */}
        <Card>
          <CardContent className="flex flex-col gap-3.5 pt-5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
              >
                <MessageSquareText className="size-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-extrabold text-foreground">
                  Răspunsuri pentru formular
                </h2>
                <p className="text-xs font-medium text-muted-foreground">
                  Agentul folosește numai datele profilului și indică
                  informațiile lipsă.
                </p>
              </div>
            </div>

            <form onSubmit={generate} className="flex flex-col gap-3">
              <label
                htmlFor="application-questions"
                className="text-xs font-bold text-muted-foreground"
              >
                O întrebare pe rând
              </label>
              <Textarea
                id="application-questions"
                value={questions}
                onChange={(event) => setQuestions(event.target.value)}
              />
              <Button3D
                variant="primary"
                fullWidth
                type="submit"
                disabled={busy || !questions.trim()}
              >
                {busy ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="size-5" aria-hidden="true" />
                )}
                Generează răspunsurile
              </Button3D>
            </form>

            {answers ? (
              <dl className="flex flex-col gap-2.5 pt-1" aria-live="polite">
                {Object.entries(answers).map(([question, answer]) => (
                  <div
                    key={question}
                    className="rounded-2xl border border-border bg-pink-soft/75 p-3.5"
                  >
                    <dt className="font-display text-sm font-extrabold text-foreground">
                      {question}
                    </dt>
                    <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">
                      {answer}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </CardContent>
        </Card>

        <Button3D
          variant="secondary"
          fullWidth
          onClick={() => navigate('/')}
        >
          <Map className="size-4 text-primary-ink" aria-hidden="true" />
          Înapoi pe harta progresului
        </Button3D>
      </div>
    </MobileShell>
  );
}
