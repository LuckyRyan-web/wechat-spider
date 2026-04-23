<script setup lang="ts">
import { sleep } from '#shared/utils/helpers';
import { request } from '#shared/utils/request';
import CodeSegment from '~/components/api/CodeSegment.vue';
import toastFactory from '~/composables/toast';
import type { GetAuthKeyResult } from '~/types/types';
import { dashboardCardUi } from '~/utils/dashboard-ui';

const toast = toastFactory();

const loading = ref(false);
const authKey = ref('');
async function getAuthKey() {
    loading.value = true;
    try {
        await sleep(1000);
        const resp = await request<GetAuthKeyResult>(`/api/public/v1/authkey`);
        if (resp.code === 0) {
            authKey.value = resp.data;
        } else {
            toast.error('获取密钥失败', resp.msg);
        }
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <UCard variant="outline" :ui="dashboardCardUi">
        <p class="max-w-4xl text-sm leading-6 text-toned">
            为了方便第三方开发人员进行个性化定制，本网站将其主要功能（包括但不限于公众号查询、历史文章列表查询、文章下载等）提供
            API 以供接入。
        </p>
        <p class="mt-3 font-medium text-error">
            注意：目前接入 API 免费，后续会根据实际情况动态调整，不排除会改为收费模式。
        </p>
        <p class="mt-1 font-medium text-error">如果你的调用量比较大的话，推荐进行私有部署。</p>

        <UAlert class="mt-5" color="primary" variant="subtle">
            <template #title>
                <h3 class="flex items-center gap-2 text-base font-semibold text-highlighted">
                    <UIcon name="i-lucide-key-square" />
                    <span>密钥</span>
                </h3>
            </template>

            <template #description>
                <ol class="list-decimal pl-5 text-base leading-7 text-toned">
                    <!--          <li>-->
                    <!--            <p>-->
                    <!--              由于微信公众号本身的限制，密钥有效期最长为 4 天，且只能通过-->
                    <!--              <span class="text-rose-500 font-medium">微信扫码</span> 获取。-->
                    <!--            </p>-->
                    <!--          </li>-->
                    <li>
                        <p>
                            以下所有 <code>API</code> 如无特殊说明，均需要携带密钥进行调用。密钥可通过以下两种方式传输：
                        </p>
                        <p>a. 通过自定义请求头 <code class="font-mono font-medium text-error">X-Auth-Key</code></p>
                        <p>b. 通过 name 为 <code class="font-mono font-medium text-error">auth-key</code> 的 Cookie</p>
                    </li>
                    <li>
                        <p>
                            <span
                                >调用 API 的密钥与本网站的登录已集成在一起，也就是说，你在该网站扫码登录之后会自动刷新
                                API 密钥。</span
                            >
                        </p>
                    </li>
                    <li>
                        <p>
                            <span>由于该密钥与网站用的同一套体系，网站的登录信息失效时，对应的 API 密钥也将失效。</span>
                        </p>
                    </li>
                </ol>
                <UButton class="mt-3" color="primary" size="sm" :loading="loading" @click="getAuthKey">
                    查询 API 密钥 (确保当前登录信息有效)
                </UButton>
                <div v-if="authKey">
                    <p class="mb-2 mt-5 text-sm font-medium text-highlighted">当前密钥:</p>
                    <CodeSegment :code="authKey" lang="text" class="max-w-xl" />
                </div>
            </template>
        </UAlert>
    </UCard>
</template>
