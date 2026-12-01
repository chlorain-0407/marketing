import { Resolver } from 'node:dns/promises';
import { request } from 'node:https';
import { loadBuffer } from 'cheerio';
import ipaddr from 'ipaddr.js';

const MAX_BYTES = 512 * 1024;
const resolver = new Resolver({ timeout: 1800, tries: 1 });

export function isPublicListingUrl(url: URL): boolean {
  // Public listing pages use the default HTTPS port and require no credentials.
  return url.protocol === 'https:' && !url.port && !url.username && !url.password &&
    url.hostname.includes('.') && !ipaddr.isValid(url.hostname) && !url.hostname.endsWith('.local');
}

async function download(url: URL, signal: AbortSignal): Promise<{ redirect: string } | { html: Buffer } | null> {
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
      if ([301, 302, 303, 307, 308].includes(status) && redirect) {
        resolve({ redirect });
        response.destroy();
        return;
      }
      if (status !== 200 || !/^text\/(html|plain)(;|$)/i.test(response.headers['content-type'] ?? '') ||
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
      response.once('end', () => resolve({ html: Buffer.concat(parts) }));
    });
    req.once('error', reject);
    req.end();
  });
}

export async function readListingText(initialUrl: URL): Promise<{ url: URL; title: string; text: string } | null> {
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
      const $ = loadBuffer(page.html);
      $('script,style,noscript,svg,template,iframe,header,nav,footer').remove();
      const title = $('title').first().text().trim().slice(0, 180);
      const summary = $('meta[name="description"]').attr('content') ?? '';
      const body = $('main').first().text() || $('body').text();
      const text = [title, summary, body].join('\n').replace(/\s+/g, ' ').trim().slice(0, 12000);
      return text ? { url, title, text } : null;
    }
  } catch {
    // Unreachable, unsupported and gated pages can still be imported through pasted text.
  }
  return null;
}
