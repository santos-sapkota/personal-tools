/* Stands in for Google's sign-in page and Drive, sharing one Drive between all the devices. */

const PERMISSION = 'https://www.googleapis.com/auth/drive.file';

export function fakeGoogle(appAddress) {
  const google = {
    files: [],
    refuseNext: false,
    failNextUpload: false,
    lastEmail: null,
    passes: new Set(),
    endPasses: () => google.passes.clear(),
    connect: async (context) => {
      await context.route('https://accounts.google.com/**', signIn);
      await context.route('https://www.googleapis.com/**', drive);
    },
  };
  return google;

  function signIn(route) {
    const asked = new URL(route.request().url()).searchParams;
    google.lastEmail = asked.get('login_hint');
    const isRight =
      asked.get('client_id') === 'test-client' &&
      asked.get('redirect_uri') === appAddress &&
      asked.get('response_type') === 'token' &&
      asked.get('scope') === PERMISSION;
    if (!isRight) return route.fulfill({ status: 400, body: 'redirect_uri_mismatch' });

    const answer = new URLSearchParams({ state: asked.get('state') });
    if (google.refuseNext) {
      google.refuseNext = false;
      answer.set('error', 'access_denied');
    } else {
      const pass = `pass-${Math.random()}`;
      google.passes.add(pass);
      answer.set('access_token', pass);
      answer.set('expires_in', '3599');
      answer.set('scope', PERMISSION);
    }
    // A page rather than a redirect, because the browser tests can't redirect to a "#" address.
    const back = JSON.stringify(`${appAddress}#${answer}`);
    return route.fulfill({
      contentType: 'text/html',
      body: `<script>location.replace(${back})</script>`,
    });
  }

  function drive(route) {
    const request = route.request();
    const headers = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'authorization, content-type',
      'Access-Control-Allow-Methods': 'GET, POST, PATCH',
    };
    const reply = (status, body = '') =>
      route.fulfill({
        status,
        headers,
        contentType: 'application/json',
        body: typeof body === 'string' ? body : JSON.stringify(body),
      });

    if (request.method() === 'OPTIONS') return reply(204);
    const pass = request.headers().authorization?.replace('Bearer ', '');
    if (!google.passes.has(pass)) return reply(401);

    const { pathname, searchParams } = new URL(request.url());
    const id = pathname.match(/\/files\/(.+)$/)?.[1];
    if (pathname.endsWith('/about'))
      return reply(200, { user: { emailAddress: 'me@example.com' } });
    if (request.method() === 'GET' && !id) {
      const tool = searchParams.get('q').match(/value='([\w-]+)'/)[1];
      const files = google.files.filter((file) => file.tool === tool);
      return reply(200, { files: files.map((file) => ({ id: file.id })) });
    }
    if (request.method() === 'GET') return reply(200, google.files.find((f) => f.id === id).text);

    if (google.failNextUpload) {
      google.failNextUpload = false;
      return reply(503);
    }
    if (request.method() === 'PATCH') {
      google.files.find((file) => file.id === id).text = request.postData();
      return reply(200, { id });
    }
    const edge = request.headers()['content-type'].match(/boundary=(.+)$/)[1];
    const [details, text] = request
      .postData()
      .split(`--${edge}`)
      .slice(1, 3)
      .map((part) => part.split('\r\n\r\n').slice(1).join('\r\n\r\n').trim());
    const file = {
      id: `file-${google.files.length + 1}`,
      tool: JSON.parse(details).appProperties.tool,
      text,
    };
    google.files.push(file);
    return reply(200, { id: file.id });
  }
}
