"use client";

import { AudioUploaderMinimal } from "@/components/AudioUploaderMinimal";
import { Queue } from "@/components/Queue";
import { DevicesPanel } from "@/components/room/DevicesPanel";
import { SessionEndedOverlay } from "@/components/room/SessionEndedOverlay";
import { SettingsPanel } from "@/components/room/SettingsPanel";
import { TopBar } from "@/components/room/TopBar";
import { SyncProgress } from "@/components/ui/SyncProgress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PlayerStage } from "@/components/youtube/PlayerStage";
import { YouTubeQueuePanel } from "@/components/youtube/QueuePanel";
import { useGlobalStore } from "@/store/global";
import { useSyncExternalStore } from "react";
import { ListMusic, MessageCircle, MonitorPlay, Users } from "lucide-react";
import { BeatFlash } from "./BeatFlash";
import { Bottom } from "./Bottom";
import { ConnectedUsersList } from "./ConnectedUsersList";
import { InlineSearch } from "./InlineSearch";
import { Left } from "./Left";
import { Right } from "./Right";

interface DashboardProps {
  roomId: string;
}

const DESKTOP_QUERY = "(min-width: 1024px)";
const subscribeDesktop = (onChange: () => void) => {
  const mql = window.matchMedia(DESKTOP_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};
const getDesktopSnapshot = () => window.matchMedia(DESKTOP_QUERY).matches;
const getDesktopServerSnapshot = () => true;

/** Render one layout at a time so the YouTube player is never mounted twice. */
const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, getDesktopSnapshot, getDesktopServerSnapshot);

/** Listening room shell: branded header, player, queue, members, devices, settings. */
export const Dashboard = ({ roomId }: DashboardProps) => {
  const isSynced = useGlobalStore((state) => state.isSynced);
  const isLoadingAudio = useGlobalStore((state) => state.isInitingSystem);
  const hasUserStartedSystem = useGlobalStore((state) => state.hasUserStartedSystem);

  const isDesktop = useIsDesktop();
  const isReady = isSynced && !isLoadingAudio;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-background text-foreground">
      <BeatFlash />
      <SessionEndedOverlay />

      <TopBar roomId={roomId} />

      {/* Show SyncProgress during reconnection (when user already started but lost sync) */}
      {!isSynced && hasUserStartedSystem && !isLoadingAudio && <SyncProgress />}

      {isReady && (
        <>
          {/* ── Desktop layout (lg+) ─────────────────────────── */}
          {isDesktop ? (
          <div className="grid min-h-0 flex-1 overflow-hidden grid-cols-[290px_minmax(0,1fr)_340px] xl:grid-cols-[310px_minmax(0,1fr)_370px]">
            <aside className="overflow-y-auto border-r border-white/[0.06] bg-black/10 p-4 scrollbar-thin">
              <Left />
            </aside>

            <main className="min-w-0 overflow-y-auto p-4 scrollbar-thin xl:p-5">
              <div className="mx-auto flex max-w-4xl flex-col gap-4">
                <PlayerStage />
                <YouTubeQueuePanel />
              </div>
            </main>

            <aside className="flex flex-col gap-4 overflow-y-auto border-l border-white/[0.06] bg-black/10 p-4 scrollbar-thin">
              <DevicesPanel />
              <Right />
            </aside>
          </div>

          ) : (
          /* ── Mobile / tablet layout (< lg) ────────────────── */
          <div className="flex min-h-0 flex-1 flex-col">
            <Tabs defaultValue="listen" className="flex min-h-0 flex-1 flex-col">
              <TabsList className="mx-3 mt-3 grid shrink-0 grid-cols-4 rounded-xl border border-white/[0.06] bg-white/[0.03] p-1">
                <TabsTrigger value="listen" className="gap-1.5 rounded-lg py-2 text-[11px] data-[state=active]:bg-white/10">
                  <MonitorPlay className="size-4" />
                  Listen
                </TabsTrigger>
                <TabsTrigger value="audio" className="gap-1.5 rounded-lg py-2 text-[11px] data-[state=active]:bg-white/10">
                  <ListMusic className="size-4" />
                  Audio
                </TabsTrigger>
                <TabsTrigger value="people" className="gap-1.5 rounded-lg py-2 text-[11px] data-[state=active]:bg-white/10">
                  <Users className="size-4" />
                  People
                </TabsTrigger>
                <TabsTrigger value="chat" className="gap-1.5 rounded-lg py-2 text-[11px] data-[state=active]:bg-white/10">
                  <MessageCircle className="size-4" />
                  Chat
                </TabsTrigger>
              </TabsList>

              <div className="min-h-0 flex-1 overflow-y-auto p-3 scrollbar-thin">
                <TabsContent value="listen" className="mt-0 space-y-4">
                  <PlayerStage />
                  <YouTubeQueuePanel />
                </TabsContent>

                <TabsContent value="audio" className="mt-0 space-y-4">
                  <section className="brand-card overflow-hidden" aria-labelledby="mobile-audio-heading">
                    <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-200">
                        <ListMusic className="size-4" />
                      </span>
                      <h2 id="mobile-audio-heading" className="font-display text-sm font-semibold tracking-tight">
                        Audio queue
                      </h2>
                    </div>
                    <div className="space-y-3 p-4">
                      <InlineSearch />
                      <Queue />
                      <AudioUploaderMinimal />
                    </div>
                  </section>
                  <DevicesPanel compact />
                </TabsContent>

                <TabsContent value="people" className="mt-0 space-y-4">
                  <section className="brand-card overflow-hidden">
                    <ConnectedUsersList />
                  </section>
                  <DevicesPanel compact />
                  <SettingsPanel />
                </TabsContent>

                <TabsContent value="chat" className="mt-0 space-y-4">
                  <Right showSettings={false} />
                </TabsContent>
              </div>
            </Tabs>
          </div>

          )}
          {/* Shared audio player bar (original audio queue playback) */}
          <Bottom />
        </>
      )}
    </div>
  );
};
