import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Loader2 } from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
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
    <MobileShell>
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-2xl font-extrabold">
          Aplicări pregătite
        </h1>
        <p className="rounded-2xl bg-[#FCF4E3] p-4 text-base text-[#9A6A15]">
          CV-urile sunt pregătite. Trimiterea automată și PDF-ul vor fi adăugate
          ulterior; nicio aplicație nu a fost trimisă de acest modul.
        </p>
        {!items.length && (
          <Button3D fullWidth onClick={() => navigate('/jobs')}>
            <Briefcase className="size-5" />
            Alege joburi și personalizează CV-ul
          </Button3D>
        )}
        {items.map((item) => (
          <Card key={item.jobId}>
            <CardContent className="flex flex-col gap-2 pt-5">
              <Badge variant="blue">{item.status}</Badge>
              <h2 className="font-display font-bold">{item.jobTitle}</h2>
              <p>{item.company}</p>
              <p className="break-all text-sm text-[#5C6660]">
                {item.fileName}
              </p>
              {item.message && (
                <p className="whitespace-pre-wrap text-sm">{item.message}</p>
              )}
            </CardContent>
          </Card>
        ))}
        <Card>
          <CardContent className="flex flex-col gap-3 pt-5">
            <h2 className="font-display font-bold">
              Răspunsuri pentru formular
            </h2>
            <p className="text-sm text-[#5C6660]">
              Agentul folosește numai datele profilului și indică informațiile
              lipsă.
            </p>
            <form onSubmit={generate} className="flex flex-col gap-3">
              <label
                htmlFor="application-questions"
                className="text-sm font-semibold"
              >
                O întrebare pe rând
              </label>
              <Textarea
                id="application-questions"
                value={questions}
                onChange={(event) => setQuestions(event.target.value)}
              />
              <Button3D
                fullWidth
                type="submit"
                disabled={busy || !questions.trim()}
              >
                {busy && <Loader2 className="size-5 animate-spin" />}Generează
                răspunsurile
              </Button3D>
            </form>
            {answers && (
              <dl className="flex flex-col gap-3" aria-live="polite">
                {Object.entries(answers).map(([question, answer]) => (
                  <div key={question}>
                    <dt className="font-bold">{question}</dt>
                    <dd className="text-base text-[#5C6660]">{answer}</dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>
      </div>
    </MobileShell>
  );
}
