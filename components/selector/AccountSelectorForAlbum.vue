<template>
    <USelectMenu
        v-model="selected"
        size="sm"
        color="neutral"
        :search-input="{ placeholder: '筛选公众号...' }"
        :items="sortedAccountInfos"
        label-key="nickname"
        placeholder="请选择公众号"
    >
        <template #default>
            <UAvatar v-if="selected" :src="resolveAvatarSrc(selected.round_head_img)" size="2xs" />
            <span v-if="selected" class="max-w-30 line-clamp-1">{{ selected.nickname }}</span>
            <span v-if="selected" class="shrink-0">({{ selected.albums!.length }}个合集)</span>
        </template>
        <template #item="{ item: account }">
            <UAvatar :src="resolveAvatarSrc(account.round_head_img)" size="sm" />
            <div>
                <p class="text-sm font-medium text-highlighted">{{ account.nickname }}</p>
                <p class="text-sm text-muted">合集数: {{ account.albums.length }}</p>
            </div>
        </template>
        <template #empty="{ searchTerm }">
            <template v-if="searchTerm">
                未找到匹配「{{ searchTerm }}」的公众号<br />请先在「<NuxtLink
                    to="/dashboard/account"
                    class="text-primary hover:underline"
                    >公众号管理</NuxtLink
                >」中添加
            </template>
            <template v-else>
                暂无公众号，请先在「<NuxtLink to="/dashboard/account" class="text-primary hover:underline"
                    >公众号管理</NuxtLink
                >」中添加
            </template>
        </template>
    </USelectMenu>
</template>

<script setup lang="ts">
import { fetchServerArticleAccounts, fetchServerArticles, type ServerArticleAccountRow } from '~/apis/server';
import { IMAGE_PROXY } from '~/config';
import type { AppMsgAlbumInfo } from '~/types/types';

interface AccountInfo extends ServerArticleAccountRow {
    albums?: AppMsgAlbumInfo[];
}

function resolveAvatarSrc(url?: string) {
    if (!url) return '';
    return /^https?:\/\//i.test(url) ? url : IMAGE_PROXY + url;
}

function parseRawArticle(rawJson: string): { appmsg_album_infos?: AppMsgAlbumInfo[] } {
    try {
        return JSON.parse(rawJson || '{}');
    } catch {
        return {};
    }
}

const cachedAccountInfos: AccountInfo[] = reactive([]);
const sortedAccountInfos = computed(() => {
    cachedAccountInfos.sort((a, b) => {
        if (a.albums && b.albums) {
            return a.albums.length > b.albums.length ? -1 : 1;
        } else {
            return 0;
        }
    });
    return cachedAccountInfos;
});

async function fetchAllServerArticlesByFakeid(fakeid: string) {
    const rows = [];
    const pageSize = 200;
    let offset = 0;
    let total = 0;

    do {
        const response = await fetchServerArticles(fakeid, pageSize, offset);
        rows.push(...response.articles);
        total = response.total;
        offset += response.articles.length;
        if (response.articles.length === 0) {
            break;
        }
    } while (offset < total);

    return rows;
}

// 获取公众号下所有的合集数据（根据 SQLite 中已缓存的文章数据）
async function getAllAlbums(fakeid: string) {
    const articles = await fetchAllServerArticlesByFakeid(fakeid);
    const albums: AppMsgAlbumInfo[] = [];
    articles
        .flatMap(article => parseRawArticle(article.raw_json).appmsg_album_infos || [])
        .forEach(album => {
            if (!albums.some(a => a.id === album.id)) {
                albums.push(album);
            }
        });

    return albums;
}

async function loadAccounts() {
    const response = await fetchServerArticleAccounts();
    const rows = await Promise.all(
        response.accounts.map(async account => ({
            ...account,
            albums: await getAllAlbums(account.fakeid),
        }))
    );
    cachedAccountInfos.splice(0, cachedAccountInfos.length, ...rows);
}

await loadAccounts();

const selected = defineModel<AccountInfo | undefined>();
</script>
