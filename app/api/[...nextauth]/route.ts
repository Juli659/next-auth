import NextAuth from "next-auth";
import User from "@/models/user";
import connectToDatabase from "@/lib/mongodb";
import bcrypt from "bcryptjs";
import CredentialsProvider from "next-auth/providers/credentials";
import Github from "next-auth/providers/github";
import { NextRequest, NextResponse } from "next/server";
import { getToken, encode } from "next-auth/jwt";

const secret = process.env.NEXTAUTH_SECRET!;

const handler = NextAuth({
  session: { strategy: "jwt" },
  providers: [
    Github({
      clientId: process.env.GITHUB_ID as string,
      clientSecret: process.env.GITHUB_SECRET as string,
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        try {
          await connectToDatabase();
          const user = await User.findOne({ email: credentials?.email });
          const ok = user && (await bcrypt.compare(String(credentials?.password ?? ""), String(user.password ?? "")));
          return ok ? { id: user._id.toString(), name: user.name, email: user.email, image: user.image } : null;
        } catch {
          return null;
        }
      },
    }),
  ],
});

const ghAuthUrl = (req: NextRequest) => {
  if (!process.env.GITHUB_ID) return null;
  const u = new URL("https://github.com/login/oauth/authorize");
  u.searchParams.set("client_id", process.env.GITHUB_ID);
  u.searchParams.set("redirect_uri", `${req.nextUrl.origin}/api/auth/callback/github`);
  u.searchParams.set("scope", "read:user user:email");
  return u.toString();
};

async function sessionRes(u: { id: string; name?: string | null; email?: string | null; image?: string | null }, redirectUrl?: string) {
  const token = await encode({
    token: { sub: u.id, id: u.id, name: u.name ?? u.email, email: u.email ?? null, picture: u.image ?? null },
    secret,
  });
  const res = redirectUrl ? NextResponse.redirect(redirectUrl) : NextResponse.json({ url: "/" });
  res.cookies.set("next-auth.session-token", token, { httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}

export async function GET(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  if (pathname.endsWith("/session")) {
    const token = await getToken({ req, secret }).catch(() => null);
    if (!token) return NextResponse.json({});
    return NextResponse.json({
      user: { name: token.name ?? null, email: token.email ?? null, image: token.picture ?? null },
      expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
  }
  if (pathname.endsWith("/csrf")) return NextResponse.json({ csrfToken: "nextauth-credentials" });
  if (pathname.endsWith("/providers")) {
    return NextResponse.json({
      github: { id: "github", name: "GitHub", type: "oauth" },
      credentials: { id: "credentials", name: "Credentials", type: "credentials" },
    });
  }
  if (pathname.endsWith("/signin/github")) {
    const url = ghAuthUrl(req);
    return NextResponse.redirect(url || new URL("/sign-in?error=MissingGithubId", req.url));
  }
  if (pathname.endsWith("/callback/github")) {
    const code = searchParams.get("code");
    if (!code) return NextResponse.redirect(new URL("/sign-in?error=OAuthCallback", req.url));
    try {
      const { access_token } = await (
        await fetch("https://github.com/login/oauth/access_token", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ client_id: process.env.GITHUB_ID, client_secret: process.env.GITHUB_SECRET, code }),
        })
      ).json();
      if (!access_token) return NextResponse.redirect(new URL("/sign-in?error=OAuthToken", req.url));

      const headers = { Authorization: `Bearer ${access_token}` };
      const profile = await (await fetch("https://api.github.com/user", { headers })).json();
      let email = profile.email as string | null;
      if (!email) {
        const emails = await (await fetch("https://api.github.com/user/emails", { headers })).json().catch(() => []);
        email = Array.isArray(emails) ? (emails.find((e: any) => e.primary && e.verified) || emails[0])?.email ?? null : null;
      }

      await connectToDatabase();
      let dbUser = email ? await User.findOne({ email }) : null;
      if (!dbUser) {
        dbUser = await User.create({
          name: profile.name || profile.login || "GitHub User",
          email: email || `${profile.login}@github.local`,
          image: profile.avatar_url || null,
        });
      }
      return await sessionRes(
        { id: dbUser._id.toString(), name: dbUser.name, email: dbUser.email, image: dbUser.image },
        new URL("/", req.url).toString()
      );
    } catch {
      return NextResponse.redirect(new URL("/sign-in?error=OAuthSignin", req.url));
    }
  }
  return NextResponse.json({});
}

export async function POST(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.endsWith("/signin/github")) {
    return NextResponse.json({ url: ghAuthUrl(req) || "/sign-in?error=MissingGithubId" });
  }
  if (pathname.endsWith("/signout")) {
    const res = NextResponse.json({ url: "/" });
    res.cookies.delete("next-auth.session-token");
    res.cookies.delete("__Secure-next-auth.session-token");
    return res;
  }
  if (pathname.includes("/callback/credentials") || pathname.endsWith("/signin")) {
    try {
      const body = req.headers.get("content-type")?.includes("application/json")
        ? await req.json()
        : Object.fromEntries(await req.formData());
      await connectToDatabase();
      const user = await User.findOne({ email: body.email });
      const ok = user && (await bcrypt.compare(String(body.password ?? ""), String(user.password ?? "")));
      if (!ok) return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
      return await sessionRes({ id: user._id.toString(), name: user.name ?? user.email, email: user.email, image: user.image ?? null });
    } catch {
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true });
}