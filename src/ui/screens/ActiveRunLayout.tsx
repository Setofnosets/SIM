import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  Coins,
  FolderOpen,
  GraduationCap,
  Heart,
  Home,
  Menu,
  Package,
  SlidersHorizontal,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { canManuallyGraduate } from "../../engine/index.js";
import { formatCalendarDate, getCalendarDate } from "../../engine/calendar.js";
import { useGameStore } from "../../store/gameStore.js";
import { TraineeVitalsPane } from "../components/TraineeVitalsPane.js";
import { NarrativeStage } from "../components/NarrativeStage.js";
import { WeeklyPlanner } from "../components/WeeklyPlanner.js";
import { InspectorPane } from "../components/InspectorPane.js";

function useMinWidth(px: number): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth >= px : true,
  );
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`);
    setMatches(mq.matches);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [px]);
  return matches;
}

export function ActiveRunLayout() {
  const isTabletUp = useMinWidth(768);
  const isDesktop = useMinWidth(1024);
  const world = useGameStore((s) => s.world);
  const registry = useGameStore((s) => s.registry);
  const activeCenterTab = useGameStore((s) => s.activeCenterTab);
  const setActiveCenterTab = useGameStore((s) => s.setActiveCenterTab);
  const mobileTab = useGameStore((s) => s.mobileTab);
  const setMobileTab = useGameStore((s) => s.setMobileTab);
  const setActiveInspectorTab = useGameStore((s) => s.setActiveInspectorTab);
  const inspectorDrawerOpen = useGameStore((s) => s.inspectorDrawerOpen);
  const setInspectorDrawerOpen = useGameStore((s) => s.setInspectorDrawerOpen);
  const setSaveModalOpen = useGameStore((s) => s.setSaveModalOpen);
  const setModModalOpen = useGameStore((s) => s.setModModalOpen);
  const setScreen = useGameStore((s) => s.setScreen);
  const noticeBanner = useGameStore((s) => s.noticeBanner);
  const clearNotice = useGameStore((s) => s.clearNotice);
  const audioMuted = useGameStore((s) => s.audioMuted);
  const toggleAudioMute = useGameStore((s) => s.toggleAudioMute);
  const toggleShowExactOdds = useGameStore((s) => s.toggleShowExactOdds);
  const triggerManualGraduation = useGameStore((s) => s.triggerManualGraduation);

  if (!world?.run || !registry) return null;
  const cal = getCalendarDate(world.absoluteDay, registry.tuning.startYearPC);
  const gradElig = canManuallyGraduate(world, registry);

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-amber-lantern/15 bg-timber/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1560px] items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h1 className="truncate font-display text-base font-semibold text-ink sm:text-lg">
              {world.player.sanctuaryName}
            </h1>
            <p className="truncate tabular-nums text-[11px] text-ink-secondary">
              {formatCalendarDate(cal)}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-lg bg-hearth px-2.5 py-1.5 tabular-nums text-xs font-semibold text-amber-glow">
              <Coins className="h-3.5 w-3.5" />
              {world.player.gold}g
              {world.tightPurse && (
                <span className="ml-1 rounded bg-rose/25 px-1 text-[10px] text-rose">
                  Tight
                </span>
              )}
            </span>
            <span className="hidden items-center gap-1 rounded-lg bg-hearth px-2.5 py-1.5 tabular-nums text-xs font-semibold text-ink sm:inline-flex">
              <Star className="h-3.5 w-3.5 text-teal" /> {world.player.renown}
            </span>
            <button
              id="btn-topbar-saves"
              type="button"
              onClick={() => setSaveModalOpen(true)}
              title="Open Saves & Portable Sync"
              className="hidden items-center gap-1 rounded-lg border border-amber-lantern/20 bg-hearth px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition hover:border-amber-lantern/40 hover:text-amber-glow sm:inline-flex"
            >
              <FolderOpen className="h-3.5 w-3.5" /> Saves
            </button>
            <button
              id="btn-topbar-mods"
              type="button"
              onClick={() => setModModalOpen(true)}
              title="Open Mod Manager"
              className="hidden items-center gap-1 rounded-lg border border-amber-lantern/20 bg-hearth px-2.5 py-1.5 text-xs font-semibold text-ink-secondary transition hover:border-amber-lantern/40 hover:text-amber-glow sm:inline-flex"
            >
              <Package className="h-3.5 w-3.5" /> Mods
            </button>
            <button
              type="button"
              disabled={!gradElig.allowed}
              onClick={triggerManualGraduation}
              title={gradElig.reason ?? "Conclude training and view ending"}
              className="hidden items-center gap-1 rounded-lg bg-amber-lantern px-3 py-1.5 text-xs font-semibold text-hearth transition hover:bg-amber-glow disabled:cursor-not-allowed disabled:opacity-40 sm:inline-flex"
            >
              <GraduationCap className="h-3.5 w-3.5" /> Graduate
            </button>
            <button
              type="button"
              aria-label={audioMuted ? "Unmute audio" : "Mute audio"}
              onClick={toggleAudioMute}
              className="tap-target inline-flex items-center justify-center rounded-lg border border-amber-lantern/20 bg-hearth p-2 text-ink-secondary hover:text-amber-glow"
            >
              {audioMuted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              aria-label="Toggle inspector drawer"
              onClick={() => setInspectorDrawerOpen(!inspectorDrawerOpen)}
              className="tap-target hidden items-center justify-center rounded-lg border border-amber-lantern/20 bg-hearth p-2 text-ink-secondary hover:text-amber-glow md:inline-flex lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sticky Android Compact Vitals Strip */}
        <div className="border-t border-amber-lantern/10 px-3 py-2 md:hidden">
          <TraineeVitalsPane compact />
        </div>
      </header>

      {/* Notice Banner */}
      {noticeBanner && (
        <div className="mx-auto mt-3 w-full max-w-[1560px] px-3 sm:px-4">
          <div
            className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${
              noticeBanner.tone === "warn"
                ? "border-rose/35 bg-rose/15 text-ink"
                : noticeBanner.tone === "good"
                  ? "border-sage/35 bg-sage/15 text-ink"
                  : "border-amber-lantern/25 bg-card text-ink-secondary"
            }`}
          >
            <span>{noticeBanner.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={clearNotice}
              className="shrink-0 p-1 text-ink-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Adaptive Grid: Desktop 3-pane / Tablet 2-pane / Mobile Single View */}
      <div className="mx-auto grid w-full max-w-[1560px] flex-1 grid-cols-1 pb-20 md:grid-cols-[232px_1fr] md:pb-6 lg:grid-cols-[276px_1fr_328px]">
        {/* Left Pane (Desktop & Tablet) */}
        {isTabletUp && (
          <div className="border-r border-amber-lantern/12">
            <TraineeVitalsPane />
          </div>
        )}

        {/* Center Stage / Planner */}
        <main className="min-w-0 p-3 sm:p-5">
          {/* Desktop / Tablet Stage vs Planner Tabs */}
          {isTabletUp && (
            <div className="mb-4 flex items-center gap-2">
              <button
                id="tab-center-stage"
                type="button"
                onClick={() => setActiveCenterTab("stage")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  activeCenterTab === "stage"
                    ? "bg-amber-lantern text-hearth"
                    : "bg-card text-ink-secondary hover:text-ink"
                }`}
              >
                <BookOpen className="h-4 w-4" /> Narrative Stage
              </button>
              <button
                id="tab-center-planner"
                type="button"
                onClick={() => setActiveCenterTab("planner")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  activeCenterTab === "planner"
                    ? "bg-amber-lantern text-hearth"
                    : "bg-card text-ink-secondary hover:text-ink"
                }`}
              >
                <Calendar className="h-4 w-4" /> Weekly Planner
              </button>
            </div>
          )}

          {isTabletUp ? (
            activeCenterTab === "stage" ? <NarrativeStage /> : <WeeklyPlanner />
          ) : (
            <>
              {mobileTab === "stage" && <NarrativeStage />}
              {mobileTab === "plan" && <WeeklyPlanner />}
              {mobileTab === "sheet" && (
                <div className="space-y-4">
                  <TraineeVitalsPane />
                  <InspectorPane />
                </div>
              )}
              {mobileTab === "hearth" && <InspectorPane />}
              {mobileTab === "menu" && (
                <section className="hearth-surface space-y-3 rounded-2xl p-5">
                  <h2 className="font-display text-xl font-semibold text-ink">
                    Settings &amp; Run Options
                  </h2>
                  <label className="tap-target flex items-center justify-between text-sm text-ink-secondary">
                    <span>Show exact skill-check %</span>
                    <input
                      type="checkbox"
                      checked={world.contentSettings.showExactOdds}
                      onChange={toggleShowExactOdds}
                      className="h-5 w-5 accent-amber-lantern"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setSaveModalOpen(true)}
                    className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border border-amber-lantern/25 bg-hearth px-4 py-3 text-sm font-semibold text-ink-secondary transition hover:border-amber-lantern/45 hover:text-amber-glow"
                  >
                    <FolderOpen className="h-4 w-4" /> Saves &amp; Portable Sync
                  </button>
                  <button
                    type="button"
                    onClick={() => setModModalOpen(true)}
                    className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border border-amber-lantern/25 bg-hearth px-4 py-3 text-sm font-semibold text-ink-secondary transition hover:border-amber-lantern/45 hover:text-amber-glow"
                  >
                    <Package className="h-4 w-4" /> Mod Manager
                  </button>
                  <button
                    type="button"
                    disabled={!gradElig.allowed}
                    onClick={triggerManualGraduation}
                    className="tap-target w-full rounded-xl bg-amber-lantern px-4 py-3 text-sm font-semibold text-hearth disabled:opacity-40"
                  >
                    {gradElig.allowed ? "Conclude Training" : gradElig.reason}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("title")}
                    className="tap-target flex w-full items-center justify-center gap-2 rounded-xl border border-amber-lantern/15 bg-card px-4 py-3 text-sm font-semibold text-ink-muted transition hover:text-ink"
                  >
                    <Home className="h-4 w-4" /> Return to Title
                  </button>
                </section>
              )}
            </>
          )}
        </main>

        {/* Right Pane (Desktop permanent) */}
        {isDesktop && (
          <div className="border-l border-amber-lantern/12">
            <InspectorPane />
          </div>
        )}
      </div>

      {/* Tablet Slide-Over Inspector Drawer */}
      {inspectorDrawerOpen && isTabletUp && !isDesktop && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/50">
          <div className="h-full w-80 overflow-y-auto border-l border-amber-lantern/20 bg-timber">
            <div className="flex items-center justify-between border-b border-amber-lantern/12 px-4 py-3">
              <span className="font-display text-base font-semibold text-ink">
                Sanctuary Inspector
              </span>
              <button
                type="button"
                onClick={() => setInspectorDrawerOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <InspectorPane />
          </div>
        </div>
      )}

      {/* Android Portrait Bottom Navigation Bar (>= 44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-amber-lantern/15 bg-timber/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        {(
          [
            { id: "stage", label: "Stage", icon: BookOpen },
            { id: "plan", label: "Plan", icon: Calendar },
            { id: "sheet", label: "Sheet", icon: Heart, inspector: "stats" as const },
            { id: "hearth", label: "Hearth", icon: Sparkles, inspector: "hearth" as const },
            { id: "menu", label: "Menu", icon: Menu },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = mobileTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileTab(item.id);
                if ("inspector" in item && item.inspector) {
                  setActiveInspectorTab(item.inspector);
                }
              }}
              className={`tap-target flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold transition ${
                active ? "text-amber-glow" : "text-ink-muted"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
