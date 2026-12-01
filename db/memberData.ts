import { getDb } from './mongo.ts';

/** Server-side account deletion. Pass a verified platform UUID. Safe to retry. */
export async function deleteUserData(userUuid: string): Promise<void> {
  if (typeof userUuid !== 'string' || !userUuid.trim() || userUuid !== userUuid.trim()) {
    throw new TypeError('A verified platform member UUID is required.');
  }

  const db = await getDb();
  await Promise.all([
    db.collection('marketing_plans').deleteMany({ userUuid }),
    db.collection('agent_profiles').deleteMany({ userUuid }),
  ]);
}
