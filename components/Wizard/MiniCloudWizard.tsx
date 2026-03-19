"use client"

import React, { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { GithubImport } from "./GithubImport"
import { ProjectDetails } from "./ProjectDetails"
import { EnvVariables } from "./EnvVariables"
import { SuccessStep } from "./SuccessStep"

type Step = "import" | "details" | "env" | "success"

interface MiniCloudWizardProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function MiniCloudWizard({ open, onOpenChange }: MiniCloudWizardProps) {
  const [step, setStep] = useState<Step>("import")
  const [progress, setProgress] = useState(25)
  const [projectData, setProjectData] = useState<any>({})

  const nextStep = (data?: any) => {
    if (data) setProjectData((prev: any) => ({ ...prev, ...data }))
    
    if (step === "import") {
      setStep("details")
      setProgress(50)
    } else if (step === "details") {
      setStep("env")
      setProgress(75)
    } else if (step === "env") {
      setStep("success")
      setProgress(100)
    }
  }

  const prevStep = () => {
    if (step === "details") {
      setStep("import")
      setProgress(25)
    } else if (step === "env") {
      setStep("details")
      setProgress(50)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold">Create New Project</DialogTitle>
          <DialogDescription>
            Deploy your code to MiniCloud in seconds.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <Progress value={progress} className="h-1 mb-6" />
          
          <div className="relative min-h-[400px]">
            <AnimatePresence mode="wait">
              {step === "import" && (
                <motion.div
                  key="import"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <GithubImport onNext={nextStep} />
                </motion.div>
              )}

              {step === "details" && (
                <motion.div
                  key="details"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <ProjectDetails 
                    data={projectData} 
                    onNext={nextStep} 
                    onBack={prevStep} 
                  />
                </motion.div>
              )}

              {step === "env" && (
                <motion.div
                  key="env"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.3 }}
                >
                  <EnvVariables 
                    data={projectData} 
                    onNext={nextStep} 
                    onBack={prevStep} 
                  />
                </motion.div>
              )}

              {step === "success" && (
                <motion.div
                  key="success"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                >
                  <SuccessStep data={projectData} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
