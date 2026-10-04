"use client";
import { useLanguage } from "@/components/language/language-provider";
import Image from "next/image";
import horizontalLogo from "../../../packages/brand-assets/assets/logos/horizontal-logo.png";
import inverseLogo from "../../../packages/brand-assets/assets/logos/horizontal-logo-inverse.png";
import logoMark from "../../../packages/brand-assets/assets/logos/logo-mark-hd.png";

export function BrandLogo({ className, inverse = false, compact = false }: { className?: string; inverse?: boolean; compact?: boolean }) {
  const { localize } = useLanguage();
  return <Image src={inverse ? inverseLogo : horizontalLogo} alt={localize("web-brand-logo:maya_pharmacy_remembers_you_521db6")} width={compact ? 190 : 280} height={compact ? 35 : 52} className={className} />;
}

export function BrandMark({ className }: { className?: string }) {
  return <Image src={logoMark} alt="" aria-hidden="true" width={32} height={32} className={className} />;
}
