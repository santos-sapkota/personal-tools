/**
 * Tells Google which app is asking. It comes from the owner's Google Cloud project and is meant to
 * be public: Google only accepts it from this app's own address. Sync stays hidden while it's empty.
 */
export const GOOGLE_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
