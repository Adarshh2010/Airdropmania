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
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden bg-[#214f3d] ring-1 ring-white/10",
        sizes[size],
        glow && "shadow-[0_10px_26px_rgba(6,20,15,0.28)]",
        "transition-transform duration-200 lg:group-hover:scale-105",
        className,
      )}
    >
      {glow && (
        <span className="absolute inset-0 rounded-[inherit] bg-white/[0.04] blur-[2px]" />
      )}
      <Image
        src="/apple-icon.png"
        alt="Airdrop Mania"
        width={imageSizes[size]}
        height={imageSizes[size]}
        priority={size !== "sm"}
        className="relative h-full w-full scale-[1.08] rounded-[inherit] object-cover"
      />
    </span>
  );
}
