import { spawn } from 'node:child_process'
import path from 'node:path'

const children = []

function run(command, args, name, cwd) {
  const child = spawn(command, args, { stdio: 'inherit', cwd })
  children.push({ child, name })
  child.on('exit', (code) => {
    if (code && code !== 0) {
      console.error(`[dev] ${name} 退出，code=${code}`)
    }
    stopAll()
  })
}

function stopAll() {
  for (const { child } of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  process.exit(0)
}

process.on('SIGINT', stopAll)
process.on('SIGTERM', stopAll)
process.on('SIGHUP', stopAll)

run(
  path.resolve('node_modules/.bin/vite'),
  [],
  'fixture',
  path.resolve('fixtures/demo-react')
)
run(path.resolve('node_modules/.bin/vite'), [], 'vite')

console.log('')
console.log('  假项目  http://127.0.0.1:5179/tickets   ← 打开这个，点右下角「评」')
console.log('  评审壳  http://127.0.0.1:5174/__pm/     （一般不用直接打开）')
console.log('')
