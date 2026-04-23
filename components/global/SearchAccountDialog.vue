<template>
    <USlideover v-model:open="isOpen" side="left">
        <template #content>
            <div class="flex flex-1 flex-col divide-y divide-muted overflow-y-scroll rounded-lg bg-default">
                <div class="sticky top-0 bg-default px-3 py-3">
                    <SearchAccountForm v-model="accountQuery" @search="searchAccount" />
                </div>
                <div class="flex-1">
                    <ul class="divide-y antialiased">
                        <li
                            v-for="account in accountList"
                            :key="account.fakeid"
                            class="flex items-center px-3 py-4 hover:cursor-pointer hover:bg-elevated/50"
                            @click="selectAccount(account)"
                        >
                            <img class="size-20 mr-2" :src="account.round_head_img" alt="" />
                            <div class="flex-1">
                                <div class="flex justify-between">
                                    <p class="font-semibold">{{ account.nickname }}</p>
                                    <p class="font-medium text-primary">
                                        {{ ACCOUNT_TYPE[account.service_type] }}
                                    </p>
                                </div>
                                <p class="text-sm text-muted">微信号: {{ account.alias || '未设置' }}</p>
                                <p class="mt-2 text-sm text-toned">{{ account.signature }}</p>
                            </div>
                        </li>
                    </ul>

                    <p v-if="loading" class="my-2 flex items-center justify-center py-2">
                        <Loader :size="28" class="animate-spin text-muted" />
                    </p>
                    <p v-else-if="noMoreData" class="mt-2 py-2 text-center text-muted">已全部加载完毕</p>
                    <UButton
                        v-else-if="accountList.length > 0"
                        class="mx-auto my-2 flex"
                        color="neutral"
                        variant="soft"
                        type="button"
                        @click="loadData"
                    >
                        加载更多
                    </UButton>
                </div>
            </div>
        </template>
    </USlideover>
</template>

<script setup lang="ts">
import { Loader } from 'lucide-vue-next';
import { getAccountList } from '~/apis';
import LoginModal from '~/components/modal/Login.vue';
import { ACCOUNT_LIST_PAGE_SIZE, ACCOUNT_TYPE } from '~/config';
import type { AccountInfo } from '~/types/types';

const toast = useToast();
const modal = useModal();

const isOpen = ref(false);

function openSwitcher() {
    isOpen.value = true;
}

const accountQuery = ref('');
const accountList = reactive<AccountInfo[]>([]);
let begin = 0;

/**
 * 搜索公众号
 */
async function searchAccount() {
    begin = 0;
    accountList.length = 0;
    noMoreData.value = false;

    await loadData();
}

const loading = ref(false);
const noMoreData = ref(false);

/**
 * 加载公众号数据
 */
async function loadData() {
    loading.value = true;

    try {
        const [accounts, completed] = await getAccountList(begin, accountQuery.value);
        accountList.push(...accounts);
        begin += ACCOUNT_LIST_PAGE_SIZE;
        noMoreData.value = completed;
    } catch (e: any) {
        if (e.message === 'session expired') {
            modal.open(LoginModal);
        } else {
            console.error(e);
            toast.add({
                color: 'error',
                title: '错误',
                description: e.message,
                icon: 'i-octicon:bell-24',
            });
        }
    } finally {
        loading.value = false;
    }
}

/**
 * 选择公众号
 * @param account
 */
function selectAccount(account: AccountInfo) {
    isOpen.value = false;
    emit('select:account', account);
}

const emit = defineEmits(['select:account']);

defineExpose({
    open: openSwitcher,
});
</script>
