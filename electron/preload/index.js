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
    importFrame: () => ipcRenderer.invoke('templates:importFrame')
  },
  print: {
    printImage: (options) => ipcRenderer.invoke('print', options),
    convertToCmyk: (dataUrl) => ipcRenderer.invoke('image:convertToCmyk', dataUrl),
    getPrinters: () => ipcRenderer.invoke('print:getPrinters'),
    getPrinterOptions: (deviceName) => ipcRenderer.invoke('print:getOptions', deviceName),
    getCount: () => ipcRenderer.invoke('print:getCount'),
    resetCount: () => ipcRenderer.invoke('print:resetCount')
  },
  sync: {
    getState: () => ipcRenderer.invoke('sync:getState'),
    saveState: (state) => ipcRenderer.invoke('sync:saveState', state)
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
    getItem: (key) => ipcRenderer.invoke('auth:getItem', key),
    setItem: (key, value) => ipcRenderer.invoke('auth:setItem', { key, value }),
    removeItem: (key) => ipcRenderer.invoke('auth:removeItem', key),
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
