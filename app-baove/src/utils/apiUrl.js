const TUNNEL_HOST_RE = /\.(exp\.direct|ngrok(?:-free)?\.app|ngrok\.io|loca\.lt|trycloudflare\.com)$/i;

export function extractHostFromScriptUrl(scriptURL) {
  if (!scriptURL || typeof scriptURL !== 'string') return null;
  const trimmed = scriptURL.trim();
  const match = trimmed.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/(\[[^\]]+\]|[^/:?#]+)/);
  return match ? match[1] : null;
}

export function resolveApiUrl({
  envUrl,
  platformOS = 'web',
  scriptURL = '',
  webHostname = '',
  apiPort = 4000,
} = {}) {
  const cleanedEnv = typeof envUrl === 'string' ? envUrl.trim() : '';
  if (cleanedEnv && cleanedEnv.toLowerCase() !== 'auto') {
    return cleanedEnv.replace(/\/+$/, '');
  }

  if (platformOS === 'web') {
    const host = (typeof webHostname === 'string' && webHostname.trim()) || 'localhost';
    return `http://${host}:${apiPort}/api/v1`;
  }

  const metroHost = extractHostFromScriptUrl(scriptURL);
  const isLoopback = !metroHost || metroHost === 'localhost' || metroHost === '127.0.0.1' || metroHost === '[::1]';
  const isTunnel = Boolean(metroHost && TUNNEL_HOST_RE.test(metroHost));

  if (metroHost && !isLoopback && !isTunnel) {
    return `http://${metroHost}:${apiPort}/api/v1`;
  }

  if (platformOS === 'android') {
    return `http://10.0.2.2:${apiPort}/api/v1`;
  }

  return `http://localhost:${apiPort}/api/v1`;
}
