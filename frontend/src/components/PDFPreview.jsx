import { useEffect, useRef, useState } from 'react';
import { Download, FileText, Loader2 } from 'lucide-react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { fetchPdf, pdfDownloadUrl } from '@/services/api';
import { useApp } from '@/context/AppContext';
GlobalWorkerOptions.workerSrc = workerUrl;

export function PDFPreview({ jobId = '', refreshKey = '' }) {
  const { user, masterCV } = useApp();
  const [template, setTemplate] = useState('modern');
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [pages, setPages] = useState(0);
  const host = useRef(null);
  useEffect(() => {
    let active = true;
    let task;
    let document;
    let render;
    setBusy(true);
    setError('');
    host.current?.replaceChildren();
    (async () => {
      try {
        const bytes = await fetchPdf(user, { jobId, template });
        if (!active) return;
        task = getDocument({
          data: new Uint8Array(bytes),
          isEvalSupported: false,
        });
        document = await task.promise;
        if (!active) return;
        setPages(document.numPages);
        for (let index = 1; index <= Math.min(document.numPages, 8); index++) {
          const page = await document.getPage(index);
          if (!active || !host.current) return;
          const width = Math.max(220, host.current.clientWidth - 16) * zoom;
          const ratio = Math.min(window.devicePixelRatio || 1, 2);
          const viewport = page.getViewport({
            scale: (width / page.getViewport({ scale: 1 }).width) * ratio,
          });
          const canvas = window.document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          canvas.style.width = `${width}px`;
          canvas.style.maxWidth = 'none';
          canvas.style.height = 'auto';
          canvas.className = 'rounded-sm shadow-sm';
          canvas.setAttribute('aria-label', `Pagina ${index} din CV`);
          host.current.appendChild(canvas);
          render = page.render({
            canvasContext: canvas.getContext('2d'),
            viewport,
          });
          await render.promise;
        }
      } catch (err) {
        if (active) setError(err.message || 'PDF-ul nu a putut fi afișat.');
      } finally {
        if (active) setBusy(false);
      }
    })();
    return () => {
      active = false;
      render?.cancel();
      task?.destroy().catch(() => {});
    };
  }, [user.id, jobId, template, refreshKey, masterCV, zoom]);
  return (
    <section className="flex flex-col gap-3" aria-label="Previzualizare CV PDF">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display font-bold">
          <FileText className="size-5 text-primary" />
          {jobId ? 'CV adaptat pentru job' : 'CV-ul tău în PDF'}
        </h2>
        <span className="text-xs text-muted-foreground">{pages || '…'} pag.</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          ['modern', 'Clar · modern'],
          ['classic', 'Clasic · discret'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={template === value}
            onClick={() => setTemplate(value)}
            className={`min-h-[48px] rounded-2xl border-2 px-3 py-2 text-sm font-bold ${template === value ? 'border-primary bg-pink-soft text-primary-ink' : 'border-border bg-card'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between gap-2 rounded-2xl bg-muted px-2 py-1 text-sm">
        <button
          type="button"
          aria-label="Micșorează PDF-ul"
          disabled={zoom <= 1}
          className="min-h-[44px] min-w-[44px] rounded-xl text-lg font-bold disabled:opacity-40"
          onClick={() => setZoom((value) => Math.max(1, value - 0.25))}
        >
          −
        </button>
        <button
          type="button"
          className="min-h-[44px] px-3 font-semibold"
          onClick={() => setZoom(1)}
        >
          {zoom === 1
            ? 'Încadrat în pagină'
            : `${Math.round(zoom * 100)}% · Încadrează`}
        </button>
        <button
          type="button"
          aria-label="Mărește PDF-ul"
          disabled={zoom >= 2.5}
          className="min-h-[44px] min-w-[44px] rounded-xl text-lg font-bold disabled:opacity-40"
          onClick={() => setZoom((value) => Math.min(2.5, value + 0.25))}
        >
          +
        </button>
      </div>
      {busy && (
        <p
          role="status"
          className="flex items-center gap-2 text-sm text-muted-foreground"
        >
          <Loader2 className="size-4 animate-spin" />
          Pregătim previzualizarea PDF…
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-destructive-soft p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div
        ref={host}
        className="flex min-h-[150px] min-w-0 flex-col gap-4 overflow-auto rounded-2xl border border-border bg-muted p-2"
      />
      {pages > 8 && (
        <p className="text-xs text-muted-foreground">
          Primele 8 pagini sunt afișate aici. Descarcă documentul pentru toate
          paginile.
        </p>
      )}
      <a
        className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-b-4 border-teal-edge bg-primary px-4 py-3 font-bold text-primary-foreground"
        href={pdfDownloadUrl(user, { jobId, template })}
        download
      >
        <Download className="size-5" />
        Descarcă PDF-ul
      </a>
    </section>
  );
}
