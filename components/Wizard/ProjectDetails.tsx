"use client"

import React, { useState, useEffect } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { HugeiconsIcon } from "@hugeicons/react"
import { GitBranchIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { projectsApi } from "@/lib/api"

export function ProjectDetails({ data, onNext, onBack }: { data: any, onNext: (data: any) => void, onBack: () => void }) {
  const [name, setName] = useState(data.name || data.repoName || "")
  const [branch, setBranch] = useState(data.branch || "main")
  const [framework, setFramework] = useState(data.framework || "nextjs")
  const [runtime, setRuntime] = useState(data.runtime || "node")
  const [loading, setLoading] = useState(false)
  const [detectionResult, setDetectionResult] = useState<any>(null)

  useEffect(() => {
    const detect = async () => {
      setLoading(true)
      try {
        const res = await projectsApi.detectFramework(data.repoUrl, branch)
        if (res.success) {
          setFramework(res.data.framework)
          setRuntime(res.data.runtime)
          setDetectionResult(res.data)
          setName(data.name || data.repoName)
        }
      } catch (err) {
        console.error("Framework detection failed", err)
      } finally {
        setLoading(false)
      }
    }
    detect()
  }, [data.repoUrl, branch])

  const handleSubmit = () => {
    onNext({ ...data, name, branch, framework, runtime, runtimeVersion: detectionResult?.version || "20" })
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">Project Name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          <p className="text-[10px] text-muted-foreground">URL: https://{name || "project"}.imshn.cloud</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="branch">Production Branch</Label>
          <div className="relative">
             <HugeiconsIcon icon={GitBranchIcon} className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
             <Input id="branch" value={branch} onChange={(e) => setBranch(e.target.value)} className="pl-10" />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Detected Framework</Label>
          <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
             <div className="size-8 rounded bg-background border flex items-center justify-center font-bold">
               {loading ? "..." : framework.charAt(0).toUpperCase()}
             </div>
             <div className="flex-1">
               <p className="text-sm font-medium capitalize">{loading ? "Detecting..." : framework}</p>
               <p className="text-xs text-muted-foreground">
                 {loading ? "Analyzing repository..." : `${runtime.charAt(0).toUpperCase() + runtime.slice(1)} ${detectionResult?.version || "20.x"} detected`}
               </p>
             </div>
             {!loading && <Badge variant="secondary">Auto</Badge>}
          </div>
        </div>
      </div>

      <div className="flex justify-between pt-4">
        <Button variant="ghost" onClick={onBack}>Back</Button>
        <Button onClick={handleSubmit}>Continue</Button>
      </div>
    </div>
  )
}
