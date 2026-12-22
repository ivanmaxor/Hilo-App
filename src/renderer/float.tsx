/** La ventanita anclada: solo dibuja el uso. No tiene terminales ni el resto de la app (ver preload/float.ts). */
import './styles.css';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { formatSpan } from '../shared/usage';
import type { FloatState, UsageModel } from '../shared/usagePanel';
import { claudeRows, codexRows, UsageCard } from './ui/usageCard';

interface FloatApi {
  get(): Promise<FloatState>;
  onState(cb: (state: FloatState) => void): () => void;
  change(model: UsageModel, patch: { pinned?: boolean; mini?: boolean }): void;
  size(height: number): void;
}
const api = (window as unknown as { hiloFloat: FloatApi }).hiloFloat;

function Float() {
  const [state, setState] = useState<FloatState | null>(null);
  const [now, setNow] = useState(Date.now());
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const off = api.onState(setState);
    void api.get().then(setState);
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      off();
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (state) document.documentElement.dataset.theme = state.theme;
    // La ventana mide lo que su contenido.
    if (box.current) api.size(box.current.offsetHeight);
  });

  const models: UsageModel[] = state ? (['claude', 'codex'] as const).filter((m) => state.panel.pinned[m]) : [];
  return (
    <div class="float-box" ref={box}>
      {state &&
        models.map((model) => {
          const at = model === 'claude' ? state.claude?.at : state.codex?.at;
          return (
            <UsageCard
              key={model}
              model={model}
              rows={model === 'claude' ? claudeRows(state.claude, now) : codexRows(state.codex, now)}
              title={at ? `Dato de hace ${formatSpan(now - at)}.` : ''}
              mini={state.panel.mini[model]}
              onMini={(mini) => api.change(model, { mini })}
              onClose={() => api.change(model, { pinned: false })}
            />
          );
        })}
    </div>
  );
}

document.body.classList.add('float');
render(<Float />, document.getElementById('root')!);
