import { Resolver } from 'node:dns/promises';
import { request } from 'node:https';
import { loadBuffer } from 'cheerio';
import ipaddr from 'ipaddr.js';
import type { UrlParseResult } from '../src/types.ts';
import { getHbListingId, parseHbListing } from './hbhousingListing.ts';

const MAX_BYTES = 512 * 1024;
const resolver = new Resolver({ timeout: 1800, tries: 1 });

export function isPublicListingUrl(url: URL): boolean {
  // Public listing pages use the default HTTPS port and require no credentials.
  return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    url.hostname.includes('.') && !ipaddr.isValid(url.hostname) && !url.hostname.endsWith('.local');
}

async function download(url: URL, signal: AbortSignal): Promise<{ redirect: string } | { html: Buffer; contentType: string } | null> {
  if (!isPublicListingUrl(url) || signal.aborted) return null;
  const ips = await resolver.resolve4(url.hostname);
  const address = ips.find((value) => ipaddr.IPv4.parse(value).range() === 'unicast');
  if (!address || signal.aborted) return null;

  return new Promise((resolve, reject) => {
    // Pin the resolved public address. SNI and certificate validation still use the listing hostname.
    const req = request({
      hostname: address,
      servername: url.hostname,
      path: url.pathname + url.search,
      signal,
      agent: false,
      headers: { Host: url.hostname, Accept: 'text/html, text/plain', 'Accept-Encoding': 'identity' },
    }, (response) => {
      const status = response.statusCode ?? 0;
      const redirect = response.headers.location;
      const contentType = response.headers['content-type'] ?? '';
      if ([301, 302, 303, 307, 308].includes(status) && redirect) {
        resolve({ redirect });
        response.destroy();
        return;
      }
      if (status !== 200 || !/^text\/(html|plain)(;|$)/i.test(contentType) ||
          Number(response.headers['content-length']) > MAX_BYTES ||
          (response.headers['content-encoding'] && response.headers['content-encoding'] !== 'identity')) {
        resolve(null);
        response.destroy();
        return;
      }
      const parts: Buffer[] = [];
      let size = 0;
      response.on('data', (part: Buffer) => {
        size += part.length;
        if (size > MAX_BYTES) {
          resolve(null);
          response.destroy();
          return;
        }
        parts.push(part);
      });
      response.once('error', reject);
      response.once('end', () => resolve({ html: Buffer.concat(parts), contentType }));
    });
    req.once('error', reject);
    req.end();
  });
}

export function parseListingPage(html: Buffer, contentType: string, url: URL) {
  const charset = contentType.match(/;\s*charset\s*=\s*(?:"([^"]+)"|'([^']+)'|([^;\s]+))/i);
  const transportLayerEncodingLabel = charset?.[1] ?? charset?.[2] ?? charset?.[3];
  const $ = loadBuffer(html, { encoding: { transportLayerEncodingLabel } });
  const hbListing = getHbListingId(url) ? parseHbListing($, url) : null;
  $('script,style,noscript,svg,template,iframe,header,nav,footer').remove();
  const title = $('title').first().text().trim().slice(0, 180);
  const summary = $('meta[name="description"]').attr('content') ?? '';
  const body = $('main').first().text() || $('body').text();
  const text = [title, summary, body].join('\n').replace(/\s+/g, ' ').trim().slice(0, 12000);
  return text || hbListing ? { url, title, text, hbListing } : null;
}

export async function readListingText(initialUrl: URL) {
  const signal = AbortSignal.timeout(8500);
  let url = initialUrl;
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const page = await download(url, signal);
      if (!page) return null;
      if ('redirect' in page) {
        url = new URL(page.redirect, url);
        continue;
      }
      return parseListingPage(page.html, page.contentType, url);
    }
  } catch {
    // Unreachable, unsupported and gated pages can still be imported through pasted text.
  }
  return null;
}

const coreFields = { title: '案名／社區', location: '地區與地址', totalPrice: '總價', totalPing: '坪數', layout: '格局' } as const;

export async function importListingUrl(
  url: URL,
  extractWithAi: (text: string) => Promise<UrlParseResult['extracted']>,
  readPage = readListingText,
): Promise<UrlParseResult> {
  const page = await readPage(url);
  const hbId = getHbListingId(url);
  const blocked = (notice: string): UrlParseResult => ({
    status: 'blocked', notice, missingFields: Object.values(coreFields), extracted: { sourceUrl: url.href }, sources: [],
  });
  if (!page) return blocked('無法讀取這個房源頁面，請改用「直接貼上網頁文字補充」。');

  if (hbId && (getHbListingId(page.url) !== hbId || !page.hbListing)) {
    return blocked('住商頁面沒有刊登中且編號相符的物件資料，請確認原網址或貼上網頁文字。');
  }

  const extracted = page.hbListing ?? await extractWithAi(page.text);
  const keys = Object.keys(coreFields) as (keyof typeof coreFields)[];
  const missingFields = keys.filter(key => !extracted[key]).map(key => coreFields[key]);
  if (missingFields.length === keys.length) {
    return blocked('頁面沒有可確認的物件資料，請改用「直接貼上網頁文字補充」。');
  }
  return {
    status: missingFields.length ? 'partial' : 'complete',
    notice: missingFields.length ? '已擷取部分資料，請核對並補齊缺少的欄位。' : '已整理物件資料，請核對原頁內容。',
    missingFields, extracted: { ...extracted, sourceUrl: url.href },
    sources: [{ title: page.title || page.url.hostname, uri: page.url.href }],
  };
}
