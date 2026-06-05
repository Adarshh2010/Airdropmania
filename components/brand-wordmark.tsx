import { cn } from "@/lib/utils";

type BrandWordmarkProps = {
  className?: string;
};

export function BrandWordmark({ className }: BrandWordmarkProps) {
  return (
    <span className={cn(className)}>
      AMOTC<span className="text-sidebar-primary">X</span>
    </span>
  );
}
