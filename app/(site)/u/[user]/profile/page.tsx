import { Suspense } from "react";
import { notFound } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { Skeleton } from "@/app/components/site-comp/skeleton";
import PlaylistCard from "@/app/components/site-comp/playlist-card";

export default function ProfilePage({
  params,
}: {
  params: Promise<{ user: string }>;
}) {
  return (
    <main className="mx-auto max-w-6xl px-6 pb-24 pt-12">
      <Suspense fallback={<ProfileSkeleton />}>
        <Profile params={params} />
      </Suspense>
    </main>
  );
}

async function Profile({ params }: { params: Promise<{ user: string }> }) {
  const { user } = await params;

  const { data: profile, error } = await supabase
    .from("public_profiles")
    .select("id, username, user_display")
    .eq("username", decodeURIComponent(user))
    .maybeSingle();

  if (error) throw error;
  if (!profile) notFound();

  const { data: playlists, error: playlistsError } = await supabase
    .from("playlists")
    .select("id, title, description, cover_url, track_count")
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  if (playlistsError) throw playlistsError;

  const name = profile.user_display ?? profile.username;
  const initial = name.charAt(0).toUpperCase();
  const count = playlists?.length ?? 0;

  return (
    <div className="flex flex-col gap-16">
      {/* Header */}
      <header className="flex flex-col gap-8 border-b border-white/10 pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex min-w-0 items-center gap-6">
          <div
            className="flex size-24 shrink-0 items-center justify-center rounded-full border border-white/15 font-sans text-4xl font-bold"
            aria-hidden
          >
            {initial}
          </div>

          <div className="min-w-0">
            <p className="font-mono text-xs uppercase tracking-widest text-mute">
              @{profile.username}
            </p>
            <h1 className="mt-2 truncate font-sans text-5xl font-bold tracking-tight sm:text-6xl">
              {name}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap gap-8 font-mono text-xs uppercase tracking-widest text-mute">
          <span>
            {count} {count === 1 ? "playlist" : "playlists"}
          </span>
          <span>0 followers</span>
          <span>0 following</span>
        </div>
      </header>

      {/* Playlists */}
      <section className="flex flex-col gap-8">
        <div className="flex items-baseline justify-between">
          <h2 className="font-sans text-3xl font-bold tracking-tight">
            Playlists
          </h2>
          <span className="font-mono text-xs uppercase tracking-widest text-mute">
            Newest first
          </span>
        </div>

        {count === 0 ? (
          <div className="flex flex-col items-center gap-3 border border-dashed border-white/15 px-6 py-20 text-center">
            <p className="font-sans text-2xl font-bold">Nothing here yet.</p>
            <p className="font-mono text-xs uppercase tracking-widest text-mute">
              @{profile.username} hasn&apos;t shared a playlist
            </p>
          </div>
        ) : (
          <ul className="grid gap-x-2 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {playlists!.map((p) => (
              <li key={p.id}>
                <PlaylistCard
                  id={p.id}
                  title={p.title}
                  coverUrl={p.cover_url}
                  description={p.description}
                  subtitle={`${p.track_count} ${p.track_count === 1 ? "song" : "songs"}`}
                  boldTitle
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-16">
      <div className="flex items-center gap-6 border-b border-white/10 pb-8">
        <Skeleton className="size-24 shrink-0 rounded-full" />
        <div className="flex flex-col gap-3">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-14 w-64" />
        </div>
      </div>

      <div className="flex flex-col gap-8">
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-x-2 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex flex-col gap-3 p-3">
              <Skeleton className="aspect-square w-full" />
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}