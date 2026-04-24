<script setup lang="ts">
withDefaults(
    defineProps<{
        icon?: string;
        title?: string;
        description?: string;
        confirmLabel?: string;
        cancelLabel?: string;
    }>(),
    {
        icon: 'i-lucide-triangle-alert',
        title: '确认操作',
        description: '',
        confirmLabel: '确认',
        cancelLabel: '取消',
    }
);

const modal = useModal();
const emit = defineEmits(['confirm', 'cancel']);

function onConfirm() {
    emit('confirm');
    modal.close();
}
function onCancel() {
    emit('cancel');
    modal.close();
}
</script>

<template>
    <UModal default-open :dismissible="false" :close="false" :ui="{ content: 'max-w-md' }">
        <template #content>
            <UCard :ui="{ body: 'p-5 sm:p-6', footer: 'px-5 py-4 sm:px-6' }">
                <div class="flex items-start gap-4">
                    <div
                        class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-error/10 text-error ring-1 ring-error/20"
                    >
                        <UIcon :name="icon" class="size-5" />
                    </div>
                    <div class="min-w-0">
                        <h2 class="text-base font-semibold text-highlighted">{{ title }}</h2>
                        <p v-if="description" class="mt-2 whitespace-pre-line text-sm leading-6 text-muted">
                            {{ description }}
                        </p>
                    </div>
                </div>

                <template #footer>
                    <div class="flex justify-end gap-2">
                        <UButton color="neutral" variant="outline" size="sm" @click="onCancel">
                            {{ cancelLabel }}
                        </UButton>
                        <UButton color="error" size="sm" icon="i-lucide-trash-2" @click="onConfirm">
                            {{ confirmLabel }}
                        </UButton>
                    </div>
                </template>
            </UCard>
        </template>
    </UModal>
</template>
