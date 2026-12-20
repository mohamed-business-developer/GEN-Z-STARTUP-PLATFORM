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

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Gen Z Startup | مجتمع رواد الأعمال الشباب",
  description:
    "سجّل انضمامك لمجتمع Gen Z Startup لرواد الأعمال وصنّاع المشاريع من جيل Z — تشبيك حقيقي، تبادل خبرات، ودخول مباشر للـ Community.",
  openGraph: {
    title: "Gen Z Startup | مجتمع رواد الأعمال الشباب",
    description:
      "مجتمع يجمع المؤسسين ورواد الأعمال الشباب من جيل Z. سجّل بياناتك في أقل من دقيقة وادخل الـ Community مباشرة.",
    locale: "ar_EG",
    type: "website",
    images: [
      {
        url: "/brand/logo-original.jpg",
        width: 1024,
        height: 576,
        alt: "Gen Z Startup Logo",
      },
    ],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className={`${arabicSans.variable} ${displayLatin.variable} dark h-full scroll-smooth antialiased`}
    >
      <body className="min-h-full bg-[#000B27] font-sans text-white selection:bg-[#FDC903] selection:text-[#000B27]">
        {children}
      </body>
    </html>
  );
}
