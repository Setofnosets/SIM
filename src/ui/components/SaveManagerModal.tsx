import { useRef, useState } from "react";
import {
  Clock,
  Download,
  FolderUp,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";

const MANUAL_SLOTS = Array.from({ length: 10 }, (_, i) => `manual_${i + 1}`);

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function SaveManagerModal() {
  const open = useGameStore((s) => s.saveModalOpen);
  const setOpen = useGameStore((s) => s.setSaveModalOpen);
  const world = useGameStore((s) => s.world);
  const saveSlots = useGameStore((s) => s.saveSlots);
  const saveToSlot = useGameStore((s) => s.saveToSlot);
  const deleteSaveSlot = useGameStore((s) => s.deleteSaveSlot);
  const exportSaveSlot = useGameStore((s) => s.exportSaveSlot);
  const requestLoadSaveSlot = useGameStore((s) => s.requestLoadSaveSlot);
  const requestImportPortableSave = useGameStore(
    (s) => s.requestImportPortableSave,
  );

  const [selectedSlot, setSelectedSlot] = useState("manual_1");
  const [label, setLabel] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const autoSlots = saveSlots.filter((s) => s.kind !== "manual");
  const manualSlots = saveSlots.filter((s) => s.kind === "manual");

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    await requestImportPortableSave(text);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div
      id="modal-save-manager"
      role="dialog"
      aria-modal="true"
      aria-label="Save Manager"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
    >
      <div className="hearth-surface flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between border-b border-amber-lantern/15 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">
              Saves &amp; Portable Sync
            </h2>
            <p className="text-xs text-ink-secondary">
              Stored offline in this browser · Export `.simsave.json` to move between PC &amp; Android.
            </p>
          </div>
          <button
            id="btn-close-save-modal"
            type="button"
            aria-label="Close save manager"
            onClick={() => setOpen(false)}
            className="tap-target inline-flex items-center justify-center rounded-lg border border-amber-lantern/20 bg-hearth p-2 text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Save Current Session + Portable Export/Import */}
          <section className="hearth-card space-y-3 rounded-xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-widest text-amber-glow">
                Current Session
              </span>
              <div className="flex flex-wrap gap-2">
                {world && (
                  <button
                    id="btn-export-current-save"
                    type="button"
                    onClick={() => void exportSaveSlot(undefined)}
                    className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-amber-lantern/30 bg-elevated px-3 py-1.5 text-xs font-semibold text-ink hover:border-amber-lantern"
                  >
                    <Download className="h-3.5 w-3.5" /> Export `.simsave.json`
                  </button>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.simsave.json"
                  className="hidden"
                  onChange={(e) => void handleImportFile(e.target.files?.[0])}
                />
                <button
                  id="btn-import-portable-save"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-teal/15 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/25"
                >
                  <FolderUp className="h-3.5 w-3.5" /> Import Save File
                </button>
              </div>
            </div>

            {world ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  aria-label="Choose manual save slot"
                  value={selectedSlot}
                  onChange={(e) => setSelectedSlot(e.target.value)}
                  className="tap-target rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-2 text-xs text-ink"
                >
                  {MANUAL_SLOTS.map((slot, i) => (
                    <option key={slot} value={slot}>
                      Slot {i + 1}
                    </option>
                  ))}
                </select>
                <input
                  id="input-save-label"
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder={`${world.player.name} — Day ${world.absoluteDay}`}
                  className="tap-target min-w-0 flex-1 rounded-lg border border-amber-lantern/20 bg-hearth px-3 py-2 text-xs text-ink placeholder:text-ink-muted"
                />
                <button
                  id="btn-save-selected-slot"
                  type="button"
                  onClick={() => {
                    void saveToSlot(selectedSlot, label, "manual");
                    setLabel("");
                  }}
                  className="tap-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth hover:bg-amber-glow"
                >
                  <Save className="h-3.5 w-3.5" /> Save Here
                </button>
              </div>
            ) : (
              <p className="text-xs text-ink-muted">
                Start or load a run to create manual saves. You can import or load an existing save below.
              </p>
            )}
          </section>

          {/* Auto-Saves */}
          {autoSlots.length > 0 && (
            <section className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                <Clock className="h-3.5 w-3.5 text-amber-lantern" /> Auto-Saves
              </h3>
              <div className="space-y-2">
                {autoSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="hearth-card flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {slot.label}
                      </p>
                      <p className="mt-0.5 tabular-nums text-[11px] text-ink-secondary">
                        {slot.sanctuaryName} · {slot.mentorName}
                        {slot.activeTraineeName ? ` & ${slot.activeTraineeName}` : ""} · Y
                        {slot.yearPC} D{slot.day} · {slot.requiredPacks.length} pack(s) ·{" "}
                        {formatTimestamp(slot.savedAtIso)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      <button
                        id={`btn-load-${slot.slotId}`}
                        type="button"
                        onClick={() => void requestLoadSaveSlot(slot.slotId)}
                        className="tap-target rounded-lg bg-amber-lantern px-3 py-1.5 text-xs font-semibold text-hearth hover:bg-amber-glow"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        aria-label={`Export ${slot.label}`}
                        onClick={() => void exportSaveSlot(slot.slotId)}
                        className="tap-target rounded-lg border border-amber-lantern/25 bg-hearth px-2.5 py-1.5 text-xs text-ink-secondary hover:text-ink"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Manual Saves */}
          <section className="space-y-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
              Manual Slots ({manualSlots.length}/10)
            </h3>
            {manualSlots.length === 0 ? (
              <p className="rounded-xl border border-dashed border-amber-lantern/15 bg-hearth/40 px-4 py-6 text-center text-xs text-ink-muted">
                No manual saves yet.
              </p>
            ) : (
              <div className="space-y-2">
                {manualSlots.map((slot) => (
                  <div
                    key={slot.slotId}
                    className="hearth-card flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {slot.label}{" "}
                        <span className="ml-1 text-[10px] uppercase text-ink-muted">
                          ({slot.slotId.replace("_", " ")})
                        </span>
                      </p>
                      <p className="mt-0.5 tabular-nums text-[11px] text-ink-secondary">
                        {slot.sanctuaryName} · {slot.mentorName}
                        {slot.activeTraineeName ? ` & ${slot.activeTraineeName}` : ""} · Y
                        {slot.yearPC} D{slot.day} · {slot.requiredPacks.length} pack(s) ·{" "}
                        {formatTimestamp(slot.savedAtIso)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      <button
                        id={`btn-load-${slot.slotId}`}
                        type="button"
                        onClick={() => void requestLoadSaveSlot(slot.slotId)}
                        className="tap-target rounded-lg bg-amber-lantern px-3 py-1.5 text-xs font-semibold text-hearth hover:bg-amber-glow"
                      >
                        Load
                      </button>
                      {world && (
                        <button
                          type="button"
                          onClick={() => void saveToSlot(slot.slotId, slot.label, "manual")}
                          className="tap-target rounded-lg border border-amber-lantern/25 bg-elevated px-2.5 py-1.5 text-xs font-medium text-ink"
                        >
                          Overwrite
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Export ${slot.label}`}
                        onClick={() => void exportSaveSlot(slot.slotId)}
                        className="tap-target rounded-lg border border-amber-lantern/25 bg-hearth px-2.5 py-1.5 text-xs text-ink-secondary hover:text-ink"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${slot.label}`}
                        onClick={() => void deleteSaveSlot(slot.slotId)}
                        className="tap-target rounded-lg border border-rose/30 bg-hearth px-2.5 py-1.5 text-xs text-rose hover:bg-rose/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
