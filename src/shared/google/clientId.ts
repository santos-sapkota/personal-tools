/**
 * Tells Google which app is asking. It comes from the owner's Google Cloud project and is meant to
 * be public: Google only accepts it from this app's own address. Sync stays hidden while it's empty.
 * The browser tests use a made-up one instead.
 */
export const GOOGLE_CLIENT_ID: string =
  import.meta.env.VITE_GOOGLE_CLIENT_ID ??
  '880254946833-n9j4ea9t59hi6e3rie6c1u1e2kl439r7.apps.googleusercontent.com';
