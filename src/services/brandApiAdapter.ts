import { BrandApiConfig, PropertyData } from '../types';

/**
 * 外部房仲品牌系統（CRM / ERP / 物件流通網）原始回傳結構範例介面。
 * 未來串接貴公司正式 API（如永慶、信義、住商、中信或自建物件庫）時，
 * 請依據實際回傳 JSON 欄位更新本介面與下方 `mapBrandPayloadToPropertyData` 對照邏輯。
 */
export interface BrandApiRawProperty {
  /** 品牌系統內部物件編號（對應 PropertyData.propertyCode） */
  case_id?: string;
  /** 案名或主標題（對應 PropertyData.title） */
  case_name?: string;
  /** 社區大樓名稱（若 case_name 未含社區名，會自動組合至 PropertyData.title） */
  community_name?: string;
  /** 縣市、行政區與路段地址（對應 PropertyData.location） */
  city?: string;
  district?: string;
  address_display?: string;
  /** 總價，單位：新台幣萬元（對應 PropertyData.totalPrice） */
  asking_price_wan?: number | string;
  /** 權狀總建坪，單位：坪（對應 PropertyData.totalPing） */
  total_area_ping?: number | string;
  /** 主建物坪數，單位：坪（對應 PropertyData.mainPing） */
  main_building_ping?: number | string;
  /** 格局結構（對應 PropertyData.layout） */
  room_config?: {
    bedrooms?: number;
    living_rooms?: number;
    bathrooms?: number;
    balconies?: number;
  };
  layout_text?: string;
  /** 屋齡，單位：年（對應 PropertyData.age） */
  building_age_years?: number | string;
  /** 所在樓層與總樓高（對應 PropertyData.floor） */
  floor_current?: number | string;
  floor_total?: number | string;
  /** 車位型態與說明（對應 PropertyData.parking） */
  parking_info?: {
    has_parking?: boolean;
    type?: string;
    space_no?: string;
    price_included?: boolean;
  };
  parking_text?: string;
  /** 物件亮點與周邊機能陣列或長文（對應 PropertyData.features） */
  highlights?: string[];
  nearby_amenities?: string[];
  description?: string;
  /** 內部開發備註，如急售、帶租約、屋況需整理（對應 PropertyData.notes） */
  special_tags?: string[];
  internal_remarks?: string;
  /** 物件公開連結（對應 PropertyData.sourceUrl） */
  public_url?: string;
  /** 系統同步時間戳記 */
  synced_at?: string;
  /** 保留彈性欄位供未知外部 API 結構兼容 */
  [key: string]: unknown;
}

export interface BrandFetchResult {
  mapped: PropertyData;
  rawJson: BrandApiRawProperty;
  mode: 'mock' | 'live';
  fetchedAt: string;
}

export interface MockPropertyPreset {
  id: string;
  label: string;
  subtitle: string;
  payload: BrandApiRawProperty;
}

/**
 * 內建 2 筆台灣住宅範例資料（供模擬串接模式直接測試完整轉換與除錯流程）
 */
