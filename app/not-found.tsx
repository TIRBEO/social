import Link from "next/link";
import { SiteHeader } from "@tirbeo/design-tokens/kit";
import { ThemeToggle } from "@/components/theme-toggle";

export default function NotFound() {
  return (
    <div className="s-auth-page">
      <SiteHeader themeControl={<ThemeToggle />} />
      <main className="s-auth-main">
        <div className="s-auth-card" style={{ textAlign: "center" }}>
          <p className="text-caption1 font-semibold uppercase tracking-widest text-text-4">404</p>
          <h1 className="s-auth-title mt-2">Page not found</h1>
          <p className="s-auth-sub">The page you were looking for does not exist or has moved.</p>
          <div className="mt-6 flex justify-center">
            <Link href="/feed" className="s-cta">Back to feed</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
