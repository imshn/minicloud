// ─── Domain Types (match backend project-service.ts mappers exactly) ──────────

export type ProjectStatus = "active" | "paused" | "failed"
export type DeploymentStatus = "queued" | "building" | "deploying" | "live" | "archived" | "failed" | "cancelled"
export type DeploymentEnvironment = "production" | "preview"
export type TriggerType = "git_push" | "pr" | "manual" | "rollback" | "api"
export type SslStatus = "pending" | "active" | "failed"
export type EnvScope = "all" | "production" | "preview"
export type BuildRuntimeMode = "auto" | "node20" | "node22" | "custom"
export type RepositoryRuntime = "node" | "python" | "static"
export type RepositoryDockerfileSource = "repository" | "generated"
export type RepositoryPackageManager = "npm" | "yarn" | "pnpm" | "bun" | null
export type ResourceType =
  | "postgresql"
  | "mysql"
  | "redis"
  | "mongodb"
  | "elasticsearch"
  | "kafka"
  | "rabbitmq"
  | "minio"

export interface AuthUser {
  id: string
  email: string
  name: string
  workspaceId?: string
  workspaceName?: string
}

export interface Project {
  id: string
  name: string
  slug: string
  framework: string
  sourceType: "github" | "docker"
  githubRepoName?: string
  dockerImage?: string
  status: ProjectStatus
  assignedUrl: string
  customDomain?: string
  productionBranch: string
  region: string
  isFavorite: boolean
  autoRedeploy: boolean
  createdAt: string
  updatedAt: string
}

export interface ProjectDetail extends Project {
  deployments: Deployment[]
  envVars: EnvVar[]
  domains: Domain[]
  scalingRules: ScalingRule | Record<string, never>
  managedResources: ManagedResource[]
  buildRuntime: BuildRuntime
}

export interface BuildRuntime {
  supported: boolean
  mode: BuildRuntimeMode
  nodeVersion?: string
}

export interface Deployment {
  id: string
  projectId: string
  environment: DeploymentEnvironment
  status: DeploymentStatus
  triggerType: TriggerType
  branch: string
  commitSha: string
  commitMessage: string
  commitAuthor: string
  buildDuration?: number
  deployDuration?: number
  startedAt?: string
  finishedAt?: string
  createdAt: string
}

export interface DeploymentLog {
  id: string
  deploymentId?: string
  level: "info" | "warn" | "error" | "debug"
  source: "build" | "runtime" | "platform"
  message: string
  timestamp: string
}

export interface Domain {
  id: string
  hostname: string
  environment: DeploymentEnvironment
  sslStatus: SslStatus
  isPrimary: boolean
  createdAt?: string
}

export interface EnvVar {
  id: string
  key: string
  value: string
  isSecret: boolean
  environment: EnvScope
  updatedAt?: string
}

export interface ScalingRule {
  serviceId: string
  desiredReplicas: number
  minReplicas: number
  maxReplicas: number
  cpuMillicores: number
  memoryMb: number
  autoscaleEnabled: boolean
}

export interface ManagedResource {
  id: string
  workspaceId: string
  projectId?: string
  type: ResourceType
  name: string
  plan: "shared" | "dedicated"
  status: "provisioning" | "running" | "stopped" | "error"
  region: string
  connectionString?: string
  internalDns?: string
  createdAt: string
}

export interface GitHubRepo {
  id: number
  name: string
  fullName: string
  private: boolean
  defaultBranch: string
  pushedAt: string
  language?: string
}

export interface GitHubRepoLatestCommit {
  sha: string
  message: string
  author: string
  date: string
  branch: string
}

export interface RepositoryTreeEntry {
  path: string
  type: "file" | "dir"
  size: number
}

export interface GitHubRepoInsights {
  connected: boolean
  repoFullName: string
  defaultBranch: string
  branches: string[]
  language?: string
  detectedFramework: string
  detectedRuntime: RepositoryRuntime
  detectedVersion: string
  packageManager: RepositoryPackageManager
  dockerfileSource: RepositoryDockerfileSource
  dockerfile: string
  rootDirectory: string
  installCommand?: string | null
  buildCommand?: string | null
  startCommand?: string | null
  exposedPort: number
  warnings: string[]
  buildContextBytes: number
  rootCandidates: string[]
  repositoryTree: RepositoryTreeEntry[]
  latestCommit: GitHubRepoLatestCommit | null
}

export interface RepositoryBuildConfigPreview {
  runtime: RepositoryRuntime
  framework: string
  version: string
  packageManager: RepositoryPackageManager
  dockerfileSource: RepositoryDockerfileSource
  dockerfile: string
  rootDirectory: string
  installCommand: string | null
  buildCommand: string | null
  startCommand: string | null
  exposedPort: number
  warnings: string[]
}

export interface ProjectBuildOverrides {
  framework?: string
  buildCommand?: string
  startCommand?: string
  port?: number
}

export interface ProjectRepositorySettings {
  rootDirectory: string
  buildConfig: RepositoryBuildConfigPreview | null
  source: {
    id?: number
    name?: string
    branch?: string
  } | null
  rootCandidates: string[]
  buildContextBytes: number
  repositoryTree: RepositoryTreeEntry[]
  overrides: ProjectBuildOverrides
}

export interface ProjectRepositoryTerminalResult {
  cwd: string
  output: string
}

export interface EnvImportResult {
  imported: number
  created: number
  updated: number
  environment: EnvScope
}

// ─── Request Input Types ──────────────────────────────────────────────────────

export interface CreateProjectInput {
  workspaceId: string
  name: string
  slug?: string
  region?: string
  frameworkHint?: string
  source:
    | { type: "github"; repoId?: number; repoName: string; branch?: string; rootDirectory?: string }
    | { type: "docker"; image: string }
}

export interface CreateDeploymentInput {
  environment?: DeploymentEnvironment
  triggerType: TriggerType
  branch: string
  commitSha?: string
  commitMessage?: string
  commitAuthor?: string
}

export interface AddDomainInput {
  hostname: string
  environment?: DeploymentEnvironment
  isPrimary?: boolean
}

export interface UpdateProjectInput {
  name?: string
  productionBranch?: string
  frameworkHint?: string
  autoRedeploy?: boolean
  buildNodeVersionMode?: BuildRuntimeMode
  buildNodeVersionCustom?: string
}

export interface CreateEnvVarInput {
  key: string
  value: string
  isSecret?: boolean
  environment?: EnvScope
}
