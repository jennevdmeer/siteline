import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { app, BrowserWindow } from 'electron'

const ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]
const PNG_SIZE = 512
const dir = import.meta.dirname
const svg = readFileSync(path.join(dir, 'icon.svg'), 'utf8')

app.commandLine.appendSwitch('force-device-scale-factor', '1')

function page(size) {
    const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" style="display:block" `)

    return `data:text/html;charset=utf-8,${encodeURIComponent(`<body style="margin:0;background:transparent;overflow:hidden">${sized}</body>`)}`
}

async function render(window, size) {
    let latest = null
    const onPaint = (event, dirty, image) => {
        latest = image
    }

    window.webContents.on('paint', onPaint)
    await window.loadURL(page(size))
    window.webContents.invalidate()
    await new Promise((resolve) => setTimeout(resolve, 400))
    window.webContents.off('paint', onPaint)

    if (latest === null) {
        throw new Error(`Nothing was painted at ${size} pixels`)
    }

    const image = latest.crop({ x: 0, y: 0, width: size, height: size })
    const actual = image.getSize()

    if (actual.width !== size || actual.height !== size) {
        throw new Error(`Expected ${size} pixels, got ${actual.width} by ${actual.height}`)
    }

    return image.toPNG()
}

function ico(images) {
    const header = Buffer.alloc(6)

    header.writeUInt16LE(0, 0)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(images.length, 4)

    let offset = 6 + images.length * 16
    const entries = images.map(({ size, png }) => {
        const entry = Buffer.alloc(16)

        entry.writeUInt8(size === 256 ? 0 : size, 0)
        entry.writeUInt8(size === 256 ? 0 : size, 1)
        entry.writeUInt16LE(1, 4)
        entry.writeUInt16LE(32, 6)
        entry.writeUInt32LE(png.length, 8)
        entry.writeUInt32LE(offset, 12)
        offset += png.length

        return entry
    })

    return Buffer.concat([header, ...entries, ...images.map((image) => image.png)])
}

async function main() {
    const window = new BrowserWindow({
        width: PNG_SIZE,
        height: PNG_SIZE,
        useContentSize: true,
        show: false,
        frame: false,
        transparent: true,
        webPreferences: { offscreen: true },
    })
    const images = []

    for (const size of ICO_SIZES) {
        images.push({ size, png: await render(window, size) })
    }

    writeFileSync(path.join(dir, 'icon.ico'), ico(images))
    writeFileSync(path.join(dir, 'icon.png'), await render(window, PNG_SIZE))
    console.log(`Wrote icon.ico with ${images.length} sizes and icon.png`)
}

app.whenReady().then(main).then(() => app.exit(0), (error) => {
    console.error(error.message)
    app.exit(1)
})
