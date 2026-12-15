const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('buddy', {
  getState: () => ipcRenderer.invoke('buddy:state'),
  save: value => ipcRenderer.invoke('buddy:save', value),
  command: (name, value) => ipcRenderer.invoke('buddy:command', name, value),
  move: (x, y) => ipcRenderer.send('buddy:move', { x, y }),
  hit: inside => ipcRenderer.send('buddy:hit', !!inside),
  onState: callback => { const fn = (_, value) => callback(value); ipcRenderer.on('buddy:state', fn); return () => ipcRenderer.removeListener('buddy:state', fn); },
  onAnimation: callback => { const fn = (_, value) => callback(value); ipcRenderer.on('buddy:animation', fn); return () => ipcRenderer.removeListener('buddy:animation', fn); }
});
