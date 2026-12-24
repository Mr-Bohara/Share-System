"use client";

import { AudioUploaderMinimal } from "@/components/AudioUploaderMinimal";
import { cn } from "@/lib/utils";
import { ListMusic } from "lucide-react";
import { ConnectedUsersList } from "./ConnectedUsersList";
import { InlineSearch } from "./InlineSearch";
import { Queue } from "../Queue";

interface LeftProps {
  className?: string;
}

/** Left sidebar: room members and the original audio queue (search, upload, reorder). */
export const Left = ({ className }: LeftProps) => {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <section className="brand-card overflow-hidden">
        <ConnectedUsersList />
      </section>

      <section className="brand-card overflow-hidden" aria-labelledby="audio-library-heading">
        <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3">
          <span className="flex size-7 items-center justify-center rounded-lg bg-primary/15 text-primary-200">
            <ListMusic className="size-4" />
          </span>
          <h2 id="audio-library-heading" className="font-display text-sm font-semibold tracking-tight">
            Audio queue
          </h2>
        </div>
        <div className="space-y-3 p-4">
          <InlineSearch />
          <Queue />
          <AudioUploaderMinimal />
        </div>
      </section>
    </div>
  );
};
