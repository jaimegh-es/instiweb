import type { APIRoute } from "astro";
import { auth, db } from "../../../lib/firebase/server";
import { ADMIN_EMAIL } from "../../../lib/constants";
import { createAdminSessionToken, getAdminPassword, verifyAdminPassword } from "../../../lib/auth";

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
  const contentType = request.headers.get("content-type") || "";
  const url = new URL(request.url);
  const isHttps = url.protocol === "https:";

  // Standard HTML form login with ADMIN_PASSWORD (Nokia E51 / zero-JS compatible)
  if (!contentType.includes("application/json")) {
    try {
      const formData = await request.formData();
      const password = String(formData.get("password") || "");

      if (!getAdminPassword()) {
        return redirect("/login?error=unconfigured");
      }

      if (!verifyAdminPassword(password)) {
        return redirect("/login?error=invalid");
      }

      const token = createAdminSessionToken();
      cookies.set("session", token, {
        path: "/",
        httpOnly: true,
        secure: isHttps,
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 7,
      });

      return redirect("/dashboard/admin");
    } catch (error) {
      console.error("Error in password signin:", error);
      return redirect("/login?error=server");
    }
  }

  // Legacy JSON idToken login (Firebase Auth)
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
      sameSite: "lax",
      maxAge: expiresIn / 1000,
    });

    return new Response("Success", { status: 200 });
  } catch (error) {
    console.error(error);
    return new Response("Unauthorized", { status: 401 });
  }
};
