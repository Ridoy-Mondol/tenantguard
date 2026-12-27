import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import Providers from "./providers";
import "../styles.css";

const brandPath = "/brand/TenantGuard-brand-assets";

export const metadata: Metadata = {
  metadataBase: new URL("https://tenantguard-lemon.vercel.app"),
  title: {
    default: "TenantGuard",
    template: "%s · TenantGuard",
  },
  description:
    "Manage tenant relationships, organize your team, and track your customer pipeline with TenantGuard.",
  applicationName: "TenantGuard",
  authors: [{ name: "TenantGuard" }],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      {
        url: `${brandPath}/favicon-32.png`,
        sizes: "32x32",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: `${brandPath}/apple-touch-icon.png`,
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  openGraph: {
    title: "TenantGuard",
    description:
      "Manage tenant relationships, organize your team, and track your customer pipeline with TenantGuard.",
    type: "website",
    siteName: "TenantGuard",
    images: [
      {
        url: `${brandPath}/opengraph-image.png`,
        width: 1200,
        height: 630,
        alt: "TenantGuard — Manage Your Tenants. Grow Your Business.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TenantGuard",
    description:
      "Manage tenant relationships, organize your team, and track your customer pipeline with TenantGuard.",
    images: [
      {
        url: `${brandPath}/twitter-image.png`,
        width: 1200,
        height: 675,
        alt: "TenantGuard — Manage Your Tenants. Grow Your Business.",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;450;500;550;600;650;700&display=swap"
        />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
