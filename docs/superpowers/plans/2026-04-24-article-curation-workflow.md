# Article Curation Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform the article management model from "auto-sync everything" to "human-curated collection" — candidates table for browsable article metadata, explicit user collect action to promote into the resource library, and a pipeline that downloads HTML + runs AI analysis after collection.

**Architecture:** New `article_candidates` table holds raw article metadata fetched by cron or manual search. User selects articles on a new "待筛选" page and clicks "入库" to move them into the existing `articles` table. A server-side pipeline then downloads HTML and triggers AI analysis. The crawl service is modified to target `article_candidates` instead of `articles`, and the analyze cron is removed in favor of post-collect triggers.

**Tech Stack:** Nuxt 3, Vue 3 Composition API, Nuxt UI v2 (`<UTable>`, `<UCard>`, `<UModal>`, `<USelectMenu>`), better-sqlite3, Nitro event handlers, node-cron, cheerio.

---

## File Structure

### New files

| File | Responsibility |
|------|---------------|
| `server/db/candidates.ts` | CRUD for `article_candidates` table |
| `server/api/candidates/index.get.ts` | GET /api/candidates — list candidates with filtering/pagination |
| `server/api/candidates/accounts.get.ts` | GET /api/candidates/accounts — candidate counts per account |
| `server/api/candidates/dismiss.post.ts` | POST /api/candidates/dismiss — remove unwanted candidates |
| `server/api/articles/collect.post.ts` | POST /api/articles/collect — promote candidates to articles + pipeline |
| `server/api/articles/import.post.ts` | POST /api/articles/import — import by URL directly into articles |
| `server/services/collect-pipeline.ts` | Async pipeline: download HTML + AI analysis after collect |
| `pages/dashboard/candidates.vue` | "待筛选" page — browse and curate candidate articles |
| `apis/candidates.ts` | Client-side API functions for candidate endpoints |

### Modified files

| File | Changes |
|------|---------|
| `server/db/migrations.ts` | Add migration v4: `article_candidates` table |
| `server/services/crawl.ts` | Target `article_candidates` instead of `articles`; remove HTML fetch phase |
| `server/scheduler/index.ts` | Remove analyze cron job registration |
| `components/dashboard/NavMenus.vue` | Add "待筛选" nav item |
| `pages/dashboard.vue` | Add route metadata for `/dashboard/candidates` |

---

### Task 1: Database migration — `article_candidates` table

**Files:**
- Modify: `server/db/migrations.ts`

- [ ] **Step 1: Add migration v4 to the migrations array**

In `server/db/migrations.ts`, add a new entry after the existing v3 migration:

```typescript
{
    version: 4,
    description: 'Add article_candidates table for curation workflow',
    sql: [
        `CREATE TABLE IF NOT EXISTS article_candidates (
            id TEXT PRIMARY KEY,
            fakeid TEXT NOT NULL,
            aid TEXT NOT NULL,
            title TEXT NOT NULL DEFAULT '',
            link TEXT NOT NULL DEFAULT '',
            digest TEXT DEFAULT '',
            cover TEXT DEFAULT '',
            create_time INTEGER DEFAULT 0,
            update_time INTEGER DEFAULT 0,
            source TEXT NOT NULL DEFAULT 'watch',
            raw_json TEXT DEFAULT '{}',
            fetched_at INTEGER NOT NULL DEFAULT 0
        )`,
        `CREATE INDEX IF NOT EXISTS idx_candidates_fakeid ON article_candidates(fakeid)`,
        `CREATE INDEX IF NOT EXISTS idx_candidates_link ON article_candidates(link)`,
        `CREATE INDEX IF NOT EXISTS idx_candidates_create_time ON article_candidates(create_time)`,
    ],
},
```

- [ ] **Step 2: Verify migration runs on dev server startup**

Run: `yarn dev`
Check server console for: `[db] Applied migration v4: Add article_candidates table for curation workflow`

- [ ] **Step 3: Commit**

```bash
git add server/db/migrations.ts
git commit -m "feat: add article_candidates table migration (v4)"
```

---

### Task 2: Candidates DB module

**Files:**
- Create: `server/db/candidates.ts`

- [ ] **Step 1: Create the candidates DB module**

Create `server/db/candidates.ts`:

