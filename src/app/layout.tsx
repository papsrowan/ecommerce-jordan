import type { Metadata } from "next";
import type { ReactNode } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { getLocale } from "next-intl/server";
import { Providers } from "@/components/providers";
import { DEFAULT_LOCALE, normalizeLocale } from "@/i18n/routing";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Destockage Pro — Grandes Marques à Prix Cassés toute l'année",
    template: "%s | Destockage Pro",
  },
  description:
    "Grand déstockage multimarques et commerce général en Union européenne : High-Tech, Électroménager, Mobilité, Maison, Bricolage et Mode. Livraison Express Pro 48-72h gratuite et paiement sécurisé par virement Wise.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  let lang: string = DEFAULT_LOCALE;
  try {
    lang = normalizeLocale(await getLocale());
  } catch {
    lang = DEFAULT_LOCALE;
  }

  return (
    <html
      lang={lang}
      className={`${plusJakarta.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
