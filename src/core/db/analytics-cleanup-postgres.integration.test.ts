/** @vitest-environment node */

import knex, { type Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanupOldPageViews } from './analytics';
import { getDb } from './index';
import { up as addAnalytics } from './migrations/20260118000003_add_analytics';
import { up as addAnalyticsV2 } from './migrations/20260603000000_analytics_v2';
import { up as addStatusCode } from './migrations/20260119000000_add_status_code_tracking';

vi.mock('./index', () => ({ getDb: vi.fn() }));

const databaseUrl = process.env.PHASE2_TEST_DATABASE_URL ?? process.env.DATABASE_URL;
const schema = `analytics_cleanup_${process.pid}`;
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

// Everything runs in a schema of its own, dropped at the end.
(databaseUrl ? describe : describe.skip)('analytics cleanup (postgres integration)', () => {
  let db: Knex;

  beforeAll(async () => {
    db = knex({ client: 'pg', connection: databaseUrl, searchPath: [schema] });
    await db.raw('CREATE SCHEMA ??', [schema]);
    await addAnalytics(db);
    await addStatusCode(db);
    await addAnalyticsV2(db);
    vi.mocked(getDb).mockReturnValue(db);
  });

  afterAll(async () => {
    await db.raw('DROP SCHEMA IF EXISTS ?? CASCADE', [schema]);
    await db.destroy();
  });

  it('deletes old page views and sessions, and keeps recent ones and totals', async () => {
    const session = (session_id: string, started: number, ended: number) => ({
      session_id,
      started_at: daysAgo(started),
      ended_at: daysAgo(ended),
      first_page_path: '/',
      last_page_path: '/about',
    });
    await db('analytics_page_views').insert([
      { session_id: 'old', page_path: '/', created_at: daysAgo(182) },
      { session_id: 'recent', page_path: '/', created_at: daysAgo(178) },
    ]);
    await db('analytics_sessions').insert([
      session('old', 183, 182),
      session('still-active', 182, 178),
      session('recent', 178, 178),
    ]);
    await db('analytics_daily_stats').insert({ date: daysAgo(400), page_path: '/', page_views: 9 });

    expect(await cleanupOldPageViews()).toBe(1);

    expect(await db('analytics_page_views').pluck('session_id')).toEqual(['recent']);
    expect(await db('analytics_sessions').orderBy('session_id').pluck('session_id')).toEqual([
      'recent',
      'still-active',
    ]);
    expect(await db('analytics_daily_stats').pluck('page_views')).toEqual([9]);
  });
});
