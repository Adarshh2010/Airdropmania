import Image from "next/image";
import { cn } from "@/lib/utils";

type BrandMarkProps = {
  size?: "sm" | "md" | "lg";
  glow?: boolean;
  className?: string;
};

const sizes = {
  sm: "h-8 w-8 rounded-[10px]",
  md: "h-9 w-9 rounded-xl",
  lg: "h-10 w-10 rounded-xl",
};

const imageSizes = {
  sm: 32,
  md: 36,
  lg: 40,
};

export function BrandMark({ size = "md", glow = true, className }: BrandMarkProps) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden",
        sizes[size],
        glow && "shadow-[0_8px_24px_rgba(14,79,59,0.18)]",
        "transition-transform duration-200 lg:group-hover:scale-105",
        className,
      )}
    >
      {glow && (
        <span className="absolute inset-0 rounded-[inherit] bg-[#8FA99A]/10 blur-[2px]" />
      )}
      <Image
        src="/apple-icon.png"
        alt="Airdrop Mania"
        width={imageSizes[size]}
        height={imageSizes[size]}
        priority={size !== "sm"}
        className="relative h-full w-full rounded-[inherit] object-contain"
      />
    </span>
  );
}
