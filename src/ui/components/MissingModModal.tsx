import { AlertTriangle, Package, RefreshCw, ShieldAlert } from "lucide-react";
import { useGameStore } from "../../store/gameStore.js";

export function MissingModModal() {
  const pendingLoadCompat = useGameStore((s) => s.pendingLoadCompat);
  const resolvePendingLoad = useGameStore((s) => s.resolvePendingLoad);
  const setModModalOpen = useGameStore((s) => s.setModModalOpen);

  if (!pendingLoadCompat) return null;
  const { envelope, report } = pendingLoadCompat;
  const canQuickReenable =
    report.disabledPacks.length > 0 && report.missingPacks.length === 0;

  return (
    <div
      id="modal-missing-mods"
      role="dialog"
      aria-modal="true"
      aria-label="Missing or Disabled Mods Detected"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-3 sm:p-6"
    >
      <div className="hearth-surface w-full max-w-lg space-y-4 rounded-2xl border border-amber-lantern/35 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-lantern" />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-glow">
              Save Compatibility Warning
            </p>
            <h2 className="font-display text-xl font-semibold text-ink">
              &ldquo;{envelope.label}&rdquo; Needs Attention
            </h2>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          {report.disabledPacks.length > 0 && (
            <div className="rounded-xl bg-hearth/70 p-3">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-amber-glow">
                <Package className="h-3.5 w-3.5" /> Disabled (Already Installed)
              </p>
              {report.disabledPacks.map(({ required, stored }) => (
                <p key={required.id} className="text-ink-secondary">
                  • <strong>{stored.name}</strong> ({required.id} v{required.version})
                </p>
              ))}
            </div>
          )}

          {report.missingPacks.length > 0 && (
            <div className="rounded-xl bg-rose/12 p-3">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-rose">
                <ShieldAlert className="h-3.5 w-3.5" /> Missing Packs (Not Installed)
              </p>
              {report.missingPacks.map((p) => (
                <p key={p.id} className="text-ink-secondary">
                  • <strong>{p.id}</strong> v{p.version}
                </p>
              ))}
            </div>
          )}

          {report.versionMismatches.length > 0 && (
            <div className="rounded-xl bg-ochre/15 p-3">
              <p className="mb-1 font-semibold text-amber-glow">
                Version / Hash Mismatches
              </p>
              {report.versionMismatches.map(({ required, active }) => (
                <p key={required.id} className="text-ink-secondary">
                  • {required.id}: saved v{required.version}, active v{active.version}
                </p>
              ))}
            </div>
          )}

          {report.activeTraineeMissing && (
            <p className="rounded-lg border border-rose/30 bg-rose/10 px-3 py-2 text-rose">
              The active trainee ({report.activeTraineeId}) belongs to a missing pack. Safe Fallback Mode will return you cleanly to the Sanctuary Hub while preserving your mentor, gold, renown, upgrades, and inactive NPCs.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:flex-wrap sm:justify-end">
          <button
            type="button"
            onClick={() => void resolvePendingLoad("cancel")}
            className="tap-target rounded-lg border border-amber-lantern/25 bg-card px-3.5 py-2 text-xs font-semibold text-ink-secondary hover:text-ink"
          >
            Cancel Load
          </button>
          {report.missingPacks.length > 0 && (
            <button
              type="button"
              onClick={() => setModModalOpen(true)}
              className="tap-target rounded-lg border border-teal/40 bg-teal/15 px-3.5 py-2 text-xs font-semibold text-teal"
            >
              Open Mod Manager
            </button>
          )}
          <button
            id="btn-load-safe-fallback"
            type="button"
            onClick={() => void resolvePendingLoad("safe_fallback")}
            className="tap-target rounded-lg border border-ochre/40 bg-elevated px-3.5 py-2 text-xs font-semibold text-amber-glow hover:border-amber-lantern"
          >
            Load in Safe Fallback Mode
          </button>
          {canQuickReenable && (
            <button
              id="btn-reenable-and-load"
              type="button"
              onClick={() => void resolvePendingLoad("reenable_and_load")}
              className="tap-target inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-lantern px-4 py-2 text-xs font-semibold text-hearth hover:bg-amber-glow"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Re-enable &amp; Load
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
