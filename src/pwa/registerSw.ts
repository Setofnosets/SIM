import { isTauriRuntime } from "../native/tauriBridge.js";

export function registerServiceWorker(): void {
  if (typeof window === "undefined") return;
  if (isTauriRuntime()) return;
  if (!("serviceWorker" in navigator)) return;
  if (!import.meta.env.PROD) return;

  window.addEventListener("load", () => {
    void navigator.serviceWorker.register("/sw.js").catch(() => {
      // Offline SW registration failure should never block gameplay
    });
  });
}
