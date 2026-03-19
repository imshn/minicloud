"use client"

import { useState } from "react"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
    DialogTrigger
} from "@/components/ui/dialog"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function AddItemModal({
    title,
    placeholder,
    onSubmit
}: {
    title: string
    placeholder: string
    onSubmit: (value: string) => void
}) {

    const [value, setValue] = useState("")
    const [open, setOpen] = useState(false)

    function handleSubmit() {
        if (!value) return
        onSubmit(value)
        setValue("")
        setOpen(false)
    }

    return (

        <Dialog open={open} onOpenChange={setOpen}>

            <DialogTrigger asChild>
                <Button size="sm">{title}</Button>
            </DialogTrigger>

            <DialogContent>

                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>

                <Input
                    placeholder={placeholder}
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                />

                <DialogFooter>
                    <Button onClick={handleSubmit}>
                        Add
                    </Button>
                </DialogFooter>

            </DialogContent>

        </Dialog>

    )

}