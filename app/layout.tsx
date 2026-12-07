import type { Metadata } from "next";
import { Shantell_Sans } from "next/font/google";
import Link from "next/link";
import Decor from "./ui/decor";
import Ocean from "./ui/ocean";
import ThemeToggle from "./components/theme-toggle";
import "./globals.css";

const shantell = Shantell_Sans({ variable: "--font-shantell", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "motio — photobooth",
  description: "A free photobooth in your browser. No sign-up, no dignity required.",
};

// Runs before first paint so a saved or system dark theme never flashes light.
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${shantell.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">
        <Decor />
        <Ocean />
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <Link href="/" className="text-3xl font-bold text-wine">
            motio
          </Link>
          <nav className="flex items-center gap-4">
            <Link href="/wall" className="text-lg font-bold text-wine underline-offset-4 hover:underline">
              the wall
            </Link>
            <ThemeToggle />
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
