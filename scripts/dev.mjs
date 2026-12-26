import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'

const procs = [
  { name: 'server', cwd: path.join(root, 'server'), color: '\x1b[36m' },
  { name: 'client', cwd: path.join(root, 'client'), color: '\x1b[35m' },
]

const children = []
let shuttingDown = false

function prefixLines(name, color, stream, target) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop()
    for (const line of lines) {
      target.write(`${color}[${name}]\x1b[0m ${line}\n`)
    }
  })
  stream.on('end', () => {
    if (buffer) target.write(`${color}[${name}]\x1b[0m ${buffer}\n`)
  })
}

function shutdown(code = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (child.exitCode !== null) continue
    if (isWin) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      child.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), 300)
}

for (const { name, cwd, color } of procs) {
  // Di Windows, spawn .cmd butuh shell=true (memicu warning). Jalankan npm-cli.js
  // langsung lewat node agar aman dan pohon proses mudah dihentikan.
  const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
  const command = isWin ? process.execPath : 'npm'
  const args = isWin ? [npmCli, 'run', 'dev'] : ['run', 'dev']

  const child = spawn(command, args, {
    cwd,
    shell: false,
    env: { ...process.env, FORCE_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  children.push(child)
  prefixLines(name, color, child.stdout, process.stdout)
  prefixLines(name, color, child.stderr, process.stderr)
  child.on('exit', (code) => {
    if (!shuttingDown) {
      console.log(`${color}[${name}]\x1b[0m berhenti dengan kode ${code}`)
    }
  })
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
