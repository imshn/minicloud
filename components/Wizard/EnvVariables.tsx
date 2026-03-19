"use client"

import React, { useState } from "react"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Add01Icon, Delete01Icon, InformationCircleIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { projectsApi } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"

export function EnvVariables({ data, onNext, onBack }: { data: any, onNext: (data: any) => void, onBack: () => void }) {
  const { user } = useAuth()
  const [envs, setEnvs] = useState<{key: string, value: string}[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const addEnv = () => setEnvs([...envs, { key: "", value: "" }])
  const removeEnv = (index: number) => setEnvs(envs.filter((_, i) => i !== index))
  const updateEnv = (index: number, k: string, v: string) => {
    const newEnvs = [...envs]
    newEnvs[index] = { key: k, value: v }
    setEnvs(newEnvs)
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = async (event) => {
      const content = event.target?.result as string
      try {
        const res = await projectsApi.handleEnvUpload(content)
        if (res.success) {
          const newEnvs = Object.entries(res.envVars).map(([key, value]) => ({ key, value }))
          setEnvs(prev => [...prev, ...newEnvs])
        }
      } catch (err) {
        setError("Failed to parse .env file")
      }
    }
    reader.readAsText(file)
  }

  const handleDeploy = async () => {
    setLoading(true)
    setError("")
    
    const envObj = envs.reduce((acc, curr) => {
      if (curr.key) acc[curr.key] = curr.value
      return acc
    }, {} as Record<string, string>)

    try {
      // Build the payload matching what the backend expects
      const payload = {
        name: data.name,
        workspaceId: user?.workspaceId,
        frameworkHint: data.framework,
        source: {
          type: data.type || 'github',
          repoName: data.fullName || data.repoName,
          repoUrl: data.repoUrl,
          branch: data.branch || data.defaultBranch || 'main',
        },
        envVars: envObj,
      }

      const res = await projectsApi.create(payload)

      if (res.success) {
        onNext({ ...data, projectId: res.projectId, liveUrl: res.liveUrl, envs })
      } else {
        setError("Deployment initialization failed")
      }
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Environment Variables</h3>
          <Button variant="outline" size="sm" onClick={addEnv}>
            <HugeiconsIcon icon={Add01Icon} className="mr-2" />
            Add
          </Button>
        </div>

        <div className="space-y-1 p-3 rounded-lg bg-blue-50/50 border border-blue-100 text-blue-900 text-[11px] flex gap-2 items-start">
           <HugeiconsIcon icon={InformationCircleIcon} className="size-4 shrink-0 mt-0.5" />
           <p>We will automatically add <b>PORT</b> and <b>NODE_ENV=production</b> for you.</p>
        </div>

        <div className="max-h-[200px] overflow-y-auto space-y-2 pr-2">
          {envs.map((env, i) => (
            <div key={i} className="flex gap-2">
              <Input placeholder="KEY" value={env.key} onChange={(e) => updateEnv(i, e.target.value, env.value)} className="h-8 text-xs font-mono" />
              <Input placeholder="VALUE" type="password" value={env.value} onChange={(e) => updateEnv(i, env.key, e.target.value)} className="h-8 text-xs font-mono" />
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => removeEnv(i)}>
                <HugeiconsIcon icon={Delete01Icon} className="size-4" />
              </Button>
            </div>
          ))}
          {envs.length === 0 && (
            <p className="text-xs text-center text-muted-foreground py-8">No environment variables added.</p>
          )}
        </div>

        <div className="pt-2">
           <Label htmlFor="env-upload" className="cursor-pointer">
             <div className="w-full flex items-center justify-center py-2 px-4 border border-dashed rounded-md text-xs hover:bg-muted/50 transition-colors">
               Upload .env file
             </div>
             <input type="file" id="env-upload" className="hidden" onChange={handleFileUpload} />
           </Label>
        </div>
        {error && <p className="text-[11px] text-destructive text-center">{error}</p>}
      </div>

      <div className="flex justify-between pt-4">
        <Button variant="ghost" onClick={onBack} disabled={loading}>Back</Button>
        <Button 
          onClick={handleDeploy} 
          disabled={loading}
          className="bg-primary hover:scale-[1.02] active:scale-[0.98] transition-all pulse-animation"
        >
          {loading ? "Initializing..." : "Deploy Project"}
        </Button>
      </div>

      <style jsx>{`
        .pulse-animation {
          animation: pulse 2s infinite;
        }
        @keyframes pulse {
          0% { box-shadow: 0 0 0 0 rgba(var(--primary), 0.4); }
          70% { box-shadow: 0 0 0 10px rgba(var(--primary), 0); }
          100% { box-shadow: 0 0 0 0 rgba(var(--primary), 0); }
        }
      `}</style>
    </div>
  )
}
