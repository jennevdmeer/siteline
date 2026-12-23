<script setup>
import { useUi } from '../stores/ui.js'
import ChoiceDialog from './dialogs/ChoiceDialog.vue'
import ConfirmDialog from './dialogs/ConfirmDialog.vue'
import EnvironmentConfirmDialog from './dialogs/EnvironmentConfirmDialog.vue'
import FileDialog from './dialogs/FileDialog.vue'
import HostKeyDialog from './dialogs/HostKeyDialog.vue'
import ImportExistingDialog from './dialogs/ImportExistingDialog.vue'
import NamesDialog from './dialogs/NamesDialog.vue'
import OverwriteDialog from './dialogs/OverwriteDialog.vue'
import PassphraseDialog from './dialogs/PassphraseDialog.vue'
import PasswordDialog from './dialogs/PasswordDialog.vue'
import PermissionsDialog from './dialogs/PermissionsDialog.vue'
import PromptDialog from './dialogs/PromptDialog.vue'
import SettingsDialog from './dialogs/SettingsDialog.vue'
import SiteDialog from './dialogs/SiteDialog.vue'
import TransferOptionsDialog from './dialogs/TransferOptionsDialog.vue'
import UpdateDialog from './dialogs/UpdateDialog.vue'

const ui = useUi()

const components = {
    confirm: ConfirmDialog,
    choice: ChoiceDialog,
    file: FileDialog,
    prompt: PromptDialog,
    permissions: PermissionsDialog,
    password: PasswordDialog,
    hostkey: HostKeyDialog,
    'hostkey-changed': HostKeyDialog,
    'transfer-options': TransferOptionsDialog,
    names: NamesDialog,
    overwrite: OverwriteDialog,
    passphrase: PassphraseDialog,
    'import-existing': ImportExistingDialog,
    site: SiteDialog,
    'environment-confirm': EnvironmentConfirmDialog,
    settings: SettingsDialog,
    update: UpdateDialog,
}
</script>

<template>
    <component :is="components[dialog.type]" v-for="dialog in ui.dialogs" :key="dialog.id" :dialog="dialog" />
</template>
