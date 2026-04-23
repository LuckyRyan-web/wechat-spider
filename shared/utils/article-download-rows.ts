import type { AppMsgAlbumInfo, AppMsgExWithFakeID } from '../../types/types';
import type { ArticleMetadata } from '../../utils/download/types';

export interface ServerArticleListRow {
    id: string;
    fakeid: string;
    aid: string;
    title: string;
    link: string;
    digest: string;
    cover: string;
    create_time: number;
    update_time: number;
    is_deleted: number;
    has_html: number;
    has_analysis: number;
    raw_json: string;
}

export interface ArticleDownloadRow extends AppMsgExWithFakeID, Partial<ArticleMetadata> {
    contentDownload: boolean;
    commentDownload: boolean;
}

function parseRawJson(rawJson: string): Record<string, any> {
    try {
        const raw = JSON.parse(rawJson || '{}');
        return raw && typeof raw === 'object' ? raw : {};
    } catch {
        return {};
    }
}

function numberValue(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function optionalNumberValue(value: unknown): number | undefined {
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function stringValue(value: unknown, fallback = ''): string {
    return typeof value === 'string' ? value : fallback;
}

function albumInfosValue(value: unknown): AppMsgAlbumInfo[] {
    return Array.isArray(value) ? (value as AppMsgAlbumInfo[]) : [];
}

export function mapServerArticleRowToDownloadRow(row: ServerArticleListRow): ArticleDownloadRow {
    const raw = parseRawJson(row.raw_json);

    return {
        aid: row.aid,
        album_id: stringValue(raw.album_id),
        appmsg_album_infos: albumInfosValue(raw.appmsg_album_infos),
        appmsgid: numberValue(raw.appmsgid, Number(row.aid.split('_')[0]) || 0),
        author_name: stringValue(raw.author_name, ''),
        ban_flag: numberValue(raw.ban_flag, 0),
        checking: numberValue(raw.checking, 0),
        copyright_stat: numberValue(raw.copyright_stat, 0),
        copyright_type: numberValue(raw.copyright_type, 0),
        cover: row.cover || stringValue(raw.cover),
        cover_img: stringValue(raw.cover_img || raw.cover, row.cover),
        cover_img_theme_color: raw.cover_img_theme_color,
        create_time: row.create_time,
        digest: row.digest || stringValue(raw.digest),
        fakeid: row.fakeid,
        has_red_packet_cover: numberValue(raw.has_red_packet_cover, 0),
        is_deleted: Boolean(row.is_deleted),
        is_pay_subscribe: numberValue(raw.is_pay_subscribe, 0),
        item_show_type: numberValue(raw.item_show_type, 0),
        itemidx: numberValue(raw.itemidx, Number(row.aid.split('_')[1]) || 1),
        link: row.link,
        media_duration: stringValue(raw.media_duration, '0:00'),
        mediaapi_publish_status: numberValue(raw.mediaapi_publish_status, 0),
        pic_cdn_url_1_1: stringValue(raw.pic_cdn_url_1_1),
        pic_cdn_url_3_4: stringValue(raw.pic_cdn_url_3_4),
        pic_cdn_url_16_9: stringValue(raw.pic_cdn_url_16_9),
        pic_cdn_url_235_1: stringValue(raw.pic_cdn_url_235_1),
        title: row.title || stringValue(raw.title, '未命名文章'),
        update_time: row.update_time,
        _status: stringValue(raw._status),
        _single: Boolean(raw._single) || undefined,
        contentDownload: Boolean(row.has_html),
        commentDownload: Boolean(raw.commentDownload),
        readNum: optionalNumberValue(raw.readNum),
        oldLikeNum: optionalNumberValue(raw.oldLikeNum),
        shareNum: optionalNumberValue(raw.shareNum),
        likeNum: optionalNumberValue(raw.likeNum),
        commentNum: optionalNumberValue(raw.commentNum),
    };
}
