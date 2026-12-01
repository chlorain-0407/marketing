import type { RequestHandler } from 'express';
import { mapBrandPayloadToPropertyData, type BrandApiRawProperty } from '../src/services/brandApiAdapter.ts';

export const importBrandProperty: RequestHandler = async (req, res) => {
  const propertyId = typeof req.body?.propertyId === 'string' ? req.body.propertyId.trim() : '';
  if (!propertyId || propertyId.length > 100 || propertyId === '.' || propertyId === '..') {
    res.status(400).json({ error: '請輸入有效的品牌物件編號。' });
    return;
  }

  const allowedMembers = process.env.BRAND_API_MEMBER_UUIDS?.split(',').map((uuid) => uuid.trim());
  const endpoint = process.env.BRAND_API_ENDPOINT?.trim();
  if (!endpoint || !allowedMembers?.length) {
    res.status(503).json({ error: '正式品牌 API 尚未設定，請聯絡系統管理員。' });
    return;
  }
  if (!allowedMembers.includes(res.locals.userUuid)) {
    res.status(403).json({ error: '此會員沒有正式品牌 API 的使用權限。' });
    return;
  }

  try {
    const template = new URL(endpoint);
    if (template.protocol !== 'https:' || template.username || template.password || template.origin.includes('{id}')) {
      throw new Error('Invalid brand endpoint');
    }
    const encoded = encodeURIComponent(propertyId);
    const url = endpoint.includes('{id}')
      ? new URL(endpoint.replaceAll('{id}', encoded))
      : template;
    if (!endpoint.includes('{id}')) url.pathname = `${url.pathname.replace(/\/$/, '')}/${encoded}`;
    if (url.origin !== template.origin) throw new Error('Invalid brand endpoint origin');

    const headers = new Headers({ Accept: 'application/json' });
    const customHeaders = process.env.BRAND_API_HEADERS_JSON?.trim();
    if (customHeaders) {
      const parsed: unknown = JSON.parse(customHeaders);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid brand headers');
      for (const [name, value] of Object.entries(parsed)) {
        if (typeof value !== 'string') throw new Error('Invalid brand header value');
        headers.set(name, value);
      }
    }
    const authValue = process.env.BRAND_API_AUTH_VALUE?.trim();
    if (authValue) headers.set(process.env.BRAND_API_AUTH_HEADER?.trim() || 'Authorization', authValue);
    const response = await fetch(url, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 404) {
      res.status(404).json({ error: '找不到指定的品牌物件。' });
      return;
    }
    if (!response.ok) throw new Error('Brand request failed');

    const body = await response.json() as BrandApiRawProperty & { data?: BrandApiRawProperty };
    const property = body?.data ?? body;
    if (!property || typeof property !== 'object' || Array.isArray(property)) {
      throw new Error('Invalid brand response');
    }
    res.json({
      mapped: mapBrandPayloadToPropertyData(property, propertyId),
      mode: 'live',
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    res.status(502).json({ error: '無法取得品牌物件資料，請稍後再試或聯絡系統管理員。' });
  }
};
