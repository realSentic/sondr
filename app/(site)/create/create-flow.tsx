"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";
import type { PlaylistDraft, PlaylistSummary } from "@/app/lib/spotify";
import { loadPlaylist } from "./actions";

const display = { fontVariationSettings: '"opsz" 144, "SOFT" 0, "WONK" 1' };

const label = "font-mono text-xs uppercase tracking-widest text-mute";
const field =
  "w-full border-b border-white/15 bg-transparent py-3 text-lg outline-none focus:border-white/50";
const primary =
  "flex w-full items-center justify-center bg-[#e8e4d9] px-6 py-4 font-mono text-xs uppercase tracking-widest text-[#121110] disabled:opacity-50";
const errorText = "font-mono text-xs uppercase tracking-widest text-red-400";

function chunk<T>(items: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function duration(ms: number | null) {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function CreateFlow({
  connected,
  playlists,
  loadError,
}: {
  connected: boolean;
  playlists: PlaylistSummary[];
  loadError?: string;
}) {
  const router = useRouter();
  const [needsConnect, setNeedsConnect] = useState(!connected);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlaylistDraft | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(loadError ?? null);
  const [loading, startLoad] = useTransition();
  const [saving, setSaving] = useState(false);

  function handlePick(id: string) {
    setPickingId(id);
    startLoad(async () => {
      setError(null);
      const result = await loadPlaylist(id);
      if (!result.ok) {
        if (result.error === "not-connected") setNeedsConnect(true);
        setError(result.message);
        setPickingId(null);
        return;
      }
      setDraft(result.playlist);
      setTitle(result.playlist.name);
      setDescription(result.playlist.description);
      setPickingId(null);
    });
  }

  async function handleSave() {
    if (!draft || !title.trim()) return;
    setSaving(true);
    setError(null);

    const fail = (message: string) => {
      setError(message);
      setSaving(false);
    };

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return fail("You need to be logged in to create a playlist.");

    const { data: playlist, error: playlistError } = await supabase
      .from("playlists")
      .insert({
        user_id: user.id,
        title: title.trim(),
        description: description.trim() || null,
        spotify_playlist_id: draft.spotifyId,
        spotify_url: draft.spotifyUrl,
        cover_url: draft.coverUrl,
        track_count: draft.tracks.length,
      })
      .select("id")
      .single();

    if (playlistError || !playlist) return fail("Couldn't save the playlist.");

    const rollback = async (message: string) => {
      await supabase.from("playlists").delete().eq("id", playlist.id);
      fail(message);
    };

    // a song can appear twice in a playlist, but the tracks table stores it once
    const unique = [...new Map(draft.tracks.map((t) => [t.spotify_id, t])).values()];
    for (const part of chunk(unique, 500)) {
      const { error: trackError } = await supabase
        .from("tracks")
        .upsert(part, { onConflict: "spotify_id" });
      if (trackError) return rollback("Couldn't save the tracks.");
    }

    const links = draft.tracks.map((t, i) => ({
      playlist_id: playlist.id,
      position: i,
      track_id: t.spotify_id,
    }));
    for (const part of chunk(links, 500)) {
      const { error: linkError } = await supabase.from("playlist_tracks").insert(part);
      if (linkError) return rollback("Couldn't save the tracklist.");
    }

    router.push(`/playlist/${playlist.id}`);
  }

  /* Step 1: connect, then pick a playlist */
  if (!draft) {
    return (
      <div className="flex flex-col gap-10">
        <h3 className="font-display text-4xl italic font-light" style={display}>
          Your playlists
        </h3>

        {needsConnect ? (
          <div className="flex flex-col gap-6">
            <p className="text-lg text-mute">
              Connect Spotify so sundr can show the playlists you made.
            </p>
            <a href="/api/spotify/login" className={primary}>
              Connect Spotify →
            </a>
          </div>
        ) : playlists.length === 0 ? (
          <p className="text-lg text-mute">
            No playlists found. Make one on Spotify first, then refresh this page.
          </p>
        ) : (
          <div className="flex flex-col border-y border-white/10">
            {playlists.map((p) => (
              <button
                key={p.id}
                onClick={() => handlePick(p.id)}
                disabled={loading}
                className="flex items-center gap-5 border-b border-white/5 py-4 text-left last:border-0 hover:bg-white/5 disabled:opacity-60"
              >
                {p.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverUrl} alt="" className="size-14 shrink-0 object-cover" />
                ) : (
                  <div className="size-14 shrink-0 bg-white/10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg">{p.name}</p>
                  <p className={label}>
                    {pickingId === p.id
                      ? "Loading tracks…"
                      : p.trackCount !== null
                        ? `${p.trackCount} tracks`
                        : "Playlist"}
                  </p>
                </div>
                <span className={label}>→</span>
              </button>
            ))}
          </div>
        )}

        {error && <p className={errorText}>{error}</p>}
      </div>
    );
  }

  /* Step 2: name + describe */
  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-baseline justify-between">
        <h3 className="font-display text-4xl italic font-light" style={display}>
          Make it yours
        </h3>
        <button onClick={() => setDraft(null)} className={label}>
          ← Different playlist
        </button>
      </div>

      <div className="flex items-center gap-5">
        {draft.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={draft.coverUrl} alt="" className="size-24 object-cover" />
        )}
        <p className={label}>{draft.tracks.length} tracks loaded</p>
      </div>

      <div>
        <label htmlFor="title" className={label}>
          Title
        </label>
        <input
          id="title"
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
          className={field}
        />
      </div>

      <div>
        <label htmlFor="description" className={label}>
          Description
        </label>
        <textarea
          id="description"
          value={description}
          maxLength={500}
          rows={3}
          onChange={(e) => setDescription(e.target.value)}
          className={`${field} resize-none`}
        />
      </div>

      <div className="max-h-96 overflow-y-auto border-y border-white/10">
        {draft.tracks.map((t, i) => (
          <div
            key={`${t.spotify_id}-${i}`}
            className="flex items-center justify-between gap-4 border-b border-white/5 py-3 last:border-0"
          >
            <div className="min-w-0">
              <p className="truncate">{t.name}</p>
              <p className={`${label} truncate`}>{t.artists.join(", ")}</p>
            </div>
            <span className={label}>{duration(t.duration_ms)}</span>
          </div>
        ))}
      </div>

      {error && <p className={errorText}>{error}</p>}

      <button onClick={handleSave} disabled={saving || !title.trim()} className={primary}>
        {saving ? "Saving…" : "Create playlist →"}
      </button>
    </div>
  );
}