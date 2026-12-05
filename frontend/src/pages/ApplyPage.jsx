import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { MobileShell } from '@/components/MobileShell';
import { Button3D } from '@/components/ui/Button3D';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/input';
import { MatchBadge } from '@/components/ui/MatchBadge';
import { useApp } from '@/context/AppContext';
import { cn } from '@/lib/utils';

const HISTORY_FILTERS = ['Toate', 'Trimis', 'În așteptare', 'Eroare'];

function QueueStatusPill({ status }) {
  if (status === 'Se trimite...') {
    return (
      <Badge variant="blue">
        <Loader2 className="size-3 animate-spin" />
        Se trimite...
      </Badge>
    );
  }
  if (status === 'Trimis') {
    return (
      <Badge variant="default">
        <CheckCircle2 className="size-3" />
        Trimis
      </Badge>
    );
  }
  return (
    <Badge variant="neutral">
      <Clock className="size-3" />
      În coadă
    </Badge>
  );
}

function HistoryStatusPill({ status }) {
  if (status === 'Trimis') {
    return (
      <Badge variant="default">
        <CheckCircle2 className="size-3" />
        Trimis
      </Badge>
    );
  }
  if (status === 'În așteptare') {
    return (
      <Badge variant="amber">
        <Clock className="size-3" />
        În așteptare
      </Badge>
    );
  }
  return (
    <Badge variant="coral">
      <AlertTriangle className="size-3" />
      Eroare
    </Badge>
  );
}

