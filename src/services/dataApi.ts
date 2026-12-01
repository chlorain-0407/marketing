import {
  AgentProfile,
  HistoryRecord,
  MarketingPlanResult,
  MarketingStrategy,
  PropertyData,
} from '../types';

/**
 * 後端 MongoDB 資料存取 API 前端封裝層。
 * 前端一律僅透過 /api/* 與 Node.js 後端溝通，絕不直接連線資料庫。
 */

interface ErrorResponse {
  error?: string;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const rawText = await response.text();
  let data: unknown = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    // Non-JSON response body
  }

  if (!response.ok) {
    const errObj = data as ErrorResponse | null;
    throw new Error(errObj?.error || `資料庫服務暫時無法使用（HTTP ${response.status}），請稍後重試。`);
  }

  return data as T;
}

/** 取得歷史行銷企劃列表（支援關鍵字篩選） */
export async function fetchPlansFromDb(query = ''): Promise<HistoryRecord[]> {
  const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
  const data = await requestJson<{ records: HistoryRecord[] }>(`/api/plans${qs}`);
  return Array.isArray(data.records) ? data.records : [];
}

/** 新增一筆行銷企劃至 MongoDB */
export async function savePlanToDb(params: {
  property: PropertyData;
  strategy: MarketingStrategy;
  plan: MarketingPlanResult;
}): Promise<HistoryRecord> {
  const { images, ...propertyWithoutImages } = params.property;
  const data = await requestJson<{ record: HistoryRecord }>('/api/plans', {
    method: 'POST',
    body: JSON.stringify({
      property: {
        ...propertyWithoutImages,
        imageCount: images.length,
      },
      strategy: params.strategy,
      plan: params.plan,
    }),
  });
  return data.record;
}

/** 更新既有的行銷企劃內容（例如微調重寫文案後同步回寫 MongoDB） */
export async function updatePlanInDb(
  id: string,
  plan: MarketingPlanResult
): Promise<HistoryRecord> {
  const data = await requestJson<{ record: HistoryRecord }>(
    `/api/plans/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ plan }),
    }
  );
  return data.record;
}

/** 從 MongoDB 刪除指定歷史企劃 */
export async function deletePlanFromDb(id: string): Promise<void> {
  await requestJson<{ deleted: boolean }>(`/api/plans/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

/** 從 MongoDB 讀取經紀人合規名片設定 */
export async function fetchAgentProfileFromDb(): Promise<AgentProfile | null> {
  const data = await requestJson<{ profile: AgentProfile | null }>('/api/agent-profile');
  return data.profile;
}

/** 儲存或更新經紀人合規名片設定至 MongoDB */
export async function saveAgentProfileToDb(profile: AgentProfile): Promise<AgentProfile> {
  const data = await requestJson<{ profile: AgentProfile }>('/api/agent-profile', {
    method: 'PUT',
    body: JSON.stringify(profile),
  });
  return data.profile;
}
