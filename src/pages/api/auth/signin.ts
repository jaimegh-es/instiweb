import type { APIRoute } from "astro";
import { auth, db } from "../../../lib/firebase/server";
import { ADMIN_EMAIL } from "../../../lib/constants";
import { createAdminSessionToken, getAdminPassword, verifyAdminPassword } from "../../../lib/auth";

function safeRelativePath(value: string, fallback: string): string {
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return fallback;
}

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const contentType = request.headers.get("content-type") || "";
  const url = new URL(request.url);
  const isHttps = url.protocol === "https:";

  if (!contentType.includes("application/json")) {
    let loginPath = "/m/login";
    let nextPath = "/m/dashboard/admin";
    try {
      const formData = await request.formData();
      const password = String(formData.get("password") || "");
      nextPath = safeRelativePath(String(formData.get("next") || ""), "/m/dashboard/admin");
      loginPath = safeRelativePath(String(formData.get("loginPath") || ""), "/m/login");

      if (!getAdminPassword()) {
        return redirect(`${loginPath}?error=unconfigured`);
      }

      if (!verifyAdminPassword(password)) {
        return redirect(`${loginPath}?error=invalid`);
      }

      const token = createAdminSessionToken();
      cookies.set("session", token, {
        path: "/",
        httpOnly: true,
        secure: isHttps,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
      });

      return redirect(nextPath);
    } catch (error) {
      console.error("Error in password signin:", error);
      return redirect(`${loginPath}?error=server`);
    }
  }

  try {
    const { idToken } = await request.json();
    if (!idToken) {
      return new Response("No token provided", { status: 401 });
    }

    const decodedToken = await auth.verifyIdToken(idToken);
    const { uid, email } = decodedToken;

    if (!email) {
      return new Response("Email required", { status: 400 });
    }

    const userRef = db.collection("users").doc(uid);
    const userDoc = await userRef.get();

    let role = "user";
    if (email === ADMIN_EMAIL) {
      role = "admin";
    }

    if (userDoc.exists) {
      const userData = userDoc.data();
      if (userData?.banned) {
        return new Response("User is banned", { status: 403 });
      }
      if (userData?.role !== role) {
        await userRef.update({ role });
      }
    } else {
      await userRef.set({
        email,
        role,
        banned: false,
        createdAt: new Date(),
      });
    }

    const expiresIn = 60 * 60 * 24 * 5 * 1000;
    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn });

    cookies.set("session", sessionCookie, {
      path: "/",
      httpOnly: true,
      secure: isHttps,
      sameSite: "strict",
      maxAge: expiresIn / 1000,
    });

    return new Response("Success", { status: 200 });
  } catch (error) {
    console.error(error);
    return new Response("Unauthorized", { status: 401 });
  }
};
