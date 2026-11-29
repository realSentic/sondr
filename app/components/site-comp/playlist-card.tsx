"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/app/lib/supabase";

type Tint = { bg: string; fg: string };

function pickColor(img: HTMLImageElement): Tint | null {
  const size = 24;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size); 

  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 200) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bucket = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.n += 1;
    buckets.set(key, bucket);
  }

  let best: { r: number; g: number; b: number } | null = null;
  let bestScore = -1;
  let fallback: { r: number; g: number; b: number } | null = null;
  let fallbackCount = -1;

  for (const bucket of buckets.values()) {
    const r = bucket.r / bucket.n;
    const g = bucket.g / bucket.n;
    const b = bucket.b / bucket.n;
    const max = Math.max(r, g, b) / 255;
    const min = Math.min(r, g, b) / 255;
    const lightness = (max + min) / 2;
    const saturation =
      max === min ? 0 : (max - min) / (1 - Math.abs(2 * lightness - 1));

    if (bucket.n > fallbackCount) {
      fallback = { r, g, b };
      fallbackCount = bucket.n;
    }
    if (lightness < 0.12 || lightness > 0.92) continue;

    const score = bucket.n * (0.25 + saturation);
    if (score > bestScore) {
      best = { r, g, b };
      bestScore = score;
    }
  }

  const c = best ?? fallback;
  if (!c) return null;

  const luminance = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
  return {
    bg: `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`,
    fg: luminance > 0.6 ? "#121110" : "#ffffff",
  };
}

export default function PlaylistCard({
  id,
  title,
  coverUrl,
  subtitle,
  description,
  boldTitle = false,
}: {
  id: string;
  title: string;
  coverUrl: string | null;
  subtitle: string;
  description?: string | null;
  boldTitle?: boolean;
}) {
  const [tint, setTint] = useState<Tint | null>(null);

  useEffect(() => {
    if (!coverUrl) return;
    let cancelled = false;

   
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const result = pickColor(img);
        if (!cancelled && result) setTint(result);
      } catch {
    
      }
    };
    img.src = coverUrl;

    return () => {
      cancelled = true;
    };
  }, [coverUrl]);


  function logClick() {
    supabase
      .from("playlist_events")
      .insert({ playlist_id: id, type: "click" })
      .then(() => {
       
      });
  }

  const onTint = tint ? "group-hover:text-[var(--card-fg)]" : "";

  return (
    <Link
      href={`/playlist/${id}`}
      onClick={logClick}
      style={
        tint
          ? ({ "--card-bg": tint.bg, "--card-fg": tint.fg } as React.CSSProperties)
          : undefined
      }
      className={`group relative block p-3 transition duration-300 ease-out hover:z-10 hover:scale-[1.04] motion-reduce:transition-none motion-reduce:hover:scale-100 ${
        tint ? "hover:bg-(--card-bg)" : "hover:bg-white/5"
      }`}
    >
      {coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt="" className="aspect-square w-full object-cover" />
      ) : (
        <div className="aspect-square w-full bg-white/10" />
      )}

      <p
        className={`mt-3 truncate transition-colors duration-300 ${
          boldTitle ? "text-xl font-bold" : ""
        } ${onTint}`}
      >
        {title}
      </p>

      {description && (
        <p
          className={`mt-1 line-clamp-2 text-sm text-mute transition-colors duration-300 ${onTint} ${
            tint ? "group-hover:opacity-70" : ""
          }`}
        >
          {description}
        </p>
      )}

      <p
        className={`truncate text-sm text-mute transition-colors duration-300 ${
          description ? "mt-2" : ""
        } ${onTint} ${tint ? "group-hover:opacity-70" : ""}`}
      >
        {subtitle}
      </p>
    </Link>
  );
}