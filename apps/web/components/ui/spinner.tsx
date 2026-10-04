"use client";
import { useLanguage } from "@/components/language/language-provider";
import { cn } from "cn"
import { Loader2Icon } from "lucide-react"

function Spinner({ className, ...props }: React.ComponentProps<"svg">) {
  const { localize } = useLanguage();
  return (
    <Loader2Icon data-slot="spinner" role="status" aria-label={localize("web-spinner:loading_8f26c6")} className={cn("size-4 animate-spin", className)} {...props} />
  )
}

export { Spinner }
