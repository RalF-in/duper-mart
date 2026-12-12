import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import "./theme-premium.css";
import { getLang } from "@/lib/lang";
import Header from "@/components/Header";
import Effects from "@/components/Effects";
import Backdrop from "@/components/Backdrop";

export const metadata: Metadata = {
  title: { default: "Dam Koto · দাম কত", template: "%s · Dam Koto" },
  description: "Search a product once and see which shop in Dhaka is cheapest after delivery.",
  icons: {
    icon: [
      { url: "/brand/dam-koto-icon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/brand/apple-touch-icon.png",
  },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f5efe3",
};

// Applies the visitor's saved theme, contrast and text size before first paint.
const PREFS = `(function(){try{var d=document.documentElement,s=localStorage;d.classList.add("js");
d.dataset.theme=s.getItem("dk-theme")==="dark"?"dark":"light";
d.dataset.contrast=s.getItem("dk-hc")==="0"?"normal":"high";
var z=[.875,1,1.125,1.25,1.5][+(s.getItem("dk-ts")||1)];if(z)d.style.setProperty("--ts",z);
if(s.getItem("dk-still")==="1")d.classList.add("still-pref");
if(s.getItem("dk-tries-off")==="1")d.classList.add("tries-off");
d.dataset.bg=s.getItem("dk-bg")||"coins";}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} data-contrast="high" data-theme="light" data-bg="coins" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PREFS }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@500;600;700&family=DM+Mono:wght@300;400;500&family=Manrope:wght@400;500;600;700&family=Tiro+Bangla&family=Noto+Sans+Bengali:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <Backdrop />
        <div className="app" id="app">
          <Header lang={lang} />
          {children}
        </div>
        <Suspense fallback={null}><Effects /></Suspense>
      </body>
    </html>
  );
}
