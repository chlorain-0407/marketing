import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Database,
  ExternalLink,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  BrandApiConfig,
  BrandAuthType,
  COPY_TONES,
  DataSourceTab,
  MARKETING_GOALS,
  MarketingStrategy,
  PropertyData,
  UrlParseResult,
} from '../types';
import {
  BrandFetchResult,
  MOCK_BRAND_PROPERTIES,
  fetchPropertyFromBrandApi,
  loadBrandApiConfig,
  saveBrandApiConfig,
} from '../services/brandApiAdapter';
import { parsePropertyFromText, parsePropertyFromUrl } from '../services/geminiService';
import { compressImageFile } from '../utils/storage';

interface PropertyInputPanelProps {
  property: PropertyData;
  onChangeProperty: (updater: PropertyData | ((prev: PropertyData) => PropertyData)) => void;
  strategy: MarketingStrategy;
  onChangeStrategy: (strategy: MarketingStrategy) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  onResetForm: () => void;
}

const SAMPLE_SMART_PASTE = `【獨家專任｜台中西屯七期南側・惠宇精裝三房平車】
地址：台中市西屯區大墩十一街（近文心森林公園、IKEA）
總價：2,380 萬（屋主誠意急售，降價 100 萬！）
建坪：46.8 坪（主建物 26.5 坪）
格局：3房2廳2衛2陽台
屋齡：11 年
樓層：8F / 共 15F
車位：B2 坡道平面大車位
特色：
1. 惠宇建設口碑社區，24H 飯店式管理，社區公設維護極佳
2. 室內採光通風佳，大陽台可植栽，附質感實木系統櫃與全室冷氣
3. 走路 6 分鐘到捷運文心森林公園站，鄰大墩國小、大墩國中明星學區
備註：屋主自住需提前預約看屋，急售可談。`;

const QUICK_NOTE_TAGS = ['急售', '帶租約', '屋況需整理', '專任委託', '景觀高樓層', '近捷運站'];

