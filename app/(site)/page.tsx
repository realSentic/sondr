import { Suspense } from "react";
import Link from "next/link";
import WelcomeMessage from "../components/site-comp/welcome-text";
import { supabase } from "@/app/lib/supabase";
import { Skeleton } from "@/app/components/site-comp/skeleton";
import PlaylistCard from "@/app/components/site-comp/playlist-card";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-20 pb-20">
      <div>
        <WelcomeMessage />
      </div>

      <section className="flex flex-col gap-8">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display font-light text-4xl">Recent shares</h3>
          <span className="font-mono text-xs uppercase tracking-widest text-mute"><Link href="#">See all →</Link></span>
        </div>

        <Suspense fallback={<PlaylistGridSkeleton />}>
          <RecentShares />
        </Suspense>
      </section>

      <section className="flex flex-col gap-8">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display font-light text-4xl">Trending</h3>
          <span className="font-mono text-xs uppercase tracking-widest text-mute"><Link href="#">See all →</Link></span>
        </div>

        <Suspense fallback={<PlaylistGridSkeleton />}>
          <Trending />
        </Suspense>
      </section>

      <div className="flex items-baseline justify-between">
        <h3 className="font-display font-light text-4xl">Challenges</h3>
        <span className="font-mono text-xs uppercase tracking-widest text-mute"><Link href="#">See all →</Link></span>
      </div>

      <div className="flex items-baseline justify-between">
        <h3 className="font-display font-light text-4xl">Browse Genre</h3>
        <span className="font-mono text-xs uppercase tracking-widest text-mute"><Link href="#">See all →</Link></span>
      </div>
    </div>
  );
}

type PlaylistRow = {
  id: string;
  user_id: string;
  title: string;
  cover_url: string | null;
  track_count: number;
};

async function RecentShares() {
  const { data: playlists, error } = await supabase
    .from("playlists")
    .select("id, user_id, title, cover_url, track_count")
    .order("created_at", { ascending: false })
    .limit(8);

  if (error) throw error;

  if (!playlists || playlists.length === 0) {
    return (
      <p className="text-mute">
        Nothing has been shared yet.{" "}
        <Link href="/create" className="text-white underline underline-offset-4">
          Share the first playlist
        </Link>
        .
      </p>
    );
  }

  return <PlaylistGrid playlists={playlists} />;
}

async function Trending() {
  // time-decay score is computed in Postgres (see trending.sql)
  const { data: playlists, error } = await supabase.rpc("get_trending", {
    lim: 8,
  });

  if (error) throw error;

  if (!playlists || playlists.length === 0) {
    return <p className="text-mute">Nothing is trending yet.</p>;
  }

  return <PlaylistGrid playlists={playlists} />;
}

// shared by Recent shares and Trending: looks up usernames, renders the cards
async function PlaylistGrid({ playlists }: { playlists: PlaylistRow[] }) {
  const ownerIds = [...new Set(playlists.map((p) => p.user_id))];
  const { data: owners } = await supabase
    .from("public_profiles")
    .select("id, username")
    .in("id", ownerIds);
  const usernameById = new Map((owners ?? []).map((o) => [o.id, o.username]));

  return (
    <ul className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
      {playlists.map((p) => {
        const username = usernameById.get(p.user_id);
        return (
          <li key={p.id}>
            <PlaylistCard
              id={p.id}
              title={p.title}
              coverUrl={p.cover_url}
              subtitle={`${username ? `@${username}` : "Someone"}, ${p.track_count} ${
                p.track_count === 1 ? "song" : "songs"
              }`}
            />
          </li>
        );
      })}
    </ul>
  );
}

function PlaylistGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:grid-cols-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-3">
          <Skeleton className="aspect-square w-full" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}