```typescript
import { getDb } from './index';

export interface CandidateRow {
    id: string;
    fakeid: string;
    aid: string;
    title: string;
    link: string;
    digest: string;
    cover: string;
    create_time: number;
    update_time: number;
    source: 'watch' | 'search' | 'import';
    raw_json: string;
    fetched_at: number;
}

export interface CandidateAccountSummary {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    candidate_count: number;
    latest_create_time: number;
}

/**
 * Upsert a single candidate. Skips if already in articles table (already collected).
 * Returns true if inserted, false if skipped or updated.
 */
export function upsertCandidate(candidate: CandidateRow): boolean {
    const db = getDb();

    // Skip if already collected into articles
    const existing = db.prepare('SELECT 1 FROM articles WHERE id = ? OR link = ? LIMIT 1').get(candidate.id, candidate.link);
    if (existing) return false;

    const stmt = db.prepare(`
        INSERT INTO article_candidates (id, fakeid, aid, title, link, digest, cover, create_time, update_time, source, raw_json, fetched_at)
        VALUES (@id, @fakeid, @aid, @title, @link, @digest, @cover, @create_time, @update_time, @source, @raw_json, @fetched_at)
        ON CONFLICT(id) DO UPDATE SET
            title = excluded.title,
            digest = excluded.digest,
            cover = excluded.cover,
            update_time = excluded.update_time,
            raw_json = excluded.raw_json
    `);
    stmt.run(candidate);
    return true;
}

/**
 * Batch upsert candidates. Returns count of newly inserted candidates.
 */
export function upsertCandidates(candidates: CandidateRow[]): number {
    const db = getDb();
    let newCount = 0;
    const run = db.transaction(() => {
        for (const candidate of candidates) {
            if (upsertCandidate(candidate)) {
                newCount++;
            }
        }
    });
    run();
    return newCount;
}

/**
 * Get candidates with optional fakeid filter and pagination.
 */
export function getCandidates(fakeid?: string, limit = 50, offset = 0): CandidateRow[] {
    const db = getDb();
    if (fakeid) {
        return db.prepare(
            'SELECT * FROM article_candidates WHERE fakeid = ? ORDER BY create_time DESC LIMIT ? OFFSET ?'
        ).all(fakeid, limit, offset) as CandidateRow[];
    }
    return db.prepare(
        'SELECT * FROM article_candidates ORDER BY create_time DESC LIMIT ? OFFSET ?'
    ).all(limit, offset) as CandidateRow[];
}

/**
 * Count candidates with optional fakeid filter.
 */
export function getCandidateCount(fakeid?: string): number {
    const db = getDb();
    if (fakeid) {
        return (db.prepare('SELECT COUNT(*) as count FROM article_candidates WHERE fakeid = ?').get(fakeid) as any).count;
    }
    return (db.prepare('SELECT COUNT(*) as count FROM article_candidates').get() as any).count;
}

/**
 * Get candidate account summaries with counts.
 */
export function getCandidateAccountSummaries(): CandidateAccountSummary[] {
    const db = getDb();
    return db.prepare(`
        SELECT
            c.fakeid,
            COALESCE(w.nickname, '') as nickname,
            COALESCE(w.round_head_img, '') as round_head_img,
            COUNT(*) as candidate_count,
            MAX(c.create_time) as latest_create_time
        FROM article_candidates c
        LEFT JOIN watch_accounts w ON c.fakeid = w.fakeid
        GROUP BY c.fakeid
        ORDER BY candidate_count DESC
    `).all() as CandidateAccountSummary[];
}

/**
 * Get candidates by IDs for collecting.
 */
export function getCandidatesByIds(ids: string[]): CandidateRow[] {
    const db = getDb();
    const placeholders = ids.map(() => '?').join(',');
    return db.prepare(
        `SELECT * FROM article_candidates WHERE id IN (${placeholders})`
    ).all(...ids) as CandidateRow[];
}

/**
 * Delete candidates by IDs (dismiss or after collecting).
 */
export function deleteCandidates(ids: string[]): number {
    const db = getDb();
    const placeholders = ids.map(() => '?').join(',');
    const result = db.prepare(
        `DELETE FROM article_candidates WHERE id IN (${placeholders})`
    ).run(...ids);
    return result.changes;
}

/**
 * Get the latest article time for a fakeid in candidates table.
 * Used by crawl to determine incremental crawl watermark.
 */
export function getLatestCandidateTime(fakeid: string): number {
    const db = getDb();
    const row = db.prepare(
        'SELECT MAX(create_time) as latest FROM article_candidates WHERE fakeid = ?'
    ).get(fakeid) as any;
    return row?.latest || 0;
}
```

- [ ] **Step 2: Commit**

```bash
git add server/db/candidates.ts
git commit -m "feat: add candidates DB module with CRUD operations"
```

---

### Task 3: Candidates API endpoints

**Files:**
- Create: `server/api/candidates/index.get.ts`
- Create: `server/api/candidates/accounts.get.ts`
- Create: `server/api/candidates/dismiss.post.ts`

- [ ] **Step 1: Create GET /api/candidates endpoint**

Create `server/api/candidates/index.get.ts`:

```typescript
import { getCandidateCount, getCandidates } from '~/server/db/candidates';

export default defineEventHandler(event => {
    const query = getQuery<{ fakeid?: string; limit?: string; offset?: string }>(event);
    const fakeid = query.fakeid || undefined;
    const limit = Math.min(Number(query.limit) || 50, 200);
    const offset = Number(query.offset) || 0;

    const candidates = getCandidates(fakeid, limit, offset);
    const total = getCandidateCount(fakeid);

    return { candidates, total, limit, offset };
});
```

- [ ] **Step 2: Create GET /api/candidates/accounts endpoint**

Create `server/api/candidates/accounts.get.ts`:

```typescript
import { getCandidateAccountSummaries } from '~/server/db/candidates';

export default defineEventHandler(() => {
    const accounts = getCandidateAccountSummaries();
    return { accounts };
});
```

- [ ] **Step 3: Create POST /api/candidates/dismiss endpoint**

Create `server/api/candidates/dismiss.post.ts`:

```typescript
import { deleteCandidates } from '~/server/db/candidates';

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    const deleted = deleteCandidates(body.ids);
    return { success: true, deleted };
});
```

- [ ] **Step 4: Commit**

```bash
git add server/api/candidates/
git commit -m "feat: add candidate list, accounts, and dismiss API endpoints"
```

---

### Task 4: Collect pipeline service

**Files:**
- Create: `server/services/collect-pipeline.ts`

- [ ] **Step 1: Create the collect pipeline service**