export const MOCK_BRAND_PROPERTIES: MockPropertyPreset[] = [
  {
    id: 'TW-HSR-301',
    label: '高鐵特區三房平車',
    subtitle: '竹北高鐵特區 · 2,680 萬 · 48.6 坪',
    payload: {
      case_id: 'TW-HSR-301',
      case_name: '高鐵景觀首排｜三面採光大三房雙平車',
      community_name: '馥御天匯',
      city: '新竹縣',
      district: '竹北市',
      address_display: '文興路二段（高鐵新竹站步行 7 分鐘）',
      asking_price_wan: 2680,
      total_area_ping: 48.62,
      main_building_ping: 27.45,
      room_config: {
        bedrooms: 3,
        living_rooms: 2,
        bathrooms: 2,
        balconies: 2,
      },
      building_age_years: 6.5,
      floor_current: 11,
      floor_total: 15,
      parking_info: {
        has_parking: true,
        type: '坡道平面車位',
        space_no: 'B2-108',
        price_included: true,
      },
      highlights: [
        '邊間三面採光，雙衛浴皆有對外窗不潮濕',
        '永久棟距視野面向水圳森林公園綠帶',
        '屋主自住質感北歐實木輕裝潢，全室大金變頻冷暖空調',
        '社區 24 小時飯店式物業管理、公設完善（健身房、閱覽室、中庭花園）',
      ],
      nearby_amenities: [
        '步行 7 分鐘達高鐵新竹站與台鐵六家站',
        '步行 5 分鐘至水圳森林公園與生醫園區生活圈',
        '鄰近東興國小、東興國中明星學區',
        '樓下即全聯、星巴克與雙語幼兒園',
      ],
      special_tags: ['專任委託', '自住屋況極佳', '高鐵通勤族首選'],
      internal_remarks: '屋主因換屋至台北誠意出售，看屋需提前一日預約，價格具微調空間。',
      public_url: 'https://example-brand-crm.tw/cases/TW-HSR-301',
      synced_at: '2026-11-30T09:30:00+08:00',
    },
  },
  {
    id: 'TW-CITY-205',
    label: '市區低總價首購兩房',
    subtitle: '新北中和景安站 · 1,398 萬 · 24.8 坪',
    payload: {
      case_id: 'TW-CITY-205',
      case_name: '景安雙捷步行圈｜低總價方正兩房（免百萬整理）',
      community_name: '景安綻',
      city: '新北市',
      district: '中和區',
      address_display: '景平路巷內靜巷（捷運景安站步行約 6 分鐘）',
      asking_price_wan: 1398,
      total_area_ping: 24.8,
      main_building_ping: 16.2,
      room_config: {
        bedrooms: 2,
        living_rooms: 2,
        bathrooms: 1,
        balconies: 1,
      },
      building_age_years: 21,
      floor_current: 4,
      floor_total: 12,
      parking_info: {
        has_parking: false,
        type: '無車位（社區可排隊承租，周邊月租停車場步行 2 分鐘）',
        price_included: false,
      },
      highlights: [
        '中和新蘆線＋環狀線雙捷運交會，通勤北市 15 分鐘內',
        '標準兩房兩廳格局方正、無暗房，室內實際使用空間大',
        '靜巷純住宅環境，免受高架橋車流噪音干擾',
        '低公設比 26%，管理費親民（每月約 1,450 元）',
      ],
      nearby_amenities: [
        '捷運景安站步行 6 分鐘',
        '中和和平街黃昏市場、全聯、屈臣氏走路 3 分鐘',
        '近雙和醫院與中和國民運動中心',
      ],
      special_tags: ['急售降價', '帶租約（月租 24,000 元，租期至明年 5 月）', '屋況需局部粉刷整理'],
      internal_remarks:
        '目前有穩定租客，租約可協議交屋方式或直接承接收租；屋況為原屋主 10 年前簡裝，衛浴與油漆建議小額翻新。',
      public_url: 'https://example-brand-crm.tw/cases/TW-CITY-205',
      synced_at: '2026-11-30T10:15:00+08:00',
    },
  },
];

const CONFIG_STORAGE_KEY = 'cefang_brand_api_config_v1';

/** 瀏覽器記憶體暫存（預設存放 Token／API Key，重新整理頁面即自動清除） */
let inMemoryApiConfig: BrandApiConfig = {
  endpointUrl: 'https://api.your-brokerage.tw/v1/properties/{id}',
  authType: 'bearer',
  authToken: '',
  apiKeyHeaderName: 'X-API-Key',
  customHeaders: [],
  mockMode: true,
  persistCredentials: false,
};

export function loadBrandApiConfig(): BrandApiConfig {
  try {
    const saved = window.localStorage.getItem(CONFIG_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<BrandApiConfig>;
      inMemoryApiConfig = {
        ...inMemoryApiConfig,
        ...parsed,
        customHeaders: Array.isArray(parsed.customHeaders) ? parsed.customHeaders : [],
      };
    }
  } catch {
    // Ignore storage read issues and fall back to in-memory config
  }
  return { ...inMemoryApiConfig, customHeaders: [...inMemoryApiConfig.customHeaders] };
}

export function saveBrandApiConfig(config: BrandApiConfig): void {
  inMemoryApiConfig = {
    ...config,
    customHeaders: config.customHeaders.filter((h) => h.key.trim() !== ''),
  };

  try {
    if (config.persistCredentials) {
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(inMemoryApiConfig));
    } else {
      // 僅儲存非機密欄位至 localStorage，憑證與自訂標頭值保留於記憶體
      const safeToPersist: BrandApiConfig = {
        ...inMemoryApiConfig,
        authToken: '',
        customHeaders: [],
      };
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(safeToPersist));
    }
  } catch {
    // Ignore storage write errors
  }
}

/**
 * 將外部品牌系統回傳的原始 JSON 物件轉換（Map）為統一的 PropertyData 標準格式。
 *
 * 欄位對照表（未來串接正式 API 時可直接調整此函式）：
 * - case_name / community_name          -> title（案名／社區名稱）
 * - city + district + address_display   -> location（地區與地址）
 * - asking_price_wan                    -> totalPrice（總價，萬）
 * - total_area_ping                     -> totalPing（總建坪）
 * - main_building_ping                  -> mainPing（主建物坪數）
 * - room_config / layout_text           -> layout（格局）
 * - building_age_years                  -> age（屋齡）
 * - floor_current + floor_total         -> floor（樓層／總樓層）
 * - parking_info / parking_text         -> parking（車位）
 * - highlights + nearby_amenities       -> features（物件特色與周邊機能）
 * - special_tags + internal_remarks     -> notes（特殊備註）
 */
