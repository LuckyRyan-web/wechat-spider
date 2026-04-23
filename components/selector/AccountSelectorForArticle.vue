<template>
  <USelectMenu
    v-model="selected"
    size="md"
    color="gray"
    :search-input="{ placeholder: '筛选公众号...' }"
    :items="sortedAccountInfos"
    label-key="nickname"
    placeholder="请选择公众号"
  >
    <template #default>
      <UAvatar v-if="selected" :src="selected.round_head_img" size="2xs" />
      <span v-if="selected" class="max-w-30 line-clamp-1">{{ selected.nickname }}</span>
      <span v-if="selected" class="shrink-0">({{ selected.article_count }}篇)</span>
    </template>
    <template #item="{ item: account }">
      <UAvatar :src="account.round_head_img" size="sm" />
      <div>
        <p class="text-[16px]">{{ account.nickname }}</p>
        <p class="text-gray-500 text-sm">SQLite 文章数: {{ account.article_count }}</p>
      </div>
    </template>
    <template #empty="{ searchTerm }">
      <template v-if="searchTerm">
        未找到匹配「{{ searchTerm }}」的公众号<br />请先在「<NuxtLink
          to="/dashboard/account"
          class="text-blue-500 hover:underline"
          >公众号管理</NuxtLink
        >」中添加
      </template>
      <template v-else>
        暂无公众号，请先在「<NuxtLink to="/dashboard/account" class="text-blue-500 hover:underline">公众号管理</NuxtLink
        >」中添加
      </template>
    </template>
  </USelectMenu>
</template>

<script setup lang="ts">
import { fetchServerArticleAccounts, type ServerArticleAccountRow } from '~/apis/server';

const cachedAccountInfos = await fetchServerArticleAccounts();
const sortedAccountInfos = computed(() => {
  cachedAccountInfos.accounts.sort((a, b) => {
    return a.article_count > b.article_count ? -1 : 1;
  });
  return cachedAccountInfos.accounts;
});

const selected = defineModel<ServerArticleAccountRow | undefined>();
</script>
