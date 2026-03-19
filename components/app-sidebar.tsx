"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"

import {
  Activity03Icon,
  DashboardSquare03Icon,
  GithubIcon,
  ResourcesAddIcon,
  ThreeDViewIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { SearchForm } from "@/components/search-form"
import { VersionSwitcher } from "@/components/version-switcher"
import { Button } from "@/components/ui/button"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar"
import { githubApi } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"

// This is sample data.
const data = {
  navMain: [
    {
      title: "Getting Started",
      url: "#",
      items: [
        {
          title: "Dashboard",
          url: "/",
          isActive: true,
          icon: DashboardSquare03Icon
        },
        {
          title: "Projects",
          url: "/projects",
          isActive: false,
          icon: ThreeDViewIcon
        },
        {
          title: "Resources",
          url: "#",
          isActive: false,
          icon: ResourcesAddIcon
        },
        {
          title: "Integrations",
          url: "#",
          isActive: false,
          icon: GithubIcon
        },
        {
          title: "Analytics",
          url: "#",
          isActive: false,
          icon:Activity03Icon
        }
      ],
    },
  ],
}

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, signOut } = useAuth()

  const [githubConnected, setGithubConnected] = React.useState<boolean | null>(null)
  const [disconnectingGithub, setDisconnectingGithub] = React.useState(false)
  const [accountError, setAccountError] = React.useState("")

  React.useEffect(() => {
    let isMounted = true

    const loadGitHubStatus = async () => {
      try {
        const status = await githubApi.status()
        if (isMounted) {
          setGithubConnected(status.connected)
        }
      } catch {
        if (isMounted) {
          setGithubConnected(null)
        }
      }
    }

    void loadGitHubStatus()

    return () => {
      isMounted = false
    }
  }, [])

  async function handleDisconnectGitHub() {
    if (githubConnected === false) return

    const confirmed = window.confirm("Disconnect GitHub from this account?")
    if (!confirmed) return

    setAccountError("")
    setDisconnectingGithub(true)

    try {
      await githubApi.disconnect()
      setGithubConnected(false)
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Failed to disconnect GitHub")
    } finally {
      setDisconnectingGithub(false)
    }
  }

  async function handleSignOut() {
    setAccountError("")
    await signOut()
    router.replace("/sign-in")
  }

  return (
    <Sidebar {...props}>
      <SidebarHeader>
        <VersionSwitcher
        />
        <SearchForm />
      </SidebarHeader>
      <SidebarContent>
        {/* We create a SidebarGroup for each parent. */}
        {data.navMain.map((item) => (
          <SidebarGroup key={item.title}>
            <SidebarGroupLabel>{item.title}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {item.items.map((item) => (
                  <SidebarMenuItem key={item.title} className="flex items-center justify-center gap-2 mx-2">
                    <HugeiconsIcon icon={item.icon} className="w-5 h-5"/>
                    <SidebarMenuButton
                      asChild
                      isActive={
                        item.url !== "#" &&
                        (pathname === item.url || pathname.startsWith(`${item.url}/`))
                      }
                    >
                      <Link href={item.url}>{item.title}</Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarSeparator />
        <div className="rounded-md border border-sidebar-border p-3">
          <p className="truncate text-xs font-medium">{user?.name ?? "Signed in"}</p>
          {user?.email ? (
            <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
          ) : null}

          <div className="mt-2 flex flex-col gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disconnectingGithub || githubConnected === false}
              onClick={() => void handleDisconnectGitHub()}
            >
              {disconnectingGithub ? "Disconnecting..." : "Disconnect GitHub"}
            </Button>

            {githubConnected === false ? (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setAccountError("")
                  window.location.href = githubApi.connectUrl()
                }}
              >
                Connect GitHub
              </Button>
            ) : null}

            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => void handleSignOut()}
            >
              Logout
            </Button>
          </div>

          {accountError ? (
            <p className="mt-2 text-[11px] text-destructive">{accountError}</p>
          ) : null}
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
