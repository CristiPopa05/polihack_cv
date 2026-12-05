import { useState } from 'react';
import { ArrowLeft, Bot, Loader2, Send, Sparkles } from 'lucide-react';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

export function InterviewPanel({ onBack }) {
  const { handleInterview, masterCV } = useApp();
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);

  const send = async (event) => {
    event.preventDefault();
    const text = message.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const { agentReply } = await handleInterview(text);
      setMessages((items) => [
        ...items,
        { role: 'Tu', text },
        { role: 'Agent', text: agentReply },
      ]);
      setMessage('');
    } catch {
      /* The shared API error is visible in MobileShell. */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Button3D
            variant="secondary"
            shape="round"
            onClick={onBack}
            disabled={busy}
            aria-label="Înapoi la profil"
          >
            <ArrowLeft className="size-5" aria-hidden="true" />
          </Button3D>
          <span className="font-display text-sm font-bold text-muted-foreground">
            Înapoi la profil
          </span>
        </div>
        <Badge variant="solid">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Interviu ghidat
        </Badge>
      </div>

      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-pink-soft text-primary-ink"
        >
          <Bot className="size-6" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-foreground">
            Interviu AI
          </h1>
          <p className="text-sm text-muted-foreground">
            Spune-mi ce rol cauți și ce ai construit până acum. Îți voi pune
            câte o întrebare pentru a completa profilul.
          </p>
        </div>
      </div>

      {messages.length > 0 ? (
        <div aria-live="polite" className="flex flex-col gap-3">
          {messages.map((item, index) => {
            const isUser = item.role === 'Tu';
            return (
              <div
                key={index}
                className={cn(
                  'rounded-3xl p-4',
                  isUser
                    ? 'ml-6 bg-teal text-primary-foreground'
                    : 'mr-6 border border-border bg-pink-soft text-foreground'
                )}
              >
                <p
                  className={cn(
                    'text-xs font-bold',
                    isUser ? 'text-primary-foreground/80' : 'text-primary-ink'
                  )}
                >
                  {item.role}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-5">
          <form onSubmit={send} className="flex flex-col gap-3.5">
            <label
              className="text-sm font-bold text-foreground"
              htmlFor="interview-message"
            >
              Mesajul tău
            </label>
            <Textarea
              id="interview-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              maxLength={12000}
              disabled={busy}
              placeholder="Caut un rol backend Python. Am creat…"
            />
            <Button3D
              type="submit"
              variant="primary"
              disabled={busy || !message.trim()}
              fullWidth
            >
              {busy ? (
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-5" aria-hidden="true" />
              )}
              Trimite mesajul
            </Button3D>
          </form>
        </CardContent>
      </Card>

      {masterCV?.isComplete ? (
        <Button3D variant="secondary" fullWidth onClick={onBack}>
          Vezi profilul pregătit
        </Button3D>
      ) : null}
    </div>
  );
}
