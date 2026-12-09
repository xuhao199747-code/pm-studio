export interface ProjectContext {
  appRoot: string
  configPath: string
  configDir: string
  config: Record<string, unknown>
  projectRoot: string
  pmDir: string
  target: string
  port: number
  feature: string
  readonly: boolean
}

export function findConfigPath(
  appRoot: string,
  env?: NodeJS.ProcessEnv
): string

export function resolveProjectContext(
  appRoot: string,
  env?: NodeJS.ProcessEnv
): ProjectContext
