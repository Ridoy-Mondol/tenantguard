import type { Metadata } from "next";

const brandPath = "/brand/TenantGuard-brand-assets";

export function pageMetadata(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      title: `${title} · TenantGuard`,
      description,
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
      title: `${title} · TenantGuard`,
      description,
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
}
