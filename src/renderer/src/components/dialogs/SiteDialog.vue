<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { api } from '../../api.js'
import { siteCode } from '../../lib/format.js'
import { parseLogin } from '../../lib/login.js'
import { useSettings } from '../../stores/settings.js'
import { useSites } from '../../stores/sites.js'
import { useUi } from '../../stores/ui.js'
import BaseDialog from '../BaseDialog.vue'

const props = defineProps({ dialog: { type: Object, required: true } })
const ui = useUi()
const sites = useSites()
const settings = useSettings()
const site = props.dialog.props.site ?? null
const source = props.dialog.props.copyOf ?? null
const base = site ?? source
const prefix = `site-${props.dialog.id}`

function initial() {
    return {
        name: source === null ? site?.name ?? '' : `${source.name} copy`,
        code: base?.code ?? '',
        group: base?.group ?? '',
        environment: base?.environment ?? '',
        host: base?.host ?? '',
        port: base?.port ?? 22,
        username: base?.username ?? '',
        remoteDir: base?.remoteDir ?? '',
        localDir: base?.localDir ?? '',
        password: '',
        removePassword: false,
    }
}

const form = reactive(initial())
const original = JSON.stringify(initial())
const codeTouched = ref(base !== null)
const busy = ref(false)
const error = ref(null)
const testing = ref(false)
const tested = ref(null)

const dirty = computed(() => JSON.stringify(form) !== original)
const code = computed({
    get: () => (codeTouched.value ? form.code : siteCode(form.name)),
    set: (value) => {
        codeTouched.value = true
        form.code = value.toUpperCase()
    },
})
const environment = computed(() => settings.environments.find((candidate) => candidate.id === form.environment) ?? null)
const hasStoredPassword = computed(() => base?.hasPassword === true && !form.removePassword)
const canTest = computed(() => form.host.trim() !== '' && form.username.trim() !== '' && (form.password !== '' || hasStoredPassword.value))

watch(() => [form.host, form.port, form.username, form.password, form.removePassword], () => {
    tested.value = null
})

async function close() {
    if (!dirty.value) {
        ui.close(props.dialog.id, null)

        return
    }

    const discard = await ui.confirm({
        title: 'Discard the changes?',
        confirmLabel: 'Discard',
        cancelLabel: 'Keep editing',
        danger: true,
    })

    if (discard) {
        ui.close(props.dialog.id, null)
    }
}

async function browse() {
    const chosen = await ui.run(() => api.app.chooseDirectory({ current: form.localDir === '' ? undefined : form.localDir }))

    if (chosen) {
        form.localDir = chosen
    }
}

function onHostPaste(event) {
    const login = parseLogin(event.clipboardData.getData('text/plain'))

    if (login !== null) {
        event.preventDefault()
        Object.assign(form, login)
    }
}

async function test() {
    testing.value = true
    tested.value = null

    const input = { host: form.host.trim(), port: Number(form.port), username: form.username.trim() }

    if (form.password !== '') {
        input.password = form.password
    } else if (base !== null) {
        input.siteId = base.id
    }

    try {
        for (;;) {
            const result = await api.connections.test(input)

            if (result.ok) {
                tested.value = { ok: true, message: `Connected as ${input.username}.` }

                break
            }

            if (result.reason === 'hostkey-unknown') {
                if (await ui.open('hostkey', { result }) !== true) {
                    tested.value = { ok: false, message: 'The host key is not trusted.' }

                    break
                }

                await api.connections.trustTestedKey({ host: result.host, port: result.port, fingerprint: result.received.fingerprint })

                continue
            }

            if (result.reason === 'hostkey-changed') {
                tested.value = { ok: false, message: `${result.host} presents a different host key than the one stored. The connection is blocked.` }

                break
            }

            tested.value = { ok: false, message: result.message }

            break
        }
    } catch (failure) {
        tested.value = { ok: false, message: failure.message }
    } finally {
        testing.value = false
    }
}

async function submit() {
    if (busy.value) {
        return
    }

    busy.value = true
    error.value = null

    const { password, removePassword, ...fields } = form
    const input = { ...fields, code: code.value, port: Number(form.port) }

    if (site !== null) {
        input.id = site.id
    }

    if (password !== '') {
        input.password = password
    } else if (source !== null && hasStoredPassword.value) {
        input.passwordFrom = source.id
    } else if (removePassword && site !== null) {
        input.removePassword = true
    }

    try {
        ui.close(props.dialog.id, await sites.save(input))
    } catch (failure) {
        error.value = failure.message
        await sites.load()
    } finally {
        busy.value = false
    }
}

function duplicate() {
    ui.close(props.dialog.id, null)
    ui.open('site', { copyOf: site })
}

async function remove() {
    const confirmed = await ui.confirm({
        title: `Delete ${site.name}?`,
        message: 'The site and its stored password are removed from this computer.',
        guard: settings.guardOf(site, 'remove'),
        confirmLabel: 'Delete',
        danger: true,
    })

    if (confirmed) {
        await ui.run(() => sites.remove(site.id))
        ui.close(props.dialog.id, null)
    }
}
</script>

