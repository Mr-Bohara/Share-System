import { BrandLogo } from "@/components/brand/Logo";
import { NewSyncer } from "@/components/NewSyncer";
import { DEMO_ROOM_ID, IS_DEMO_MODE } from "@/lib/demo";
import { validateFullRoomId } from "@/lib/room";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

// Force dynamic rendering and disable caching
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Page({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;

  if (IS_DEMO_MODE && roomId !== DEMO_ROOM_ID) {
    redirect("/");
  }

  if (!validateFullRoomId(roomId)) {
    return (
      <main className="relative flex min-h-dvh flex-col items-center justify-center px-5 text-center">
        <BrandLogo className="absolute left-5 top-5 sm:left-8 sm:top-8" />
        <span className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-amber-400/10 text-amber-300 ring-1 ring-inset ring-amber-400/25">
          <AlertTriangle className="size-5" />
        </span>
        <p className="brand-eyebrow mb-2">Invalid room link</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">This room code is not valid</h1>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          Room codes have exactly 6 digits. Check the link or enter the code from your host.
        </p>
        <p className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1 font-mono text-xs text-muted-foreground">
          {roomId.slice(0, 40)}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link href="/join" className="brand-btn-primary">
            Enter a room code
          </Link>
          <Link href="/" className="brand-btn-secondary">
            <ArrowLeft className="size-4" /> Go home
          </Link>
        </div>
      </main>
    );
  }

  return <NewSyncer roomId={roomId} />;
}
