import { getDb } from './index';

export interface ArticleAnalysisRow {
  id?: number;
  url: string;
  analysis_type: 'summary' | 'classification' | 'style';
  result: string;
  model: string;
  provider: string;
  tokens_used: number;
  created_at: number;
}

export function upsertAnalysis(row: Omit<ArticleAnalysisRow, 'id'>): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO article_analysis (url, analysis_type, result, model, provider, tokens_used, created_at)
     VALUES (@url, @analysis_type, @result, @model, @provider, @tokens_used, @created_at)
     ON CONFLICT(url, analysis_type) DO UPDATE SET
       result = excluded.result,
       model = excluded.model,
       provider = excluded.provider,
       tokens_used = excluded.tokens_used,
       created_at = excluded.created_at`,
  ).run(row);
}

export function getAnalysisByUrl(url: string): ArticleAnalysisRow[] {
  const db = getDb();
  return db.prepare('SELECT * FROM article_analysis WHERE url = ?').all(url) as ArticleAnalysisRow[];
}

export function getAnalysis(url: string, type: string): ArticleAnalysisRow | undefined {
  const db = getDb();
  return db
    .prepare('SELECT * FROM article_analysis WHERE url = ? AND analysis_type = ?')
    .get(url, type) as ArticleAnalysisRow | undefined;
}

export function getArticlesWithoutAnalysis(
  analysisType: string,
  fakeid?: string,
  limit = 50,
): { url: string; title: string }[] {
  const db = getDb();
  const fakeidFilter = fakeid ? 'AND h.fakeid = ?' : '';
  const values: any[] = [analysisType];
  if (fakeid) values.push(fakeid);
  values.push(limit);

  return db
    .prepare(
      `SELECT h.url, h.title FROM article_html h
       LEFT JOIN article_analysis a ON h.url = a.url AND a.analysis_type = ?
       WHERE a.id IS NULL ${fakeidFilter}
       ORDER BY h.fetched_at DESC
       LIMIT ?`,
    )
    .all(...values) as { url: string; title: string }[];
}
