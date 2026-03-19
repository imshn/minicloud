"use client"

import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import type { GitHubRepoInsights } from "@/lib/types"

export default function ProjectConfiguration() {
  const params = useParams()
  const projectId = params?.project_id as string

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [rootDirectory, setRootDirectory] = useState("")
  const [originalRootDirectory, setOriginalRootDirectory] = useState("")
  const [buildConfig, setBuildConfig] = useState<GitHubRepoInsights | null>(null)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    async function fetchSettings() {
      try {
        setLoading(true)
        setError("")
        const response = await fetch(`/api/projects/${projectId}/settings`)
        if (!response.ok) throw new Error("Failed to fetch project settings")
        
        const data = await response.json()
        setRootDirectory(data.rootDirectory || "")
        setOriginalRootDirectory(data.rootDirectory || "")
        setBuildConfig(data.buildConfig)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load settings")
      } finally {
        setLoading(false)
      }
    }

    if (projectId) fetchSettings()
  }, [projectId])

  const handleSave = async () => {
    if (rootDirectory === originalRootDirectory) {
      setError("No changes to save")
      return
    }

    try {
      setSaving(true)
      setError("")
      setSuccess(false)

      const response = await fetch(`/api/projects/${projectId}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rootDirectory }),
      })

      if (!response.ok) throw new Error("Failed to save settings")

      setOriginalRootDirectory(rootDirectory)
      setSuccess(true)
      setTimeout(() => setSuccess(false), 3000)

      // Refresh build config
      const settingsResponse = await fetch(`/api/projects/${projectId}/settings`)
      if (settingsResponse.ok) {
        const data = await settingsResponse.json()
        setBuildConfig(data.buildConfig)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings")
    } finally {
      setSaving(false)
    }
  }

  const hasChanges = rootDirectory !== originalRootDirectory

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <div className="inline-block">⏳</div>
          <p className="text-muted-foreground mt-2">Loading configuration...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">
          ⚙️ Project Configuration
        </h1>
        <p className="text-muted-foreground mt-2">
          Manage your project's build configuration and settings
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {success && (
        <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 flex items-center gap-2">
          <span className="text-green-600 shrink-0">✓</span>
          <p className="text-sm text-green-800">
            Settings saved successfully and build configuration has been updated
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Repository Configuration</CardTitle>
          <CardDescription>
            Configure how your repository is built and deployed
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rootDirectory">Monorepo Root Directory</Label>
            <Input
              id="rootDirectory"
              placeholder="e.g., apps/web or . for repo root"
              value={rootDirectory}
              onChange={(e) => setRootDirectory(e.target.value)}
              className="font-mono"
            />
            <p className="text-sm text-muted-foreground">
              Leave empty for repository root. For monorepos, specify the application directory (e.g., apps/web, packages/api)
            </p>
          </div>

          {buildConfig && (
            <div className="mt-6 p-4 bg-slate-50 rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Detected Build Configuration</h3>
                {hasChanges && (
                  <Badge variant="outline" className="bg-amber-50">
                    Pending save
                  </Badge>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Runtime</p>
                  <Badge variant="secondary" className="mt-1">
                    {buildConfig.detectedRuntime}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Framework</p>
                  <Badge variant="secondary" className="mt-1">
                    {buildConfig.detectedFramework || "Custom"}
                  </Badge>
                </div>
                <div>
                  <p className="text-muted-foreground">Version</p>
                  <p className="font-mono text-xs mt-1">{buildConfig.detectedVersion}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Package Manager</p>
                  <Badge variant="secondary" className="mt-1">
                    {buildConfig.packageManager || "None"}
                  </Badge>
                </div>
              </div>

              {buildConfig.warnings && buildConfig.warnings.length > 0 && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded text-sm text-amber-800">
                  <p className="font-semibold mb-2">Warnings:</p>
                  <ul className="list-disc list-inside space-y-1">
                    {buildConfig.warnings.map((warning, i) => (
                      <li key={i}>{warning}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="space-y-2 mt-4 border-t pt-4">
                <details className="cursor-pointer">
                  <summary className="text-sm font-semibold hover:text-primary">
                    Generated Dockerfile
                  </summary>
                  <div className="mt-2 max-h-96 overflow-auto rounded bg-slate-900 text-slate-100 p-3 text-xs font-mono border">
                    <pre className="whitespace-pre-wrap">{buildConfig.dockerfile}</pre>
                  </div>
                </details>
              </div>
            </div>
          )}

          <div className="flex gap-2 pt-4">
            <Button
              onClick={handleSave}
              disabled={!hasChanges || saving}
            >
              {saving ? "Saving..." : "Save Configuration"}
            </Button>
            {hasChanges && (
              <Button
                variant="outline"
                onClick={() => setRootDirectory(originalRootDirectory)}
              >
                Cancel
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

