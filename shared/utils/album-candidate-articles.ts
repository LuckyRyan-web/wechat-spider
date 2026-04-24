import type { ArticleItem } from '../../types/album';
import { buildCandidateArticleRows } from './candidate-articles.ts';

type AlbumCandidateAccountSource = {
    fakeid: string;
    nickname?: string;
    round_head_img?: string;
};

type AlbumCandidateInfo = {
    id: string;
    title?: string;
};

function numberValue(value: string | undefined): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

export function buildAlbumCandidateArticleRows(
    account: AlbumCandidateAccountSource,
    album: AlbumCandidateInfo,
    articles: ArticleItem[],
    fetchedAt = Math.floor(Date.now() / 1000)
) {
    return buildCandidateArticleRows(
        account,
        articles.map(article => {
            const createTime = numberValue(article.create_time);
            const msgid = numberValue(article.msgid);
            const itemidx = numberValue(article.itemidx);
            const aid = `${article.msgid}_${article.itemidx}`;

            return {
                aid,
                title: article.title,
                link: article.url,
                digest: '',
                cover: article.cover_img_1_1,
                create_time: createTime,
                update_time: createTime,
                is_deleted: 0,
                album_id: album.id,
                album_title: album.title || '',
                appmsgid: msgid,
                itemidx,
                cover_img: article.cover_img_1_1,
            };
        }),
        'album',
        fetchedAt
    );
}
