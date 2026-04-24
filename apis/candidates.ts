import type { CandidateArticleRow } from '#shared/utils/candidate-articles';
import type { CandidateArticleSourceType } from '#shared/utils/candidate-sources';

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
    source: CandidateArticleSourceType;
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

export async function saveCandidateArticles(
    candidates: CandidateArticleRow[]
): Promise<{ success: boolean; new_count: number; total_received: number }> {
    return $fetch('/api/candidates', { method: 'POST', body: { candidates } });
}

export async function dismissCandidates(ids: string[]): Promise<{ success: boolean; deleted: number }> {
    return $fetch('/api/candidates/dismiss', { method: 'POST', body: { ids } });
}

export async function deleteCandidateArticlesByFakeid(
    fakeid: string
): Promise<{ success: boolean; deleted_count: number }> {
    return $fetch('/api/candidates/by-fakeid', { method: 'DELETE', query: { fakeid } });
}

export async function collectArticles(ids: string[]): Promise<{ collected: number; pipeline_started: boolean }> {
    return $fetch('/api/articles/collect', { method: 'POST', body: { ids } });
}

export async function importArticlesByUrl(urls: string[]): Promise<{ imported: number; pipeline_started: boolean }> {
    return $fetch('/api/articles/import', { method: 'POST', body: { urls } });
}
