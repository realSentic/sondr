"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/app/lib/supabase";

const display = { fontVariationSettings: '"opsz" 144, "SOFT" 0, "WONK" 1' };

export type CommentItem = {
  id: string;
  user_id: string;
  body: string;
  created_at: string;
  username: string | null;
  display: string | null;
};

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC", // keeps server and browser output identical
  });
}

/* ---------- Heart ---------- */

export function LikeButton({
  playlistId,
  initialCount,
}: {
  playlistId: string;
  initialCount: number;
}) {
  const router = useRouter();
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      setUserId(user.id);

      const { data } = await supabase
        .from("playlist_likes")
        .select("user_id")
        .eq("playlist_id", playlistId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!cancelled) setLiked(Boolean(data));
    })();
    return () => {
      cancelled = true;
    };
  }, [playlistId]);

  async function toggle() {
    if (!userId) {
      router.push("/signin");
      return;
    }
    if (busy) return;
    setBusy(true);

    const wasLiked = liked;
    setLiked(!wasLiked); // update the screen right away
    setCount((c) => c + (wasLiked ? -1 : 1));

    const { error } = wasLiked
      ? await supabase
          .from("playlist_likes")
          .delete()
          .eq("playlist_id", playlistId)
          .eq("user_id", userId)
      : await supabase
          .from("playlist_likes")
          .insert({ playlist_id: playlistId, user_id: userId });

    if (error) {
      console.error(error);
      setLiked(wasLiked); // undo if it failed
      setCount((c) => c + (wasLiked ? 1 : -1));
    }
    setBusy(false);
  }

  return (
    <button
      onClick={toggle}
      aria-pressed={liked}
      aria-label={liked ? "Remove like" : "Like this playlist"}
      className={`inline-flex items-center gap-2 transition-colors ${
        liked ? "text-rose-400" : "text-mute hover:text-white"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6"
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      >
        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
      <span className="tabular-nums">{count}</span>
    </button>
  );
}

/* ---------- Comments ---------- */

export function Comments({
  playlistId,
  ownerId,
  initialComments,
}: {
  playlistId: string;
  ownerId: string;
  initialComments: CommentItem[];
}) {
  const [comments, setComments] = useState(initialComments);
  const [text, setText] = useState("");
  // undefined = still checking, null = logged out
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!cancelled) setUserId(user?.id ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || posting || !userId) return;

    setPosting(true);
    setError(null);

    const { data: comment, error: insertError } = await supabase
      .from("playlist_comments")
      .insert({ playlist_id: playlistId, user_id: userId, body })
      .select("id, user_id, body, created_at")
      .single();

    if (insertError || !comment) {
      console.error(insertError);
      setError("Couldn't post your comment. Try again.");
      setPosting(false);
      return;
    }

    const { data: me } = await supabase
      .from("public_profiles")
      .select("username, user_display")
      .eq("id", userId)
      .maybeSingle();

    setComments((list) => [
      {
        ...comment,
        username: me?.username ?? null,
        display: me?.user_display ?? null,
      },
      ...list,
    ]);
    setText("");
    setPosting(false);
  }

  async function remove(id: string) {
    const previous = comments;
    setComments((list) => list.filter((c) => c.id !== id));

    const { error: deleteError } = await supabase
      .from("playlist_comments")
      .delete()
      .eq("id", id);

    if (deleteError) {
      console.error(deleteError);
      setComments(previous);
      setError("Couldn't delete that comment.");
    }
  }

  return (
    <aside className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-8rem)] lg:self-start lg:border-l lg:border-white/10 lg:pl-10">
      <h2 className="font-display text-3xl italic font-light" style={display}>
        {comments.length} {comments.length === 1 ? "comment" : "comments"}
      </h2>

      {userId === undefined ? null : userId ? (
        <form onSubmit={post}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Write a comment"
            aria-label="Write a comment"
            className="w-full resize-none border-b border-white/15 bg-transparent pb-3 outline-none placeholder:text-mute focus:border-white/50"
          />
          <div className="mt-3 flex items-center justify-between">
            <span className="text-sm text-mute">
              {text.length > 400 ? `${text.length}/500` : ""}
            </span>
            <button
              type="submit"
              disabled={posting || !text.trim()}
              className="bg-[#e8e4d9] px-4 py-2 text-sm font-medium text-[#121110] disabled:opacity-40"
            >
              {posting ? "Posting…" : "Post"}
            </button>
          </div>
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        </form>
      ) : (
        <p className="text-mute">
          <Link
            href="/signin"
            className="text-white underline underline-offset-4"
          >
            Log in
          </Link>{" "}
          to leave a comment.
        </p>
      )}

      <ul className="-mt-2 flex-1 overflow-y-auto pr-1 [color-scheme:dark]">
        {comments.length === 0 ? (
          <li className="py-4 text-mute">Nothing here yet. Start the conversation.</li>
        ) : (
          comments.map((c) => (
            <li key={c.id} className="py-4">
              <div className="flex items-baseline justify-between gap-3">
                {c.username ? (
                  <Link
                    href={`/u/${encodeURIComponent(c.username)}/profile`}
                    className="min-w-0 truncate font-medium hover:underline"
                  >
                    {c.display ?? c.username}
                  </Link>
                ) : (
                  <span className="font-medium">Someone</span>
                )}
                <span className="shrink-0 text-sm text-mute">
                  {shortDate(c.created_at)}
                </span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words text-white/80">
                {c.body}
              </p>
              {(c.user_id === userId || ownerId === userId) && (
                <button
                  onClick={() => remove(c.id)}
                  className="mt-2 text-sm text-mute hover:text-white"
                >
                  Delete
                </button>
              )}
            </li>
          ))
        )}
      </ul>
    </aside>
  );
}