"use client";

import { useSyncExternalStore } from "react";

/** Colors the dev-only theme lab can change while the site is running. */
export type LabColors = {
  /** Accent text: headings, active nav, dates, link hover. */
  accent: string;
  /** Shader fill light, the colored glow on the ferrofluid. */
  glow: string;
  /** Shader key and strip lights, the highlights on the spikes. */
  shine: string;
};

export const SITE_COLORS: LabColors = {
  accent: "#e5534b",
  glow: "#c42323",
  shine: "#ffffff",
};

const KEY = "theme-lab";
let colors: LabColors | null = null;
const listeners = new Set<() => void>();

function read(): LabColors | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...SITE_COLORS, ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function setLabColors(next: LabColors | null) {
  colors = next;
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next));
    else localStorage.removeItem(KEY);
  } catch {}
  listeners.forEach((listener) => listener());
}

/** Lab override if one is set, otherwise null so the site keeps its own colors. */
export function useLabColors(): LabColors | null {
  return useSyncExternalStore(
    (listener) => {
      if (colors === null) colors = read();
      listeners.add(listener);
      listener();
      return () => listeners.delete(listener);
    },
    () => colors,
    () => null,
  );
}
