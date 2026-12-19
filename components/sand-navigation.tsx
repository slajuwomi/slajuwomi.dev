"use client";

import Script from "next/script";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    sandstorm?: (
      change: () => void | Promise<void>,
      reverse?: boolean,
    ) => Promise<void>;
  }
}

function depth(path: string) {
  return path.split("/").filter(Boolean).length;
}

function entryIndex() {
  return (
    window as Window & { navigation?: { currentEntry?: { index: number } } }
  ).navigation?.currentEntry?.index;
}

export function SandNavigation() {
  const pathname = usePathname();
  const router = useRouter();
  const current = useRef<{ path: string; index?: number }>({ path: pathname });
  const reveal = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    current.current = { path: pathname, index: entryIndex() };
    reveal.current?.();
  }, [pathname]);

  useEffect(() => {
    const wind = new Audio("/sand.mp3");
    wind.volume = 0.45;

    function hover(event: PointerEvent) {
      if (event.pointerType === "touch" || !(event.target instanceof Element))
        return;
      const link = event.target.closest("a[href]");
      if (
        !link ||
        (event.relatedTarget instanceof Node &&
          link.contains(event.relatedTarget))
      )
        return;
      if (!wind.paused && wind.currentTime < 0.16) return;
      wind.currentTime = 0;
      wind.playbackRate = 0.93 + Math.random() * 0.14;
      // A browser can block playback until the first user gesture.
      void wind.play().catch(() => {});
    }

    function navigate(event: MouseEvent) {
      if (
        !window.sandstorm ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self")
      )
        return;
      const url = new URL(link.href);
      if (
        url.origin !== location.origin ||
        url.pathname === location.pathname ||
        !(url.pathname === "/" || /^\/writing(?:\/|$)/.test(url.pathname))
      )
        return;

      event.preventDefault();
      void window.sandstorm(
        () =>
          new Promise<void>((resolve) => {
            // Reveal on route commit, with a fallback for failed or cancelled loads.
            const timeout = window.setTimeout(finish, 3000);
            function finish() {
              window.clearTimeout(timeout);
              reveal.current = undefined;
              resolve();
            }
            reveal.current = finish;
            router.push(url.pathname + url.search + url.hash);
          }),
        depth(url.pathname) < depth(location.pathname),
      );
    }

    function traverse() {
      const previous = current.current;
      if (
        !window.sandstorm ||
        previous.path === location.pathname ||
        reveal.current
      )
        return;
      const index = entryIndex();
      const reverse =
        index !== undefined && previous.index !== undefined
          ? index < previous.index
          : depth(location.pathname) <= depth(previous.path);

      // Next handles popstate immediately. Hold the outgoing content over the
      // live route until the sand is opaque, without modifying browser history.
      const page = document.querySelector<HTMLElement>(".site-canvas");
      if (!page || matchMedia("(prefers-reduced-motion: reduce)").matches)
        return;
      const still = page.cloneNode(true) as HTMLElement;
      still.inert = true;
      still.style.cssText = `position:fixed;left:0;right:0;top:${-scrollY}px;pointer-events:none`;
      const visibility = page.style.visibility;
      page.style.visibility = "hidden";
      document.body.append(still);
      function release() {
        still.remove();
        if (page) page.style.visibility = visibility;
      }
      void window.sandstorm(release, reverse).finally(release);
    }

    window.addEventListener("popstate", traverse, true);
    document.addEventListener("pointerover", hover);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("popstate", traverse, true);
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("click", navigate, true);
      wind.pause();
      reveal.current?.();
    };
  }, [router]);

  return (
    <>
      <Script src="/sandstorm.js" strategy="afterInteractive" />
      <Script src="/sand-links.js" strategy="afterInteractive" />
    </>
  );
}
