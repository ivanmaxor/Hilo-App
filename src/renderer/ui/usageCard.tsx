import { formatSpan, usageLevel, type PlanUsage, type UsageWindow } from '../../shared/usage';
import type { CodexUsage } from '../../shared/codexUsage';
import type { UsageModel } from '../../shared/usagePanel';
import { CloseIcon, ExpandIcon, MinimizeIcon, PinIcon, ResetIcon } from './icons';

/** Vista de un medidor, sin estado propio: la usan la barra lateral y la ventanita anclada. */
export interface UsageRow {
  key: 'session' | 'week';
  label: string;
  /** null: la ventana ya se renovó y aún no hay dato nuevo. */
  used: number | null;
  detail: string;
  /** Cuánto falta para que se renueve. Se muestra con un símbolo, no con palabras. Codex no lo da. */
  resetsIn?: string;
}

export const MODEL_NAME: Record<UsageModel, string> = { claude: 'Claude', codex: 'Codex' };

export function claudeRows(usage: PlanUsage | null, now: number): UsageRow[] {
  const all: [UsageRow['key'], string, UsageWindow | undefined][] = [
    ['session', 'Sesión', usage?.session],
    ['week', 'Semana', usage?.week],
  ];
  return all.flatMap(([key, label, win]): UsageRow[] => {
    if (!win) return [];
    if (now >= win.resetsAt) return [{ key, label, used: null, detail: 'Ya se renovó' }];
    const used = Math.round(win.used);
    return [{ key, label, used, detail: `Te queda ${100 - used} %`, resetsIn: formatSpan(win.resetsAt - now) }];
  });
}

export function codexRows(usage: CodexUsage | null, now: number): UsageRow[] {
  const all: [UsageRow['key'], string, number | undefined, number | undefined][] = [
    ['session', 'Sesión', usage?.session, usage?.sessionResetsAt],
    ['week', 'Semana', usage?.week, usage?.weekResetsAt],
  ];
  return all.flatMap(([key, label, used, resetsAt]): UsageRow[] => {
    if (used === undefined) return [];
    if (resetsAt !== undefined && now >= resetsAt) return [{ key, label, used: null, detail: 'Ya se renovó' }];
    const row: UsageRow = { key, label, used, detail: `Te queda ${100 - used} %` };
    if (resetsAt !== undefined) row.resetsIn = formatSpan(resetsAt - now);
    return [row];
  });
}

interface Props {
  model: UsageModel;
  rows: UsageRow[];
  title: string;
  mini: boolean;
  onMini?: (mini: boolean) => void;
  /** Sin cabecera ni símbolos: el medidor como era sin «Codex (beta)». */
  plain?: boolean;
  /** En la barra lateral: anclar. En la ventanita: devolverlo a la barra. */
  onPin?: () => void;
  onClose?: () => void;
}

export function UsageCard({ model, rows, title, mini, onMini, onPin, onClose, plain }: Props) {
  const name = MODEL_NAME[model];
  // En una línea va el uso de 5 horas, que es el que frena primero.
  const short = rows.find((r) => r.key === 'session') ?? rows[0];
  return (
    <div class={`usage${mini ? ' is-mini' : ''}`} title={title} data-usage={model === 'claude' ? 'full' : 'codex'} data-model={model}>
      {!plain && <div class="usage-head">
        <span class="usage-name">{name}</span>
        {mini && short && (
          <span class={`usage-pct lvl-${usageLevel(short.used ?? 0)}`} data-window={short.key}>
            {`${short.key === 'session' ? '5 h' : 'sem'} ${short.used === null ? '—' : `${short.used} %`}`}
          </span>
        )}
        <span class="usage-actions">
          {onPin && (
            <button class="icon-btn" data-act="pin" title="Anclar encima de todo" aria-label={`Anclar el uso de ${name}`} onClick={onPin}>
              <PinIcon />
            </button>
          )}
          <button class="icon-btn" data-act="mini" title={mini ? 'Ver completo' : 'Dejar en una línea'} aria-label={`${mini ? 'Ampliar' : 'Minimizar'} el uso de ${name}`} onClick={() => onMini?.(!mini)}>
            {mini ? <ExpandIcon /> : <MinimizeIcon />}
          </button>
          {onClose && (
            <button class="icon-btn" data-act="close" title="Devolver a Hilo" aria-label={`Devolver el uso de ${name} a la barra`} onClick={onClose}>
              <CloseIcon />
            </button>
          )}
        </span>
      </div>}
      {!mini && rows.length === 0 && (
        <span class="usage-empty">El uso de tu plan aparece con la próxima respuesta de {name}.</span>
      )}
      {!mini &&
        rows.map((r) => {
          const used = r.used ?? 0;
          const level = usageLevel(used);
          return (
            <div key={r.key} class="usage-row" data-window={r.key}>
              <span class="usage-label">{r.label}</span>
              <span class={`usage-bar lvl-${level}`} role="meter" aria-label={`${name}, ${r.label}: ${used} % usado`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={used}>
                <span style={{ width: `${Math.max(2, used)}%` }} />
              </span>
              <span class={`usage-pct lvl-${level}`}>{r.used === null ? '—' : `${used} %`}</span>
              <span class="usage-reset">
                {r.detail}
                {plain && r.resetsIn && `, se renueva en ${r.resetsIn}`}
                {!plain && r.resetsIn && (
                  <span class="usage-in" title={`Se renueva en ${r.resetsIn}`} aria-label={`Se renueva en ${r.resetsIn}`}>
                    <ResetIcon />
                    {r.resetsIn}
                  </span>
                )}
              </span>
            </div>
          );
        })}
    </div>
  );
}
