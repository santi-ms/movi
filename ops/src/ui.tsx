import type { ComponentChildren } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';

import { errorText, get, query, type Paged } from './api';

// ---------- Avisos ----------
type ToastState = { id: number; text: string; kind: 'ok' | 'bad' } | null;
let toastListener: ((t: ToastState) => void) | null = null;
let toastId = 0;

export function toast(text: string, kind: 'ok' | 'bad' = 'ok') {
  const id = ++toastId;
  toastListener?.({ id, text, kind });
  setTimeout(() => toastListener?.(null), kind === 'bad' ? 6000 : 3500);
}

export function Toaster() {
  const [state, setState] = useState<ToastState>(null);
  useEffect(() => {
    toastListener = setState;
    return () => {
      toastListener = null;
    };
  }, []);
  if (!state) return null;
  return (
    <div class={`toast ${state.kind === 'bad' ? 'bad' : ''}`} role={state.kind === 'bad' ? 'alert' : 'status'}>
      {state.text}
    </div>
  );
}

// ---------- Piezas chicas ----------
export const Spinner = () => <span class="spinner" role="status" aria-label="Cargando" />;

export function Badge({ tone, children }: { tone?: 'ok' | 'warn' | 'bad' | 'info'; children: ComponentChildren }) {
  return <span class={`badge ${tone ?? ''}`}>{children}</span>;
}

export function Empty({ children }: { children: ComponentChildren }) {
  return <div class="empty">{children}</div>;
}

export function ErrorBox({ error, retry }: { error: string; retry?: () => void }) {
  return (
    <div class="alert" role="alert" style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'space-between' }}>
      <span>{error}</span>
      {retry ? (
        <button class="btn small secondary" onClick={retry}>
          Reintentar
        </button>
      ) : null}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) {
  return (
    <label class="field">
      <span>{label}</span>
      {children}
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div class="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- Panel lateral y diálogo ----------
function useOverlay(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const focusable = ref.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input,select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!focusable.length) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    ref.current?.querySelector<HTMLElement>('[data-autofocus],button,input,select,textarea')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, []);
  return ref;
}

export function Drawer({ title, subtitle, onClose, children }: { title: string; subtitle?: ComponentChildren; onClose: () => void; children: ComponentChildren }) {
  const ref = useOverlay(onClose);
  return (
    <div class="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div class="drawer" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div class="drawer-head">
          <div>
            <h2 style={{ fontSize: 20, fontWeight: 800 }}>{title}</h2>
            {subtitle ? <div class="muted" style={{ marginTop: 2 }}>{subtitle}</div> : null}
          </div>
          <button class="btn secondary small" onClick={onClose} aria-label="Cerrar">
            Cerrar
          </button>
        </div>
        <div class="drawer-body">{children}</div>
      </div>
    </div>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useOverlay(onClose);
  return (
    <div class="scrim center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div class="dialog" role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

// ---------- Listas con cursor ----------
export type PagedState<T> = {
  items: T[];
  loading: boolean;
  more: boolean;
  error: string | null;
  loadMore: () => void;
  reload: () => void;
};

/** Pide `path` con los filtros y acumula páginas con `nextCursor`. Vuelve a empezar cuando cambian los filtros. */
export function usePaged<K extends string, T>(path: string, key: K, params: Record<string, string | number | undefined | null>, enabled = true): PagedState<T> {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const serial = JSON.stringify(params);
  const abort = useRef<AbortController | null>(null);

  const fetchPage = useCallback(
    async (after: string | null, reset: boolean) => {
      abort.current?.abort();
      const controller = new AbortController();
      abort.current = controller;
      setLoading(true);
      setError(null);
      try {
        const res = await get<Paged<K, T>>(path + query({ ...params, limit: 30, cursor: after }), controller.signal);
        setItems((prev) => (reset ? res[key] : [...prev, ...res[key]]));
        setCursor(res.nextCursor);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(errorText(err));
      } finally {
        if (abort.current === controller) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [path, key, serial],
  );

  useEffect(() => {
    if (!enabled) return;
    setItems([]);
    setCursor(null);
    void fetchPage(null, true);
    return () => abort.current?.abort();
  }, [fetchPage, nonce, enabled]);

  return {
    items,
    loading,
    more: cursor !== null,
    error,
    loadMore: () => {
      if (cursor) void fetchPage(cursor, false);
    },
    reload: () => setNonce((n) => n + 1),
  };
}

export function useAsync<T>(fn: (signal: AbortSignal) => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fn(controller.signal)
      .then((value) => {
        setData(value);
        setLoading(false);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(errorText(err));
        setLoading(false);
      });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  return { data, loading, error, reload: () => setNonce((n) => n + 1), setData };
}

export function LoadMore({ state }: { state: PagedState<unknown> }) {
  if (!state.more && !state.loading) return null;
  return (
    <div class="pager">
      {state.loading ? <Spinner /> : (
        <button class="btn secondary" onClick={state.loadMore}>
          Cargar más
        </button>
      )}
    </div>
  );
}
