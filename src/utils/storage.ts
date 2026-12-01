import { AgentProfile, HistoryRecord, MarketingPlanResult, MarketingStrategy, PropertyData } from '../types';

const HISTORY_STORAGE_KEY = 'cefang_marketing_history_v1';
const AGENT_PROFILE_KEY = 'cefang_agent_profile_v1';
const MAX_HISTORY_ITEMS = 25;

export const DEFAULT_AGENT_PROFILE: AgentProfile = {
  agentName: '',
  phone: '',
  lineId: '',
  brokerageName: '',
  branchName: '',
  licenseNumber: '',
  autoAppendSignature: true,
};

export function loadAgentProfile(): AgentProfile {
  try {
    const raw = window.localStorage.getItem(AGENT_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_AGENT_PROFILE };
    return { ...DEFAULT_AGENT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_AGENT_PROFILE };
  }
}

export function saveAgentProfile(profile: AgentProfile): void {
  try {
    window.localStorage.setItem(AGENT_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

export function hasAgentSignatureContent(profile: AgentProfile): boolean {
  return Boolean(
    profile.agentName.trim() ||
      profile.phone.trim() ||
      profile.lineId.trim() ||
      profile.brokerageName.trim() ||
      profile.licenseNumber.trim()
  );
}

/**
 * 依據台灣不動產經紀業管理條例規範格式，組合合規廣告揭露署名區塊。
 */
export function buildAgentSignatureBlock(profile: AgentProfile, compact = false): string {
  if (!profile.autoAppendSignature) return '';

  const hasAny = hasAgentSignatureContent(profile);
  if (!hasAny) return '';

  if (compact) {
    const parts = [
      profile.agentName ? `賞屋專線：${profile.agentName}` : '賞屋洽詢',
      profile.phone ? profile.phone : '',
      profile.lineId ? `LINE：${profile.lineId}` : '',
      profile.brokerageName
        ? `${profile.brokerageName}${profile.branchName ? `（${profile.branchName}）` : ''}`
        : '',
      profile.licenseNumber ? `證號：${profile.licenseNumber}` : '',
    ].filter(Boolean);
    return parts.join('｜');
  }

  const lines: string[] = ['────────────────'];
  if (profile.agentName || profile.phone) {
    lines.push(
      `預約賞屋｜${[profile.agentName, profile.phone].filter(Boolean).join(' ')}`
    );
  }
  if (profile.lineId) {
    lines.push(`LINE 諮詢｜${profile.lineId}`);
  }
  if (profile.brokerageName || profile.branchName) {
    lines.push(
      `經紀業｜${[profile.brokerageName, profile.branchName].filter(Boolean).join(' ')}`
    );
  }
  if (profile.licenseNumber) {
    lines.push(`證照字號｜${profile.licenseNumber}`);
  }
  return lines.join('\n');
}

export function loadHistoryRecords(): HistoryRecord[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveHistoryRecords(records: HistoryRecord[]): void {
  const trimmed = records.slice(0, MAX_HISTORY_ITEMS);
  try {
    window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // 若超出容量上限，僅保留最新 10 筆
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed.slice(0, 10)));
    } catch {
      // Ignore persistent storage errors
    }
  }
}

export function createHistoryRecord(
  property: PropertyData,
  strategy: MarketingStrategy,
  plan: MarketingPlanResult
): HistoryRecord {
  const { images, ...propertyWithoutImages } = property;
  return {
    id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
    property: {
      ...propertyWithoutImages,
      imageCount: images.length,
    },
    strategy,
    plan,
  };
}

export function formatTaipeiDateTime(isoStr: string): string {
  try {
    return new Intl.DateTimeFormat('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(isoStr));
  } catch {
    return isoStr;
  }
}

/**
 * 將完整六大行銷模組匯出為結構清晰的 Markdown 企劃書文件
 */
export function buildMarketingPlanMarkdown(
  property: PropertyData,
  strategy: MarketingStrategy,
  plan: MarketingPlanResult,
  profile: AgentProfile
): string {
  const signatureBlock = buildAgentSignatureBlock(profile, false);
  const compactSig = buildAgentSignatureBlock(profile, true);

  const lines: string[] = [
    `# 不動產物件全通路行銷企劃書：${property.title || '未命名物件'}`,
    '',
    `> 產出時間：${formatTaipeiDateTime(new Date().toISOString())}｜行銷目標：${strategy.goal}｜文案風格：${strategy.tone}`,
    '',
    '## 物件基本檔案',
    `- **案名／社區**：${property.title || '未填寫'}`,
    `- **地區與地址**：${property.location || '未填寫'}`,
    `- **開價總價**：${property.totalPrice ? `${property.totalPrice} 萬` : '未填寫'}`,
    `- **坪數資訊**：總建坪 ${property.totalPing || '—'} 坪 ／ 主建物 ${property.mainPing || '—'} 坪`,
    `- **格局／屋齡／樓層**：${property.layout || '—'} ／ ${property.age || '—'} ／ ${property.floor || '—'}`,
    `- **車位**：${property.parking || '—'}`,
    property.notes ? `- **特殊備註**：${property.notes}` : '',
    '',
    '---',
    '',
    '## 一、物件定位與抗性轉化',
    `### 核心定位 Slogan`,
    `**「${plan.positioning.slogan}」**`,
    '',
    '### 核心賣點（USP）',
    ...plan.positioning.uspList.map((u, i) => `${i + 1}. ${u}`),
    '',
  ];

  if (plan.positioning.photoInsights && plan.positioning.photoInsights.length > 0) {
    lines.push('### 現場照片視覺亮點解析');
    lines.push(...plan.positioning.photoInsights.map((p) => `- ${p}`));
    lines.push('');
  }

  lines.push('### 抗性轉化實戰話術');
  for (const item of plan.positioning.objectionHandling) {
    lines.push(`- **潛在抗性**：${item.objection}`);
    lines.push(`  - 轉念切角：${item.reframingStrategy}`);
    lines.push(`  - 實戰話術：「${item.script}」`);
  }

  lines.push('', '---', '', '## 二、精準買方畫像（Target Persona）');
  plan.personas.forEach((p, idx) => {
    lines.push(`### 客群 ${idx + 1}：${p.name}`);
    lines.push(`- **背景輪廓**：${p.demographic}`);
    lines.push(`- **購屋痛點**：${p.painPoints.join('；')}`);
    lines.push(`- **決策關鍵**：${p.decisionDrivers.join('；')}`);
    lines.push(`- **建議切入點**：${p.approachAngle}`);
    lines.push('');
  });

  lines.push('---', '', '## 三、多平台行銷文案');
  lines.push('### Facebook 貼文');
  lines.push(plan.copies.facebook.hook);
  lines.push('');
  lines.push(plan.copies.facebook.body);
  lines.push('');
  lines.push(plan.copies.facebook.cta);
  if (signatureBlock) {
    lines.push('', signatureBlock);
  }

  lines.push('', '### Instagram 輪播貼文');
  plan.copies.instagram.carouselSlides.forEach((slide, idx) => {
    lines.push(`- **Slide ${idx + 1}**：${slide}`);
  });
  lines.push('');
  lines.push(plan.copies.instagram.caption);
  if (signatureBlock) {
    lines.push('', signatureBlock);
  }
  lines.push('', plan.copies.instagram.hashtags.join(' '));

  lines.push('', '### LINE 推播短訊（150 字內）');
  lines.push(`- **潛在買方推播**：\n${plan.copies.lineMessage.buyerBroadcast}${compactSig ? `\n${compactSig}` : ''}`);
  lines.push(`- **同業配案短訊**：\n${plan.copies.lineMessage.peerCoBroke}${compactSig ? `\n${compactSig}` : ''}`);

  lines.push('', '### 售屋平台高點擊標題（5 組切角）');
  plan.copies.portalTitles.forEach((t, idx) => {
    lines.push(`${idx + 1}. 【${t.angle}】${t.title}`);
  });

  lines.push('', '---', '', '## 四、短影音腳本（Reels / TikTok / Shorts）');
  lines.push(`- **建議片長**：${plan.shortVideo.durationSummary}`);
  lines.push(`- **黃金前 3 秒 Hook**：${plan.shortVideo.hook3Sec}`);
  lines.push(`- **配樂風格建議**：${plan.shortVideo.bgmSuggestion}`);
  lines.push('');
  lines.push('| 秒數 | 運鏡建議 | 畫面內容 | 口播台詞 | 螢幕字幕重點 |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const s of plan.shortVideo.scenes) {
    lines.push(
      `| ${s.timeRange} | ${s.shotType} | ${s.visualAction} | ${s.voiceover} | ${s.onScreenText} |`
    );
  }

  lines.push('', '---', '', '## 五、線下與帶看行銷策略');
  lines.push('### 現場帶看動線與亮點鋪陳');
  for (const r of plan.offlineStrategy.viewingRoute) {
    lines.push(`- **${r.step}｜${r.zone}**：${r.highlightAction}`);
  }
  lines.push('', '### 拍照與拍片取景重點');
  lines.push(...plan.offlineStrategy.shootingTips.map((tip) => `- ${tip}`));
  lines.push('', '### 商圈與社區推廣做法');
  for (const c of plan.offlineStrategy.communityOutreach) {
    lines.push(`- **${c.channel}**：${c.tactic}`);
  }

  lines.push('', '---', '', '## 六、台灣房仲廣告合規檢核提醒');
  lines.push(`> ${plan.compliance.overallNote}`);
  lines.push('');
  for (const item of plan.compliance.checklist) {
    const label =
      item.status === 'pass'
        ? '合規提醒'
        : item.status === 'warning'
          ? '留意核對'
          : '發布前必補';
    lines.push(`- **[${label}] ${item.category}**（${item.regulationRef}）`);
    lines.push(`  - 檢核說明：${item.detail}`);
    lines.push(`  - 建議做法：${item.suggestedFix}`);
  }

  if (signatureBlock) {
    lines.push('', '---', '', '## 經紀人資訊', signatureBlock);
  }

  return lines.filter((line) => line !== undefined).join('\n');
}

/**
 * 壓縮並轉換使用者上傳圖片為 Base64（最長邊 1024px，確保多模態分析清晰且不超出傳輸上限）
 */
export function compressImageFile(
  file: File
): Promise<{ mimeType: string; base64Data: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('僅支援上傳圖片檔案（JPG、PNG、WebP）。'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗，請重試。'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('無法解析此圖片格式，請更換其他照片。'));
      img.onload = () => {
        const maxSide = 1024;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('瀏覽器畫布初始化失敗。'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = 'image/jpeg';
        const previewUrl = canvas.toDataURL(mimeType, 0.82);
        const base64Data = previewUrl.split(',')[1] || '';
        resolve({ mimeType, base64Data, previewUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
