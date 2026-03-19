"use client"

import React, { Suspense, useState, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Alert02Icon,
  GithubIcon,
  Mail01Icon,
  LockPasswordIcon,
} from "@hugeicons/core-free-icons"

import { useAuth } from "@/lib/auth-context"

function OAuthErrorBanner({ onError }: { onError: (msg: string) => void }) {
  const searchParams = useSearchParams()
  useEffect(() => {
    const error = searchParams.get("error")
    if (!error) return

    if (error === "github_failed") {
      const reason = searchParams.get("reason")
      onError(reason ? `GitHub sign-in failed: ${reason}` : "GitHub sign-in failed. Please try again.")
      return
    }

    if (error === "timeout") {
      onError("Sign-in timed out. Please try again.")
      return
    }

    const reason = searchParams.get("reason")
    onError(reason ? `Sign-in failed: ${reason}` : "Sign-in failed. Please try again.")
  }, [searchParams, onError])
  return null
}

function SignInForm() {
  const router = useRouter()
  const { user, loading, signIn, signInWithGitHub } = useAuth()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!loading && user) {
      router.replace(user.workspaceId ? "/" : "/onboarding")
    }
  }, [user, loading, router])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return
    setError("")
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
      router.replace("/")
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Invalid email or password")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || user) return null

  return (
    <div className="w-full max-w-sm space-y-6">
      <Suspense>
        <OAuthErrorBanner onError={setError} />
      </Suspense>

      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
        <p className="text-sm text-muted-foreground">Sign in to your account</p>
      </div>

      <Button
        variant="outline"
        className="w-full"
        onClick={() => signInWithGitHub("/")}
        disabled={submitting}
      >
        <HugeiconsIcon icon={GithubIcon} />
        Continue with GitHub
      </Button>

      <div className="flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-xs text-muted-foreground">or</span>
        <Separator className="flex-1" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <HugeiconsIcon
              icon={Mail01Icon}
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="pl-8"
              required
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <HugeiconsIcon
              icon={LockPasswordIcon}
              className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pl-8"
              required
            />
          </div>
        </div>

        {error && (
          <p className="flex items-center gap-1.5 text-[11px] text-destructive">
            <HugeiconsIcon icon={Alert02Icon} className="size-3.5" />
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Don&apos;t have an account?{" "}
        <Link href="/sign-up" className="font-medium text-primary hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  )
}

export default function SignInPage() {
  return <SignInForm />
}
