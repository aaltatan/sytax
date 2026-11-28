import { createWarden } from "@abdullahaltatan/warden-js";

const issuer = import.meta.env.VITE_WARDEN_ISSUER;

const clientId = import.meta.env.VITE_WARDEN_CLIENT_ID;

if (!issuer || !clientId) {
  throw new Error("Set VITE_WARDEN_ISSUER and VITE_WARDEN_CLIENT_ID (see .env.example)");
}

// Redirect to the site root, not /callback: a static host has no rewrite for other paths.
export const warden = createWarden({
  issuer,
  clientId,
  redirectUri: `${location.origin}/`,
  postLogoutRedirectUri: `${location.origin}/`,
});

// Stored tokens outlive a sign-out done on warden itself; /me answers 401 once the session is gone.
export const checkSession = async () => {
  await warden.ready;

  if (!warden.user) {
    return;
  }

  try {
    await warden.fetchMe();
  } catch (error) {
    // Only a 401 means signed out: offline or a server hiccup keeps the user in.
    if (error instanceof Error && error.message.endsWith(" 401")) {
      // Our only sessionStorage use is warden's tokens; drop them and sign in again.
      sessionStorage.clear();

      await warden.signIn({ returnTo: location.pathname + location.search + location.hash });
    }
  }
};

export const isCallback = (search: string) => {
  const params = new URLSearchParams(search);

  // an error (e.g. invalid_scope) must reach handleCallback too, or RequireAuth would sign in
  // again, get the same error back and reload forever
  return params.has("state") && (params.has("code") || params.has("error"));
};
