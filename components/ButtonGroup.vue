<template>
    <UDropdownMenu :items="items" :content="{ side: 'bottom', align: 'start' }">
        <slot>
            <UButton color="white" size="sm" label="导出" trailing-icon="i-heroicons-chevron-down-20-solid" />
        </slot>
    </UDropdownMenu>
</template>

<script setup lang="ts">
const emit = defineEmits();

interface Item {
    label: string;
    event: string;
    disabled?: boolean;
}
interface Props {
    items: Item[];
}

const props = defineProps<Props>();

const items = [
    props.items.map(item => ({
        label: item.label,
        onSelect() {
            emit(item.event);
        },
        disabled: item.disabled,
    })),
];
</script>
