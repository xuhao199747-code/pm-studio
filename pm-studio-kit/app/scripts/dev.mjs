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
console.log('  PM Studio 后台评审服务')
console.log(`  项目根    ${context.projectRoot}`)
console.log(`  目标项目  ${context.target}`)
console.log(`  后台地址  http://127.0.0.1:${context.port}/（不要给用户）`)
console.log('')
console.log(`  唯一交付地址是项目 dev 地址：${context.target}`)
console.log('  项目里注入 pm-launcher.js 后，右下角才会出现「评」；本服务只做后台。')
console.log('')
