<script setup lang="ts">
import type { FormError } from '#ui/types';
import CodeSegment from '~/components/api/CodeSegment.vue';
import { apis } from '~/config/public-apis';
import { dashboardCardUi } from '~/utils/dashboard-ui';

interface Props {
    initialSelected: string;
}
const props = defineProps<Props>();

const isOpen = ref(false);
const selectedApi = ref(apis[0]);

const payload: Ref<Record<string, any>> = ref({});

const host = window.location.protocol + '//' + window.location.host;

function onOpen() {
    isOpen.value = true;
    selectedApi.value = apis.find(api => api.name === props.initialSelected)!;
}

function apiChange() {
    payload.value = {};
}

function isEmpty(key: string, obj: Record<string, any>): boolean {
    if (!obj.hasOwnProperty(key)) {
        return true;
    }
    let value = obj[key];
    if (typeof value === 'string') {
        value = value.trim();
    }
    return value === undefined || value === null || value === '';
}

function validate(state: Record<string, any>): FormError[] {
    const errors: FormError[] = [];

    selectedApi.value.params.forEach(param => {
        if (param.required && isEmpty(param.name, state)) {
            errors.push({ path: param.name, message: param.name + '不能为空' });
        }
        if (!isEmpty(param.name, state) && param.type === 'Int') {
            if (Number.isNaN(parseInt(state[param.name]))) {
                errors.push({ path: param.name, message: param.name + '格式不正确' });
            } else if (parseInt(state[param.name]) < 0) {
                errors.push({ path: param.name, message: param.name + '不得小于0' });
            }
        }
    });

    return errors;
}

const resp = ref<Record<string, any> | null | string>(null);
const hasResponse = computed(() => {
    return typeof resp.value === 'string' || (typeof resp.value === 'object' && resp.value);
});
const btnLoading = ref(false);
function submit() {
    const params = toRaw(payload.value);

    let url = selectedApi.value.url;
    if (selectedApi.value.method === 'GET') {
        url += '?' + new URLSearchParams(params).toString();
    }

    btnLoading.value = true;
    resp.value = null;
    fetch(url, {
        method: selectedApi.value.method,
    })
        .then(resp => {
            if (resp.headers.get('content-type') === 'application/json') {
                return resp.json();
            } else {
                return resp.text();
            }
        })
        .then(data => {
            resp.value = data;
        })
        .finally(() => {
            btnLoading.value = false;
        });
}
</script>

<template>
    <div>
        <UTooltip text="在线调试" :content="{ side: 'top' }">
            <UButton color="primary" variant="ghost" square icon="i-lucide-bug-play" @click="onOpen"></UButton>
        </UTooltip>

        <USlideover v-model:open="isOpen" :ui="{ content: 'max-w-[800px]' }">
            <template #content>
                <UCard
                    class="flex flex-col flex-1"
                    :ui="{
                        root: 'h-full rounded-none',
                        header: dashboardCardUi.header,
                        body: 'h-[calc(100vh-72px)] overflow-y-auto p-4 sm:p-5',
                    }"
                >
                    <template #header>
                        <h1 class="text-base font-semibold text-highlighted">在线接口调试工具</h1>
                    </template>

                    <div class="space-y-5">
                        <div class="flex items-center gap-3">
                            <span class="text-sm font-medium text-highlighted">选择接口: </span>
                            <USelectMenu
                                class="flex-1"
                                v-model="selectedApi"
                                :items="apis"
                                label-key="name"
                                :search-input="false"
                                @change="apiChange"
                            >
                                <template #default>
                                    <span
                                        :class="[
                                            selectedApi.method === 'GET' ? 'bg-success' : 'bg-secondary',
                                            'inline-block size-2 flex-shrink-0 rounded-full',
                                        ]"
                                        aria-hidden="true"
                                    />
                                    <span class="font-medium">{{ selectedApi.name }}</span>
                                </template>
                                <template #item="{ item: api }">
                                    <div>
                                        <p class="font-medium">
                                            <span
                                                :class="[
                                                    api.method === 'GET' ? 'bg-success' : 'bg-secondary',
                                                    'inline-block size-2 mr-2 flex-shrink-0 rounded-full',
                                                ]"
                                                aria-hidden="true"
                                            />
                                            <span>{{ api.name }}</span>
                                        </p>
                                        <p class="font-mono text-muted">{{ api.description }}</p>
                                    </div>
                                </template>
                            </USelectMenu>
                        </div>

                        <div class="space-y-5">
                            <div>
                                <p class="mb-2 font-semibold text-highlighted">请求 URL:</p>
                                <p class="rounded-lg border border-muted bg-elevated p-3 font-mono text-sm">
                                    <span class="text-muted">{{ host }}</span>
                                    <span class="font-semibold">{{ selectedApi.url }}</span>
                                </p>
                            </div>
                            <div>
                                <p class="mb-2 font-semibold text-highlighted">请求方式:</p>
                                <p class="w-fit rounded-lg border border-muted bg-elevated p-3 font-mono text-sm">
                                    {{ selectedApi.method }}
                                </p>
                            </div>
                            <div>
                                <p class="mb-2 font-semibold text-highlighted">参数:</p>
                                <UForm :state="payload" :validate="validate" @submit="submit" class="space-y-3">
                                    <UFormGroup
                                        v-for="p in selectedApi.params"
                                        :key="p.name"
                                        :label="p.name"
                                        :name="p.name"
                                        :required="p.required"
                                    >
                                        <UInput
                                            v-model="payload[p.name]"
                                            :type="p.type === 'Int' ? 'number' : 'text'"
                                            :placeholder="p.label + (p.remark ? '，' + p.remark : '')"
                                        />
                                    </UFormGroup>
                                    <UButton type="submit" color="primary" class="px-5" :loading="btnLoading"
                                        >提交</UButton
                                    >
                                </UForm>
                            </div>
                        </div>
                        <div v-if="hasResponse">
                            <h3 class="text-base font-semibold text-highlighted">响应</h3>
                            <CodeSegment :code="resp!" :lang="typeof resp === 'object' ? 'json' : 'xml'" />
                        </div>
                    </div>
                </UCard>
            </template>
        </USlideover>
    </div>
</template>
