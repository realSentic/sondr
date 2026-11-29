import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const saved = req.cookies.get("spotify_state")?.value;

  const back = (query = "") => new URL(`/create${query}`, req.url);

  if (!code || !state || state !== saved) {
    return NextResponse.redirect(back("?spotify=failed"));
  }

  const basic = Buffer.from(
    `${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: process.env.SPOTIFY_REDIRECT_URI!,
    }),
    cache: "no-store",
  });

  if (!tokenRes.ok) return NextResponse.redirect(back("?spotify=failed"));
  const token = await tokenRes.json();

  const res = NextResponse.redirect(back());
  res.cookies.set("spotify_token", token.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: token.expires_in ?? 3600,
    path: "/",
  });
  res.cookies.delete("spotify_state");
  return res;
}