import { ApiRequest, ProxyMode } from '../types/api';

export function buildUrl(req: ApiRequest): string {
  let url = req.url.trim();
  if (!url) return '';

  const pairs: [string, string][] = req.params
    .filter((p) => p.enabled && p.key.trim().length > 0)
    .map((p) => [p.key.trim(), p.value]);

  if (
    req.auth.type === 'apikey' &&
    req.auth.apiKeyIn === 'query' &&
    req.auth.apiKeyName.trim()
  ) {
    pairs.push([req.auth.apiKeyName.trim(), req.auth.apiKeyValue]);
  }

  if (pairs.length > 0) {
    const qs = pairs
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
      .join('&');
    url += (url.includes('?') ? '&' : '?') + qs;
  }

  return url;
}

export function computeHeaders(req: ApiRequest): [string, string][] {
  let headers: [string, string][] = req.headers
    .filter((h) => h.enabled && h.key.trim().length > 0)
    .map((h) => [h.key.trim(), h.value]);

  const hasHeader = (name: string) =>
    headers.some(([k]) => k.toLowerCase() === name.toLowerCase());

  const contentTypeMap: Record<string, string> = {
    json: 'application/json',
    xml: 'text/xml; charset=utf-8',
    text: 'text/plain; charset=utf-8',
    urlencoded: 'application/x-www-form-urlencoded',
  };

  const inferred = contentTypeMap[req.bodyType];
  if (inferred && !hasHeader('content-type')) {
    headers.push(['Content-Type', inferred]);
  }

  if (req.bodyType === 'formdata') {
    headers = headers.filter(([k]) => k.toLowerCase() !== 'content-type');
  }

  if (req.auth.type === 'bearer' && req.auth.token.trim()) {
    headers.push(['Authorization', `Bearer ${req.auth.token.trim()}`]);
  } else if (req.auth.type === 'basic') {
    try {
      const encoded = btoa(
        unescape(encodeURIComponent(`${req.auth.username}:${req.auth.password}`))
      );
      headers.push(['Authorization', `Basic ${encoded}`]);
    } catch {
      // Skip malformed basic auth string
    }
  } else if (
    req.auth.type === 'apikey' &&
    req.auth.apiKeyIn === 'header' &&
    req.auth.apiKeyName.trim()
  ) {
    headers.push([req.auth.apiKeyName.trim(), req.auth.apiKeyValue]);
  }

  return headers;
}

export function buildBody(req: ApiRequest): BodyInit | undefined {
  if (req.method === 'GET' || req.method === 'HEAD' || req.bodyType === 'none') {
    return undefined;
  }

  if (req.bodyType === 'json' || req.bodyType === 'xml' || req.bodyType === 'text') {
    return req.body;
  }

  if (req.bodyType === 'urlencoded') {
    const params = new URLSearchParams();
    req.form
      .filter((f) => f.enabled && f.key.trim())
      .forEach((f) => params.append(f.key.trim(), f.value));
    return params.toString();
  }

  if (req.bodyType === 'formdata') {
    const fd = new FormData();
    req.form
      .filter((f) => f.enabled && f.key.trim())
      .forEach((f) => fd.append(f.key.trim(), f.value));
    return fd;
  }

  return undefined;
}

export function applyProxy(url: string, proxy: ProxyMode): string {
  const encoded = encodeURIComponent(url);
  switch (proxy) {
    case 'corsproxy':
      return `https://corsproxy.io/?url=${encoded}`;
    case 'allorigins':
      return `https://api.allorigins.win/raw?url=${encoded}`;
    case 'codetabs':
      return `https://api.codetabs.com/v1/proxy?quest=${encoded}`;
    default:
      return url;
  }
}

export function toCurl(req: ApiRequest): string {
  const quote = (s: string) => `'${String(s).replace(/'/g, "'\\''")}'`;
  const url = buildUrl(req);
  let cmd = `curl -X ${req.method} ${quote(url)}`;

  for (const [k, v] of computeHeaders(req)) {
    cmd += ` \\\n  -H ${quote(`${k}: ${v}`)}`;
  }

  const body = buildBody(req);
  if (body instanceof FormData) {
    req.form
      .filter((f) => f.enabled && f.key.trim())
      .forEach((f) => {
        cmd += ` \\\n  -F ${quote(`${f.key.trim()}=${f.value}`)}`;
      });
  } else if (typeof body === 'string' && body.length > 0) {
    cmd += ` \\\n  --data-raw ${quote(body)}`;
  }

  return cmd;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatXml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const cleaned = trimmed.replace(/>\s+</g, '><');
  const tokens = cleaned
    .replace(/\r?\n/g, '\u0000')
    .replace(/(>)(<)/g, '$1\n$2')
    .split('\n');

  let indent = 0;
  const lines: string[] = [];

  for (const raw of tokens) {
    const node = raw.replace(/\u0000/g, '\n').trim();
    if (!node) continue;

    if (/^<\//.test(node)) {
      indent = Math.max(0, indent - 1);
    }

    lines.push(`${'  '.repeat(indent)}${node}`);

    if (
      /^<[^!?/][^>]*[^/]>$/.test(node) &&
      !/^<([^>\s]+)[^>]*>.*<\/\1>$/.test(node)
    ) {
      indent += 1;
    }
  }

  return lines.join('\n');
}

export function tryFormatBody(text: string): { result: string; format: 'json' | 'xml' | 'none' } {
  const trimmed = text.trim();
  if (!trimmed) return { result: text, format: 'none' };

  try {
    return {
      result: JSON.stringify(JSON.parse(trimmed), null, 2),
      format: 'json',
    };
  } catch {
    if (trimmed.startsWith('<')) {
      return {
        result: formatXml(trimmed),
        format: 'xml',
      };
    }
  }

  return { result: text, format: 'none' };
}

export function minifyBody(text: string): { result: string; format: 'json' | 'xml' | 'none' } {
  const trimmed = text.trim();
  if (!trimmed) return { result: text, format: 'none' };

  try {
    return {
      result: JSON.stringify(JSON.parse(trimmed)),
      format: 'json',
    };
  } catch {
    if (trimmed.startsWith('<')) {
      return {
        result: trimmed.replace(/>\s+</g, '><'),
        format: 'xml',
      };
    }
  }

  return { result: text, format: 'none' };
}

export function methodColorClass(method: string, protocol?: string): string {
  if (protocol === 'soap') {
    return 'text-teal-600 dark:text-teal-400';
  }
  switch (method) {
    case 'GET':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'POST':
      return 'text-amber-600 dark:text-amber-400';
    case 'PUT':
      return 'text-sky-600 dark:text-sky-400';
    case 'PATCH':
      return 'text-violet-600 dark:text-violet-400';
    case 'DELETE':
      return 'text-rose-600 dark:text-rose-400';
    default:
      return 'text-neutral-500 dark:text-neutral-400';
  }
}

export function statusColorClass(status: number): string {
  if (status === 0) return 'text-rose-600 dark:text-rose-400';
  if (status < 300) return 'text-emerald-600 dark:text-emerald-400';
  if (status < 400) return 'text-sky-600 dark:text-sky-400';
  if (status < 500) return 'text-amber-600 dark:text-amber-400';
  return 'text-rose-600 dark:text-rose-400';
}
