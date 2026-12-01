import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  BadgeCheck,
  Clock,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AgentProfile, HistoryRecord, MarketingPlanResult, MarketingStrategy, PropertyData } from '../types';
import {
  buildAgentSignatureBlock,
  formatTaipeiDateTime,
} from '../utils/storage';

/* ============================================================================
 * 1. Broker / Agent Business Card Profile Modal (台灣房仲合規名片設定 - MongoDB)
 * ============================================================================ */
interface AgentProfileModalProps {
  isOpen: boolean;
  profile: AgentProfile;
  isLoading: boolean;
  isSaving: boolean;
  errorMessage: string | null;
  onRetryLoad: () => void;
  onSave: (profile: AgentProfile) => Promise<boolean>;
  onClose: () => void;
}

export const AgentProfileModal: React.FC<AgentProfileModalProps> = ({
  isOpen,
  profile,
  isLoading,
  isSaving,
  errorMessage,
  onRetryLoad,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AgentProfile>(profile);

  React.useEffect(() => {
    if (isOpen) {
      setDraft(profile);
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const previewBlock = buildAgentSignatureBlock({ ...draft, autoAppendSignature: true }, false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onSave(draft);
    if (ok) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091729]/50 backdrop-blur-[1px] flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agent-profile-title"
    >
      <div className="bg-white border border-[#E2E6EC] rounded-xl w-full max-w-lg overflow-hidden shadow-xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ECEFF3]">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#B88A44]" />
            <h2 id="agent-profile-title" className="text-base font-semibold text-[#0F2540]">
              經紀人名片與廣告合規署名設定
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            依台灣《不動產經紀業管理條例》規定，公開刊登不動產廣告須註明經紀業名稱。設定將同步儲存至 MongoDB 資料庫，並自動帶入 FB／IG／LINE 複製文案底部與匯出企劃書頁尾。
          </p>

          {isLoading && (
            <div className="p-3 bg-[#F8F9FB] border border-[#E2E6EC] rounded-lg flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-[#0F2540]" />
              <span>正在從資料庫讀取經紀人名片設定...</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start justify-between gap-2 text-xs text-red-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onRetryLoad}
                className="inline-flex items-center gap-1 font-semibold text-[#0F2540] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>重試</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">經紀人姓名</label>
              <input
                type="text"
                value={draft.agentName}
                onChange={(e) => setDraft({ ...draft, agentName: e.target.value })}
                placeholder="例如：林承翰"
                className="w-full px-3 py-2 text-sm border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">聯絡電話</label>
              <input
                type="text"
                value={draft.phone}
                onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                placeholder="例如：0912-345-678"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">LINE ID</label>
              <input
                type="text"
                value={draft.lineId}
                onChange={(e) => setDraft({ ...draft, lineId: e.target.value })}
                placeholder="例如：@chenghan_house"
                className="w-full px-3 py-2 text-sm font-mono border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                營業員／經紀人證照字號
              </label>
              <input
                type="text"
                value={draft.licenseNumber}
                onChange={(e) => setDraft({ ...draft, licenseNumber: e.target.value })}
                placeholder="例如：(112)登字第438912號"
                className="w-full px-3 py-2 text-sm border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                不動產經紀業名稱
              </label>
              <input
                type="text"
                value={draft.brokerageName}
                onChange={(e) => setDraft({ ...draft, brokerageName: e.target.value })}
                placeholder="例如：○○不動產仲介經紀有限公司"
                className="w-full px-3 py-2 text-sm border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">加盟店／門市名稱</label>
              <input
                type="text"
                value={draft.branchName}
                onChange={(e) => setDraft({ ...draft, branchName: e.target.value })}
                placeholder="例如：竹北高鐵加盟店"
                className="w-full px-3 py-2 text-sm border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540]"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={draft.autoAppendSignature}
              onChange={(e) => setDraft({ ...draft, autoAppendSignature: e.target.checked })}
              className="w-4 h-4 rounded accent-[#0F2540] cursor-pointer"
            />
            <span className="text-xs font-medium text-slate-800">
              複製社群文案與匯出企劃書時自動附加上述合規署名
            </span>
          </label>

          {previewBlock && (
            <div className="p-3 bg-[#F8F9FB] border border-[#E2E6EC] rounded-lg space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <BadgeCheck className="w-3.5 h-3.5 text-emerald-700" />
                <span>文案底部自動帶入預覽</span>
              </div>
              <pre className="text-xs text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                {previewBlock}
              </pre>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ECEFF3]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={isSaving || isLoading}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] disabled:bg-slate-300 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isSaving ? '儲存中...' : '儲存至資料庫'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. History Slide-Over Drawer (MongoDB 歷史紀錄管理：載入／錯誤／空資料狀態)
 * ============================================================================ */
interface HistoryDrawerProps {
  isOpen: boolean;
  records: HistoryRecord[];
  activeRecordId: string | null;
  isLoading: boolean;
  errorMessage: string | null;
  deletingId: string | null;
  onRefresh: () => void;
  onSelect: (record: HistoryRecord) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  records,
  activeRecordId,
  isLoading,
  errorMessage,
  deletingId,
  onRefresh,
  onSelect,
  onDelete,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (rec) =>
        rec.property.title.toLowerCase().includes(q) ||
        rec.property.location.toLowerCase().includes(q) ||
        rec.strategy.goal.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091729]/40 backdrop-blur-[1px] flex justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-label="歷史企劃紀錄"
    >
      <div className="bg-white w-full max-w-md h-full flex flex-col border-l border-[#E2E6EC] shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#ECEFF3]">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#B88A44]" />
            <h2 className="text-base font-semibold text-[#0F2540]">歷史行銷企劃紀錄</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">({records.length})</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="重新整理紀錄"
              className="p-1.5 text-slate-400 hover:text-[#0F2540] rounded-md cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉歷史紀錄"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 border-b border-[#ECEFF3]">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜尋案名、地區或行銷目標..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#F8F9FB] border border-[#DCE2EA] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F2540]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5 panel-scroll">
          {/* 載入中狀態 */}
          {isLoading ? (
            <div className="space-y-3 py-4">
              <div className="flex items-center justify-center gap-2 text-xs text-slate-500 pb-2">
                <Loader2 className="w-4 h-4 animate-spin text-[#0F2540]" />
                <span>正在從 MongoDB 載入歷史企劃...</span>
              </div>
              <div className="h-20 bg-[#F2F4F7] rounded-lg animate-pulse" />
              <div className="h-20 bg-[#F2F4F7] rounded-lg animate-pulse" />
              <div className="h-20 bg-[#F2F4F7] rounded-lg animate-pulse" />
            </div>
          ) : errorMessage ? (
            /* 錯誤狀態 */
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg space-y-3">
              <div className="flex items-start gap-2 text-xs text-red-800">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-red-900">無法讀取資料庫紀錄</p>
                  <p className="leading-relaxed">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onRefresh}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-md transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>重新載入</span>
              </button>
            </div>
          ) : filtered.length === 0 ? (
            /* 空資料狀態 */
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-medium text-slate-700">
                {records.length === 0 ? '資料庫尚無歷史企劃紀錄' : '找不到符合關鍵字的紀錄'}
              </p>
              <p className="text-xs text-slate-500">
                {records.length === 0
                  ? '每次產生行銷建議後，系統會透過後端自動存入 MongoDB，跨裝置皆可隨時調閱。'
                  : '請嘗試更換案名、地區或行銷目標關鍵字。'}
              </p>
            </div>
          ) : (
            /* 正常資料列表 */
            filtered.map((rec) => {
              const isSelected = rec.id === activeRecordId;
              const isDeleting = deletingId === rec.id;
              return (
                <div
                  key={rec.id}
                  className={`p-3.5 rounded-lg border transition-colors ${
                    isSelected
                      ? 'bg-[#F3F6FA] border-[#0F2540]'
                      : 'bg-white border-[#E2E6EC] hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(rec);
                        onClose();
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-[#0F2540] truncate">
                        {rec.property.title || '未命名物件'}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {rec.property.location || '未填寫地區'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 mt-2">
                        {rec.property.totalPrice && (
                          <span className="font-mono tabular-nums font-medium text-[#9A7032]">
                            {rec.property.totalPrice} 萬
                          </span>
                        )}
                        {rec.property.totalPrice && <span aria-hidden="true">·</span>}
                        <span>{rec.strategy.goal}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatTaipeiDateTime(rec.createdAt)}
                        </span>
                      </div>
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => onDelete(rec.id)}
                      aria-label="刪除此紀錄"
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Dedicated Print / PDF Export View (完整輸出 6 大模組與合規署名)
 * ============================================================================ */
interface PrintableReportViewProps {
  property: PropertyData;
  strategy: MarketingStrategy;
  plan: MarketingPlanResult | null;
  agentProfile: AgentProfile;
}

export const PrintableReportView: React.FC<PrintableReportViewProps> = ({
  property,
  strategy,
  plan,
  agentProfile,
}) => {
  if (!plan) return null;
  const signature = buildAgentSignatureBlock(agentProfile, false);
  const compactSig = buildAgentSignatureBlock(agentProfile, true);

  return (
    <div className="hidden print-only text-[#111827]">
      {/* Report Header */}
      <div className="border-b-2 border-[#0F2540] pb-4 mb-5">
        <p className="text-xs text-[#9A7032] font-semibold tracking-wide">
          策房智庫｜不動產物件全通路行銷企劃書
        </p>
        <h1 className="text-2xl font-bold text-[#0F2540] mt-1">
          {property.title || '不動產物件行銷企劃'}
        </h1>
        <p className="text-xs text-slate-600 mt-2">
          {property.location || '未填寫地址'} · 總價 {property.totalPrice || '—'} 萬 · 建坪{' '}
          {property.totalPing || '—'} 坪（主建物 {property.mainPing || '—'} 坪）·{' '}
          {property.layout || '—'} · 屋齡 {property.age || '—'} · {property.floor || '—'}
        </p>
        <p className="text-xs text-slate-500 mt-1">
          行銷目標：{strategy.goal} · 文案風格：{strategy.tone} · 產出時間：
          {formatTaipeiDateTime(new Date().toISOString())}
        </p>
      </div>

      {/* Module 1 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          一、物件定位與抗性轉化
        </h2>
        <p className="font-semibold text-sm mb-2">核心定位：「{plan.positioning.slogan}」</p>
        <ul className="list-disc pl-5 text-xs space-y-1 mb-3">
          {plan.positioning.uspList.map((u, i) => (
            <li key={i}>{u}</li>
          ))}
        </ul>
        {plan.positioning.photoInsights.length > 0 && (
          <div className="mb-3">
            <p className="text-xs font-semibold mb-1">照片視覺亮點解析：</p>
            <ul className="list-disc pl-5 text-xs space-y-1">
              {plan.positioning.photoInsights.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="space-y-2">
          {plan.positioning.objectionHandling.map((item, i) => (
            <div key={i} className="p-2.5 border border-slate-300 rounded print-break-avoid text-xs">
              <p className="font-semibold">潛在抗性：{item.objection}</p>
              <p className="text-slate-600 mt-0.5">轉念切角：{item.reframingStrategy}</p>
              <p className="mt-1">實戰話術：「{item.script}」</p>
            </div>
          ))}
        </div>
      </section>

      {/* Module 2 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          二、精準買方畫像（Target Persona）
        </h2>
        <div className="space-y-2.5">
          {plan.personas.map((p, i) => (
            <div key={i} className="p-2.5 border border-slate-300 rounded print-break-avoid text-xs">
              <p className="font-semibold text-[#0F2540]">{p.name}</p>
              <p className="mt-0.5">背景輪廓：{p.demographic}</p>
              <p className="mt-0.5">購屋痛點：{p.painPoints.join('；')}</p>
              <p className="mt-0.5">決策關鍵：{p.decisionDrivers.join('；')}</p>
              <p className="mt-0.5 font-medium">建議切入點：{p.approachAngle}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Module 3 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          三、多平台行銷文案
        </h2>
        <div className="space-y-3 text-xs">
          <div className="p-2.5 border border-slate-300 rounded print-break-avoid">
            <p className="font-semibold mb-1">Facebook 貼文</p>
            <p className="whitespace-pre-wrap">
              {[plan.copies.facebook.hook, plan.copies.facebook.body, plan.copies.facebook.cta, signature]
                .filter(Boolean)
                .join('\n\n')}
            </p>
          </div>
          <div className="p-2.5 border border-slate-300 rounded print-break-avoid">
            <p className="font-semibold mb-1">Instagram 輪播貼文</p>
            <ol className="list-decimal pl-5 mb-2 space-y-0.5">
              {plan.copies.instagram.carouselSlides.map((s, idx) => (
                <li key={idx}>{s}</li>
              ))}
            </ol>
            <p className="whitespace-pre-wrap">
              {[plan.copies.instagram.caption, signature, plan.copies.instagram.hashtags.join(' ')]
                .filter(Boolean)
                .join('\n\n')}
            </p>
          </div>
          <div className="p-2.5 border border-slate-300 rounded print-break-avoid space-y-2">
            <div>
              <p className="font-semibold">LINE 潛在買方推播（150 字內）</p>
              <p className="whitespace-pre-wrap mt-0.5">
                {plan.copies.lineMessage.buyerBroadcast}
                {compactSig ? `\n${compactSig}` : ''}
              </p>
            </div>
            <div>
              <p className="font-semibold">LINE 同業配案短訊（150 字內）</p>
              <p className="whitespace-pre-wrap mt-0.5">
                {plan.copies.lineMessage.peerCoBroke}
                {compactSig ? `\n${compactSig}` : ''}
              </p>
            </div>
          </div>
          <div className="p-2.5 border border-slate-300 rounded print-break-avoid">
            <p className="font-semibold mb-1">售屋平台高點擊標題</p>
            <ol className="list-decimal pl-5 space-y-0.5">
              {plan.copies.portalTitles.map((t, i) => (
                <li key={i}>
                  【{t.angle}】{t.title}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Module 4 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          四、短影音腳本（{plan.shortVideo.durationSummary}）
        </h2>
        <p className="text-xs mb-1">
          <strong>黃金前 3 秒 Hook：</strong>
          {plan.shortVideo.hook3Sec}
        </p>
        <p className="text-xs mb-2">
          <strong>配樂建議：</strong>
          {plan.shortVideo.bgmSuggestion}
        </p>
        <table className="w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1 text-left">秒數</th>
              <th className="border border-slate-300 px-2 py-1 text-left">運鏡</th>
              <th className="border border-slate-300 px-2 py-1 text-left">畫面建議</th>
              <th className="border border-slate-300 px-2 py-1 text-left">口播台詞</th>
              <th className="border border-slate-300 px-2 py-1 text-left">字幕重點</th>
            </tr>
          </thead>
          <tbody>
            {plan.shortVideo.scenes.map((scene, idx) => (
              <tr key={idx}>
                <td className="border border-slate-300 px-2 py-1 font-mono whitespace-nowrap">
                  {scene.timeRange}
                </td>
                <td className="border border-slate-300 px-2 py-1">{scene.shotType}</td>
                <td className="border border-slate-300 px-2 py-1">{scene.visualAction}</td>
                <td className="border border-slate-300 px-2 py-1">{scene.voiceover}</td>
                <td className="border border-slate-300 px-2 py-1 font-medium">
                  {scene.onScreenText}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Module 5 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          五、線下與帶看行銷策略
        </h2>
        <div className="text-xs space-y-2.5">
          <div>
            <p className="font-semibold mb-1">現場帶看動線與亮點鋪陳</p>
            <ul className="list-disc pl-5 space-y-1">
              {plan.offlineStrategy.viewingRoute.map((step, i) => (
                <li key={i}>
                  <strong>
                    {step.step}｜{step.zone}：
                  </strong>
                  {step.highlightAction}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold mb-1">拍照／拍片取景重點</p>
            <ul className="list-disc pl-5 space-y-1">
              {plan.offlineStrategy.shootingTips.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold mb-1">商圈與社區推廣做法</p>
            <ul className="list-disc pl-5 space-y-1">
              {plan.offlineStrategy.communityOutreach.map((c, i) => (
                <li key={i}>
                  <strong>{c.channel}：</strong>
                  {c.tactic}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Module 6 */}
      <section className="print-section">
        <h2 className="text-base font-bold text-[#0F2540] border-b border-slate-300 pb-1 mb-2.5">
          六、台灣房仲廣告合規檢核提醒
        </h2>
        <p className="text-xs mb-2">{plan.compliance.overallNote}</p>
        <div className="space-y-2">
          {plan.compliance.checklist.map((item, i) => (
            <div key={i} className="p-2 border border-slate-300 rounded print-break-avoid text-xs">
              <p className="font-semibold">
                {item.category}（{item.regulationRef}）
              </p>
              <p className="mt-0.5">{item.detail}</p>
              <p className="text-slate-600 mt-0.5">建議做法：{item.suggestedFix}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer Signature */}
      {signature && (
        <footer className="mt-6 pt-3 border-t border-slate-300 text-xs whitespace-pre-wrap text-slate-700">
          {signature}
        </footer>
      )}
    </div>
  );
};
