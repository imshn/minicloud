"use client"

import React, { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/lib/auth-context"

function toWorkspaceSuggestion(name?: string, email?: string) {
  if (name?.trim()) {
    const first = name.trim().split(" ")[0]
    return `${first} Workspace`
  }

  if (email?.trim()) {
    const beforeAt = email.split("@")[0]
    if (beforeAt) return `${beforeAt} Workspace`
  }

  return "My Workspace"
}

export default function OnboardingPage() {
  const router = useRouter()
  const { user, loading, completeOnboarding } = useAuth()

  const [fullName, setFullName] = useState("")
  const [workspaceName, setWorkspaceName] = useState("")
  const [seededDefaults, setSeededDefaults] = useState(false)
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/sign-in")
      return
    }

    if (!loading && user?.workspaceId) {
      router.replace("/")
    }
  }, [loading, user, router])

  useEffect(() => {
    if (!user || seededDefaults) return
    setFullName(user.name ?? "")
    setWorkspaceName(toWorkspaceSuggestion(user.name, user.email))
    setSeededDefaults(true)
  }, [user, seededDefaults])

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const normalizedWorkspaceName = workspaceName.trim()
    const normalizedFullName = fullName.trim()

    if (!normalizedWorkspaceName) {
      setError("Workspace name is required")
      return
    }

    setError("")
    setSubmitting(true)

    try {
      await completeOnboarding(
        normalizedWorkspaceName,
        normalizedFullName.length > 0 ? normalizedFullName : undefined
      )
      router.replace("/")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to finish onboarding")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !user || user.workspaceId) {
    return null
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Welcome to CPanel</CardTitle>
        <CardDescription>
          Set up your workspace to start creating and deploying projects.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" id="onboarding-form">
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              type="text"
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              placeholder="Jane Doe"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="workspaceName">Workspace name</Label>
            <Input
              id="workspaceName"
              type="text"
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              placeholder="My Workspace"
              required
            />
          </div>

          {error ? <p className="text-[11px] text-destructive">{error}</p> : null}
        </form>
      </CardContent>
      <CardFooter className="justify-end">
        <Button type="submit" form="onboarding-form" disabled={submitting}>
          {submitting ? "Finishing setup..." : "Continue"}
        </Button>
      </CardFooter>
    </Card>
  )
}