export function ApplyPage() {
  const {
    applyQueue,
    applicationHistory,
    updateQueueMessage,
    removeQueueItem,
    sendQueuedApplications,
    retryFailedApplication,
  } = useApp();
  const navigate = useNavigate();

  const [tab, setTab] = useState(applyQueue.length > 0 ? 'queue' : 'history');
  const [sending, setSending] = useState(false);
  const [historyFilter, setHistoryFilter] = useState('Toate');

  const pendingCount = applyQueue.filter((item) => item.status !== 'Trimis').length;
  const allQueueSent = applyQueue.length > 0 && pendingCount === 0;

  const filteredHistory = useMemo(() => {
    if (historyFilter === 'Toate') return applicationHistory;
    return applicationHistory.filter((item) => item.status === historyFilter);
  }, [applicationHistory, historyFilter]);

  const handleSendAll = async () => {
    setSending(true);
    try {
      await sendQueuedApplications();
    } finally {
      setSending(false);
    }
  };

  return (
    <MobileShell>
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#1F2421]">
            Trimitere & Istoric
          </h1>
          <p className="mt-0.5 text-sm text-[#5C6660]">
            Revizuiește mesajele scurte și trimite aplicațiile automat.
          </p>
        </div>

        {/* Segmented Tabs */}
        <div
          role="tablist"
          aria-label="Secțiuni aplicări"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#ECE7DC] p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'queue'}
            onClick={() => setTab('queue')}
            className={cn(
              'min-h-[42px] rounded-xl font-display text-sm font-bold transition-all cursor-pointer',
              tab === 'queue'
                ? 'bg-[#FAF8F4] text-[#1F2421] shadow-xs border border-[#E4DFD3]'
                : 'text-[#5C6660] hover:text-[#1F2421]'
            )}
          >
            Coadă ({applyQueue.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={cn(
              'min-h-[42px] rounded-xl font-display text-sm font-bold transition-all cursor-pointer',
              tab === 'history'
                ? 'bg-[#FAF8F4] text-[#1F2421] shadow-xs border border-[#E4DFD3]'
                : 'text-[#5C6660] hover:text-[#1F2421]'
            )}
          >
            Istoric ({applicationHistory.length})
          </button>
        </div>

        {/* QUEUE TAB */}
        {tab === 'queue' ? (
          applyQueue.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                <div className="flex size-14 items-center justify-center rounded-3xl bg-[#FDEFE6] text-[#E87A3E]">
                  <Send className="size-7" />
                </div>
                <div>
                  <p className="font-display text-lg font-extrabold text-[#1F2421]">
                    Coada de aplicări este goală
                  </p>
                  <p className="mt-1 text-sm text-[#5C6660]">
                    Selectează joburi și personalizează CV-urile înainte de
                    trimitere automată.
                  </p>
                </div>
                <Button3D
                  variant="cta"
                  fullWidth
                  onClick={() => navigate('/jobs')}
                  className="mt-2"
                >
                  <Briefcase className="size-5" />
                  Mergi la joburi
                </Button3D>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-3.5">
              {allQueueSent ? (
                <Card className="border-2 border-[#2A7B6F] bg-[#E5F1EE]/55">
                  <CardContent className="pt-4 pb-4 flex flex-col gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#2A7B6F] text-[#FAF8F4]">
                        <CheckCircle2 className="size-6" />
                      </div>
                      <div>
                        <p className="font-display text-base font-extrabold text-[#1E5C53]">
                          Toate aplicările au fost trimise!
                        </p>
                        <p className="text-xs text-[#2A7B6F]">
                          Fiecare companie a primit CV-ul personalizat și mesajul
                          tău.
                        </p>
                      </div>
                    </div>
                    <Button3D
                      variant="primary"
                      size="sm"
                      fullWidth
                      onClick={() => setTab('history')}
                    >
                      Vezi în Istoric aplicări
                    </Button3D>
                  </CardContent>
                </Card>
              ) : null}

              {applyQueue.map((item) => {
                const isSent = item.status === 'Trimis';
                const isSendingItem = item.status === 'Se trimite...';

                return (
                  <Card
                    key={item.jobId}
                    className={cn(
                      'border-2 transition-all',
                      isSent
                        ? 'border-[#2A7B6F]/45 bg-[#E5F1EE]/25'
                        : isSendingItem
                        ? 'border-[#4A90B8] bg-[#EBF3F8]/40'
                        : 'border-[#E4DFD3]'
                    )}
                  >
                    <CardContent className="pt-4 pb-4 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h2 className="font-display text-base font-extrabold leading-snug text-[#1F2421]">
                            {item.jobTitle}
                          </h2>
                          <p className="text-xs font-semibold text-[#5C6660]">
                            {item.company} • {item.platform}
                          </p>
                        </div>
                        <QueueStatusPill status={item.status} />
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={item.channel === 'email' ? 'blue' : 'amber'}
                        >
                          {item.channel === 'email' ? (
                            <Mail className="size-3" />
                          ) : (
                            <ExternalLink className="size-3" />
                          )}
                          {item.channel === 'email'
                            ? `Email direct: ${item.applyTarget}`
                            : item.applyTarget}
                        </Badge>
                        <Badge variant="lavender">
                          <FileText className="size-3" />
                          {item.fileName}
                        </Badge>
                      </div>

                      <label className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#5C6660]">
                            Mesaj scurt de aplicare (editabil)
                          </span>
                          {!isSent && !sending ? (
                            <button
                              type="button"
                              onClick={() => removeQueueItem(item.jobId)}
                              aria-label="Scoate din coadă"
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#DF5E56] hover:bg-[#FBECEB] cursor-pointer"
                            >
                              <Trash2 className="size-3" />
                              Elimină
                            </button>
                          ) : null}
                        </div>
                        <Textarea
                          value={item.message}
                          disabled={isSent || sending}
                          onChange={(e) =>
                            updateQueueMessage(item.jobId, e.target.value)
                          }
                          className="min-h-[108px] text-sm"
                        />
                      </label>
                    </CardContent>
                  </Card>
                );
              })}

              {!allQueueSent ? (
                <Button3D
                  variant="cta"
                  size="lg"
                  fullWidth
                  disabled={sending}
                  onClick={handleSendAll}
                  className="mt-1"
                >
                  {sending ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      Se trimit aplicările automat...
                    </>
                  ) : (
                    <>
                      <Send className="size-5" />
                      Trimite aplicările automat ({pendingCount})
                    </>
                  )}
                </Button3D>
              ) : null}
            </div>
          )
        ) : (
          /* HISTORY TAB */
          <div className="flex flex-col gap-3.5">
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {HISTORY_FILTERS.map((status) => {
                const active = historyFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setHistoryFilter(status)}
                    className={cn(
                      'min-h-[38px] shrink-0 rounded-full border px-3.5 text-xs font-bold transition-all cursor-pointer',
                      active
                        ? 'border-[#1E5C53] bg-[#2A7B6F] text-[#FAF8F4]'
                        : 'border-[#E4DFD3] bg-[#FAF8F4] text-[#5C6660] hover:bg-[#ECE7DC]'
                    )}
                  >
                    {status}
                  </button>
                );
              })}
            </div>

            {filteredHistory.length === 0 ? (
              <Card>
                <CardContent className="py-8 text-center text-sm text-[#5C6660]">
                  Nu există aplicări cu statusul „{historyFilter}”.
                </CardContent>
              </Card>
            ) : (
              filteredHistory.map((item) => (
                <Card key={item.id}>
                  <CardContent className="pt-4 pb-4 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-extrabold leading-snug text-[#1F2421]">
                          {item.jobTitle}
                        </h3>
                        <p className="text-xs font-semibold text-[#5C6660]">
                          {item.company} • {item.sentAt}
                        </p>
                      </div>
                      <HistoryStatusPill status={item.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.matchScore ? (
                        <MatchBadge score={item.matchScore} size="sm" />
                      ) : null}
                      <Badge variant="blue">{item.platform}</Badge>
                      <Badge variant="neutral">
                        <FileText className="size-3" />
                        {item.fileName}
                      </Badge>
                    </div>

                    {item.errorReason ? (
                      <div className="flex flex-col gap-2 rounded-2xl border border-[#DF5E56]/35 bg-[#FBECEB] p-3">
                        <p className="text-xs font-medium text-[#B7433C]">
                          {item.errorReason}
                        </p>
                        <Button3D
                          variant="coral"
                          size="sm"
                          onClick={() => retryFailedApplication(item.id)}
                          className="w-fit"
                        >
                          <RefreshCw className="size-3.5" />
                          Reîncearcă trimiterea
                        </Button3D>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </MobileShell>
  );
}
