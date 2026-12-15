import { cn } from "cn"
import { LoaderCircleIcon } from "lucide-react"

function Spinner({ className, ...props }) {
  return (
    <LoaderCircleIcon
      data-slot="spinner"
      role="status"
      aria-label="Memuat"
      className={cn("size-4 motion-safe:animate-spin", className)}
      {...props}
    />
  )
}

export { Spinner }
