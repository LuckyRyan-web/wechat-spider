<script setup lang="ts">
defineProps({
    icon: {
        type: String,
        default: 'i-heroicons-solid:exclamation-triangle',
    },
    title: {
        type: String,
    },
    description: {
        type: String,
    },
});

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
    <UModal default-open :dismissible="false">
        <template #content>
            <UCard>
                <div class="flex items-center gap-2 font-medium text-lg">
                    <UIcon :name="icon" class="size-10 text-error" />
                    <span>{{ title }}</span>
                </div>
                <div v-if="description" class="my-5">{{ description }}</div>

                <template #footer>
                    <div class="flex justify-end space-x-3">
                        <UButton color="neutral" class="px-3" @click="onCancel">取消</UButton>
                        <UButton color="error" class="px-3" @click="onConfirm">确定</UButton>
                    </div>
                </template>
            </UCard>
        </template>
    </UModal>
</template>
