export interface Env {
  ALLOWED_ORIGINS?: string;
  LDRAW_LIBRARY_MIRROR?: string;
  REBRICKABLE_API_KEY?: string;
}

interface RebrickableSetData {
  set_num: string;
  name: string;
  year: number;
  theme_id: number;
  num_parts: number;
  set_img_url?: string;
}

interface RebrickablePartsData {
  results: Array<{
    part: { part_num: string; name: string };
    color: { id: number; name: string; rgb: string };
    quantity: number;
  }>;
}

interface OmrMatch {
  downloadUrl: string;
  fileName: string;
  title?: string;
}

const DEFAULT_LDRAW_MIRROR =
  'https://raw.githubusercontent.com/gkjohnson/ldraw-parts-library/master/complete/ldraw';
const OFFICIAL_LDRAW_FALLBACK = 'https://library.ldraw.org/library/official';
const REBRICKABLE_BASE = 'https://rebrickable.com/api/v3/lego';

const ALLOWED_OMR_HOSTS = new Set([
  'library.ldraw.org',
  'omr.ldraw.org',
  'www.ldraw.org',
]);

function normalizeCode(raw: string): string {
  return raw.trim().replace(/^#/, '').replace(/-\d+$/, '').toUpperCase();
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const allowed = (env.ALLOWED_ORIGINS || '*').trim();
  const origin = request.headers.get('Origin') || '*';
  let allowOrigin = '*';

  if (allowed !== '*') {
    const list = allowed.split(',').map((s) => s.trim());
    allowOrigin = list.includes(origin) ? origin : list[0] || '*';
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Rebrickable-Key',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(
  data: unknown,
  status: number,
  request: Request,
  env: Env,
  cacheControl = 'no-store'
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ...corsHeaders(request, env),
    },
  });
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/**
 * Searches the LDraw Official Model Repository (OMR) for a set code
 * and extracts the direct .mpd / .ldr download URL if available.
 */
async function lookupLDrawOMR(cleanCode: string): Promise<OmrMatch | null> {
  const searchUrls = [
    `https://library.ldraw.org/omr/sets?search=${encodeURIComponent(cleanCode)}`,
    `https://library.ldraw.org/omr/sets/${encodeURIComponent(`${cleanCode}-1`)}`,
  ];

  const escapedCode = cleanCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const directFileRegex = new RegExp(
    `href=["']([^"']*\\b${escapedCode}(?:-\\d+)?[^"']*\\.(?:mpd|ldr))["']`,
    'i'
  );
  const omrDownloadRegex = /href=["']([^"']*\/omr\/(?:download|models)\/[^"']+)["']/gi;
  const setPageRegex = new RegExp(
    `href=["']([^"']*\\/omr\\/sets\\/[^"']*\\b${escapedCode}(?:-\\d+)?[^"']*)["']`,
    'i'
  );

  for (const url of searchUrls) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'BrickVault3D-Worker/1.0 (+https://github.com/gabigtr123/brickvault-3d)',
          Accept: 'text/html,application/xhtml+xml,application/json',
        },
        cf: { cacheTtl: 86400, cacheEverything: true },
      });
      if (!res.ok) continue;

      const html = await res.text();

      // 1. Direct .mpd/.ldr link matching set code
      const directMatch = html.match(directFileRegex);
      if (directMatch?.[1]) {
        const resolved = new URL(decodeHtmlEntities(directMatch[1]), url).toString();
        const fileName = decodeURIComponent(resolved.split('/').pop() || `${cleanCode}-1.mpd`);
        return { downloadUrl: resolved, fileName };
      }

      // 2. If this is the set detail page, look for any OMR download endpoint
      if (url.includes(`/sets/${cleanCode}`)) {
        const dl = omrDownloadRegex.exec(html);
        if (dl?.[1]) {
          const resolved = new URL(decodeHtmlEntities(dl[1]), url).toString();
          return { downloadUrl: resolved, fileName: `${cleanCode}-1.mpd` };
        }
      }

      // 3. Follow first matching set detail page from search results
      const pageMatch = html.match(setPageRegex);
      if (pageMatch?.[1]) {
        const detailUrl = new URL(decodeHtmlEntities(pageMatch[1]), url).toString();
        const detailRes = await fetch(detailUrl, {
          headers: {
            'User-Agent': 'BrickVault3D-Worker/1.0 (+https://github.com/gabigtr123/brickvault-3d)',
          },
          cf: { cacheTtl: 86400, cacheEverything: true },
        });
        if (detailRes.ok) {
          const detailHtml = await detailRes.text();
          const detailDirect = detailHtml.match(directFileRegex);
          if (detailDirect?.[1]) {
            const resolved = new URL(decodeHtmlEntities(detailDirect[1]), detailUrl).toString();
            const fileName = decodeURIComponent(resolved.split('/').pop() || `${cleanCode}-1.mpd`);
            return { downloadUrl: resolved, fileName };
          }
          omrDownloadRegex.lastIndex = 0;
          const detailDl = omrDownloadRegex.exec(detailHtml);
          if (detailDl?.[1]) {
            const resolved = new URL(decodeHtmlEntities(detailDl[1]), detailUrl).toString();
            return { downloadUrl: resolved, fileName: `${cleanCode}-1.mpd` };
          }
        }
      }
    } catch {
      // Continue to fallback URL
    }
  }

  return null;
}

