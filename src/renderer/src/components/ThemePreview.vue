<script setup>
import { computed } from 'vue'
import { useSettings } from '../stores/settings.js'

const ANSI = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']
const PROMPT = [{ text: 'deploy@web01', color: 'green' }, { text: ':' }, { text: '~/public_html', color: 'blue' }, { text: '$ ' }]
const lines = [
    [...PROMPT, { text: 'git status -sb' }],
    [{ text: '## ' }, { text: 'main', color: 'green' }, { text: '...' }, { text: 'origin/main', color: 'red' }, { text: ' [ahead ' }, { text: '2', color: 'green' }, { text: ']' }],
    [{ text: ' M', color: 'red' }, { text: ' src/Controller/HomeController.php' }],
    [{ text: '??', color: 'bright-black' }, { text: ' var/export.csv' }],
    [...PROMPT, { text: 'ls -l' }],
    [{ text: 'drwxr-xr-x  deploy  4096  ' }, { text: 'config', color: 'blue' }],
    [{ text: 'lrwxrwxrwx  deploy    22  ' }, { text: 'current', color: 'cyan' }, { text: ' -> releases/42' }],
    [{ text: '-rwxr-xr-x  deploy   812  ' }, { text: 'deploy.sh', color: 'bright-green' }],
    [{ text: '-rw-r--r--  deploy  1874  ' }, { text: 'composer.json', background: 'selection' }],
    [{ text: 'Warning:', color: 'yellow' }, { text: ' the cache is stale' }],
    [...PROMPT, { text: ' ', background: 'cursor' }],
]

const props = defineProps({
    theme: { type: String, required: true },
    terminalTheme: { type: String, default: '' },
})
const settings = useSettings()
const name = computed(() => settings.themes.find((candidate) => candidate.id === props.theme)?.name ?? '')

function segmentStyle(segment) {
    return {
        color: segment.color === undefined ? undefined : `var(--sb-ansi-${segment.color})`,
        background: segment.background === undefined ? undefined : `var(--sb-term-${segment.background})`,
    }
}
</script>

<template>
    <div class="overflow-hidden rounded-xs border border-line" v-bind="settings.themeAttrs(theme)">
        <div class="flex items-center gap-2 border-b border-line bg-page px-3 py-2 text-fg">
            <span class="w-9 shrink-0 rounded-xs bg-raised py-1 text-center font-mono text-xs font-bold">WEB</span>
            <span class="truncate-x flex-1">{{ name }}</span>
            <span class="truncate-x font-mono text-xs text-muted">web01.example.com</span>
        </div>
        <div class="overflow-hidden bg-term p-3 font-mono text-[13px] leading-[1.3]" :style="{ color: 'var(--sb-term-fg)' }" v-bind="settings.themeAttrs(terminalTheme)">
            <div v-for="(line, index) in lines" :key="index" class="whitespace-pre">
                <span v-for="(segment, position) in line" :key="position" :style="segmentStyle(segment)">{{ segment.text }}</span>
            </div>
            <div class="flex gap-1 pt-3">
                <span v-for="color in ANSI" :key="color" class="h-3 flex-1 rounded-xs" :style="{ background: `var(--sb-ansi-${color})` }"></span>
            </div>
            <div class="flex gap-1 pt-1">
                <span v-for="color in ANSI" :key="color" class="h-3 flex-1 rounded-xs" :style="{ background: `var(--sb-ansi-bright-${color})` }"></span>
            </div>
        </div>
    </div>
</template>
