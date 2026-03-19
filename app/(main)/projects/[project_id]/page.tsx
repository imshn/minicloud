"use client"

import React, { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { SidebarTrigger } from "@/components/ui/sidebar"

import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity03Icon,
  Alert02Icon,
  ArrowUpRight01Icon,
  CodeIcon,
  Copy01Icon,
  Delete01Icon,
  GitBranchIcon,
  GithubIcon,
  GlobeIcon,
  Link01Icon,
  PlayCircleIcon,
  PlusSignIcon,
  RefreshIcon,
  Search01Icon,
  ServerStack01Icon,
  Setting07Icon,
  Shield01Icon,
  Tick02Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons"

import {
  projectsApi,
  deploymentsApi,
  domainsApi,
  envApi,
  getToken,
} from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type {
  BuildRuntimeMode,
  ProjectDetail,
  ProjectRepositorySettings,
  Deployment,
  DeploymentLog,
  Domain,
  EnvVar,
  DeploymentStatus,
  DeploymentEnvironment,
  EnvScope,
  SslStatus,
} from "@/lib/types"

// ─── Badge style maps ─────────────────────────────────────────────────────────

const STATUS_BADGE: Record<DeploymentStatus, string> = {
  queued:     "bg-muted text-muted-foreground",
  building:   "bg-secondary text-secondary-foreground",
  deploying:  "bg-secondary text-secondary-foreground",
  live:       "bg-primary text-primary-foreground",
  archived:   "bg-muted text-muted-foreground",
  failed:     "bg-destructive/10 text-destructive",
  cancelled:  "bg-muted text-muted-foreground",
}

const SSL_BADGE: Record<SslStatus, string> = {
  active:  "bg-primary text-primary-foreground",
  pending: "bg-secondary text-secondary-foreground",
  failed:  "bg-destructive/10 text-destructive",
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatAgo(dateIso: string) {
  const diff = Date.now() - new Date(dateIso).getTime()
  const min = Math.floor(diff / 60000)
  if (min < 1) return "just now"
  if (min < 60) return `${min}m ago`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

function maskValue(v: string) {
  if (v.length <= 4) return "••••"
  return `${"•".repeat(Math.max(8, v.length - 4))}${v.slice(-2)}`
}

function formatDuration(ms?: number) {
  if (!ms) return "--"
  if (ms < 1000) return `${ms}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

function formatDateTime(dateIso?: string) {
  if (!dateIso) return "--"
  return new Date(dateIso).toLocaleString()
}

function mergeDeploymentLogs(existing: DeploymentLog[], incoming: DeploymentLog[]) {
  if (incoming.length === 0) return existing

  const seen = new Set(existing.map((log) => log.id))
  const next = incoming.filter((log) => !seen.has(log.id))

  if (next.length === 0) return existing
  return [...existing, ...next]
}

function didDeploymentsChange(prev: Deployment[], next: Deployment[]) {
  if (prev.length !== next.length) return true

  return prev.some((deployment, index) => {
    const incoming = next[index]
    if (!incoming) return true

    return (
      deployment.id !== incoming.id ||
      deployment.status !== incoming.status ||
      deployment.buildDuration !== incoming.buildDuration ||
      deployment.deployDuration !== incoming.deployDuration ||
      deployment.finishedAt !== incoming.finishedAt
    )
  })
}

function describeBuildRuntime(supported: boolean, mode: BuildRuntimeMode, nodeVersion?: string) {
  if (!supported) {
    return "Runtime override is currently available for GitHub-backed projects only."
  }

  switch (mode) {
    case "auto":
      return nodeVersion
        ? `Auto currently resolves to Node ${nodeVersion} for this project.`
        : "Auto uses the platform default for this project."
    case "node20":
      return "Force Node 20 for Nixpacks builds."
    case "node22":
      return "Force Node 22 for Nixpacks builds."
    case "custom":
      return nodeVersion
        ? `Use custom Node version ${nodeVersion} for Nixpacks builds.`
        : "Enter the custom Node version to pin for builds."
  }
}

function normalizeRootDirectory(value: string) {
  const normalized = value.trim().replace(/^\/+/, "").replace(/\/+$/, "")
  return normalized === "." ? "" : normalized
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ProjectDetailPage() {
  const params = useParams<{ project_id: string }>()
  const projectId = params.project_id
  const { user } = useAuth()

  const [project, setProject] = useState<ProjectDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [pageError, setPageError] = useState("")

  // Local writable lists (kept in sync with backend)
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [domains, setDomains] = useState<Domain[]>([])
  const [envVars, setEnvVars] = useState<EnvVar[]>([])
  const [selectedDeploymentId, setSelectedDeploymentId] = useState<string | null>(null)
  const [deploymentLogs, setDeploymentLogs] = useState<DeploymentLog[]>([])
  const [loadingDeploymentLogs, setLoadingDeploymentLogs] = useState(false)
  const [deploymentLogsError, setDeploymentLogsError] = useState("")
  const deploymentLogsCursorRef = useRef<string | null>(null)
  const [previewVisible, setPreviewVisible] = useState(false)
  const [previewLoaded, setPreviewLoaded] = useState(false)
  const [copiedAssignedUrl, setCopiedAssignedUrl] = useState(false)

  // Settings state
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [deleteConfirmation, setDeleteConfirmation] = useState("")
  const [isDeleting, setIsDeleting] = useState(false)
  const [autoRedeploy, setAutoRedeploy] = useState(false)
  const [isUpdatingAutoRedeploy, setIsUpdatingAutoRedeploy] = useState(false)
  const [buildRuntimeMode, setBuildRuntimeMode] = useState<BuildRuntimeMode>("auto")
  const [buildRuntimeCustom, setBuildRuntimeCustom] = useState("")
  const [isSavingBuildRuntime, setIsSavingBuildRuntime] = useState(false)
  const [rootDirectoryInput, setRootDirectoryInput] = useState("")
  const [rootDirectoryInitial, setRootDirectoryInitial] = useState("")
  const [isSavingRootDirectory, setIsSavingRootDirectory] = useState(false)
  const [loadingRepositorySettings, setLoadingRepositorySettings] = useState(false)
  const [buildConfigPreview, setBuildConfigPreview] =
    useState<ProjectRepositorySettings["buildConfig"]>(null)
  const [repositoryRootCandidates, setRepositoryRootCandidates] = useState<string[]>([])
  const [repositoryTree, setRepositoryTree] = useState<ProjectRepositorySettings["repositoryTree"]>([])
  const [repositoryBuildContextBytes, setRepositoryBuildContextBytes] = useState(0)
  const [dockerfileInput, setDockerfileInput] = useState("")
  const [dockerfileInitial, setDockerfileInitial] = useState("")
  const [isSavingDockerfile, setIsSavingDockerfile] = useState(false)
  const [frameworkOverrideInput, setFrameworkOverrideInput] = useState("")
  const [frameworkOverrideInitial, setFrameworkOverrideInitial] = useState("")
  const [buildCommandOverrideInput, setBuildCommandOverrideInput] = useState("")
  const [buildCommandOverrideInitial, setBuildCommandOverrideInitial] = useState("")
  const [startCommandOverrideInput, setStartCommandOverrideInput] = useState("")
  const [startCommandOverrideInitial, setStartCommandOverrideInitial] = useState("")
  const [portOverrideInput, setPortOverrideInput] = useState("")
  const [portOverrideInitial, setPortOverrideInitial] = useState("")
  const [isSavingBuildOverrides, setIsSavingBuildOverrides] = useState(false)
  const [repositoryTerminalCwd, setRepositoryTerminalCwd] = useState("/")
  const [repositoryTerminalCommand, setRepositoryTerminalCommand] = useState("pwd")
  const [repositoryTerminalOutput, setRepositoryTerminalOutput] = useState<string[]>([])
  const [isRunningRepositoryCommand, setIsRunningRepositoryCommand] = useState(false)
  const [settingsError, setSettingsError] = useState("")
  const [settingsSuccess, setSettingsSuccess] = useState("")

  const applyProjectData = useCallback((data: ProjectDetail) => {
    setProject(data)
    setDeployments(data.deployments ?? [])
    setDomains(data.domains ?? [])
    setEnvVars(data.envVars ?? [])
    setAutoRedeploy(data.autoRedeploy ?? false)
    setBuildRuntimeMode(data.buildRuntime?.mode ?? "auto")
    setBuildRuntimeCustom(data.buildRuntime?.mode === "custom" ? data.buildRuntime.nodeVersion ?? "" : "")
    setSelectedDeploymentId((current) => {
      const next = data.deployments ?? []
      if (current && next.some((dep) => dep.id === current)) return current
      return next[0]?.id ?? null
    })
  }, [])

  const refreshProject = useCallback(async () => {
    const data = await projectsApi.get(projectId)
    applyProjectData(data)
  }, [applyProjectData, projectId])

  const applyRepositorySettings = useCallback((settings: ProjectRepositorySettings) => {
    const nextRootDirectory = settings.rootDirectory ?? ""
    const nextDockerfile = settings.buildConfig?.dockerfile ?? ""
    const nextOverrides = settings.overrides ?? {}

    setRootDirectoryInput(nextRootDirectory)
    setRootDirectoryInitial(nextRootDirectory)
    setBuildConfigPreview(settings.buildConfig ?? null)
    setRepositoryRootCandidates(settings.rootCandidates ?? [])
    setRepositoryTree(settings.repositoryTree ?? [])
    setRepositoryBuildContextBytes(settings.buildContextBytes ?? 0)
    setDockerfileInput(nextDockerfile)
    setDockerfileInitial(nextDockerfile)

    const frameworkOverride = nextOverrides.framework ?? ""
    const buildCommandOverride = nextOverrides.buildCommand ?? ""
    const startCommandOverride = nextOverrides.startCommand ?? ""
    const portOverride = nextOverrides.port ? String(nextOverrides.port) : ""

    setFrameworkOverrideInput(frameworkOverride)
    setFrameworkOverrideInitial(frameworkOverride)
    setBuildCommandOverrideInput(buildCommandOverride)
    setBuildCommandOverrideInitial(buildCommandOverride)
    setStartCommandOverrideInput(startCommandOverride)
    setStartCommandOverrideInitial(startCommandOverride)
    setPortOverrideInput(portOverride)
    setPortOverrideInitial(portOverride)
  }, [])

  const loadRepositorySettings = useCallback(async () => {
    setLoadingRepositorySettings(true)
    try {
      const settings = await projectsApi.getSettings(projectId)
      applyRepositorySettings(settings)
    } catch {
      // Keep this non-blocking for the whole page.
    } finally {
      setLoadingRepositorySettings(false)
    }
  }, [applyRepositorySettings, projectId])

  const loadProject = useCallback(async () => {
    setLoading(true)
    setPageError("")
    try {
      await refreshProject()
    } catch (err: any) {
      setPageError(err?.message ?? "Failed to load project")
    } finally {
      setLoading(false)
    }
  }, [refreshProject])

  useEffect(() => { loadProject() }, [loadProject])

  useEffect(() => {
    void loadRepositorySettings()
  }, [loadRepositorySettings])

  useEffect(() => {
    setRepositoryTerminalCwd("/")
    setRepositoryTerminalCommand("pwd")
    setRepositoryTerminalOutput([])
  }, [projectId])

  useEffect(() => {
    if (deployments.length === 0) {
      setSelectedDeploymentId(null)
      return
    }

    setSelectedDeploymentId((current) => {
      if (current && deployments.some((dep) => dep.id === current)) return current
      return deployments[0]?.id ?? null
    })
  }, [deployments])

  // ── Search ────────────────────────────────────────────────────────────────

  const [deploymentQuery, setDeploymentQuery] = useState("")
  const [domainQuery, setDomainQuery] = useState("")
  const [envQuery, setEnvQuery] = useState("")

  const filteredDeployments = deployments.filter((d) => {
    if (!deploymentQuery.trim()) return true
    const q = deploymentQuery.toLowerCase()
    return (
      d.commitSha.toLowerCase().includes(q) ||
      d.branch.toLowerCase().includes(q) ||
      d.commitMessage.toLowerCase().includes(q)
    )
  })

  const filteredDomains = domains.filter((d) =>
    !domainQuery.trim() || d.hostname.toLowerCase().includes(domainQuery.toLowerCase())
  )

  const filteredEnvVars = envVars.filter((e) => {
    if (!envQuery.trim()) return true
    const q = envQuery.toLowerCase()
    return e.key.toLowerCase().includes(q) || e.environment.toLowerCase().includes(q)
  })

  const selectedDeployment =
    deployments.find((deployment) => deployment.id === selectedDeploymentId) ?? null

  const loadDeploymentLogs = useCallback(
    async (deploymentId: string) => {
      setLoadingDeploymentLogs(true)
      setDeploymentLogsError("")
      try {
        const logs = await projectsApi.logs(projectId, deploymentId)
        setDeploymentLogs(logs)
        deploymentLogsCursorRef.current = logs[logs.length - 1]?.timestamp ?? null
      } catch (error: unknown) {
        setDeploymentLogsError(error instanceof Error ? error.message : "Failed to load logs")
      } finally {
        setLoadingDeploymentLogs(false)
      }
    },
    [projectId]
  )

  const appendDeploymentLogsStream = useCallback(
    (deploymentId: string) => {
      const token = getToken()
      const params = new URLSearchParams()
      if (deploymentId) params.set("deploymentId", deploymentId)
      if (deploymentLogsCursorRef.current) params.set("after", deploymentLogsCursorRef.current)
      if (token) params.set("access_token", token)

      const eventSource = new EventSource(
        `${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"}/api/projects/${projectId}/logs/stream?${params.toString()}`,
        { withCredentials: true }
      )

      eventSource.addEventListener("logs", (event) => {
        try {
          const logs = JSON.parse(event.data) as DeploymentLog[]
          if (logs.length === 0) return
          deploymentLogsCursorRef.current = logs[logs.length - 1]?.timestamp ?? deploymentLogsCursorRef.current
          setDeploymentLogs((prev) => mergeDeploymentLogs(prev, logs))
        } catch {
          // Ignore parse errors
        }
      })

      eventSource.addEventListener("error", () => {
        eventSource.close()
      })

      return () => eventSource.close()
    },
    [projectId]
  )

  const appendDeploymentLogs = useCallback(
    async (deploymentId: string) => {
      try {
        const logs = await projectsApi.logs(
          projectId,
          deploymentId,
          deploymentLogsCursorRef.current ?? undefined
        )

        if (logs.length === 0) return

        deploymentLogsCursorRef.current = logs[logs.length - 1]?.timestamp ?? deploymentLogsCursorRef.current
        setDeploymentLogs((prev) => mergeDeploymentLogs(prev, logs))
      } catch {
        // Ignore temporary polling errors to avoid noisy UI flicker.
      }
    },
    [projectId]
  )

  useEffect(() => {
    if (!selectedDeploymentId) {
      setDeploymentLogs([])
      setDeploymentLogsError("")
      deploymentLogsCursorRef.current = null
      setPreviewVisible(false)
      setPreviewLoaded(false)
      return
    }

    void loadDeploymentLogs(selectedDeploymentId)
  }, [selectedDeploymentId, loadDeploymentLogs])

  useEffect(() => {
    if (!selectedDeploymentId || !selectedDeployment) return
    if (!["queued", "building", "deploying"].includes(selectedDeployment.status)) return

    // Use SSE streaming for real-time logs on active deployments
    const unsubscribe = appendDeploymentLogsStream(selectedDeploymentId)

    // Also poll deployment status every 2 seconds for faster updates
    const statusPoll = setInterval(() => {
      void deploymentsApi
        .list(projectId)
        .then((next) => {
          setDeployments((prev) => (didDeploymentsChange(prev, next) ? next : prev))
        })
        .catch(() => {
          // Ignore temporary polling errors.
        })
    }, 2000)

    return () => {
      unsubscribe()
      clearInterval(statusPoll)
    }
  }, [selectedDeployment, selectedDeploymentId, projectId, appendDeploymentLogsStream])

  useEffect(() => {
    if (!selectedDeploymentId || !selectedDeployment) return

    if (["live", "archived", "failed", "cancelled"].includes(selectedDeployment.status)) {
      void appendDeploymentLogs(selectedDeploymentId)
    }
  }, [selectedDeploymentId, selectedDeployment, appendDeploymentLogs])

  // ── Env var reveal / copy ─────────────────────────────────────────────────

  const [revealedValues, setRevealedValues] = useState<Record<string, boolean>>({})
  const [copiedEnvKey, setCopiedEnvKey] = useState<string | null>(null)

  async function handleCopyEnvValue(item: EnvVar) {
    await navigator.clipboard.writeText(item.value)
    setCopiedEnvKey(item.key)
    setTimeout(() => setCopiedEnvKey(null), 1200)
  }

  // ── Deploy dialog ─────────────────────────────────────────────────────────

  const [isDeployDialogOpen, setIsDeployDialogOpen] = useState(false)
  const [deployForm, setDeployForm] = useState({
    environment: "production" as DeploymentEnvironment,
    branch: "",
    commitMessage: "",
  })
  const [deployError, setDeployError] = useState("")
  const [deploying, setDeploying] = useState(false)

  function resetDeployForm() {
    setDeployForm({ environment: "production", branch: project?.productionBranch ?? "main", commitMessage: "" })
    setDeployError("")
  }

  async function handleCreateDeployment() {
    const branch = deployForm.branch.trim()
    const commitMessage = deployForm.commitMessage.trim()
    if (!branch || !commitMessage) {
      setDeployError("Branch and commit message are required")
      return
    }
    setDeploying(true)
    try {
      const dep = await deploymentsApi.create(projectId, {
        environment: deployForm.environment,
        triggerType: "manual",
        branch,
        commitMessage,
        commitAuthor: user?.name ?? "manual",
      })
      setDeployments((prev) => [dep, ...prev])
      setSelectedDeploymentId(dep.id)
      setIsDeployDialogOpen(false)
      resetDeployForm()
    } catch (err: any) {
      setDeployError(err?.message ?? "Failed to trigger deployment")
    } finally {
      setDeploying(false)
    }
  }

  async function handleQuickRedeploy() {
    if (!project) return
    setDeployError("")
    try {
      const dep = await deploymentsApi.create(projectId, {
        environment: "production",
        triggerType: "manual",
        branch: project.productionBranch,
        commitMessage: "manual redeploy",
        commitAuthor: user?.name ?? "manual",
      })
      setDeployments((prev) => [dep, ...prev])
      setSelectedDeploymentId(dep.id)
    } catch (err: any) {
      setDeployError(err?.message ?? "Failed to trigger deployment")
    }
  }

  async function handleRollback(deployment: Deployment) {
    try {
      const dep = await deploymentsApi.rollback(projectId, deployment.id)
      setDeployments((prev) => [dep, ...prev])
      setSelectedDeploymentId(dep.id)
    } catch {
      // ignore
    }
  }

  // ── Domain dialog ─────────────────────────────────────────────────────────

  const [isDomainDialogOpen, setIsDomainDialogOpen] = useState(false)
  const [domainForm, setDomainForm] = useState({
    hostname: "",
    environment: "production" as DeploymentEnvironment,
    isPrimary: "no" as "yes" | "no",
  })
  const [domainError, setDomainError] = useState("")
  const [addingDomain, setAddingDomain] = useState(false)

  function resetDomainForm() {
    setDomainForm({ hostname: "", environment: "production", isPrimary: "no" })
    setDomainError("")
  }

  async function handleAddDomain() {
    const hostname = domainForm.hostname.trim().toLowerCase()
    if (!hostname || !/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(hostname)) {
      setDomainError("Enter a valid domain, e.g. api.yourdomain.dev")
      return
    }
    setAddingDomain(true)
    try {
      const domain = await domainsApi.add(projectId, {
        hostname,
        environment: domainForm.environment,
        isPrimary: domainForm.isPrimary === "yes",
      })
      setDomains((prev) => {
        const next = domainForm.isPrimary === "yes"
          ? prev.map((d) => ({ ...d, isPrimary: false }))
          : [...prev]
        return [domain, ...next]
      })
      setIsDomainDialogOpen(false)
      resetDomainForm()
    } catch (err: any) {
      setDomainError(err?.message ?? "Failed to add domain")
    } finally {
      setAddingDomain(false)
    }
  }

  async function handleRemoveDomain(domain: Domain) {
    try {
      await domainsApi.remove(projectId, domain.id)
      setDomains((prev) => prev.filter((d) => d.id !== domain.id))
    } catch {
      // ignore
    }
  }

  // ── Env var dialog ────────────────────────────────────────────────────────

  const [isEnvDialogOpen, setIsEnvDialogOpen] = useState(false)
  const [envForm, setEnvForm] = useState({
    key: "",
    value: "",
    environment: "all" as EnvScope,
    isSecret: "yes" as "yes" | "no",
  })
  const [envError, setEnvError] = useState("")
  const [addingEnv, setAddingEnv] = useState(false)
  const [envImportContent, setEnvImportContent] = useState("")
  const [envImportEnvironment, setEnvImportEnvironment] = useState<EnvScope>("all")
  const [envImportSecretDefault, setEnvImportSecretDefault] = useState<"yes" | "no">("yes")
  const [envImportError, setEnvImportError] = useState("")
  const [envImportSuccess, setEnvImportSuccess] = useState("")
  const [isImportingEnv, setIsImportingEnv] = useState(false)
  const envImportFileInputRef = useRef<HTMLInputElement | null>(null)
  const [envImportFileName, setEnvImportFileName] = useState("")

  function resetEnvForm() {
    setEnvForm({ key: "", value: "", environment: "all", isSecret: "yes" })
    setEnvError("")
  }

  async function handleAddEnvVar() {
    const key = envForm.key.trim().toUpperCase()
    const value = envForm.value.trim()
    if (!key || !value) {
      setEnvError("Key and value are required")
      return
    }
    if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) {
      setEnvError("Use uppercase keys with underscores, e.g. API_BASE_URL")
      return
    }
    if (envVars.some((e) => e.key === key)) {
      setEnvError("This key already exists")
      return
    }
    setAddingEnv(true)
    try {
      const created = await envApi.create(projectId, {
        key,
        value,
        environment: envForm.environment,
        isSecret: envForm.isSecret === "yes",
      })
      setEnvVars((prev) => [created, ...prev])
      setIsEnvDialogOpen(false)
      resetEnvForm()
    } catch (err: any) {
      setEnvError(err?.message ?? "Failed to add variable")
    } finally {
      setAddingEnv(false)
    }
  }

  async function handleDeleteEnvVar(item: EnvVar) {
    try {
      await envApi.delete(projectId, item.key)
      setEnvVars((prev) => prev.filter((e) => e.id !== item.id))
    } catch {
      // ignore
    }
  }

  // ── Settings handlers ─────────────────────────────────────────────────────

  async function handleToggleAutoRedeploy() {
    if (!project) return
    setIsUpdatingAutoRedeploy(true)
    setSettingsError("")
    setSettingsSuccess("")
    const nextAutoRedeploy = !autoRedeploy
    try {
      await projectsApi.update(projectId, { autoRedeploy: nextAutoRedeploy })
      setAutoRedeploy(nextAutoRedeploy)
      setProject((current) =>
        current
          ? {
              ...current,
              autoRedeploy: nextAutoRedeploy,
            }
          : current
      )
      setSettingsSuccess(`Auto-redeploy ${nextAutoRedeploy ? "enabled" : "disabled"}.`)
    } catch (err: any) {
      setSettingsError(err?.message ?? "Failed to update auto-redeploy setting")
    } finally {
      setIsUpdatingAutoRedeploy(false)
    }
  }

  async function handleSaveBuildRuntime() {
    if (!project) return

    const trimmedCustomVersion = buildRuntimeCustom.trim()
    setSettingsError("")
    setSettingsSuccess("")

    if (buildRuntimeMode === "custom" && !trimmedCustomVersion) {
      setSettingsError("Enter a custom Node version, for example 20 or 20.11.1")
      return
    }

    setIsSavingBuildRuntime(true)
    try {
      await projectsApi.update(projectId, {
        buildNodeVersionMode: buildRuntimeMode,
        ...(buildRuntimeMode === "custom"
          ? { buildNodeVersionCustom: trimmedCustomVersion }
          : {}),
      })
      await refreshProject()
      setSettingsSuccess("Build runtime updated.")
    } catch (err: any) {
      setSettingsError(err?.message ?? "Failed to update build runtime")
    } finally {
      setIsSavingBuildRuntime(false)
    }
  }

  async function handleSaveRootDirectory() {
    if (project?.sourceType !== "github") return

    const normalized = normalizeRootDirectory(rootDirectoryInput)
    setSettingsError("")
    setSettingsSuccess("")
    setIsSavingRootDirectory(true)

    try {
      await projectsApi.updateSettings(projectId, { rootDirectory: normalized })
      await loadRepositorySettings()
      setSettingsSuccess(
        normalized
          ? `Repository root directory set to ${normalized}.`
          : "Repository root directory reset to repository root."
      )
    } catch (err: any) {
      setSettingsError(err?.message ?? "Failed to update repository root directory")
    } finally {
      setIsSavingRootDirectory(false)
    }
  }

  async function handleSaveDockerfile() {
    if (project?.sourceType !== "github") return

    setSettingsError("")
    setSettingsSuccess("")
    setIsSavingDockerfile(true)

    try {
      await projectsApi.updateSettings(projectId, { dockerfile: dockerfileInput })
      await loadRepositorySettings()
      setSettingsSuccess(
        dockerfileInput.trim()
          ? "Dockerfile override saved."
          : "Dockerfile override cleared."
      )
    } catch (err: any) {
      setSettingsError(err?.message ?? "Failed to update Dockerfile")
    } finally {
      setIsSavingDockerfile(false)
    }
  }

  async function handleRunRepositoryCommand() {
    if (project?.sourceType !== "github") return

    const command = repositoryTerminalCommand.trim()
    if (!command) return

    setIsRunningRepositoryCommand(true)
    setSettingsError("")

    const prompt = `${repositoryTerminalCwd} $ ${command}`
    setRepositoryTerminalOutput((previous) => [...previous, prompt])

    try {
      const result = await projectsApi.repositoryTerminal(projectId, {
        command,
        cwd: repositoryTerminalCwd,
      })

      setRepositoryTerminalCwd(result.cwd || repositoryTerminalCwd)
      setRepositoryTerminalOutput((previous) => {
        const next = [...previous, result.output]
        return next.slice(-80)
      })
    } catch (err: any) {
      const message = err?.message ?? "Failed to run repository command"
      setRepositoryTerminalOutput((previous) => {
        const next = [...previous, `error: ${message}`]
        return next.slice(-80)
      })
      setSettingsError(message)
    } finally {
      setIsRunningRepositoryCommand(false)
    }
  }

  async function handleSaveBuildOverrides() {
    if (project?.sourceType !== "github") return

    const parsedPort = portOverrideInput.trim() ? Number(portOverrideInput.trim()) : null
    if (portOverrideInput.trim() && (!Number.isFinite(parsedPort!) || parsedPort! < 1 || parsedPort! > 65535)) {
      setSettingsError("Port must be between 1 and 65535")
      return
    }

    setSettingsError("")
    setSettingsSuccess("")
    setIsSavingBuildOverrides(true)

    try {
      await projectsApi.updateSettings(projectId, {
        framework: frameworkOverrideInput.trim() || undefined,
        buildCommand: buildCommandOverrideInput.trim() || undefined,
        startCommand: startCommandOverrideInput.trim() || undefined,
        port: parsedPort,
      })
      await loadRepositorySettings()
      setSettingsSuccess("Build overrides saved and Coolify configuration updated.")
    } catch (err: any) {
      setSettingsError(err?.message ?? "Failed to save build overrides")
    } finally {
      setIsSavingBuildOverrides(false)
    }
  }

  async function handleImportEnvVars() {
    if (!envImportContent.trim()) {
      setEnvImportError("Paste .env content or KEY=value pairs")
      return
    }

    setEnvImportError("")
    setEnvImportSuccess("")
    setIsImportingEnv(true)

    try {
      const result = await envApi.importFromText(projectId, {
        content: envImportContent,
        environment: envImportEnvironment,
        isSecretByDefault: envImportSecretDefault === "yes",
      })

      await refreshProject()
      setEnvImportSuccess(
        `Imported ${result.imported} variable(s): ${result.created} created, ${result.updated} updated.`
      )
      setEnvImportContent("")
      setEnvImportFileName("")
      setEnvImportEnvironment("all")
      setEnvImportSecretDefault("yes")
    } catch (err: any) {
      setEnvImportError(err?.message ?? "Failed to import environment variables")
    } finally {
      setIsImportingEnv(false)
    }
  }

  async function handleUploadEnvFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    setEnvImportError("")
    setEnvImportSuccess("")

    if (file.size > 1024 * 1024) {
      setEnvImportError(".env file is too large. Maximum size is 1 MB.")
      event.target.value = ""
      return
    }

    try {
      const content = await file.text()
      if (!content.trim()) {
        setEnvImportError("Selected file is empty.")
        return
      }

      setEnvImportContent(content)
      setEnvImportFileName(file.name)
      setEnvImportSuccess(`Loaded ${file.name}. Review and click Import Variables.`)
    } catch {
      setEnvImportError("Failed to read file. Try again.")
    } finally {
      event.target.value = ""
    }
  }

  async function handleDeleteProject() {
    if (!project || deleteConfirmation !== project.name) {
      return
    }
    setIsDeleting(true)
    try {
      await projectsApi.delete(projectId)
      // Redirect to projects list
      window.location.href = "/projects"
    } catch (err: any) {
      // Handle error - could set an error state here
      setIsDeleting(false)
    }
  }

  // ── Sync deploy branch form when project loads ────────────────────────────

  useEffect(() => {
    if (project) {
      setDeployForm((f) => ({ ...f, branch: f.branch || project.productionBranch }))
    }
  }, [project])

  // ─────────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-dvh bg-background">
        <header className="sticky top-0 z-20 border-b bg-background/95">
          <div className="flex h-14 w-full items-center gap-3 px-4">
            <SidebarTrigger />
            <Separator orientation="vertical" className="h-4" />
            <Skeleton className="h-3 w-28" />
          </div>
        </header>
        <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-20 rounded-lg" />
            ))}
          </div>
        </main>
      </div>
    )
  }

  if (pageError) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <HugeiconsIcon icon={Alert02Icon} className="size-8 text-destructive" />
          <p className="text-sm text-destructive">{pageError}</p>
          <Button size="sm" onClick={loadProject}>Retry</Button>
        </div>
      </div>
    )
  }

  if (!project) return null

  const projectUrl = project.customDomain
    ? `https://${project.customDomain}`
    : project.assignedUrl.startsWith("http")
      ? project.assignedUrl
      : `https://${project.assignedUrl}`

  const latestLive = deployments.find((d) => d.status === "live")
  const buildRuntimeSupported = project.buildRuntime?.supported ?? false
  const initialBuildRuntimeMode = project.buildRuntime?.mode ?? "auto"
  const initialBuildRuntimeCustom =
    initialBuildRuntimeMode === "custom" ? project.buildRuntime?.nodeVersion?.trim() ?? "" : ""
  const normalizedBuildRuntimeCustom = buildRuntimeCustom.trim()
  const hasBuildRuntimeChanges =
    buildRuntimeMode !== initialBuildRuntimeMode ||
    (buildRuntimeMode === "custom" && normalizedBuildRuntimeCustom !== initialBuildRuntimeCustom)
  const hasRootDirectoryChanges =
    normalizeRootDirectory(rootDirectoryInput) !== normalizeRootDirectory(rootDirectoryInitial)
  const hasDockerfileChanges =
    dockerfileInput.replace(/\r/g, "") !== dockerfileInitial.replace(/\r/g, "")
  const buildRuntimeSummary = describeBuildRuntime(
    buildRuntimeSupported,
    buildRuntimeMode,
    buildRuntimeMode === "auto"
      ? project.buildRuntime?.nodeVersion
      : buildRuntimeMode === "custom"
        ? normalizedBuildRuntimeCustom || undefined
        : buildRuntimeMode === "node20"
          ? "20"
          : "22"
  )

  return (
    <div className="min-h-dvh bg-background">
      {/* ── Header ── */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="flex h-14 w-full items-center justify-between sm:px-6">
          <div className="flex items-center gap-0.5">
            <SidebarTrigger />
            <Separator orientation="vertical" className="h-4" />
            <span className="text-xs text-muted-foreground ml-1">Project Detail</span>
          </div>

          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={handleQuickRedeploy}>
              <HugeiconsIcon icon={RefreshIcon} />
              Redeploy
            </Button>

            {projectUrl && (
              <Button size="sm" asChild>
                <Link href={projectUrl} target="_blank">
                  <HugeiconsIcon icon={ArrowUpRight01Icon} />
                  Visit
                </Link>
              </Button>
            )}

            <Avatar className="size-7">
              <AvatarImage src="https://github.com/shadcn.png" />
              <AvatarFallback>{user?.name?.slice(0, 2).toUpperCase() ?? "MC"}</AvatarFallback>
            </Avatar>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {deployError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <HugeiconsIcon icon={Alert02Icon} className="shrink-0" />
            <span>{deployError}</span>
            <button className="ml-auto text-xs underline" onClick={() => setDeployError("")}>Dismiss</button>
          </div>
        )}
        {/* ── Breadcrumb + identity ── */}
        <div className="space-y-4">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild><Link href="/">Home</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink asChild><Link href="/projects">Projects</Link></BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{project.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1>
                <Badge className={project.status === "active" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}>
                  {project.status === "active" ? "Live" : project.status}
                </Badge>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
                {project.githubRepoName && (
                  <span className="inline-flex items-center gap-1.5">
                    <HugeiconsIcon icon={GithubIcon} />
                    {project.githubRepoName}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <HugeiconsIcon icon={GitBranchIcon} />
                  {project.productionBranch}
                </span>
                {latestLive && (
                  <Badge variant="outline">{latestLive.commitSha.slice(0, 7)}</Badge>
                )}
                {project.framework && (
                  <Badge variant="outline">{project.framework}</Badge>
                )}
                <Badge variant="outline">{project.region}</Badge>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setIsDeployDialogOpen(true)}>
                <HugeiconsIcon icon={PlayCircleIcon} />
                New Deployment
              </Button>
              {projectUrl && (
                <Button size="sm" variant="outline" asChild>
                  <Link href={projectUrl} target="_blank">
                    <HugeiconsIcon icon={Link01Icon} />
                    Open Domain
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* ── KPI cards ── */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { label: "Deployments", value: deployments.length },
            { label: "Domains", value: domains.length },
            { label: "Environment Variables", value: envVars.length },
            { label: "Region", value: project.region },
          ].map(({ label, value }) => (
            <Card size="sm" key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle>{value}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>

        {/* ── Tabs ── */}
        <Tabs defaultValue="deployments" className="gap-6">
          <TabsList variant="line" className="w-full justify-start rounded-none border-b p-0">
            <TabsTrigger value="deployments" className="rounded-none px-3 py-2">
              <HugeiconsIcon icon={CodeIcon} />Deployments
            </TabsTrigger>
            <TabsTrigger value="domains" className="rounded-none px-3 py-2">
              <HugeiconsIcon icon={GlobeIcon} />Domains
            </TabsTrigger>
            <TabsTrigger value="env" className="rounded-none px-3 py-2">
              <HugeiconsIcon icon={Setting07Icon} />Environment
            </TabsTrigger>
            <TabsTrigger value="settings" className="rounded-none px-3 py-2">
              <HugeiconsIcon icon={Setting07Icon} />Settings
            </TabsTrigger>
          </TabsList>

          {/* Deployments */}
          <TabsContent value="deployments" className="space-y-4">
            <Card>
              <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Deployment History</CardTitle>
                  <CardDescription>Production and preview releases.</CardDescription>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="relative w-full sm:w-72">
                    <HugeiconsIcon icon={Search01Icon} className="pointer-events-none w-4 h-4 absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
                    <Input value={deploymentQuery} onChange={(e) => setDeploymentQuery(e.target.value)} placeholder="Search commit, branch, message" className="pl-8" />
                  </div>
                  <Button size="sm" onClick={() => setIsDeployDialogOpen(true)}>
                    <HugeiconsIcon icon={PlusSignIcon} />Deploy
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="px-0">
                <div className="overflow-x-auto">
                  <div className="min-w-225">
                    <div className="grid grid-cols-12 border-b px-4 py-2 text-[11px] text-muted-foreground">
                      <div className="col-span-2">Commit</div>
                      <div className="col-span-2">Branch</div>
                      <div className="col-span-2">Environment</div>
                      <div className="col-span-2">Status</div>
                      <div className="col-span-2">Duration</div>
                      <div className="col-span-2">Triggered</div>
                    </div>

                    {filteredDeployments.length === 0 ? (
                      <div className="px-4 py-10 text-center text-xs text-muted-foreground">
                        No deployments match your search.
                      </div>
                    ) : (
                      filteredDeployments.map((dep) => (
                        <div
                          key={dep.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedDeploymentId(dep.id)}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelectedDeploymentId(dep.id) }}
                          className={cn(
                            "group grid w-full cursor-pointer grid-cols-12 items-center border-b px-4 py-3 text-xs hover:bg-muted/30",
                            selectedDeploymentId === dep.id && "bg-muted/40"
                          )}
                        >
                          <div className="col-span-2 font-mono">{dep.commitSha.slice(0, 7)}</div>
                          <div className="col-span-2 inline-flex items-center gap-1.5">
                            <HugeiconsIcon icon={GitBranchIcon} className="size-3" />
                            {dep.branch}
                          </div>
                          <div className="col-span-2 capitalize">{dep.environment}</div>
                          <div className="col-span-2">
                            <Badge className={cn("capitalize", STATUS_BADGE[dep.status])}>
                              {dep.status}
                            </Badge>
                          </div>
                          <div className="col-span-2">
                            {formatDuration((dep.buildDuration ?? 0) + (dep.deployDuration ?? 0))}
                          </div>
                          <div className="col-span-2 flex items-center justify-between">
                            <div className="space-y-0.5">
                              <p>{formatAgo(dep.createdAt)}</p>
                              <p className="text-[11px] text-muted-foreground">{dep.commitAuthor}</p>
                            </div>
                            {dep.status === "live" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="invisible group-hover:visible"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  void handleRollback(dep)
                                }}
                              >
                                <HugeiconsIcon icon={RefreshIcon} />
                              </Button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {selectedDeployment && (
              <Card>
                <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle>Deployment Details</CardTitle>
                    <CardDescription>
                      Commit {selectedDeployment.commitSha.slice(0, 7)} on {selectedDeployment.branch}
                    </CardDescription>
                  </div>
                  <Badge className={cn("capitalize", STATUS_BADGE[selectedDeployment.status])}>
                    {selectedDeployment.status}
                  </Badge>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-md border p-3">
                      <p className="text-muted-foreground">Environment</p>
                      <p className="mt-1 font-medium capitalize">{selectedDeployment.environment}</p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-muted-foreground">Triggered by</p>
                      <p className="mt-1 font-medium">{selectedDeployment.commitAuthor}</p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-muted-foreground">Started</p>
                      <p className="mt-1 font-medium">{formatDateTime(selectedDeployment.startedAt ?? selectedDeployment.createdAt)}</p>
                    </div>
                    <div className="rounded-md border p-3">
                      <p className="text-muted-foreground">Finished</p>
                      <p className="mt-1 font-medium">{formatDateTime(selectedDeployment.finishedAt)}</p>
                    </div>
                  </div>

                  <div className="rounded-md border p-3 text-xs">
                    <p className="text-muted-foreground">Commit Message</p>
                    <p className="mt-1">{selectedDeployment.commitMessage || "No commit message provided"}</p>
                  </div>

                  {projectUrl && selectedDeployment.status === "live" && (
                    <div className="overflow-hidden rounded-md border">
                      <div className="flex items-center justify-between border-b px-3 py-2">
                        <span className="text-xs font-medium">Live Preview</span>
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 gap-1.5 px-2 text-xs"
                            onClick={() => { setPreviewVisible((v) => !v); setPreviewLoaded(false) }}
                          >
                            <HugeiconsIcon icon={ViewIcon} className="size-3.5" />
                            {previewVisible ? "Hide" : "Show preview"}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 gap-1.5 px-2 text-xs" asChild>
                            <Link href={projectUrl} target="_blank">
                              <HugeiconsIcon icon={ArrowUpRight01Icon} className="size-3.5" />
                              {projectUrl.replace(/^https?:\/\//, "")}
                            </Link>
                          </Button>
                        </div>
                      </div>
                      {previewVisible && (
                        <div className="relative h-96 bg-muted/10">
                          {!previewLoaded && (
                            <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                              <svg className="size-4 animate-spin" viewBox="0 0 24 24" fill="none">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                              </svg>
                              Loading preview…
                            </div>
                          )}
                          <iframe
                            key={projectUrl}
                            src={projectUrl}
                            title="Live preview"
                            className={cn("h-full w-full border-0 transition-opacity duration-300", previewLoaded ? "opacity-100" : "opacity-0")}
                            onLoad={() => setPreviewLoaded(true)}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <div className="overflow-hidden rounded-md border">
                    <div className="flex items-center justify-between border-b bg-white px-3 py-2">
                      <span className="font-mono text-xs text-zinc-900">Build Logs</span>
                      {["queued", "building", "deploying"].includes(selectedDeployment.status) && (
                        <span className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                          <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
                          Live
                        </span>
                      )}
                    </div>
                    <div className="h-72 overflow-y-auto bg-white px-3 py-2 font-mono">
                      {loadingDeploymentLogs && deploymentLogs.length === 0 && (
                        <p className="text-xs text-zinc-900">Waiting for logs…</p>
                      )}

                      {!loadingDeploymentLogs && deploymentLogsError && (
                        <p className="text-xs text-red-400">{deploymentLogsError}</p>
                      )}

                      {!loadingDeploymentLogs && !deploymentLogsError && deploymentLogs.length === 0 && (
                        <p className="text-xs text-zinc-900">No logs yet for this deployment.</p>
                      )}

                      {deploymentLogs.map((log) => (
                        <div key={log.id} className="flex gap-2 py-0.5 leading-5">
                          <span className="shrink-0 select-none text-[11px] text-zinc-900">
                            {new Date(log.timestamp).toLocaleTimeString()}
                          </span>
                          <span className={cn(
                            "text-xs break-all",
                            log.message.startsWith("$ ")
                              ? "text-cyan-400"
                              : log.level === "error"
                                ? "text-red-400"
                                : log.level === "warn"
                                  ? "text-yellow-400"
                                  : log.source === "platform"
                                    ? "text-purple-600"
                                    : "text-zinc-900"
                          )}>
                            {log.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Domains */}
          <TabsContent value="domains" className="space-y-4">
            <div className="flex flex-col gap-3 rounded-lg border p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium">Auto-assigned URL</p>
                  <p className="mt-0.5 font-mono text-xs text-muted-foreground">{project.assignedUrl}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="shrink-0 self-start sm:self-auto"
                  onClick={async () => {
                    await navigator.clipboard.writeText(project.assignedUrl)
                    setCopiedAssignedUrl(true)
                    setTimeout(() => setCopiedAssignedUrl(false), 1200)
                  }}
                >
                  <HugeiconsIcon icon={copiedAssignedUrl ? Tick02Icon : Copy01Icon} />
                  {copiedAssignedUrl ? "Copied" : "Copy URL"}
                </Button>
              </div>
              <Separator />
              {/* <div className="space-y-1.5 text-xs text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">DNS setup — </span>
                  Add a wildcard A record in your DNS provider:{" "}
                  <code className="rounded bg-muted px-1 py-0.5">A * → &lt;your-server-ip&gt;</code>
                </p>
                <p>
                  For custom domains, create{" "}
                  <code className="rounded bg-muted px-1 py-0.5">A &lt;hostname&gt; → &lt;your-server-ip&gt;</code>{" "}
                  then add the hostname in the card below.
                </p>
                <p className="text-yellow-600 dark:text-yellow-500">
                  If you see "no available server", your reverse proxy (e.g. Coolify, Caddy, Nginx) needs
                  an application entry pointing to this hostname.
                </p>
              </div> */}
            </div>

            <Card>
              <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Domains</CardTitle>
                  <CardDescription>Route traffic with managed SSL.</CardDescription>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="relative w-full sm:w-72">
                    <HugeiconsIcon icon={Search01Icon} className="pointer-events-none w-4 h-4 absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
                    <Input value={domainQuery} onChange={(e) => setDomainQuery(e.target.value)} placeholder="Search hostname" className="pl-8" />
                  </div>
                  <Button size="sm" onClick={() => setIsDomainDialogOpen(true)}>
                    <HugeiconsIcon icon={PlusSignIcon} />Add Domain
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {filteredDomains.length === 0 ? (
                  <div className="rounded-lg border border-dashed px-4 py-8 text-center text-xs text-muted-foreground">
                    No domains found.
                  </div>
                ) : (
                  filteredDomains.map((domain) => (
                    <div key={domain.id} className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-2">
                          <Link href={`https://${domain.hostname}`} target="_blank" className="font-medium hover:underline">
                            {domain.hostname}
                          </Link>
                          {domain.isPrimary && <Badge>Primary</Badge>}
                        </div>
                        <p className="text-[11px] text-muted-foreground capitalize">
                          {domain.environment}{domain.createdAt ? ` • added ${formatAgo(domain.createdAt)}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={SSL_BADGE[domain.sslStatus]}>SSL {domain.sslStatus}</Badge>
                        {!domain.isPrimary && (
                          <Button size="sm" variant="ghost" onClick={() => handleRemoveDomain(domain)}>
                            <HugeiconsIcon icon={Delete01Icon} />Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Environment */}
          <TabsContent value="env" className="space-y-4">
            <Card>
              <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Environment Variables</CardTitle>
                  <CardDescription>Runtime configuration per scope.</CardDescription>
                </div>
                <div className="flex w-full items-center gap-2 sm:w-auto">
                  <div className="relative w-full sm:w-72">
                    <HugeiconsIcon icon={Search01Icon} className="pointer-events-none w-4 h-4 absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground" />
                    <Input value={envQuery} onChange={(e) => setEnvQuery(e.target.value)} placeholder="Search key or scope" className="pl-8" />
                  </div>
                  <Button size="sm" onClick={() => setIsEnvDialogOpen(true)}>
                    <HugeiconsIcon icon={PlusSignIcon} />Add Variable
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                <div className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <HugeiconsIcon icon={Shield01Icon} />
                  Secret values stay masked. Copy to clipboard when needed.
                </div>

                {filteredEnvVars.length === 0 ? (
                  <div className="rounded-lg border border-dashed px-4 py-8 text-center text-xs text-muted-foreground">
                    No variables found.
                  </div>
                ) : (
                  <div className="divide-y rounded-lg border">
                    {filteredEnvVars.map((item) => {
                      const isRevealed = Boolean(revealedValues[item.id])
                      const isCopied = copiedEnvKey === item.key
                      return (
                        <div key={item.id} className="grid gap-3 p-3 text-xs sm:grid-cols-[2fr_2fr_1fr_auto] sm:items-center">
                          <div>
                            <p className="font-mono font-medium">{item.key}</p>
                            {item.updatedAt && (
                              <p className="text-[11px] text-muted-foreground">updated {formatAgo(item.updatedAt)}</p>
                            )}
                          </div>
                          <div className="font-mono text-muted-foreground">
                            {item.isSecret && !isRevealed ? maskValue(item.value) : item.value}
                          </div>
                          <div>
                            <Badge variant="outline" className="capitalize">{item.environment}</Badge>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {item.isSecret && (
                              <Button size="sm" variant="ghost" onClick={() => setRevealedValues((r) => ({ ...r, [item.id]: !r[item.id] }))}>
                                <HugeiconsIcon icon={ViewIcon} />{isRevealed ? "Hide" : "Reveal"}
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" onClick={() => handleCopyEnvValue(item)}>
                              <HugeiconsIcon icon={isCopied ? Tick02Icon : Copy01Icon} />
                              {isCopied ? "Copied" : "Copy"}
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => handleDeleteEnvVar(item)}>
                              <HugeiconsIcon icon={Delete01Icon} />Delete
                            </Button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings */}
          <TabsContent value="settings" className="space-y-4">
            {(settingsError || settingsSuccess) && (
              <div
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-4 py-3 text-sm",
                  settingsError
                    ? "border-destructive/40 bg-destructive/10 text-destructive"
                    : "border-primary/20 bg-primary/5 text-primary"
                )}
              >
                <HugeiconsIcon icon={settingsError ? Alert02Icon : Tick02Icon} className="shrink-0" />
                <span>{settingsError || settingsSuccess}</span>
                <button
                  className="ml-auto text-xs underline"
                  onClick={() => {
                    setSettingsError("")
                    setSettingsSuccess("")
                  }}
                >
                  Dismiss
                </button>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Repository Root Directory</CardTitle>
                <CardDescription>
                  Choose which folder in your GitHub repo should be built. Leave empty for repository root.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
                  <div className="space-y-1.5">
                    <Label htmlFor="root-directory">Root Directory</Label>
                    <Input
                      id="root-directory"
                      value={rootDirectoryInput}
                      onChange={(event) => {
                        setRootDirectoryInput(event.target.value)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      placeholder="apps/web"
                      disabled={project.sourceType !== "github" || isSavingRootDirectory}
                    />
                    <p className="text-xs text-muted-foreground">
                      Example monorepo path: apps/web. Empty means use the repository root.
                    </p>
                  </div>

                  <Button
                    size="sm"
                    onClick={handleSaveRootDirectory}
                    disabled={
                      project.sourceType !== "github" ||
                      isSavingRootDirectory ||
                      !hasRootDirectoryChanges
                    }
                    className="shrink-0"
                  >
                    {isSavingRootDirectory ? "Saving…" : "Save Root Directory"}
                  </Button>
                </div>

                {project.sourceType !== "github" && (
                  <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
                    Root directory is available for GitHub-backed projects only.
                  </div>
                )}

                {loadingRepositorySettings && (
                  <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
                    Inspecting repository build configuration…
                  </div>
                )}

                {!loadingRepositorySettings && buildConfigPreview && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-muted-foreground">Runtime</p>
                        <Badge variant="outline" className="mt-1">{buildConfigPreview.runtime}</Badge>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Framework</p>
                        <Badge variant="outline" className="mt-1">{buildConfigPreview.framework}</Badge>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Version</p>
                        <p className="mt-1 font-mono text-foreground">{buildConfigPreview.version}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Dockerfile Source</p>
                        <Badge variant="outline" className="mt-1">{buildConfigPreview.dockerfileSource}</Badge>
                      </div>
                    </div>

                    <div className="space-y-1 rounded-md border bg-muted/20 p-3 text-xs">
                      <p className="font-medium text-foreground">Detected Commands</p>
                      <p className="font-mono text-muted-foreground">
                        install: {buildConfigPreview.installCommand ?? "(none)"}
                      </p>
                      <p className="font-mono text-muted-foreground">
                        build: {buildConfigPreview.buildCommand ?? "(none)"}
                      </p>
                      <p className="font-mono text-muted-foreground">
                        start: {buildConfigPreview.startCommand ?? "(none)"}
                      </p>
                    </div>

                    {buildConfigPreview.warnings.length > 0 && (
                      <div className="rounded-md border border-amber-300/60 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        <p className="font-medium">Warnings</p>
                        {buildConfigPreview.warnings.map((warning, index) => (
                          <p key={`${index}-${warning}`} className="mt-1">• {warning}</p>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 rounded-md border bg-muted/10 p-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium">Dockerfile Editor</p>
                        <Button
                          size="sm"
                          onClick={handleSaveDockerfile}
                          disabled={
                            project.sourceType !== "github" ||
                            isSavingDockerfile ||
                            !hasDockerfileChanges
                          }
                        >
                          {isSavingDockerfile ? "Saving…" : "Save Dockerfile"}
                        </Button>
                      </div>
                      <textarea
                        value={dockerfileInput}
                        onChange={(event) => {
                          setDockerfileInput(event.target.value)
                          setSettingsError("")
                          setSettingsSuccess("")
                        }}
                        disabled={project.sourceType !== "github" || isSavingDockerfile}
                        spellCheck={false}
                        className="min-h-72 w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-[11px] leading-5 text-foreground"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use this to override the generated Dockerfile while debugging repository paths and COPY commands.
                      </p>
                    </div>
                  </div>
                )}

                {project.sourceType === "github" && (
                  <div className="space-y-3 rounded-lg border p-3">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">Repository Terminal</p>
                      <p className="text-xs text-muted-foreground">
                        Run safe repo commands to inspect folders before setting root directory or adjusting Dockerfile.
                      </p>
                    </div>

                    <div className="rounded-md border bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
                      Current path: <span className="font-mono text-foreground">{repositoryTerminalCwd}</span>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        value={repositoryTerminalCommand}
                        onChange={(event) => setRepositoryTerminalCommand(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault()
                            void handleRunRepositoryCommand()
                          }
                        }}
                        placeholder="Try: pwd, ls, cd src, cat Dockerfile"
                        disabled={isRunningRepositoryCommand}
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={handleRunRepositoryCommand}
                          disabled={isRunningRepositoryCommand || !repositoryTerminalCommand.trim()}
                        >
                          {isRunningRepositoryCommand ? "Running…" : "Run"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setRepositoryTerminalOutput([])}
                          disabled={repositoryTerminalOutput.length === 0 || isRunningRepositoryCommand}
                        >
                          Clear
                        </Button>
                      </div>
                    </div>

                    <div className="max-h-80 overflow-auto rounded-md border bg-zinc-950 px-3 py-3">
                      <pre className="whitespace-pre-wrap wrap-break-word font-mono text-[11px] leading-5 text-zinc-100">
                        {repositoryTerminalOutput.length > 0
                          ? repositoryTerminalOutput.join("\n\n")
                          : "Run 'help' to see available commands."}
                      </pre>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Build Runtime</CardTitle>
                <CardDescription>Control the Node version MiniCloud pins for Nixpacks builds.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)_auto] lg:items-end">
                  <div className="space-y-1.5">
                    <Label htmlFor="build-runtime-mode">Mode</Label>
                    <Select
                      value={buildRuntimeMode}
                      onValueChange={(value) => {
                        setBuildRuntimeMode(value as BuildRuntimeMode)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      disabled={!buildRuntimeSupported || isSavingBuildRuntime}
                    >
                      <SelectTrigger id="build-runtime-mode" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">Auto</SelectItem>
                        <SelectItem value="node20">Node 20</SelectItem>
                        <SelectItem value="node22">Node 22</SelectItem>
                        <SelectItem value="custom">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {buildRuntimeMode === "custom" ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="build-runtime-custom">Custom Node Version</Label>
                      <Input
                        id="build-runtime-custom"
                        value={buildRuntimeCustom}
                        onChange={(event) => {
                          setBuildRuntimeCustom(event.target.value)
                          setSettingsError("")
                          setSettingsSuccess("")
                        }}
                        placeholder="20.11.1"
                        disabled={!buildRuntimeSupported || isSavingBuildRuntime}
                      />
                    </div>
                  ) : (
                    <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
                      {buildRuntimeSummary}
                    </div>
                  )}

                  <Button
                    size="sm"
                    onClick={handleSaveBuildRuntime}
                    disabled={
                      !buildRuntimeSupported ||
                      isSavingBuildRuntime ||
                      !hasBuildRuntimeChanges ||
                      (buildRuntimeMode === "custom" && !normalizedBuildRuntimeCustom)
                    }
                    className="shrink-0"
                  >
                    {isSavingBuildRuntime ? "Saving…" : "Save Runtime"}
                  </Button>
                </div>

                {buildRuntimeMode === "custom" && (
                  <div className="rounded-lg border bg-muted/20 p-3 text-xs text-muted-foreground">
                    {buildRuntimeSummary}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  <span>Applies to GitHub projects built with Nixpacks.</span>
                  {project.buildRuntime?.nodeVersion && (
                    <span>
                      Effective Node version: <span className="font-mono text-foreground">{project.buildRuntime.nodeVersion}</span>
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Build Overrides</CardTitle>
                <CardDescription>Override auto-detected framework, build, and start commands.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="override-framework">Framework</Label>
                    <Input
                      id="override-framework"
                      value={frameworkOverrideInput}
                      onChange={(e) => {
                        setFrameworkOverrideInput(e.target.value)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      placeholder="nextjs, react, vue, django, etc."
                      disabled={project?.sourceType !== "github" || isSavingBuildOverrides}
                    />
                    <p className="text-xs text-muted-foreground">Leave empty to use auto-detection.</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="override-build-cmd">Build Command</Label>
                    <Input
                      id="override-build-cmd"
                      value={buildCommandOverrideInput}
                      onChange={(e) => {
                        setBuildCommandOverrideInput(e.target.value)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      placeholder="npm run build"
                      disabled={project?.sourceType !== "github" || isSavingBuildOverrides}
                    />
                    <p className="text-xs text-muted-foreground">Leave empty to skip the build phase.</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="override-start-cmd">Start Command</Label>
                    <Input
                      id="override-start-cmd"
                      value={startCommandOverrideInput}
                      onChange={(e) => {
                        setStartCommandOverrideInput(e.target.value)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      placeholder="npm start"
                      disabled={project?.sourceType !== "github" || isSavingBuildOverrides}
                    />
                    <p className="text-xs text-muted-foreground">Entrypoint for the running application.</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="override-port">Port</Label>
                    <Input
                      id="override-port"
                      value={portOverrideInput}
                      onChange={(e) => {
                        setPortOverrideInput(e.target.value)
                        setSettingsError("")
                        setSettingsSuccess("")
                      }}
                      placeholder="3000"
                      type="number"
                      min="1"
                      max="65535"
                      disabled={project?.sourceType !== "github" || isSavingBuildOverrides}
                    />
                    <p className="text-xs text-muted-foreground">Listen port for the application (1-65535).</p>
                  </div>

                  <Button
                    onClick={handleSaveBuildOverrides}
                    disabled={
                      project?.sourceType !== "github" ||
                      isSavingBuildOverrides ||
                      (frameworkOverrideInput === frameworkOverrideInitial &&
                        buildCommandOverrideInput === buildCommandOverrideInitial &&
                        startCommandOverrideInput === startCommandOverrideInitial &&
                        portOverrideInput === portOverrideInitial)
                    }
                  >
                    {isSavingBuildOverrides ? "Saving…" : "Save Build Overrides"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Import Environment Variables</CardTitle>
                <CardDescription>Import .env format content: KEY=value pairs, one per line.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {(envImportError || envImportSuccess) && (
                    <div
                      className={cn(
                        "flex items-center gap-2 rounded-lg border px-4 py-3 text-sm",
                        envImportError
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "border-primary/20 bg-primary/5 text-primary"
                      )}
                    >
                      <HugeiconsIcon icon={envImportError ? Alert02Icon : Tick02Icon} className="shrink-0" />
                      <span>{envImportError || envImportSuccess}</span>
                      <button
                        className="ml-auto text-xs underline"
                        onClick={() => {
                          setEnvImportError("")
                          setEnvImportSuccess("")
                        }}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="env-import-content">Environment Content</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isImportingEnv}
                        onClick={() => envImportFileInputRef.current?.click()}
                      >
                        Upload .env File
                      </Button>
                      <input
                        ref={envImportFileInputRef}
                        type="file"
                        accept=".env,.txt,text/plain"
                        onChange={handleUploadEnvFile}
                        className="hidden"
                      />
                      {envImportFileName && (
                        <span className="text-xs text-muted-foreground">Loaded: {envImportFileName}</span>
                      )}
                    </div>
                    <textarea
                      id="env-import-content"
                      value={envImportContent}
                      onChange={(e) => {
                        setEnvImportContent(e.target.value)
                        setEnvImportError("")
                        setEnvImportSuccess("")
                      }}
                      placeholder="DATABASE_URL=postgres://...&#10;API_KEY=secret123&#10;DEBUG=false"
                      disabled={isImportingEnv}
                      spellCheck={false}
                      className="min-h-32 w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-[11px] leading-5 text-foreground"
                    />
                    <p className="text-xs text-muted-foreground">
                      Paste .env file content or KEY=value pairs, one per line. Comments (lines starting with #) are ignored.
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="env-import-scope">Target Scope</Label>
                      <Select value={envImportEnvironment} onValueChange={(v) => setEnvImportEnvironment(v as EnvScope)}>
                        <SelectTrigger className="w-full" id="env-import-scope"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All (Production &amp; Preview)</SelectItem>
                          <SelectItem value="production">Production Only</SelectItem>
                          <SelectItem value="preview">Preview Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="env-import-secret">Mark as Secret</Label>
                      <Select value={envImportSecretDefault} onValueChange={(v) => setEnvImportSecretDefault(v as "yes" | "no")}>
                        <SelectTrigger className="w-full" id="env-import-secret"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="yes">Yes (default)</SelectItem>
                          <SelectItem value="no">No</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button onClick={handleImportEnvVars} disabled={isImportingEnv || !envImportContent.trim()}>
                    {isImportingEnv ? "Importing…" : "Import Variables"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Deployment Settings</CardTitle>
                <CardDescription>Configure automatic deployment behavior.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <p className="font-medium">Auto-redeploy on Push</p>
                    <p className="text-xs text-muted-foreground">Automatically deploy when code is pushed to the production branch</p>
                  </div>
                  <Button
                    variant={autoRedeploy ? "default" : "outline"}
                    size="sm"
                    onClick={handleToggleAutoRedeploy}
                    disabled={isUpdatingAutoRedeploy}
                    className="shrink-0"
                  >
                    {isUpdatingAutoRedeploy ? "Updating…" : autoRedeploy ? "Enabled" : "Disabled"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-destructive/30">
              <CardHeader>
                <CardTitle className="text-red-600">Danger Zone</CardTitle>
                <CardDescription>Irreversible actions.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center justify-between rounded-lg border border-destructive/30 p-4">
                  <div className="space-y-0.5">
                    <p className="font-medium">Delete Project</p>
                    <p className="text-xs text-muted-foreground">This will permanently delete the project and all deployments</p>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setIsDeleteDialogOpen(true)}
                    className="shrink-0"
                  >
                    <HugeiconsIcon icon={Delete01Icon} />Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* ── Deploy Dialog ── */}
      <Dialog open={isDeployDialogOpen} onOpenChange={(o) => { setIsDeployDialogOpen(o); if (!o) resetDeployForm() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Deployment</DialogTitle>
            <DialogDescription>Required: environment, branch, and commit message.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="dp-env">Environment *</Label>
              <Select value={deployForm.environment} onValueChange={(v) => setDeployForm((f) => ({ ...f, environment: v as DeploymentEnvironment }))}>
                <SelectTrigger className="w-full" id="dp-env"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production</SelectItem>
                  <SelectItem value="preview">Preview</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-branch">Branch *</Label>
              <Input id="dp-branch" value={deployForm.branch} onChange={(e) => setDeployForm((f) => ({ ...f, branch: e.target.value }))} placeholder="main" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dp-msg">Commit message *</Label>
              <Input id="dp-msg" value={deployForm.commitMessage} onChange={(e) => setDeployForm((f) => ({ ...f, commitMessage: e.target.value }))} placeholder="feat: ship new auth flow" />
            </div>
            {deployError && (
              <p className="inline-flex items-center gap-1 text-[11px] text-destructive">
                <HugeiconsIcon icon={Alert02Icon} />{deployError}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={deploying}>Cancel</Button></DialogClose>
            <Button onClick={handleCreateDeployment} disabled={deploying}>
              <HugeiconsIcon icon={PlayCircleIcon} />{deploying ? "Deploying…" : "Deploy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Domain Dialog ── */}
      <Dialog open={isDomainDialogOpen} onOpenChange={(o) => { setIsDomainDialogOpen(o); if (!o) resetDomainForm() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Domain</DialogTitle>
            <DialogDescription>Required: valid hostname and environment.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="dom-host">Hostname *</Label>
              <Input id="dom-host" value={domainForm.hostname} onChange={(e) => setDomainForm((f) => ({ ...f, hostname: e.target.value }))} placeholder="api.yourdomain.dev" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dom-env">Environment *</Label>
              <Select value={domainForm.environment} onValueChange={(v) => setDomainForm((f) => ({ ...f, environment: v as DeploymentEnvironment }))}>
                <SelectTrigger className="w-full" id="dom-env"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="production">Production</SelectItem>
                  <SelectItem value="preview">Preview</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dom-primary">Set as primary</Label>
              <Select value={domainForm.isPrimary} onValueChange={(v) => setDomainForm((f) => ({ ...f, isPrimary: v as "yes" | "no" }))}>
                <SelectTrigger className="w-full" id="dom-primary"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="no">No</SelectItem>
                  <SelectItem value="yes">Yes</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {domainError && (
              <p className="inline-flex items-center gap-1 text-[11px] text-destructive">
                <HugeiconsIcon icon={Alert02Icon} />{domainError}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={addingDomain}>Cancel</Button></DialogClose>
            <Button onClick={handleAddDomain} disabled={addingDomain}>
              <HugeiconsIcon icon={GlobeIcon} />{addingDomain ? "Adding…" : "Add Domain"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Env Var Dialog ── */}
      <Dialog open={isEnvDialogOpen} onOpenChange={(o) => { setIsEnvDialogOpen(o); if (!o) resetEnvForm() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Environment Variable</DialogTitle>
            <DialogDescription>Keys must be uppercase with underscores.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-key">Key *</Label>
              <Input id="ev-key" value={envForm.key} onChange={(e) => setEnvForm((f) => ({ ...f, key: e.target.value }))} placeholder="API_BASE_URL" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-val">Value *</Label>
              <Input id="ev-val" value={envForm.value} onChange={(e) => setEnvForm((f) => ({ ...f, value: e.target.value }))} placeholder="https://api.yourdomain.dev" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ev-scope">Environment *</Label>
                <Select value={envForm.environment} onValueChange={(v) => setEnvForm((f) => ({ ...f, environment: v as EnvScope }))}>
                  <SelectTrigger className="w-full" id="ev-scope"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="production">Production</SelectItem>
                    <SelectItem value="preview">Preview</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ev-secret">Secret</Label>
                <Select value={envForm.isSecret} onValueChange={(v) => setEnvForm((f) => ({ ...f, isSecret: v as "yes" | "no" }))}>
                  <SelectTrigger className="w-full" id="ev-secret"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="yes">Yes</SelectItem>
                    <SelectItem value="no">No</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {envError && (
              <p className="inline-flex items-center gap-1 text-[11px] text-destructive">
                <HugeiconsIcon icon={Alert02Icon} />{envError}
              </p>
            )}
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={addingEnv}>Cancel</Button></DialogClose>
            <Button onClick={handleAddEnvVar} disabled={addingEnv}>
              <HugeiconsIcon icon={PlusSignIcon} />{addingEnv ? "Saving…" : "Save Variable"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete Project Dialog ── */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600">Delete Project</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete the project and all its deployments.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm">
              Type <strong>{project?.name}</strong> to confirm deletion:
            </p>
            <Input
              value={deleteConfirmation}
              onChange={(e) => setDeleteConfirmation(e.target.value)}
              placeholder="Type project name here"
              className="border-destructive/50"
            />
          </div>
          <DialogFooter>
            <DialogClose asChild><Button variant="outline" disabled={isDeleting}>Cancel</Button></DialogClose>
            <Button
              variant="destructive"
              onClick={handleDeleteProject}
              disabled={isDeleting || deleteConfirmation !== project?.name}
            >
              <HugeiconsIcon icon={Delete01Icon} />
              {isDeleting ? "Deleting…" : "Delete Project"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
