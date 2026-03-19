"use client"

import React, { useState, useEffect, useCallback } from "react"
import { GithubIcon, Link04Icon, Search01Icon, GitBranchIcon, RefreshIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { githubApi } from "@/lib/api"
import type { GitHubRepo } from "@/lib/types"
import { useAuth } from "@/lib/auth-context"

export function GithubImport({ onNext }: { onNext: (data: any) => void }) {
  const { user } = useAuth()
  const [url, setUrl] = useState("")
  const [loading, setLoading] = useState(false)

  // Account state
  const [connected, setConnected] = useState<boolean | null>(null)
  const [repos, setRepos] = useState<GitHubRepo[]>([])
  const [loadingRepos, setLoadingRepos] = useState(false)
  const [repoSearch, setRepoSearch] = useState("")

  const fetchStatus = useCallback(async () => {
    try {
      const status = await githubApi.status()
      setConnected(status.connected)
      if (status.connected) {
        fetchRepos()
      }
    } catch (err) {
      setConnected(false)
    }
  }, [])

  const fetchRepos = useCallback(async (q?: string) => {
    setLoadingRepos(true)
    try {
      const data = await githubApi.repos(q)
      setConnected(data.connected)
      setRepos(data.repositories)
    } catch (err) {
      // not critical
    } finally {
      setLoadingRepos(false)
    }
  }, [])

  useEffect(() => {
    fetchStatus()
  }, [fetchStatus])

  const handleUrlSubmit = () => {
    setLoading(true)
    setTimeout(() => {
      onNext({ repoUrl: url, repoName: url.split("/").pop(), type: "public" })
      setLoading(false)
    }, 1000)
  }

  const handleConnect = () => {
    window.location.href = githubApi.connectUrl()
  }

  const selectRepo = (repo: GitHubRepo) => {
    onNext({
      repoUrl: `https://github.com/${repo.fullName}`,
      repoName: repo.name,
      fullName: repo.fullName,
      defaultBranch: repo.defaultBranch,
      type: "github",
      repoId: repo.id
    })
  }

  const filteredRepos = repos.filter(r =>
    r.fullName.toLowerCase().includes(repoSearch.toLowerCase())
  )

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h3 className="text-xl font-semibold">Connect Repository</h3>
        <p className="text-muted-foreground text-sm">Select a repository to import from GitHub.</p>
      </div>

      <Tabs defaultValue="url" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="url">Public URL</TabsTrigger>
          <TabsTrigger value="account">Your Account</TabsTrigger>
        </TabsList>

        <TabsContent value="url" className="mt-6">
          <Card className="border-dashed">
            <CardContent className="pt-6 space-y-4">
              <div className="relative">
                <HugeiconsIcon icon={GithubIcon} className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
                <Input
                  placeholder="https://github.com/user/repo"
                  className="pl-10"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={!url || loading}
                onClick={handleUrlSubmit}
              >
                {loading ? "Fetching Repository..." : "Connect Repository"}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="account" className="mt-6">
          {!connected ? (
            <div className="flex flex-col items-center justify-center p-8 border rounded-lg border-dashed space-y-4">
               <HugeiconsIcon icon={GithubIcon} className="size-10 text-muted-foreground" />
               <p className="text-sm text-center text-muted-foreground">Select from your GitHub account repositories.</p>
               <Button variant="outline" size="sm" onClick={handleConnect}>
                 <HugeiconsIcon icon={Link04Icon} className="mr-2" />
                 Connect GitHub
               </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <HugeiconsIcon icon={Search01Icon} className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search repositories..."
                    className="pl-9"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                  />
                </div>
                <Button variant="outline" size="icon" onClick={() => fetchRepos()} disabled={loadingRepos}>
                  <HugeiconsIcon icon={RefreshIcon} className={loadingRepos ? "animate-spin" : ""} />
                </Button>
              </div>

              <div className="max-h-[300px] overflow-y-auto border rounded-lg divide-y bg-card">
                {loadingRepos && repos.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">Loading repositories...</div>
                ) : filteredRepos.length === 0 ? (
                  <div className="p-8 text-center text-sm text-muted-foreground">No repositories found.</div>
                ) : (
                  filteredRepos.map(repo => (
                    <button
                      key={repo.id}
                      className="w-full p-4 text-left hover:bg-muted/50 transition-colors flex items-center justify-between group"
                      onClick={() => selectRepo(repo)}
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{repo.fullName}</p>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <HugeiconsIcon icon={GitBranchIcon} className="size-3" />
                            {repo.defaultBranch}
                          </span>
                          {repo.language && <span>{repo.language}</span>}
                        </div>
                      </div>
                      <Badge variant="secondary" className="opacity-0 group-hover:opacity-100 transition-opacity">Import</Badge>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  )
}
