"use client";

import { useCallback, useEffect, useState } from "react";

import { HAPTIC, haptic } from "@/lib/haptics";
import { canonicalId, generateLicense, passwordFor } from "@/lib/license";
import { IS_APK } from "@/lib/native";
import { PLAN_ORDER, PLANS, planOf, timeLeft, type PlanId } from "@/lib/plans";

type PassRow = {
  id: number;
  username: string;
  plan: PlanId;
  planLabel: string;
  isAdmin: boolean;
  disabled: boolean;
  status: "unused" | "active" | "expired" | "revoked";
  activatedAt: string | null;
  expiresAt: string | null;
  lastLoginAt: string | null;
};

type Issued = { id: string; password: string; planLabel: string; note?: string };

const STATUS_STYLE: Record<PassRow["status"], { label: string; color: string }> = {
  unused: { label: "Not used yet", color: "#9fb3c8" },
  active: { label: "Active", color: "#7fe3a1" },
  expired: { label: "Expired", color: "#ff8a94" },
  revoked: { label: "Revoked", color: "#ff6b5b" },
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function planLabelForId(id: string): string {
  const prefix = id[0];
  return prefix === "T" ? PLANS.trial.label : prefix === "H" ? PLANS.hunter.label : prefix === "A" ? "Admin Pass" : PLANS.monarch.label;
}

/** Admin-only: create unique ID-passes (offline) and manage them. */
export default function AdminPasses({ onToast }: { onToast: (message: string) => void }) {
  const [plan, setPlan] = useState<PlanId>("hunter");
  const [issued, setIssued] = useState<Issued | null>(null);
  const [lookup, setLookup] = useState("");
  const [passes, setPasses] = useState<PassRow[]>([]);
  const [listError, setListError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const load = useCallback(() => {
    fetch("/api/admin/passes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("list failed"))))
      .then((data: { passes?: PassRow[] }) => {
        setPasses(data.passes ?? []);
        setListError(false);
      })
      .catch(() => setListError(true));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async () => {
    const pass = generateLicense(plan); // created right here, offline
    haptic(HAPTIC.success);
    let note: string | undefined;
    try {
      const res = await fetch("/api/admin/passes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pass.id }),
      });
      if (!res.ok) throw new Error("register failed");
      load();
    } catch {
      note = `New ${PLANS[plan].label} · offline (it will appear in the list after first online use)`;
    }
    setIssued({ id: pass.id, password: pass.password, planLabel: PLANS[plan].label, note });
  };

  const showFor = (rawId: string) => {
    const id = canonicalId(rawId);
    if (!id) {
      onToast("That is not a valid ID (format: H-7KX2-QM4P).");
      return;
    }
    haptic(HAPTIC.tap);
    setIssued({ id, password: passwordFor(id), planLabel: planLabelForId(id), note: `Password for ${id}` });
  };

  const act = async (row: PassRow, action: "revoke" | "restore") => {
    haptic(HAPTIC.tap);
    try {
      const res = await fetch(`/api/admin/passes/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed.");
      onToast(action === "revoke" ? `${row.username} revoked (blocked when online)` : `${row.username} restored`);
      load();
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Failed.");
    }
  };

  const remove = async (row: PassRow) => {
    try {
      const res = await fetch(`/api/admin/passes/${row.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      setConfirmDelete(null);
      onToast(`${row.username} deleted`);
      load();
    } catch {
      onToast("Could not delete pass.");
    }
  };

  return (
    <section className="mt-3 rounded-[24px] border app-line app-card p-4" aria-label="Admin: issue ID-passes">
      <h2 className="text-[14px] font-semibold">👑 Admin · Create ID-passes</h2>
      <p className="mt-0.5 text-[10px] app-soft">
        Every pass is unique and verified offline inside the app. Its timer starts at the user&apos;s first login.
      </p>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {PLAN_ORDER.map((id) => {
          const p = PLANS[id];
          const selected = plan === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                haptic(HAPTIC.tap);
                setPlan(id);
              }}
              className={`tap rounded-2xl border p-2.5 text-center ${selected ? "app-acbd app-acsoft" : "app-line app-card2"}`}
            >
              <span className="text-[18px]">{p.icon}</span>
              <span className="mt-0.5 block text-[10.5px] font-semibold">{p.label}</span>
              <span className="block text-[9px] app-faint">{p.short}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => void generate()}
        className="tap mt-2.5 w-full rounded-2xl app-ac py-2.5 text-[12.5px] font-semibold app-onac"
      >
        ✨ Generate new {PLANS[plan].label}
      </button>

      {issued ? (
        <div className="mt-3 rounded-2xl border app-acbd app-card2 p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] app-ac-tx">{issued.note ?? `New ${issued.planLabel}`}</p>
          <div className="mt-2 space-y-1 text-[13px]">
            <p className="flex justify-between gap-2">
              <span className="app-soft">ID</span>
              <code className="font-semibold tracking-[0.06em]">{issued.id}</code>
            </p>
            <p className="flex justify-between gap-2">
              <span className="app-soft">Password</span>
              <code className="font-semibold tracking-[0.06em]">{issued.password}</code>
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              const ok = await copyText(`habits. ${issued.planLabel}\nID: ${issued.id}\nPassword: ${issued.password}`);
              onToast(ok ? "Copied — send it to the user 📋" : "Copy not available, write it down.");
            }}
            className="tap mt-2.5 w-full rounded-xl app-ac py-2 text-[11.5px] font-semibold app-onac"
          >
            📋 Copy ID & password
          </button>
        </div>
      ) : null}

      <p className="mb-1.5 mt-4 text-[10px] font-semibold uppercase tracking-[0.14em] app-faint">User forgot password?</p>
      <div className="flex items-center gap-2">
        <input
          value={lookup}
          onChange={(e) => setLookup(e.target.value.toUpperCase())}
          placeholder="Enter their ID"
          autoCapitalize="characters"
          className="min-w-0 flex-1 rounded-full border app-line app-card2 px-3 py-2 text-[12px] font-semibold tracking-[0.05em] outline-none"
        />
        <button type="button" onClick={() => showFor(lookup)} className="tap rounded-full app-card2 px-3 py-2 text-[11px] font-semibold">
          🔑 Show
        </button>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] app-faint">{IS_APK ? "Passes created on this phone" : "Passes seen online"} ({passes.length})</p>
        <button type="button" onClick={load} className="tap text-[10.5px] font-semibold app-ac-tx">
          Refresh
        </button>
      </div>
      {listError ? <p className="mt-2 text-[10.5px] app-faint">Offline — the list loads when you are back online.</p> : null}
      <ul className="mt-2 space-y-2">
        {passes.map((row) => {
          const p = planOf(row.plan);
          const st = STATUS_STYLE[row.status];
          return (
            <li key={row.id} className="rounded-2xl app-card2 px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                <span className="text-[18px]">{row.isAdmin ? "🛡" : p.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[12px] font-semibold tracking-[0.04em]">
                    {row.username}
                    {row.isAdmin ? <span className="ml-1.5 text-[9px] font-bold uppercase tracking-normal app-ac-tx">admin</span> : null}
                  </p>
                  <p className="truncate text-[9.5px] app-faint">
                    {row.isAdmin ? "Admin Pass" : p.label} · {row.status === "active" ? timeLeft(row.expiresAt) : st.label}
                  </p>
                </div>
                <span className="shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold" style={{ color: st.color, background: `${st.color}1f` }}>
                  {st.label}
                </span>
              </div>
              {!row.isAdmin ? (
                confirmDelete === row.id ? (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="font-semibold text-[#ff6b5b]">Delete user and all their data?</span>
                    <span className="flex gap-1.5">
                      <button type="button" onClick={() => setConfirmDelete(null)} className="tap rounded-full app-card px-2.5 py-1 font-semibold">
                        Keep
                      </button>
                      <button type="button" onClick={() => void remove(row)} className="tap rounded-full bg-[#ff5f6d] px-2.5 py-1 font-semibold text-white">
                        Delete
                      </button>
                    </span>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {canonicalId(row.username) ? (
                      <button type="button" onClick={() => showFor(row.username)} className="tap rounded-full app-card px-2.5 py-1 text-[10px] font-semibold">
                        🔑 Password
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void act(row, row.disabled ? "restore" : "revoke")}
                      className="tap rounded-full app-card px-2.5 py-1 text-[10px] font-semibold"
                    >
                      {row.disabled ? "↩ Restore" : "⛔ Revoke"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(row.id)}
                      className="tap rounded-full app-card px-2.5 py-1 text-[10px] font-semibold text-[#ff6b5b]"
                    >
                      🗑 Delete
                    </button>
                  </div>
                )
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
