/* eslint-disable @typescript-eslint/no-explicit-any */
const API = "https://api.spotify.com/v1";

export type SpotifyTrack = {
  spotify_id: string;
  name: string;
  artists: string[];
  album_name: string | null;
  cover_url: string | null;
  duration_ms: number | null;
  spotify_url: string | null;
};

export type PlaylistDraft = {
  spotifyId: string;
  name: string;
  description: string;
  coverUrl: string | null;
  spotifyUrl: string;
  tracks: SpotifyTrack[];
};

export type FetchResult =
  | { ok: true; playlist: PlaylistDraft }
  | {
      ok: false;
      error: "not-connected" | "not-owner" | "not-found" | "failed";
      message: string;
    };

export type PlaylistSummary = {
  id: string;
  name: string;
  coverUrl: string | null;
  trackCount: number | null;
};

export type ListResult =
  | { ok: true; playlists: PlaylistSummary[] }
  | { ok: false; error: "not-connected" | "failed"; message: string };

const get = (url: string, token: string) =>
  fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });

function toTrack(entry: any): SpotifyTrack | null {
  const t = entry?.item ?? entry?.track; // Spotify now uses "item"
  if (!t || t.type !== "track" || entry.is_local || !t.id) return null;
  const images = t.album?.images ?? [];
  return {
    spotify_id: t.id,
    name: t.name,
    artists: (t.artists ?? []).map((a: any) => a.name),
    album_name: t.album?.name ?? null,
    cover_url: images[1]?.url ?? images[0]?.url ?? null,
    duration_ms: t.duration_ms ?? null,
    spotify_url: t.external_urls?.spotify ?? null,
  };
}

export async function listOwnPlaylists(token: string): Promise<ListResult> {
  const notConnected: ListResult = {
    ok: false,
    error: "not-connected",
    message: "Your Spotify connection expired. Connect again.",
  };
  const failed: ListResult = {
    ok: false,
    error: "failed",
    message: "Couldn't load your playlists from Spotify.",
  };

  const meRes = await get(`${API}/me`, token);
  if (meRes.status === 401) return notConnected;
  if (!meRes.ok) {
    // logs the real reason in the terminal running `npm run dev`
    console.error("Spotify /me failed:", meRes.status, await meRes.text());
    return failed;
  }
  const me = await meRes.json();

  const playlists: PlaylistSummary[] = [];
  let url: string | null = `${API}/me/playlists?limit=50`;

  for (let i = 0; url && i < 10; i++) {
    const res: Response = await get(url, token);
    if (res.status === 401) return notConnected;
    if (!res.ok) {
      console.error("Spotify playlists failed:", res.status, await res.text());
      return failed;
    }
    const page: any = await res.json();

    for (const p of page.items ?? []) {
      if (!p || p.owner?.id !== me.id) continue; // only playlists they made
      playlists.push({
        id: p.id,
        name: p.name,
        coverUrl: p.images?.[0]?.url ?? null,
        trackCount: p.items?.total ?? p.tracks?.total ?? null,
      });
    }
    url = page.next ?? null;
  }

  return { ok: true, playlists };
}

export async function fetchOwnPlaylist(
  token: string,
  id: string
): Promise<FetchResult> {
  const notConnected: FetchResult = {
    ok: false,
    error: "not-connected",
    message: "Your Spotify connection expired. Connect again.",
  };

  const meRes = await get(`${API}/me`, token);
  if (meRes.status === 401) return notConnected;
  if (!meRes.ok)
    return { ok: false, error: "failed", message: "Couldn't reach Spotify." };
  const me = await meRes.json();

  const res = await get(`${API}/playlists/${id}`, token);
  if (res.status === 401) return notConnected;
  if (res.status === 404)
    return { ok: false, error: "not-found", message: "Playlist not found." };
  if (res.status === 403)
    return {
      ok: false,
      error: "not-owner",
      message: "You can only share playlists you made.",
    };
  if (!res.ok)
    return { ok: false, error: "failed", message: "Couldn't load that playlist." };

  const data = await res.json();
  if (data.owner?.id !== me.id) {
    return {
      ok: false,
      error: "not-owner",
      message: "You can only share playlists you made.",
    };
  }

  const tracks: SpotifyTrack[] = [];
  let page: any = data.items;
  for (let i = 0; page && i < 20; i++) {
    for (const entry of page.items ?? []) {
      const track = toTrack(entry);
      if (track) tracks.push(track);
    }
    if (!page.next) break;
    const next: Response = await get(page.next, token);
    if (!next.ok)
      return { ok: false, error: "failed", message: "Couldn't load all tracks." };
    page = await next.json();
  }

  return {
    ok: true,
    playlist: {
      spotifyId: data.id,
      name: data.name,
      description: data.description ?? "",
      coverUrl: data.images?.[0]?.url ?? null,
      spotifyUrl:
        data.external_urls?.spotify ?? `https://open.spotify.com/playlist/${data.id}`,
      tracks,
    },
  };
}