export function mapBrandPayloadToPropertyData(
  raw: BrandApiRawProperty,
  fallbackId = ''
): PropertyData {
  // 1. 案名／社區名稱對照
  const community = typeof raw.community_name === 'string' ? raw.community_name.trim() : '';
  const caseName = typeof raw.case_name === 'string' ? raw.case_name.trim() : '';
  const title =
    community && caseName && !caseName.includes(community)
      ? `${community}｜${caseName}`
      : caseName || community || (typeof raw.title === 'string' ? raw.title : '');

  // 2. 地區與地址對照
  const locationParts = [raw.city, raw.district, raw.address_display]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim());
  const location =
    locationParts.length > 0
      ? locationParts.join('')
      : typeof raw.location === 'string'
        ? raw.location
        : '';

  // 3. 總價與坪數對照（轉為純字串以便表單編輯）
  const totalPrice =
    raw.asking_price_wan !== undefined && raw.asking_price_wan !== null
      ? String(raw.asking_price_wan)
      : typeof raw.totalPrice === 'string' || typeof raw.totalPrice === 'number'
        ? String(raw.totalPrice)
        : '';

  const totalPing =
    raw.total_area_ping !== undefined && raw.total_area_ping !== null
      ? String(raw.total_area_ping)
      : typeof raw.totalPing === 'string' || typeof raw.totalPing === 'number'
        ? String(raw.totalPing)
        : '';

  const mainPing =
    raw.main_building_ping !== undefined && raw.main_building_ping !== null
      ? String(raw.main_building_ping)
      : typeof raw.mainPing === 'string' || typeof raw.mainPing === 'number'
        ? String(raw.mainPing)
        : '';

  // 4. 格局對照
  let layout = typeof raw.layout_text === 'string' ? raw.layout_text : '';
  if (!layout && raw.room_config) {
    const { bedrooms, living_rooms, bathrooms, balconies } = raw.room_config;
    const segments: string[] = [];
    if (bedrooms !== undefined) segments.push(`${bedrooms}房`);
    if (living_rooms !== undefined) segments.push(`${living_rooms}廳`);
    if (bathrooms !== undefined) segments.push(`${bathrooms}衛`);
    if (balconies !== undefined) segments.push(`${balconies}陽台`);
    layout = segments.join('');
  }

  // 5. 屋齡與樓層對照
  const age =
    raw.building_age_years !== undefined && raw.building_age_years !== null
      ? `${raw.building_age_years}年`
      : typeof raw.age === 'string'
        ? raw.age
        : '';

  let floor = typeof raw.floor === 'string' ? raw.floor : '';
  if (!floor && (raw.floor_current !== undefined || raw.floor_total !== undefined)) {
    const cur = raw.floor_current !== undefined ? `${raw.floor_current}F` : '?';
    const tot = raw.floor_total !== undefined ? `${raw.floor_total}F` : '?';
    floor = `${cur} / 共${tot}`;
  }

  // 6. 車位對照
  let parking = typeof raw.parking_text === 'string' ? raw.parking_text : '';
  if (!parking && raw.parking_info) {
    const p = raw.parking_info;
    if (p.has_parking) {
      const detail = [
        p.type || '平面車位',
        p.space_no ? `（編號 ${p.space_no}）` : '',
        p.price_included ? '・含車位計價' : '',
      ]
        .filter(Boolean)
        .join('');
      parking = detail;
    } else {
      parking = p.type || '無車位';
    }
  }

  // 7. 特色與周邊機能合併對照
  const featureBlocks: string[] = [];
  if (Array.isArray(raw.highlights) && raw.highlights.length > 0) {
    featureBlocks.push(`【物件亮點】\n${raw.highlights.map((h) => `• ${h}`).join('\n')}`);
  }
  if (Array.isArray(raw.nearby_amenities) && raw.nearby_amenities.length > 0) {
    featureBlocks.push(`【周邊機能】\n${raw.nearby_amenities.map((a) => `• ${a}`).join('\n')}`);
  }
  if (typeof raw.description === 'string' && raw.description.trim()) {
    featureBlocks.push(raw.description.trim());
  }
  const features =
    featureBlocks.length > 0
      ? featureBlocks.join('\n\n')
      : typeof raw.features === 'string'
        ? raw.features
        : '';

  // 8. 特殊備註對照
  const noteParts: string[] = [];
  if (Array.isArray(raw.special_tags) && raw.special_tags.length > 0) {
    noteParts.push(raw.special_tags.join('、'));
  }
  if (typeof raw.internal_remarks === 'string' && raw.internal_remarks.trim()) {
    noteParts.push(raw.internal_remarks.trim());
  }
  const notes =
    noteParts.length > 0 ? noteParts.join('；') : typeof raw.notes === 'string' ? raw.notes : '';

  return {
    title,
    location,
    totalPrice,
    totalPing,
    mainPing,
    layout,
    age,
    floor,
    parking,
    features,
    notes,
    sourceType: 'brand_api',
    propertyCode: typeof raw.case_id === 'string' ? raw.case_id : fallbackId,
    sourceUrl: typeof raw.public_url === 'string' ? raw.public_url : '',
    images: [],
  };
}

