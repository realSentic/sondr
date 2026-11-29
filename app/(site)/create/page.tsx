import { Suspense } from "react";
import { cookies } from "next/headers";
import CreateFlow from "./create-flow";
import { listOwnPlaylists } from "@/app/lib/spotify";
import { Skeleton } from "@/app/components/site-comp/skeleton";

const display = { fontVariationSettings: '"opsz" 144, "SOFT" 0, "WONK" 1' };

export default function CreatePage() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-20 pb-20">
      <div>
        <h1 className="pt-15 font-display text-8xl italic font-light" style={display}>
          Create.
        </h1>
        <p className="pt-5 font-sans text-xl text-mute">
          Pick one of your Spotify playlists to share on sundr.
        </p>
      </div>

      <Suspense
        fallback={
          <div className="flex flex-col gap-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        }
      >
        <Gate />
      </Suspense>
    </div>
  );
}

async function Gate() {
  const token = (await cookies()).get("spotify_token")?.value;
  if (!token) return <CreateFlow connected={false} playlists={[]} />;

  const result = await listOwnPlaylists(token);
  if (!result.ok) {
    return (
      <CreateFlow
        connected={result.error !== "not-connected"}
        playlists={[]}
        loadError={result.message}
      />
    );
  }

  return <CreateFlow connected playlists={result.playlists} />;
}