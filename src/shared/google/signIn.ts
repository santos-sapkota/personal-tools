import { GOOGLE_CLIENT_ID } from './clientId';

/*
 * Signing in goes to Google's own page and back. Google then adds a pass to the end of our address.
 * The pass works for about an hour and is kept in memory only, never saved.
 *
 * This is Google's "OAuth 2.0 for client-side web apps". Google prefers its pop-up library, but
 * pop-ups are unreliable in an app installed on an iPhone, and the library would load Google's code
 * into the page that shows the records.
 * https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow
 */

/** Only lets the app see files it made itself, not the rest of the person's Drive. */
const PERMISSION = 'https://www.googleapis.com/auth/drive.file';
const SIGN_IN_PAGE = 'https://accounts.google.com/o/oauth2/v2/auth';
const STARTED = 'personal-tools-sign-in';
/** Where to go when we can't tell where a sign-in began. It has to be a tool, to show the message. */
const USUAL_PLACE = '#/money/home';
const ONE_HOUR = 60 * 60 * 1000;

let pass: { token: string; endsAt: number } | null = null;
let result: SignInResult | null = null;

/** Whether the person just came back from Google, and what went wrong if anything did. */
export type SignInResult = { ok: true } | { ok: false; message: string };

export const currentPass = (): string | null =>
  pass && pass.endsAt > Date.now() ? pass.token : null;
export const forgetPass = () => {
  pass = null;
};

/** Leaves for Google's page. The app opens again at the same screen afterwards. */
export function startSignIn(email?: string) {
  const state = crypto.randomUUID();
  localStorage.setItem(
    STARTED,
    JSON.stringify({ state, returnTo: location.hash, startedAt: Date.now() }),
  );
  const question = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: location.origin + import.meta.env.BASE_URL,
    response_type: 'token',
    scope: PERMISSION,
    state,
  });
  if (email) question.set('login_hint', email);
  location.assign(`${SIGN_IN_PAGE}?${question}`);
}

/** Call once, before anything is shown. Takes Google's answer out of the address. */
export function finishSignIn() {
  const answer = readAnswer();
  if (!answer) return;
  const started = readStarted();
  localStorage.removeItem(STARTED);

  // The state proves that this answer belongs to a sign-in that began here.
  const isOurs = started !== null && answer.get('state') === started.state;
  const returnTo = isOurs && started.returnTo.startsWith('#/') ? started.returnTo : USUAL_PLACE;
  history.replaceState(null, '', location.pathname + returnTo);
  result = isOurs ? accept(answer) : failed('That sign-in didn’t finish here. Please sync again.');
}

/** Gives the result once, so it's only acted on once. */
export function takeSignInResult(): SignInResult | null {
  const taken = result;
  result = null;
  return taken;
}

function readAnswer(): URLSearchParams | null {
  const afterHash = new URLSearchParams(location.hash.slice(1));
  const afterQuestionMark = new URLSearchParams(location.search);
  const isAnswer = (part: URLSearchParams) => part.has('access_token') || part.has('error');
  return [afterHash, afterQuestionMark].find(isAnswer) ?? null;
}

function readStarted(): { state: string; returnTo: string } | null {
  try {
    const started = JSON.parse(localStorage.getItem(STARTED) ?? 'null');
    return started && Date.now() - started.startedAt < ONE_HOUR ? started : null;
  } catch {
    return null;
  }
}

function accept(answer: URLSearchParams): SignInResult {
  const error = answer.get('error');
  if (error === 'access_denied') return failed('Google sign-in was cancelled. Nothing changed.');
  if (error) return failed(`Google couldn’t sign you in (${error.slice(0, 60)}).`);
  if (!answer.get('scope')?.split(' ').includes(PERMISSION)) {
    return failed('Sync needs permission to keep its file in your Drive. Please sync again.');
  }
  const seconds = Number(answer.get('expires_in')) || 3600;
  // Stop using it a minute early, so it can't run out halfway through.
  pass = { token: answer.get('access_token')!, endsAt: Date.now() + (seconds - 60) * 1000 };
  return { ok: true };
}

const failed = (message: string): SignInResult => ({ ok: false, message });
