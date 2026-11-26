import type { Metadata, Viewport } from "next";
/* Inlined verbatim: lib/theme is a client module and cannot be imported into
   this server component. Keep in sync with applyTheme()/readStoredLang(). */
const THEME_BOOT = `(function(){try{var k="tirbeo:theme";var v=localStorage.getItem(k);var t=(v==="dark"||v==="light"||v==="system")?v:"system";var a=t==="dark"||(t==="system"&&window.matchMedia&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light";document.documentElement.setAttribute("data-theme",a);document.documentElement.style.colorScheme=a;}catch(e){}})();`;
const LANG_BOOT = `(function(){try{var v=localStorage.getItem("tirbeo.social.lang");document.documentElement.lang=v==="ne"?"ne":"en";}catch(e){}})();`;
import { SessionProvider } from "@/components/session-provider";
import { I18nProvider } from "@/lib/i18n";
import "./globals.css";
import "./styles/account-menu.css";
export const metadata: Metadata = {
  title: {
    default: "Tirbeo Social",
    template: "%s · Tirbeo Social",
  },
  description:
    "Nepal's social feed — posts, reels, communities and conversations in नेपाली and English.",
  applicationName: "Tirbeo Social",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    // The boot script writes data-theme before React hydrates, so server and
    // client markup intentionally differ on that attribute.
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* SF Pro is the system face on Apple devices (loaded via the system
            font stack). Inter is the closest open substitute for other
            platforms. Mukta carries Devanagari so नेपाली copy never drops to
            a mismatched system face. Both load at runtime — the page degrades
            to the system stack offline. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Mukta:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT + LANG_BOOT }} />
      </head>
      <body suppressHydrationWarning>
        <I18nProvider>
          <SessionProvider>{children}</SessionProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
