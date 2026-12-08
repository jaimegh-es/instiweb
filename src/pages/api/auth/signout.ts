import type { APIRoute } from "astro";

function safeNext(url: URL): string {
  const next = url.searchParams.get("next") || "/login";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/login";
}

export const GET: APIRoute = async ({ cookies, redirect, request }) => {
  cookies.delete("session", { path: "/" });
  return redirect(safeNext(new URL(request.url)));
};

export const POST: APIRoute = async ({ cookies, redirect, request }) => {
  cookies.delete("session", { path: "/" });
  return redirect(safeNext(new URL(request.url)));
};
