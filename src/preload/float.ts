import { contextBridge, ipcRenderer } from 'electron';

/** Lo mínimo para la ventanita del uso: leerlo, minimizar, desanclar y decir cuánto mide. */
contextBridge.exposeInMainWorld('hiloFloat', {
  get: () => ipcRenderer.invoke('float:get'),
  onState: (cb: (state: unknown) => void) => {
    const fn = (_event: unknown, state: unknown) => cb(state);
    ipcRenderer.on('float:state', fn);
    return () => ipcRenderer.removeListener('float:state', fn);
  },
  change: (model: string, patch: unknown) => ipcRenderer.send('float:change', model, patch),
  size: (height: number) => ipcRenderer.send('float:size', height),
});
