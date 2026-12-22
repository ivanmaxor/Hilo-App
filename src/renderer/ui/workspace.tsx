import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { STATUS_LABEL } from '../../shared/statusMachine';
import { findSession } from '../../shared/reducer';
import { changesPaneId, changesProjectOf, sessionInPane } from '../../shared/paneContent';
import { ChangesPanel } from './changes';
import {
  activeProject,
  openSessionFolder,
  app,
  cancelPendingWake,
  closeTab,
  confirmCloseSession,
  createShellQuick,
  dispatch,
  displayStatus,
  isUnread,
  staleClass,
  focusActive,
  keysOf,
  newProjectFlow,
  selectSession,
  runCommand,
  statusOf,
  terminals,
  toast,
  toggleChanges,
  copyLastMessage,
  fixSessionFolder,
  startFreshConversation,
  useStore,
  view,
  wakeSession,
  subagentsOf,
} from '../controller';
import { AgentIcon, CloseIcon, CopyMessageIcon, DiffIcon, FolderIcon, LayoutIcon, PlusIcon, SearchIcon, ShellMark, StatusIcon, subagentsLabel, ZoomIcon } from './icons';
import { draggedPaneContent, endDragging, InlineRename, startDraggingPane, startDraggingSession } from './sidebar';
import { MAX_PANES, moveDivider, paneDividers, paneRects, presetTree, resetDivider, type PaneDivider, type PaneEdge, type PaneNode, type PaneRect } from '../../shared/paneLayout';
import { startZoom, zoomedPane, zoomRects, type PaneZoom } from '../../shared/paneZoom';
import type { SessionRecord } from '../../shared/types';
import { latestNote, noteTime } from '../../shared/sessionNotes';

