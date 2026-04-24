type CandidateArticleSource = {
    aid: string;
    title?: string;
    link?: string;
    digest?: string;
    cover?: string;
    create_time?: number;
    update_time?: number;
    is_deleted?: number | boolean;
};

type CandidateAccountSource = {
    fakeid: string;
    nickname?: string;
    round_head_img?: string;
};

export type CandidateArticleSourceType = 'watch' | 'search' | 'import' | 'album';

export type CandidateArticleRow = {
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
};

export function buildCandidateArticleRow<T extends CandidateArticleSource>(
    account: CandidateAccountSource,
    article: T,
    source: CandidateArticleSourceType,
    fetchedAt = Math.floor(Date.now() / 1000)
): CandidateArticleRow {
    return {
        id: `${account.fakeid}:${article.aid}`,
        fakeid: account.fakeid,
        aid: article.aid,
        title: article.title || '',
        link: article.link || '',
        digest: article.digest || '',
        cover: article.cover || '',
        create_time: article.create_time || 0,
        update_time: article.update_time || 0,
        source,
        raw_json: JSON.stringify({
            ...article,
            accountName: account.nickname || '',
            round_head_img: account.round_head_img || '',
        }),
        fetched_at: fetchedAt,
    };
}

export function buildCandidateArticleRows<T extends CandidateArticleSource>(
    account: CandidateAccountSource,
    articles: T[],
    source: CandidateArticleSourceType,
    fetchedAt = Math.floor(Date.now() / 1000)
): CandidateArticleRow[] {
    return articles.map(article => buildCandidateArticleRow(account, article, source, fetchedAt));
}
