import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import favicon from "../../../packages/brand-assets/assets/favicon.png";
import { cookies, headers } from "next/headers";
import {
  resolveLanguage,
  isLanguage,
  createTranslator,
} from "@mayahealth/i18n/core";
import { LanguageProvider } from "@/components/language/language-provider";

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

export async function generateMetadata(): Promise<Metadata> {
  const saved = (await cookies()).get("maya_locale")?.value;
  const device = (await headers()).get("accept-language")?.split(",")[0];
  const t = createTranslator(resolveLanguage(saved, device));
  return {
    icons: { icon: favicon.src },
    title: t("common:pageTitle"),
    description: t("common:pageDescription"),
  };
}

const devanagari = localFont({
  src: [
    {
      path: "../../../packages/brand-assets/assets/fonts/NotoSansDevanagari-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/NotoSansDevanagari-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/NotoSansDevanagari-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../../packages/brand-assets/assets/fonts/NotoSansDevanagari-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-devanagari",
  display: "swap",
});

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const saved = (await cookies()).get("maya_locale")?.value;
  const browserLocale = (await headers())
    .get("accept-language")
    ?.split(",")[0]
    ?.split(";")[0];
  const language = resolveLanguage(saved, browserLocale);
  return (
    <html
      lang={language}
      className={`${gilroy.className} ${gilroy.variable} ${devanagari.variable} h-full bg-background antialiased`}
    >
      <body className="web-app min-h-full flex flex-col font-sans">
        <LanguageProvider
          initialLanguage={language}
          hasSavedChoice={isLanguage(saved)}
        >
          {children}
        </LanguageProvider>
      </body>
    </html>
  );
}