<template>
    <BaseDialog :title="site !== null ? `Edit ${site.name}` : source !== null ? `Duplicate ${source.name}` : 'Add a site'" size="modal-lg" :dirty="dirty" @close="close" @submit="submit">
        <div class="flex items-center gap-2 rounded-xs border-l-4 border-env bg-page py-2 pr-3 pl-2 text-fg" :style="environment === null ? undefined : { '--sb-env': environment.color }">
            <span class="w-9 shrink-0 rounded-xs bg-raised py-1 text-center font-mono text-xs font-bold">{{ code || '---' }}</span>
            <span class="truncate-x flex-1">{{ form.name || 'New site' }}</span>
            <span class="truncate-x font-mono text-xs text-muted">{{ form.host }}</span>
            <i v-if="environment !== null" class="fa-regular text-env" :class="`fa-${environment.icon}`"></i>
        </div>
        <div v-if="error" class="alert alert-live">
            <i class="fa-solid fa-circle-exclamation text-live mt-0.5"></i>
            <span>{{ error }}</span>
        </div>
        <h3>Site</h3>
        <div class="grid grid-cols-[1fr_6rem_12rem] gap-4">
            <div class="form-group">
                <label :for="`${prefix}-name`">Name</label>
                <input :id="`${prefix}-name`" v-model="form.name" type="text" required maxlength="100" autofocus>
            </div>
            <div class="form-group">
                <label :for="`${prefix}-code`">Code</label>
                <input :id="`${prefix}-code`" v-model="code" type="text" required maxlength="3" pattern="[A-Za-z0-9]{1,3}" class="font-mono uppercase">
            </div>
            <div class="form-group">
                <label :for="`${prefix}-group`">Group</label>
                <input :id="`${prefix}-group`" v-model="form.group" type="text" maxlength="100" :list="`${prefix}-groups`">
                <datalist :id="`${prefix}-groups`">
                    <option v-for="name in sites.groupNames" :key="name" :value="name"></option>
                </datalist>
            </div>
        </div>
        <div class="form-group">
            <span class="font-display font-semibold">Environment</span>
            <div class="flex flex-wrap gap-2">
                <button type="button" class="btn btn-sm border border-field-line" :class="form.environment === '' ? 'btn-active border-accent' : 'btn-link'" :aria-pressed="form.environment === ''" @click="form.environment = ''">Not marked</button>
                <button v-for="option in settings.environments" :key="option.id" type="button" class="btn btn-sm border" :class="{ 'btn-link': form.environment !== option.id }" :style="{ borderColor: option.color, background: form.environment === option.id ? option.color : undefined, color: form.environment === option.id ? option.text : undefined }" :aria-pressed="form.environment === option.id" @click="form.environment = option.id">
                    <i class="fa-regular" :class="`fa-${option.icon}`" :style="{ color: form.environment === option.id ? undefined : option.color }"></i>
                    {{ option.name }}
                </button>
            </div>
        </div>
        <h3>Connection</h3>
        <div class="grid grid-cols-[1fr_6rem] gap-4">
            <div class="form-group">
                <label :for="`${prefix}-host`">Host</label>
                <input :id="`${prefix}-host`" v-model="form.host" type="text" required maxlength="255" spellcheck="false" placeholder="Or paste user@host:port" @paste="onHostPaste">
            </div>
            <div class="form-group">
                <label :for="`${prefix}-port`">Port</label>
                <input :id="`${prefix}-port`" v-model="form.port" type="number" required min="1" max="65535">
            </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
            <div class="form-group">
                <label :for="`${prefix}-username`">User</label>
                <input :id="`${prefix}-username`" v-model="form.username" type="text" required maxlength="100" spellcheck="false" autocomplete="off">
            </div>
            <div class="form-group">
                <label :for="`${prefix}-password`">Password</label>
                <input :id="`${prefix}-password`" v-model="form.password" type="password" autocomplete="new-password" :placeholder="hasStoredPassword ? 'Leave blank to keep the saved one' : 'Asked when connecting if left blank'">
            </div>
        </div>
        <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="btn btn-sm btn-secondary" :disabled="!canTest || testing" @click="test"><i class="fa-light" :class="testing ? 'fa-spinner fa-spin' : 'fa-plug'"></i> Test the connection</button>
            <button v-if="hasStoredPassword && form.password === ''" type="button" class="btn btn-sm btn-link" @click="form.removePassword = true"><i class="fa-light fa-key-skeleton"></i> Clear the saved password</button>
            <span v-if="form.removePassword && form.password === ''" class="flex items-center gap-2 text-muted">
                The saved password is cleared when you save.
                <button type="button" class="btn btn-sm btn-link" @click="form.removePassword = false">Undo</button>
            </span>
            <span v-if="tested !== null" class="flex min-w-0 items-center gap-2 select-text" :class="tested.ok ? 'text-test' : 'text-danger'">
                <i class="fa-solid" :class="tested.ok ? 'fa-circle-check' : 'fa-circle-exclamation'"></i>
                {{ tested.message }}
            </span>
        </div>
        <h3>Folders</h3>
        <div class="form-group">
            <label :for="`${prefix}-remote`">Default remote directory</label>
            <input :id="`${prefix}-remote`" v-model="form.remoteDir" type="text" maxlength="4096" spellcheck="false" placeholder="The login directory" class="font-mono">
        </div>
        <div class="form-group">
            <label :for="`${prefix}-local`">Default local directory</label>
            <div class="flex gap-2">
                <input :id="`${prefix}-local`" v-model="form.localDir" type="text" maxlength="4096" spellcheck="false" placeholder="Your home directory" class="font-mono">
                <button type="button" class="btn btn-secondary" @click="browse">Browse</button>
            </div>
        </div>
        <template #actions>
            <button v-if="site !== null" type="button" class="btn btn-white" @click="remove"><i class="fa-light fa-trash"></i> Delete</button>
            <button v-if="site !== null" type="button" class="btn btn-white mr-auto" :disabled="dirty" :title="dirty ? 'Save or discard the changes first' : undefined" @click="duplicate"><i class="fa-light fa-copy"></i> Duplicate</button>
            <button type="button" class="btn btn-white" @click="close">Cancel</button>
            <button type="submit" class="btn btn-primary" :disabled="busy">Save</button>
        </template>
    </BaseDialog>
</template>
