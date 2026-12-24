"use client";

import { AuthPageShell } from "@/components/landing/LandingChrome";
import { IS_DEMO_MODE } from "@/lib/demo";
import { generateName } from "@/lib/randomNames";
import { validateFullRoomId, validatePartialRoomId } from "@/lib/room";
import { useRoomStore } from "@/store/room";
import { ArrowRight, Dices } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const NAME_PATTERN = /^[\p{L}\p{N} _.-]{1,24}$/u;

export default function JoinRoomPage() {
  const router = useRouter();
  const username = useRoomStore((state) => state.username);
  const setUsername = useRoomStore((state) => state.setUsername);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (IS_DEMO_MODE) {
      router.replace("/");
      return;
    }
    if (!username) setUsername(generateName());
  }, [router, username, setUsername]);

  const trimmed = username.trim();
  const isValidName = NAME_PATTERN.test(trimmed);

  const joinRoom = (roomCode: string) => {
    if (submittingRef.current) return;
    if (!isValidName) {
      setError("Check your display name first.");
      return;
    }
    if (!validateFullRoomId(roomCode)) {
      setError("Enter a 6-digit room code.");
      return;
    }
    submittingRef.current = true;
    setUsername(trimmed);
    router.push(`/room/${roomCode}`);
  };

  const handleCodeChange = (value: string) => {
    if (!validatePartialRoomId(value)) return;
    const next = value.slice(0, 6);
    setCode(next);
    setError(null);
    if (next.length === 6) {
      // Small delay keeps the last digit visible before navigation
      window.setTimeout(() => joinRoom(next), 120);
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!validateFullRoomId(code)) {
      setError("Enter a 6-digit room code.");
      toast.error("Invalid room code. Please enter 6 digits.");
      return;
    }
    joinRoom(code);
  };

  const handleRegenerate = () => {
    setUsername(generateName());
  };

  return (
    <AuthPageShell
      eyebrow="Join a session"
      title="Join a room"
      description="Enter the 6-digit code from your host. You will join with your display name and sync with the room."
      footer={
        <span>
          No room yet?{" "}
          <Link href="/create" className="font-medium text-primary-300 hover:text-primary-200">
            Create one
          </Link>
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="display-name" className="mb-1.5 block text-xs font-medium text-muted-foreground">
            Display name
          </label>
          <div className="flex items-center gap-2">
            <input
              id="display-name"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={24}
              autoComplete="nickname"
              aria-invalid={!isValidName && username.length > 0}
              className="brand-input"
              placeholder="e.g. calm-otter"
            />
            <button
              type="button"
              onClick={handleRegenerate}
              className="brand-icon-btn shrink-0"
              aria-label="Generate a new display name"
              title="Generate a new name"
            >
              <Dices className="size-4" />
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="room-code" className="mb-1.5 block text-xs font-medium text-muted-foreground">
            Room code
          </label>
          <input
            id="room-code"
            value={code}
            onChange={(event) => handleCodeChange(event.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            aria-invalid={!!error}
            aria-describedby={error ? "room-code-error" : undefined}
            className="brand-input h-14 text-center font-mono text-2xl tracking-[0.45em] placeholder:tracking-[0.25em] placeholder:text-muted-foreground/40"
            placeholder="000000"
          />
          {error ? (
            <p id="room-code-error" role="alert" className="mt-1.5 text-xs text-red-400">
              {error}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-muted-foreground">The code has 6 digits. You will join automatically.</p>
          )}
        </div>

        <button type="submit" disabled={!isValidName || code.length !== 6} className="brand-btn-primary w-full cursor-pointer">
          Join room
          <ArrowRight className="size-4" />
        </button>
      </form>
    </AuthPageShell>
  );
}
