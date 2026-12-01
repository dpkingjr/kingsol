import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { guestPlayAllowed } from "@/lib/settings";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Sign in · Kingsol Solitaire" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="auth-page">
      <section className="panel table auth-panel">
        <h1>Sign in</h1>
        <p className="muted">Sign in to play Kingsol Solitaire. Your saved games and stats stay with your account.</p>
        {/* ?next= is request data, so the form that uses it streams in; the fallback is the same form */}
        <Suspense fallback={<LoginForm next="/" />}>
          <LoginWithNext searchParams={searchParams} />
        </Suspense>
        <p className="muted small">
          Accounts are created by an administrator.{" "}
          <Suspense fallback={null}>
            <GuestLink />
          </Suspense>
        </p>
      </section>
    </main>
  );
}

async function LoginWithNext({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const [{ next }, user] = await Promise.all([searchParams, getCurrentUser()]);
  // already signed in: straight on to the games (or wherever they were headed)
  if (user) redirect(safeNext(next));
  return <LoginForm next={typeof next === "string" ? next : "/"} />;
}

/** "Play as a guest" only while an admin allows guests. */
async function GuestLink() {
  await connection(); // a live setting: read per request, never at build time
  return (await guestPlayAllowed()) ? <Link href="/">Play as a guest</Link> : null;
}
