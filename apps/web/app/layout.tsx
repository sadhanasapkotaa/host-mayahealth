import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import favicon from "../../../packages/brand-assets/assets/favicon.png";

// Gilroy is the brand face. Both Expo apps load it through
// fontFamilies in packages/theme from
// packages/brand-assets/assets/fonts, so pointing the web app at the same
// four files is what makes the three apps share a typeface rather than
// merely share a name for it.
//
// src is resolved relative to this file's directory (app/), so
// ../../../ is the workspace root. That is the same cross-package reach
// packages/theme/src/fonts.ts already performs with require().
//
// Replaces Geist, which was declared here and applied as a CSS variable on
// <html> but never read anywhere: --font-sans was hard-coded to Arial in
// globals.css, so two Google Fonts were downloaded and rendered nowhere.
const gilroy = localFont({
  src: [
    {
      path: "../../../packages/brand-assets/assets/fonts/Gilroy-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/Gilroy-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/Gilroy-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/Gilroy-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-gilroy",
  display: "swap",
});

export const metadata: Metadata = {
  icons: { icon: favicon.src },
  title: "MayaHealth — Your care, connected",
  description:
    "A secure, thoughtful home for your MayaHealth identity and personal health information.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${gilroy.variable} h-full bg-background antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
