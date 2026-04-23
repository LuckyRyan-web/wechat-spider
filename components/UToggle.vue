<script setup lang="ts">
interface Props {
    modelValue?: boolean;
    disabled?: boolean;
    loading?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg';
    onIcon?: string;
    offIcon?: string;
}

const props = withDefaults(defineProps<Props>(), {
    modelValue: false,
    disabled: false,
    loading: false,
    size: 'md',
    onIcon: '',
    offIcon: '',
});

const emit = defineEmits<{
    'update:modelValue': [value: boolean];
}>();

const sizeClasses = computed(() => {
    switch (props.size) {
        case 'xs':
            return {
                track: 'h-5 w-9',
                thumb: 'size-4',
                translate: 'translate-x-4',
            };
        case 'sm':
            return {
                track: 'h-6 w-10',
                thumb: 'size-4.5',
                translate: 'translate-x-4',
            };
        case 'lg':
            return {
                track: 'h-8 w-14',
                thumb: 'size-6',
                translate: 'translate-x-6',
            };
        default:
            return {
                track: 'h-7 w-12',
                thumb: 'size-5',
                translate: 'translate-x-5',
            };
    }
});

function toggle() {
    if (props.disabled || props.loading) {
        return;
    }

    emit('update:modelValue', !props.modelValue);
}
</script>

<template>
    <button
        type="button"
        class="relative inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-200/80 p-1 transition-colors"
        :class="[
            sizeClasses.track,
            props.modelValue ? 'bg-sky-500/90 border-sky-500' : 'bg-slate-200/80 border-slate-200',
            props.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
        ]"
        :disabled="props.disabled || props.loading"
        @click="toggle"
    >
        <span
            class="inline-flex items-center justify-center rounded-full bg-white text-slate-500 shadow-sm transition-transform"
            :class="[sizeClasses.thumb, props.modelValue ? sizeClasses.translate : 'translate-x-0']"
        >
            <UIcon v-if="props.loading" name="i-lucide:loader-2" class="size-3 animate-spin" />
            <UIcon v-else-if="props.modelValue && props.onIcon" :name="props.onIcon" class="size-3" />
            <UIcon v-else-if="!props.modelValue && props.offIcon" :name="props.offIcon" class="size-3" />
        </span>
    </button>
</template>
