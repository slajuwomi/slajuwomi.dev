"use client";

import { useEffect, useState } from "react";
import {
  type LabColors,
  SITE_COLORS,
  setLabColors,
  useLabColors,
} from "@/lib/theme-lab";

const PRESETS: { name: string; colors: LabColors }[] = [
  { name: "Sky (live)", colors: SITE_COLORS },
  {
    name: "Red (old)",
    colors: { accent: "#e5534b", glow: "#c42323", shine: "#ffffff" },
  },
  {
    name: "Rose gold",
    colors: { accent: "#e8b4ab", glow: "#d4968d", shine: "#ffffff" },
  },
  {
    name: "Amber",
    colors: { accent: "#f0a640", glow: "#c46a12", shine: "#ffffff" },
  },
  {
    name: "Gold",
    colors: { accent: "#e6c36a", glow: "#a57c1b", shine: "#fff6e0" },
  },
  {
    name: "Mint",
    colors: { accent: "#6ee7b7", glow: "#109b6c", shine: "#ffffff" },
  },
  {
    name: "Teal",
    colors: { accent: "#5fd4cf", glow: "#0f8f8a", shine: "#ffffff" },
  },
  {
    name: "Violet",
    colors: { accent: "#b69cff", glow: "#6d3fe0", shine: "#ffffff" },
  },
  {
    name: "Pink",
    colors: { accent: "#ff8fc7", glow: "#c2286f", shine: "#ffffff" },
  },
  {
    name: "Silver",
    colors: { accent: "#d4d4d8", glow: "#6b7280", shine: "#ffffff" },
  },
];

const FIELDS: { key: keyof LabColors; label: string }[] = [
  { key: "accent", label: "Accent text" },
  { key: "glow", label: "Shader glow" },
  { key: "shine", label: "Shader highlights" },
];

/**
 * Dev-only panel for trying site colors live. Overrides the accent CSS
 * variables and the ferrofluid lights; nothing here ships to production.
 */
export function ThemeLab() {
  const lab = useLabColors();
  const current = lab ?? SITE_COLORS;
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const root = document.documentElement.style;
    if (!lab) {
      root.removeProperty("--color-accent");
      root.removeProperty("--color-accent-hover");
      root.removeProperty("--color-focus");
      return;
    }
    root.setProperty("--color-accent", lab.accent);
    root.setProperty(
      "--color-accent-hover",
      `color-mix(in oklab, ${lab.accent}, white 35%)`,
    );
    root.setProperty("--color-focus", lab.accent);
  }, [lab]);

  const copy = async () => {
    const text = `accent ${current.accent}\nglow ${current.glow}\nhighlights ${current.shine}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };

  if (!open) {
    return (
      <button
        type="button"
        className="theme-lab-tab"
        onClick={() => setOpen(true)}
      >
        Colors
      </button>
    );
  }

  return (
    <aside className="theme-lab" aria-label="Color lab">
      <div className="theme-lab-head">
        <strong>Color lab</strong>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="Hide color lab"
        >
          ×
        </button>
      </div>

      <div className="theme-lab-presets">
        {PRESETS.map((preset) => {
          const active =
            preset.colors.accent === current.accent &&
            preset.colors.glow === current.glow &&
            preset.colors.shine === current.shine;
          return (
            <button
              key={preset.name}
              type="button"
              aria-pressed={active}
              onClick={() =>
                setLabColors(
                  preset.colors === SITE_COLORS ? null : preset.colors,
                )
              }
            >
              <span
                className="theme-lab-swatch"
                style={{
                  background: `linear-gradient(135deg, ${preset.colors.accent} 50%, ${preset.colors.glow} 50%)`,
                }}
              />
              {preset.name}
            </button>
          );
        })}
      </div>

      {FIELDS.map((field) => (
        <label key={field.key} className="theme-lab-field">
          <span>{field.label}</span>
          <input
            type="color"
            value={current[field.key]}
            onChange={(event) =>
              setLabColors({ ...current, [field.key]: event.target.value })
            }
          />
          <code>{current[field.key]}</code>
        </label>
      ))}

      <div className="theme-lab-actions">
        <button type="button" onClick={copy}>
          {copied ? "Copied" : "Copy values"}
        </button>
        <button type="button" onClick={() => setLabColors(null)}>
          Reset
        </button>
      </div>
    </aside>
  );
}