function validateHttpUrl(urlStr: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    throw new Error('API Endpoint URL 格式不正確，請確認包含 https:// 或 http://。');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('基於安全規範，API Endpoint 僅支援 https:// 或 http:// 協定。');
  }
  return parsed;
}

/**
 * 依據設定從模擬資料庫或正式外部品牌 API 拉取物件資料，並轉為標準 PropertyData。
 */
export async function fetchPropertyFromBrandApi(
  propertyId: string,
  config: BrandApiConfig
): Promise<BrandFetchResult> {
  const cleanId = propertyId.trim();
  if (!cleanId) {
    throw new Error('請輸入物件編號（Property ID）。');
  }

  // 模擬串接模式（Mock Mode）
  if (config.mockMode) {
    await new Promise((resolve) => setTimeout(resolve, 420));
    const exact = MOCK_BRAND_PROPERTIES.find(
      (item) => item.id.toLowerCase() === cleanId.toLowerCase()
    );
    const chosen = exact ?? MOCK_BRAND_PROPERTIES[0];
    const clonedRaw: BrandApiRawProperty = {
      ...chosen.payload,
      case_id: exact ? chosen.payload.case_id : cleanId,
      synced_at: new Date().toISOString(),
    };

    return {
      mapped: mapBrandPayloadToPropertyData(clonedRaw, cleanId),
      rawJson: clonedRaw,
      mode: 'mock',
      fetchedAt: new Date().toISOString(),
    };
  }

  // 正式串接模式（Live Mode）
  const rawEndpoint = config.endpointUrl.trim();
  if (!rawEndpoint) {
    throw new Error('請先於「API 設定」填寫外部系統 API Endpoint URL，或開啟模擬串接模式。');
  }

  const resolvedUrlStr = rawEndpoint.includes('{id}')
    ? rawEndpoint.replace(/\{id\}/g, encodeURIComponent(cleanId))
    : `${rawEndpoint.replace(/\/$/, '')}/${encodeURIComponent(cleanId)}`;

  const validatedUrl = validateHttpUrl(resolvedUrlStr);

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (config.authType === 'bearer' && config.authToken.trim()) {
    headers['Authorization'] = `Bearer ${config.authToken.trim()}`;
  } else if (config.authType === 'api_key' && config.authToken.trim()) {
    const headerName = config.apiKeyHeaderName.trim() || 'X-API-Key';
    headers[headerName] = config.authToken.trim();
  }

  for (const h of config.customHeaders) {
    const k = h.key.trim();
    const v = h.value.trim();
    if (k && v) {
      headers[k] = v;
    }
  }

  let response: Response;
  try {
    response = await fetch(validatedUrl.toString(), {
      method: 'GET',
      headers,
    });
  } catch {
    throw new Error(
      '無法連線至外部品牌 API。請檢查 Endpoint 網址、網路環境或目標伺服器是否已開放跨網域 CORS 存取。'
    );
  }

  if (!response.ok) {
    throw new Error(`品牌 API 回傳錯誤（HTTP ${response.status}），請確認驗證金鑰與物件編號是否正確。`);
  }

  const jsonBody = (await response.json()) as BrandApiRawProperty & { data?: BrandApiRawProperty };
  // 兼容常見 { data: { ... } } 或直接回傳物件本體的 API 格式
  const payload: BrandApiRawProperty =
    jsonBody && typeof jsonBody === 'object' && jsonBody.data && typeof jsonBody.data === 'object'
      ? jsonBody.data
      : jsonBody;

  return {
    mapped: mapBrandPayloadToPropertyData(payload, cleanId),
    rawJson: payload,
    mode: 'live',
    fetchedAt: new Date().toISOString(),
  };
}
