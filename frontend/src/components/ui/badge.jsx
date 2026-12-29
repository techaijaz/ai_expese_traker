import { cn } from "@/utils/utils"
import { badgeVariants } from "./badgeVariants"

function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge }
