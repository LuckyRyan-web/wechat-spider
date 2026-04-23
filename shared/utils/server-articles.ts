import type { ServerArticleRow } from '~/apis/server';
import type { AppMsgEx } from '~/types/types';

type ServerArticleSource = Pick<
    AppMsgEx,
    'aid' | 'title' | 'link' | 'digest' | 'cover' | 'create_time' | 'update_time' | 'is_deleted'
>;

export function buildServerArticleRow<T extends ServerArticleSource>(
    fakeid: string,
    article: T,
    rawData: unknown = article
): ServerArticleRow {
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
        is_deleted: article.is_deleted ? 1 : 0,
        has_html: 0,
        raw_json: JSON.stringify(rawData),
    };
}

export function buildServerArticleRows<T extends ServerArticleSource>(
    fakeid: string,
    articles: T[],
    getRawData: (article: T) => unknown = article => article
): ServerArticleRow[] {
    return articles.map(article => buildServerArticleRow(fakeid, article, getRawData(article)));
}
