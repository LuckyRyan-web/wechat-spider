export interface WatchAccountLike {
    fakeid: string;
    nickname: string;
    round_head_img?: string;
}

export interface ArticleAccountLike extends WatchAccountLike {
    article_count?: number;
    latest_create_time?: number;
}

export function getAddableWatchAccountCandidates<T extends ArticleAccountLike>(
    articleAccounts: T[],
    watchAccounts: WatchAccountLike[]
): T[] {
    const watchedFakeids = new Set(watchAccounts.map(account => account.fakeid).filter(Boolean));

    return articleAccounts.filter(account => account.fakeid && !watchedFakeids.has(account.fakeid));
}
