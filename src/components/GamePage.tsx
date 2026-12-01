import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { guestPlayAllowed } from "@/lib/settings";
import { SessionUserProvider } from "./SessionUser";

interface Props {
  title: string;
  boardClass: string;
  /** the game's own path, e.g. "/klondike", for returning here after sign-in */
  path: string;
  children: React.ReactNode;
}

/**
 * Wraps a game in the signed-in user (needed to know where its saves live) and enforces the
 * admin's guest-play setting. Both depend on the request, so the game streams in; the empty
 * table shows meanwhile.
 */
export function GamePage({ title, boardClass, path, children }: Props) {
  return (
    <Suspense fallback={<GameSkeleton title={title} boardClass={boardClass} />}>
      <GameGate path={path}>{children}</GameGate>
    </Suspense>
  );
}

async function GameGate({ path, children }: Pick<Props, "path" | "children">) {
  const user = await getCurrentUser();

  // Decided on the server: a blocked guest never receives the game. They go to sign in, and
  // come back to this game afterwards.
  if (!user && !(await guestPlayAllowed())) redirect(`/login?next=${encodeURIComponent(path)}`);

  return (
    <SessionUserProvider
      user={user ? { id: user.id, username: user.username, displayName: user.displayName, role: user.role } : null}
    >
      {children}
    </SessionUserProvider>
  );
}

function GameSkeleton({ title, boardClass }: { title: string; boardClass: string }) {
  return (
    <div className="game-page">
      <header className="toolbar">
        <div className="toolbar-left">
          <Link href="/" className="home-link">
            ← Games
          </Link>
          <h1>{title}</h1>
        </div>
      </header>
      <main className={`board table ${boardClass}`} aria-busy="true" />
    </div>
  );
}
