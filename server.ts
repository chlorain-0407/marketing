import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { ObjectId } from 'mongodb';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { academy, requireMember } from './auth/academy.ts';
import { importBrandProperty } from './brand/liveProperty.ts';
import { DatabaseConfigError, getDb, initDatabaseOnStartup } from './db/mongo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('伺服器尚未設定 GEMINI_API_KEY，請確認環境變數設定。');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function extractJsonObject(text: string): Record<string, unknown> {
  const cleaned = text.trim();
  // Try direct parse first
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    // Strip markdown code fences if present
    const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      return JSON.parse(fenceMatch[1].trim()) as Record<string, unknown>;
    }
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new Error('AI 回傳格式解析失敗，請再試一次。');
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 500, message: '伺服器尚未設定 Gemini API 金鑰。' };
  }
  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message: 'Gemini API 金鑰無效或權限不足，請於 Settings > Secrets 確認金鑰設定。',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    return {
      status: 429,
      message: 'AI 請求次數暫時達到配額上限，請稍候片刻再試。',
    };
  }
  return {
    status: 500,
    message: 'AI 服務處理失敗，請稍後再試。',
  };
}

const PROPERTY_EXTRACT_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: '案名或社區名稱' },
    location: { type: Type.STRING, description: '縣市、行政區與路段或地址' },
    totalPrice: { type: Type.STRING, description: '開價總價（純數字或萬元數值，例如 2680）' },
    totalPing: { type: Type.STRING, description: '總建坪數字（例如 48.6）' },
    mainPing: { type: Type.STRING, description: '主建物坪數數字（例如 27.4）' },
    layout: { type: Type.STRING, description: '格局，例如 3房2廳2衛' },
    age: { type: Type.STRING, description: '屋齡，例如 6.5年' },
    floor: { type: Type.STRING, description: '所在樓層／總樓層，例如 11F / 共15F' },
    parking: { type: Type.STRING, description: '車位型態與說明，例如 坡道平面車位' },
    features: { type: Type.STRING, description: '物件特色、屋況亮點與周邊生活機能條列整理' },
    notes: { type: Type.STRING, description: '特殊備註（如急售、帶租約、屋況需整理、專任委託）' },
  },
};

