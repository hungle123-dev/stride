import { AnnouncementBar } from "@/features/navigation/components/announcement-bar";
import { SiteFooter } from "@/features/navigation/components/site-footer";
import { SiteHeader } from "@/features/navigation/components/site-header";

export default function StorefrontLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">
        Bỏ qua đến nội dung chính
      </a>
      <AnnouncementBar />
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
