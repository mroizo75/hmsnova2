import { Bricolage_Grotesque } from "next/font/google";
import { PublicNav } from "@/components/public-nav";
import { PublicFooter } from "@/components/public-footer";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--font-display",
  display: "swap",
  preload: true,
  adjustFontFallback: true,
});

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${display.variable} public-site min-h-dvh bg-[#F6F5F1] text-[#0F1C17]`}>
      <PublicNav />
      <main className="min-h-[calc(100dvh-4rem)]">{children}</main>
      <PublicFooter />
    </div>
  );
}
