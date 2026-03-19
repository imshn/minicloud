"use client"

import React, { createContext, useCallback, useContext, useEffect, useState } from "react"
import { OAuthProvider } from "appwrite"
import { authApi, getToken, setToken, clearToken, ApiError } from "@/lib/api"
import { appwriteAccount } from "@/lib/appwrite-client"
import type { AuthUser } from "@/lib/types"

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, name?: string) => Promise<void>
  signInWithGitHub: (successRedirect?: string) => void
  completeOnboarding: (workspaceName: string, fullName?: string) => Promise<void>
  refreshUser: () => Promise<AuthUser | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  token: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signInWithGitHub: () => {},
  completeOnboarding: async () => {},
  refreshUser: async () => null,
  signOut: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [token, setTokenState] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshAppwriteJwt = useCallback(async () => {
    const { jwt } = await appwriteAccount.createJWT()
    setToken(jwt)
    setTokenState(jwt)
    return jwt
  }, [])

  const refreshUser = useCallback(async () => {
    const stored = getToken()
    if (!stored) {
      try {
        await refreshAppwriteJwt()
        const profile = await authApi.me()
        setUser(profile)
        return profile
      } catch {
        setTokenState(null)
        setUser(null)
        return null
      }
    }

    setTokenState(stored)
    try {
      const profile = await authApi.me()
      setUser(profile)
      return profile
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        try {
          await refreshAppwriteJwt()
          const profile = await authApi.me()
          setUser(profile)
          return profile
        } catch {
          // Fall through to clear invalid auth state.
        }
      }

      clearToken()
      setTokenState(null)
      setUser(null)
      return null
    }
  }, [refreshAppwriteJwt])

  useEffect(() => {
    let isActive = true

    const initialize = async () => {
      await refreshUser()
      if (isActive) {
        setLoading(false)
      }
    }

    void initialize()

    return () => {
      isActive = false
    }
  }, [refreshUser])

  async function signIn(email: string, password: string) {
    const { jwt, user: u } = await authApi.signIn(email, password)
    setToken(jwt)
    setTokenState(jwt)
    setUser(u)
  }

  async function signUp(email: string, password: string, name?: string) {
    await authApi.signUp(email, password, name)
    // Auto sign-in after account creation
    await signIn(email, password)
  }

  function signInWithGitHub(successRedirect = "/") {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    appwriteAccount.createOAuth2Session(
      OAuthProvider.Github,
      `${origin}/callback?redirectTo=${encodeURIComponent(successRedirect)}`,
      `${origin}/sign-in?error=github_failed`
    )
  }

  async function completeOnboarding(workspaceName: string, fullName?: string) {
    try {
      await authApi.onboarding(workspaceName, fullName)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        await refreshAppwriteJwt()
        await authApi.onboarding(workspaceName, fullName)
      } else {
        throw error
      }
    }

    await refreshUser()
  }

  async function signOut() {
    try {
      await appwriteAccount.deleteSession("current")
    } catch {
      // Best-effort local sign out even when remote session revoke fails.
    }

    clearToken()
    setTokenState(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signIn,
        signUp,
        signInWithGitHub,
        completeOnboarding,
        refreshUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
