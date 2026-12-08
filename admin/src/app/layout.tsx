import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Space_Grotesk } from "next/font/google";
import "./globals.css";

const arabicSans = IBM_Plex_Sans_Arabic({
  variable: "--font-arabic",
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "700"],
  display: "swap",
});

const displayLatin = Space_Grotesk({
  variable: "--font-display-latin",
  subsets: ["latin"],
  weight: ["700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gen Z Startup | نظام إدارة المجتمع",
  description:
    "لوحة إدارة أعضاء مجتمع Gen Z Startup لرواد الأعمال الشباب — التقارير، المراجعة، الملاحظات، وإعدادات الانضمام.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${arabicSans.variable} ${displayLatin.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#000B27] font-sans text-white selection:bg-[#FDC903] selection:text-[#000B27]">
        {children}
      </body>
    </html>
  );
}
