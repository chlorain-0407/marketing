import assert from 'node:assert/strict';
import test from 'node:test';
import { importListingUrl, parseListingPage } from '../ai/listingPage.ts';

const url = new URL('https://www.hbhousing.com.tw/detail?sn=FS100000');
const contentType = 'text/html; charset="utf-8"';

function listingPage(id = 'FS100000', availability = 'InStock') {
  const product = {
    '@type': 'Product', productID: id, name: '測試社區採光住宅',
    offers: { price: '12340000', priceCurrency: 'TWD', availability: `https://schema.org/${availability}` },
  };
  return Buffer.from(`<html><head><title>測試社區採光住宅</title>
    <script type="application/ld+json">${JSON.stringify({ '@graph': [product] })}</script></head><body>
    <div><span>台南市仁德區測試路</span><span>看地圖</span></div>
    <div><del>1,512萬</del><span>1,234萬</span><span>(含車位價)</span></div>
    <div><span>建坪42.86</span><span>坪數</span></div>
    <button><img><span>格局</span></button>
    <div><span>3房(室)2廳2衛</span><span>格局</span></div>
    <div><span>9.4年 電梯大樓</span><span>屋齡型態</span></div>
    <div><span>3樓/12樓</span><span>樓層</span></div>
    <div id="basic">
      <div><div><span>主建物</span></div><div><span>28.90坪</span></div></div>
      <div><div><span>土地坪數</span></div><div><span>7.95坪</span></div></div>
    </div><div id="feature"><div class="flex items-start">雙面採光</div></div>
    </body></html>`);
}

test('reads the HTTP charset before extracting the matching listing without AI', async () => {
  const page = parseListingPage(listingPage(), contentType, url);
  assert.ok(page?.text.includes('測試社區採光住宅'));
  const result = await importListingUrl(url, async () => assert.fail('AI should not be called'), async () => page);
  assert.equal(result.status, 'complete');
  assert.deepEqual(result.extracted, {
    title: '測試社區採光住宅', location: '台南市仁德區測試路', totalPrice: '1234',
    totalPing: '42.86', mainPing: '28.90', layout: '3房(室)2廳2衛', age: '9.4年',
    floor: '3樓/12樓', parking: '含車位價', features: '雙面採光', propertyCode: 'FS100000', sourceUrl: url.href,
  });
});

test('blocks unavailable and different listings instead of filling from nearby listings', async () => {
  const otherUrl = new URL('https://www.hbhousing.com.tw/detail?sn=FS100001');
  const pages = [
    parseListingPage(listingPage('FS100001'), contentType, url),
    parseListingPage(listingPage('FS100001'), contentType, otherUrl),
    parseListingPage(listingPage('FS100000', 'SoldOut'), contentType, url),
  ];
  for (const page of pages) {
    const result = await importListingUrl(url, async () => assert.fail('AI should not be called'), async () => page);
    assert.equal(result.status, 'blocked');
    assert.deepEqual(result.extracted, { sourceUrl: url.href });
  }
});

test('other portals still receive decoded text and report missing fields', async () => {
  const otherUrl = new URL('https://sale.591.com.tw/home/house/detail/2/12345678.html');
  const page = parseListingPage(Buffer.from('<title>市區住宅</title><main>開價1234萬</main>'), contentType, otherUrl);
  const result = await importListingUrl(otherUrl, async text => {
    assert.match(text, /開價1234萬/);
    return { title: '市區住宅', totalPrice: '1234' };
  }, async () => page);
  assert.equal(result.status, 'partial');
  assert.deepEqual(result.missingFields, ['地區與地址', '坪數', '格局']);
});
