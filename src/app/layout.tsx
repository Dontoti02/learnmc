import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import InstitutionSync from "@/components/common/InstitutionSync";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    template: "%s | Portal Académico Miguel Cortés",
    default: "Portal Académico | I.E. Teniente Miguel Cortés del Castillo",
  },
  description:
    "Sistema de gestión académica para la I.E. Teniente Miguel Cortés del Castillo. Administración de estudiantes, docentes, calificaciones y más.",
  keywords: ["colegio", "gestión académica", "Miguel Cortés", "portal educativo"],
  authors: [{ name: "IE Miguel Cortés del Castillo" }],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1.0,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} light`} suppressHydrationWarning>
      <head>
        {/* Material Symbols Icons */}
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
        {/* Tailwind CSS CDN with plugins (matches Stitch output) - Loaded synchronously to prevent FOUC and tailwind undefined errors */}
        <script
          src="https://cdn.tailwindcss.com?plugins=forms,container-queries"
        />
        {/* Tailwind Design System Config (from Stitch) */}
        <script
          id="tailwind-config"
          dangerouslySetInnerHTML={{
            __html: `
              tailwind.config = {
                darkMode: "class",
                theme: {
                  extend: {
                    colors: {
                      "outline-variant": "#c2d1c6",
                      "surface-dim": "#d9dadb",
                      "surface": "#f8f9fa",
                      "on-primary-fixed": "#002204",
                      "on-primary-container": "#eefded",
                      "on-secondary-container": "#78350f",
                      "secondary-fixed": "#fde68a",
                      "error-container": "#ffdad6",
                      "on-tertiary-fixed": "#001c3a",
                      "inverse-primary": "#86efac",
                      "on-secondary": "#ffffff",
                      "tertiary": "#0058a2",
                      "error": "#ba1a1a",
                      "tertiary-fixed": "#d4e3ff",
                      "secondary": "#b8860b",
                      "on-primary-fixed-variant": "#075214",
                      "inverse-on-surface": "#f0f1f2",
                      "inverse-surface": "#2e3132",
                      "on-secondary-fixed-variant": "#b45309",
                      "on-tertiary-container": "#f0f4ff",
                      "surface-container-high": "#e7e8e9",
                      "background": "#f8f9fa",
                      "on-secondary-fixed": "#451a03",
                      "surface-container-highest": "#e1e3e4",
                      "outline": "#708075",
                      "on-error-container": "#93000a",
                      "primary-fixed": "#d2f8d4",
                      "primary": "#106d20",
                      "surface-tint": "#16822c",
                      "surface-container": "#edeeef",
                      "on-tertiary-fixed-variant": "#004786",
                      "on-surface": "#191c1d",
                      "on-error": "#ffffff",
                      "surface-variant": "#e1e3e4",
                      "on-primary": "#ffffff",
                      "surface-container-low": "#f3f4f5",
                      "primary-fixed-dim": "#b2f2b6",
                      "secondary-fixed-dim": "#fde68a",
                      "tertiary-fixed-dim": "#a5c8ff",
                      "primary-container": "#1a8235",
                      "on-tertiary": "#ffffff",
                      "surface-bright": "#f8f9fa",
                      "tertiary-container": "#0770cc",
                      "on-background": "#191c1d",
                      "secondary-container": "#fde68a",
                      "on-surface-variant": "#4b554e",
                      "surface-container-lowest": "#ffffff"
                    },
                    borderRadius: {
                      "DEFAULT": "0.25rem",
                      "lg": "0.5rem",
                      "xl": "0.75rem",
                      "full": "9999px"
                    },
                    spacing: {
                      "section-gap": "32px",
                      "max-content-width": "1440px",
                      "sidebar-width": "260px",
                      "base": "8px",
                      "gutter": "16px",
                      "container-padding": "24px"
                    },
                    fontFamily: {
                      "sans": ["Inter", "ui-sans-serif", "system-ui"],
                      "headline-lg-mobile": ["Inter"],
                      "body-sm": ["Inter"],
                      "body-md": ["Inter"],
                      "label-sm": ["Inter"],
                      "body-lg": ["Inter"],
                      "label-md": ["Inter"],
                      "headline-lg": ["Inter"],
                      "headline-xl": ["Inter"],
                      "headline-md": ["Inter"]
                    },
                    fontSize: {
                      "headline-lg-mobile": ["24px", { "lineHeight": "32px", "fontWeight": "600" }],
                      "body-sm": ["14px", { "lineHeight": "20px", "fontWeight": "400" }],
                      "body-md": ["16px", { "lineHeight": "24px", "fontWeight": "400" }],
                      "label-sm": ["12px", { "lineHeight": "16px", "fontWeight": "500" }],
                      "body-lg": ["18px", { "lineHeight": "28px", "fontWeight": "400" }],
                      "label-md": ["14px", { "lineHeight": "16px", "letterSpacing": "0.01em", "fontWeight": "600" }],
                      "headline-lg": ["28px", { "lineHeight": "36px", "letterSpacing": "-0.01em", "fontWeight": "600" }],
                      "headline-xl": ["36px", { "lineHeight": "44px", "letterSpacing": "-0.02em", "fontWeight": "700" }],
                      "headline-md": ["20px", { "lineHeight": "28px", "fontWeight": "600" }]
                    }
                  }
                }
              }
            `,
          }}
        />
      </head>
      <body className="bg-surface text-on-surface antialiased" suppressHydrationWarning>
        <InstitutionSync />
        {children}
      </body>
    </html>
  );
}
