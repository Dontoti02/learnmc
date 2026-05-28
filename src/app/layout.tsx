import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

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
    <html lang="es" className={`${inter.variable} light`}>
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
                      "outline-variant": "#e4beba",
                      "surface-dim": "#d9dadb",
                      "surface": "#f8f9fa",
                      "on-primary-fixed": "#410003",
                      "on-primary-container": "#fff2f0",
                      "on-secondary-container": "#1a7425",
                      "secondary-fixed": "#9df898",
                      "error-container": "#ffdad6",
                      "on-tertiary-fixed": "#001c3a",
                      "inverse-primary": "#ffb3ac",
                      "on-secondary": "#ffffff",
                      "tertiary": "#0058a2",
                      "error": "#ba1a1a",
                      "tertiary-fixed": "#d4e3ff",
                      "secondary": "#106d20",
                      "on-primary-fixed-variant": "#930010",
                      "inverse-on-surface": "#f0f1f2",
                      "inverse-surface": "#2e3132",
                      "on-secondary-fixed-variant": "#005312",
                      "on-tertiary-container": "#f0f4ff",
                      "surface-container-high": "#e7e8e9",
                      "background": "#f8f9fa",
                      "on-secondary-fixed": "#002204",
                      "surface-container-highest": "#e1e3e4",
                      "outline": "#8f6f6c",
                      "on-error-container": "#93000a",
                      "primary-fixed": "#ffdad6",
                      "primary": "#af101a",
                      "surface-tint": "#ba1a20",
                      "surface-container": "#edeeef",
                      "on-tertiary-fixed-variant": "#004786",
                      "on-surface": "#191c1d",
                      "on-error": "#ffffff",
                      "surface-variant": "#e1e3e4",
                      "on-primary": "#ffffff",
                      "surface-container-low": "#f3f4f5",
                      "primary-fixed-dim": "#ffb3ac",
                      "secondary-fixed-dim": "#82db7e",
                      "tertiary-fixed-dim": "#a5c8ff",
                      "primary-container": "#d32f2f",
                      "on-tertiary": "#ffffff",
                      "surface-bright": "#f8f9fa",
                      "tertiary-container": "#0770cc",
                      "on-background": "#191c1d",
                      "secondary-container": "#9df898",
                      "on-surface-variant": "#5b403d",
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
      <body className="bg-surface text-on-surface antialiased">
        {children}
      </body>
    </html>
  );
}
