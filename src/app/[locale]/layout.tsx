import React from "react";
import Script from "next/script";
import { NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { routing, isValidLocale } from "@/i18n/routing";
import { notFound } from "next/navigation";
import { Metadata } from "next";

import "../globals.css";
import { cn } from "@/lib/utils";
import { siteConfig } from "@/lib/config";
import { withBasePath } from "@/lib/basePath";
import { ThemeProvider } from "@/components/Theme-Provider";
import { AnalyticsEnhancer } from "@/components/analytics/AnalyticsEnhancer";
import { UmamiRecorderScript } from "@/components/analytics/UmamiRecorderScript";
import { JetBrains_Mono } from "next/font/google";

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "HomePageSEO" });
  const firstName = siteConfig.person.firstName;

  const serverUrl = siteConfig.site.serverUrl;

  return {
    title: t("title", { name: firstName }),
    description: t("description", { name: firstName }),
    metadataBase: new URL(serverUrl),
    icons: {
      apple: { url: withBasePath("/favicon-light.svg"), type: "image/svg+xml" },
      other: [
        {
          rel: "icon",
          url: withBasePath("/favicon-light.svg"),
          media: "(prefers-color-scheme: light)",
          type: "image/svg+xml",
        },
        {
          rel: "icon",
          url: withBasePath("/favicon-dark.svg"),
          media: "(prefers-color-scheme: dark)",
          type: "image/svg+xml",
        },
      ],
    },
    alternates: {
      canonical: locale === routing.defaultLocale ? `${serverUrl}` : `${serverUrl}/${locale}`,
      languages: {
        ...Object.fromEntries(
          routing.locales.map((loc) => [
            loc,
            loc === routing.defaultLocale ? `${serverUrl}` : `${serverUrl}/${loc}`,
          ])
        ),
        "x-default": `${serverUrl}`,
      },
    },
    openGraph: {
      title: t("title", { name: firstName }),
      description: t("description", { name: firstName }),
      url: locale === routing.defaultLocale ? `${serverUrl}` : `${serverUrl}/${locale}`,
      siteName: t("title", { name: firstName }),
      images: [
        {
          url: `${serverUrl}/og-software.png`,
          width: 1200,
          height: 630,
          alt: `An overview of software projects by ${siteConfig.person.fullName}`,
        },
      ],
      type: "website",
      locale: locale,
    },
    twitter: {
      card: "summary_large_image",
      title: t("title", { name: firstName }),
      description: t("description", { name: firstName }),
      images: [`${serverUrl}/og-software.png`],
    },
  };
}

export default async function RootLocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!isValidLocale(locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const messages = await getMessages();

  // Umami analytics. The script is served through /api/sys-client (proxied to
  // the internal Umami instance), so no public Umami domain is required.
  // This layout is prerendered at build time, where the runtime-only
  // UMAMI_WEBSITE_ID is not set — so the tag is always rendered and the route
  // injects the website ID at request time. The static demo has no API routes.
  const analyticsEnabled = process.env.STATIC_EXPORT !== "1";
  const websiteId = process.env.UMAMI_WEBSITE_ID;

  let analyticsHost: string | undefined;
  try {
    const parsed = new URL(
      process.env.NEXT_PUBLIC_SERVER_URL || siteConfig.site.serverUrl
    );
    if (
      parsed.hostname &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1"
    ) {
      analyticsHost = parsed.hostname;
    }
  } catch {
    // ignore invalid URL
  }

  return (
    <html lang={locale} suppressHydrationWarning>
      <body
        className={cn(
          "min-h-screen bg-background font-sans antialiased",
          jetbrainsMono.variable
        )}
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Person",
              name: siteConfig.person.fullName,
              url: siteConfig.site.serverUrl,
            }),
          }}
        />
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <AnalyticsEnhancer locale={locale} />
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
        {analyticsEnabled && (
          <>
            <Script
              src="/api/sys-client"
              strategy="afterInteractive"
              data-performance="true"
              {...(websiteId ? { "data-website-id": websiteId } : {})}
              {...(analyticsHost ? { "data-domains": analyticsHost } : {})}
            />
            <UmamiRecorderScript
              websiteId={websiteId}
              analyticsHost={analyticsHost}
            />
          </>
        )}
      </body>
    </html>
  );
}