const MARKETING_PLAN_SCHEMA = {
  type: Type.OBJECT,
  required: [
    'positioning',
    'personas',
    'copies',
    'shortVideo',
    'offlineStrategy',
    'compliance',
  ],
  properties: {
    positioning: {
      type: Type.OBJECT,
      required: ['slogan', 'uspList', 'photoInsights', 'objectionHandling'],
      properties: {
        slogan: { type: Type.STRING, description: '一句話核心定位（Slogan）' },
        uspList: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '3至5個核心賣點（USP）',
        },
        photoInsights: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '若使用者有上傳照片，列出從照片觀察到的裝潢、採光、空間與景觀亮點；若無照片則回傳空陣列',
        },
        objectionHandling: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['objection', 'reframingStrategy', 'script'],
            properties: {
              objection: { type: Type.STRING, description: '物件潛在抗性或買方常見疑慮' },
              reframingStrategy: { type: Type.STRING, description: '轉念切角策略' },
              script: { type: Type.STRING, description: '帶看或洽談時可直接口說的實戰應對話術' },
            },
          },
          description: '3至4則針對本物件潛在缺點的抗性轉化話術',
        },
      },
    },
    personas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['name', 'demographic', 'painPoints', 'decisionDrivers', 'approachAngle'],
        properties: {
          name: { type: Type.STRING, description: '客群名稱，例如 竹科高鐵雙薪換屋族' },
          demographic: { type: Type.STRING, description: '年齡、職業、家庭結構與預算輪廓' },
          painPoints: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '目前看屋或居住的痛點',
          },
          decisionDrivers: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '促使成交的關鍵決策因素',
          },
          approachAngle: { type: Type.STRING, description: '建議業務溝通與廣告投放切入點' },
        },
      },
      description: '2至3組最可能成交的目標買方畫像',
    },
    copies: {
      type: Type.OBJECT,
      required: ['facebook', 'instagram', 'lineMessage', 'portalTitles'],
      properties: {
        facebook: {
          type: Type.OBJECT,
          required: ['hook', 'body', 'cta'],
          properties: {
            hook: { type: Type.STRING, description: 'FB 吸睛開頭前兩行' },
            body: { type: Type.STRING, description: 'FB 重點條列與情境描寫內文（不含經紀人署名）' },
            cta: { type: Type.STRING, description: '明確行動呼籲 CTA' },
          },
        },
        instagram: {
          type: Type.OBJECT,
          required: ['carouselSlides', 'caption', 'hashtags'],
          properties: {
            carouselSlides: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '5至6張 IG 輪播圖每頁的標題與重點字卡內容',
            },
            caption: { type: Type.STRING, description: 'IG 貼文主文（不含經紀人署名）' },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '8至12個台灣房產常用 Hashtag（皆以 # 開頭）',
            },
          },
        },
        lineMessage: {
          type: Type.OBJECT,
          required: ['buyerBroadcast', 'peerCoBroke'],
          properties: {
            buyerBroadcast: {
              type: Type.STRING,
              description: '發送給潛在買方的 LINE 推播短訊，務必精煉在 150 個中文字以內',
            },
            peerCoBroke: {
              type: Type.STRING,
              description: '發送給同業群組配案的 LINE 短訊，務必精煉在 150 個中文字以內，重點含價格格局條件',
            },
          },
        },
        portalTitles: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['angle', 'title'],
            properties: {
              angle: { type: Type.STRING, description: '標題切角，如 稀缺景觀／高CP值首購／交通機能' },
              title: { type: Type.STRING, description: '適合 591、樂屋網、好房網的高點擊標題（約20-32字）' },
            },
          },
          description: '5組不同切角的售屋平台高點擊標題',
        },
      },
    },
    shortVideo: {
      type: Type.OBJECT,
      required: ['durationSummary', 'hook3Sec', 'bgmSuggestion', 'scenes'],
      properties: {
        durationSummary: { type: Type.STRING, description: '總片長建議，例如 35–42 秒直式短影音' },
        hook3Sec: { type: Type.STRING, description: '黃金前 3 秒留人開頭台詞與視覺鉤子' },
        bgmSuggestion: { type: Type.STRING, description: '配樂曲風與節奏建議' },
        scenes: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['timeRange', 'shotType', 'visualAction', 'voiceover', 'onScreenText'],
            properties: {
              timeRange: { type: Type.STRING, description: '秒數區間，例如 00-03s' },
              shotType: { type: Type.STRING, description: '運鏡建議，例如 推鏡／一鏡到底平移／低角度廣角' },
              visualAction: { type: Type.STRING, description: '畫面拍攝重點與人物動作' },
              voiceover: { type: Type.STRING, description: '自然口語化的台灣口播台詞' },
              onScreenText: { type: Type.STRING, description: '螢幕大字字幕重點（簡短有力）' },
            },
          },
          description: '5至6段完整 30-45 秒分鏡表',
        },
      },
    },
    offlineStrategy: {
      type: Type.OBJECT,
      required: ['viewingRoute', 'shootingTips', 'communityOutreach'],
      properties: {
        viewingRoute: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['step', 'zone', 'highlightAction'],
            properties: {
              step: { type: Type.STRING, description: '步驟順序，例如 Step 1' },
              zone: { type: Type.STRING, description: '帶看區域，例如 社區中庭／客廳陽台／主臥衛浴' },
              highlightAction: { type: Type.STRING, description: '此處的開燈、開窗、站位與亮點鋪陳動作' },
            },
          },
        },
        shootingTips: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '4至5點拍照與拍片取景、時段與擺設建議',
        },
        communityOutreach: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['channel', 'tactic'],
            properties: {
              channel: { type: Type.STRING, description: '推廣管道，例如 同社區鄰居派報／商圈店家合作／開放賞屋日' },
              tactic: { type: Type.STRING, description: '具體可執行的商圈或社區推廣做法' },
            },
          },
        },
      },
    },
    compliance: {
      type: Type.OBJECT,
      required: ['overallNote', 'checklist'],
      properties: {
        overallNote: { type: Type.STRING, description: '本次行銷文案與物件揭露的整體法規檢核總評' },
        checklist: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            required: ['category', 'status', 'regulationRef', 'detail', 'suggestedFix'],
            properties: {
              category: { type: Type.STRING, description: '檢核項目，例如 坪數標示依據、車位計價揭露、誇大用詞檢核、經紀業與證照揭露' },
              status: {
                type: Type.STRING,
                description: 'pass（已符合或低風險）、warning（發布前請核對謄本／細節）、action_required（發布前必須補齊資訊）',
              },
              regulationRef: { type: Type.STRING, description: '對應台灣法規依據，例如 不動產經紀業管理條例第21條、公平交易法第21條' },
              detail: { type: Type.STRING, description: '針對本物件與文案的具體檢核說明' },
              suggestedFix: { type: Type.STRING, description: '具體修正或確認步驟' },
            },
          },
        },
      },
    },
  },
};

