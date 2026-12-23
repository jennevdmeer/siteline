import { execFileSync } from 'node:child_process'

export const NOTES_LENGTH = 8000

const ISSUE_TRAILER = /^(fixes|closes|refs) #\d+$/i
const RELEASE_COMMIT = /^Release \d/

export function formatNotes(log) {
    return log
        .split('\0')
        .map((commit) => commit.split('\n').map((line) => line.trimEnd()).filter((line) => line !== '' && !ISSUE_TRAILER.test(line)))
        .filter((lines) => lines.length > 0 && !RELEASE_COMMIT.test(lines[0]))
        .map((lines) => lines.join('\n'))
        .join('\n\n')
        .slice(0, NOTES_LENGTH)
}

export function releaseNotes(root, version) {
    const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' })

    git('fetch', '--tags', '--quiet')

    const previous = git('tag', '--merged', 'HEAD', '--sort=-version:refname').split('\n').map((tag) => tag.trim()).find((tag) => tag !== '' && tag !== version)

    return formatNotes(git('log', '--format=%s%n%b%x00', previous === undefined ? 'HEAD' : `${previous}..HEAD`))
}
