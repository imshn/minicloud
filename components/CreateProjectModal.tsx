"use client"

import React, { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { HugeiconsIcon } from "@hugeicons/react"
import {
  Add01Icon,
  Alert02Icon,
  GithubIcon,
  Search01Icon,
  Tick02Icon,
  GitBranchIcon,
  RefreshIcon,
  Link04Icon,
} from "@hugeicons/core-free-icons"

import { githubApi, projectsApi, ApiError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type { GitHubRepo, GitHubRepoInsights } from "@/lib/types"

const FRAMEWORKS = [
  { value: "nextjs", label: "Next.js" },
  { value: "static", label: "Static HTML/CSS" },
  { value: "react", label: "React" },
  { value: "vite", label: "Vite" },
  { value: "astro", label: "Astro" },
  { value: "sveltekit", label: "SvelteKit" },
  { value: "remix", label: "Remix" },
  { value: "express", label: "Node.js / Express" },
  { value: "nestjs", label: "NestJS" },
  { value: "fastapi", label: "FastAPI" },
  { value: "django", label: "Django" },
  { value: "flask", label: "Flask" },
  { value: "laravel", label: "Laravel" },
  { value: "docker", label: "Docker (custom)" },
]

function fallbackFramework(language?: string, repoName?: string) {
  const source = `${repoName ?? ""} ${language ?? ""}`.toLowerCase()
  if (source.includes("html") || source.includes("css") || source.includes("static")) {
    return "static"
  }
  if (source.includes("next")) return "nextjs"
  if (source.includes("nest")) return "nestjs"
  if (source.includes("express")) return "express"
  if (source.includes("fastapi") || source.includes("python")) return "fastapi"
  if (source.includes("django")) return "django"
  if (source.includes("react")) return "react"
  if (source.includes("javascript") || source.includes("typescript")) return "vite"
  return "docker"
}

function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B"
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

type Step = "repo" | "configure"

interface Props {
  onCreated?: (projectId: string) => void
}

export default function CreateProjectModal({ onCreated }: Props) {
  const router = useRouter()
  const { user } = useAuth()

  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>("repo")

  // GitHub state
  const [githubConnected, setGithubConnected] = useState(false)
  const [repos, setRepos] = useState<GitHubRepo[]>([])
  const [repoSearch, setRepoSearch] = useState("")
  const [loadingRepos, setLoadingRepos] = useState(false)
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepo | null>(null)
  const [repoInsights, setRepoInsights] = useState<GitHubRepoInsights | null>(null)
  const [loadingInsights, setLoadingInsights] = useState(false)
  const [awaitingInsights, setAwaitingInsights] = useState(false)

  // Project config
  const [projectName, setProjectName] = useState("")
  const [branch, setBranch] = useState("")
  const [rootDirectory, setRootDirectory] = useState("")
  const [rootDirectoryTouched, setRootDirectoryTouched] = useState(false)
  const [framework, setFramework] = useState("")
  const [frameworkTouched, setFrameworkTouched] = useState(false)

  // Submission
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const insightsRequestIdRef = useRef(0)

  const fetchGithubStatus = useCallback(async () => {
    try {
      const status = await githubApi.status()
      setGithubConnected(status.connected)
    } catch {
      // not critical
    }
  }, [])

  const fetchRepos = useCallback(async (q?: string) => {
    if (!user?.id) {
      setRepos([])
      return
    }

    setLoadingRepos(true)
    try {
      const data = await githubApi.repos(q)
      setGithubConnected(data.connected)
      setRepos(data.repositories)
    } catch {
      setRepos([])
    } finally {
      setLoadingRepos(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (!open) return
    fetchGithubStatus()
    if (githubConnected) fetchRepos()
  }, [open, githubConnected, fetchGithubStatus, fetchRepos])

  useEffect(() => {
    if (!githubConnected) return
    const timer = setTimeout(() => fetchRepos(repoSearch || undefined), 300)
    return () => clearTimeout(timer)
  }, [repoSearch, githubConnected, fetchRepos])

  const hydrateRepoInsights = useCallback(
    async (repo: GitHubRepo, branchName: string, rootDir: string) => {
      const requestId = ++insightsRequestIdRef.current
      setAwaitingInsights(true)
      setLoadingInsights(true)

      try {
        const insights = await githubApi.repositoryInsights(repo.fullName, {
          branch: branchName.trim() || undefined,
          rootDirectory: rootDir.trim() || undefined,
        })

        if (requestId !== insightsRequestIdRef.current) return

        setRepoInsights(insights)
        if (!frameworkTouched) {
          setFramework(
            insights.detectedFramework || fallbackFramework(repo.language, repo.fullName)
          )
        }
      } catch {
        if (requestId !== insightsRequestIdRef.current) return

        setRepoInsights(null)
        if (!frameworkTouched) {
          setFramework(fallbackFramework(repo.language, repo.fullName))
        }
      } finally {
        if (requestId === insightsRequestIdRef.current) {
          setLoadingInsights(false)
          setAwaitingInsights(false)
        }
      }
    },
    [frameworkTouched]
  )

  async function selectRepo(repo: GitHubRepo) {
    if (repo.private) {
      setError("Private repositories are not supported. Please choose a public repository.")
      return
    }

    setSelectedRepo(repo)
    setProjectName(repo.name)
    setRepoInsights(null)
    setAwaitingInsights(true)
    setError("")
    setFrameworkTouched(false)
    setBranch(repo.defaultBranch || "main")
    setRootDirectory("")
    setRootDirectoryTouched(false)
    setFramework(fallbackFramework(repo.language, repo.fullName))
    setStep("configure")
  }

  useEffect(() => {
    if (step !== "configure" || !selectedRepo) return

    const branchName = branch.trim() || selectedRepo.defaultBranch || "main"
    const rootDir = rootDirectoryTouched ? rootDirectory : ""
    setAwaitingInsights(true)

    const timer = setTimeout(() => {
      void hydrateRepoInsights(selectedRepo, branchName, rootDir)
    }, 300)

    return () => clearTimeout(timer)
  }, [branch, hydrateRepoInsights, rootDirectory, rootDirectoryTouched, selectedRepo, step])

  async function handleCreate() {
    if (!selectedRepo || !projectName.trim() || !branch.trim()) {
      setError("Project name and branch are required")
      return
    }
    if (selectedRepo.private) {
      setError("Private repositories are not supported. Please choose a public repository.")
      return
    }
    if (isInspectingRepository) {
      setError("Repository inspection is still running. Please wait for detection to finish.")
      return
    }
    if (!user?.workspaceId) {
      setError("No workspace found — complete onboarding first")
      return
    }

    setError("")
    setSubmitting(true)
    try {
      const project = await projectsApi.create({
        workspaceId: user.workspaceId,
        name: projectName.trim(),
        frameworkHint: framework || undefined,
        source: {
          type: "github",
          repoId: selectedRepo.id,
          repoName: selectedRepo.fullName,
          branch: branch.trim(),
          ...(rootDirectoryTouched && rootDirectory.trim()
            ? { rootDirectory: rootDirectory.trim() }
            : {}),
        },
      })
      setOpen(false)
      resetState()
      if (onCreated) {
        onCreated(project.projectId)
      } else {
        router.push(`/projects/${project.projectId}`)
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create project")
    } finally {
      setSubmitting(false)
    }
  }

  function resetState() {
    insightsRequestIdRef.current += 1
    setStep("repo")
    setSelectedRepo(null)
    setRepoInsights(null)
    setLoadingInsights(false)
    setAwaitingInsights(false)
    setProjectName("")
    setBranch("")
    setRootDirectory("")
    setRootDirectoryTouched(false)
    setFramework("")
    setFrameworkTouched(false)
    setRepoSearch("")
    setError("")
  }

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) resetState()
  }

  const isInspectingRepository = loadingInsights || awaitingInsights
  const filteredRepos = repos.filter(
    (r) => !r.private && r.fullName.toLowerCase().includes(repoSearch.toLowerCase())
  )

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <HugeiconsIcon icon={Add01Icon} />
          Create Project
        </Button>
      </DialogTrigger>

      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {step === "repo" ? "Select a Repository" : "Configure Project"}
          </DialogTitle>
          <DialogDescription>
            {step === "repo"
              ? "Pick a GitHub repository to deploy."
              : `Deploying ${selectedRepo?.fullName}`}
          </DialogDescription>
        </DialogHeader>

        {/* ── STEP 1: Repo picker ── */}
        {step === "repo" && (
          <div className="space-y-3">
            {!githubConnected ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-8 text-center">
                <HugeiconsIcon icon={GithubIcon} className="size-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Connect your GitHub account to import repositories.
                </p>
                <Button
                  size="sm"
                  onClick={() => {
                    window.location.href = githubApi.connectUrl()
                  }}
                >
                  <HugeiconsIcon icon={Link04Icon} />
                  Connect GitHub
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <HugeiconsIcon
                      icon={Search01Icon}
                      className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={repoSearch}
                      onChange={(e) => setRepoSearch(e.target.value)}
                      placeholder="Search repositories…"
                      className="pl-8"
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => fetchRepos(repoSearch || undefined)}
                    disabled={loadingRepos}
                  >
                    <HugeiconsIcon icon={RefreshIcon} />
                  </Button>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y rounded-lg border">
                  {loadingRepos && (
                    <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                      Loading repositories…
                    </div>
                  )}
                  {!loadingRepos && filteredRepos.length === 0 && (
                    <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                      No repositories found.
                    </div>
                  )}
                  {!loadingRepos &&
                    filteredRepos.map((repo) => (
                      <button
                        key={repo.id}
                        type="button"
                        onClick={() => {
                          void selectRepo(repo)
                        }}
                        disabled={repo.private}
                        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <div>
                          <p className="font-medium">{repo.fullName}</p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                            <HugeiconsIcon icon={GitBranchIcon} className="size-3" />
                            {repo.defaultBranch}
                            {repo.language && (
                              <>
                                <span className="mx-1">·</span>
                                {repo.language}
                              </>
                            )}
                          </p>
                        </div>
                        {repo.private && (
                          <Badge variant="outline" className="text-[10px]">
                            Private (unsupported)
                          </Badge>
                        )}
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* ── STEP 2: Configure ── */}
        {step === "configure" && (
          <div className="min-w-0 space-y-4">
            {isInspectingRepository && (
              <p className="text-xs text-muted-foreground">
                Inspecting runtime, framework, root candidates, and Dockerfile strategy...
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cp-name">Project Name *</Label>
              <Input
                id="cp-name"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="my-awesome-app"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-branch">Production Branch *</Label>
              <Input
                id="cp-branch"
                list="cp-branch-options"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
              />
              {repoInsights?.branches?.length ? (
                <datalist id="cp-branch-options">
                  {repoInsights.branches.map((branchName) => (
                    <option key={branchName} value={branchName} />
                  ))}
                </datalist>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-root-directory">Root Directory</Label>
              <Input
                id="cp-root-directory"
                value={rootDirectory}
                onChange={(e) => {
                  setRootDirectoryTouched(true)
                  setRootDirectory(e.target.value)
                }}
                placeholder="Leave empty (repository root)"
                autoComplete="off"
              />
              <p className="text-[11px] text-muted-foreground">
                Optional for monorepos. Leave empty to inspect the repository root.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cp-framework">Framework</Label>
              <Select
                value={framework}
                onValueChange={(value) => {
                  setFramework(value)
                  setFrameworkTouched(true)
                }}
              >
                <SelectTrigger id="cp-framework" className="w-full">
                  <SelectValue placeholder="Auto-detect" />
                </SelectTrigger>
                <SelectContent>
                  {FRAMEWORKS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {repoInsights?.detectedFramework ? (
                <p className="text-[11px] text-muted-foreground">
                  Auto-detected framework: {repoInsights.detectedFramework}
                </p>
              ) : null}
            </div>

            {repoInsights ? (
              <div className="min-w-0 space-y-3 rounded-md border bg-muted/20 px-3 py-3 text-xs">
                <div className="flex flex-wrap gap-2">
                  <Badge variant="outline" className="capitalize">{repoInsights.detectedRuntime}</Badge>
                  <Badge variant="outline">{repoInsights.detectedFramework}</Badge>
                  <Badge variant="outline">v{repoInsights.detectedVersion}</Badge>
                  <Badge variant="outline">
                    {repoInsights.dockerfileSource === "repository"
                      ? "Repository Dockerfile"
                      : "Generated Dockerfile"}
                  </Badge>
                  {repoInsights.packageManager ? (
                    <Badge variant="outline">{repoInsights.packageManager}</Badge>
                  ) : null}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Install</p>
                    <p className="mt-1 font-mono text-[11px] wrap-break-word">
                      {repoInsights.installCommand || "n/a"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Build</p>
                    <p className="mt-1 font-mono text-[11px] wrap-break-word">
                      {repoInsights.buildCommand || "skip"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Start</p>
                    <p className="mt-1 font-mono text-[11px] wrap-break-word">
                      {repoInsights.startCommand || "n/a"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">Port</p>
                    <p className="mt-1 font-mono text-[11px]">{repoInsights.exposedPort}</p>
                  </div>
                </div>

                {repoInsights.warnings.length > 0 ? (
                  <div className="space-y-1 rounded-md border border-amber-500/30 bg-amber-50 px-3 py-2 text-amber-900">
                    {repoInsights.warnings.map((warning, index) => (
                      <p key={`${index}-${warning}`} className="wrap-break-word">
                        {warning}
                      </p>
                    ))}
                  </div>
                ) : null}

                {repoInsights.rootCandidates.length > 0 ? (
                  <div className="space-y-1.5 rounded-md border bg-muted/20 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Suggested monorepo roots</p>
                    <div className="flex flex-wrap gap-1.5">
                      {repoInsights.rootCandidates.map((candidate) => (
                        <Button
                          key={candidate || "repository-root"}
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => {
                            setRootDirectoryTouched(true)
                            setRootDirectory(candidate)
                          }}
                        >
                          {candidate || "."}
                        </Button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="rounded-md border bg-muted/20 px-3 py-2 text-[11px] text-muted-foreground">
                  Estimated build context: <span className="font-mono text-foreground">{formatBytes(repoInsights.buildContextBytes)}</span>
                  {repoInsights.buildContextBytes > 0 && repoInsights.buildContextBytes < 50 * 1024 && (
                    <span className="ml-1 text-amber-700">(likely too small for a valid app root)</span>
                  )}
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-foreground">Dockerfile Preview</p>
                    {repoInsights.rootDirectory ? (
                      <Badge variant="outline">root: {repoInsights.rootDirectory}</Badge>
                    ) : null}
                  </div>
                  <pre className="max-h-72 overflow-auto rounded-md border bg-background px-3 py-3 font-mono text-[11px] leading-5 text-foreground whitespace-pre-wrap wrap-break-word">
                    {repoInsights.dockerfile}
                  </pre>
                </div>
              </div>
            ) : null}

            {repoInsights?.latestCommit ? (
              <div className="rounded-md border bg-muted/30 px-3 py-2 text-xs">
                <p className="font-medium text-foreground">Latest commit</p>
                <p className="mt-1 text-muted-foreground">{repoInsights.latestCommit.message}</p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {repoInsights.latestCommit.sha.slice(0, 7)} by {repoInsights.latestCommit.author} on{" "}
                  {new Date(repoInsights.latestCommit.date).toLocaleString()}
                </p>
              </div>
            ) : null}

            {selectedRepo?.private ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Private repositories are not supported in this flow. Make the repository public and retry.
              </div>
            ) : null}

            {error && (
              <p className="inline-flex items-center gap-1 text-[11px] text-destructive">
                <HugeiconsIcon icon={Alert02Icon} />
                {error}
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === "configure" && (
            <Button
              variant="outline"
              onClick={() => setStep("repo")}
              disabled={submitting || isInspectingRepository}
            >
              Back
            </Button>
          )}
          {step === "configure" && (
            <Button
              onClick={handleCreate}
              disabled={
                submitting ||
                isInspectingRepository ||
                !projectName.trim() ||
                !branch.trim() ||
                Boolean(selectedRepo?.private)
              }
            >
              {submitting ? (
                "Creating…"
              ) : isInspectingRepository ? (
                "Inspecting repository…"
              ) : (
                <>
                  <HugeiconsIcon icon={Tick02Icon} />
                  Create & Deploy
                </>
              )}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}