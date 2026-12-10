export default async function handler(req, res) {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH = 'main', APP_PIN } = process.env;

  if (APP_PIN && req.headers['x-app-pin'] !== APP_PIN) {
    return res.status(401).json({ error: 'Invalid PIN' });
  }

  const filePath = 'data/state.json';
  const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`;
  const headers = {
    Authorization: `Bearer ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'mandalart-tracker'
  };

  if (req.method === 'GET') {
    const r = await fetch(`${apiUrl}?ref=${GITHUB_BRANCH}`, { headers });
    if (r.status === 404) return res.status(200).json({});
    if (!r.ok) return res.status(r.status).json({ error: 'GitHub read failed' });
    const data = await r.json();
    const decoded = Buffer.from(data.content, 'base64').toString('utf8');
    return res.status(200).json(JSON.parse(decoded));
  }

  if (req.method === 'POST') {
    let sha;
    const check = await fetch(`${apiUrl}?ref=${GITHUB_BRANCH}`, { headers });
    if (check.ok) {
      const existing = await check.json();
      sha = existing.sha;
    }

    const content = Buffer.from(JSON.stringify(req.body, null, 2), 'utf8').toString('base64');
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `chore: sync mandalart state (${new Date().toISOString()})`,
        content,
        branch: GITHUB_BRANCH,
        ...(sha ? { sha } : {})
      })
    });

    if (!putRes.ok) return res.status(putRes.status).json({ error: 'GitHub write failed' });
    return res.status(200).json({ ok: true });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

