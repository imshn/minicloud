"use client"

import { Suspense, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"

import { appwriteAccount } from "@/lib/appwrite-client"
import { ApiError, authApi, setToken } from "@/lib/api"

function CallbackHandler() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const called = useRef(false)

  useEffect(() => {
    if (called.current) return
    called.current = true

    const redirectTo = searchParams.get("redirectTo") ?? "/"
    const timeoutId = setTimeout(() => {
      // Timeout after 10 seconds if auth doesn't complete
      router.replace("/sign-in?error=timeout")
    }, 10000)

    async function exchange() {
      try {
        const sessionSecret = searchParams.get("secret")

        async function verifyBackendProfile() {
          const profile = await authApi.me()
          if (!profile) {
            throw new Error("Failed to restore authenticated session")
          }
        }

        if (sessionSecret) {
          setToken(sessionSecret)
          await verifyBackendProfile()
        } else {
          // Appwrite session cookie exists after OAuth redirect; exchange it for JWT.
          try {
            const { jwt } = await appwriteAccount.createJWT()
            setToken(jwt)
            await verifyBackendProfile()
          } catch (error) {
            // One retry handles race conditions right after OAuth callback completion.
            if (error instanceof ApiError && error.status === 401) {
              await new Promise((resolve) => setTimeout(resolve, 250))
              const { jwt } = await appwriteAccount.createJWT()
              setToken(jwt)
              await verifyBackendProfile()
            } else {
              throw error
            }
          }
        }

        clearTimeout(timeoutId)
        // Force a full reload so auth context bootstraps from the fresh token.
        window.location.replace(redirectTo)
      } catch (error) {
        clearTimeout(timeoutId)
        console.error("Callback error:", error)
        const message =
          error instanceof Error && error.message
            ? encodeURIComponent(error.message)
            : "unknown"
        router.replace(`/sign-in?error=github_failed&reason=${message}`)
      }
    }

    exchange()

    return () => clearTimeout(timeoutId)
  }, [router, searchParams])

  return null
}

/**
 * Handles the GitHub OAuth redirect from Appwrite.
 *
 * Flow:
 *   1. Appwrite redirects here after a successful GitHub OAuth.
 *   2. We call account.createJWT() to get a short-lived JWT from the active session.
 *   3. We store the JWT in localStorage and fetch the user profile.
 *   4. Redirect to `redirectTo` param (defaults to "/").
 */
export default function AuthCallbackPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="size-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Completing sign-in…</p>
        <Suspense>
          <CallbackHandler />
        </Suspense>
      </div>
    </div>
  )
}
