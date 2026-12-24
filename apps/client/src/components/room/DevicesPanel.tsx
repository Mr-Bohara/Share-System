"use client";

import { StatusDot } from "@/components/brand/States";
import { Slider } from "@/components/ui/slider";
import { useClientId } from "@/hooks/useClientId";
import { cn } from "@/lib/utils";
import { useGlobalStore } from "@/store/global";
import { useYouTubeStore } from "@/store/youtube";
import { Crown, Laptop, Smartphone, Volume2 } from "lucide-react";

/** Device management: this device, connected devices, sync quality, and video volume. */
export const DevicesPanel = ({ compact = false }: { compact?: boolean }) => {
  const { clientId } = useClientId();
  const clients = useGlobalStore((state) => state.connectedClients);
  const currentUser = useGlobalStore((state) => state.currentUser);
  const isSynced = useGlobalStore((state) => state.isSynced);
  const socket = useGlobalStore((state) => state.socket);
  const roundTripEstimate = useGlobalStore((state) => state.roundTripEstimate);
  const offsetEstimate = useGlobalStore((state) => state.offsetEstimate);
  const syncCount = useGlobalStore((state) => state.syncMeasurements.length);

  const localVolume = useYouTubeStore((state) => state.localVolume);
  const isOnline = !!socket && socket.readyState === WebSocket.OPEN;
  const isHost = currentUser?.isAdmin || false;

  return (
    <section
      className={cn(compact ? "brand-card-subtle p-4" : "brand-card p-4 sm:p-5")}
      aria-labelledby="devices-heading"
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-300">
          <Laptop className="size-4" />
        </span>
        <h2 id="devices-heading" className="font-display text-sm font-semibold tracking-tight">
          Devices & sync
        </h2>
        <span
          className={cn(
            "ml-auto inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium",
            isSynced && isOnline
              ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-300"
              : "border-amber-400/25 bg-amber-400/10 text-amber-200"
          )}
          role="status"
        >
          <StatusDot tone={isSynced && isOnline ? "success" : "warning"} pulse={!isSynced} />
          {isOnline ? (isSynced ? "Synced" : "Syncing") : "Offline"}
        </span>
      </div>

      {/* This device */}
      <div className="brand-card-subtle space-y-3 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">
              {currentUser?.username ?? "This device"}
              <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary-200">
                This device
              </span>
            </p>
            <p className="truncate font-mono text-[10px] text-muted-foreground">
              ID {clientId ? clientId.slice(0, 8) : "—"} · {isHost ? "Host" : "Member"}
            </p>
          </div>
          <Smartphone className="size-4 shrink-0 text-muted-foreground sm:hidden" />
          <Laptop className="hidden size-4 shrink-0 text-muted-foreground sm:block" />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg border border-white/[0.05] bg-black/20 px-1 py-1.5">
            <p className="font-mono text-xs text-foreground">{roundTripEstimate.toFixed(0)} ms</p>
            <p className="text-[10px] text-muted-foreground">Round trip</p>
          </div>
          <div className="rounded-lg border border-white/[0.05] bg-black/20 px-1 py-1.5">
            <p className="font-mono text-xs text-foreground">
              {offsetEstimate >= 0 ? "+" : ""}
              {offsetEstimate.toFixed(1)} ms
            </p>
            <p className="text-[10px] text-muted-foreground">Clock offset</p>
          </div>
          <div className="rounded-lg border border-white/[0.05] bg-black/20 px-1 py-1.5">
            <p className="font-mono text-xs text-foreground">{syncCount}</p>
            <p className="text-[10px] text-muted-foreground">Probes</p>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="size-3.5" /> Video volume (this device)
            </span>
            <span className="font-mono tabular-nums">{Math.round(localVolume * 100)}%</span>
          </div>
          <Slider
            value={[Math.round(localVolume * 100)]}
            min={0}
            max={100}
            step={1}
            aria-label="This device video volume"
            onValueChange={(value) => useYouTubeStore.getState().setLocalVolume((value[0] ?? 0) / 100)}
          />
          <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
            Volume is set per device. Use the room volume in Settings to change every device together.
          </p>
        </div>
      </div>

      {/* Connected devices */}
      <div className="mt-3">
        <p className="brand-eyebrow mb-2">Connected devices</p>
        {clients.length === 0 ? (
          <p className="text-xs text-muted-foreground">No devices connected yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {clients.map((client) => {
              const isThisDevice = client.clientId === clientId;
              return (
                <li
                  key={client.clientId}
                  className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
                >
                  <StatusDot tone="success" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate text-xs font-medium text-foreground">
                      <span className="truncate">{client.username}</span>
                      {isThisDevice ? (
                        <span className="shrink-0 text-[10px] font-normal text-primary-200">you</span>
                      ) : null}
                    </p>
                    <p className="truncate font-mono text-[10px] text-muted-foreground">
                      {client.clientId.slice(0, 8)} ·{" "}
                      {client.rtt > 0 ? `${client.rtt.toFixed(0)} ms RTT` : "measuring..."}
                    </p>
                  </div>
                  {client.isAdmin ? (
                    <span
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200"
                      title="Host"
                    >
                      <Crown className="size-2.5" /> Host
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};
