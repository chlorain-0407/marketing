import { Db, MongoClient } from 'mongodb';

const FALLBACK_DB_NAME = 'e8346c_marketing';

declare global {
  // eslint-disable-next-line no-var
  var __mongoClient: MongoClient | undefined;
  // eslint-disable-next-line no-var
  var __mongoConnectPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __mongoIndexesPromise: Promise<void> | undefined;
  // eslint-disable-next-line no-var
  var __mongoDbName: string | undefined;
}

export class DatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseConfigError';
  }
}

class DatabaseStartupError extends Error {
  constructor(readonly phase: 'connect' | 'indexes', cause: unknown) {
    super('MongoDB initialization failed', { cause });
  }
}

const reportedNames = new Set([
  'MongoServerSelectionError', 'MongoNetworkError', 'MongoNetworkTimeoutError',
  'MongoServerError', 'MongoParseError', 'MongoInvalidArgumentError', 'MongoOperationTimeoutError',
  'MongoWriteConcernError', 'MongoCompatibilityError', 'MongoNotConnectedError',
]);
const reportedCodes = new Set([
  'ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH',
  'EPIPE', 'ERR_SSL_WRONG_VERSION_NUMBER', 'ERR_TLS_CERT_ALTNAME_INVALID', 'ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR',
  'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY',
]);

type DriverFailure = {
  name?: unknown;
  code?: unknown;
  cause?: unknown;
  reason?: { servers?: Map<unknown, { error?: unknown }> };
};

export function logDatabaseError(phase: 'startup' | 'health' | 'operation', error: unknown): void {
  const failure = error instanceof DatabaseStartupError ? error.cause : error;
  const top = failure as DriverFailure | null;
  const names = new Set<string>();
  const codes = new Set<string | number>();
  function collect(value: unknown) {
    for (let depth = 0; value && typeof value === 'object' && depth < 4; depth++) {
      const candidate = value as DriverFailure;
      if (typeof candidate.name === 'string' && reportedNames.has(candidate.name)) names.add(candidate.name);
      if (typeof candidate.code === 'string' && reportedCodes.has(candidate.code)) codes.add(candidate.code);
      if (typeof candidate.code === 'number' && Number.isSafeInteger(candidate.code)) codes.add(candidate.code);
      value = candidate.cause;
    }
  }
  collect(top);
  if (top?.reason?.servers instanceof Map) {
    for (const description of top.reason.servers.values()) collect(description.error);
  }
  const stage = error instanceof DatabaseStartupError ? error.phase
    : error instanceof DatabaseConfigError || names.has('MongoParseError') ? 'configuration' : phase;
  console.warn('[MongoDB]', JSON.stringify({ phase, stage, errors: [...names], codes: [...codes] }));
}

/**
 * 淨化環境變數中的 MONGODB_URI（自動去除不小心貼入的頭尾引號、反引號、換行或鍵名前綴）。
 */
function normalizeMongoUri(raw: string | undefined): string {
  let cleaned = (raw ?? '').trim();
  if (cleaned.startsWith('MONGODB_URI=')) {
    cleaned = cleaned.slice('MONGODB_URI='.length).trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('`') && cleaned.endsWith('`'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

/**
 * 優先從連線字串路徑解析預設資料庫名稱；若未指定則回退為 e8346c_marketing。
 */
function resolveDbNameFromUri(uri: string): string {
  try {
    const parsed = new URL(uri);
    const pathDb = parsed.pathname.replace(/^\/+/, '').split('/')[0]?.trim();
    if (pathDb) return decodeURIComponent(pathDb);
    const authSource = parsed.searchParams.get('authSource')?.trim();
    if (authSource && authSource !== 'admin') return authSource;
  } catch {
    // Fall back to default db name
  }
  return FALLBACK_DB_NAME;
}

/**
 * 取得全站單例 MongoClient（快取於 globalThis，支援長駐與 serverless 冷啟重用）。
 * 維持預設 connectTimeoutMS / serverSelectionTimeoutMS（30 秒），以因應跨區首次 TLS 連線。
 */
export function getMongoClient(): MongoClient {
  const uri = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) {
    throw new DatabaseConfigError(
      '尚未設定 MONGODB_URI 環境變數，請於 Settings > Secrets 新增連線設定。'
    );
  }
  if (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://')) {
    throw new DatabaseConfigError(
      'MONGODB_URI 格式不正確，需以 mongodb:// 或 mongodb+srv:// 開頭（請檢查 Settings > Secrets 是否多貼了其他文字）。'
    );
  }

  if (!globalThis.__mongoClient) {
    globalThis.__mongoDbName = resolveDbNameFromUri(uri);
    globalThis.__mongoClient = new MongoClient(uri, {
      maxPoolSize: 10,
    });
  }

  return globalThis.__mongoClient;
}

/**
 * 冪等建立各 Collection 索引（createIndex 本身即具冪等性）。
 */
async function ensureIndexes(db: Db): Promise<void> {
  if (!globalThis.__mongoIndexesPromise) {
    globalThis.__mongoIndexesPromise = (async () => {
      const plansCol = db.collection('marketing_plans');
      const profilesCol = db.collection('agent_profiles');

      await Promise.all([
        plansCol.createIndex({ createdAt: -1 }),
        plansCol.createIndex({ planKey: 1 }, { unique: true }),
        plansCol.createIndex({ 'property.title': 1, 'property.location': 1 }),
        plansCol.createIndex({ userUuid: 1, createdAt: -1 }),
        profilesCol.createIndex({ profileKey: 1 }, { unique: true }),
        profilesCol.createIndex(
          { userUuid: 1 },
          { unique: true, partialFilterExpression: { userUuid: { $type: 'string' } } },
        ),
        profilesCol.createIndex({ updatedAt: -1 }),
      ]);
    })().catch((err) => {
      globalThis.__mongoIndexesPromise = undefined;
      throw new DatabaseStartupError('indexes', err);
    });
  }

  await globalThis.__mongoIndexesPromise;
}

/**
 * 取得資料庫實例，優先使用連線字串內建的預設資料庫，確保單例連線就緒並建立索引。
 */
export async function getDb(): Promise<Db> {
  const client = getMongoClient();
  if (!globalThis.__mongoConnectPromise) {
    globalThis.__mongoConnectPromise = client.connect().catch((err) => {
      globalThis.__mongoConnectPromise = undefined;
      globalThis.__mongoClient = undefined;
      void client.close().catch(() => {});
      throw new DatabaseStartupError('connect', err);
    });
  }
  await globalThis.__mongoConnectPromise;

  const db = client.db(globalThis.__mongoDbName || FALLBACK_DB_NAME);
  await ensureIndexes(db);
  return db;
}

/**
 * 啟動時暖機初始化索引（使用 warn 而非 error 避免啟動尚未完成時觸發誤報）。
 */
export async function initDatabaseOnStartup(): Promise<void> {
  const uri = normalizeMongoUri(process.env.MONGODB_URI);
  if (!uri) {
    console.warn('[MongoDB] MONGODB_URI 未設定，資料庫 API 將於環境變數配置後啟用。');
    return;
  }
  try {
    const db = await getDb();
    console.log('[MongoDB] Connected and indexes verified for database:', db.databaseName);
  } catch (err) {
    logDatabaseError('startup', err);
  }
}
