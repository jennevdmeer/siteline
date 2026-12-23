const GAP = 8

const texts = new WeakMap()
let host = null
let current = null

function hide() {
    current = null

    if (host !== null && host.matches(':popover-open')) {
        host.hidePopover()
    }
}

function show(target) {
    const text = texts.get(target)

    if (typeof text !== 'string' || text === '') {
        hide()

        return
    }

    if (host === null) {
        host = document.createElement('div')
        host.popover = 'manual'
        host.className = 'tooltip'
        document.body.append(host)
    }

    const bounds = target.getBoundingClientRect()

    current = target
    host.textContent = text
    host.style.left = `${bounds.right + GAP}px`
    host.style.top = `${bounds.top + bounds.height / 2}px`
    host.hidePopover()
    host.showPopover()
}

function onEnter(event) {
    show(event.currentTarget)
}

export const tooltip = {
    mounted(element, binding) {
        texts.set(element, binding.value)
        element.addEventListener('pointerenter', onEnter)
        element.addEventListener('focus', onEnter)
        element.addEventListener('pointerleave', hide)
        element.addEventListener('pointerdown', hide)
        element.addEventListener('blur', hide)
    },
    updated(element, binding) {
        texts.set(element, binding.value)

        if (current === element) {
            show(element)
        }
    },
    beforeUnmount(element) {
        element.removeEventListener('pointerenter', onEnter)
        element.removeEventListener('focus', onEnter)
        element.removeEventListener('pointerleave', hide)
        element.removeEventListener('pointerdown', hide)
        element.removeEventListener('blur', hide)

        if (current === element) {
            hide()
        }
    },
}
