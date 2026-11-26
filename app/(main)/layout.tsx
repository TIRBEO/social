import { AppShell } from "@/components/app-shell";
import { DataProvider } from "@/lib/data/data-provider";
import { ProfileHoverProvider } from "@/components/profile-hover-provider";

/* Everything behind the signed-in chrome shares this layout; auth pages
   live outside it at app/(auth)/*. */
export default function MainLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <DataProvider>
      <ProfileHoverProvider>
        <AppShell>{children}</AppShell>
      </ProfileHoverProvider>
    </DataProvider>
  );
}