This service handles the async work after articles are collected: downloading HTML and triggering AI analysis.

Create `server/services/collect-pipeline.ts`:

```typescript
import { getArticleHtml, upsertArticleHtml } from '~/server/db/html';
import { getArticlesWithoutAnalysis } from '~/server/db/analysis';
import { analyzeArticle } from '~/server/ai/index';
import type { ArticleRow } from '~/server/db/articles';

const USER_AGENT =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36 WAE/1.0';

function wait(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Run the collect pipeline for a set of newly collected articles.
 * Phase 1: Download HTML for each article.
 * Phase 2: Trigger AI analysis for articles with HTML.
 * Runs in the background — caller should not await this.
 */
export async function runCollectPipeline(articles: ArticleRow[]): Promise<void> {
    // Phase 1: Download HTML
    for (const article of articles) {
        if (!article.link) continue;

        // Skip if HTML already exists
        const existingHtml = getArticleHtml(article.link);
        if (existingHtml) continue;

        try {
            const response = await fetch(article.link, {
                headers: {
                    'User-Agent': USER_AGENT,
                    Referer: 'https://mp.weixin.qq.com/',
                },
            });

            if (!response.ok) {
                console.warn(`[collect-pipeline] HTML fetch failed for ${article.link}: HTTP ${response.status}`);
                continue;
            }

            const html = await response.text();
            upsertArticleHtml({
                url: article.link,
                fakeid: article.fakeid,
                title: article.title,
                html,
                fetched_at: Math.floor(Date.now() / 1000),
            });
            console.log(`[collect-pipeline] HTML fetched for: ${article.title}`);
        } catch (err: any) {
            console.warn(`[collect-pipeline] HTML fetch error for ${article.link}:`, err?.message);
        }

        await wait(2000);
    }

    // Phase 2: AI analysis
    const config = useRuntimeConfig();
    if (!config.aiApiKey) {
        console.log('[collect-pipeline] AI_API_KEY not configured, skipping analysis phase');
        return;
    }

    for (const article of articles) {
        if (!article.link) continue;

        // Only analyze if HTML exists
        const htmlRow = getArticleHtml(article.link);
        if (!htmlRow) continue;

        try {
            await analyzeArticle(article.link);
            console.log(`[collect-pipeline] Analysis complete for: ${article.title}`);
        } catch (err: any) {
            console.warn(`[collect-pipeline] Analysis error for ${article.link}:`, err?.message);
        }

        await wait(1000);
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add server/services/collect-pipeline.ts
git commit -m "feat: add collect pipeline service for HTML download + AI analysis"
```

---

### Task 5: Collect and import API endpoints

**Files:**
- Create: `server/api/articles/collect.post.ts`
- Create: `server/api/articles/import.post.ts`

- [ ] **Step 1: Create POST /api/articles/collect endpoint**

Create `server/api/articles/collect.post.ts`:

```typescript
import type { ArticleRow } from '~/server/db/articles';
import { upsertArticles } from '~/server/db/articles';
import { deleteCandidates, getCandidatesByIds } from '~/server/db/candidates';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

export default defineEventHandler(async event => {
    const body = await readBody<{ ids: string[] }>(event);

    if (!body?.ids || !Array.isArray(body.ids) || body.ids.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'ids array is required' });
    }

    // 1. Read candidates
    const candidates = getCandidatesByIds(body.ids);
    if (candidates.length === 0) {
        return { collected: 0, pipeline_started: false };
    }

    // 2. Convert to article rows and insert into articles table
    const articleRows: ArticleRow[] = candidates.map(c => ({
        id: c.id,
        fakeid: c.fakeid,
        aid: c.aid,
        title: c.title,
        link: c.link,
        digest: c.digest,
        cover: c.cover,
        create_time: c.create_time,
        update_time: c.update_time,
        is_deleted: 0,
        raw_json: c.raw_json,
    }));

    const newCount = upsertArticles(articleRows);

    // 3. Remove from candidates
    deleteCandidates(body.ids);

    // 4. Start async pipeline (don't await)
    runCollectPipeline(articleRows).catch(err => {
        console.error('[collect] Pipeline error:', err?.message);
    });

    return { collected: newCount, pipeline_started: true };
});
```

- [ ] **Step 2: Create POST /api/articles/import endpoint**

Create `server/api/articles/import.post.ts`:

```typescript
import type { ArticleRow } from '~/server/db/articles';
import { upsertArticles } from '~/server/db/articles';
import { runCollectPipeline } from '~/server/services/collect-pipeline';

export default defineEventHandler(async event => {
    const body = await readBody<{ urls: string[] }>(event);

    if (!body?.urls || !Array.isArray(body.urls) || body.urls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'urls array is required' });
    }

    // Validate URLs
    const validUrls = body.urls.filter(url => {
        try {
            const parsed = new URL(url);
            return parsed.hostname.includes('weixin.qq.com') || parsed.hostname.includes('mp.weixin.qq.com');
        } catch {
            return false;
        }
    });

    if (validUrls.length === 0) {
        throw createError({ statusCode: 400, statusMessage: 'No valid WeChat article URLs provided' });
    }

    const now = Math.floor(Date.now() / 1000);
    const articleRows: ArticleRow[] = validUrls.map((url, i) => ({
        id: `import:${now}:${i}`,
        fakeid: 'IMPORT',
        aid: `${now}_${i}`,
        title: '',
        link: url,
        digest: '',
        cover: '',
        create_time: now,
        update_time: now,
        is_deleted: 0,
        raw_json: JSON.stringify({ _source: 'import', _imported_at: now }),
    }));

    const newCount = upsertArticles(articleRows);

    // Start pipeline (will fetch HTML which contains the actual title)
    runCollectPipeline(articleRows).catch(err => {
        console.error('[import] Pipeline error:', err?.message);
    });

    return { imported: newCount, pipeline_started: true };
});
```

