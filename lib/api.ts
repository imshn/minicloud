/**
 * Lightweight fetch wrapper that attaches the stored auth token and normalises
 * errors.  All functions throw an `ApiError` on non-2xx responses.
 *
 * Token storage: localStorage key `cpanel_token`.
 * Base URL: NEXT_PUBLIC_API_URL (defaults to http://localhost:4000).
 */

import type {
  Project,
  ProjectDetail,
  ProjectRepositorySettings,
  ProjectRepositoryTerminalResult,
  Deployment,
  DeploymentLog,
  Domain,
  EnvVar,
  ManagedResource,
  AuthUser,
  GitHubRepo,
  GitHubRepoInsights,
  CreateProjectInput,
  CreateDeploymentInput,
  AddDomainInput,
  CreateEnvVarInput,
  UpdateProjectInput,
  EnvImportResult,
} from "./types"

import { appwriteAccount } from "@/lib/appwrite-client"

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
const REQUEST_TIMEOUT_MS = 8000
const PROJECT_CREATE_TIMEOUT_MS = 120000

// ─── Token helpers ────────────────────────────────────────────────────────────

export const TOKEN_KEY = "cpanel_token"

export function getToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

// ─── Core fetch wrapper ───────────────────────────────────────────────────────

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
    this.name = "ApiError"
  }
}

async function req<T>(
  path: string,
  options: (RequestInit & { timeoutMs?: number }) = {},
  authenticated = true,
  allowRetry = true
): Promise<T> {
  const { timeoutMs = REQUEST_TIMEOUT_MS, ...fetchOptions } = options

  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  }

  if (fetchOptions.body !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json"
  }

  if (authenticated) {
    const token = getToken()
    if (token) headers["Authorization"] = `Bearer ${token}`
  }

  const controller = fetchOptions.signal ? null : new AbortController()
  const timeout = controller
    ? setTimeout(() => controller.abort(), timeoutMs)
    : null

  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, {
      ...fetchOptions,
      headers,
      signal: fetchOptions.signal ?? controller?.signal,
    })
  } catch (error) {
    if (timeout) clearTimeout(timeout)

    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(408, "Request timed out. Please try again.")
    }

    throw error
  }

  if (timeout) clearTimeout(timeout)

  if (!res.ok) {
    if (res.status === 401 && authenticated && allowRetry && typeof window !== "undefined") {
      try {
        const { jwt } = await appwriteAccount.createJWT()
        if (jwt) {
          setToken(jwt)
          return req<T>(path, options, authenticated, false)
        }
      } catch {
        // Fall through to error handling if refresh fails.
      }
    }

    let message = `HTTP ${res.status}`
    try {
      const body = await res.json()
      message = body?.message ?? body?.error ?? message
    } catch {
      // ignore parse failure
    }
    throw new ApiError(res.status, message)
  }

  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  signUp: (email: string, password: string, name?: string) =>
    req<{ user: AuthUser }>("/api/platform/auth/sign-up", {
      method: "POST",
      body: JSON.stringify({ email, password, name }),
    }, false),

  signIn: (email: string, password: string) =>
    req<{ session: { $id: string }; user: AuthUser; jwt: string }>(
      "/api/platform/auth/sign-in",
      { method: "POST", body: JSON.stringify({ email, password }) },
      false
    ),

  me: () => req<AuthUser>("/api/platform/auth/me"),

  onboarding: (workspaceName: string, fullName?: string) =>
    req<{ onboardingCompleted: boolean; workspaceId: string; fullName?: string }>(
      "/api/platform/auth/onboarding",
      { method: "POST", body: JSON.stringify({ workspaceName, fullName }) }
    ),
}

// ─── Projects ─────────────────────────────────────────────────────────────────

