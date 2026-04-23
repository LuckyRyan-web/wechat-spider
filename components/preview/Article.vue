<template>
    <div>
        <USlideover v-model:open="isOpen" :ui="{ content: 'max-w-[720px]' }">
            <template #content>
                <HtmlRenderer :html="articleHtml" v-model:show="isOpen" />
            </template>
        </USlideover>
    </div>
</template>

<script setup lang="ts">
import { parseCgiDataNew } from '#shared/utils/html';
import { renderHTMLFromCgiDataNew } from '#shared/utils/renderer';
import { fetchServerArticleHtml } from '~/apis/server';
import HtmlRenderer from '~/components/preview/HtmlRenderer.vue';
import toastFactory from '~/composables/toast';
import type { AppMsgEx } from '~/types/types';

defineExpose({
    open: open,
});

const toast = toastFactory();

const isOpen = ref(false);
const articleHtml = ref('');

async function open(article: AppMsgEx) {
    articleHtml.value = '';
    try {
        const htmlAsset = await getPreviewHtml(article);
        if (htmlAsset.html) {
            isOpen.value = true;
            const cgiData = await parseCgiDataNew(htmlAsset.html);

            articleHtml.value = cgiData ? await renderHTMLFromCgiDataNew(cgiData, true) : htmlAsset.html;
            return;
        }
    } catch (error) {
        console.error('加载文章预览失败:', error);
    }

    if (!articleHtml.value) {
        toast.warning('文章预览失败', `文章【${article.title}】还未拉取文章内容`);
    }
}

async function getPreviewHtml(article: AppMsgEx): Promise<{ html: string; title: string; url: string }> {
    const serverHtml = await fetchServerArticleHtml(article.link);
    return {
        html: serverHtml.html,
        title: serverHtml.title || article.title,
        url: serverHtml.url,
    };
}
</script>
