import { ApiError, GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL = process.env.GEMINI_MODEL?.trim() || 'gemini-3.6-flash';

class GeminiConfigError extends Error {}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new GeminiConfigError('Gemini API key is missing');
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const knownReasons = new Set([
  'API_KEY_INVALID', 'API_KEY_EXPIRED', 'API_KEY_SERVICE_BLOCKED',
  'API_KEY_IP_ADDRESS_BLOCKED', 'API_KEY_HTTP_REFERRER_BLOCKED', 'SERVICE_DISABLED',
  'INVALID_ARGUMENT', 'FAILED_PRECONDITION', 'UNAUTHENTICATED', 'PERMISSION_DENIED',
  'NOT_FOUND', 'RESOURCE_EXHAUSTED', 'DEADLINE_EXCEEDED', 'INTERNAL', 'UNAVAILABLE',
]);

export function geminiErrorStatus(error: unknown): number | undefined {
  return error instanceof ApiError ? error.status : undefined;
}

function getProviderReason(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined;
  try {
    const payload = JSON.parse(error.message) as { error?: { status?: unknown; details?: Array<{ reason?: unknown }> } } | null;
    const body = payload?.error;
    const details = Array.isArray(body?.details) ? body.details : [];
    return [...details.map((detail) => detail?.reason), body?.status]
      .find((value): value is string => typeof value === 'string' && knownReasons.has(value));
  } catch {
    return undefined;
  }
}

export function formatGeminiError(operation: string, error: unknown): { status: number; message: string } {
  const providerStatus = geminiErrorStatus(error);
  const reason = getProviderReason(error);
  const category = error instanceof GeminiConfigError ? 'missing-key'
    : error instanceof SyntaxError ? 'invalid-output' : providerStatus ? 'provider' : 'request-failed';
  console.warn('[Gemini]', JSON.stringify({ operation, category, providerStatus, reason }));

  if (category === 'missing-key') return { status: 503, message: '伺服器尚未設定 Gemini API 金鑰。' };
  if (providerStatus === 401 || providerStatus === 403 || reason?.startsWith('API_KEY_')) {
    return { status: 503, message: 'Gemini API 金鑰無效或權限不足，請管理員確認設定。' };
  }
  if (providerStatus === 404) return { status: 503, message: '目前設定的 Gemini 模型無法使用，請管理員確認模型設定。' };
  if (providerStatus === 429) return { status: 429, message: 'AI 請求已達配額或速率上限，請稍候再試。' };
  if (providerStatus === 503 || providerStatus === 504) {
    return { status: 503, message: 'Gemini 服務暫時無法回應，請稍後再試。' };
  }
  if (category === 'invalid-output') return { status: 502, message: 'AI 回傳內容不完整或格式不正確，請再試一次。' };
  return { status: 502, message: 'AI 服務處理失敗，請稍後再試。' };
}
