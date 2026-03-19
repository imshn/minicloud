"use client";
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  SidebarTrigger,
} from "@/components/ui/sidebar"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar"
import { HugeiconsIcon } from "@hugeicons/react"
import { Add01Icon } from '@hugeicons/core-free-icons';
import { MiniCloudWizard } from "@/components/Wizard/MiniCloudWizard"
import { useState } from "react"

export default function Page() {
  const [wizardOpen, setWizardOpen] = useState(false)
  return (
    <div>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b px-4">
        <div className="flex justify-between items-center w-full">
          <SidebarTrigger className="-ml-1" />
          <div className="flex gap-3">
            <Button className="self-end" onClick={() => setWizardOpen(true)}>
              <HugeiconsIcon icon={Add01Icon}></HugeiconsIcon>
              Create Project
            </Button>
            <Avatar>
              <AvatarImage
                src="https://github.com/shadcn.png"
                alt="@shadcn"
              />
              <AvatarFallback>CN</AvatarFallback>
            </Avatar>
          </div>
        </div>

        <Separator
          orientation="vertical"
          className="mr-2 data-vertical:h-4 data-vertical:self-auto"
        />
      </header>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div className="grid auto-rows-min gap-4 md:grid-cols-3">
          <div className="aspect-video rounded-xl bg-muted/50" />
          <div className="aspect-video rounded-xl bg-muted/50" />
          <div className="aspect-video rounded-xl bg-muted/50" />
        </div>
        <div className="min-h-screen flex-1 rounded-xl bg-muted/50 md:min-h-min" />
      </div>
      <MiniCloudWizard open={wizardOpen} onOpenChange={setWizardOpen} />
    </div>
  )
}
