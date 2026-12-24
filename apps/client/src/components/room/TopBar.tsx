"use client";

import { BrandLogo } from "@/components/brand/Logo";
import { StatusDot } from "@/components/brand/States";
import { SyncProgress } from "@/components/ui/SyncProgress";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGlobalStore } from "@/store/global";
import { Check, Copy, Link2, QrCode, Share2 } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import QRCodeLib from "qrcode";
import { useEffect, useState } from "react";

function getShareUrl(): string {
  if (typeof window === "undefined") return "";
  const url = new URL(window.location.href);
  url.searchParams.delete("admin");
  url.searchParams.delete("creator");
  return url.toString();
}

export const ShareRoomButton = ({ roomId }: { roomId: string }) => {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<"link" | "code" | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const roomUrl = getShareUrl();

  useEffect(() => {
    if (!open || !roomUrl) return;
    QRCodeLib.toDataURL(
      roomUrl,
      {
        margin: 1,
        color: { dark: "#ffffff", light: "#00000000" },
        errorCorrectionLevel: "M",
        scale: 8,
      },
      (error, url) => {
        if (!error) setQrDataUrl(url);
      }
    );
  }, [open, roomUrl]);

  const copy = async (value: string, kind: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1800);
    } catch {
      // Clipboard is unavailable in some insecure contexts; the text stays selectable.
    }
  };

  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 text-xs font-medium text-foreground transition-colors hover:border-white/20 hover:bg-white/[0.08] cursor-pointer"
        aria-label={`Share room ${roomId}`}
      >
        <Share2 className="size-3.5" />
        <span className="hidden sm:inline">Share</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm border-white/10 bg-[#11111d] text-foreground">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-base">
              <Share2 className="size-4 text-primary-300" />
              Invite people to this room
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Send the room code or link. Anyone with the code can join while the room is active.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 pt-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-3xl font-semibold tracking-[0.2em] text-white">{roomId}</span>
              <button
                type="button"
                onClick={() => copy(roomId, "code")}
                className="brand-icon-btn size-8"
                aria-label="Copy room code"
                title="Copy room code"
              >
                {copied === "code" ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
              </button>
            </div>

            {qrDataUrl ? (
              <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- generated data URL, not remote */}
                <img src={qrDataUrl} alt={`QR code to join room ${roomId}`} className="size-40" />
              </div>
            ) : null}

            <div className="w-full rounded-xl border border-white/10 bg-white/[0.03] p-1">
              <div className="flex items-center gap-2 px-2.5 py-2">
                <Link2 className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-muted-foreground">{roomUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => copy(roomUrl, "link")}
                className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-primary text-xs font-semibold text-white transition-all hover:brightness-110 cursor-pointer"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {copied === "link" ? (
                    <motion.span
                      key="copied"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Check className="size-3.5" /> Link copied
                    </motion.span>
                  ) : (
                    <motion.span
                      key="copy"
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -3 }}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Copy className="size-3.5" /> Copy room link
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>

            {canNativeShare ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full rounded-full"
                onClick={() =>
                  void navigator.share({ title: "Join my BeatSync Plus room", text: `Room code: ${roomId}`, url: roomUrl })
                }
              >
                <Share2 className="size-3.5" /> Share with device
              </Button>
            ) : null}

            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <QrCode className="size-3" /> Scan the QR code to open this room on a phone
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

interface TopBarProps {
  roomId: string;
}

/** Branded room header: room code, share, sync status, members, host controls. */
export const TopBar = ({ roomId }: TopBarProps) => {
  const isLoadingAudio = useGlobalStore((state) => state.isInitingSystem);
  const isSynced = useGlobalStore((state) => state.isSynced);
  const roundTripEstimate = useGlobalStore((state) => state.roundTripEstimate);
  const connectedClientCount = useGlobalStore((state) => state.connectedClients.length);
  const currentUser = useGlobalStore((state) => state.currentUser);
  const socket = useGlobalStore((state) => state.socket);
  const sessionEnded = useGlobalStore((state) => state.sessionEnded);
  const isHost = currentUser?.isAdmin || false;
  const isOnline = !!socket && socket.readyState === WebSocket.OPEN;

  if (!isLoadingAudio && isSynced) {
    return (
      <header className="z-40 flex h-14 shrink-0 items-center gap-2 border-b border-white/[0.06] bg-[#08080f]/85 px-3 backdrop-blur-xl sm:gap-3 sm:px-5">
        <BrandLogo showWordmark={false} size={28} />
        <div className="hidden min-w-0 flex-col leading-tight md:flex">
          <span className="font-display text-sm font-semibold tracking-tight">BeatSync Plus</span>
          <span className="text-[10px] text-muted-foreground">Shared listening room</span>
        </div>

        <div className="mx-1 hidden h-6 w-px bg-white/10 sm:block" />

        <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1">
          <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Room</span>
          <span className="font-mono text-sm font-semibold tracking-[0.12em] text-white">{roomId}</span>
        </div>

        <ShareRoomButton roomId={roomId} />

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
          {/* Sync status */}
          <div
            className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px]"
            title={`Clock offset ${useGlobalStore.getState().offsetEstimate.toFixed(1)} ms`}
            role="status"
            aria-live="polite"
          >
            <StatusDot tone={sessionEnded ? "danger" : isSynced && isOnline ? "success" : "warning"} pulse={!sessionEnded} />
            <span className="font-medium text-foreground">
              {sessionEnded ? "Ended" : isSynced && isOnline ? "In sync" : "Syncing"}
            </span>
            <span className="hidden font-mono text-[10px] text-muted-foreground lg:inline">
              {roundTripEstimate.toFixed(0)} ms
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-foreground"
            title={`${connectedClientCount} ${connectedClientCount === 1 ? "member" : "members"} online`}
          >
            <span className="font-medium">{connectedClientCount}</span>
            <span className="text-muted-foreground">online</span>
          </div>

          {isHost ? (
            <span className="hidden items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 sm:inline-flex">
              Host
            </span>
          ) : null}
        </div>
      </header>
    );
  }

  // Initial calibration / loading: show the sync gate with "Start System".
  if (isLoadingAudio) {
    return <SyncProgress />;
  }

  return null;
};
