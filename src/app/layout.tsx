import type { Metadata, Viewport } from "next";
import { Jost, Pinyon_Script, Tinos } from "next/font/google";
import "./globals.css";
import { ReliefPaper } from "@/components/ui/relief-paper";
import { SiteNav } from "@/components/ui/site-nav";
import { Snow } from "@/components/ui/snow";
import { CursorGlow } from "@/components/ui/cursor-glow";
import { HeadingSmear } from "@/components/ui/heading-smear";

const jost = Jost({ subsets: ["latin", "cyrillic"], variable: "--font-jost", display: "swap" });
// заголовки — классический Times (как PS Times на immersive-g.com): системный Times New Roman, а где его нет (Android) — Tinos
const serif = Tinos({ subsets: ["latin", "cyrillic"], weight: "400", variable: "--font-tinos", display: "swap", preload: false });
const script = Pinyon_Script({ subsets: ["latin"], weight: "400", variable: "--font-pinyon", display: "swap" });

const THEME_SCRIPT = `try{if(localStorage.getItem("mdm-theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}`;

export const metadata: Metadata = {
  // адрес сайта — для полных ссылок в превью (Telegram, WhatsApp)
  metadataBase: new URL("https://maison-de-mari.github.io"),
  title: "Maison De Mari — парфюмерный бутик в Ташкенте",
  description: "Распив 5 и 10 мл и флаконы под заказ: Louis Vuitton, Creed, Tom Ford, MFK, Orto Parisi и другие.",
  openGraph: {
    title: "Maison De Mari — парфюмерный бутик в Ташкенте",
    description: "Распив 5 и 10 мл и флаконы под заказ. Любовь нельзя увидеть — её можно только почувствовать. Как аромат.",
    url: "/",
    siteName: "Maison De Mari",
    locale: "ru_RU",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f4ef",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${jost.variable} ${serif.variable} ${script.variable}`} suppressHydrationWarning>
      <head>
        {/* тема — до первой отрисовки, чтобы тёмная не мигала светлой */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {/* фон всего сайта — бумага с гипсовым рельефом: проступает под курсором */}
        <ReliefPaper className="fixed inset-0 -z-10" />
        <SiteNav />
        {children}
        <Snow />
        <CursorGlow />
        <HeadingSmear />
      </body>
    </html>
  );
}