async function lookupRebrickable(
  setNum: string,
  apiKey: string
): Promise<{
  set: RebrickableSetData;
  parts: Array<{
    partNum: string;
    name: string;
    colorId: number;
    colorRgb: string;
    quantity: number;
  }>;
} | null> {
  if (!apiKey) return null;

  const headers = {
    Authorization: `key ${apiKey}`,
    Accept: 'application/json',
  };

  const setRes = await fetch(`${REBRICKABLE_BASE}/sets/${encodeURIComponent(setNum)}/`, {
    headers,
    cf: { cacheTtl: 604800, cacheEverything: true },
  });

  if (!setRes.ok) return null;
  const setData = (await setRes.json()) as RebrickableSetData;

  let parts: Array<{
    partNum: string;
    name: string;
    colorId: number;
    colorRgb: string;
    quantity: number;
  }> = [];

  try {
    const partsRes = await fetch(
      `${REBRICKABLE_BASE}/sets/${encodeURIComponent(setNum)}/parts/?page_size=100`,
      {
        headers,
        cf: { cacheTtl: 604800, cacheEverything: true },
      }
    );
    if (partsRes.ok) {
      const partsJson = (await partsRes.json()) as RebrickablePartsData;
      parts = (partsJson.results || []).map((r) => ({
        partNum: r.part.part_num,
        name: r.part.name,
        colorId: r.color.id,
        colorRgb: r.color.rgb,
        quantity: r.quantity,
      }));
    }
  } catch {
    // Parts are optional if endpoint temporarily fails
  }

  return { set: setData, parts };
}

/**
 * Proxies LDraw Parts Library files (LDConfig.ldr, parts/*.dat, p/*.dat)
 * with case-normalized paths and 30-day Cloudflare Edge Cache.
 */
async function handleLDrawPartsProxy(
  request: Request,
  env: Env,
  rawSubPath: string
): Promise<Response> {
  // Normalize Windows backslashes and prevent directory traversal
  const cleaned = decodeURIComponent(rawSubPath)
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');

  if (!cleaned || cleaned.includes('..')) {
    return new Response('Invalid LDraw path', {
      status: 400,
      headers: corsHeaders(request, env),
    });
  }

  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const mirrorBase = (env.LDRAW_LIBRARY_MIRROR || DEFAULT_LDRAW_MIRROR).replace(/\/+$/, '');
  const lowerCleaned = cleaned.toLowerCase();

  // Build ordered candidate URLs (exact case + lowercase on GitHub mirror & official LDraw library)
  const candidates = Array.from(
    new Set([
      `${mirrorBase}/${cleaned}`,
      `${mirrorBase}/${lowerCleaned}`,
      `${OFFICIAL_LDRAW_FALLBACK}/${cleaned}`,
      `${OFFICIAL_LDRAW_FALLBACK}/${lowerCleaned}`,
    ])
  );

  for (const targetUrl of candidates) {
    try {
      const upstream = await fetch(targetUrl, {
        headers: {
          'User-Agent': 'BrickVault3D-Worker/1.0',
        },
      });
      if (upstream.ok) {
        const body = await upstream.arrayBuffer();
        const response = new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=2592000, immutable',
            'X-LDraw-Upstream': targetUrl,
            ...corsHeaders(request, env),
          },
        });
        await cache.put(cacheKey, response.clone());
        return response;
      }
    } catch {
      // Try next mirror candidate
    }
  }

  return new Response(`LDraw part not found: ${cleaned}`, {
    status: 404,
    headers: {
      'Cache-Control': 'public, max-age=300',
      ...corsHeaders(request, env),
    },
  });
}

