<script setup lang="ts">
import type { ICellRendererParams } from 'ag-grid-community';

interface Props {
  params: ICellRendererParams;
}
const props = defineProps<Props>();

const count = ref(props.params.data.count);
const total = ref(props.params.data.total_count || Number.MAX_SAFE_INTEGER);
const progressLabel = computed(() => {
  if (total.value === Number.MAX_SAFE_INTEGER) {
    return `${count.value}`;
  }
  return `${count.value}/${total.value}`;
});

function refresh(params: ICellRendererParams): boolean {
  count.value = params.data.count;
  total.value = params.data.total_count || Number.MAX_SAFE_INTEGER;
  return true;
}
</script>

<template>
  <div class="flex items-center gap-3 px-2">
    <UProgress color="sky" :value="count" :max="total" class="flex-1" />
    <span class="text-xs font-medium text-slate-500">{{ progressLabel }}</span>
  </div>
</template>
