<script setup lang="ts">
const modalStack = useModalStack();
</script>

<template>
    <component
        v-for="entry in modalStack"
        :is="entry.component"
        :key="entry.id"
        v-bind="entry.props"
        :__modal-id="entry.id"
    />
</template>
