import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Gabarito } from "next/font/google";

import "../../index.css";
import { SITE_URL, langs } from "@/lib/content";
import { asLang, copy } from "@/lib/copy";
import { scenes } from "@/lib/scenes";

const bagel = Bagel_Fat_One({ variable: "--font-bagel", subsets: ["latin"], weight: "400" });
const gabarito = Gabarito({ variable: "--font-gabarito", subsets: ["latin"] });

export const dynamicParams = false;
export const generateStaticParams = () => langs.map((lang) => ({ lang }));
export const viewport: Viewport = { themeColor: scenes[0]!.look.back };

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const t = copy[asLang((await params).lang)];
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.title, template: "%s | Marco Procopio" },
    description: t.description,
    openGraph: { type: "website", siteName: "Marco Procopio", images: "/opengraph-image.png" },
    twitter: {
      card: "summary_large_image",
      creator: "@Just_Mark_2",
      images: "/opengraph-image.png",
    },
  };
}

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const lang = asLang((await params).lang);

  return (
    <html lang={lang}>
      <body className={`${bagel.variable} ${gabarito.variable} antialiased`}>
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
