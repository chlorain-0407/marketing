import type { CheerioAPI } from 'cheerio';
import type { UrlParseResult } from '../src/types.ts';

type ListingFields = UrlParseResult['extracted'];

export function getHbListingId(url: URL): string | null {
  if (!['hbhousing.com.tw', 'www.hbhousing.com.tw'].includes(url.hostname) || !/^\/detail\/?$/i.test(url.pathname)) return null;
  const id = url.searchParams.get('sn')?.toUpperCase() ?? '';
  return /^[A-Z]{1,4}\d{4,12}$/.test(id) ? id : null;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim() : '';
}

function positiveNumber(value: string): string {
  return /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value)) && Number(value) > 0 ? value : '';
}

export function parseHbListing($: CheerioAPI, url: URL): ListingFields | null {
  const id = getHbListingId(url);
  if (!id) return null;

  const documents = $('script[type="application/ld+json"]').toArray().flatMap(element => {
    try {
      const json: unknown = JSON.parse($(element).text());
      const graph = asRecord(json)?.['@graph'];
      return (Array.isArray(graph) ? graph : [json]).map(asRecord);
    } catch {
      return [];
    }
  });
  const listing = documents.find(node => node?.['@type'] === 'Product' && text(node.productID).toUpperCase() === id);
  const offer = asRecord(listing?.offers);
  const title = text(listing?.name);
  if (!title || !offer || offer.priceCurrency !== 'TWD' ||
      /\/(?:OutOfStock|SoldOut|Discontinued)$/i.test(text(offer.availability))) return null;
  const price = positiveNumber(String(offer.price ?? ''));

  // The website renders the same summary twice for desktop and mobile.
  const label = (value: string) => $('body span').filter((_, element) => text($(element).text()) === value);
  const summary = (name: string) => text(label(name).prev('span').first().text());
  const areaRow = (name: string) => text(label(name).filter('#basic span').first().parent().next().text());
  const area = (value: string) => positiveNumber(value.match(/^(?:建坪\s*)?(\d+(?:\.\d+)?)\s*坪?$/)?.[1] ?? '');
  const location = text(label('看地圖').first().prev('span').text()) ||
    text(listing?.description).match(/位於([^，。]+?)(?:出售|出租)/)?.[1] || '';
  const features = [...new Set($('#feature .flex.items-start').toArray().map(element => text($(element).text())).filter(Boolean))]
    .slice(0, 8).join('\n').slice(0, 1500);

  return {
    title,
    location,
    totalPrice: price ? String(Number(price) / 10_000) : '',
    totalPing: area(summary('坪數')) || area(areaRow('建坪')),
    mainPing: area(areaRow('主建物')),
    layout: summary('格局'),
    age: summary('屋齡型態').match(/^\d+(?:\.\d+)?\s*年/)?.[0] ?? '',
    floor: summary('樓層'),
    parking: label('(含車位價)').length ? '含車位價' : '',
    features,
    propertyCode: id,
  };
}
