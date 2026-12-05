import { useState } from 'react';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { Button3D } from '@/components/ui/Button3D';
import { Textarea } from '@/components/ui/input';
import { useApp } from '@/context/AppContext';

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
      <Button3D variant="surface" onClick={onBack} disabled={busy}>
        <ArrowLeft className="size-4" />
        Înapoi la profil
      </Button3D>
      <h1 className="font-display text-2xl font-extrabold">Interviu AI</h1>
      <p className="text-base text-[#5C6660]">
        Spune-mi ce rol cauți și ce ai construit până acum. Îți voi pune câte o
        întrebare pentru a completa profilul.
      </p>
      <div aria-live="polite" className="flex flex-col gap-3">
        {messages.map((item, index) => (
          <div
            key={index}
            className="rounded-2xl border border-[#E4DFD3] bg-[#FAF8F4] p-4"
          >
            <p className="text-xs font-bold text-[#2A7B6F]">{item.role}</p>
            <p className="mt-1 whitespace-pre-wrap text-base">{item.text}</p>
          </div>
        ))}
      </div>
      <form onSubmit={send} className="flex flex-col gap-3">
        <label className="text-sm font-bold" htmlFor="interview-message">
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
        <Button3D type="submit" disabled={busy || !message.trim()} fullWidth>
          {busy ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Send className="size-5" />
          )}
          Trimite mesajul
        </Button3D>
      </form>
      {masterCV?.isComplete && (
        <Button3D variant="primary" onClick={onBack}>
          Vezi profilul pregătit
        </Button3D>
      )}
    </div>
  );
}
