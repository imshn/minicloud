// "use client"
// [old commented code omitted]

"use client"

import React, { useEffect, useState, useCallback } from "react"
import Link from "next/link"

import { Card, CardContent, CardFooter, CardHeader, CardTitle, CardAction } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"

import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

import { HugeiconsIcon } from "@hugeicons/react"
import {
    GitBranchIcon,
    GithubIcon,
    GlobeIcon,
    Link01Icon,
    Alert02Icon,
    Add01Icon,
} from "@hugeicons/core-free-icons"

import { MiniCloudWizard } from "@/components/Wizard/MiniCloudWizard"
import { projectsApi } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import type { Project } from "@/lib/types"

const STATUS_BADGE: Record<string, { label: string; dot: string }> = {
    active:  { label: "Active",  dot: "bg-green-500" },
    paused:  { label: "Paused",  dot: "bg-yellow-500" },
    failed:  { label: "Failed",  dot: "bg-destructive" },
}

function formatAgo(dateIso: string) {
    const diff = Date.now() - new Date(dateIso).getTime()
    const min = Math.floor(diff / 60000)
    if (min < 1) return "just now"
    if (min < 60) return `${min}m ago`
    const h = Math.floor(min / 60)
    if (h < 24) return `${h}h ago`
    return `${Math.floor(h / 24)}d ago`
}

export default function ProjectsListPage() {
    const { user } = useAuth()
    const [projects, setProjects] = useState<Project[]>([])
    const [loading, setLoading] = useState(true)
    const [fetchError, setFetchError] = useState("")
    const [wizardOpen, setWizardOpen] = useState(false)

    const load = useCallback(async () => {
        setLoading(true)
        setFetchError("")
        try {
            const data = await projectsApi.list()
            setProjects(data)
        } catch (err: any) {
            setFetchError(err?.message ?? "Failed to load projects")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    return (
        <div>
            {/* HEADER */}
            <header className="flex h-16 items-center border-b px-4">
                <div className="flex justify-between items-center w-full">
                    <SidebarTrigger />
                    <div className="flex gap-3 items-center">
                        <Button onClick={() => setWizardOpen(true)}>
                            <HugeiconsIcon icon={Add01Icon} />
                            Create Project
                        </Button>
                        <Avatar>
                            <AvatarImage src="https://github.com/shadcn.png" />
                            <AvatarFallback>{user?.name?.slice(0, 2).toUpperCase() ?? "MC"}</AvatarFallback>
                        </Avatar>
                    </div>
                </div>
            </header>

            {/* PAGE */}
            <div className="flex flex-col gap-6 p-6">
                {/* BREADCRUMB */}
                <Breadcrumb>
                    <BreadcrumbList>
                        <BreadcrumbItem>
                            <BreadcrumbLink asChild>
                                <Link href="/">Home</Link>
                            </BreadcrumbLink>
                        </BreadcrumbItem>
                        <BreadcrumbSeparator />
                        <BreadcrumbItem>
                            <BreadcrumbLink asChild>
                                <Link href="/projects">Projects</Link>
                            </BreadcrumbLink>
                        </BreadcrumbItem>
                    </BreadcrumbList>
                </Breadcrumb>

                {/* TITLE */}
                <div className="flex items-center justify-between px-5 py-5">
                    <div>
                        <h1 className="text-2xl font-bold">Projects</h1>
                        <p className="text-sm text-muted-foreground">
                            Deploy and manage your applications.
                        </p>
                    </div>
                    <Button onClick={() => setWizardOpen(true)}>
                        <HugeiconsIcon icon={Add01Icon} />
                        Create Project
                    </Button>
                </div>

                {/* ERROR */}
                {fetchError && (
                    <div className="mx-5 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                        <HugeiconsIcon icon={Alert02Icon} />
                        {fetchError}
                        <Button size="sm" variant="ghost" onClick={load} className="ml-auto">
                            Retry
                        </Button>
                    </div>
                )}

                {/* SKELETONS */}
                {loading && (
                    <div className="grid gap-6 md:grid-cols-3 px-5">
                        {Array.from({ length: 3 }).map((_, i) => (
                            <Card key={i}>
                                <CardHeader>
                                    <Skeleton className="h-4 w-32" />
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    <Skeleton className="h-3 w-full" />
                                    <Skeleton className="h-3 w-3/4" />
                                    <Skeleton className="h-3 w-1/2" />
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}

                {/* EMPTY */}
                {!loading && !fetchError && projects.length === 0 && (
                    <div className="mx-5 rounded-lg border border-dashed py-16 text-center">
                        <p className="text-sm text-muted-foreground">
                            No projects yet. Create your first one above.
                        </p>
                    </div>
                )}

                {/* PROJECT GRID */}
                {!loading && projects.length > 0 && (
                    <div className="grid gap-6 md:grid-cols-3 px-5">
                        {projects.map((project) => {
                            const badge = STATUS_BADGE[project.status] ?? STATUS_BADGE.active
                            return (
                                <Link key={project.id} href={`/projects/${project.id}`}>
                                    <Card className="hover:border-primary/40 transition cursor-pointer h-full">
                                        <CardHeader>
                                            <CardTitle className="flex justify-between items-center">
                                                {project.name}
                                                <Badge variant="outline" className="flex items-center gap-2">
                                                    <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
                                                    {badge.label}
                                                </Badge>
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="space-y-3 text-sm text-muted-foreground">
                                            <div className="flex justify-between">
                                                <span>Framework</span>
                                                <span className="capitalize">{project.framework || "—"}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span>Branch</span>
                                                <span className="inline-flex items-center gap-1">
                                                    <HugeiconsIcon icon={GitBranchIcon} className="size-3" />
                                                    {project.productionBranch}
                                                </span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between">
                                                <span>Updated</span>
                                                <span>{formatAgo(project.updatedAt)}</span>
                                            </div>
                                        </CardContent>
                                        <CardFooter className="flex gap-2 flex-wrap">
                                            {project.assignedUrl && (
                                                <Badge variant="outline" className="flex gap-1.5 max-w-[180px] truncate">
                                                    <HugeiconsIcon icon={GlobeIcon} className="shrink-0 size-3" />
                                                    <span className="truncate">{project.assignedUrl.replace(/^https?:\/\//, "")}</span>
                                                </Badge>
                                            )}
                                            {project.githubRepoName && (
                                                <Badge variant="outline" className="flex gap-1.5 max-w-[180px] truncate">
                                                    <HugeiconsIcon icon={GithubIcon} className="shrink-0 size-3" />
                                                    <span className="truncate">{project.githubRepoName}</span>
                                                </Badge>
                                            )}
                                        </CardFooter>
                                    </Card>
                                </Link>
                            )
                        })}
                    </div>
                )}
            </div>
            <MiniCloudWizard open={wizardOpen} onOpenChange={setWizardOpen} />
        </div>
    )
}