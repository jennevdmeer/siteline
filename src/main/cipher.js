export function createCipher(safeStorage, platform = process.platform) {
    async function available() {
        if (!(await safeStorage.isAsyncEncryptionAvailable())) {
            return false
        }

        return platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text'
    }

    async function encrypt(text) {
        return (await safeStorage.encryptStringAsync(text)).toString('base64')
    }

    async function decrypt(sealed) {
        return (await safeStorage.decryptStringAsync(Buffer.from(sealed, 'base64'))).result
    }

    return { available, encrypt, decrypt }
}
