import jwt from "jsonwebtoken";
import { db } from "../models/db.js";
import { createToken } from "../api/jwt-utils.js";

const githubHeaders = {
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "Placemark",
};

function createState() {
  return jwt.sign({ provider: "github" }, process.env.cookie_password, { expiresIn: "10m" });
}

function validState(state) {
  try {
    const payload = jwt.verify(state, process.env.cookie_password);
    return payload.provider === "github";
  } catch {
    return false;
  }
}

function failureRedirect() {
  const url = new URL("/login", process.env.FRONTEND_URL);
  url.searchParams.set("oauth", "failed");
  return url.toString();
}

export const githubController = {
  start: {
    auth: false,
    handler: function (request, h) {
      const url = new URL("https://github.com/login/oauth/authorize");

      url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID);
      url.searchParams.set("redirect_uri", process.env.GITHUB_REDIRECT_URI);
      url.searchParams.set("scope", "read:user user:email");
      url.searchParams.set("state", createState());

      return h.redirect(url.toString());
    },
  },

  callback: {
    auth: false,
    handler: async function (request, h) {
      const { code, state } = request.query;

      if (!code || !state || !validState(state)) {
        return h.redirect(failureRedirect());
      }

      try {
        const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            "User-Agent": "Placemark",
          },
          body: JSON.stringify({
            client_id: process.env.GITHUB_CLIENT_ID,
            client_secret: process.env.GITHUB_CLIENT_SECRET,
            code,
            redirect_uri: process.env.GITHUB_REDIRECT_URI,
          }),
        });

        const tokenData = await tokenResponse.json();

        if (!tokenResponse.ok || !tokenData.access_token) {
          return h.redirect(failureRedirect());
        }

        const profileResponse = await fetch("https://api.github.com/user", {
          headers: {
            ...githubHeaders,
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        });

        const githubUser = await profileResponse.json();

        const emailResponse = await fetch("https://api.github.com/user/emails", {
          headers: {
            ...githubHeaders,
            Authorization: `Bearer ${tokenData.access_token}`,
          },
        });

        const emails = await emailResponse.json();
        const primaryEmail = emails.find((email) => email.primary && email.verified);

        const email = primaryEmail?.email ?? githubUser.email ?? `${githubUser.login}@users.noreply.github.com`;

        let user = await db.userStore.getUserByGithubId(String(githubUser.id));

        if (!user) {
          const fullName = (githubUser.name || githubUser.login).trim().split(/\s+/);
          const firstName = fullName.shift();
          const lastName = fullName.join(" ") || githubUser.login;

          user = await db.userStore.addUser({
            firstName,
            lastName,
            email,
            githubId: String(githubUser.id),
          });
        }

        const token = createToken(user);
        const redirect = new URL("/oauth/callback", process.env.FRONTEND_URL);

        redirect.hash = new URLSearchParams({
          token,
          name: `${user.firstName} ${user.lastName}`,
          email: user.email,
          _id: String(user._id),
        }).toString();

        return h.redirect(redirect.toString());
      } catch (error) {
        console.log(error);
        return h.redirect(failureRedirect());
      }
    },
  },
};
