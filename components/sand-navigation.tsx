"use client";

import Script from "next/script";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    sandstorm?: (change: () => void | Promise<void>) => Promise<void>;
  }
}

export function SandNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const reveal = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    reveal.current?.();
  }, [pathname]);

  useEffect(() => {
    const wind = new Audio("/sand.mp3");
    wind.volume = 0.45;

    function hover(event: PointerEvent) {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
      const link = event.target.closest("a[href]");
      if (!link || (event.relatedTarget instanceof Node && link.contains(event.relatedTarget))) return;
      if (!wind.paused && wind.currentTime < 0.16) return;
      wind.currentTime = 0;
      wind.playbackRate = 0.93 + Math.random() * 0.14;
      // A browser can block playback until the first user gesture.
      void wind.play().catch(() => {});
    }

    function navigate(event: MouseEvent) {
      if (!window.sandstorm || event.defaultPrevented || event.button !== 0 ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
      const url = new URL(link.href);
      if (url.origin !== location.origin || url.pathname === location.pathname ||
          !(url.pathname === "/" || /^\/writing(?:\/|$)/.test(url.pathname))) return;

      event.preventDefault();
      void window.sandstorm(() => new Promise<void>((resolve) => {
        // Reveal on route commit, with a fallback for failed or cancelled loads.
        const timeout = window.setTimeout(finish, 3000);
        function finish() {
          window.clearTimeout(timeout);
          reveal.current = undefined;
          resolve();
        }
        reveal.current = finish;
        router.push(url.pathname + url.search + url.hash);
      }));
    }

    document.addEventListener("pointerover", hover);
    document.addEventListener("click", navigate, true);
    return () => {
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("click", navigate, true);
      wind.pause();
      reveal.current?.();
    };
  }, [router]);

  return <Script src="/sandstorm.js" strategy="afterInteractive" />;
}
