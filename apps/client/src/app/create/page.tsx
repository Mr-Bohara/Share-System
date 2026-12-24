"use client";

import { AuthPageShell } from "@/components/landing/LandingChrome";
import { IS_DEMO_MODE } from "@/lib/demo";
import { generateName } from "@/lib/randomNames";
import { useRoomStore } from "@/store/room";
import { Dices, Loader2, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const NAME_PATTERN = /^[\p{L}\p{N} _.-]{1,24}$/u;

function createRoomCode(): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(100000 + (values[0] % 900000));
}

export default function CreateRoomPage() {
  const router = useRouter();
  const username = useRoomStore((state) => state.username);
  const setUsername = useRoomStore((state) => state.setUsername);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    if (IS_DEMO_MODE) {
      router.replace("/");
      return;
    }
    if (!username) setUsername(generateName());
  }, [router, username, setUsername]);

  const trimmed = username.trim();
  const isValidName = NAME_PATTERN.test(trimmed);

  const handleCreate = (event: React.FormEvent) => {
    event.preventDefault();
    if (!isValidName || isCreating) return;

    setIsCreating(true);
    setUsername(trimmed);
    const roomCode = createRoomCode();
    router.push(`/room/${roomCode}`);
  };

  const handleRegenerate = () => {
    setUsername(generateName());
  };

  return (
    <AuthPageShell
      eyebrow="New session"
      title="Create a room"
      description="Start a temporary listening room. The first person in the room is the host. Share the room code and press play together."
      footer={
        <span>
          Already have a code?{" "}
          <Link href="/join" className="font-medium text-primary-300 hover:text-primary-200">
            Join a room
          </Link>
        </span>
      }
    >
      <form onSubmit={handleCreate} className="space-y-5">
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
              aria-describedby="display-name-help"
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
          <p id="display-name-help" className="mt-1.5 text-xs text-muted-foreground">
            {trimmed.length > 0 && !isValidName
              ? "Use 1 to 24 letters, numbers, spaces, or . _ -"
              : "Friends see this name in the room. Nothing is saved to an account."}
          </p>
        </div>

        <button type="submit" disabled={!isValidName || isCreating} className="brand-btn-primary w-full cursor-pointer">
          {isCreating ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          {isCreating ? "Creating room..." : "Create room"}
        </button>
      </form>
    </AuthPageShell>
  );
}
