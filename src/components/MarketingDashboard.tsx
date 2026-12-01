import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Clapperboard,
  Compass,
  Copy,
  FileDown,
  FileText,
  Instagram,
  Loader2,
  Megaphone,
  MessageSquare,
  Printer,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  Users,
  Wand2,
} from 'lucide-react';
import {
  AgentProfile,
  MarketingPlanResult,
  MarketingStrategy,
  PropertyData,
  RewriteStyle,
} from '../types';
import { buildAgentSignatureBlock, hasAgentSignatureContent } from '../utils/storage';

type DashboardTab =
  | 'positioning'
  | 'personas'
  | 'copies'
  | 'video'
  | 'offline'
  | 'compliance';

interface MarketingDashboardProps {
  property: PropertyData;
  strategy: MarketingStrategy;
  plan: MarketingPlanResult | null;
  agentProfile: AgentProfile;
  isGenerating: boolean;
  errorMessage: string | null;
  onRetryGenerate: () => void;
  onLoadSampleAndDemo: () => void;
  onOpenAgentModal: () => void;
  onCopyMarkdown: () => void;
  onPrintPdf: () => void;
  onRewriteField: (params: {
    key: string;
    content: string;
    style: RewriteStyle;
    contextLabel: string;
    maxCharsHint?: number;
    applyRewrite: (draft: MarketingPlanResult, rewritten: string) => void;
  }) => Promise<void>;
  rewritingKey: string | null;
  onCopyText: (text: string, label: string) => void;
}

interface CopyActionBarProps {
  copyText: string;
  copyLabel: string;
  rewriteKey: string;
  rewriteSource: string;
  contextLabel: string;
  maxCharsHint?: number;
  rewritingKey: string | null;
  onCopy: (text: string, label: string) => void;
  onRewrite: (style: RewriteStyle) => void;
}

