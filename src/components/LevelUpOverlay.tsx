import { CheckIcon } from "@/components/icons";

type Props = {
  level: number;
  rank: string;
  rankCode: string;
  totalXp: number;
  onClose: () => void;
};

export default function LevelUpOverlay({ level, rank, rankCode, totalXp, onClose }: Props) {
  return (
    <div className="absolute inset-0 z-[70] flex flex-col items-center justify-center px-6">
      <div
        className="absolute inset-0 bg-[#070b16]"
        style={{
          backgroundImage: "url(/images/system-glow.jpg)",
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#070b16]/70 via-[#070b16]/30 to-[#070b16]/85" />

      <div className="relative flex w-full max-w-[320px] flex-col items-center text-center">
        <p className="animate-rise text-[10px] font-semibold uppercase tracking-[0.42em] app-ac-tx">
          System
        </p>

        <div
          className="animate-pop mt-4 grid h-[112px] w-[112px] place-items-center"
          style={{
            background: "linear-gradient(160deg, color-mix(in srgb, var(--ac) 22%, transparent), rgba(167,139,250,0.18))",
            clipPath: "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)",
            boxShadow: "0 0 60px color-mix(in srgb, var(--ac) 35%, transparent)",
          }}
        >
          <div
            className="grid h-[96px] w-[96px] place-items-center bg-[#0a1222]"
            style={{ clipPath: "polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)" }}
          >
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.3em] text-cyan-300/70">
                Level
              </p>
              <p className="text-[38px] font-semibold leading-none app-tx tabular-nums">
                {level}
              </p>
            </div>
          </div>
        </div>

        <h2 className="animate-rise mt-5 text-[30px] font-semibold uppercase leading-none tracking-[0.14em] app-tx">
          Level Up
        </h2>
        <p className="animate-rise mt-2 text-[13px] font-medium app-ac-tx">
          Rank {rankCode} · {rank}
        </p>
        <p className="animate-rise mt-1 text-[11px] app-soft">
          {totalXp.toLocaleString()} total XP — keep the streak alive.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="tap animate-rise mt-7 flex items-center gap-2 rounded-full app-ac px-7 py-3 text-[13px] font-semibold app-onac shadow-[0_18px_40px_-16px_color-mix(in srgb, var(--ac) 80%, transparent)]"
        >
          <CheckIcon className="h-4 w-4" strokeWidth={3} />
          Continue
        </button>
      </div>
    </div>
  );
}
