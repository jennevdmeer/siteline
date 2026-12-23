<script setup>
defineProps({ guard: { type: Object, required: true } })
</script>

<template>
    <div class="alert alert-env" :style="{ '--sb-env': guard.environment.color }">
        <i class="fa-regular mt-0.5 text-env" :class="`fa-${guard.environment.icon}`"></i>
        <span><strong>{{ guard.site }}</strong> is marked as {{ guard.environment.name }}.</span>
    </div>
</template>
