import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import { Skeleton } from "@/app/components/site-comp/skeleton";
import { Comments, LikeButton, type CommentItem } from "./playlist-social";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Track = {
  spotify_id: string;
  name: string;
  artists: string[];
  album_name: string | null;
  cover_url: string | null;
  duration_ms: number | null;
  spotify_url: string | null;
};

function trackTime(ms: number | null) {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function totalTime(ms: number) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} minutes`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

export default function PlaylistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <main className="mx-auto max-w-6xl px-6 pb-24 pt-12">
      <Suspense fallback={<PlaylistSkeleton />}>
        <Playlist params={params} />
      </Suspense>
    </main>
  );
}

async function Playlist({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const { data: playlist, error } = await supabase
    .from("playlists")
    .select("id, user_id, title, description, cover_url, spotify_url")
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  if (!playlist) notFound();

  const [ownerResult, tracksResult, likesResult, commentsResult] =
    await Promise.all([
      supabase
        .from("public_profiles")
        .select("username, user_display")
        .eq("id", playlist.user_id)
        .maybeSingle(),
      supabase
        .from("playlist_tracks")
        .select(
          "position, tracks(spotify_id, name, artists, album_name, cover_url, duration_ms, spotify_url)"
        )
        .eq("playlist_id", id)
        .order("position"),
      supabase
        .from("playlist_likes")
        .select("user_id", { count: "exact", head: true })
        .eq("playlist_id", id),
      supabase
        .from("playlist_comments")
        .select("id, user_id, body, created_at")
        .eq("playlist_id", id)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  if (tracksResult.error) throw tracksResult.error;
  if (likesResult.error) throw likesResult.error;
  if (commentsResult.error) throw commentsResult.error;

  const owner = ownerResult.data;
  const tracks = (tracksResult.data ?? [])
    .map(
      (row) =>
        (Array.isArray(row.tracks) ? row.tracks[0] : row.tracks) as Track | null
    )
    .filter((t): t is Track => Boolean(t));
  const totalMs = tracks.reduce((sum, t) => sum + (t.duration_ms ?? 0), 0);

  // look up the names of the people who commented
  const commentRows = commentsResult.data ?? [];
  const authorIds = [...new Set(commentRows.map((c) => c.user_id))];
  let authors: { id: string; username: string; user_display: string | null }[] = [];
  if (authorIds.length > 0) {
    const { data } = await supabase
      .from("public_profiles")
      .select("id, username, user_display")
      .in("id", authorIds);
    authors = data ?? [];
  }
  const authorById = new Map(authors.map((a) => [a.id, a]));
  const comments: CommentItem[] = commentRows.map((c) => ({
    ...c,
    username: authorById.get(c.user_id)?.username ?? null,
    display: authorById.get(c.user_id)?.user_display ?? null,
  }));

  return (
    <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_340px]">
      {/* Left: the playlist */}
      <div className="flex min-w-0 flex-col gap-14">
        <header className="flex flex-col gap-8 sm:flex-row sm:items-end">
          {playlist.cover_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={playlist.cover_url}
              alt=""
              className="size-48 shrink-0 object-cover sm:size-56"
            />
          ) : (
            <div className="size-48 shrink-0 bg-white/10 sm:size-56" />
          )}

          <div className="flex min-w-0 flex-col gap-4">
            <h1 className="break-words font-sans text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              {playlist.title}
            </h1>

            {playlist.description && (
              <p className="max-w-xl text-lg leading-relaxed text-mute">
                {playlist.description}
              </p>
            )}

            <p className="text-mute">
              {owner && (
                <>
                  Shared by{" "}
                  <Link
                    href={`/u/${encodeURIComponent(owner.username)}/profile`}
                    className="text-white underline-offset-4 hover:underline"
                  >
                    @{owner.username}
                  </Link>
                  .{" "}
                </>
              )}
              {tracks.length} {tracks.length === 1 ? "song" : "songs"}
              {totalMs > 0 && `, ${totalTime(totalMs)}`}.
            </p>

            <div className="flex items-center gap-6">
              <LikeButton
                playlistId={playlist.id}
                initialCount={likesResult.count ?? 0}
              />
              {playlist.spotify_url && (
                <a
                  href={playlist.spotify_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-mute underline underline-offset-4 hover:text-white"
                >
                  Open in Spotify
                </a>
              )}
            </div>
          </div>
        </header>

        {/* Tracklist */}
        <ol className="flex flex-col">
          {tracks.map((t, i) => (
            <li
              key={`${t.spotify_id}-${i}`}
              className="grid grid-cols-[1.75rem_2.5rem_1fr_auto] items-center gap-4 py-2.5"
            >
              <span className="text-sm tabular-nums text-mute">{i + 1}</span>

              {t.cover_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.cover_url} alt="" className="size-10 object-cover" />
              ) : (
                <div className="size-10 bg-white/10" />
              )}

              <div className="min-w-0">
                {t.spotify_url ? (
                  <a
                    href={t.spotify_url}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate underline-offset-4 hover:underline"
                  >
                    {t.name}
                  </a>
                ) : (
                  <p className="truncate">{t.name}</p>
                )}
                <p className="truncate text-sm text-mute">{t.artists.join(", ")}</p>
              </div>

              <span className="text-sm tabular-nums text-mute">
                {trackTime(t.duration_ms)}
              </span>
            </li>
          ))}
        </ol>
      </div>

      {/* Right: comments */}
      <Comments
        playlistId={playlist.id}
        ownerId={playlist.user_id}
        initialComments={comments}
      />
    </div>
  );
}

function PlaylistSkeleton() {
  return (
    <div className="grid gap-16 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-14">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-end">
          <Skeleton className="size-48 shrink-0 sm:size-56" />
          <div className="flex flex-col gap-4">
            <Skeleton className="h-16 w-80 max-w-full" />
            <Skeleton className="h-5 w-72 max-w-full" />
            <Skeleton className="h-5 w-48" />
          </div>
        </div>
        <div className="flex flex-col gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}