- [ ] **Step 3: Commit**

```bash
git add server/api/articles/collect.post.ts server/api/articles/import.post.ts
git commit -m "feat: add collect and import API endpoints with async pipeline"
```

---

### Task 6: Modify crawl service to target candidates

**Files:**
- Modify: `server/services/crawl.ts`

- [ ] **Step 1: Update crawl imports**

In `server/services/crawl.ts`, replace the article DB imports with candidate DB imports:

Replace:
```typescript
import { type ArticleRow, getLatestArticleTime, upsertArticles } from '~/server/db/articles';
import { getArticlesWithoutHtml, upsertArticleHtml } from '~/server/db/html';
```

With:
```typescript
import { getLatestArticleTime } from '~/server/db/articles';
import { type CandidateRow, getLatestCandidateTime, upsertCandidates } from '~/server/db/candidates';
```

- [ ] **Step 2: Update crawlAccount function**

Replace the current `crawlAccount` function body. The key changes:
1. Remove Phase 2 (HTML fetch) entirely
2. Return `{ newCandidates, error? }` instead of `{ newArticles, newHtml, error? }`
3. Task result uses `new_candidates` instead of `new_articles`/`new_html`

Replace the full `crawlAccount` function:

```typescript
export async function crawlAccount(
    fakeid: string,
    options: { watchArticleListIntervalSeconds?: number | string } = {}
): Promise<{ newCandidates: number; error?: string }> {
    // Validate session
    const cookie = await getActiveCookie();
    const token = await getActiveToken();
    if (!cookie || !token) {
        return { newCandidates: 0, error: 'No active session — cookie or token missing' };
    }

    // Create task run record
    const taskId = createTaskRun({
        fakeid,
        type: 'crawl',
        status: 'running',
        started_at: Math.floor(Date.now() / 1000),
        finished_at: null,
        result: null,
        error: null,
    });

    try {
        const articleListIntervalMs = getWatchArticleListIntervalMs(
            options.watchArticleListIntervalSeconds ?? getWatchArticleListIntervalSeconds()
        );

        // Fetch article list into candidates table (no HTML download)
        const newCandidates = await fetchArticleList(fakeid, cookie, token, articleListIntervalMs);

        const result = JSON.stringify({ new_candidates: newCandidates });
        updateTaskRun(taskId, {
            status: 'completed',
            finished_at: Math.floor(Date.now() / 1000),
            result,
        });

        console.log(`[crawl] ${fakeid}: ${newCandidates} new candidates`);
        return { newCandidates };
    } catch (err: any) {
        const errorMsg = err?.message || String(err);
        updateTaskRun(taskId, {
            status: 'failed',
            finished_at: Math.floor(Date.now() / 1000),
            error: errorMsg,
        });
        console.error(`[crawl] ${fakeid} failed:`, errorMsg);
        return { newCandidates: 0, error: errorMsg };
    }
}
```

- [ ] **Step 3: Update fetchArticleList to use candidates**

