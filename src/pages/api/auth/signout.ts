import type { APIRoute } from "astro";

export const GET: APIRoute = async ({ cookies, redirect }) => {
  cookies.delete("session", { path: "/" });
  return redirect("/");
};

export const POST: APIRoute = async ({ cookies, redirect }) => {
  cookies.delete("session", { path: "/" });
  return redirect("/");
};
