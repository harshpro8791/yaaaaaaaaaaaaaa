"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import AnimeFx from "@/components/AnimeFx";
import Overlay from "@/components/Overlay";
import { CloseIcon, PencilIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { formatShort } from "@/lib/dates";
import { HAPTIC, haptic } from "@/lib/haptics";
import { fileToDataUrl, makeThumb } from "@/lib/image";
import type { Note } from "@/lib/types";

type Props = {
  onToast: (message: string) => void;
};

/*
 * Performance notes (APK / Android WebView):
 * - no backdrop-filter, no rotated cards, light shadows
 * - the list only carries ~6KB thumbnails; the full photo is fetched when a
 *   page is opened, then cached
 * - the anime FX gets a stable onDone callback so its timer never restarts
 */
export default function Notebook({ onToast }: Props) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [view, setView] = useState<"cover" | "book">("cover");
  const [reader, setReader] = useState<Note | null>(null);
  const [readerLoading, setReaderLoading] = useState(false);
  const [editor, setEditor] = useState<{ note: Note | null } | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftImage, setDraftImage] = useState<string | null>(null);
  const [draftThumb, setDraftThumb] = useState<string | null>(null);
  const [imageChanged, setImageChanged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [fx, setFx] = useState<"open" | "close" | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const midTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fxRunning = useRef(false);
  const fullCache = useRef(new Map<number, Note>());

  const load = useCallback(() => {
    fetch("/api/notes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { notes?: Note[] } | null) => {
        if (data?.notes) setNotes(data.notes);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    load();
    return () => {
      if (midTimer.current) clearTimeout(midTimer.current);
    };
  }, [load]);

  // Play the anime cut and swap content at the impact frame.
  const play = useCallback((kind: "open" | "close", mid: () => void) => {
    if (fxRunning.current) return;
    fxRunning.current = true;
    haptic(HAPTIC.open);
    setFx(kind);
    if (midTimer.current) clearTimeout(midTimer.current);
    midTimer.current = setTimeout(mid, kind === "open" ? 200 : 170);
  }, []);

  const fxDone = useCallback(() => {
    fxRunning.current = false;
    setFx(null);
  }, []);

  const openReader = (note: Note) => {
    play("open", () => setReader(fullCache.current.get(note.id) ?? note));
    if (!note.hasImage || fullCache.current.has(note.id)) return;

    setReaderLoading(true);
    fetch(`/api/notes/${note.id}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { note?: Note } | null) => {
        const full = data?.note;
        if (!full) return;
        fullCache.current.set(full.id, full);
        setReader((current) => (current && current.id === full.id ? full : current));
        // Older pages saved before thumbnails existed: create one once.
        if (full.image && !full.thumb) {
          void makeThumb(full.image)
            .then((thumb) => {
              setNotes((list) => list.map((n) => (n.id === full.id ? { ...n, thumb } : n)));
              return fetch(`/api/notes/${full.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ thumb }),
              });
            })
            .catch(() => undefined);
        }
      })
      .catch(() => undefined)
      .finally(() => setReaderLoading(false));
  };

  const openDraft = (note: Note | null) => {
    setDraftTitle(note?.title ?? "");
    setDraftBody(note?.body ?? "");
    setDraftImage(note?.image ?? null);
    setDraftThumb(note?.thumb ?? null);
    setImageChanged(false);
    setEditor({ note });
  };

  const saveDraft = async () => {
    if (busy || !editor) return;
    if (!draftBody.trim() && !draftImage && !draftTitle.trim()) {
      onToast("Write a target or attach a photo first.");
      return;
    }
    setBusy(true);
    try {
      const payload: Record<string, unknown> = {
        title: draftTitle.trim() || "Untitled page",
        body: draftBody,
      };
      // Only upload the photo when it is new or changed.
      if (!editor.note || imageChanged) {
        payload.image = draftImage;
        payload.thumb = draftImage ? draftThumb : null;
      }
      const res = await fetch(editor.note ? `/api/notes/${editor.note.id}` : "/api/notes", {
        method: editor.note ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("save failed");
      if (editor.note) fullCache.current.delete(editor.note.id);
      load();
      haptic(HAPTIC.success);
      onToast(editor.note ? "Page updated ✍️" : "New page written ✍️");
      play("close", () => setEditor(null));
    } catch {
      onToast("Could not save that page.");
    } finally {
      setBusy(false);
    }
  };

  const removeNote = async (note: Note) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/notes/${note.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("delete failed");
      fullCache.current.delete(note.id);
      setNotes((list) => list.filter((n) => n.id !== note.id));
      setConfirmId(null);
      haptic(HAPTIC.success);
      onToast("Page torn out 🗑️");
      if (reader?.id === note.id) play("close", () => setReader(null));
    } catch {
      onToast("Could not delete that page.");
    } finally {
      setBusy(false);
    }
  };

  const togglePin = async (note: Note) => {
    const pinned = !note.pinned;
    haptic(HAPTIC.tap);
    setNotes((list) => list.map((n) => (n.id === note.id ? { ...n, pinned } : n)));
    setReader((current) => (current && current.id === note.id ? { ...current, pinned } : current));
    const cached = fullCache.current.get(note.id);
    if (cached) fullCache.current.set(note.id, { ...cached, pinned });
    try {
      const res = await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      if (res.ok) load();
    } catch {
      /* ignore */
    }
  };

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const full = await fileToDataUrl(file);
      const thumb = await makeThumb(full);
      setDraftImage(full);
      setDraftThumb(thumb);
      setImageChanged(true);
      onToast("Photo attached 📎");
    } catch {
      onToast("Could not read that photo.");
    }
  };

  const photoCount = notes.filter((n) => n.hasImage).length;
  const readerPhotoPending = Boolean(reader?.hasImage && !reader.image);

  return (
    <section aria-label="Notebook" className="relative">
      {/* ── Cover ── */}
      {view === "cover" ? (
        <button
          type="button"
          onClick={() => play("open", () => setView("book"))}
          className="tap relative block w-full overflow-hidden rounded-[20px] border border-[#4a3a26]/60 text-left shadow-[0_10px_24px_-16px_rgba(0,0,0,0.9)]"
          style={{ background: "linear-gradient(140deg, #33261a 0%, #241a10 55%, #170f08 100%)" }}
        >
          <div className="absolute inset-y-2 right-1.5 w-2 rounded-r-sm bg-[#e8dfc8]" />
          <div className="absolute inset-y-3 right-3 w-[3px] bg-[#d6cbae]" />
          <div className="absolute inset-y-0 right-8 w-[5px] bg-[#0d0906]/80" />
          <div className="absolute inset-y-0 left-0 flex w-7 flex-col items-center justify-around bg-[#120c07]/70 py-2">
            {Array.from({ length: 9 }).map((_, i) => (
              <span key={i} className="h-2.5 w-4 rounded-full border-2 border-[#b9ae94]/80" />
            ))}
          </div>

          <div className="relative py-5 pl-11 pr-12">
            <p className="text-[8.5px] font-semibold uppercase tracking-[0.3em] text-[#c9b98f]/70">
              Field journal
            </p>
            <h3 className="mt-1 text-[19px] font-semibold tracking-[0.02em] text-[#efe3c4]">
              Hunter&apos;s Notebook
            </h3>
            <p className="mt-1 text-[10.5px] leading-snug text-[#c9b98f]/70">
              Next targets, plans and proof — written like paper, kept like loot.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <span className="rounded-full bg-[#efe3c4]/10 px-2.5 py-1 text-[9.5px] font-semibold text-[#efe3c4]/80">
                {notes.length} page{notes.length === 1 ? "" : "s"}
              </span>
              <span className="rounded-full bg-[#efe3c4]/10 px-2.5 py-1 text-[9.5px] font-semibold text-[#efe3c4]/80">
                {photoCount} photo{photoCount === 1 ? "" : "s"}
              </span>
              <span className="ml-auto text-[9px] font-semibold uppercase tracking-[0.18em] text-[#c9b98f]/60">
                tap to open ⚔
              </span>
            </div>
          </div>
        </button>
      ) : (
        /* ── Open book ── */
        <div className="animate-fade rounded-[20px] border border-[#4a3a26]/50 bg-[#171310] p-3">
          <div className="flex items-center justify-between px-1 pb-2">
            <div>
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.26em] text-[#c9b98f]/70">
                Field journal
              </p>
              <h3 className="text-[15px] font-semibold text-[#efe3c4]">Notebook</h3>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => play("open", () => openDraft(null))}
                className="tap flex items-center gap-1 rounded-full bg-[#efe3c4] px-3 py-1.5 text-[10.5px] font-semibold text-[#241a10]"
              >
                <PlusIcon className="h-3.5 w-3.5" strokeWidth={2.6} /> New page
              </button>
              <button
                type="button"
                onClick={() => play("close", () => setView("cover"))}
                aria-label="Close notebook"
                className="tap grid h-7 w-7 place-items-center rounded-full bg-white/10 text-[#efe3c4]/80"
              >
                <CloseIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {notes.length === 0 ? (
            <div className="paper-plain rounded-lg px-4 py-8 text-center">
              <p className="text-[13px] font-semibold text-[#2b2620]">Blank notebook</p>
              <p className="mt-1 text-[11px] text-[#6b5f4c]">Write your next target on the first page.</p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {notes.map((note) => (
                <li key={note.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openReader(note)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") openReader(note);
                    }}
                    className="paper relative cursor-pointer rounded-[6px] px-4 py-3 pl-9 shadow-[0_4px_10px_-6px_rgba(0,0,0,0.7)]"
                  >
                    <span className="tape absolute -top-1.5 left-1/2 h-3.5 w-12 -translate-x-1/2 rounded-[2px]" />
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold leading-[26px] text-[#2b2620]">
                          {note.pinned ? "📌 " : ""}
                          {note.title}
                        </p>
                        <p className="line-clamp-2 text-[11px] leading-[26px] text-[#5c5342]">
                          {note.body || (note.hasImage ? "📷 photo page" : "…")}
                        </p>
                      </div>
                      {note.thumb ? (
                        <img
                          src={note.thumb}
                          alt=""
                          width={48}
                          height={48}
                          decoding="async"
                          draggable={false}
                          className="h-12 w-12 shrink-0 rounded-[4px] border-2 border-white object-cover"
                        />
                      ) : note.hasImage ? (
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-[4px] border-2 border-white bg-[#e8dfc8] text-[16px]">
                          📷
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[9px] font-medium text-[#8a7c62]">
                        {formatShort(note.updatedAt.slice(0, 10))}
                      </span>
                      <span className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void togglePin(note);
                          }}
                          aria-label={note.pinned ? "Unpin" : "Pin"}
                          className="tap rounded px-1 text-[11px]"
                        >
                          {note.pinned ? "📌" : "📍"}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmId(confirmId === note.id ? null : note.id);
                          }}
                          aria-label="Delete page"
                          className="tap grid h-6 w-6 place-items-center rounded text-[#a0522d]"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    </div>
                    {confirmId === note.id ? (
                      <div
                        className="mt-2 flex items-center justify-between rounded bg-[#2b2620]/10 px-2 py-1.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="text-[10px] font-semibold text-[#7a3b22]">Tear out this page?</span>
                        <span className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="tap rounded-full bg-white/70 px-2 py-0.5 text-[9.5px] font-semibold text-[#5c5342]"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void removeNote(note)}
                            className="tap rounded-full bg-[#a0522d] px-2 py-0.5 text-[9.5px] font-semibold text-white"
                          >
                            Tear
                          </button>
                        </span>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* ── Reader ── */}
      {reader ? (
        <Overlay>
          <div className="absolute inset-0 z-[70] flex flex-col bg-black/90 px-3 pb-3 pt-[max(env(safe-area-inset-top),0.9rem)]">
            <div className="flex items-center justify-between pb-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-[#c9b98f]/80">
                Page · {formatShort(reader.createdAt.slice(0, 10))}
              </p>
              <button
                type="button"
                onClick={() => play("close", () => setReader(null))}
                aria-label="Close page"
                className="tap grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="paper no-scrollbar relative min-h-0 flex-1 overflow-y-auto rounded-[8px] px-5 py-4 pl-10">
              <span className="tape absolute left-1/2 top-2 h-4 w-16 -translate-x-1/2 rounded-[2px]" />
              <h4 className="text-[18px] font-semibold leading-[26px] text-[#2b2620]">
                {reader.pinned ? "📌 " : ""}
                {reader.title}
              </h4>
              {reader.image ? (
                <div className="relative my-3 inline-block max-w-full">
                  <img
                    src={reader.image}
                    alt="Attached photo"
                    decoding="async"
                    className="max-h-64 rounded-[4px] border-4 border-white object-cover"
                  />
                  <span className="tape absolute -left-2 -top-2 h-4 w-10 rotate-[-30deg] rounded-[2px]" />
                  <span className="tape absolute -right-2 -top-2 h-4 w-10 rotate-[28deg] rounded-[2px]" />
                </div>
              ) : readerPhotoPending ? (
                <div className="my-3 grid h-40 w-full max-w-[260px] place-items-center rounded-[4px] border-4 border-white bg-[#e8dfc8] text-[11px] font-semibold text-[#8a7c62]">
                  {readerLoading ? "Loading photo…" : "📷"}
                </div>
              ) : null}
              <p className="whitespace-pre-wrap text-[13px] leading-[26px] text-[#3a332a]">
                {reader.body || "(blank page)"}
              </p>
            </div>

            <div className="flex items-center gap-2 pt-2.5">
              <button
                type="button"
                disabled={readerPhotoPending}
                onClick={() =>
                  play("close", () => {
                    const current = reader;
                    setReader(null);
                    openDraft(current);
                  })
                }
                className="tap flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#efe3c4] py-2.5 text-[12px] font-semibold text-[#241a10] disabled:opacity-50"
              >
                <PencilIcon className="h-3.5 w-3.5" /> Edit page
              </button>
              <button
                type="button"
                onClick={() => void togglePin(reader)}
                className="tap rounded-full bg-white/10 px-4 py-2.5 text-[12px] font-semibold text-white"
              >
                {reader.pinned ? "Unpin" : "Pin"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void removeNote(reader)}
                aria-label="Delete page"
                className="tap grid h-10 w-10 place-items-center rounded-full bg-[#a0522d]/80 text-white"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Overlay>
      ) : null}

      {/* ── Editor ── */}
      {editor ? (
        <Overlay>
          <div className="absolute inset-0 z-[70] flex flex-col bg-black/90 px-3 pb-3 pt-[max(env(safe-area-inset-top),0.9rem)]">
            <div className="flex items-center justify-between pb-2">
              <p className="text-[9px] font-semibold uppercase tracking-[0.26em] text-[#c9b98f]/80">
                {editor.note ? "Edit page" : "New page"}
              </p>
              <button
                type="button"
                onClick={() => play("close", () => setEditor(null))}
                aria-label="Cancel"
                className="tap grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="paper no-scrollbar relative min-h-0 flex-1 overflow-y-auto rounded-[8px] px-5 py-4 pl-10">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={80}
                placeholder="Next target…"
                className="w-full border-b border-[#2b2620]/25 bg-transparent pb-1 text-[16px] font-semibold leading-[26px] text-[#2b2620] outline-none placeholder:text-[#8a7c62]"
              />
              <textarea
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                maxLength={6000}
                rows={8}
                placeholder={"Write it like paper.\nWhat will you do next?\nWhen? How will you prove it?"}
                className="mt-1 w-full resize-none bg-transparent text-[13px] leading-[26px] text-[#3a332a] outline-none placeholder:text-[#8a7c62]/80"
              />

              {draftImage ? (
                <div className="relative mt-2 inline-block">
                  <img
                    src={draftImage}
                    alt="Attached"
                    decoding="async"
                    className="max-h-48 rounded-[4px] border-4 border-white object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setDraftImage(null);
                      setDraftThumb(null);
                      setImageChanged(true);
                    }}
                    aria-label="Remove photo"
                    className="tap absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-[#a0522d] text-white"
                  >
                    <CloseIcon className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="tap mt-2 flex w-full items-center justify-center gap-2 rounded-[6px] border-2 border-dashed border-[#8a7c62]/60 py-3 text-[11.5px] font-semibold text-[#6b5f4c]"
                >
                  📷 Add photo from gallery
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void pickPhoto(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>

            <div className="flex items-center gap-2 pt-2.5">
              <button
                type="button"
                onClick={() => play("close", () => setEditor(null))}
                className="tap rounded-full bg-white/10 px-4 py-2.5 text-[12px] font-semibold text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void saveDraft()}
                className="tap flex-1 rounded-full bg-[#efe3c4] py-2.5 text-[12.5px] font-semibold text-[#241a10] disabled:opacity-60"
              >
                {busy ? "Saving…" : editor.note ? "Save page ✍️" : "Write page ✍️"}
              </button>
            </div>
          </div>
        </Overlay>
      ) : null}

      {fx ? (
        <Overlay>
          <AnimeFx kind={fx} onDone={fxDone} />
        </Overlay>
      ) : null}
    </section>
  );
}
