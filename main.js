const { app, BrowserWindow, ipcMain } = require('electron')
const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')

let win

app.whenReady().then(() => {
  win = new BrowserWindow({
    width: 720,
    height: 580,
    frame: false,
    transparent: false,
    backgroundColor: '#0a0a0a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  win.loadFile('index.html')
})

app.on('window-all-closed', () => app.quit())

ipcMain.on('minimize', () => win.minimize())
ipcMain.on('close', () => app.quit())

// Collect all MP3 files recursively
function collectMp3s(filePaths) {
  const results = []
  for (const p of filePaths) {
    try {
      const stat = fs.statSync(p)
      if (stat.isDirectory()) {
        const entries = fs.readdirSync(p)
        for (const e of entries) {
          results.push(...collectMp3s([path.join(p, e)]))
        }
      } else if (p.toLowerCase().endsWith('.mp3')) {
        results.push(p)
      }
    } catch(e) {}
  }
  return results
}

ipcMain.on('convert-files', (event, filePaths) => {
  const mp3s = collectMp3s(filePaths)
  event.reply('files-found', mp3s.length)

  let done = 0
  let errors = 0

  if (mp3s.length === 0) {
    event.reply('all-done', { done: 0, errors: 0 })
    return
  }

  for (const mp3Path of mp3s) {
    const dir = path.dirname(mp3Path)
    const base = path.basename(mp3Path, '.mp3')
    const wavPath = path.join(dir, base + '.wav')

    event.reply('file-start', { name: base + '.mp3', total: mp3s.length })

    // ffmpeg: convert mp3 → wav (PCM 16-bit 44.1kHz stereo — full quality WAV)
    const ffmpeg = spawn('ffmpeg', [
      '-y', '-i', mp3Path,
      '-acodec', 'pcm_s16le',
      '-ar', '44100',
      '-ac', '2',
      wavPath
    ])

    let stderr = ''
    ffmpeg.stderr.on('data', d => { stderr += d.toString() })

    ffmpeg.on('close', code => {
      if (code === 0) {
        // Delete the original .mp3
        try { fs.unlinkSync(mp3Path) } catch(e) {}
        done++
        event.reply('file-done', { name: base + '.wav', status: 'ok', done, total: mp3s.length })
      } else {
        errors++
        done++
        event.reply('file-done', { name: base + '.mp3', status: 'error', done, total: mp3s.length })
      }
      if (done === mp3s.length) {
        event.reply('all-done', { done: done - errors, errors })
      }
    })
  }
})