async function handleOmrDownloadProxy(
  request: Request,
  env: Env,
  targetUrlParam: string | null
): Promise<Response> {
  if (!targetUrlParam) {
    return jsonResponse({ error: 'Missing url parameter' }, 400, request, env);
  }

  let parsed: URL;
  try {
    parsed = new URL(targetUrlParam);
  } catch {
    return jsonResponse({ error: 'Invalid url parameter' }, 400, request, env);
  }

  if (parsed.protocol !== 'https:' || !ALLOWED_OMR_HOSTS.has(parsed.hostname)) {
    return jsonResponse({ error: 'Host not allowed for OMR proxy' }, 403, request, env);
  }

  const cache = caches.default;
  const cacheKey = new Request(request.url, { method: 'GET' });
  const cached = await cache.match(cacheKey);
  if (cached) return cached;

  const upstream = await fetch(parsed.toString(), {
    headers: {
      'User-Agent': 'BrickVault3D-Worker/1.0 (+https://github.com/gabigtr123/brickvault-3d)',
    },
  });

  if (!upstream.ok) {
    return new Response(`OMR download failed (${upstream.status})`, {
      status: upstream.status,
      headers: corsHeaders(request, env),
    });
  }

  const text = await upstream.text();
  const response = new Response(text, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=604800',
      ...corsHeaders(request, env),
    },
  });

  await cache.put(cacheKey, response.clone());
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request, env),
      });
    }

    if (request.method !== 'GET') {
      return jsonResponse({ error: 'Method not allowed' }, 405, request, env);
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    // 1. Health check
    if (pathname === '/' || pathname === '/api/health') {
      return jsonResponse(
        {
          ok: true,
          service: 'brickvault-api',
          features: ['omr-search', 'ldraw-parts-proxy', 'rebrickable-proxy'],
          hasServerRebrickableKey: Boolean(env.REBRICKABLE_API_KEY),
        },
        200,
        request,
        env,
        'public, max-age=60'
      );
    }

    // 2. LDraw Parts Library proxy (/ldraw/LDConfig.ldr, /ldraw/parts/3001.dat, /ldraw/p/...)
    if (pathname.startsWith('/ldraw/')) {
      const subPath = pathname.slice('/ldraw/'.length);
      return handleLDrawPartsProxy(request, env, subPath);
    }

    // 3. OMR .mpd / .ldr download proxy
    if (pathname === '/api/omr/download') {
      return handleOmrDownloadProxy(request, env, url.searchParams.get('url'));
    }

    // 4. Unified set lookup: /api/set/:code (LDraw OMR + Rebrickable)
    const setMatch = pathname.match(/^\/api\/set\/([^/]+)$/);
    if (setMatch?.[1]) {
      const cleanCode = normalizeCode(decodeURIComponent(setMatch[1]));
      if (!cleanCode) {
        return jsonResponse({ error: 'Invalid set code' }, 400, request, env);
      }

      const setNum = cleanCode.includes('-') ? cleanCode : `${cleanCode}-1`;
      const clientKey = request.headers.get('X-Rebrickable-Key')?.trim() || '';
      const effectiveRebrickableKey = (env.REBRICKABLE_API_KEY || clientKey).trim();

      // Use Edge Cache when no per-user custom key is sent
      const cache = caches.default;
      const canCache = !clientKey;
      const cacheKey = new Request(url.toString(), { method: 'GET' });
      if (canCache) {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
      }

      const [omrResult, rbResult] = await Promise.all([
        lookupLDrawOMR(cleanCode),
        lookupRebrickable(setNum, effectiveRebrickableKey),
      ]);

      if (!omrResult && !rbResult) {
        return jsonResponse(
          {
            error: `Setul "${cleanCode}" nu a fost găsit în LDraw OMR${
              effectiveRebrickableKey ? ' sau Rebrickable' : ''
            }.`,
            code: cleanCode,
            hasRebrickableKey: Boolean(effectiveRebrickableKey),
          },
          404,
          request,
          env,
          'public, max-age=300'
        );
      }

      const proxiedLdrawUrl = omrResult
        ? `${url.origin}/api/omr/download?url=${encodeURIComponent(omrResult.downloadUrl)}`
        : undefined;

      const payload = {
        code: cleanCode,
        setNum: rbResult?.set.set_num ?? setNum,
        name: rbResult?.set.name ?? omrResult?.title ?? `Set LEGO #${cleanCode}`,
        year: rbResult?.set.year ?? new Date().getFullYear(),
        theme: rbResult ? `Rebrickable #${rbResult.set.theme_id}` : 'LDraw OMR 1:1',
        officialPieceCount: rbResult?.set.num_parts ?? 0,
        imageUrl: rbResult?.set.set_img_url,
        hasLdrawModel: Boolean(proxiedLdrawUrl),
        ldrawUrl: proxiedLdrawUrl,
        ldrawFileName: omrResult?.fileName,
        partsLibraryUrl: `${url.origin}/ldraw/`,
        parts: rbResult?.parts ?? [],
        sources: {
          omr: Boolean(omrResult),
          rebrickable: Boolean(rbResult),
        },
      };

      const res = jsonResponse(payload, 200, request, env, 'public, max-age=86400');
      if (canCache) {
        ctx.waitUntil(cache.put(cacheKey, res.clone()));
      }
      return res;
    }

    return jsonResponse({ error: 'Not found' }, 404, request, env);
  },
};
