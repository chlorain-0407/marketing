export type DataSourceTab = 'url' | 'manual' | 'brand_api';

export interface PropertyImage {
  id: string;
  name: string;
  mimeType: string;
  /** Pure base64 payload (without data URL prefix) for Gemini multimodal API */
  base64Data: string;
  /** Data URL for UI thumbnail rendering */
  previewUrl: string;
}

export interface PropertyData {
  title: string;
  location: string;
  totalPrice: string;
  totalPing: string;
  mainPing: string;
  layout: string;
  age: string;
  floor: string;
  parking: string;
  features: string;
  notes: string;
  sourceType: DataSourceTab;
  sourceUrl?: string;
  propertyCode?: string;
  images: PropertyImage[];
}

export type MarketingGoal =
  | '快速去化（急售）'
  | '創造高價'
  | '累積買方名單'
  | '社區深耕曝光';

export type CopyTone =
  | '專業顧問風'
  | '溫暖生活故事風'
  | '吸睛爆款風'
  | '數據投資分析風';

export interface MarketingStrategy {
  goal: MarketingGoal;
  tone: CopyTone;
}

export type RewriteStyle = 'concise' | 'lively' | 'professional';

export interface AgentProfile {
  agentName: string;
  phone: string;
  lineId: string;
  brokerageName: string;
  branchName: string;
  licenseNumber: string;
  autoAppendSignature: boolean;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface UrlParseResult {
  status: 'complete' | 'partial' | 'blocked';
  notice: string;
  missingFields: string[];
  extracted: Partial<Omit<PropertyData, 'images' | 'sourceType'>>;
  sources: GroundingSource[];
}

export interface ObjectionHandlingItem {
  objection: string;
  reframingStrategy: string;
  script: string;
}

export interface BuyerPersona {
  name: string;
  demographic: string;
  painPoints: string[];
  decisionDrivers: string[];
  approachAngle: string;
}

export interface PortalTitleOption {
  angle: string;
  title: string;
}

export interface ShortVideoScene {
  timeRange: string;
  shotType: string;
  visualAction: string;
  voiceover: string;
  onScreenText: string;
}

export interface ViewingRouteStep {
  step: string;
  zone: string;
  highlightAction: string;
}

export interface CommunityTactic {
  channel: string;
  tactic: string;
}

export interface ComplianceCheckItem {
  category: string;
  status: 'pass' | 'warning' | 'action_required';
  regulationRef: string;
  detail: string;
  suggestedFix: string;
}

export interface MarketingPlanResult {
  positioning: {
    slogan: string;
    uspList: string[];
    photoInsights: string[];
    objectionHandling: ObjectionHandlingItem[];
  };
  personas: BuyerPersona[];
  copies: {
    facebook: {
      hook: string;
      body: string;
      cta: string;
    };
    instagram: {
      carouselSlides: string[];
      caption: string;
      hashtags: string[];
    };
    lineMessage: {
      buyerBroadcast: string;
      peerCoBroke: string;
    };
    portalTitles: PortalTitleOption[];
  };
  shortVideo: {
    durationSummary: string;
    hook3Sec: string;
    bgmSuggestion: string;
    scenes: ShortVideoScene[];
  };
  offlineStrategy: {
    viewingRoute: ViewingRouteStep[];
    shootingTips: string[];
    communityOutreach: CommunityTactic[];
  };
  compliance: {
    overallNote: string;
    checklist: ComplianceCheckItem[];
  };
}

export interface HistoryRecord {
  id: string;
  createdAt: string;
  property: Omit<PropertyData, 'images'> & { imageCount: number };
  strategy: MarketingStrategy;
  plan: MarketingPlanResult;
}

export type BrandAuthType = 'none' | 'bearer' | 'api_key';

export interface CustomHeaderPair {
  key: string;
  value: string;
}

export interface BrandApiConfig {
  endpointUrl: string;
  authType: BrandAuthType;
  authToken: string;
  apiKeyHeaderName: string;
  customHeaders: CustomHeaderPair[];
  mockMode: boolean;
  persistCredentials: boolean;
}

export const EMPTY_PROPERTY: PropertyData = {
  title: '',
  location: '',
  totalPrice: '',
  totalPing: '',
  mainPing: '',
  layout: '',
  age: '',
  floor: '',
  parking: '',
  features: '',
  notes: '',
  sourceType: 'manual',
  sourceUrl: '',
  propertyCode: '',
  images: [],
};

export const MARKETING_GOALS: MarketingGoal[] = [
  '快速去化（急售）',
  '創造高價',
  '累積買方名單',
  '社區深耕曝光',
];

export const COPY_TONES: CopyTone[] = [
  '專業顧問風',
  '溫暖生活故事風',
  '吸睛爆款風',
  '數據投資分析風',
];
