"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Renders children into the phone shell so overlays fill the whole screen. */
export default function Overlay({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setHost(document.getElementById("app-shell"));
  }, []);
  if (!host) return null;
  return createPortal(children, host);
}
