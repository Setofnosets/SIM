import { useEffect } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { useGameStore } from "../store/gameStore.js";
import { TitleScreen } from "./screens/TitleScreen.js";
import { PlayerCreation } from "./screens/PlayerCreation.js";
import { SanctuaryHub } from "./screens/SanctuaryHub.js";
import { ActiveRunLayout } from "./screens/ActiveRunLayout.js";
import { EndingScreen } from "./screens/EndingScreen.js";
import { SaveManagerModal } from "./components/SaveManagerModal.js";
import { ModManagerModal } from "./components/ModManagerModal.js";
import { MissingModModal } from "./components/MissingModModal.js";

export function App() {
  const status = useGameStore((s) => s.status);
  const errorMessage = useGameStore((s) => s.errorMessage);
  const screen = useGameStore((s) => s.screen);
  const bootstrap = useGameStore((s) => s.bootstrap);
  const setupNativeBridge = useGameStore((s) => s.setupNativeBridge);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (status !== "ready") return;
    let active = true;
    let teardown: (() => void) | undefined;
    void setupNativeBridge().then((fn) => {
      if (active) {
        teardown = fn;
      } else {
        fn();
      }
    });
    return () => {
      active = false;
      teardown?.();
    };
  }, [status, setupNativeBridge]);

  if (status === "loading") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="hearth-surface flex max-w-sm flex-col items-center gap-4 rounded-2xl px-8 py-10 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-lantern" />
          <div>
            <h1 className="font-display text-2xl font-semibold text-ink">
              Lighting the Hearth
            </h1>
            <p className="mt-1 text-sm text-ink-secondary">
              Loading Lanternford core pack and QuickJS sandbox…
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (status === "error") {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <div className="hearth-surface flex max-w-md flex-col items-center gap-4 rounded-2xl px-8 py-10 text-center">
          <AlertCircle className="h-9 w-9 text-rose" />
          <h1 className="font-display text-2xl font-semibold text-ink">
            Startup Interrupted
          </h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {errorMessage ?? "Unable to initialize Hearth & Horizon."}
          </p>
          <button
            id="btn-retry-bootstrap"
            type="button"
            onClick={() => void bootstrap()}
            className="mt-2 rounded-lg bg-amber-lantern px-5 py-2.5 text-sm font-semibold text-hearth transition hover:bg-amber-glow"
          >
            Try Again
          </button>
        </div>
      </main>
    );
  }

  let screenEl;
  switch (screen) {
    case "title":
      screenEl = <TitleScreen />;
      break;
    case "creation":
      screenEl = <PlayerCreation />;
      break;
    case "hub":
      screenEl = <SanctuaryHub />;
      break;
    case "run":
      screenEl = <ActiveRunLayout />;
      break;
    case "ending":
      screenEl = <EndingScreen />;
      break;
  }

  return (
    <>
      {screenEl}
      <SaveManagerModal />
      <ModManagerModal />
      <MissingModModal />
    </>
  );
}
