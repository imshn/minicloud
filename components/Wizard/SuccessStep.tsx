"use client"

import React from "react"
import { motion } from "framer-motion"
import { Tick02Icon, Link04Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { BuildLogs } from "./BuildLogs"

export function SuccessStep({ data }: { data: any }) {
  const liveUrl = `https://${data.name}.imshn.cloud`

  return (
    <div className="flex flex-col items-center justify-center space-y-8 py-8">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", damping: 10, mass: 0.75, stiffness: 100 }}
        className="size-20 rounded-full bg-green-500 flex items-center justify-center text-white"
      >
        <HugeiconsIcon icon={Tick02Icon} className="size-10" />
      </motion.div>

      <div className="text-center space-y-2">
        <h3 className="text-2xl font-bold">Deployment Started!</h3>
        <p className="text-muted-foreground">Your project is being built and deployed.</p>
      </div>

      <div className="w-full">
        {data.projectId && (
          <BuildLogs projectId={data.projectId} deploymentId={data.projectId} />
        )}
      </div>

      <Card className="w-full bg-muted/30 border-dashed">
        <CardContent className="pt-6 flex flex-col items-center space-y-4">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">Project URL</p>
          <a 
            href={liveUrl} 
            target="_blank" 
            className="text-primary font-mono text-lg hover:underline flex items-center gap-2"
          >
            {liveUrl}
            <HugeiconsIcon icon={Link04Icon} className="size-4" />
          </a>
        </CardContent>
      </Card>

      <Button className="w-full" onClick={() => window.location.href = `/projects/${data.projectId}`}>
        Go to Dashboard
      </Button>
    </div>
  )
}
