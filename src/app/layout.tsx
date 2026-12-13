import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Habits — Level up your life",
  description:
    "A phone-first habit tracker: build streaks, tick off daily habits, and watch your consistency grow.",
  applicationName: "Habits",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    title: "Habits",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#000000",
};

/*
 * Runs before first paint. Measures the real screen in CSS px and sets:
 *  --app-w / --app-h  exact viewport size (old WebViews lack dvh units)
 *  --ui-scale         phone UI scale = width / 390 (design width), clamped,
 *                     so every screen size keeps the same proportions.
 * Landscape phones scale by height; desktop/tablet keep scale 1 (framed).
 */
const FIT_SCRIPT = `(function(){try{var d=document.documentElement;var fit=function(){var w=window.innerWidth||d.clientWidth;var h=window.innerHeight||d.clientHeight;var desk=w>=768&&h>=640;var raw=w>h?h/400:w/390;var s=desk?1:Math.min(1.25,Math.max(0.85,raw));d.style.setProperty("--ui-scale",String(Math.round(s*1000)/1000));d.style.setProperty("--app-w",w+"px");d.style.setProperty("--app-h",h+"px");};fit();window.addEventListener("resize",fit);window.addEventListener("orientationchange",function(){setTimeout(fit,150);});}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: FIT_SCRIPT }} />
      </head>
      <body className="bg-black antialiased">{children}</body>
    </html>
  );
}
