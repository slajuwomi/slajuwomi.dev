"use client";

import Ferrofluid from "@/components/ferrofluid/Ferrofluid";
import { SITE_COLORS, useLabColors } from "@/lib/theme-lab";

export function FerrofluidBackground() {
  const lab = useLabColors();
  const { glow, shine } = lab ?? SITE_COLORS;
  return (
    <div className="ferrofluid-background" aria-hidden="true">
      <Ferrofluid
        colors={[shine, shine, glow]}
        spikeHeight={1}
        sharpness={2.5}
        tilt={48}
        mouseInteraction
        clickPulse
      />
    </div>
  );
}
