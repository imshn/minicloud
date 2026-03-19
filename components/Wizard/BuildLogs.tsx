"use client"

import React, { useEffect, useState, useRef } from "react"
import { client } from "@/lib/appwrite-client"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"

interface BuildLogsProps {
  projectId: string
  deploymentId: string
}

const DATABASE_ID = "platform-db";
const DEPLOYMENTS_COLLECTION_ID = "deployments";

export function BuildLogs({ projectId, deploymentId }: BuildLogsProps) {
  const [logs, setLogs] = useState<string[]>([])
  const [status, setStatus] = useState("initializing")
  const [progress, setProgress] = useState(10)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Subscribe to the specific deployment document
    const unsubscribe = client.subscribe(
      `databases.${DATABASE_ID}.collections.${DEPLOYMENTS_COLLECTION_ID}.documents.${deploymentId}`,
      (response) => {
        const data = response.payload as any
        if (data.logs) {
          setLogs(prev => [...prev, data.logs])
        }
        if (data.status) {
          setStatus(data.status)
          // Update progress based on status
          if (data.status === "building") setProgress(40)
          if (data.status === "deploying") setProgress(70)
          if (data.status === "ready") setProgress(100)
          if (data.status === "failed") setProgress(100)
        }
      }
    )

    return () => unsubscribe()
  }, [deploymentId])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [logs])

  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium uppercase tracking-wider text-muted-foreground">
          Build Status: <span className={status === "failed" ? "text-destructive" : "text-primary"}>{status}</span>
        </span>
        <span className="font-mono">{progress}%</span>
      </div>
      
      <Progress value={progress} className="h-1.5" />

      <ScrollArea className="h-48 w-full rounded-md border bg-black p-4 font-mono text-[10px] text-zinc-400">
        <div ref={scrollRef} className="space-y-1">
          {logs.map((log, i) => (
            <div key={i} className="whitespace-pre-wrap">
              <span className="text-zinc-600 mr-2">[{new Date().toLocaleTimeString()}]</span>
              {log}
            </div>
          ))}
          {logs.length === 0 && <div className="text-zinc-600 italic">Waiting for logs...</div>}
        </div>
      </ScrollArea>
    </div>
  )
}
