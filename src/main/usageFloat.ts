import { BrowserWindow, ipcMain, screen, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import { isUsageModel, usagePanel, type FloatState } from '../shared/usagePanel';
import type { Store } from './store';
import { APP_ORIGIN, hardenWebContents } from './security';

const WIDTH = 240;

export interface UsageFloatDeps {
  store: Store;
  data: () => Pick<FloatState, 'claude' | 'codex'>;
  /** En pruebas no se le roba el foco al usuario. */
  quiet: boolean;
}

/**
 * La ventanita siempre encima con los medidores anclados. Existe mientras haya alguno anclado y el medidor
 * esté encendido; se cierra con Hilo.
 */
export class UsageFloat {
  private win: BrowserWindow | null = null;

  constructor(private readonly deps: UsageFloatDeps) {
    const mine = (event: IpcMainEvent | IpcMainInvokeEvent) =>
      !!this.win && event.sender === this.win.webContents && event.senderFrame === this.win.webContents.mainFrame && event.senderFrame.url.startsWith(`${APP_ORIGIN}/`);
    ipcMain.handle('float:get', (event) => {
      if (!mine(event)) throw new Error('remitente no autorizado');
      return this.state();
    });
    ipcMain.on('float:change', (event, model: unknown, patch: unknown) => {
      if (!mine(event) || !isUsageModel(model)) return;
      const p = (patch && typeof patch === 'object' ? patch : {}) as { pinned?: unknown; mini?: unknown };
      deps.store.dispatch({
        type: 'ui/usage',
        model,
        ...(typeof p.pinned === 'boolean' ? { pinned: p.pinned } : {}),
        ...(typeof p.mini === 'boolean' ? { mini: p.mini } : {}),
      });
    });
    ipcMain.on('float:size', (event, height: unknown) => {
      if (!mine(event) || typeof height !== 'number' || !Number.isFinite(height)) return;
      this.win!.setContentSize(WIDTH, Math.max(24, Math.min(400, Math.ceil(height))));
    });
  }

  private state(): FloatState {
    const state = this.deps.store.get();
    return { theme: state.settings.theme, panel: usagePanel(state.ui.usagePanel), ...this.deps.data() };
  }

  /** Crea, cierra o refresca la ventanita según lo que haya anclado. */
  sync(): void {
    const { settings, ui } = this.deps.store.get();
    const { pinned } = usagePanel(ui.usagePanel);
    if (!settings.usageMeter || !settings.codexBeta || (!pinned.claude && !pinned.codex)) {
      this.destroy();
      return;
    }
    if (!this.win) this.create();
    else this.win.webContents.send('float:state', this.state());
  }

  destroy(): void {
    const win = this.win;
    this.win = null;
    // destroy() no emite 'close': así no se confunde con que la cierre la persona.
    if (win && !win.isDestroyed()) win.destroy();
  }

  private position(): { x: number; y: number } {
    const saved = usagePanel(this.deps.store.get().ui.usagePanel).pos;
    const visible = saved && screen.getAllDisplays().some(({ workArea: a }) => saved.x >= a.x && saved.x < a.x + a.width - 40 && saved.y >= a.y && saved.y < a.y + a.height - 24);
    if (saved && visible) return saved;
    const area = screen.getPrimaryDisplay().workArea;
    return { x: area.x + area.width - WIDTH - 16, y: area.y + 48 };
  }

  private create(): void {
    const dark = this.deps.store.get().settings.theme === 'dark';
    const win = new BrowserWindow({
      ...this.position(),
      width: WIDTH,
      height: 90,
      useContentSize: true,
      show: false,
      frame: false,
      resizable: false,
      maximizable: false,
      minimizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      title: 'Uso del plan',
      backgroundColor: dark ? '#16171a' : '#ececee',
      webPreferences: {
        preload: join(__dirname, '..', 'preload', 'float.js'),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
        webviewTag: false,
        spellcheck: false,
      },
    });
    this.win = win;
    win.setAlwaysOnTop(true, 'floating');
    hardenWebContents(win.webContents);
    win.once('ready-to-show', () => (this.deps.quiet ? win.showInactive() : win.show()));
    win.on('moved', () => {
      const [x, y] = win.getPosition();
      this.deps.store.dispatch({ type: 'ui/usagePos', x: x!, y: y! });
    });
    // Alt+F4 sobre la ventanita: los medidores vuelven a la barra.
    win.on('close', () => {
      this.win = null;
      for (const model of ['claude', 'codex'] as const) this.deps.store.dispatch({ type: 'ui/usage', model, pinned: false });
    });
    void win.loadURL(`${APP_ORIGIN}/float.html`);
  }
}