export function Tabs() {
  const { state } = useStore(app);
  const v = useStore(view);
  const project = activeProject();
  const activeFound = state.ui.activeSessionId ? findSession(state, state.ui.activeSessionId) : null;
  const activeClaude = activeFound?.session.kind === 'claude' ? activeFound.session : null;
  const sessions = (project?.sessions ?? []).filter((s) => !v.closing.includes(s.id) && !state.ui.hiddenTabs.includes(s.id));
  const activeId = state.ui.activeSessionId;
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bar.current?.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeId, sessions.length]);
  // Las pestañas que no caben se indican con un degradado, y la rueda las recorre.
  const markOverflow = () => {
    const el = bar.current;
    if (!el) return;
    el.classList.toggle('more-right', el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
    el.classList.toggle('more-left', el.scrollLeft > 1);
  };
  useEffect(() => {
    markOverflow();
    const el = bar.current;
    if (!el) return;
    // Al encoger la ventana, la activa sigue a la vista.
    const observer = new ResizeObserver(() => {
      markOverflow();
      el.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    observer.observe(el);
    return () => observer.disconnect();
  });
  return (
    <div class="tabbar">
      <div
        ref={bar}
        class="tabs"
        role="tablist"
        aria-label={project ? `Sesiones de ${project.name}` : 'Sesiones'}
        onScroll={markOverflow}
        onWheel={(e) => {
          if (e.ctrlKey || !e.deltaY) return;
          e.currentTarget.scrollLeft += e.deltaY;
        }}
      >
      {sessions.map((s) => {
        const status = displayStatus(s.id);
        const active = state.ui.activeSessionId === s.id;
        const renaming = v.renaming === `tab:${s.id}`;
        return (
          <div
            key={s.id}
            role="tab"
            aria-selected={active}
            class={`tab${active ? ' active' : ''}${isUnread(s) ? ' unread' : ''}${staleClass(s)}${status === 'asleep' ? ' dim' : ''}`}
            style={{ '--tab-color': s.color ?? project?.color ?? 'transparent' }}
            title={`${s.name}\n${STATUS_LABEL[status]}${subagentsOf(s.id) ? `, ${subagentsLabel(subagentsOf(s.id))}` : ''}`}
            data-tab={s.id}
            draggable={!renaming}
            onDragStart={(e) => startDraggingSession(e, s)}
            onDragEnd={endDragging}
            onClick={() => void selectSession(s.id, { delayWake: true })}
            onDblClick={() => {
              cancelPendingWake();
              view.set({ renaming: `tab:${s.id}` });
            }}
            onAuxClick={(e) => {
              if (e.button === 1) void closeTab(s.id);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              view.set({ menu: { x: e.clientX, y: e.clientY, target: { type: 'session', id: s.id } } });
            }}
          >
            <AgentIcon kind={s.kind} />
            <StatusIcon status={status} />
            {renaming ? (
              <InlineRename
                value={s.name}
                onDone={(next) => {
                  view.set({ renaming: null });
                  if (next !== null) void dispatch({ type: 'session/rename', id: s.id, name: next });
                  focusActive();
                }}
              />
            ) : (
              <span class="tab-name">
                {s.mark && <span class="mark">{s.mark}</span>}
                {s.name}
              </span>
            )}
            {s.kind === 'shell' && <ShellMark />}
            <button
              class="tab-close"
              title="Cerrar la pestaña. La sesión sigue en la barra lateral."
              aria-label={`Cerrar la pestaña de ${s.name}`}
              onClick={(e) => {
                e.stopPropagation();
                void closeTab(s.id);
              }}
            >
              <CloseIcon />
            </button>
          </div>
        );
      })}
      </div>
      {project && (
        <button
          class="icon-btn tab-add"
          title={`Nueva sesión (${keysOf('newClaude')})`}
          aria-label="Nueva sesión"
          onClick={() => view.set({ modal: { type: 'newSession', kind: 'claude', projectId: project.id } })}
        >
          <PlusIcon />
        </button>
      )}
      <div class="tab-drag" />
      {project && (
        <div class="view-tools">
          {activeClaude && (
            <button
              class="tool-text"
              data-action="copy-last-message"
              title={`Copiar el último mensaje de Claude en «${activeClaude.name}», con el nombre de la sesión delante (${keysOf('copyLastMessage')})`}
              onClick={() => void copyLastMessage(activeClaude.id)}
            >
              <CopyMessageIcon />
              <span>Copiar respuesta</span>
            </button>
          )}
          <button
            class={`tool-text${state.ui.panes.includes(changesPaneId(project.id)) ? ' on' : ''}`}
            data-action="toggle-changes"
            title={`Ver qué archivos cambiaron en «${project.name}» (${keysOf('toggleChanges')})`}
            aria-pressed={state.ui.panes.includes(changesPaneId(project.id))}
            onClick={() => void toggleChanges(project.id)}
          >
            <DiffIcon />
            <span>Cambios</span>
          </button>
          {activeFound && (
            <button
              class="icon-btn"
              data-action="open-session-folder"
              title={`Abrir la carpeta de «${activeFound.session.name}» en el Explorador\n${activeFound.session.cwd}`}
              aria-label={`Abrir la carpeta de ${activeFound.session.name}`}
              onClick={() => void openSessionFolder(activeFound.session.id)}
            >
              <FolderIcon />
            </button>
          )}
          <button
            class="icon-btn"
            title={`Buscar en la terminal (${keysOf('search')})`}
            aria-label="Buscar en la terminal"
            onClick={() => runCommand('search')}
          >
            <SearchIcon />
          </button>
          {([1, 2, 3, 4] as const).map((count) => (
            <button
              key={count}
              class={`icon-btn${state.ui.layout === count ? ' on' : ''}`}
              title={`Ver ${count === 1 ? '1 terminal' : `${count} terminales`} (${keysOf(`layout${count}`)})`}
              aria-label={`Ver ${count === 1 ? '1 terminal' : `${count} terminales`}`}
              aria-pressed={state.ui.layout === count}
              onClick={() => void dispatch({ type: 'ui/layout', layout: count }).then(focusActive)}
            >
              <LayoutIcon count={count} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SearchBar({ sessionId }: { sessionId: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [missing, setMissing] = useState(false);
  const [results, setResults] = useState<{ index: number; count: number } | null>(null);
  useEffect(() => {
    ref.current?.focus();
    const stop = terminals.listenSearch(sessionId, (index, count) => setResults({ index, count }));
    return () => {
      stop();
      terminals.clearSearch(sessionId);
    };
  }, [sessionId]);
  const close = () => {
    view.set({ searchOpen: false });
    focusActive();
  };
  const run = (next: boolean) => {
    if (!query) return;
    const found = next ? terminals.findNext(sessionId, query) : terminals.findPrevious(sessionId, query);
    setMissing(!found);
  };
  return (
    <div class="searchbar" role="search">
      <input
        ref={ref}
        class={missing && query ? 'missing' : ''}
        value={query}
        placeholder="Buscar en la terminal"
        aria-label="Buscar en la terminal"
        onInput={(e) => {
          const q = e.currentTarget.value;
          setQuery(q);
          if (q) setMissing(!terminals.findNext(sessionId, q));
          else {
            setMissing(false);
            setResults(null);
            terminals.clearSearch(sessionId);
          }
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Enter') run(!e.shiftKey);
          if (e.key === 'Escape') close();
        }}
      />
      {missing && query && <span class="search-none">Sin resultados</span>}
      {!missing && query && results && results.count > 0 && (
        <span class="search-count">{results.index >= 0 ? `${results.index + 1} de ${results.count}${results.count >= 1000 ? '+' : ''}` : `Más de ${results.count}`}</span>
      )}
      <button class="icon-btn" title="Anterior (Shift+Enter)" aria-label="Anterior" onClick={() => run(false)}>↑</button>
      <button class="icon-btn" title="Siguiente (Enter)" aria-label="Siguiente" onClick={() => run(true)}>↓</button>
      <button class="icon-btn" title="Cerrar (Esc)" aria-label="Cerrar búsqueda" onClick={close}>
        <CloseIcon />
      </button>
    </div>
  );
}

function Overlay({ sessionId, name, active }: { sessionId: string; name: string; active: boolean }) {
  const { runtime } = useStore(app);
  const status = statusOf(sessionId);
  const btn = useRef<HTMLButtonElement>(null);
  const message = runtime[sessionId]?.message;
  const blocking = status === 'error' && !!message;
  const record = findSession(app.get().state, sessionId)?.session;
  const note = record ? latestNote(record) : undefined;
  useEffect(() => {
    // Un doble clic en la fila puede estar abriendo el campo de renombrar: no se le quita el foco.
    if (active && (status === 'asleep' || blocking) && !view.get().renaming && !view.get().modal) btn.current?.focus();
  }, [status, sessionId, blocking, active]);

  if (status === 'asleep') {
    return (
      <div class="overlay center">
        <StatusIcon status="asleep" size={28} />
        <p class="overlay-title">{name}</p>
        <p class="overlay-sub">Dormida. No usa memoria hasta que la despiertes.</p>
        <button ref={btn} class="primary" onClick={() => void wakeSession(sessionId).then(focusActive)}>
          Despertar
        </button>
        {note && (
          <div class="overlay-note" data-note={sessionId}>
            <span class="overlay-note-label">Última nota · {noteTime(note.at)}</span>
            <p>{note.text}</p>
            <button class="link" onClick={() => view.set({ modal: { type: 'profile', id: sessionId } })}>
              {record!.notes!.length > 1 ? `Ver las ${record!.notes!.length} notas` : 'Ver el perfil'}
            </button>
          </div>
        )}
      </div>
    );
  }
  // La carpeta ya no existe (por ejemplo, el proyecto se movió): se elige otra y la conversación se conserva.
  const missingCwd = runtime[sessionId]?.missingCwd;
  if (blocking && missingCwd) {
    return (
      <div class="overlay center" role="alert" data-missing-cwd={sessionId}>
        <StatusIcon status="error" size={28} />
        <p class="overlay-title">{name}</p>
        <p class="overlay-sub pre">{`La carpeta de esta sesión ya no existe:\n${missingCwd}`}</p>
        <p class="overlay-hint">La conversación se conserva: se retoma desde la carpeta que elijas.</p>
        <div class="overlay-actions">
          <button ref={btn} class="primary" onClick={() => void fixSessionFolder(sessionId, 'pick')}>
            Elegir dónde está ahora
          </button>
          <button class="secondary" onClick={() => void fixSessionFolder(sessionId, 'project')}>
            Abrirla en la carpeta del proyecto
          </button>
          <button class="secondary" onClick={() => void confirmCloseSession(sessionId)}>
            Cerrar esta sesión
          </button>
        </div>
      </div>
    );
  }
  // No llegó a arrancar: no hay salida que mostrar, y el mensaje dice qué hacer.
  if (blocking) {
    const isClaude = message!.includes('claude');
    return (
      <div class="overlay center" role="alert">
        <StatusIcon status="error" size={28} />
        <p class="overlay-title">{name}</p>
        <p class="overlay-sub pre">{message}</p>
        <div class="overlay-actions">
          {isClaude && (
            <button ref={btn} class="primary" onClick={() => view.set({ modal: { type: 'settings' } })}>
              Abrir Ajustes
            </button>
          )}
          <button
            ref={isClaude ? undefined : btn}
            class={isClaude ? 'secondary' : 'primary'}
            onClick={() =>
              void wakeSession(sessionId).then(() => {
                if (statusOf(sessionId) === 'error') toast('Sigue sin poder arrancar.');
                focusActive();
              })
            }
          >
            Reintentar
          </button>
          {runtime[sessionId]?.unresumable && (
            <button class="secondary" data-fresh-conversation={sessionId} onClick={() => void startFreshConversation(sessionId)}>
              Empezar una conversación nueva
            </button>
          )}
          <button class="secondary" onClick={() => void confirmCloseSession(sessionId)}>
            Cerrar esta sesión
          </button>
        </div>
      </div>
    );
  }
  if (status === 'error' || status === 'exited') {
    const code = runtime[sessionId]?.exitCode;
    return (
      <div class={`overlay banner ${status}`} role="alert">
        <StatusIcon status={status} />
        <span class="banner-text">
          {status === 'error' ? `El proceso terminó con error (código ${code ?? '?'}).` : 'La terminal se cerró.'}
        </span>
        <button class="primary" onClick={() => void wakeSession(sessionId).then(focusActive)}>
          {status === 'error' ? 'Retomar' : 'Abrir de nuevo'}
        </button>
      </div>
    );
  }
  return null;
}

function EmptyProject({ name }: { name: string }) {
  return (
    <div class="overlay center">
      <p class="overlay-title">«{name}» no tiene sesiones</p>
      <p class="overlay-sub">Crea una para empezar a trabajar en esta carpeta.</p>
      <div class="overlay-actions">
        <button class="primary" onClick={() => runCommand('newClaude')}>
          Nueva sesión
        </button>
        <button class="secondary" onClick={() => void createShellQuick()}>
          Nueva PowerShell
        </button>
      </div>
      <p class="overlay-hint">
        <kbd>{keysOf('newClaude')}</kbd>
      </p>
    </div>
  );
}

/** Lo que se puede mostrar en un panel vacío: primero las de este proyecto, sin las que ya se ven. */
function PanePicker({ index }: { index: number }) {
  const { state } = useStore(app);
  const v = useStore(view);
  const current = activeProject();
  const projects = current ? [current, ...state.projects.filter((p) => p.id !== current.id)] : state.projects;
  const available = projects.flatMap((project) =>
    project.sessions
      .filter((s) => !state.ui.panes.includes(s.id) && !v.closing.includes(s.id))
      .map((session) => ({ session, project })),
  );
  const choose = (session: SessionRecord) => {
    void dispatch({ type: 'ui/pane', pane: index, sessionId: session.id }).then(() => selectSession(session.id));
  };
  const moveFocus = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button')];
    const at = items.indexOf(document.activeElement as HTMLElement);
    e.preventDefault();
    items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  return (
    <div class="overlay center picker" onKeyDown={moveFocus}>
      <p class="overlay-title">{available.length ? 'Elige qué mostrar aquí' : 'No hay más sesiones para mostrar'}</p>
      {available.length > 0 && (
        <div class="picker-list">
          {available.map(({ session, project }) => (
            <button key={session.id} class="picker-item" data-pick={session.id} onClick={() => choose(session)}>
              <AgentIcon kind={session.kind} slot />
              <StatusIcon status={displayStatus(session.id)} />
              <span class="picker-name">{session.name}</span>
              {session.kind === 'shell' && <ShellMark />}
              <span class="picker-project">{project.name}</span>
            </button>
          ))}
        </div>
      )}
      <div class="overlay-actions">
        <button
          class="secondary"
          onClick={() => {
            void dispatch({ type: 'ui/activePane', pane: index }).then(() => runCommand('newClaude'));
          }}
        >
          Nueva sesión
        </button>
        {current && !state.ui.panes.includes(changesPaneId(current.id)) && (
          <button class="secondary" data-pick-changes onClick={() => void dispatch({ type: 'ui/pane', pane: index, sessionId: changesPaneId(current.id) }).then(focusActive)}>
            Ver cambios
          </button>
        )}
        {state.ui.panes.length > 1 && (
          <button class="secondary" onClick={() => void dispatch({ type: 'ui/paneRemove', pane: index }).then(focusActive)}>
            Quitar este panel
          </button>
        )}
      </div>
    </div>
  );
}

type DropZone = PaneEdge | 'center';

/** Cerca de un borde es sumar un panel; en el resto, cambiar lo que se muestra. */
function zoneAt(e: DragEvent, el: HTMLElement, canAdd: boolean): DropZone {
  if (!canAdd) return 'center';
  const box = el.getBoundingClientRect();
  const dist: [PaneEdge, number, number][] = [
    ['left', e.clientX - box.left, box.width],
    ['right', box.right - e.clientX, box.width],
    ['top', e.clientY - box.top, box.height],
    ['bottom', box.bottom - e.clientY, box.height],
  ];
  let best: DropZone = 'center';
  let closest = Infinity;
  for (const [edge, d, size] of dist) {
    if (d < Math.min(72, size * 0.25) && d < closest) {
      best = edge;
      closest = d;
    }
  }
  return best;
}

function DropMark({ zone, label, rect }: { zone: DropZone; label: string; rect: PaneRect }) {
  if (zone === 'center') {
    return (
      <div class="drop-mark center" aria-hidden="true">
        <span class="drop-label">{label}</span>
      </div>
    );
  }
  const outer =
    (zone === 'left' && rect.x < 0.001) ||
    (zone === 'top' && rect.y < 0.001) ||
    (zone === 'right' && rect.x + rect.w > 0.999) ||
    (zone === 'bottom' && rect.y + rect.h > 0.999);
  return (
    <div class={`drop-mark edge ${zone}${outer ? ' outer' : ''}`} aria-hidden="true">
      <span class="drop-ghost" />
      <span class="drop-line" />
      <span class="drop-plus">
        <PlusIcon />
      </span>
    </div>
  );
}

interface ZoomProps {
  /** Se ve en su sitio solo si no hay otro agrandado: oculto, su terminal queda estacionada y viva. */
  hidden: boolean;
  /** Este es el panel agrandado. */
  on: boolean;
  /** Cuántos paneles quedan ocultos mientras uno está agrandado. */
  hiddenCount: number;
  toggle(): void;
}

function Pane({ index, content, rect, zoom }: { index: number; content: string | null; rect: PaneRect; zoom: ZoomProps }) {
  const { state, runtime } = useStore(app);
  const sessionId = sessionInPane(content);
  const changesProjectId = changesProjectOf(content);
  const changesProject = changesProjectId ? (state.projects.find((p) => p.id === changesProjectId) ?? null) : null;
  const v = useStore(view);
  const host = useRef<HTMLDivElement>(null);
  const [zone, setZone] = useState<DropZone | null>(null);
  const found = sessionId ? findSession(state, sessionId) : null;
  const session = found?.session ?? null;
  const status = sessionId ? (runtime[sessionId]?.status ?? 'asleep') : 'asleep';
  const hasTerm = !!sessionId && status !== 'asleep' && terminals.has(sessionId);
  const generation = hasTerm && sessionId ? terminals.generationOf(sessionId) : 0;
  const active = state.ui.activePane === index;

  const activeRef = useRef(active);
  activeRef.current = active;

  useLayoutEffect(() => {
    const el = host.current;
    // Oculto por otro agrandado: la terminal se estaciona (sin WebGL) y sigue viva, con su tamaño.
    if (!el || !sessionId || !hasTerm || zoom.hidden) return;
    terminals.attach(sessionId, el);
    const observer = new ResizeObserver(() => {
      terminals.fit(sessionId);
      if (activeRef.current) terminals.setParkingSize(el.clientWidth, el.clientHeight);
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      terminals.detach(sessionId, el);
    };
    // Sin `active`: cambiar de panel no debe desmontar la terminal ni recrear WebGL.
  }, [sessionId, generation, zoom.hidden]);

  // Las sesiones que se crean fuera de pantalla nacen del tamaño del panel.
  useLayoutEffect(() => {
    const el = host.current;
    if (el && active) terminals.setParkingSize(el.clientWidth, el.clientHeight);
  });

  useEffect(() => {
    if (active && sessionId && hasTerm && !view.get().modal && !view.get().renaming) {
      // Sin proceso o con la búsqueda abierta el foco va a otro sitio; si no, directo: la tecla siguiente ya es para esta.
      if (status === 'error' || status === 'exited' || view.get().searchOpen) focusActive();
      else terminals.focus(sessionId);
    }
  }, [active, sessionId, generation]);

  // El panel Cambios siempre lleva cabecera: es donde está su X, también cuando va solo.
  const showHeader = state.ui.layout > 1 || !!changesProject;
  const candidate = activeProject();
  const emptyProject = active && candidate && candidate.sessions.length === 0 ? candidate : null;

  // Si el arrastre acaba fuera de la ventana o con Esc, no llega ningún drop.
  useEffect(() => {
    if (!zone) return;
    const clear = () => setZone(null);
    window.addEventListener('dragend', clear);
    return () => window.removeEventListener('dragend', clear);
  }, [zone]);

  const title = session?.name ?? (changesProject ? 'Cambios' : null);

  const trackDrag = (e: DragEvent) => {
    const dragged = draggedPaneContent();
    // Soltar algo sobre sí mismo no cambiaría nada.
    if (!dragged || dragged === content) return;
    e.preventDefault();
    // Sumar necesita un sitio libre; mover una que ya se ve no agrega ninguno.
    const canAdd = !!title && (state.ui.panes.includes(dragged) || state.ui.panes.length < MAX_PANES);
    setZone(zoneAt(e, e.currentTarget as HTMLElement, canAdd));
  };

  // Con otro panel a la vista, este no tiene qué agrandar: hace falta que haya algo que mostrar.
  const zoomControls = state.ui.panes.length > 1 && (session || changesProject) && (
    <>
      {zoom.on && (
        <span class="pane-hidden-count" data-zoom-note title="Siguen vivos: se ven al devolver el panel a su lugar.">
          {zoom.hiddenCount === 1 ? '1 panel oculto' : `${zoom.hiddenCount} paneles ocultos`}
        </span>
      )}
      <button
        class={`icon-btn pane-zoom${zoom.on ? ' on' : ''}`}
        data-action="zoom-pane"
        title={zoom.on ? 'Devolver el panel a su lugar' : 'Agrandar este panel a toda la ventana un momento'}
        aria-label={zoom.on ? 'Devolver el panel a su lugar' : 'Agrandar este panel'}
        aria-pressed={zoom.on}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={zoom.toggle}
      >
        <ZoomIcon on={zoom.on} />
      </button>
    </>
  );

  const draggedId = zone ? draggedPaneContent() : null;
  const draggedShown = !!draggedId && state.ui.panes.includes(draggedId);
  const dropLabel = !title
    ? 'Mostrar aquí'
    : draggedShown
      ? `Intercambiar con «${title}»`
      : state.ui.panes.length >= MAX_PANES
        ? `Reemplazar «${title}». Ya hay ${MAX_PANES} paneles`
        : `Reemplazar «${title}»`;

  return (
    <div
      class={`pane${active && showHeader ? ' active' : ''}${zone ? ' drop-target' : ''}`}
      data-pane={index}
      style={{
        ...(zoom.hidden ? { display: 'none' } : {}),
        left: `${rect.x * 100}%`,
        top: `${rect.y * 100}%`,
        // El hueco de 1 px deja ver la línea que separa los paneles.
        width: rect.x + rect.w < 0.999 ? `calc(${rect.w * 100}% - 1px)` : `${rect.w * 100}%`,
        height: rect.y + rect.h < 0.999 ? `calc(${rect.h * 100}% - 1px)` : `${rect.h * 100}%`,
      }}
      onMouseDown={() => {
        if (!active) void dispatch({ type: 'ui/activePane', pane: index });
      }}
      onDragEnter={trackDrag}
      onDragOver={trackDrag}
      onDragLeave={(e) => {
        // Pasar sobre un hijo del panel también avisa, y `relatedTarget` puede venir vacío: manda la posición.
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX <= box.left || e.clientX >= box.right || e.clientY <= box.top || e.clientY >= box.bottom) setZone(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        const dragged = draggedPaneContent();
        const where = zone;
        setZone(null);
        if (!dragged || !where) return;
        const done = where === 'center' ? dispatch({ type: 'ui/pane', pane: index, sessionId: dragged }) : dispatch({ type: 'ui/paneInsert', pane: index, edge: where, sessionId: dragged });
        // Un panel Cambios no se despierta: basta con dejarlo donde se soltó.
        void done.then(() => (sessionInPane(dragged) ? selectSession(dragged) : focusActive()));
      }}
    >
      {zone && <DropMark zone={zone} label={dropLabel} rect={rect} />}
      {showHeader && (
        <div
          class="pane-head"
          draggable={!!session || !!changesProject}
          // Doble clic en la cabecera = el botón de agrandar (decisión del dueño, #13). Uno que viene de un botón es de ese botón:
          // si no, sus dos clics y este cambio dejarían el panel en el estado contrario.
          onDblClick={(e) => {
            if (!zoomControls || (e.target as Element).closest('button')) return;
            zoom.toggle();
          }}
          onDragStart={(e) => {
            if (session) startDraggingSession(e, session);
            else if (content && changesProject) startDraggingPane(e, content, 'Cambios');
          }}
          onDragEnd={endDragging}
        >
          {session ? (
            <>
              <AgentIcon kind={session.kind} size={13} />
              <StatusIcon status={displayStatus(session.id)} size={14} />
              <span class="pane-name">{session.name}</span>
              <span class="pane-project">{found?.project.name}</span>
              {zoomControls}
              <button
                class="icon-btn pane-close"
                title="Quitar de la vista. La sesión sigue abierta en la barra lateral."
                aria-label={`Quitar ${session.name} de la vista`}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => void dispatch({ type: 'ui/paneRemove', pane: index }).then(focusActive)}
              >
                <CloseIcon />
              </button>
            </>
          ) : changesProject ? (
            <>
              <DiffIcon />
              <span class="pane-name">Cambios</span>
              <span class="pane-project">{changesProject.name}</span>
              {zoomControls}
              <button
                class="icon-btn pane-close"
                title="Quitar el panel de cambios"
                aria-label="Quitar el panel de cambios"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => void dispatch({ type: 'ui/paneRemove', pane: index }).then(focusActive)}
              >
                <CloseIcon />
              </button>
            </>
          ) : (
            <span class="pane-name muted">Panel vacío</span>
          )}
        </div>
      )}
      <div class="pane-body">
        <div ref={host} class="term-slot" />
        {session && <Overlay sessionId={session.id} name={session.name} active={active} />}
        {changesProject && <ChangesPanel key={changesProject.id} project={changesProject} />}
        {!session && !changesProject && state.projects.length > 0 && (emptyProject ? (
          <EmptyProject name={emptyProject.name} />
        ) : (
          <PanePicker index={index} />
        ))}
        {active && v.searchOpen && sessionId && hasTerm && <SearchBar key={sessionId} sessionId={sessionId} />}
      </div>
    </div>
  );
}

function EmptyApp() {
  return (
    <div class="empty">
      <h1>Abre la carpeta de un proyecto</h1>
      <p>Cada proyecto agrupa sus sesiones de Claude Code y sus terminales.</p>
      <button class="primary" onClick={() => void newProjectFlow()}>
        Abrir carpeta
      </button>
      <p class="empty-hint">
        <kbd>{keysOf('newProject')}</kbd>
      </p>
    </div>
  );
}

export function Workspace() {
  const { state } = useStore(app);
  const { ui } = state;
  const box = useRef<HTMLDivElement>(null);
  // Mientras se arrastra un divisor manda esto; se guarda al soltar.
  const [preview, setPreview] = useState<PaneNode | null>(null);
  // Agrandar un panel es solo de esta vista: no pasa por el store ni se guarda.
  const [zoom, setZoom] = useState<PaneZoom | null>(null);
  const projectId = activeProject()?.id ?? null;
  const zoomed = zoomedPane(zoom, ui, projectId);
  // Cerrar la sesión, cambiar de panel o de proyecto, o tocar el reparto: vuelve a su lugar.
  useEffect(() => {
    if (zoom && zoomed === null) setZoom(null);
  });
  if (state.projects.length === 0) return <EmptyApp />;
  const tree = preview ?? ui.tree ?? presetTree(ui.panes.length);
  const rects = zoomRects(paneRects(tree), zoomed);
  const toggleZoom = (index: number) => {
    if (zoomed !== null) {
      setZoom(null);
      focusActive();
      return;
    }
    // Agrandar uno que no es el activo lo activa antes.
    void dispatch({ type: 'ui/activePane', pane: index }).then(() => {
      setZoom(startZoom(app.get().state.ui, projectId));
      focusActive();
    });
  };
  const save = (next: PaneNode) => {
    void dispatch({ type: 'ui/tree', tree: next }).finally(() => {
      setPreview(null);
      focusActive();
    });
  };
  const startDrag = (e: PointerEvent, d: PaneDivider) => {
    const el = e.currentTarget as HTMLElement;
    const area = box.current;
    if (!area) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    let latest = tree;
    const move = (ev: PointerEvent) => {
      const r = area.getBoundingClientRect();
      const pos = d.dir === 'row' ? (ev.clientX - r.left) / r.width : (ev.clientY - r.top) / r.height;
      latest = moveDivider(tree, d, pos);
      setPreview(latest);
    };
    const up = () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      save(latest);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };
  return (
    <div ref={box} class={`panes layout-${ui.layout}${zoomed !== null ? ' zoomed' : ''}`}>
      {ui.panes.map((content, i) => (
        <Pane
          key={i}
          index={i}
          content={content}
          rect={rects[i] ?? { x: 0, y: 0, w: 1, h: 1 }}
          zoom={{ hidden: zoomed !== null && zoomed !== i, on: zoomed === i, hiddenCount: ui.panes.length - 1, toggle: () => toggleZoom(i) }}
        />
      ))}
      {(zoomed === null ? paneDividers(tree) : []).map((d) => (
        <div
          key={`${d.path.join('.')}:${d.index}`}
          class={`pane-divider ${d.dir === 'row' ? 'along-x' : 'along-y'}`}
          title="Arrastra para cambiar el tamaño. Doble clic: partes iguales."
          style={
            d.dir === 'row'
              ? { left: `${d.x * 100}%`, top: `${d.y * 100}%`, height: `${d.length * 100}%` }
              : { left: `${d.x * 100}%`, top: `${d.y * 100}%`, width: `${d.length * 100}%` }
          }
          onPointerDown={(e) => startDrag(e, d)}
          onDblClick={() => save(resetDivider(tree, d.path))}
        />
      ))}
    </div>
  );
}

