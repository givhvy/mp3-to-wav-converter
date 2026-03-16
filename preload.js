const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('api', {
  convertFiles: (paths) => ipcRenderer.send('convert-files', paths),
  onFilesFound: (cb) => ipcRenderer.on('files-found', (_, n) => cb(n)),
  onFileStart: (cb) => ipcRenderer.on('file-start', (_, d) => cb(d)),
  onFileDone: (cb) => ipcRenderer.on('file-done', (_, d) => cb(d)),
  onAllDone: (cb) => ipcRenderer.on('all-done', (_, d) => cb(d)),
  minimize: () => ipcRenderer.send('minimize'),
  close: () => ipcRenderer.send('close'),
})
