import Image from "next/image";

import horizontalLogo from "../../../packages/brand-assets/assets/logos/horizontal-logo.png";
import logoMark from "../../../packages/brand-assets/assets/logos/logo-mark-hd.png";

// The two Expo apps render these exact files through @mayahealth/brand-assets.
// Web reaches them by path for the same reason app/layout.tsx loads the Gilroy
// TTFs from this folder: the package is not linked into apps/web, and neither
// was a new dependency added just to reach four image files. Both are dark or
// gold, so they belong on this app's light surfaces -- the white variant is
// only ever shown on navy, which is how the member and pharmacist auth
// screens use it.

/**
 * Full lockup: gold hand, "Maya Pharmacy", "Remembers You".
 *
 * The pharmacist splash pairs this with `Colors.light.cream`, which is the
 * same surface the web auth screens use, so this is the variant that carries.
 * Dimensions match that splash (280x52) rather than being re-invented here.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src={horizontalLogo}
      alt="Maya Pharmacy — Remembers You"
      width={280}
      height={52}
      className={className}
    />
  );
}

/**
 * Gold hand mark only.
 *
 * Used beside copy wherever there isn't room for the full lockup -- the member
 * home header and the pharmacist enrollment header both do this. Sized to the
 * 2rem circle it replaces so navbar layout doesn't shift.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <Image
      src={logoMark}
      alt=""
      aria-hidden="true"
      width={32}
      height={32}
      className={className}
    />
  );
}
