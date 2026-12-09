import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { resolveProjectContext } from './project-config.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const appRoot = path.resolve(here, '..')
const context = resolveProjectContext(appRoot)
const viteBin = path.join(appRoot, 'node_modules', '.bin', 'vite')

if (!fs.existsSync(viteBin)) {
  console.error('缺少依赖：先在 app 目录执行 npm install。')
  process.exit(1)
}

if (!fs.existsSync(context.pmDir)) {
  console.warn(`[dev] ${context.projectRoot} 下没有 .pm/，评审壳会显示空目录。`)
}

const child = spawn(
  viteBin,
  ['--host', '127.0.0.1', '--port', String(context.port), '--strictPort'],
  {
    stdio: 'inherit',
    cwd: appRoot,
    env: { ...process.env, PM_PROJECT_ROOT: context.projectRoot }
  }
)

function stop() {
  if (!child.killed) child.kill('SIGTERM')
  process.exit(0)
}

process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.on('SIGHUP', stop)
child.on('exit', (code) => process.exit(code || 0))

console.log('')
console.log('  PM Studio 评审壳')
console.log(`  项目根    ${context.projectRoot}`)
console.log(`  目标项目  ${context.target}`)
console.log(`  评审入口  http://127.0.0.1:${context.port}/`)
console.log('')
console.log('  先启动目标项目的 dev server，再打开「评审入口」。')
console.log('  打开目标地址本身不会出现「评」，必须走评审入口。')
console.log('')
