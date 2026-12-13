import type { ReactNode } from "react";

import AppGate from "@/components/AppGate";

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="app-stage">
      <div
        className="desk-only pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 20%, rgba(61,155,255,0.16), transparent 42%), radial-gradient(circle at 82% 78%, rgba(134,236,255,0.1), transparent 45%)",
        }}
      />

      <div className="desk-only pointer-events-none absolute inset-x-0 top-8 items-center justify-center gap-3">
        <span className="text-[11px] font-semibold uppercase tracking-[0.28em] text-white/40">
          Habits — level up your life
        </span>
      </div>

      <section id="phone" aria-label="Habits tracker" className="app-phone">
        {children}
      </section>

      <div className="desk-only pointer-events-none absolute inset-x-0 bottom-6 justify-center">
        <span className="rounded-full bg-white/[0.07] px-4 py-1.5 text-[11px] font-medium text-white/45">
          Built for phones — open on your mobile for the full experience.
        </span>
      </div>
    </main>
  );
}

export default function HomePage() {
  // The ID-pass is verified on the device (offline). No user data is rendered
  // on the server, so the cached page can open without internet.
  return (
    <Shell>
      <AppGate />
    </Shell>
  );
}
