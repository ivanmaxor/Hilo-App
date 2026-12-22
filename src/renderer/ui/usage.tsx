import { useEffect, useState } from "preact/hooks";
import { formatSpan, usageLevel } from "../../shared/usage";
import { usagePanel, type UsageModel } from "../../shared/usagePanel";
import { app, codexUsage, dispatch, focusActive, planUsage, useStore } from "../controller";
import { claudeRows, codexRows, MODEL_NAME, UsageCard, type UsageRow } from "./usageCard";

function useNow(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** El medidor de un modelo en la barra lateral. Anclado, no está aquí: vive en la ventanita. */
function Meter({ model, rows, title, compact }: { model: UsageModel; rows: UsageRow[]; title: string; compact: boolean }) {
  const { state } = useStore(app);
  const panel = usagePanel(state.ui.usagePanel);
  const beta = state.settings.codexBeta;
  if (beta && panel.pinned[model]) return null;

  if (compact) {
    if (!rows.length) return null;
    const tip = rows.map((r) => `${r.label}: ${r.used === null ? "ya se renovó" : `${r.used} % usado, ${r.detail}${r.resetsIn ? `, se renueva en ${r.resetsIn}` : ""}`}`).join("\n");
    return (
      <div class="usage-mini" title={`${MODEL_NAME[model]}\n${tip}\n${title}`} data-usage={model === "claude" ? "mini" : "codex-mini"}>
        {rows.map((r) => (
          <span key={r.key} class={`lvl-${usageLevel(r.used ?? 0)}`}>
            {r.used === null ? "—" : `${r.used}%`}
          </span>
        ))}
      </div>
    );
  }

  const change = (patch: { pinned?: boolean; mini?: boolean }) => void dispatch({ type: "ui/usage", model, ...patch }).then(focusActive);
  // Sin la beta, el medidor de siempre: sin nombre, sin anclar y con la frase completa.
  if (!beta) return <UsageCard model={model} rows={rows} title={title} mini={false} plain />;
  return (
    <UsageCard model={model} rows={rows} title={title} mini={panel.mini[model]} onMini={(mini) => change({ mini })} onPin={() => change({ pinned: true })} />
  );
}

/** Cuánto se lleva del plan de Claude y cuándo se renueva. El dato lo da Claude al responder (D25). */
export function UsageMeter({ compact = false }: { compact?: boolean }) {
  const { usage } = useStore(planUsage);
  const { state } = useStore(app);
  const now = useNow();
  if (!state.settings.usageMeter || !state.settings.useHooks) return null;
  const age = usage?.at ? `Dato de hace ${formatSpan(now - usage.at)}, de la última respuesta de Claude.` : "";
  return <Meter model="claude" rows={claudeRows(usage, now)} title={age} compact={compact} />;
}

/** Lo que queda del plan de ChatGPT. El dato lo pone Codex en su título: sin sesión de Codex abierta, no cambia. */
export function CodexUsageMeter({ compact = false }: { compact?: boolean }) {
  const { usage } = useStore(codexUsage);
  const { state } = useStore(app);
  const now = useNow();
  if (!state.settings.codexBeta || !state.settings.usageMeter || !usage) return null;
  const age = `Plan de ChatGPT. Dato de hace ${formatSpan(now - usage.at)}, de la última sesión de Codex.`;
  return <Meter model="codex" rows={codexRows(usage, now)} title={age} compact={compact} />;
}
