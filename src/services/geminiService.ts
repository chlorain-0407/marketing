import {
  AgentProfile,
  MarketingPlanResult,
  MarketingStrategy,
  PropertyData,
  RewriteStyle,
  UrlParseResult,
} from '../types';

/**
 * Gemini AI 前端服務封裝層。
 * 所有 @google/genai SDK 呼叫均由後端 Express API (/api/gemini/*) 執行，
 * 確保 GEMINI_API_KEY 嚴格保留於伺服器環境變數，同時提供前端強型別呼叫介面。
 */

interface ApiErrorPayload {
  error?: string;
  details?: string;
}

async function postJson<TResponse>(endpoint: string, body: unknown): Promise<TResponse> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    // Non-JSON error body
  }

  if (!response.ok) {
    const errPayload = parsed as ApiErrorPayload | null;
    const message =
      errPayload?.error ||
      `AI 服務暫時無法處理請求（HTTP ${response.status}），請稍後再試。`;
    throw new Error(message);
  }

  return parsed as TResponse;
}

/**
 * 1. 網址匯入解析（使用 Gemini + Google Search Grounding 擷取公開房源資訊）
 */
export async function parsePropertyFromUrl(url: string): Promise<UrlParseResult> {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('請輸入有效的物件網址。');
  }
  return postJson<UrlParseResult>('/api/gemini/parse-url', { url: trimmed });
}

/**
 * 2. 智慧貼上拆解（將雜亂 LINE 文案／開發表拆解為標準 PropertyData 欄位）
 */
export async function parsePropertyFromText(
  rawText: string
): Promise<Partial<Omit<PropertyData, 'images' | 'sourceType'>>> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('請先貼上物件文字資料。');
  }
  const result = await postJson<{
    extracted: Partial<Omit<PropertyData, 'images' | 'sourceType'>>;
  }>('/api/gemini/parse-text', { rawText: trimmed });
  return result.extracted;
}

/**
 * 3. 產出完整六大模組行銷企劃書（Structured JSON Output + 多模態照片分析）
 */
export async function generateMarketingPlan(
  property: PropertyData,
  strategy: MarketingStrategy,
  agentProfile: AgentProfile
): Promise<MarketingPlanResult> {
  const result = await postJson<{ plan: MarketingPlanResult }>('/api/gemini/generate-plan', {
    property: {
      title: property.title,
      location: property.location,
      totalPrice: property.totalPrice,
      totalPing: property.totalPing,
      mainPing: property.mainPing,
      layout: property.layout,
      age: property.age,
      floor: property.floor,
      parking: property.parking,
      features: property.features,
      notes: property.notes,
      sourceType: property.sourceType,
      sourceUrl: property.sourceUrl,
      propertyCode: property.propertyCode,
      images: property.images.slice(0, 4).map((img) => ({
        mimeType: img.mimeType,
        base64Data: img.base64Data,
      })),
    },
    strategy,
    agentProfile,
  });

  return result.plan;
}

/**
 * 4. 單一文案區塊微調重寫（更精簡／更活潑／更專業）
 */
export async function rewriteCopyBlock(params: {
  content: string;
  style: RewriteStyle;
  contextLabel: string;
  propertyTitle: string;
  maxCharsHint?: number;
}): Promise<string> {
  const result = await postJson<{ rewritten: string }>('/api/gemini/rewrite-copy', params);
  return result.rewritten;
}
