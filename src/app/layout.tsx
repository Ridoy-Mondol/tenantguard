import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import Providers from "./providers";
import "../styles.css";

export const metadata: Metadata = {
  title: {
    default: "TenantGuard",
    template: "%s · TenantGuard",
  },
  description: "Your customer relationships. Your workspace. TenantGuard CRM.",
  authors: [{ name: "TenantGuard" }],
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "TenantGuard",
    description: "Organization-first CRM for leads, teams, and private notes.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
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