export const PropertyInputPanel: React.FC<PropertyInputPanelProps> = ({
  property,
  onChangeProperty,
  strategy,
  onChangeStrategy,
  onGenerate,
  isGenerating,
  onResetForm,
}) => {
  const [activeTab, setActiveTab] = useState<DataSourceTab>('manual');

  // Tab 1: URL Import state
  const [urlInput, setUrlInput] = useState(property.sourceUrl || '');
  const [isParsingUrl, setIsParsingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [urlResult, setUrlResult] = useState<UrlParseResult | null>(null);

  // Tab 2: Smart Paste state
  const [rawPasteText, setRawPasteText] = useState('');
  const [isParsingText, setIsParsingText] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);
  const [pasteSuccess, setPasteSuccess] = useState<string | null>(null);
  const smartPasteRef = useRef<HTMLTextAreaElement>(null);

  // Tab 3: Brand API Connector state
  const [brandConfig, setBrandConfig] = useState<BrandApiConfig>(() => loadBrandApiConfig());
  const [propertyIdInput, setPropertyIdInput] = useState('TW-HSR-301');
  const [isFetchingBrand, setIsFetchingBrand] = useState(false);
  const [brandError, setBrandError] = useState<string | null>(null);
  const [brandResult, setBrandResult] = useState<BrandFetchResult | null>(null);
  const [showApiSettings, setShowApiSettings] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);
  const [jsonViewTab, setJsonViewTab] = useState<'raw' | 'mapped'>('raw');

  // Image upload state
  const [imageError, setImageError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateField = <K extends keyof PropertyData>(field: K, value: PropertyData[K]) => {
    onChangeProperty((prev) => ({ ...prev, [field]: value }));
  };

  const handleUpdateBrandConfig = (patch: Partial<BrandApiConfig>) => {
    setBrandConfig((prev) => {
      const next = { ...prev, ...patch };
      saveBrandApiConfig(next);
      return next;
    });
  };

  const handleParseUrl = async () => {
    setUrlError(null);
    setUrlResult(null);
    setIsParsingUrl(true);
    try {
      const result = await parsePropertyFromUrl(urlInput);
      setUrlResult(result);

      if (result.status !== 'blocked') {
        onChangeProperty((prev) => ({
          ...prev,
          title: result.extracted.title || prev.title,
          location: result.extracted.location || prev.location,
          totalPrice: result.extracted.totalPrice || prev.totalPrice,
          totalPing: result.extracted.totalPing || prev.totalPing,
          mainPing: result.extracted.mainPing || prev.mainPing,
          layout: result.extracted.layout || prev.layout,
          age: result.extracted.age || prev.age,
          floor: result.extracted.floor || prev.floor,
          parking: result.extracted.parking || prev.parking,
          features: result.extracted.features || prev.features,
          notes: result.extracted.notes || prev.notes,
          sourceType: 'url',
          sourceUrl: urlInput.trim(),
        }));
      }
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : '解析網址失敗，請稍後再試。');
    } finally {
      setIsParsingUrl(false);
    }
  };

  const handleSwitchToSmartPaste = () => {
    setActiveTab('manual');
    setTimeout(() => {
      smartPasteRef.current?.focus();
    }, 60);
  };

  const handleParseText = async () => {
    setPasteError(null);
    setPasteSuccess(null);
    setIsParsingText(true);
    try {
      const extracted = await parsePropertyFromText(rawPasteText);
      onChangeProperty((prev) => ({
        ...prev,
        title: extracted.title || prev.title,
        location: extracted.location || prev.location,
        totalPrice: extracted.totalPrice || prev.totalPrice,
        totalPing: extracted.totalPing || prev.totalPing,
        mainPing: extracted.mainPing || prev.mainPing,
        layout: extracted.layout || prev.layout,
        age: extracted.age || prev.age,
        floor: extracted.floor || prev.floor,
        parking: extracted.parking || prev.parking,
        features: extracted.features || prev.features,
        notes: extracted.notes || prev.notes,
        sourceType: 'manual',
      }));
      setPasteSuccess('已完成 AI 欄位拆解並填入下方標準表單，請確認細節後再產生企劃。');
    } catch (err) {
      setPasteError(err instanceof Error ? err.message : '文字拆解失敗，請重試。');
    } finally {
      setIsParsingText(false);
    }
  };

  const handleFetchBrand = async (overrideId?: string) => {
    const targetId = (overrideId ?? propertyIdInput).trim();
    if (overrideId) {
      setPropertyIdInput(overrideId);
    }
    setBrandError(null);
    setIsFetchingBrand(true);
    try {
      const result = await fetchPropertyFromBrandApi(targetId, brandConfig);
      setBrandResult(result);
      onChangeProperty((prev) => ({
        ...result.mapped,
        images: prev.images,
      }));
    } catch (err) {
      setBrandError(err instanceof Error ? err.message : '從品牌系統帶入資料失敗。');
    } finally {
      setIsFetchingBrand(false);
    }
  };

  const handleAddCustomHeader = () => {
    handleUpdateBrandConfig({
      customHeaders: [...brandConfig.customHeaders, { key: '', value: '' }],
    });
  };

  const handleChangeCustomHeader = (index: number, field: 'key' | 'value', value: string) => {
    const nextHeaders = brandConfig.customHeaders.map((item, idx) =>
      idx === index ? { ...item, [field]: value } : item
    );
    handleUpdateBrandConfig({ customHeaders: nextHeaders });
  };

  const handleRemoveCustomHeader = (index: number) => {
    handleUpdateBrandConfig({
      customHeaders: brandConfig.customHeaders.filter((_, idx) => idx !== index),
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remaining = 4 - property.images.length;
    if (remaining <= 0) {
      setImageError('最多僅支援上傳 4 張物件照片，請先移除舊照片再新增。');
      e.target.value = '';
      return;
    }

    const selected = files.slice(0, remaining);
    if (files.length > remaining) {
      setImageError(`已達 4 張上限，本次僅匯入前 ${remaining} 張照片。`);
    }

    try {
      const processed = await Promise.all(
        selected.map(async (file) => {
          const compressed = await compressImageFile(file);
          return {
            id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            ...compressed,
          };
        })
      );
      onChangeProperty((prev) => ({
        ...prev,
        images: [...prev.images, ...processed].slice(0, 4),
      }));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : '圖片處理失敗，請更換圖片重試。');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveImage = (id: string) => {
    onChangeProperty((prev) => ({
      ...prev,
      images: prev.images.filter((img) => img.id !== id),
    }));
  };

  const appendQuickNote = (tag: string) => {
    onChangeProperty((prev) => {
      const existing = prev.notes.trim();
      if (existing.includes(tag)) return prev;
      return {
        ...prev,
        notes: existing ? `${existing}、${tag}` : tag,
      };
    });
  };

  const canGenerate =
    Boolean(property.title.trim()) ||
    Boolean(property.location.trim()) ||
    Boolean(property.features.trim());

  return (
    <div className="space-y-6">
      {/* 1. Data Source Switcher Card */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F2540]">01. 物件資料來源匯入</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              任一來源匯入後皆會整理至下方標準表單供您確認與微調
            </p>
          </div>
        </div>

        {/* Source Segmented Tabs */}
        <div
          role="tablist"
          aria-label="物件資料匯入方式"
          className="grid grid-cols-3 gap-1 p-1 bg-[#F1F3F6] rounded-lg mb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'url'}
            onClick={() => setActiveTab('url')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'url'
                ? 'bg-white text-[#0F2540] shadow-xs'
                : 'text-slate-600 hover:text-[#0F2540]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 shrink-0" />
            <span>網址匯入</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'manual'}
            onClick={() => setActiveTab('manual')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-white text-[#0F2540] shadow-xs'
                : 'text-slate-600 hover:text-[#0F2540]'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>手動與貼上</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'brand_api'}
            onClick={() => setActiveTab('brand_api')}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'brand_api'
                ? 'bg-white text-[#0F2540] shadow-xs'
                : 'text-slate-600 hover:text-[#0F2540]'
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>品牌 API</span>
          </button>
        </div>

        {/* TAB 1: URL IMPORT */}
        {activeTab === 'url' && (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700" htmlFor="property-url-input">
              售屋平台或房仲品牌官網連結
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="property-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://sale.591.com.tw/... 或房仲品牌物件頁面網址"
                className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
              />
              <button
                type="button"
                onClick={handleParseUrl}
                disabled={isParsingUrl || !urlInput.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isParsingUrl ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>搜尋解析中...</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    <span>解析網址</span>
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              透過 Google Search 公開資訊輔助擷取物件重點；若目標平台有防爬蟲限制，可立即改用網頁文字貼上補齊。
            </p>

            {urlError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{urlError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchToSmartPaste}
                  className="text-xs font-semibold text-[#0F2540] underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  直接貼上網頁文字補充
                </button>
              </div>
            )}

            {urlResult && (
              <div
                className={`p-3.5 rounded-lg border text-xs space-y-2.5 ${
                  urlResult.status === 'complete'
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                    : urlResult.status === 'partial'
                      ? 'bg-amber-50/80 border-amber-200 text-amber-900'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex items-start gap-2">
                  {urlResult.status === 'complete' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1 flex-1">
                    <p className="font-medium leading-relaxed">{urlResult.notice}</p>
                    {urlResult.missingFields.length > 0 && (
                      <p className="text-slate-600">
                        建議確認或補充欄位：{urlResult.missingFields.join('、')}
                      </p>
                    )}
                  </div>
                </div>

                {urlResult.sources.length > 0 && (
                  <div className="pt-2 border-t border-black/10 space-y-1">
                    <p className="text-[11px] font-medium text-slate-600">參考公開來源：</p>
                    <div className="flex flex-col gap-1">
                      {urlResult.sources.slice(0, 3).map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#0F2540] hover:underline truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}

                {urlResult.status !== 'complete' && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleSwitchToSmartPaste}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F2540] text-white text-xs font-medium rounded-md hover:bg-[#18365A] transition-colors cursor-pointer"
                    >
                      <span>直接貼上網頁文字補充</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MANUAL & SMART PASTE */}
        {activeTab === 'manual' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                className="text-xs font-medium text-slate-700"
                htmlFor="smart-paste-textarea"
              >
                智慧貼上區（貼入 LINE 物件資料、開發表或網頁全文）
              </label>
              <button
                type="button"
                onClick={() => {
                  setRawPasteText(SAMPLE_SMART_PASTE);
                  setPasteError(null);
                  setPasteSuccess(null);
                }}
                className="text-xs text-[#9A7032] hover:text-[#0F2540] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                填入示範配案文
              </button>
            </div>
            <textarea
              ref={smartPasteRef}
              id="smart-paste-textarea"
              rows={4}
              value={rawPasteText}
              onChange={(e) => setRawPasteText(e.target.value)}
              placeholder="直接貼上雜亂的 LINE 物件配案文、屋主開發筆記或售屋網頁文字，AI 將自動拆解至下方結構化欄位..."
              className="w-full px-3 py-2.5 text-sm bg-[#FAFBFC] border border-[#D4DAE3] rounded-lg focus:outline-none focus:bg-white focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10 resize-y"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                支援不規則排版與口語簡寫（如 3房平車、主建26坪、急售）
              </span>
              <button
                type="button"
                onClick={handleParseText}
                disabled={isParsingText || !rawPasteText.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isParsingText ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>拆解整理中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI 自動拆解</span>
                  </>
                )}
              </button>
            </div>

            {pasteError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{pasteError}</span>
              </div>
            )}
            {pasteSuccess && (
              <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
                <span>{pasteSuccess}</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BRAND API CONNECTOR */}
        {activeTab === 'brand_api' && (
          <div className="space-y-3.5">
            {/* Mode switch + API Settings Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={brandConfig.mockMode}
                  onChange={(e) => handleUpdateBrandConfig({ mockMode: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#0F2540] cursor-pointer"
                />
                <span className="text-xs font-medium text-slate-800">
                  模擬串接模式（Mock Mode）
                </span>
              </label>
              <button
                type="button"
                onClick={() => setShowApiSettings((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2540] hover:text-[#9A7032] transition-colors cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>API 設定</span>
                {showApiSettings ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {/* Collapsible API Configuration Panel */}
            {showApiSettings && (
              <div className="p-3.5 bg-[#F8F9FB] border border-[#DCE2EA] rounded-lg space-y-3">
                <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-md p-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>
                    安全提醒：驗證金鑰預設僅暫存於瀏覽器記憶體（重新整理即清除）。若在門市公用電腦操作，請勿勾選本機長期儲存。
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    API Endpoint URL（可用 {'{id}'} 代表物件編號位置）
                  </label>
                  <input
                    type="url"
                    value={brandConfig.endpointUrl}
                    onChange={(e) => handleUpdateBrandConfig({ endpointUrl: e.target.value })}
                    placeholder="https://api.your-brokerage.tw/v1/properties/{id}"
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D4DAE3] rounded-md focus:outline-none focus:border-[#0F2540]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      驗證方式
                    </label>
                    <select
                      value={brandConfig.authType}
                      onChange={(e) =>
                        handleUpdateBrandConfig({ authType: e.target.value as BrandAuthType })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#D4DAE3] rounded-md focus:outline-none focus:border-[#0F2540]"
                    >
                      <option value="bearer">Bearer Token</option>
                      <option value="api_key">API Key Header</option>
                      <option value="none">無需驗證</option>
                    </select>
                  </div>

                  {brandConfig.authType === 'api_key' && (
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        API Key Header 名稱
                      </label>
                      <input
                        type="text"
                        value={brandConfig.apiKeyHeaderName}
                        onChange={(e) =>
                          handleUpdateBrandConfig({ apiKeyHeaderName: e.target.value })
                        }
                        placeholder="X-API-Key"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-[#D4DAE3] rounded-md focus:outline-none focus:border-[#0F2540]"
                      />
                    </div>
                  )}
                </div>

                {brandConfig.authType !== 'none' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {brandConfig.authType === 'bearer' ? 'Bearer Token' : 'API Key 數值'}
                    </label>
                    <input
                      type="password"
                      value={brandConfig.authToken}
                      onChange={(e) => handleUpdateBrandConfig({ authToken: e.target.value })}
                      placeholder="輸入品牌系統授權憑證"
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-[#D4DAE3] rounded-md focus:outline-none focus:border-[#0F2540]"
                    />
                  </div>
                )}

                {/* Custom Headers */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-700">自訂 Header 欄位</span>
                    <button
                      type="button"
                      onClick={handleAddCustomHeader}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F2540] hover:text-[#9A7032] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>新增 Header</span>
                    </button>
                  </div>
                  {brandConfig.customHeaders.map((pair, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={pair.key}
                        onChange={(e) => handleChangeCustomHeader(idx, 'key', e.target.value)}
                        placeholder="Header Key"
                        className="w-2/5 px-2 py-1 text-xs font-mono bg-white border border-[#D4DAE3] rounded"
                      />
                      <input
                        type="text"
                        value={pair.value}
                        onChange={(e) => handleChangeCustomHeader(idx, 'value', e.target.value)}
                        placeholder="Value"
                        className="flex-1 px-2 py-1 text-xs font-mono bg-white border border-[#D4DAE3] rounded"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomHeader(idx)}
                        aria-label="刪除自訂 Header"
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={brandConfig.persistCredentials}
                    onChange={(e) =>
                      handleUpdateBrandConfig({ persistCredentials: e.target.checked })
                    }
                    className="w-3.5 h-3.5 rounded accent-[#0F2540] cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-600">
                    暫存驗證金鑰於本機瀏覽器（localStorage），僅限個人設備勾選
                  </span>
                </label>
              </div>
            )}

            {/* Property ID input & Fetch Button */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700" htmlFor="brand-prop-id">
                物件編號（Property ID）
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="brand-prop-id"
                  type="text"
                  value={propertyIdInput}
                  onChange={(e) => setPropertyIdInput(e.target.value)}
                  placeholder="例如：TW-HSR-301"
                  className="flex-1 min-w-0 px-3 py-2 text-sm font-mono bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
                />
                <button
                  type="button"
                  onClick={() => handleFetchBrand()}
                  disabled={isFetchingBrand || !propertyIdInput.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0F2540] hover:bg-[#18365A] disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isFetchingBrand ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>拉取轉換中...</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3.5 h-3.5" />
                      <span>從品牌系統帶入</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Built-in Mock Presets */}
            {brandConfig.mockMode && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500">
                  快速測試台灣範例物件（點擊直接拉取並轉換格式）：
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MOCK_BRAND_PROPERTIES.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleFetchBrand(preset.id)}
                      className="text-left p-2.5 bg-[#FAFBFC] hover:bg-[#F1F5F9] border border-[#E2E6EC] hover:border-[#0F2540]/40 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0F2540]">{preset.label}</span>
                        <span className="text-[11px] font-mono text-[#9A7032]">{preset.id}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 truncate">{preset.subtitle}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {brandError && (
              <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{brandError}</span>
              </div>
            )}

            {/* Fetch Success + Raw JSON Inspector */}
            {brandResult && (
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-emerald-900 font-medium">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>
                      已透過{brandResult.mode === 'mock' ? '模擬串接模式' : '正式品牌 API'}帶入並轉換欄位
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowRawJson((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#0F2540] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>{showRawJson ? '隱藏 JSON' : '檢視原始 JSON 回傳'}</span>
                  </button>
                </div>

                {showRawJson && (
                  <div className="pt-2 border-t border-emerald-200/80 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setJsonViewTab('raw')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          jsonViewTab === 'raw'
                            ? 'bg-[#0F2540] text-white'
                            : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        原始品牌系統 JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => setJsonViewTab('mapped')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                          jsonViewTab === 'mapped'
                            ? 'bg-[#0F2540] text-white'
                            : 'bg-white text-slate-600 border border-slate-200'
                        }`}
                      >
                        轉換後 PropertyData
                      </button>
                    </div>
                    <pre className="p-3 bg-[#091729] text-slate-100 text-[11px] font-mono rounded-lg overflow-x-auto max-h-56 panel-scroll">
                      {JSON.stringify(
                        jsonViewTab === 'raw' ? brandResult.rawJson : brandResult.mapped,
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* 2. Unified Standard PropertyData Form */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#ECEFF3]">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#B88A44]" />
            <h2 className="text-base font-semibold text-[#0F2540]">02. 標準物件資料表單</h2>
          </div>
          <button
            type="button"
            onClick={onResetForm}
            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-700 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>清空表單</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              案名／社區名稱 <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={property.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="例如：馥御天匯｜高鐵景觀大三房平車"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              地區與地址 <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              value={property.location}
              onChange={(e) => updateField('location', e.target.value)}
              placeholder="例如：新竹縣竹北市文興路二段（高鐵新竹站旁）"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">總價（萬元）</label>
            <input
              type="text"
              value={property.totalPrice}
              onChange={(e) => updateField('totalPrice', e.target.value)}
              placeholder="例如：2680"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">格局</label>
            <input
              type="text"
              value={property.layout}
              onChange={(e) => updateField('layout', e.target.value)}
              placeholder="例如：3房2廳2衛2陽台"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">總建坪（坪）</label>
            <input
              type="text"
              value={property.totalPing}
              onChange={(e) => updateField('totalPing', e.target.value)}
              placeholder="例如：48.62"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              主建物坪數（坪）
            </label>
            <input
              type="text"
              value={property.mainPing}
              onChange={(e) => updateField('mainPing', e.target.value)}
              placeholder="例如：27.45"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">屋齡</label>
            <input
              type="text"
              value={property.age}
              onChange={(e) => updateField('age', e.target.value)}
              placeholder="例如：6.5年"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              樓層／總樓層
            </label>
            <input
              type="text"
              value={property.floor}
              onChange={(e) => updateField('floor', e.target.value)}
              placeholder="例如：11F / 共15F"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">車位資訊</label>
            <input
              type="text"
              value={property.parking}
              onChange={(e) => updateField('parking', e.target.value)}
              placeholder="例如：坡道平面車位（B2-108，含車位計價）或 無車位"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              物件特色與周邊機能
            </label>
            <textarea
              rows={4}
              value={property.features}
              onChange={(e) => updateField('features', e.target.value)}
              placeholder="採光通風、視野棟距、裝潢配備、學區、捷運／高鐵交通、公園商圈等..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10 resize-y"
            />
          </div>

          <div className="sm:col-span-2 space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              特殊備註（如急售、帶租約、屋況需整理）
            </label>
            <input
              type="text"
              value={property.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="輸入開發備註或買方潛在顧慮，AI 將針對性產出抗性轉化話術"
              className="w-full px-3 py-2 text-sm bg-white border border-[#D4DAE3] rounded-lg focus:outline-none focus:border-[#0F2540] focus:ring-2 focus:ring-[#0F2540]/10"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-500 mr-1">快速帶入：</span>
              {QUICK_NOTE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => appendQuickNote(tag)}
                  className="px-2 py-0.5 text-[11px] text-slate-600 bg-[#F4F6F8] hover:bg-[#E8EDF3] hover:text-[#0F2540] rounded border border-[#E2E6EC] transition-colors cursor-pointer"
                >
                  + {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multimodal Property Photos Upload (Max 4) */}
        <div className="pt-3 border-t border-[#ECEFF3] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-800">
                現場物件照片（選填，最多 4 張）
              </span>
              <p className="text-[11px] text-slate-500">
                AI 將自動解析裝潢質感、採光與空間亮點並融入行銷建議
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {property.images.length} / 4
            </span>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="grid grid-cols-4 gap-2.5">
            {property.images.map((img) => (
              <div
                key={img.id}
                className="relative group aspect-square rounded-lg overflow-hidden border border-[#DCE2EA] bg-slate-100"
              >
                <img
                  src={img.previewUrl}
                  alt={img.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveImage(img.id)}
                  aria-label={`移除照片 ${img.name}`}
                  className="absolute top-1 right-1 p-1 rounded-md bg-[#0F2540]/85 text-white opacity-90 hover:bg-red-600 transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}

            {property.images.length < 4 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square rounded-lg border border-dashed border-[#C5CEDB] hover:border-[#0F2540] bg-[#FAFBFC] hover:bg-[#F2F5F9] flex flex-col items-center justify-center gap-1 text-slate-500 hover:text-[#0F2540] transition-colors cursor-pointer"
              >
                <ImagePlus className="w-5 h-5" />
                <span className="text-[11px] font-medium">上傳照片</span>
              </button>
            )}
          </div>

          {imageError && <p className="text-xs text-red-700">{imageError}</p>}
        </div>
      </section>

      {/* 3. Marketing Strategy Configuration & Generate CTA */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
        <div className="pb-3 border-b border-[#ECEFF3]">
          <h2 className="text-base font-semibold text-[#0F2540]">03. 行銷策略設定</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            依據案件現況調整銷售節奏與目標語氣，產出更貼近成交需求的企劃
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">行銷目標</label>
          <div className="grid grid-cols-2 gap-2">
            {MARKETING_GOALS.map((goal) => {
              const active = strategy.goal === goal;
              return (
                <button
                  key={goal}
                  type="button"
                  onClick={() => onChangeStrategy({ ...strategy, goal })}
                  className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F2540] text-white border-[#0F2540]'
                      : 'bg-white text-slate-700 border-[#DCE2EA] hover:border-[#0F2540]/50'
                  }`}
                >
                  {goal}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">文案風格</label>
          <div className="grid grid-cols-2 gap-2">
            {COPY_TONES.map((tone) => {
              const active = strategy.tone === tone;
              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => onChangeStrategy({ ...strategy, tone })}
                  className={`px-3 py-2.5 text-xs font-medium rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0F2540] text-white border-[#0F2540]'
                      : 'bg-white text-slate-700 border-[#DCE2EA] hover:border-[#0F2540]/50'
                  }`}
                >
                  {tone}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={isGenerating || !canGenerate}
          className="w-full py-3 px-4 rounded-lg bg-[#0F2540] hover:bg-[#18365A] disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>AI 顧問分析中，正在生成六大行銷模組...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-[#E3C07B]" />
              <span>產生全通路行銷建議</span>
            </>
          )}
        </button>
        {!canGenerate && (
          <p className="text-[11px] text-slate-500 text-center">
            請先透過上方任一管道匯入資料，或至少填寫案名／地區與地址
          </p>
        )}
      </section>
    </div>
  );
};
