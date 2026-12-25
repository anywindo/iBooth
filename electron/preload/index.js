import { contextBridge, ipcRenderer } from 'electron';

const localPortArg = process.argv.find(arg => arg.startsWith('--local-server-port='));
const localPort = localPortArg ? parseInt(localPortArg.split('=')[1], 10) : 0;

contextBridge.exposeInMainWorld('electronAPI', {
  localServerPort: localPort,
  platform: {
    isElectron: true,
    platform: process.platform // 'darwin' or 'win32'
  },
  templates: {
    list: () => ipcRenderer.invoke('templates:list'),
    save: (template) => ipcRenderer.invoke('templates:save', template),
    delete: (id) => ipcRenderer.invoke('templates:delete', id),
    importFrame: () => ipcRenderer.invoke('templates:importFrame'),
    getPendingSync: () => ipcRenderer.invoke('templates:getPendingSync'),
    syncManaged: (payload) => ipcRenderer.invoke('templates:syncManaged', payload)
  },
  print: {
    printImage: (options) => ipcRenderer.invoke('print', options),
    convertToCmyk: (dataUrl) => ipcRenderer.invoke('image:convertToCmyk', dataUrl),
    getPrinters: () => ipcRenderer.invoke('print:getPrinters'),
    getPrinterOptions: (deviceName) => ipcRenderer.invoke('print:getOptions', deviceName)
  },
  sync: {
    getState: () => ipcRenderer.invoke('sync:getState'),
    saveState: (state) => ipcRenderer.invoke('sync:saveState', state)
  },
  kiosk: {
    set: (enabled) => ipcRenderer.invoke('kiosk:set', enabled),
    get: () => ipcRenderer.invoke('kiosk:get'),
    setAlwaysOnTop: (alwaysOnTop) => ipcRenderer.invoke('kiosk:setAlwaysOnTop', alwaysOnTop),
    getState: () => ipcRenderer.invoke('kiosk:getState'),
    saveState: (partial) => ipcRenderer.invoke('kiosk:saveState', partial),
    incrementPrintCount: (copies) => ipcRenderer.invoke('kiosk:incrementPrintCount', copies),
    getAuthItem: (key) => ipcRenderer.invoke('kiosk:getAuthItem', key),
    setAuthItem: (key, value) => ipcRenderer.invoke('kiosk:setAuthItem', { key, value }),
    removeAuthItem: (key) => ipcRenderer.invoke('kiosk:removeAuthItem', key),
    apiRequest: (payload) => ipcRenderer.invoke('kiosk:apiRequest', payload),
    reload: () => ipcRenderer.invoke('kiosk:reload'),
    restart: () => ipcRenderer.invoke('kiosk:restart'),
    getSystemTelemetry: () => ipcRenderer.invoke('kiosk:getSystemTelemetry')
  },
  media: {
    isFfmpegAvailable: () => ipcRenderer.invoke('media:isFfmpegAvailable'),
    encodeLiveStripMp4: (payload) => ipcRenderer.invoke('media:encodeLiveStripMp4', payload),
    encodeLoopGif: (payload) => ipcRenderer.invoke('media:encodeLoopGif', payload),
    uploadPresigned: (payload) => ipcRenderer.invoke('media:uploadPresigned', payload)
  },
  auth: {
    openExternal: (url) => ipcRenderer.invoke('auth:openExternal', url),
    prepareOAuthCallback: () => ipcRenderer.invoke('auth:prepareOAuthCallback'),
    onCallback: (callback) => {
      const handler = (_, payload) => callback(payload);
      ipcRenderer.on('auth:callback', handler);
      return () => ipcRenderer.off('auth:callback', handler);
    }
  },
  updater: {
    getState: () => ipcRenderer.invoke('updater:getState'),
    check: () => ipcRenderer.invoke('updater:check'),
    openRelease: () => ipcRenderer.invoke('updater:openRelease'),
    onUpdateAvailable: (callback) => {
      const handler = (_, info) => callback(info);
      ipcRenderer.on('update-available', handler);
      return () => ipcRenderer.off('update-available', handler);
    }
  },
  editor: {
    setMenu: (isEditor) => ipcRenderer.invoke('editor:setMenu', isEditor),
    onAction: (callback) => {
      const handler = (_, action) => callback(action);
      ipcRenderer.on('editor:action', handler);
      return () => ipcRenderer.off('editor:action', handler);
    }
  }
});
