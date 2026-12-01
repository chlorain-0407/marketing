import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileDown, Printer } from 'lucide-react';
import {
  AgentProfile,
  EMPTY_PROPERTY,
  HistoryRecord,
  MarketingPlanResult,
  MarketingStrategy,
  PropertyData,
  RewriteStyle,
} from './types';
import {
  MOCK_BRAND_PROPERTIES,
  mapBrandPayloadToPropertyData,
} from './services/brandApiAdapter';
import { generateMarketingPlan, rewriteCopyBlock } from './services/geminiService';
import {
  deletePlanFromDb,
  fetchAgentProfileFromDb,
  fetchPlansFromDb,
  saveAgentProfileToDb,
  savePlanToDb,
  updatePlanInDb,
} from './services/dataApi';
import {
  DEFAULT_AGENT_PROFILE,
  buildMarketingPlanMarkdown,
  hasAgentSignatureContent,
} from './utils/storage';
import { PropertyInputPanel } from './components/PropertyInputPanel';
import { MarketingDashboard } from './components/MarketingDashboard';
import {
  AgentProfileModal,
  HistoryDrawer,
  PrintableReportView,
} from './components/ModalsAndDrawers';

export default function App() {
  const [property, setProperty] = useState<PropertyData>({ ...EMPTY_PROPERTY });
  const [strategy, setStrategy] = useState<MarketingStrategy>({
    goal: '快速去化（急售）',
    tone: '專業顧問風',
  });
  const [plan, setPlan] = useState<MarketingPlanResult | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [rewritingKey, setRewritingKey] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Mobile responsive tab ('input' | 'dashboard')
  const [mobilePane, setMobilePane] = useState<'input' | 'dashboard'>('input');

  // MongoDB-backed Agent Profile state
  const [agentProfile, setAgentProfile] = useState<AgentProfile>({ ...DEFAULT_AGENT_PROFILE });
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);

  // MongoDB-backed History Records state
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const records = await fetchPlansFromDb();
      setHistoryRecords(records);
    } catch (err) {
      setHistoryError(
        err instanceof Error ? err.message : '無法連線資料庫讀取歷史紀錄，請稍後重試。'
      );
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setIsLoadingProfile(true);
    setProfileError(null);
    try {
      const saved = await fetchAgentProfileFromDb();
      if (saved) {
        setAgentProfile({ ...DEFAULT_AGENT_PROFILE, ...saved });
      }
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : '無法連線資料庫讀取名片設定，請稍後重試。'
      );
    } finally {
      setIsLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    void loadProfile();
  }, [loadHistory, loadProfile]);

  const handleSaveAgentProfile = async (nextProfile: AgentProfile): Promise<boolean> => {
    setIsSavingProfile(true);
    setProfileError(null);
    try {
      const saved = await saveAgentProfileToDb(nextProfile);
      setAgentProfile(saved);
      showToast('已將經紀人名片設定儲存至 MongoDB');
      return true;
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : '儲存經紀人名片失敗，請稍後再試。'
      );
      return false;
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleCopyText = useCallback(
    async (text: string, label: string) => {
      try {
        await navigator.clipboard.writeText(text);
        showToast(`已複製「${label}」至剪貼簿`);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(`已複製「${label}」至剪貼簿`);
      }
    },
    [showToast]
  );

  const handleGeneratePlan = async (
    overrideProperty?: PropertyData,
    overrideStrategy?: MarketingStrategy
  ) => {
    const targetProp = overrideProperty ?? property;
    const targetStrategy = overrideStrategy ?? strategy;

    setErrorMessage(null);
    setIsGenerating(true);
    setMobilePane('dashboard');

    try {
      const result = await generateMarketingPlan(targetProp, targetStrategy, agentProfile);
      setPlan(result);

      try {
        const savedRecord = await savePlanToDb({
          property: targetProp,
          strategy: targetStrategy,
          plan: result,
        });
        setActiveRecordId(savedRecord.id);
        setHistoryRecords((prev) => [savedRecord, ...prev]);
        setHistoryError(null);
        showToast('已完成六大模組行銷企劃並存入 MongoDB');
      } catch (dbErr) {
        setActiveRecordId(null);
        const dbMsg =
          dbErr instanceof Error ? dbErr.message : '企劃已產出，但寫入資料庫失敗。';
        setErrorMessage(`企劃已產出，但尚未寫入資料庫：${dbMsg}`);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : '產出失敗，請確認網路連線與表單欄位後重試。'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleLoadSampleAndDemo = () => {
    const sample = MOCK_BRAND_PROPERTIES[0];
    const mapped = mapBrandPayloadToPropertyData(sample.payload, sample.id);
    setProperty(mapped);
    setStrategy({ goal: '創造高價', tone: '專業顧問風' });
    setErrorMessage(null);
    showToast('已帶入「竹北高鐵特區三房平車」範例資料，請點擊左側「產生全通路行銷建議」');
    setMobilePane('input');
  };

  const handleSelectHistory = (record: HistoryRecord) => {
    const { imageCount: _ignored, ...restProp } = record.property;
    setProperty({ ...restProp, images: [] });
    setStrategy(record.strategy);
    setPlan(record.plan);
    setActiveRecordId(record.id);
    setErrorMessage(null);
    setMobilePane('dashboard');
    showToast(`已切換至「${record.property.title || '未命名物件'}」企劃`);
  };

  const handleDeleteHistory = async (id: string) => {
    setDeletingPlanId(id);
    setHistoryError(null);
    try {
      await deletePlanFromDb(id);
      setHistoryRecords((prev) => prev.filter((item) => item.id !== id));
      if (activeRecordId === id) {
        setActiveRecordId(null);
      }
      showToast('已從資料庫刪除該筆歷史企劃');
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : '刪除紀錄失敗，請稍後再試。');
    } finally {
      setDeletingPlanId(null);
    }
  };

  const handleResetForm = () => {
    setProperty({ ...EMPTY_PROPERTY });
    setPlan(null);
    setActiveRecordId(null);
    setErrorMessage(null);
    showToast('已清空物件表單');
  };

  const handleRewriteField = async (params: {
    key: string;
    content: string;
    style: RewriteStyle;
    contextLabel: string;
    maxCharsHint?: number;
    applyRewrite: (draft: MarketingPlanResult, rewritten: string) => void;
  }) => {
    if (!plan) return;
    setErrorMessage(null);
    setRewritingKey(params.key);

    try {
      const rewritten = await rewriteCopyBlock({
        content: params.content,
        style: params.style,
        contextLabel: params.contextLabel,
        propertyTitle: property.title || '不動產物件',
        maxCharsHint: params.maxCharsHint,
      });

      const updatedPlan = JSON.parse(JSON.stringify(plan)) as MarketingPlanResult;
      params.applyRewrite(updatedPlan, rewritten);
      setPlan(updatedPlan);

      if (activeRecordId) {
        try {
          const updatedRecord = await updatePlanInDb(activeRecordId, updatedPlan);
          setHistoryRecords((prev) =>
            prev.map((rec) => (rec.id === activeRecordId ? updatedRecord : rec))
          );
        } catch {
          setErrorMessage('文案已微調，但同步更新至資料庫失敗，請稍後再試。');
        }
      }

      const styleNames: Record<RewriteStyle, string> = {
        concise: '更精簡',
        lively: '更活潑',
        professional: '更專業',
      };
      showToast(`已完成「${styleNames[params.style]}」文案微調並同步資料庫`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : '微調重寫失敗，請稍後再試。');
    } finally {
      setRewritingKey(null);
    }
  };

  const handleCopyMarkdown = () => {
    if (!plan) return;
    const md = buildMarketingPlanMarkdown(property, strategy, plan, agentProfile);
    handleCopyText(md, '完整 Markdown 行銷企劃書');
    setIsExportMenuOpen(false);
  };

  const handlePrintPdf = () => {
    if (!plan) return;
    setIsExportMenuOpen(false);
    window.setTimeout(() => {
      window.print();
    }, 60);
  };

  const profileReady = hasAgentSignatureContent(agentProfile);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#111827] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E2E6EC] no-print">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-lg font-bold tracking-tight text-[#0F2540] whitespace-nowrap shrink-0"
          >
            策房智庫
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="主要功能"
            className="flex items-center gap-5 sm:gap-7 text-xs sm:text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => setIsAgentModalOpen(true)}
              className="hover:text-[#0F2540] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {profileReady ? '經紀人名片（已設定）' : '經紀人名片'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsHistoryOpen(true);
                void loadHistory();
              }}
              className="hover:text-[#0F2540] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              歷史紀錄（{isLoadingHistory ? '...' : historyRecords.length}）
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                if (!plan) {
                  handleLoadSampleAndDemo();
                } else {
                  setIsExportMenuOpen((v) => !v);
                }
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {plan ? '匯出企劃書' : '載入示範物件'}
            </button>

            {isExportMenuOpen && plan && (
              <div className="absolute right-0 mt-2 w-52 bg-white border border-[#E2E6EC] rounded-lg shadow-lg py-1.5 z-40">
                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-[#F3F6FA] hover:text-[#0F2540] flex items-center gap-2 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#B88A44]" />
                  <span>複製完整 Markdown</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="w-full px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-[#F3F6FA] hover:text-[#0F2540] flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#0F2540]" />
                  <span>列印／另存為 PDF</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile / Tablet Pane Switcher */}
      <div className="lg:hidden bg-white border-b border-[#E2E6EC] px-4 py-2 no-print">
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F3F6] rounded-lg">
          <button
            type="button"
            onClick={() => setMobilePane('input')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mobilePane === 'input'
                ? 'bg-white text-[#0F2540] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            物件資料與策略
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('dashboard')}
            className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              mobilePane === 'dashboard'
                ? 'bg-white text-[#0F2540] shadow-xs'
                : 'text-slate-600'
            }`}
          >
            AI 行銷企劃{plan ? '（已產出）' : ''}
          </button>
        </div>
      </div>

      {/* Main Synchronous 2-Column Desktop Workstation */}
      <main
        id="top"
        className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 no-print"
        onClick={() => {
          if (isExportMenuOpen) setIsExportMenuOpen(false);
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (42%): Data Sources + Standard Form + Strategy */}
          <div
            className={`lg:col-span-5 ${
              mobilePane === 'input' ? 'block' : 'hidden lg:block'
            }`}
          >
            <PropertyInputPanel
              property={property}
              onChangeProperty={setProperty}
              strategy={strategy}
              onChangeStrategy={setStrategy}
              onGenerate={() => handleGeneratePlan()}
              isGenerating={isGenerating}
              onResetForm={handleResetForm}
            />
          </div>

          {/* Right Column (58%): 6-Module AI Marketing Dashboard */}
          <div
            className={`lg:col-span-7 lg:sticky lg:top-20 ${
              mobilePane === 'dashboard' ? 'block' : 'hidden lg:block'
            }`}
          >
            <MarketingDashboard
              property={property}
              strategy={strategy}
              plan={plan}
              agentProfile={agentProfile}
              isGenerating={isGenerating}
              errorMessage={errorMessage}
              onRetryGenerate={() => handleGeneratePlan()}
              onLoadSampleAndDemo={handleLoadSampleAndDemo}
              onOpenAgentModal={() => setIsAgentModalOpen(true)}
              onCopyMarkdown={handleCopyMarkdown}
              onPrintPdf={handlePrintPdf}
              onRewriteField={handleRewriteField}
              rewritingKey={rewritingKey}
              onCopyText={handleCopyText}
            />
          </div>
        </div>
      </main>

      {/* Modals & Slide-over Drawer */}
      <AgentProfileModal
        isOpen={isAgentModalOpen}
        profile={agentProfile}
        isLoading={isLoadingProfile}
        isSaving={isSavingProfile}
        errorMessage={profileError}
        onRetryLoad={() => void loadProfile()}
        onSave={handleSaveAgentProfile}
        onClose={() => setIsAgentModalOpen(false)}
      />

      <HistoryDrawer
        isOpen={isHistoryOpen}
        records={historyRecords}
        activeRecordId={activeRecordId}
        isLoading={isLoadingHistory}
        errorMessage={historyError}
        deletingId={deletingPlanId}
        onRefresh={() => void loadHistory()}
        onSelect={handleSelectHistory}
        onDelete={(id) => void handleDeleteHistory(id)}
        onClose={() => setIsHistoryOpen(false)}
      />

      {/* Dedicated Full A4 Print / Save-as-PDF Report View */}
      <PrintableReportView
        property={property}
        strategy={strategy}
        plan={plan}
        agentProfile={agentProfile}
      />

      {/* Quiet Bottom-Right Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#0F2540] text-white px-4 py-2.5 rounded-lg shadow-lg text-xs font-medium flex items-center gap-2 no-print"
        >
          <CheckCircle2 className="w-4 h-4 text-[#E3C07B] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
