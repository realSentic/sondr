"use server";

import { cookies } from "next/headers";
import { fetchOwnPlaylist, type FetchResult } from "@/app/lib/spotify";

export async function loadPlaylist(id: string): Promise<FetchResult> {
  if (!/^[A-Za-z0-9]{22}$/.test(id)) {
    return { ok: false, error: "failed", message: "Invalid playlist." };
  }

  const token = (await cookies()).get("spotify_token")?.value;
  if (!token) {
    return {
      ok: false,
      error: "not-connected",
      message: "Connect your Spotify account first.",
    };
  }

  return fetchOwnPlaylist(token, id);
}