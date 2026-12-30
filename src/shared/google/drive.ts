/* Reads and writes one file in the person's Google Drive. */

const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const ABOUT = 'https://www.googleapis.com/drive/v3/about';

/** A problem with Drive, in words the person can act on. */
export class DriveError extends Error {
  readonly needsSignIn: boolean;
  constructor(message: string, needsSignIn = false) {
    super(message);
    this.needsSignIn = needsSignIn;
  }
}

/**
 * Finds the file that belongs to a tool, even if the person renamed or moved it.
 * If there are ever two, every device picks the older one.
 */
export async function findFile(pass: string, tool: string): Promise<string | null> {
  const question = new URLSearchParams({
    q: `appProperties has { key='tool' and value='${tool}' } and trashed = false`,
    orderBy: 'createdTime',
    fields: 'files(id)',
  });
  const answer = await ask(pass, `${FILES}?${question}`);
  const { files } = (await answer.json()) as { files: { id: string }[] };
  return files[0]?.id ?? null;
}

export async function readFile(pass: string, id: string): Promise<string> {
  const answer = await ask(pass, `${FILES}/${encodeURIComponent(id)}?alt=media`);
  return answer.text();
}

export async function createFile(pass: string, tool: string, name: string, text: string) {
  const details = { name, mimeType: 'application/json', appProperties: { tool } };
  const edge = `edge-${crypto.randomUUID()}`;
  const body = [
    `--${edge}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(details)}`,
    `--${edge}\r\nContent-Type: application/json\r\n\r\n${text}`,
    `--${edge}--`,
  ].join('\r\n');
  await ask(pass, `${UPLOAD}?uploadType=multipart&fields=id`, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${edge}` },
    body,
  });
}

/** Drive keeps the earlier versions of the file for a while. */
export async function updateFile(pass: string, id: string, text: string) {
  await ask(pass, `${UPLOAD}/${encodeURIComponent(id)}?uploadType=media&fields=id`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: text,
  });
}

export async function readEmail(pass: string): Promise<string> {
  const answer = await ask(pass, `${ABOUT}?fields=user(emailAddress)`);
  return ((await answer.json()) as { user: { emailAddress: string } }).user.emailAddress;
}

async function ask(pass: string, address: string, options: RequestInit = {}): Promise<Response> {
  let answer: Response;
  try {
    answer = await fetch(address, {
      ...options,
      headers: { ...options.headers, Authorization: `Bearer ${pass}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new DriveError('Couldn’t reach Google Drive. Check your internet and sync again.');
  }
  if (!answer.ok) throw await explain(answer);
  return answer;
}

async function explain(answer: Response): Promise<DriveError> {
  const text = await answer.text().catch(() => '');
  if (answer.status === 401) return new DriveError('Please sign in to Google again.', true);
  if (/accessNotConfigured|SERVICE_DISABLED/.test(text)) {
    return new DriveError('Turn on the Google Drive API in your Google project, then sync again.');
  }
  if (/storageQuotaExceeded/.test(text)) {
    return new DriveError('Your Google Drive is full. Free some space, then sync again.');
  }
  return new DriveError(`Google Drive had a problem (${answer.status}). Try again in a minute.`);
}