const CopyActionBar: React.FC<CopyActionBarProps> = ({
  copyText,
  copyLabel,
  rewriteKey,
  rewritingKey,
  onCopy,
  onRewrite,
}) => {
  const [copied, setCopied] = useState(false);
  const isBusy = rewritingKey === rewriteKey;
  const anyBusy = rewritingKey !== null;

  const handleCopy = () => {
    onCopy(copyText, copyLabel);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-[#ECEFF3]">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 mr-1">
          <Wand2 className="w-3 h-3 text-[#B88A44]" />
          <span>微調重寫</span>
        </span>
        {(
          [
            { style: 'concise', label: '更精簡' },
            { style: 'lively', label: '更活潑' },
            { style: 'professional', label: '更專業' },
          ] as Array<{ style: RewriteStyle; label: string }>
        ).map((opt) => (
          <button
            key={opt.style}
            type="button"
            disabled={anyBusy}
            onClick={() => onRewrite(opt.style)}
            className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-[#F4F6F8] hover:bg-[#0F2540] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-md border border-[#E2E6EC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {opt.label}
          </button>
        ))}
        {isBusy && (
          <span className="inline-flex items-center gap-1 text-[11px] text-[#0F2540] font-medium ml-1">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>重寫中...</span>
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2540] bg-white hover:bg-[#F3F6FA] border border-[#CFD7E2] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-emerald-700" />
            <span className="text-emerald-700">已複製</span>
          </>
        ) : (
          <>
            <Copy className="w-3.5 h-3.5" />
            <span>一鍵複製</span>
          </>
        )}
      </button>
    </div>
  );
};

const MODULE_TABS: Array<{
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'positioning', label: '定位與抗性', icon: Target },
  { id: 'personas', label: '買方畫像', icon: Users },
  { id: 'copies', label: '多平台文案', icon: Megaphone },
  { id: 'video', label: '短影音腳本', icon: Clapperboard },
  { id: 'offline', label: '帶看與線下', icon: Compass },
  { id: 'compliance', label: '合規檢核', icon: ShieldCheck },
];

export const MarketingDashboard: React.FC<MarketingDashboardProps> = ({
  property,
  strategy,
  plan,
  agentProfile,
  isGenerating,
  errorMessage,
  onRetryGenerate,
  onLoadSampleAndDemo,
  onOpenAgentModal,
  onCopyMarkdown,
  onPrintPdf,
  onRewriteField,
  rewritingKey,
  onCopyText,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('positioning');

  const fullSignature = buildAgentSignatureBlock(agentProfile, false);
  const compactSignature = buildAgentSignatureBlock(agentProfile, true);
  const profileConfigured = hasAgentSignatureContent(agentProfile);

  // Loading Skeleton State
  if (isGenerating) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-6 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#ECEFF3]">
          <Loader2 className="w-5 h-5 text-[#0F2540] animate-spin shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-[#0F2540]">
              AI 不動產行銷顧問正在擬定全通路企劃書
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              正在整合屋況條件
              {property.images.length > 0 ? `、${property.images.length} 張現場照片視覺特徵` : ''}
              與台灣房市成交心理，產出六大結構化模組...
            </p>
          </div>
        </div>
        <div className="space-y-4 animate-pulse">
          <div className="h-20 bg-[#F2F4F7] rounded-lg" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-32 bg-[#F2F4F7] rounded-lg" />
            <div className="h-32 bg-[#F2F4F7] rounded-lg" />
          </div>
          <div className="h-44 bg-[#F2F4F7] rounded-lg" />
        </div>
      </div>
    );
  }

  // Error State
  if (errorMessage && !plan) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-red-900">行銷企劃產出失敗</h2>
            <p className="text-sm text-red-800 leading-relaxed">{errorMessage}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onRetryGenerate}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-lg transition-colors cursor-pointer"
        >
          重新產生行銷建議
        </button>
      </div>
    );
  }

  // Empty Initial State
  if (!plan) {
    return (
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-8 flex flex-col justify-between min-h-[540px]">
        <div className="max-w-xl space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#9A7032] tracking-wide">
              全通路不動產行銷顧問工作台
            </p>
            <h2 className="text-2xl font-bold text-[#0F2540] leading-snug text-balance">
              將零散物件資料，轉化為立即可發、合規且具成交力的六大行銷企劃
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              支援網址解析、LINE 配案文智慧拆解、最多 4 張照片視覺分析與品牌系統 API 串接。在左側完成物件資料確認並選擇行銷策略後，右側將即時產出完整執行方案。
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 bg-[#F8F9FB] border border-[#E6EAF0] rounded-lg space-y-1.5">
              <p className="text-xs font-mono font-semibold text-[#9A7032]">01</p>
              <p className="text-sm font-semibold text-[#0F2540]">三管道快速匯入</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                貼上網址、LINE 開發文或品牌物件編號，自動整理成標準表單。
              </p>
            </div>
            <div className="p-4 bg-[#F8F9FB] border border-[#E6EAF0] rounded-lg space-y-1.5">
              <p className="text-xs font-mono font-semibold text-[#9A7032]">02</p>
              <p className="text-sm font-semibold text-[#0F2540]">六大實戰模組</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                抗性轉化話術、買方畫像、FB/IG/LINE 文案、短影音分鏡與帶看動線。
              </p>
            </div>
            <div className="p-4 bg-[#F8F9FB] border border-[#E6EAF0] rounded-lg space-y-1.5">
              <p className="text-xs font-mono font-semibold text-[#9A7032]">03</p>
              <p className="text-sm font-semibold text-[#0F2540]">合規檢核與匯出</p>
              <p className="text-xs text-slate-600 leading-relaxed">
                自動檢核台灣房仲廣告法規，帶入經紀人署名並一鍵匯出 Markdown／PDF。
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onLoadSampleAndDemo}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E3C07B]" />
              <span>帶入竹北高鐵三房範例開始體驗</span>
            </button>
            <button
              type="button"
              onClick={onOpenAgentModal}
              className="px-4 py-2.5 text-xs font-medium text-[#0F2540] bg-white hover:bg-[#F3F6FA] border border-[#CFD7E2] rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#B88A44]" />
              <span>{profileConfigured ? '檢視經紀人合規名片' : '先設定經紀人合規名片'}</span>
            </button>
          </div>
        </div>

        <div className="pt-6 mt-8 border-t border-[#ECEFF3] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>所有企劃紀錄與經紀人名片皆由後端同步保存於 MongoDB 資料庫，支援單段文案一鍵微調重寫</span>
          <span>遵循《不動產經紀業管理條例》廣告檢核要點</span>
        </div>
      </div>
    );
  }

  // Helper to construct complete FB / IG / LINE strings with optional agent signature
  const fbFullText = [
    plan.copies.facebook.hook,
    plan.copies.facebook.body,
    plan.copies.facebook.cta,
    fullSignature,
  ]
    .filter(Boolean)
    .join('\n\n');

  const igFullText = [
    plan.copies.instagram.caption,
    fullSignature,
    plan.copies.instagram.hashtags.join(' '),
  ]
    .filter(Boolean)
    .join('\n\n');

  const lineBuyerFullText = compactSignature
    ? `${plan.copies.lineMessage.buyerBroadcast}\n${compactSignature}`
    : plan.copies.lineMessage.buyerBroadcast;

  const linePeerFullText = compactSignature
    ? `${plan.copies.lineMessage.peerCoBroke}\n${compactSignature}`
    : plan.copies.lineMessage.peerCoBroke;

  const shortVideoCopyText = [
    `【短影音腳本】${property.title || '物件介紹'}（${plan.shortVideo.durationSummary}）`,
    `黃金前3秒 Hook：${plan.shortVideo.hook3Sec}`,
    `配樂建議：${plan.shortVideo.bgmSuggestion}`,
    '',
    ...plan.shortVideo.scenes.map(
      (s) =>
        `[${s.timeRange}] ${s.shotType}\n畫面：${s.visualAction}\n口播：${s.voiceover}\n字幕：${s.onScreenText}`
    ),
  ].join('\n');

  const complianceActionCount = plan.compliance.checklist.filter(
    (c) => c.status === 'action_required'
  ).length;

  return (
    <div className="space-y-4">
      {/* Inline error notice if a rewrite or retry failed while an existing plan is visible */}
      {errorMessage && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Plan Summary Header & Export Bar */}
      <div className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-[#0F2540] leading-snug truncate">
              {property.title || '不動產物件行銷企劃書'}
            </h2>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1">
              {property.location && <span>{property.location}</span>}
              {property.totalPrice && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums font-semibold text-[#9A7032]">
                    {property.totalPrice} 萬
                  </span>
                </>
              )}
              {property.totalPing && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{property.totalPing} 坪</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{strategy.goal}</span>
              <span aria-hidden="true">·</span>
              <span>{strategy.tone}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCopyMarkdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2540] bg-[#F4F6F8] hover:bg-[#E7ECF2] border border-[#DCE2EA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>複製 Markdown</span>
            </button>
            <button
              type="button"
              onClick={onPrintPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>列印／存 PDF</span>
            </button>
          </div>
        </div>

        {/* 6-Module Navigation Tabs */}
        <div
          role="tablist"
          aria-label="六大行銷企劃模組"
          className="flex items-center gap-1 overflow-x-auto pb-0.5 border-t border-[#ECEFF3] pt-3 panel-scroll"
        >
          {MODULE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0F2540] text-white'
                    : 'text-slate-600 hover:text-[#0F2540] hover:bg-[#F3F5F8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {tab.id === 'compliance' && complianceActionCount > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active ? 'text-[#E3C07B]' : 'text-amber-700 font-semibold'
                    }`}
                  >
                    ({complianceActionCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ====================================================================
       * MODULE 1: 物件定位與抗性轉化
       * ==================================================================== */}
      {activeTab === 'positioning' && (
        <div className="space-y-4">
          {/* Core Slogan & USP */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
            <p className="text-xs font-semibold text-[#9A7032]">一句話核心定位（Slogan）</p>
            <h3 className="text-xl font-bold text-[#0F2540] mt-1.5 leading-snug text-balance">
              「{plan.positioning.slogan}」
            </h3>

            <div className="mt-5 pt-4 border-t border-[#ECEFF3]">
              <h4 className="text-xs font-semibold text-slate-700 mb-3">核心賣點（USP）</h4>
              <ol className="space-y-2.5">
                {plan.positioning.uspList.map((usp, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-800">
                    <span className="font-mono tabular-nums text-xs font-semibold text-[#9A7032] mt-0.5 shrink-0">
                      0{idx + 1}.
                    </span>
                    <span className="leading-relaxed">{usp}</span>
                  </li>
                ))}
              </ol>
            </div>

            <CopyActionBar
              copyText={`核心定位：${plan.positioning.slogan}\n\n核心賣點：\n${plan.positioning.uspList.map((u, i) => `${i + 1}. ${u}`).join('\n')}`}
              copyLabel="核心定位與賣點"
              rewriteKey="slogan"
              rewriteSource={plan.positioning.slogan}
              contextLabel="物件一句話核心定位 Slogan"
              rewritingKey={rewritingKey}
              onCopy={onCopyText}
              onRewrite={(style) =>
                onRewriteField({
                  key: 'slogan',
                  content: plan.positioning.slogan,
                  style,
                  contextLabel: '物件一句話核心定位 Slogan（請僅輸出單一句精煉標語）',
                  applyRewrite: (draft, rewritten) => {
                    draft.positioning.slogan = rewritten.replace(/^[「『"']|[」』"']$/g, '');
                  },
                })
              }
            />
          </section>

          {/* Multimodal Photo Insights (when photos were uploaded) */}
          {plan.positioning.photoInsights && plan.positioning.photoInsights.length > 0 && (
            <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#B88A44]" />
                <h3 className="text-sm font-semibold text-[#0F2540]">
                  現場照片多模態分析（裝潢・採光・空間亮點）
                </h3>
              </div>
              <ul className="space-y-2">
                {plan.positioning.photoInsights.map((insight, idx) => (
                  <li key={idx} className="text-sm text-slate-700 leading-relaxed flex items-start gap-2.5">
                    <span className="font-mono text-xs text-[#9A7032] mt-1 shrink-0">—</span>
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Objection Handling Scripts */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#0F2540]">抗性轉化實戰話術</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                針對屋齡、樓層、總價、車位或屋況等潛在缺點，提供帶看時可直接應對的轉念話術
              </p>
            </div>

            <div className="divide-y divide-[#ECEFF3]">
              {plan.positioning.objectionHandling.map((item, idx) => (
                <div key={idx} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#0F2540]">
                      抗性 {idx + 1}：{item.objection}
                    </p>
                    <span className="text-xs text-[#9A7032] font-medium">
                      轉念切角：{item.reframingStrategy}
                    </span>
                  </div>
                  <p className="mt-2.5 p-3.5 bg-[#F8F9FB] rounded-lg text-sm text-slate-800 leading-relaxed">
                    「{item.script}」
                  </p>
                  <CopyActionBar
                    copyText={`【買方抗性】${item.objection}\n【轉念切角】${item.reframingStrategy}\n【應對話術】${item.script}`}
                    copyLabel={`抗性轉化話術 ${idx + 1}`}
                    rewriteKey={`objection_${idx}`}
                    rewriteSource={item.script}
                    contextLabel={`針對「${item.objection}」的房仲帶看口語應對話術`}
                    rewritingKey={rewritingKey}
                    onCopy={onCopyText}
                    onRewrite={(style) =>
                      onRewriteField({
                        key: `objection_${idx}`,
                        content: item.script,
                        style,
                        contextLabel: `針對買方抗性「${item.objection}」的實戰口語應對話術`,
                        applyRewrite: (draft, rewritten) => {
                          draft.positioning.objectionHandling[idx].script = rewritten.replace(
                            /^[「『"']|[」』"']$/g,
                            ''
                          );
                        },
                      })
                    }
                  />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ====================================================================
       * MODULE 2: 精準買方畫像（Target Persona）
       * ==================================================================== */}
      {activeTab === 'personas' && (
        <div className="space-y-4">
          {plan.personas.map((persona, idx) => (
            <section
              key={idx}
              className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
                <h3 className="text-base font-bold text-[#0F2540]">
                  0{idx + 1}. {persona.name}
                </h3>
                <span className="text-xs text-slate-500">優先成交目標客群</span>
              </div>

              <p className="text-sm text-slate-700 leading-relaxed">{persona.demographic}</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-slate-600">購屋痛點</h4>
                  <ul className="space-y-1.5 text-sm text-slate-800">
                    {persona.painPoints.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-slate-400 shrink-0">•</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-slate-600">成交決策關鍵</h4>
                  <ul className="space-y-1.5 text-sm text-slate-800">
                    {persona.decisionDrivers.map((drv, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="text-[#B88A44] shrink-0">•</span>
                        <span>{drv}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3.5 bg-[#F8F9FB] rounded-lg space-y-1">
                <span className="text-xs font-semibold text-[#9A7032]">建議溝通與廣告切入點</span>
                <p className="text-sm text-slate-800 leading-relaxed">{persona.approachAngle}</p>
              </div>
            </section>
          ))}
        </div>
      )}

      {/* ====================================================================
       * MODULE 3: 多平台行銷文案（FB / IG / LINE / 售屋平台標題）
       * ==================================================================== */}
      {activeTab === 'copies' && (
        <div className="space-y-4">
          {/* Broker Signature Reminder Banner */}
          <div className="bg-white border border-[#E2E6EC] rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              {profileConfigured && agentProfile.autoAppendSignature
                ? `已啟用經紀人合規署名自動帶入（${agentProfile.brokerageName || agentProfile.agentName}），複製文案將一併包含。`
                : '尚未啟用或填寫經紀人合規名片，建議設定經紀業與證照字號以符合廣告揭露規範。'}
            </span>
            <button
              type="button"
              onClick={onOpenAgentModal}
              className="font-semibold text-[#0F2540] hover:text-[#9A7032] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profileConfigured ? '調整名片設定' : '前往設定名片'}
            </button>
          </div>

          {/* 3-1: Facebook Post */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F2540]" />
                <h3 className="text-sm font-semibold text-[#0F2540]">Facebook 貼文</h3>
              </div>
              <span className="text-xs text-slate-500">吸睛開頭 · 重點條列 · 行動呼籲 CTA</span>
            </div>
            <div className="mt-3.5 space-y-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
              <p className="font-semibold text-[#0F2540]">{plan.copies.facebook.hook}</p>
              <p>{plan.copies.facebook.body}</p>
              <p className="font-medium text-[#0F2540]">{plan.copies.facebook.cta}</p>
              {fullSignature && (
                <p className="text-xs text-slate-500 pt-1">{fullSignature}</p>
              )}
            </div>
            <CopyActionBar
              copyText={fbFullText}
              copyLabel="Facebook 貼文"
              rewriteKey="copy_fb"
              rewriteSource={`${plan.copies.facebook.hook}\n\n${plan.copies.facebook.body}\n\n${plan.copies.facebook.cta}`}
              contextLabel="Facebook 房產貼文（含吸睛開頭、條列重點與 CTA）"
              rewritingKey={rewritingKey}
              onCopy={onCopyText}
              onRewrite={(style) =>
                onRewriteField({
                  key: 'copy_fb',
                  content: `${plan.copies.facebook.hook}\n\n${plan.copies.facebook.body}\n\n${plan.copies.facebook.cta}`,
                  style,
                  contextLabel: 'Facebook 不動產行銷貼文',
                  applyRewrite: (draft, rewritten) => {
                    const blocks = rewritten.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
                    if (blocks.length >= 3) {
                      draft.copies.facebook.hook = blocks[0];
                      draft.copies.facebook.cta = blocks[blocks.length - 1];
                      draft.copies.facebook.body = blocks.slice(1, -1).join('\n\n');
                    } else {
                      draft.copies.facebook.hook = blocks[0] || '';
                      draft.copies.facebook.body = blocks.slice(1).join('\n\n');
                      draft.copies.facebook.cta = '';
                    }
                  },
                })
              }
            />
          </section>

          {/* 3-2: Instagram Carousel Post */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
              <div className="flex items-center gap-2">
                <Instagram className="w-4 h-4 text-[#0F2540]" />
                <h3 className="text-sm font-semibold text-[#0F2540]">Instagram 輪播圖與貼文</h3>
              </div>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {plan.copies.instagram.carouselSlides.length} 頁輪播字卡
              </span>
            </div>

            <div className="mt-3.5 space-y-4">
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-600">輪播圖分頁文字建議</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {plan.copies.instagram.carouselSlides.map((slide, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 bg-[#F8F9FB] rounded-lg text-xs text-slate-800 leading-relaxed"
                    >
                      <span className="font-mono font-semibold text-[#9A7032] mr-1.5">
                        P{idx + 1}
                      </span>
                      <span>{slide}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                <p>{plan.copies.instagram.caption}</p>
                {fullSignature && <p className="text-xs text-slate-500">{fullSignature}</p>}
                <p className="text-xs text-[#234A78] leading-relaxed">
                  {plan.copies.instagram.hashtags.join(' ')}
                </p>
              </div>
            </div>

            <CopyActionBar
              copyText={igFullText}
              copyLabel="Instagram 貼文與 Hashtag"
              rewriteKey="copy_ig"
              rewriteSource={plan.copies.instagram.caption}
              contextLabel="Instagram 房產貼文主文（不含 Hashtag）"
              rewritingKey={rewritingKey}
              onCopy={onCopyText}
              onRewrite={(style) =>
                onRewriteField({
                  key: 'copy_ig',
                  content: plan.copies.instagram.caption,
                  style,
                  contextLabel: 'Instagram 房產輪播貼文主文',
                  applyRewrite: (draft, rewritten) => {
                    draft.copies.instagram.caption = rewritten;
                  },
                })
              }
            />
          </section>

          {/* 3-3: LINE Broadcasts (<= 150 chars each) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEFF3]">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#0F2540]" />
                    <h3 className="text-sm font-semibold text-[#0F2540]">LINE 潛在買方推播</h3>
                  </div>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      plan.copies.lineMessage.buyerBroadcast.length > 150
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {plan.copies.lineMessage.buyerBroadcast.length} / 150 字
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {plan.copies.lineMessage.buyerBroadcast}
                </p>
                {compactSignature && (
                  <p className="mt-2 text-xs text-slate-500">{compactSignature}</p>
                )}
              </div>
              <CopyActionBar
                copyText={lineBuyerFullText}
                copyLabel="LINE 買方推播短訊"
                rewriteKey="copy_line_buyer"
                rewriteSource={plan.copies.lineMessage.buyerBroadcast}
                contextLabel="發送給潛在買方的 LINE 推播短訊"
                maxCharsHint={150}
                rewritingKey={rewritingKey}
                onCopy={onCopyText}
                onRewrite={(style) =>
                  onRewriteField({
                    key: 'copy_line_buyer',
                    content: plan.copies.lineMessage.buyerBroadcast,
                    style,
                    contextLabel: '發送給潛在買方的 LINE 推播短訊',
                    maxCharsHint: 145,
                    applyRewrite: (draft, rewritten) => {
                      draft.copies.lineMessage.buyerBroadcast = rewritten;
                    },
                  })
                }
              />
            </section>

            <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#ECEFF3]">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#0F2540]" />
                    <h3 className="text-sm font-semibold text-[#0F2540]">LINE 同業配案短訊</h3>
                  </div>
                  <span
                    className={`text-xs font-mono tabular-nums ${
                      plan.copies.lineMessage.peerCoBroke.length > 150
                        ? 'text-amber-700 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {plan.copies.lineMessage.peerCoBroke.length} / 150 字
                  </span>
                </div>
                <p className="mt-3 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {plan.copies.lineMessage.peerCoBroke}
                </p>
                {compactSignature && (
                  <p className="mt-2 text-xs text-slate-500">{compactSignature}</p>
                )}
              </div>
              <CopyActionBar
                copyText={linePeerFullText}
                copyLabel="LINE 同業配案短訊"
                rewriteKey="copy_line_peer"
                rewriteSource={plan.copies.lineMessage.peerCoBroke}
                contextLabel="發送給房仲同業配案群組的 LINE 短訊"
                maxCharsHint={150}
                rewritingKey={rewritingKey}
                onCopy={onCopyText}
                onRewrite={(style) =>
                  onRewriteField({
                    key: 'copy_line_peer',
                    content: plan.copies.lineMessage.peerCoBroke,
                    style,
                    contextLabel: '發送給房仲同業配案群組的 LINE 短訊',
                    maxCharsHint: 145,
                    applyRewrite: (draft, rewritten) => {
                      draft.copies.lineMessage.peerCoBroke = rewritten;
                    },
                  })
                }
              />
            </section>
          </div>

          {/* 3-4: 5 High-CTR Portal Titles */}
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
              <h3 className="text-sm font-semibold text-[#0F2540]">
                售屋平台高點擊標題（5 組不同切角）
              </h3>
              <span className="text-xs text-slate-500">適用 591・樂屋網・好房網・官網</span>
            </div>
            <div className="divide-y divide-[#ECEFF3] mt-1">
              {plan.copies.portalTitles.map((item, idx) => (
                <div
                  key={idx}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0 space-y-0.5">
                    <span className="text-[11px] font-semibold text-[#9A7032]">
                      切角 0{idx + 1} · {item.angle}
                    </span>
                    <p className="text-sm font-medium text-[#0F2540]">{item.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCopyText(item.title, `平台標題 ${idx + 1}`)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-[#0F2540] bg-[#F4F6F8] hover:bg-[#E7ECF2] rounded border border-[#E2E6EC] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>複製</span>
                  </button>
                </div>
              ))}
            </div>
            <CopyActionBar
              copyText={plan.copies.portalTitles
                .map((t, i) => `${i + 1}. 【${t.angle}】${t.title}`)
                .join('\n')}
              copyLabel="全部 5 組平台標題"
              rewriteKey="copy_portal_titles"
              rewriteSource={plan.copies.portalTitles
                .map((t) => `${t.angle}｜${t.title}`)
                .join('\n')}
              contextLabel="5 組不同切角的台灣售屋平台高點擊標題（請保留「切角｜標題」每行一組共 5 行）"
              rewritingKey={rewritingKey}
              onCopy={onCopyText}
              onRewrite={(style) =>
                onRewriteField({
                  key: 'copy_portal_titles',
                  content: plan.copies.portalTitles
                    .map((t) => `${t.angle}｜${t.title}`)
                    .join('\n'),
                  style,
                  contextLabel:
                    '5 組不同切角的售屋平台高點擊標題，請嚴格維持每行「切角｜標題」共 5 行格式',
                  applyRewrite: (draft, rewritten) => {
                    const parsed = rewritten
                      .split('\n')
                      .map((line) => line.replace(/^\d+[.、)\s]+/, '').trim())
                      .filter(Boolean)
                      .slice(0, 5)
                      .map((line, i) => {
                        const parts = line.split(/[｜|:：]/);
                        if (parts.length >= 2) {
                          return {
                            angle: parts[0].trim(),
                            title: parts.slice(1).join('｜').trim(),
                          };
                        }
                        return {
                          angle: draft.copies.portalTitles[i]?.angle || `切角 ${i + 1}`,
                          title: line,
                        };
                      });
                    if (parsed.length > 0) {
                      draft.copies.portalTitles = parsed;
                    }
                  },
                })
              }
            />
          </section>
        </div>
      )}

      {/* ====================================================================
       * MODULE 4: 短影音腳本（Reels / TikTok / Shorts）
       * ==================================================================== */}
      {activeTab === 'video' && (
        <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
            <div>
              <h3 className="text-base font-bold text-[#0F2540]">
                30–45 秒短影音分鏡腳本（Reels / TikTok / Shorts）
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                建議片長：{plan.shortVideo.durationSummary} · 配樂建議：{plan.shortVideo.bgmSuggestion}
              </p>
            </div>
          </div>

          <div className="p-4 bg-[#F8F9FB] border border-[#E2E6EC] rounded-lg space-y-1">
            <span className="text-xs font-semibold text-[#9A7032]">黃金前 3 秒留人 Hook</span>
            <p className="text-sm font-semibold text-[#0F2540] leading-relaxed">
              「{plan.shortVideo.hook3Sec}」
            </p>
          </div>

          {/* Storyboard Table */}
          <div className="overflow-x-auto border border-[#E2E6EC] rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F6F8] text-slate-600 border-b border-[#E2E6EC]">
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">秒數</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">運鏡建議</th>
                  <th className="py-2.5 px-3 font-semibold min-w-[160px]">畫面內容</th>
                  <th className="py-2.5 px-3 font-semibold min-w-[190px]">口播台詞</th>
                  <th className="py-2.5 px-3 font-semibold min-w-[130px]">螢幕字幕重點</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEFF3] text-slate-800">
                {plan.shortVideo.scenes.map((scene, idx) => (
                  <tr key={idx} className="hover:bg-[#FAFBFC] align-top">
                    <td className="py-3 px-3 font-mono tabular-nums font-semibold text-[#0F2540] whitespace-nowrap">
                      {scene.timeRange}
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{scene.shotType}</td>
                    <td className="py-3 px-3 leading-relaxed">{scene.visualAction}</td>
                    <td className="py-3 px-3 leading-relaxed text-[#0F2540]">{scene.voiceover}</td>
                    <td className="py-3 px-3 font-semibold text-[#9A7032]">{scene.onScreenText}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <CopyActionBar
            copyText={shortVideoCopyText}
            copyLabel="短影音完整分鏡腳本"
            rewriteKey="video_hook"
            rewriteSource={plan.shortVideo.hook3Sec}
            contextLabel="房產短影音黃金前 3 秒吸睛 Hook 開場白（一句話）"
            rewritingKey={rewritingKey}
            onCopy={onCopyText}
            onRewrite={(style) =>
              onRewriteField({
                key: 'video_hook',
                content: plan.shortVideo.hook3Sec,
                style,
                contextLabel: '30秒房產短影音的黃金前3秒 Hook 開場口播台詞',
                applyRewrite: (draft, rewritten) => {
                  draft.shortVideo.hook3Sec = rewritten.replace(/^[「『"']|[」』"']$/g, '');
                },
              })
            }
          />
        </section>
      )}

      {/* ====================================================================
       * MODULE 5: 線下與帶看行銷策略
       * ==================================================================== */}
      {activeTab === 'offline' && (
        <div className="space-y-4">
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-[#0F2540]">現場帶看動線與亮點鋪陳</h3>
            <div className="divide-y divide-[#ECEFF3]">
              {plan.offlineStrategy.viewingRoute.map((step, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                  <span className="font-mono tabular-nums text-xs font-semibold text-[#9A7032] whitespace-nowrap mt-0.5">
                    {step.step}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[#0F2540]">{step.zone}</p>
                    <p className="text-sm text-slate-700 leading-relaxed">{step.highlightAction}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0F2540]">拍照／拍片取景重點</h3>
            <ul className="space-y-2 text-sm text-slate-800">
              {plan.offlineStrategy.shootingTips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="font-mono tabular-nums text-xs text-[#9A7032] mt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#0F2540]">商圈與社區推廣做法</h3>
            <div className="divide-y divide-[#ECEFF3]">
              {plan.offlineStrategy.communityOutreach.map((item, idx) => (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <p className="text-sm font-semibold text-[#0F2540]">{item.channel}</p>
                  <p className="text-sm text-slate-700 leading-relaxed">{item.tactic}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ====================================================================
       * MODULE 6: 房仲廣告合規檢核提醒
       * ==================================================================== */}
      {activeTab === 'compliance' && (
        <div className="space-y-4">
          <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-[#ECEFF3]">
              <div>
                <h3 className="text-base font-bold text-[#0F2540]">
                  台灣不動產廣告合規檢核提醒
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {plan.compliance.overallNote}
                </p>
              </div>
              {!profileConfigured && (
                <button
                  type="button"
                  onClick={onOpenAgentModal}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  補齊經紀業與證照資訊
                </button>
              )}
            </div>

            <div className="divide-y divide-[#ECEFF3]">
              {plan.compliance.checklist.map((item, idx) => {
                const isPass = item.status === 'pass';
                const isAction = item.status === 'action_required';
                return (
                  <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {isPass ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                        ) : isAction ? (
                          <AlertCircle className="w-4 h-4 text-red-700 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                        )}
                        <span className="text-sm font-semibold text-[#0F2540]">
                          {item.category}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            isPass
                              ? 'text-emerald-700'
                              : isAction
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {isPass ? '合規確認' : isAction ? '發布前必補' : '發布前核對'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-500">{item.regulationRef}</span>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed pl-6">{item.detail}</p>
                    <p className="text-xs text-slate-600 bg-[#F8F9FB] rounded-md px-3 py-2 ml-6">
                      <strong className="text-[#0F2540]">建議處理：</strong>
                      {item.suggestedFix}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
