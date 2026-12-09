import fs from 'node:fs'
import path from 'node:path'

const CONFIG_NAME = 'config.json'

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return null
  }
}

export function findConfigPath(appRoot, env = process.env) {
  if (env.PM_CONFIG) {
    const explicit = path.resolve(env.PM_CONFIG)
    if (fs.existsSync(explicit)) return explicit
  }
  const candidates = [
    path.join(appRoot, CONFIG_NAME),
    path.join(appRoot, '..', CONFIG_NAME),
    path.join(appRoot, '..', '.pm-studio', CONFIG_NAME),
    path.join(appRoot, '..', '..', '.pm-studio', CONFIG_NAME)
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return path.resolve(candidate)
  }
  return ''
}

function resolveProjectRoot(configPath, config, appRoot, env) {
  if (env.PM_PROJECT_ROOT) {
    return path.resolve(env.PM_PROJECT_ROOT)
  }
  if (config && typeof config.projectRoot === 'string' && config.projectRoot) {
    if (path.isAbsolute(config.projectRoot)) return config.projectRoot
    const base = configPath ? path.dirname(configPath) : appRoot
    return path.resolve(base, config.projectRoot)
  }
  if (configPath && path.basename(path.dirname(configPath)) === '.pm-studio') {
    return path.resolve(path.dirname(configPath), '..')
  }
  return path.resolve(appRoot, '..')
}

export function resolveProjectContext(appRoot, env = process.env) {
  const configPath = findConfigPath(appRoot, env)
  const config = configPath ? readJson(configPath) || {} : {}
  const projectRoot = resolveProjectRoot(configPath, config, appRoot, env)
  const configDir = configPath ? path.dirname(configPath) : appRoot
  const target =
    env.PM_TARGET ||
    (typeof config.target === 'string' && config.target.trim()
      ? config.target.trim()
      : 'http://127.0.0.1:5173')
  const port = Number(
    env.PM_PORT || config.port || 5174
  ) || 5174
  const feature = env.PM_FEATURE || config.feature || ''
  return {
    appRoot,
    configPath,
    configDir,
    config,
    projectRoot,
    pmDir: path.join(projectRoot, '.pm'),
    target,
    port,
    feature,
    readonly: env.PM_READONLY === '1'
  }
}
