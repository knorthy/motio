"use client";

import { useEffect, useLayoutEffect } from "react";

// The tab icon is the halftone camera, in the page's own colors. Next adds its own favicon.ico link that React owns,
// so it is rewritten rather than removed (removing it breaks React); every icon link then points at the same picture.
function setFavicon() {
  const href = document.documentElement.dataset.theme === "dark" ? "/favicon-dark.png" : "/favicon-light.png";
  let links = document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']");
  if (!links.length) {
    const own = document.createElement("link");
    own.rel = "icon";
    document.head.append(own);
    links = document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']");
  }
  links.forEach((link) => {
    if (link.getAttribute("href") === href) return;
    link.type = "image/png";
    link.removeAttribute("sizes");
    link.setAttribute("href", href);
  });
}

export default function ThemeToggle() {
  // React's dev remount drops the attribute the head script set; put it back.
  useLayoutEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem("theme");
    } catch {}
    document.documentElement.dataset.theme =
      saved || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  }, []);

  useEffect(() => {
    setFavicon();
    const watch = new MutationObserver(setFavicon);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    watch.observe(document.head, { childList: true }); // Next puts its own icon back after navigations
    return () => watch.disconnect();
  }, []);

  function toggle() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => {
      document.documentElement.dataset.theme = next;
    };
    // Cross-fades the whole page where the browser can; elsewhere the colors just switch.
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) apply();
    else document.startViewTransition(apply);
    try {
      localStorage.setItem("theme", next);
    } catch {}
  }

  return (
    <button
      onClick={toggle}
      aria-label="Switch between light and dark mode"
      className="relative grid size-11 cursor-pointer place-items-center text-wine"
    >
      <svg viewBox="0 0 24 24" className="absolute size-7 transition-[rotate,scale,opacity] duration-500 ease-out motion-reduce:transition-none in-data-[theme=dark]:-rotate-90 in-data-[theme=dark]:scale-0 in-data-[theme=dark]:opacity-0" fill="currentColor" aria-hidden>
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
      <svg viewBox="0 0 24 24" className="absolute size-7 transition-[rotate,scale,opacity] duration-500 ease-out motion-reduce:transition-none rotate-90 scale-0 opacity-0 in-data-[theme=dark]:rotate-0 in-data-[theme=dark]:scale-100 in-data-[theme=dark]:opacity-100" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
    </button>
  );
}