Replace the `fetchArticleList` function. Key changes:
1. Use `getLatestCandidateTime` combined with `getLatestArticleTime` for the watermark (take the max of both so we don't re-fetch articles already collected)
2. Build `CandidateRow[]` instead of `ArticleRow[]`
3. Call `upsertCandidates` instead of `upsertArticles`

```typescript
async function fetchArticleList(
    fakeid: string,
    cookie: string,
    token: string,
    crawlIntervalMs: number
): Promise<number> {
    // Use the max of candidates and articles latest time as watermark
    const candidateLatest = getLatestCandidateTime(fakeid);
    const articleLatest = getLatestArticleTime(fakeid);
    const latestTime = Math.max(candidateLatest, articleLatest);

    let begin = 0;
    let totalNew = 0;

    while (true) {
        const response = await fetch(
            'https://mp.weixin.qq.com/cgi-bin/appmsgpublish?' +
                new URLSearchParams({
                    sub: 'list',
                    search_field: 'null',
                    begin: String(begin),
                    count: String(ARTICLE_PAGE_SIZE),
                    query: '',
                    fakeid: fakeid,
                    type: '101_1',
                    free_publish_type: '1',
                    sub_action: 'list_ex',
                    token: token,
                    lang: 'zh_CN',
                    f: 'json',
                    ajax: '1',
                }),
            {
                headers: {
                    Cookie: cookie,
                    Referer: 'https://mp.weixin.qq.com/',
                    Origin: 'https://mp.weixin.qq.com',
                    'User-Agent': USER_AGENT,
                },
            }
        );

        const data = await response.json();

        if (data.base_resp?.ret === 200003) {
            throw new Error('Session expired (200003)');
        }

        if (data.base_resp?.ret !== 0) {
            throw new Error(`WeChat API error: ${data.base_resp?.ret} ${data.base_resp?.err_msg}`);
        }

        const publishPage: PublishPage = JSON.parse(data.publish_page);
        const publishList = publishPage.publish_list.filter(item => !!item.publish_info);

        if (publishList.length === 0) {
            break;
        }

        const candidateRows: CandidateRow[] = [];
        let reachedExisting = false;

        for (const item of publishList) {
            const publishInfo: PublishInfo = JSON.parse(item.publish_info);
            for (const article of publishInfo.appmsgex) {
                if (latestTime > 0 && article.create_time <= latestTime) {
                    reachedExisting = true;
                    break;
                }

                candidateRows.push(appMsgExToCandidateRow(fakeid, article));
            }
            if (reachedExisting) break;
        }

        if (candidateRows.length > 0) {
            totalNew += upsertCandidates(candidateRows);
        }

        if (reachedExisting) {
            break;
        }

        begin += ARTICLE_PAGE_SIZE;
        await wait(crawlIntervalMs);
    }

    return totalNew;
}
```

- [ ] **Step 4: Replace appMsgExToRow with appMsgExToCandidateRow**

Remove the old `appMsgExToRow` function and add:

```typescript
function appMsgExToCandidateRow(fakeid: string, article: AppMsgEx): CandidateRow {
    return {
        id: `${fakeid}:${article.aid}`,
        fakeid,
        aid: article.aid,
        title: article.title || '',
        link: article.link || '',
        digest: article.digest || '',
        cover: article.cover || '',
        create_time: article.create_time || 0,
        update_time: article.update_time || 0,
        source: 'watch',
        raw_json: JSON.stringify(article),
        fetched_at: Math.floor(Date.now() / 1000),
    };
}
```

- [ ] **Step 5: Remove fetchMissingHtml and processArticleImages functions**

Delete the `fetchMissingHtml` function (lines 179-219) and `processArticleImages` function (lines 244-275) entirely. Also remove the unused imports:

Remove:
```typescript
import * as cheerio from 'cheerio';
import { getWatchHtmlFetchIntervalMs } from '#shared/utils/sync-intervals';
import { getWatchHtmlFetchIntervalSeconds } from '~/server/db/settings';
import { downloadAndSaveImage } from './images';
```

Keep only:
```typescript
import { getWatchArticleListIntervalMs } from '#shared/utils/sync-intervals';
```

- [ ] **Step 6: Update the trigger endpoint**

Modify `server/api/watch/trigger.post.ts` to match the new return type:

Replace:
```typescript
const result = await crawlAccount(body.fakeid);
```

The result shape has changed from `{ newArticles, newHtml, error? }` to `{ newCandidates, error? }`. The endpoint returns the result directly, so the client-side will receive the new shape.

No code change needed in the handler itself since it returns the result object as-is. But verify that `WatchAccounts.vue` handles the new response shape (covered in Task 8).

- [ ] **Step 7: Commit**

```bash
git add server/services/crawl.ts
git commit -m "feat: crawl service now targets article_candidates instead of articles"
```

---

### Task 7: Update scheduler to remove analyze cron

**Files:**
- Modify: `server/scheduler/index.ts`

- [ ] **Step 1: Remove analyze job registration from refreshJobs**

In `server/scheduler/index.ts`, in the `refreshJobs()` function, remove the entire analyze job registration block (lines 53-67):

Remove:
```typescript
        // Register analyze job
        const analyzeJobKey = `analyze:${account.fakeid}`;
        if (cron.validate(account.analyze_cron)) {
            const job = cron.schedule(account.analyze_cron, async () => {
                console.log(`[scheduler] Analyze triggered for ${account.nickname || account.fakeid}`);
                await runAnalyzeJob(account.fakeid, account.nickname || account.fakeid);
            });
            activeJobs.set(analyzeJobKey, job);
            console.log(
                `[scheduler] Registered analyze job for ${account.nickname || account.fakeid}: ${account.analyze_cron}`
            );
        } else {
            console.warn(`[scheduler] Invalid analyze cron for ${account.fakeid}: ${account.analyze_cron}`);
        }
```

- [ ] **Step 2: Remove runAnalyzeJob function and unused imports**

Remove the `runAnalyzeJob` function (lines 94-111) and the import of `analyzeAccountArticles`:

Remove:
```typescript
import { analyzeAccountArticles } from '~/server/services/analyze';
```

- [ ] **Step 3: Update the crawl job log to say "candidates"**

In `runCrawlJob`, update the success log:

Replace:
```typescript
        console.log(
            `[scheduler] Crawl completed for ${name}: ${result.newArticles} new articles, ${result.newHtml} new HTML`
        );
```

With:
```typescript
        console.log(
            `[scheduler] Crawl completed for ${name}: ${result.newCandidates} new candidates`
        );
```

- [ ] **Step 4: Commit**

```bash
git add server/scheduler/index.ts
git commit -m "feat: remove analyze cron from scheduler, analysis now runs post-collect"
```

---

### Task 8: Client-side candidates API module

**Files:**
- Create: `apis/candidates.ts`

- [ ] **Step 1: Create the client API module**

Create `apis/candidates.ts`:

```typescript
export interface CandidateArticle {
    id: string;
    fakeid: string;
    aid: string;
    title: string;
    link: string;
    digest: string;
    cover: string;
    create_time: number;
    update_time: number;
    source: 'watch' | 'search' | 'import';
    raw_json: string;
    fetched_at: number;
}

export interface CandidateAccountSummary {
    fakeid: string;
    nickname: string;
    round_head_img: string;
    candidate_count: number;
    latest_create_time: number;
}

export interface CandidatesResponse {
    candidates: CandidateArticle[];
    total: number;
    limit: number;
    offset: number;
}

export interface CandidateAccountsResponse {
    accounts: CandidateAccountSummary[];
}

export async function fetchCandidates(fakeid?: string, limit = 50, offset = 0): Promise<CandidatesResponse> {
    const params: Record<string, string> = { limit: String(limit), offset: String(offset) };
    if (fakeid) params.fakeid = fakeid;
    return $fetch<CandidatesResponse>('/api/candidates', { params });
}

export async function fetchCandidateAccounts(): Promise<CandidateAccountsResponse> {
    return $fetch<CandidateAccountsResponse>('/api/candidates/accounts');
}

export async function dismissCandidates(ids: string[]): Promise<{ success: boolean; deleted: number }> {
    return $fetch('/api/candidates/dismiss', { method: 'POST', body: { ids } });
}

export async function collectArticles(ids: string[]): Promise<{ collected: number; pipeline_started: boolean }> {
    return $fetch('/api/articles/collect', { method: 'POST', body: { ids } });
}

export async function importArticlesByUrl(urls: string[]): Promise<{ imported: number; pipeline_started: boolean }> {
    return $fetch('/api/articles/import', { method: 'POST', body: { urls } });
}
```

- [ ] **Step 2: Commit**

```bash
git add apis/candidates.ts
git commit -m "feat: add client-side candidates API module"
```

---

### Task 9: Candidates page (待筛选)

**Files:**
- Create: `pages/dashboard/candidates.vue`

- [ ] **Step 1: Create the candidates page**

Create `pages/dashboard/candidates.vue`:

```vue
<script setup lang="ts">
import {
    type CandidateAccountSummary,
    type CandidateArticle,
    collectArticles,
    dismissCandidates,
    fetchCandidateAccounts,
    fetchCandidates,
    importArticlesByUrl,
} from '~/apis/candidates';
import { toastFactory } from '~/composables/useToast';

useHead({ title: '待筛选' });

const toast = toastFactory();

// State
const accounts = ref<CandidateAccountSummary[]>([]);
const candidates = ref<CandidateArticle[]>([]);
const selectedFakeid = ref<string>('__all__');
const selectedRows = ref<CandidateArticle[]>([]);
const loading = ref(false);
const accountsLoading = ref(false);
const collectLoading = ref(false);
const dismissLoading = ref(false);
const importLoading = ref(false);
const importOpen = ref(false);
const importUrls = ref('');

// Pagination
const page = ref(1);
const pageSize = 50;
const total = ref(0);
const totalPages = computed(() => Math.ceil(total.value / pageSize));

// Account filter options
const accountOptions = computed(() => {
    const totalCount = accounts.value.reduce((sum, a) => sum + a.candidate_count, 0);
    const allOption = { label: `全部 (${totalCount})`, value: '__all__' };
    const items = accounts.value.map(a => ({
        label: `${a.nickname || a.fakeid} (${a.candidate_count})`,
        value: a.fakeid,
    }));
    return [allOption, ...items];
});

// Table columns
const columns = [
    { key: 'select', label: '选择' },
    { key: 'title', label: '标题' },
    { key: 'digest', label: '摘要' },
    { key: 'create_time', label: '发布时间' },
    { key: 'source', label: '来源' },
    { key: 'actions', label: '操作' },
];

// Source label mapping
function sourceLabel(source: string): string {
    const map: Record<string, string> = { watch: '监控', search: '搜索', import: '导入' };
    return map[source] || source;
}

// Data loading
async function loadAccounts() {
    accountsLoading.value = true;
    try {
        const res = await fetchCandidateAccounts();
        accounts.value = res.accounts;
    } finally {
        accountsLoading.value = false;
    }
}

async function loadCandidates() {
    loading.value = true;
    try {
        const fakeid = selectedFakeid.value === '__all__' ? undefined : selectedFakeid.value;
        const offset = (page.value - 1) * pageSize;
        const res = await fetchCandidates(fakeid, pageSize, offset);
        candidates.value = res.candidates;
        total.value = res.total;
    } finally {
        loading.value = false;
    }
}

// Actions
async function handleCollect() {
    if (selectedRows.value.length === 0) {
        toast.warning('请先勾选要入库的文章');
        return;
    }
    collectLoading.value = true;
    try {
        const ids = selectedRows.value.map(r => r.id);
        const res = await collectArticles(ids);
        toast.success(`已入库 ${res.collected} 篇文章，后台正在下载正文和分析`);
        selectedRows.value = [];
        await Promise.all([loadCandidates(), loadAccounts()]);
    } catch (err: any) {
        toast.error(`入库失败: ${err?.message}`);
    } finally {
        collectLoading.value = false;
    }
}

async function handleDismiss() {
    if (selectedRows.value.length === 0) {
        toast.warning('请先勾选要忽略的文章');
        return;
    }
    dismissLoading.value = true;
    try {
        const ids = selectedRows.value.map(r => r.id);
        const res = await dismissCandidates(ids);
        toast.info(`已忽略 ${res.deleted} 篇文章`);
        selectedRows.value = [];
        await Promise.all([loadCandidates(), loadAccounts()]);
    } catch (err: any) {
        toast.error(`忽略失败: ${err?.message}`);
    } finally {
        dismissLoading.value = false;
    }
}

async function handleImport() {
    const urls = importUrls.value
        .split('\n')
        .map(u => u.trim())
        .filter(u => u.length > 0);
    if (urls.length === 0) {
        toast.warning('请输入至少一个链接');
        return;
    }
    importLoading.value = true;
    try {
        const res = await importArticlesByUrl(urls);
        toast.success(`已导入 ${res.imported} 篇文章，后台正在下载正文`);
        importOpen.value = false;
        importUrls.value = '';
    } catch (err: any) {
        toast.error(`导入失败: ${err?.message}`);
    } finally {
        importLoading.value = false;
    }
}

function handleCollectSingle(candidate: CandidateArticle) {
    selectedRows.value = [candidate];
    handleCollect();
}

function formatTime(ts: number): string {
    if (!ts) return '-';
    return new Date(ts * 1000).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    });
}

// Watchers
watch(selectedFakeid, () => {
    page.value = 1;
    loadCandidates();
});

watch(page, () => {
    loadCandidates();
});

onMounted(() => {
    loadAccounts();
    loadCandidates();
});
</script>

<template>
    <div class="flex h-full min-h-0 flex-col">
        <Teleport defer to="#title">
            <h1>待筛选</h1>
        </Teleport>

        <!-- Toolbar -->
        <div class="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
            <USelectMenu
                v-model="selectedFakeid"
                :options="accountOptions"
                value-attribute="value"
                option-attribute="label"
                class="w-56"
                placeholder="选择公众号"
            />

            <UBadge color="info" variant="subtle" class="text-xs">
                共 {{ total }} 篇待筛选
            </UBadge>

            <div class="ml-auto flex gap-2">
                <UButton
                    color="primary"
                    :loading="collectLoading"
                    :disabled="selectedRows.length === 0"
                    @click="handleCollect"
                >
                    入库 ({{ selectedRows.length }})
                </UButton>
                <UButton
                    color="neutral"
                    variant="outline"
                    :loading="dismissLoading"
                    :disabled="selectedRows.length === 0"
                    @click="handleDismiss"
                >
                    忽略
                </UButton>
                <UButton
                    color="neutral"
                    variant="outline"
                    icon="i-lucide:link"
                    @click="importOpen = true"
                >
                    导入链接
                </UButton>
                <UButton
                    color="neutral"
                    variant="ghost"
                    icon="i-lucide:refresh-cw"
                    :loading="loading"
                    @click="loadCandidates(); loadAccounts()"
                />
            </div>
        </div>

        <!-- Table -->
        <div class="min-h-0 flex-1 overflow-auto px-4 sm:px-6">
            <UTable
                v-model="selectedRows"
                :rows="candidates"
                :columns="columns"
                :loading="loading"
                by="id"
                sticky
                :empty-state="{ icon: 'i-lucide:inbox', label: '没有待筛选的文章' }"
            >
                <template #title-data="{ row }">
                    <div class="max-w-md">
                        <a
                            :href="row.link"
                            target="_blank"
                            class="line-clamp-1 font-medium text-primary hover:underline"
                        >
                            {{ row.title || '(无标题)' }}
                        </a>
                    </div>
                </template>

                <template #digest-data="{ row }">
                    <span class="line-clamp-1 text-xs text-muted">{{ row.digest || '-' }}</span>
                </template>

                <template #create_time-data="{ row }">
                    <span class="text-xs text-muted">{{ formatTime(row.create_time) }}</span>
                </template>

                <template #source-data="{ row }">
                    <UBadge variant="subtle" color="neutral" class="text-xs">
                        {{ sourceLabel(row.source) }}
                    </UBadge>
                </template>

                <template #actions-data="{ row }">
                    <div class="flex gap-1">
                        <UButton
                            size="xs"
                            color="primary"
                            variant="ghost"
                            icon="i-lucide:plus"
                            @click="handleCollectSingle(row)"
                        />
                        <UButton
                            size="xs"
                            color="neutral"
                            variant="ghost"
                            icon="i-lucide:external-link"
                            :href="row.link"
                            target="_blank"
                            tag="a"
                        />
                    </div>
                </template>
            </UTable>
        </div>

        <!-- Pagination -->
        <div v-if="totalPages > 1" class="flex items-center justify-between border-t border-default px-4 py-3 sm:px-6">
            <span class="text-xs text-muted">
                第 {{ page }} / {{ totalPages }} 页，共 {{ total }} 篇
            </span>
            <div class="flex gap-2">
                <UButton
                    size="xs"
                    variant="outline"
                    color="neutral"
                    :disabled="page <= 1"
                    @click="page--"
                >
                    上一页
                </UButton>
                <UButton
                    size="xs"
                    variant="outline"
                    color="neutral"
                    :disabled="page >= totalPages"
                    @click="page++"
                >
                    下一页
                </UButton>
            </div>
        </div>

        <!-- Import URL Modal -->
        <UModal v-model:open="importOpen">
            <template #content>
                <UCard>
                    <template #header>
                        <h3 class="text-base font-semibold">导入微信文章链接</h3>
                    </template>

                    <UTextarea
                        v-model="importUrls"
                        placeholder="每行一个微信文章链接，例如：&#10;https://mp.weixin.qq.com/s/xxx&#10;https://mp.weixin.qq.com/s/yyy"
                        :rows="6"
                        autoresize
                    />

                    <template #footer>
                        <div class="flex justify-end gap-2">
                            <UButton color="neutral" variant="outline" @click="importOpen = false">
                                取消
                            </UButton>
                            <UButton
                                color="primary"
                                :loading="importLoading"
                                @click="handleImport"
                            >
                                导入
                            </UButton>
                        </div>
                    </template>
                </UCard>
            </template>
        </UModal>
    </div>
</template>
```

- [ ] **Step 2: Commit**

```bash
git add pages/dashboard/candidates.vue
git commit -m "feat: add candidates curation page with table, collect, dismiss, and import"
```

---

### Task 10: Navigation and route metadata updates

**Files:**
- Modify: `components/dashboard/NavMenus.vue`
- Modify: `pages/dashboard.vue`

- [ ] **Step 1: Add "待筛选" to the sidebar navigation**

In `components/dashboard/NavMenus.vue`, add a new entry in the first group (采集), right after the "公众号管理" item:

Replace:
```typescript
        { label: '公众号管理', icon: 'i-lucide:users', to: '/dashboard/account' },
        { label: '文章下载', icon: 'i-lucide:file-down', to: '/dashboard/article' },
```

With:
```typescript
        { label: '公众号管理', icon: 'i-lucide:users', to: '/dashboard/account' },
        { label: '待筛选', icon: 'i-lucide:scan-search', to: '/dashboard/candidates' },
        { label: '文章下载', icon: 'i-lucide:file-down', to: '/dashboard/article' },
```

- [ ] **Step 2: Add route metadata in dashboard.vue**

In `pages/dashboard.vue`, add a new entry to the `pageMetaMap` object, after the `/dashboard/account` entry:

Add:
```typescript
    '/dashboard/candidates': {
        eyebrow: 'Article Curation',
        description: '浏览监控公众号的最新文章，筛选优质内容入库。',
    },
```

- [ ] **Step 3: Commit**

```bash
git add components/dashboard/NavMenus.vue pages/dashboard.vue
git commit -m "feat: add candidates page to sidebar navigation and route metadata"
```

---

### Task 11: Update WatchAccounts component for new crawl response

**Files:**
- Modify: `components/manage/WatchAccounts.vue`

- [ ] **Step 1: Find and update the crawl trigger toast message**

In `components/manage/WatchAccounts.vue`, find the code that handles the crawl trigger response and update it to use the new field name.

Search for `newArticles` or `new_articles` in the trigger handler and replace with `newCandidates`:

The trigger handler likely has code like:
```typescript
toast.success(`爬取完成: ${res.newArticles} 篇新文章, ${res.newHtml} 篇HTML`);
```

Replace with:
```typescript
toast.success(`爬取完成: ${res.newCandidates} 篇新候选文章`);
```

Also update the `analyze_cron` column visibility — remove it from the table columns since analyze is no longer cron-scheduled. Find the column definition:
```typescript
{ key: 'analyze_cron', label: '分析周期' },
```

Remove this line from the `tableColumns` array.

- [ ] **Step 2: Remove analyze_cron from the Add/Edit modals**

In the Add modal, remove the `<UFormGroup>` for `analyze_cron` and its corresponding `addForm.analyze_cron` field.

In the Edit modal, remove the `<UFormGroup>` for `analyze_cron` and its corresponding `editForm.analyze_cron` field.

- [ ] **Step 3: Commit**

```bash
git add components/manage/WatchAccounts.vue
git commit -m "feat: update WatchAccounts for new crawl response, remove analyze_cron UI"
```

---

### Task 12: Update TaskHistory component for new result format

**Files:**
- Modify: `components/manage/TaskHistory.vue`

- [ ] **Step 1: Update the parseResult function**

In `components/manage/TaskHistory.vue`, find the `parseResult` function that renders task results. Update the crawl result rendering:

Replace the crawl result parsing (something like `新文章: ${r.new_articles}, HTML: ${r.new_html}`) with:

```typescript
`新候选: ${r.new_candidates}`
```

- [ ] **Step 2: Commit**

```bash
git add components/manage/TaskHistory.vue
git commit -m "feat: update TaskHistory to show new_candidates in crawl results"
```

---

### Task 13: Verify end-to-end flow

- [ ] **Step 1: Start dev server and verify migration**

Run: `yarn dev`

Check console for migration v4 applied successfully.

- [ ] **Step 2: Verify the candidates page loads**

Navigate to `/dashboard/candidates` in the browser. Verify:
- Page loads without errors
- Empty state shows "没有待筛选的文章"
- Account dropdown shows "全部 (0)"

- [ ] **Step 3: Trigger a crawl and verify candidates appear**

Go to 任务管理 → 监控公众号 → click 爬取 on a monitored account.
Verify:
- Toast shows "爬取完成: X 篇新候选文章"
- Navigate to 待筛选 page — articles appear in the table
- Articles are NOT in the 已同步文章 or 文章下载 pages

- [ ] **Step 4: Test collect flow**

On the 待筛选 page:
- Select a few articles
- Click 入库
- Verify toast shows success
- Selected articles disappear from candidates table
- Navigate to 文章下载 page — articles now appear there
- Over time, check that HTML and AI analysis complete (has_html / has_analysis become true)

- [ ] **Step 5: Test dismiss flow**

Select some candidates → click 忽略 → verify they are removed.

- [ ] **Step 6: Test import flow**

Click 导入链接 → paste a WeChat article URL → click 导入 → verify success toast.
Navigate to 文章下载 → imported article appears.

- [ ] **Step 7: Commit any fixes**

If any issues are found during testing, fix and commit.
