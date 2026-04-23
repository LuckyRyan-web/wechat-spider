<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <template #header>
            <p class="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">Proxy Nodes</p>
            <h3 class="mt-1 text-base font-semibold text-highlighted">代理节点</h3>
            <p class="mt-1 text-sm text-muted">
                若此处留空，则网站将使用
                <ExternalLink :href="docsWebSite + '/get-started/proxy.html'" text="公共代理" /> 进行资源下载。
            </p>
            <p class="mt-1 text-sm">
                <ExternalLink :href="docsWebSite + '/get-started/private-proxy.html'" text="如何搭建代理节点？" />
            </p>
        </template>

        <div class="grid gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
            <textarea
                v-model="textareaValue"
                class="h-[360px] resize-none rounded-lg border border-muted bg-default p-3 font-mono text-sm text-highlighted outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
                spellcheck="false"
                placeholder="请填写私有部署的代理地址，一行一个"
            ></textarea>
            <div class="flex min-w-0 flex-col justify-between">
                <div class="rounded-lg border border-muted bg-elevated/50 p-4">
                    <p class="font-medium text-highlighted">代理节点地址要求：</p>
                    <ol class="mt-3 space-y-2 text-sm leading-6 text-muted">
                        <li>
                            <p>1. 以 <code class="font-mono text-error">http/https</code> 开头的绝对路径地址。</p>
                            <p>
                                2. 该地址在使用时后面会自动拼接
                                <code class="font-mono text-error">?url=</code> 等参数，请确保格式正确。
                            </p>
                        </li>
                    </ol>
                    <p class="mt-4 text-sm font-medium text-highlighted">代理示例：</p>
                    <p><code class="font-mono text-error">https://wproxy-01.deno.dev</code></p>
                    <p><code class="font-mono text-error">https://wproxy-01.deno.dev/</code></p>
                </div>
                <UButton type="submit" color="primary" size="sm" class="mt-5 w-24 justify-center" @click="save">
                    {{ saveBtnText }}
                </UButton>
            </div>
        </div>
    </UCard>
</template>

<script setup lang="ts">
import ExternalLink from '~/components/base/ExternalLink.vue';
import { docsWebSite } from '~/config';
import type { Preferences } from '~/types/preferences';
import { dashboardCardUi } from '~/utils/dashboard-ui';

const preferences: Ref<Preferences> = usePreferences() as unknown as Ref<Preferences>;

const textareaValue = ref('');
const proxyList = computed(() => {
    return textareaValue.value
        .split('\n')
        .map(line => line.trim())
        .filter(line => line.length > 0 && line.startsWith('http'));
});

onMounted(() => {
    try {
        const configuredProxyList = (preferences.value as Preferences).privateProxyList;
        if (configuredProxyList.length > 0) {
            textareaValue.value = configuredProxyList.join('\n');
        }
    } catch (e) {}
});

const saveBtnText = ref('保存');
async function save() {
    saveBtnText.value = '保存成功';
    setTimeout(() => {
        (preferences.value as Preferences).privateProxyList = proxyList.value;
        saveBtnText.value = '保存';
    }, 1000);
}
</script>
