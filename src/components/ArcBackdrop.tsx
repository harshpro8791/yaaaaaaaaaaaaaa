"use client";

import { useState, type CSSProperties } from "react";

import ArcArt from "@/components/ArcArt";
import type { Arc } from "@/lib/arcs";

// Plain inline positioning (no `inset` shorthand / modern colour functions)
// so the banner renders in older Android WebViews used by APK wrappers too.
const FILL: CSSProperties = { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };

/**
 * Arc banner artwork. Loads eagerly (lazy images inside scroll containers are
 * unreliable in WebViews) and falls back to hand-drawn SVG scenery if the
 * image ever fails to load, so a banner is never blank.
 */
export default function ArcBackdrop({ arc }: { arc: Arc }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(arc.image) && !failed;

  return (
    <>
      <div aria-hidden="true" style={{ ...FILL, backgroundColor: "#0b0b0e" }}>
        {showImage ? (
          <img
            src={arc.image}
            alt=""
            loading="eager"
            decoding="async"
            draggable={false}
            onError={() => setFailed(true)}
            style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <ArcArt variant={arc.art ?? arc.fallbackArt ?? "neon"} uid={arc.id} />
        )}
      </div>
      <div
        aria-hidden="true"
        style={{
          ...FILL,
          background:
            "linear-gradient(to top, rgba(0,0,0,0.96) 0%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0.12) 100%)",
        }}
      />
    </>
  );
}
