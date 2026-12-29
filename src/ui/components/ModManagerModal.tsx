import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FolderOpen,
  Package,
  Radio,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { isTauriRuntime } from "../../native/tauriBridge.js";
import { useGameStore } from "../../store/gameStore.js";

export function ModManagerModal() {
  const open = useGameStore((s) => s.modModalOpen);
  const setOpen = useGameStore((s) => s.setModModalOpen);
  const corePack = useGameStore((s) => s.corePack);
  const storedPacks = useGameStore((s) => s.storedPacks);
  const packDiagnostics = useGameStore((s) => s.packDiagnostics);
  const pendingPackImport = useGameStore((s) => s.pendingPackImport);
  const nativeModsDir = useGameStore((s) => s.nativeModsDir);
  const openModsFolder = useGameStore((s) => s.openModsFolder);
  const stagePackZipImport = useGameStore((s) => s.stagePackZipImport);
  const installSampleExpansionPack = useGameStore(
    (s) => s.installSampleExpansionPack,
  );
  const downloadSampleExpansionPack = useGameStore(
    (s) => s.downloadSampleExpansionPack,
  );
  const cancelPackImport = useGameStore((s) => s.cancelPackImport);
  const confirmPackImport = useGameStore((s) => s.confirmPackImport);
  const toggleStoredPackEnabled = useGameStore((s) => s.toggleStoredPackEnabled);
  const removeStoredPack = useGameStore((s) => s.removeStoredPack);

  const [dragging, setDragging] = useState(false);
  const [ackChecked, setAckChecked] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isNative = isTauriRuntime();

  if (!open) return null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const buf = await file.arrayBuffer();
    setAckChecked(false);
    await stagePackZipImport(new Uint8Array(buf));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const needsCwAck =
    pendingPackImport && pendingPackImport.pack.manifest.contentWarnings.length > 0;

  return (
    <div
      id="modal-mod-manager"
      role="dialog"
      aria-modal="true"
      aria-label="Mod Manager"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-6"
    >
      <div className="hearth-surface flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl">
        <header className="flex items-center justify-between border-b border-amber-lantern/15 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">
              Mod Manager
            </h2>
            <p className="text-xs text-ink-secondary">
              Import `.simpack` or `.zip` character &amp; global packs. QuickJS scripts run sandboxed (50ms / 16MB).
            </p>
          </div>
          <button
            id="btn-close-mod-modal"
            type="button"
            aria-label="Close mod manager"
            onClick={() => {
              cancelPackImport();
              setOpen(false);
            }}
            className="tap-target inline-flex items-center justify-center rounded-lg border border-amber-lantern/20 bg-hearth p-2 text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Import Preview & Content-Warning Consent Sub-View */}
          {pendingPackImport ? (
            <section className="hearth-card space-y-4 rounded-xl border border-amber-lantern/35 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-glow">
                    Pack Import Preview · {pendingPackImport.pack.manifest.packType}
                  </p>
                  <h3 className="font-display text-xl font-semibold text-ink">
                    {pendingPackImport.pack.manifest.name}{" "}
                    <span className="text-sm text-ink-muted">
                      v{pendingPackImport.pack.manifest.version}
                    </span>
                  </h3>
                  <p className="text-xs text-ink-secondary">
                    by {pendingPackImport.pack.manifest.author} · License{" "}
                    {pendingPackImport.pack.manifest.license}
                  </p>
                </div>
              </div>

              <p className="text-sm text-ink-secondary">
                {pendingPackImport.pack.manifest.description}
              </p>

              {/* Entity Summary */}
              <div className="flex flex-wrap gap-2 text-[11px] tabular-nums">
                {[
                  ["Characters", pendingPackImport.pack.characters.length],
                  ["Skills", pendingPackImport.pack.skills.length],
                  ["Perks", pendingPackImport.pack.perks.length],
                  ["Activities", pendingPackImport.pack.activities.length],
                  ["Items", pendingPackImport.pack.items.length],
                  ["Scenes", pendingPackImport.pack.scenes.length],
                  ["Endings", pendingPackImport.pack.endings.length],
                  ["Scripts", pendingPackImport.pack.scripts.size],
                  ["Assets", pendingPackImport.pack.assets.size],
                ]
                  .filter(([, n]) => Number(n) > 0)
                  .map(([label, count]) => (
                    <span
                      key={String(label)}
                      className="rounded-md bg-hearth px-2.5 py-1 text-ink-secondary"
                    >
                      <strong className="text-amber-glow">{String(count)}</strong> {String(label)}
                    </span>
                  ))}
              </div>

              {/* Content Warnings */}
              <div className="space-y-2 rounded-lg bg-hearth/70 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <ShieldAlert className="h-4 w-4 text-amber-lantern" /> Content Warnings &amp; Rating (
                  {pendingPackImport.pack.manifest.contentRating})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {pendingPackImport.pack.manifest.contentWarnings.length > 0 ? (
                    pendingPackImport.pack.manifest.contentWarnings.map((w) => (
                      <span
                        key={w}
                        className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                          w.startsWith("cw:")
                            ? "bg-rose/20 text-rose"
                            : "bg-elevated text-ink-secondary"
                        }`}
                      >
                        {w}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-sage">No warnings declared (SFW).</span>
                  )}
                </div>
                {needsCwAck && (
                  <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                    <input
                      id="chk-ack-mod-warnings"
                      type="checkbox"
                      checked={ackChecked}
                      onChange={(e) => setAckChecked(e.target.checked)}
                      className="h-4 w-4 accent-amber-lantern"
                    />
                    <span>I have reviewed this pack&apos;s content warnings and metadata.</span>
                  </label>
                )}
              </div>

              {/* Overrides / Diagnostics / Script Checks */}
              {pendingPackImport.pack.manifest.overrides.length > 0 && (
                <div className="rounded-lg bg-ochre/15 p-3 text-xs text-amber-glow">
                  Declares overrides: {pendingPackImport.pack.manifest.overrides.join(", ")}
                </div>
              )}

              {pendingPackImport.scriptChecks.length > 0 && (
                <div className="space-y-1 text-xs">
                  {pendingPackImport.scriptChecks.map((sc) => (
                    <p
                      key={sc.file}
                      className={`flex items-center gap-1.5 ${
                        sc.ok ? "text-sage" : "text-rose"
                      }`}
                    >
                      {sc.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {sc.file}: {sc.ok ? `OK [${sc.exports.join(", ")}]` : sc.error}
                    </p>
                  ))}
                </div>
              )}

              {pendingPackImport.diagnostics.length > 0 && (
                <div className="space-y-1 rounded-lg bg-rose/10 p-3 text-xs">
                  {pendingPackImport.diagnostics.map((d, i) => (
                    <p
                      key={i}
                      className={d.severity === "error" ? "text-rose" : "text-amber-glow"}
                    >
                      [{d.severity.toUpperCase()}] {d.file ?? d.path ?? ""}: {d.message}
                    </p>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAckChecked(false);
                    cancelPackImport();
                  }}
                  className="tap-target rounded-lg border border-amber-lantern/25 bg-card px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void confirmPackImport(false);
                    setAckChecked(false);
                  }}
                  className="tap-target rounded-lg border border-amber-lantern/30 bg-elevated px-3.5 py-2 text-xs font-semibold text-ink"
                >
                  Install Disabled
                </button>
                <button
                  id="btn-confirm-pack-enable"
                  type="button"
                  disabled={
                    pendingPackImport.hasErrors || (Boolean(needsCwAck) && !ackChecked)
                  }
                  onClick={() => {
                    void confirmPackImport(
                      true,
                      pendingPackImport.pack.manifest.contentWarnings,
                    );
                    setAckChecked(false);
                  }}
                  className="tap-target rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth hover:bg-amber-glow disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Install &amp; Enable
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Dropzone & Example Expansion */}
              <section
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  void handleFile(e.dataTransfer.files?.[0]);
                }}
                className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition ${
                  dragging
                    ? "border-amber-lantern bg-elevated/80"
                    : "border-amber-lantern/25 bg-hearth/45"
                }`}
              >
                <Upload className="h-7 w-7 text-amber-lantern" />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Drop a `.simpack` or `.zip` mod archive here
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Supports character packs, custom derived skills, activities, scenes &amp; QuickJS hooks.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".simpack,.zip"
                  className="hidden"
                  onChange={(e) => void handleFile(e.target.files?.[0])}
                />
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    id="btn-pick-mod-file"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="tap-target rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth hover:bg-amber-glow"
                  >
                    Choose `.simpack` / `.zip`
                  </button>
                  <button
                    id="btn-try-sample-mod"
                    type="button"
                    onClick={() => {
                      setAckChecked(false);
                      void installSampleExpansionPack();
                    }}
                    className="tap-target inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-teal/15 px-3.5 py-2 text-xs font-semibold text-teal hover:bg-teal/25"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Try Example Expansion (Runecraft)
                  </button>
                  <button
                    type="button"
                    onClick={downloadSampleExpansionPack}
                    className="tap-target inline-flex items-center gap-1 rounded-lg border border-amber-lantern/20 bg-card px-3 py-2 text-xs text-ink-secondary hover:text-ink"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Sample
                  </button>
                </div>
              </section>

              {/* Native Tauri Mods Directory & Hot-Reload Bar */}
              {isNative && (
                <section className="hearth-card flex flex-col gap-2.5 rounded-xl border border-teal/30 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-teal">
                      <Radio className="h-3.5 w-3.5" /> Hot-Reload Active
                    </p>
                    <p className="truncate text-[11px] text-ink-secondary">
                      {nativeModsDir ?? "Desktop mods/ folder"}
                    </p>
                  </div>
                  <button
                    id="btn-open-mods-folder"
                    type="button"
                    onClick={() => void openModsFolder()}
                    className="tap-target inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-teal/40 bg-teal/15 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/25"
                  >
                    <FolderOpen className="h-3.5 w-3.5" /> Open Mods Folder
                  </button>
                </section>
              )}

              {/* Installed Packs */}
              <section className="space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-ink-muted">
                  <Package className="h-3.5 w-3.5 text-amber-lantern" /> Installed Packs (
                  {1 + storedPacks.length})
                </h3>

                {/* Built-in Core */}
                {corePack && (
                  <div className="hearth-card flex items-center justify-between gap-3 rounded-xl p-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">
                        {corePack.manifest.name}{" "}
                        <span className="text-xs text-ink-muted">
                          v{corePack.manifest.version}
                        </span>
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        Built-in base pack · 3 characters, 13 skills, 22 activities, 30 scenes
                      </p>
                    </div>
                    <span className="shrink-0 rounded bg-sage/20 px-2.5 py-1 text-[11px] font-semibold text-sage">
                      Always On
                    </span>
                  </div>
                )}

                {storedPacks.map((rec) => (
                  <div
                    key={rec.id}
                    className="hearth-card flex flex-col gap-3 rounded-xl p-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-semibold text-ink">
                        {rec.name}{" "}
                        <span className="text-xs text-ink-muted">v{rec.version}</span>
                      </p>
                      <p className="text-[11px] text-ink-secondary">
                        {rec.packType} · by {rec.author} · {rec.id}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {rec.contentWarnings.map((w) => (
                          <span
                            key={w}
                            className={`rounded px-1.5 py-0.5 text-[10px] ${
                              w.startsWith("cw:")
                                ? "bg-rose/20 text-rose"
                                : "bg-hearth text-ink-muted"
                            }`}
                          >
                            {w}
                          </span>
                        ))}
                        {rec.storageKind === "folder" && (
                          <span className="rounded bg-teal/20 px-1.5 py-0.5 text-[10px] font-medium text-teal">
                            Folder (Hot-Reload)
                          </span>
                        )}
                        {rec.overrides.length > 0 && (
                          <span className="rounded bg-ochre/20 px-1.5 py-0.5 text-[10px] text-amber-glow">
                            {rec.overrides.length} override(s)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        id={`btn-toggle-pack-${rec.id}`}
                        type="button"
                        onClick={() => void toggleStoredPackEnabled(rec.id)}
                        className={`tap-target rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          rec.enabled
                            ? "bg-sage/20 text-sage border border-sage/35"
                            : "bg-card text-ink-muted border border-ink-muted/25 hover:text-ink"
                        }`}
                      >
                        {rec.enabled ? "Enabled" : "Disabled"}
                      </button>
                      {rec.storageKind !== "folder" && (
                        <button
                          type="button"
                          aria-label={`Uninstall ${rec.name}`}
                          onClick={() => void removeStoredPack(rec.id)}
                          className="tap-target rounded-lg border border-rose/30 bg-hearth p-2 text-rose hover:bg-rose/15"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </section>

              {/* Active Diagnostics */}
              {packDiagnostics.length > 0 && (
                <section className="space-y-1 rounded-xl bg-hearth/60 p-3 text-xs">
                  <p className="font-semibold text-ink-secondary">Active Pack Diagnostics</p>
                  {packDiagnostics.map((d, i) => (
                    <p
                      key={i}
                      className={d.severity === "error" ? "text-rose" : "text-amber-glow"}
                    >
                      [{d.packId}] {d.message}
                    </p>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