async function startServer() {
  const app = express();
  app.use(academy.express());
  app.use('/api', requireMember, express.json({ limit: '12mb' }));
  app.get(['/', '/index.html'], requireMember);
  app.post('/api/brand-property', importBrandProperty);

  // 1. URL Import with Google Search Grounding + URL Context
  app.post('/api/gemini/parse-url', async (req: Request, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!rawUrl || !isSafeExternalUrl(rawUrl)) {
        res.status(400).json({
          error: '請輸入有效的公開房源網址（需以 https:// 或 http:// 開頭）。',
        });
        return;
      }

      const ai = getGeminiClient();
      const prompt = `你是一位台灣專業不動產資料解析顧問。請利用搜尋與網頁公開資訊，嘗試擷取以下不動產物件網址的公開銷售資料：
目標網址：${rawUrl}

重要規則：
1. 請以繁體中文（台灣房仲用語）回傳單一 JSON 物件，不要輸出其他多餘說明。
2. 嚴格禁止編造或猜測找不到的價格、坪數、地址或屋齡！若找不到某欄位請留空字串 ""。
3. 台灣許多售屋平台（如 591、樂屋網、房仲官網）常有防爬蟲或動態載入限制：
   - 若成功抓到主要欄位（至少包含案名/地區、總價、建坪與格局），status 設為 "complete"。
   - 若僅抓到部分資訊，status 設為 "partial"，並在 missingFields 列出建議人工補充的欄位名稱。
   - 若無法讀取該頁面或完全查無此物件資訊，status 設為 "blocked"，extracted 內保留空字串，並在 notice 友善說明原因與建議使用「直接貼上網頁文字補充」。

請嚴格遵守以下 JSON 格式回傳：
{
  "status": "complete" | "partial" | "blocked",
  "notice": "簡短清楚的擷取狀態說明（繁體中文）",
  "missingFields": ["缺少的欄位中文名稱陣列"],
  "extracted": {
    "title": "",
    "location": "",
    "totalPrice": "",
    "totalPing": "",
    "mainPing": "",
    "layout": "",
    "age": "",
    "floor": "",
    "parking": "",
    "features": "",
    "notes": ""
  }
}`;

      let response;
      try {
        response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }, { urlContext: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
      } catch {
        // Fallback to googleSearch only if urlContext fails on a specific host
        response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: prompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
      }

      const text = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = extractJsonObject(text);
      } catch {
        parsed = {
          status: 'blocked',
          notice: '目標網站可能啟用防爬蟲或登入保護，無法自動讀取完整內容，請點擊下方按鈕直接貼上網頁文字補充。',
          missingFields: ['案名／社區', '總價', '坪數', '格局', '屋齡與樓層'],
          extracted: {},
        };
      }

      const rawChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seen = new Set<string>();
      for (const chunk of rawChunks) {
        const web = chunk?.web;
        if (web?.uri && isSafeExternalUrl(web.uri) && !seen.has(web.uri)) {
          seen.add(web.uri);
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      const rawExtracted = (parsed.extracted ?? {}) as Record<string, unknown>;
      const extracted = {
        title: typeof rawExtracted.title === 'string' ? rawExtracted.title : '',
        location: typeof rawExtracted.location === 'string' ? rawExtracted.location : '',
        totalPrice: typeof rawExtracted.totalPrice === 'string' ? rawExtracted.totalPrice : '',
        totalPing: typeof rawExtracted.totalPing === 'string' ? rawExtracted.totalPing : '',
        mainPing: typeof rawExtracted.mainPing === 'string' ? rawExtracted.mainPing : '',
        layout: typeof rawExtracted.layout === 'string' ? rawExtracted.layout : '',
        age: typeof rawExtracted.age === 'string' ? rawExtracted.age : '',
        floor: typeof rawExtracted.floor === 'string' ? rawExtracted.floor : '',
        parking: typeof rawExtracted.parking === 'string' ? rawExtracted.parking : '',
        features: typeof rawExtracted.features === 'string' ? rawExtracted.features : '',
        notes: typeof rawExtracted.notes === 'string' ? rawExtracted.notes : '',
        sourceUrl: rawUrl,
      };

      const filledCoreCount = [
        extracted.title,
        extracted.location,
        extracted.totalPrice,
        extracted.totalPing,
        extracted.layout,
      ].filter((v) => v.trim().length > 0).length;

      let status = parsed.status as 'complete' | 'partial' | 'blocked';
      if (status !== 'complete' && status !== 'partial' && status !== 'blocked') {
        status = filledCoreCount >= 4 ? 'complete' : filledCoreCount > 0 ? 'partial' : 'blocked';
      }
      if (filledCoreCount === 0) {
        status = 'blocked';
      } else if (filledCoreCount < 4 && status === 'complete') {
        status = 'partial';
      }

      const missingFields = Array.isArray(parsed.missingFields)
        ? parsed.missingFields.filter((f): f is string => typeof f === 'string')
        : [];

      const notice =
        typeof parsed.notice === 'string' && parsed.notice.trim()
          ? parsed.notice.trim()
          : status === 'complete'
            ? '已成功透過搜尋輔助擷取公開物件資料並填入下方表單，請再次核對權狀坪數與開價。'
            : status === 'partial'
              ? '已擷取部分公開資訊，因目標網站限制部分欄位不完整，建議核對或切換貼上網頁文字補齊。'
              : '目標網站有防爬蟲或存取限制，無法直接讀取物件內容，建議複製網頁文字後使用「智慧貼上」快速拆解。';

      res.json({
        status,
        notice,
        missingFields,
        extracted,
        sources,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 2. Smart Paste Text Extraction
  app.post('/api/gemini/parse-text', async (req: Request, res: Response) => {
    try {
      const rawText = typeof req.body?.rawText === 'string' ? req.body.rawText.trim() : '';
      if (!rawText) {
        res.status(400).json({ error: '請先貼上物件文字資料。' });
        return;
      }
      if (rawText.length > 15000) {
        res.status(400).json({ error: '貼上文字長度過長，請精簡至 15,000 字以內。' });
        return;
      }

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `請將以下台灣房仲物件雜亂文字（可能是 LINE 配案文、開發表、或售屋網頁複製內容）拆解整理為結構化物件欄位。
規則：
- 嚴格依據原文拆解，原文沒提到的欄位請回傳空字串 ""，絕不可自行猜測或編造數字。
- totalPrice 請只保留萬元數值（例如原文寫「開價 1,680 萬」請填 "1680"）。
- totalPing、mainPing 請只保留坪數數字（例如 "38.5"）。
- features 請把物件特色、學區、捷運、商圈、裝潢等重點整理成易讀條列。
- notes 請擷取急售、降價、帶租約、屋況需整理、專任約、看屋方式等特殊備註。

原始文字如下：
${rawText}`,
        config: {
          systemInstruction:
            '你是專精台灣不動產仲介業務的資料整理專家，輸出使用繁體中文（台灣用語）。',
          responseMimeType: 'application/json',
          responseSchema: PROPERTY_EXTRACT_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const extracted = extractJsonObject(response.text ?? '{}');
      res.json({ extracted });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 3. Generate Complete 6-Module Marketing Plan (Structured JSON + Multimodal Photos)
  app.post('/api/gemini/generate-plan', async (req: Request, res: Response) => {
    try {
      const property = req.body?.property;
      const strategy = req.body?.strategy;
      const agentProfile = req.body?.agentProfile;

      if (!property || typeof property !== 'object') {
        res.status(400).json({ error: '缺少物件資料，請填寫後再送出分析。' });
        return;
      }

      const hasCoreInfo =
        Boolean(String(property.title || '').trim()) ||
        Boolean(String(property.location || '').trim()) ||
        Boolean(String(property.features || '').trim());

      if (!hasCoreInfo) {
        res.status(400).json({
          error: '請至少填寫「案名／社區名稱」、「地區與地址」或「物件特色」其中一項再產生行銷建議。',
        });
        return;
      }

      const allowedMime = new Set(['image/jpeg', 'image/png', 'image/webp']);
      const rawImages = Array.isArray(property.images) ? property.images.slice(0, 4) : [];
      const imageParts = rawImages
        .filter(
          (img: unknown): img is { mimeType: string; base64Data: string } =>
            Boolean(
              img &&
                typeof img === 'object' &&
                allowedMime.has(String((img as { mimeType?: string }).mimeType)) &&
                typeof (img as { base64Data?: string }).base64Data === 'string' &&
                (img as { base64Data: string }).base64Data.length > 0
            )
        )
        .map((img: { mimeType: string; base64Data: string }) => ({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64Data,
          },
        }));

      const hasProfileInfo = Boolean(
        agentProfile &&
          (agentProfile.brokerageName?.trim() || agentProfile.licenseNumber?.trim())
      );

      const promptText = `請針對以下台灣不動產物件資料，產出完整、專業、可直接上線執行的六大模組全通路行銷企劃書：

【物件基本資料】
- 案名／社區名稱：${property.title || '未提供'}
- 地區與地址：${property.location || '未提供'}
- 總價（萬）：${property.totalPrice ? `${property.totalPrice} 萬` : '未提供'}
- 總建坪：${property.totalPing ? `${property.totalPing} 坪` : '未提供'}
- 主建物坪數：${property.mainPing ? `${property.mainPing} 坪` : '未提供'}
- 格局：${property.layout || '未提供'}
- 屋齡：${property.age || '未提供'}
- 樓層／總樓層：${property.floor || '未提供'}
- 車位：${property.parking || '未提供'}
- 物件特色與周邊機能：
${property.features || '未提供'}
- 特殊備註：${property.notes || '無'}
- 附帶現場照片張數：${imageParts.length} 張

【行銷策略設定】
- 本次行銷目標：${strategy?.goal || '快速去化（急售）'}
- 指定文案風格：${strategy?.tone || '專業顧問風'}

【經紀人合規署名設定狀態】
- 是否已填寫經紀業名稱與證照字號：${hasProfileInfo ? `已填寫（經紀業：${agentProfile?.brokerageName || '未填'}，證號：${agentProfile?.licenseNumber || '未填'}）` : '尚未填寫'}

【嚴格產出規範】
1. 全程使用道地繁體中文（台灣房仲實戰用語），禁止簡體字與大陸房產用語（如禁止「毛坯」「學區房」「套內面積」「中介」，改用台灣用語如「毛胚」「明星學區宅」「主建物坪數」「房仲經紀人」）。
2. 若本次有附上照片（${imageParts.length} 張），請務必細看照片中的採光方向、裝潢材質、家具配置、窗外視野與空間感，將具體觀察寫入 positioning.photoInsights，並自然融入文案、短影音分鏡與拍照帶看建議；若無照片，photoInsights 請回傳空陣列 []。
3. 抗性轉化話術：務必誠實面對物件真實弱點（例如高屋齡、無車位、低樓層、帶租約、屋況需整理、單價較高、缺主建物坪數等），給出不誇大、能讓買方點頭的實戰轉念話術。
4. LINE 推播短訊（buyerBroadcast 與 peerCoBroke）兩則皆必須嚴格控制在 150 個中文字以內，方便業務直接轉發。
5. FB 與 IG 文案內文請勿自己亂編經紀人電話或公司名稱（系統會自動附加使用者的合規名片署名）。
6. 房仲廣告合規檢核（compliance.checklist）：必須逐項檢核「坪數標示依據（權狀／主建物／附屬建物／公設）」、「車位坪數與計價方式」、「禁止誇大或保證增值字眼（如必漲、翻倍、絕對保值）」、「經紀業名稱與證照字號揭露（根據上述經紀人設定狀態判定 status 為 pass 或 action_required）」以及若為帶租約／急售物件的誠實揭露提醒。`;

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [...imageParts, { text: promptText }],
        },
        config: {
          systemInstruction:
            '你是擁有 15 年台灣不動產豪宅與住宅代銷及仲介行銷經驗的首席顧問，深諳台灣買方心理、社群演算法、短影音腳本節奏與《不動產經紀業管理條例》及《公平交易法》廣告合規規範。請產出具體、有溫度、零空話、業務拿到就能立刻執行的結構化行銷企劃。',
          responseMimeType: 'application/json',
          responseSchema: MARKETING_PLAN_SCHEMA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      });

      const plan = extractJsonObject(response.text ?? '{}');
      res.json({ plan });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // 4. Single Copy Block Rewrite (Concise / Lively / Professional)
  app.post('/api/gemini/rewrite-copy', async (req: Request, res: Response) => {
    try {
      const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      const style = req.body?.style as string;
      const contextLabel =
        typeof req.body?.contextLabel === 'string' ? req.body.contextLabel : '行銷文案';
      const propertyTitle =
        typeof req.body?.propertyTitle === 'string' ? req.body.propertyTitle : '不動產物件';
      const maxCharsHint =
        typeof req.body?.maxCharsHint === 'number' ? req.body.maxCharsHint : undefined;

      if (!content) {
        res.status(400).json({ error: '缺少欲重寫的文案內容。' });
        return;
      }

      const styleDirectiveMap: Record<string, string> = {
        concise:
          '請改寫得「更精簡俐落」：刪去贅字，保留最有成交力的數據與核心賣點，字數縮減約 25%–35%，讓忙碌買方一眼看懂。',
        lively:
          '請改寫得「更活潑有生活感」：語氣親切自然、有畫面感與情緒共鳴，適度加入清爽排版與生活情境描寫，提高社群互動意願（但避免過多廉價表情符號）。',
        professional:
          '請改寫得「更專業顧問感」：語氣沉穩具公信力，強調區域價值、產品稀缺性與理性置產邏輯，展現高階房產顧問的專業度。',
      };

      const directive = styleDirectiveMap[style] || styleDirectiveMap.professional;
      const charConstraint = maxCharsHint
        ? `\n注意：此為短訊格式，改寫後總字數務必嚴格控制在 ${maxCharsHint} 個中文字以內。`
        : '';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `物件名稱：${propertyTitle}
文案類型：${contextLabel}
微調方向：${directive}${charConstraint}

重要規範：
1. 全程使用繁體中文（台灣房仲用語）。
2. 嚴格保留原文中的真實價格、坪數、格局、樓層與地址等事實資訊，不可編造。
3. 遵守台灣不動產廣告法規，絕不使用「保證增值」「必漲」「絕對最低價」等違規誇大字眼。
4. 直接輸出改寫後的完整文案純文字，不要加任何「好的，以下是改寫版本」之類的前言或後記。

原始文案：
${content}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const rewritten = (response.text ?? '').trim();
      if (!rewritten) {
        res.status(500).json({ error: '重寫結果為空，請再試一次。' });
        return;
      }

      res.json({ rewritten });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // =========================================================================
  // MongoDB Data API Routes (e8346c_marketing)
  // =========================================================================

  function sanitizeStr(val: unknown, maxLen = 4000): string {
    return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
  }

  function sanitizeJsonTree(value: unknown, depth = 0): unknown {
    if (depth > 8) return null;
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    if (Array.isArray(value)) {
      return value.slice(0, 100).map((item) => sanitizeJsonTree(item, depth + 1));
    }
    if (typeof value === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (k.startsWith('$') || k.includes('.') || k === '__proto__' || k === 'constructor' || k === 'prototype') {
          continue;
        }
        out[k] = sanitizeJsonTree(v, depth + 1);
      }
      return out;
    }
    return null;
  }

  function escapeRegex(input: string): string {
    return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function handleDbError(res: Response, err: unknown): void {
    if (err instanceof DatabaseConfigError) {
      res.status(503).json({ error: err.message });
      return;
    }
    const maybeCode = (err as { code?: number } | null)?.code;
    if (maybeCode === 11000) {
      res.status(409).json({ error: '資料識別碼重複，請重新操作。' });
      return;
    }
    console.error('[MongoDB Error]', err instanceof Error ? err.name : 'UnknownError');
    res.status(500).json({ error: '資料庫讀寫失敗，請稍後再試。' });
  }

  function serializePlanDoc(doc: Record<string, unknown>) {
    const rawId = doc._id;
    const id = rawId instanceof ObjectId ? rawId.toHexString() : String(rawId || doc.planKey || '');
    const createdAt =
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : typeof doc.createdAt === 'string'
          ? doc.createdAt
          : new Date().toISOString();
    return {
      id,
      createdAt,
      property: doc.property,
      strategy: doc.strategy,
      plan: doc.plan,
    };
  }

  // GET /api/health/db - 安全資料庫健康檢查（絕不外洩憑證、資料庫名稱或堆疊）
  app.get('/api/health/db', async (_req: Request, res: Response) => {
    try {
      const db = await getDb();
      await db.command({ ping: 1 });
      res.json({ ok: true });
    } catch (err) {
      const safeMsg =
        err instanceof DatabaseConfigError
          ? err.message
          : '無法連線至 MongoDB 伺服器，請確認 Settings > Secrets 中的 MONGODB_URI 設定是否正確。';
      res.status(err instanceof DatabaseConfigError ? 503 : 500).json({
        ok: false,
        error: safeMsg,
      });
    }
  });

  // GET /api/plans - 取得歷史行銷企劃列表（依 createdAt 降冪）
  app.get('/api/plans', async (req: Request, res: Response) => {
    try {
      const db = await getDb();
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
      const filter: Record<string, unknown> = { userUuid: res.locals.userUuid };

      if (rawQ) {
        const regex = new RegExp(escapeRegex(rawQ), 'i');
        filter.$or = [
          { 'property.title': regex },
          { 'property.location': regex },
          { 'strategy.goal': regex },
        ];
      }

      const docs = await db
        .collection('marketing_plans')
        .find(filter)
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray();

      res.json({
        records: docs.map((d) => serializePlanDoc(d as unknown as Record<string, unknown>)),
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // POST /api/plans - 新增一筆行銷企劃至 MongoDB
  app.post('/api/plans', async (req: Request, res: Response) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object' || !body.property || !body.strategy || !body.plan) {
        res.status(400).json({ error: '缺少必要企劃欄位，無法儲存。' });
        return;
      }

      const rawProp = body.property as Record<string, unknown>;
      const rawStrategy = body.strategy as Record<string, unknown>;

      const cleanProperty = {
        title: sanitizeStr(rawProp.title, 300),
        location: sanitizeStr(rawProp.location, 300),
        totalPrice: sanitizeStr(rawProp.totalPrice, 60),
        totalPing: sanitizeStr(rawProp.totalPing, 60),
        mainPing: sanitizeStr(rawProp.mainPing, 60),
        layout: sanitizeStr(rawProp.layout, 80),
        age: sanitizeStr(rawProp.age, 60),
        floor: sanitizeStr(rawProp.floor, 80),
        parking: sanitizeStr(rawProp.parking, 160),
        features: sanitizeStr(rawProp.features, 6000),
        notes: sanitizeStr(rawProp.notes, 2000),
        sourceType:
          rawProp.sourceType === 'url' || rawProp.sourceType === 'brand_api'
            ? rawProp.sourceType
            : 'manual',
        sourceUrl: sanitizeStr(rawProp.sourceUrl, 1000),
        propertyCode: sanitizeStr(rawProp.propertyCode, 100),
        imageCount:
          typeof rawProp.imageCount === 'number' && Number.isFinite(rawProp.imageCount)
            ? Math.max(0, Math.min(4, Math.floor(rawProp.imageCount)))
            : 0,
      };

      const cleanStrategy = {
        goal: sanitizeStr(rawStrategy.goal, 80) || '快速去化（急售）',
        tone: sanitizeStr(rawStrategy.tone, 80) || '專業顧問風',
      };

      if (typeof body.plan !== 'object' || Array.isArray(body.plan)) {
        res.status(400).json({ error: '企劃內容格式不正確。' });
        return;
      }

      const cleanPlan = sanitizeJsonTree(body.plan);
      const now = new Date();
      const planKey = `plan_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const doc = {
        planKey,
        userUuid: res.locals.userUuid,
        property: cleanProperty,
        strategy: cleanStrategy,
        plan: cleanPlan,
        createdAt: now,
        updatedAt: now,
      };

      const db = await getDb();
      const insertRes = await db.collection('marketing_plans').insertOne(doc);

      res.status(201).json({
        record: serializePlanDoc({ _id: insertRes.insertedId, ...doc }),
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // PATCH /api/plans/:id - 更新既有企劃（例如微調重寫文案後同步回存）
  app.patch('/api/plans/:id', async (req: Request, res: Response) => {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      const updatedPlan = req.body?.plan;
      if (!id || !updatedPlan || typeof updatedPlan !== 'object' || Array.isArray(updatedPlan)) {
        res.status(400).json({ error: '更新參數無效。' });
        return;
      }

      const cleanPlan = sanitizeJsonTree(updatedPlan);
      const filter = {
        userUuid: res.locals.userUuid,
        ...(ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { planKey: id }),
      };
      const db = await getDb();
      const result = await db.collection('marketing_plans').findOneAndUpdate(
        filter,
        {
          $set: {
            plan: cleanPlan,
            updatedAt: new Date(),
          },
        },
        { returnDocument: 'after' }
      );

      if (!result) {
        res.status(404).json({ error: '找不到指定的行銷企劃紀錄。' });
        return;
      }

      res.json({
        record: serializePlanDoc(result as unknown as Record<string, unknown>),
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // DELETE /api/plans/:id - 刪除指定歷史企劃
  app.delete('/api/plans/:id', async (req: Request, res: Response) => {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!id) {
        res.status(400).json({ error: '缺少欲刪除的紀錄識別碼。' });
        return;
      }

      const filter = {
        userUuid: res.locals.userUuid,
        ...(ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { planKey: id }),
      };
      const db = await getDb();
      const delRes = await db.collection('marketing_plans').deleteOne(filter);

      if (delRes.deletedCount === 0) {
        res.status(404).json({ error: '找不到欲刪除的紀錄。' });
        return;
      }

      res.json({ deleted: true });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // GET /api/agent-profile - 取得經紀人合規名片設定
  app.get('/api/agent-profile', async (_req: Request, res: Response) => {
    try {
      const db = await getDb();
      const doc = await db.collection('agent_profiles').findOne({ userUuid: res.locals.userUuid });
      if (!doc) {
        res.json({ profile: null });
        return;
      }

      res.json({
        profile: {
          agentName: typeof doc.agentName === 'string' ? doc.agentName : '',
          phone: typeof doc.phone === 'string' ? doc.phone : '',
          lineId: typeof doc.lineId === 'string' ? doc.lineId : '',
          brokerageName: typeof doc.brokerageName === 'string' ? doc.brokerageName : '',
          branchName: typeof doc.branchName === 'string' ? doc.branchName : '',
          licenseNumber: typeof doc.licenseNumber === 'string' ? doc.licenseNumber : '',
          autoAppendSignature:
            typeof doc.autoAppendSignature === 'boolean' ? doc.autoAppendSignature : true,
        },
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // PUT /api/agent-profile - 儲存或更新經紀人合規名片設定
  app.put('/api/agent-profile', async (req: Request, res: Response) => {
    try {
      const body = req.body;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: '名片資料格式不正確。' });
        return;
      }

      const cleanProfile = {
        agentName: sanitizeStr(body.agentName, 100),
        phone: sanitizeStr(body.phone, 60),
        lineId: sanitizeStr(body.lineId, 100),
        brokerageName: sanitizeStr(body.brokerageName, 160),
        branchName: sanitizeStr(body.branchName, 160),
        licenseNumber: sanitizeStr(body.licenseNumber, 160),
        autoAppendSignature: Boolean(body.autoAppendSignature),
      };

      const now = new Date();
      const { userUuid } = res.locals;
      const db = await getDb();
      await db.collection('agent_profiles').updateOne(
        { userUuid },
        {
          $set: {
            ...cleanProfile,
            updatedAt: now,
          },
          $setOnInsert: {
            userUuid,
            profileKey: userUuid,
            createdAt: now,
          },
        },
        { upsert: true }
      );

      res.json({ profile: cleanProfile });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: '找不到指定的 API。' });
  });

  // 啟動時非阻塞初始化 MongoDB 索引
  void initDatabaseOnStartup();

  // Dev vs Production static / Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets')));
    app.use('/src/assets', express.static(path.join(distDir, 'src/assets')));
    app.get(['/', '/index.html'], (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