export const projectsApi = {
  list: () => req<Project[]>("/api/projects"),

  get: (id: string) => req<ProjectDetail>(`/api/projects/${id}`),

  create: (input: any) =>
    req<{ success: boolean; projectId: string; liveUrl: string }>("/api/create-project", {
      method: "POST",
      body: JSON.stringify(input),
      timeoutMs: PROJECT_CREATE_TIMEOUT_MS,
    }),

  detectFramework: (repoUrl: string, branch: string, rootDir?: string) =>
    req<{ success: boolean; data: any }>("/api/detect-framework", {
      method: "POST",
      body: JSON.stringify({ repoUrl, branch, rootDir }),
    }),

  handleEnvUpload: (fileContent: string) =>
    req<{ success: boolean; envVars: Record<string, string> }>("/api/handle-env-upload", {
      method: "POST",
      body: JSON.stringify({ fileContent }),
    }),

  update: (id: string, patch: UpdateProjectInput) =>
    req<Project>(`/api/projects/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),

  delete: (id: string) => req<void>(`/api/projects/${id}`, { method: "DELETE" }),

  favorite: (id: string, isFavorite: boolean) =>
    req<{ isFavorite: boolean }>(`/api/projects/${id}/favorite`, {
      method: "POST",
      body: JSON.stringify({ isFavorite }),
    }),

  logs: (projectId: string, deploymentId?: string, after?: string) => {
    const params = new URLSearchParams()
    if (deploymentId) params.set("deploymentId", deploymentId)
    if (after) params.set("after", after)
    const qs = params.toString() ? `?${params.toString()}` : ""
    return req<DeploymentLog[]>(`/api/projects/${projectId}/logs${qs}`)
  },

  getSettings: (id: string) => req<ProjectRepositorySettings>(`/api/projects/${id}/settings`),

  updateSettings: (
    id: string,
    patch: {
      rootDirectory?: string
      dockerfile?: string
      framework?: string
      buildCommand?: string
      startCommand?: string
      port?: number | null
    }
  ) =>
    req<{ success: boolean; settings?: ProjectRepositorySettings }>(`/api/projects/${id}/settings`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  repositoryTerminal: (id: string, input: { command: string; cwd?: string }) =>
    req<ProjectRepositoryTerminalResult>(`/api/projects/${id}/repository-terminal`, {
      method: "POST",
      body: JSON.stringify(input),
      timeoutMs: 20_000,
    }),
}

// ─── Deployments ──────────────────────────────────────────────────────────────

export const deploymentsApi = {
  list: (projectId: string) =>
    req<Deployment[]>(`/api/projects/${projectId}/deployments`),

  create: (projectId: string, input: CreateDeploymentInput) =>
    req<Deployment>(`/api/projects/${projectId}/deployments`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  rollback: (projectId: string, deploymentId: string) =>
    req<Deployment>(
      `/api/projects/${projectId}/deployments/${deploymentId}/rollback`,
      { method: "POST" }
    ),
}

// ─── Domains ──────────────────────────────────────────────────────────────────

export const domainsApi = {
  add: (projectId: string, input: AddDomainInput) =>
    req<Domain>(`/api/projects/${projectId}/domains`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  remove: (projectId: string, domainId: string) =>
    req<void>(`/api/projects/${projectId}/domains/${domainId}`, { method: "DELETE" }),
}

// ─── Environment Variables ────────────────────────────────────────────────────

export const envApi = {
  list: (projectId: string) =>
    req<EnvVar[]>(`/api/projects/${projectId}/env`),

  create: (projectId: string, input: CreateEnvVarInput) =>
    req<EnvVar>(`/api/projects/${projectId}/env`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  importFromText: (
    projectId: string,
    input: {
      content: string
      environment?: "all" | "production" | "preview"
      isSecretByDefault?: boolean
    }
  ) =>
    req<EnvImportResult>(`/api/projects/${projectId}/env/import`, {
      method: "POST",
      body: JSON.stringify(input),
      timeoutMs: 20_000,
    }),

  update: (projectId: string, key: string, value: string) =>
    req<EnvVar>(`/api/projects/${projectId}/env/${encodeURIComponent(key)}`, {
      method: "PATCH",
      body: JSON.stringify({ value }),
    }),

  delete: (projectId: string, key: string) =>
    req<void>(`/api/projects/${projectId}/env/${encodeURIComponent(key)}`, {
      method: "DELETE",
    }),
}

// ─── GitHub ───────────────────────────────────────────────────────────────────

export const githubApi = {
  status: (userId?: string) => {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : ""
    return req<{ connected: boolean; installUrl: string; login?: string }>(`/api/github/install${qs}`)
  },

  disconnect: () =>
    req<void>("/api/github/connection", {
      method: "DELETE",
    }),

  repos: (q?: string, userId?: string) => {
    const params = new URLSearchParams()
    if (q) params.set("q", q)
    if (userId) params.set("userId", userId)
    const qs = params.toString() ? `?${params.toString()}` : ""
    return req<{ connected: boolean; repositories: GitHubRepo[] }>(`/api/github/repositories${qs}`)
  },

  repositoryInsights: (
    repoFullName: string,
    options?: { branch?: string; rootDirectory?: string }
  ) => {
    const params = new URLSearchParams({ repoFullName })
    if (options?.branch) params.set("branch", options.branch)
    if (options?.rootDirectory) params.set("rootDirectory", options.rootDirectory)
    return req<GitHubRepoInsights>(`/api/github/repository-insights?${params.toString()}`)
  },

  connectUrl: () => {
    const base = `${BASE}/api/github/connect`
    const params = new URLSearchParams()

    const token = getToken()
    if (token) params.set("access_token", token)

    const qs = params.toString()
    return qs ? `${base}?${qs}` : base
  },
}

// ─── Resources ───────────────────────────────────────────────────────────────

export const resourcesApi = {
  list: () => req<ManagedResource[]>("/api/resources"),
}
