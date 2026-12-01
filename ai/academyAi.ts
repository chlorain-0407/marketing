import { AcademyError, type ChatMessage } from '@agentgo-tw/app-sdk';
import type { Request, Response } from 'express';
import { academy } from '../auth/academy.ts';

export async function generateAiText(
  req: Request, messages: ChatMessage[], maxTokens: number, model: 'fast' | 'smart' = 'smart',
): Promise<string> {
  const result = await academy.ai(req).chat.completions.create({ model, messages, max_tokens: maxTokens });
  const choice = result.choices?.[0];
  const text = choice?.message?.content?.trim();
  if (!text || choice.finish_reason === 'length') throw new SyntaxError('Incomplete platform AI response');
  return text;
}

export function sendAiError(res: Response, operation: string, error: unknown): void {
  if (error instanceof AcademyError) {
    const { code, status, loginUrl, subscribeUrl, upgradeUrl, retryAfterSeconds } = error;
    console.warn('[Academy AI]', JSON.stringify({ operation, code, status }));
    if (code === 'LOGIN_REQUIRED' || code === 'IDENTITY_EXPIRED') {
      res.status(401).json({ code: 'LOGIN_REQUIRED', error: '請重新從 AI 研究所開啟策房智庫。', login_url: loginUrl || academy.baseUrl });
      return;
    }
    if (code === 'SUBSCRIPTION_REQUIRED') {
      res.status(403).json({ code, error: '需要有效訂閱。', subscribe_url: subscribeUrl || academy.urls.subscribe });
      return;
    }
    if (code === 'INSUFFICIENT_POINTS') {
      res.status(402).json({ code, error: '點數不足', upgrade_url: upgradeUrl || academy.urls.upgrade });
      return;
    }
    if (status === 429) {
      res.status(429).json({ code, error: 'AI 已達使用上限，請稍後再試。', retry_after_seconds: retryAfterSeconds });
      return;
    }
    if (code === 'CONTENT_FLAGGED') {
      res.status(400).json({ code, error: 'AI 平台無法處理這段內容，請調整輸入後再試。' });
      return;
    }
    res.status(503).json({ code, error: 'AI 研究所的 AI 服務暫時無法處理請求，請稍後再試。' });
    return;
  }

  const invalidOutput = error instanceof SyntaxError;
  console.warn('[Academy AI]', JSON.stringify({ operation, category: invalidOutput ? 'invalid-output' : 'request-failed' }));
  res.status(502).json({ error: invalidOutput ? 'AI 回傳內容不完整或格式不正確，請再試一次。' : 'AI 服務處理失敗，請稍後再試。' });
}
