import type { Metadata } from "next";
import Link from "next/link";
import ThemeToggle from "./components/theme-toggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "motio — photobooth",
  description: "A free little photobooth in your browser. No sign-up.",
};

// Runs before first paint so a saved or system dark theme never flashes light.
const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4 border-b border-foreground/10">
          <Link href="/" className="inline-block bg-label border border-foreground px-3 py-1 stitched">
            <span className="text-xl font-bold uppercase tracking-tight">MOTIO</span>
          </Link>
          <ThemeToggle />
        </header>
        {children}
      </body>
    </html>
  );
}
