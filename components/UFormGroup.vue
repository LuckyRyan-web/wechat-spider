<script setup lang="ts">
defineOptions({
    inheritAttrs: false,
});

interface Props {
    label?: string;
    name?: string;
    help?: string;
}

const props = defineProps<Props>();
const attrs = useAttrs();
</script>

<template>
    <div class="space-y-1.5" v-bind="attrs">
        <label v-if="props.label" class="block text-sm font-medium text-slate-700">{{ props.label }}</label>
        <slot />
        <div v-if="$slots.help || props.help" class="text-xs text-slate-500">
            <slot name="help">
                {{ props.help }}
            </slot>
        </div>
    </div>
</template>
