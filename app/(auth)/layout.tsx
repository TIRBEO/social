import Link from "next/link";
import { SiteFooter, SiteHeader } from "@tirbeo/design-tokens/kit";
import { ThemeToggle } from "@/components/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="s-auth-page">
      <SiteHeader themeControl={<ThemeToggle />} />
      <main className="s-auth-main">{children}</main>
      <SiteFooter />
    </div>
  );
}
