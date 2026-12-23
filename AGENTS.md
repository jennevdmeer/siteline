# Siteline

Desktop app for managing the sites we host: a site list, with a terminal and file transfer per site. Planned features are issues in the `jennevdmeer/siteline` repository on GitHub.

## Security

**This app holds the credentials of every site we host. These rules apply to every change, and a feature that cannot meet them is not built.**

- A stored password, passphrase or token never leaves the main process. The renderer sends a newly typed one on save and never gets one back. A secret never appears in a log, an error message, a crash report or a file on disk unencrypted.
- The renderer is untrusted. Every IPC handler validates its payload, and takes a site id rather than a host, a credential or connection options. The exceptions are the site form, which sends the typed host, user and password to save or to test them, and the password prompt at connect time.
- An IPC handler does one named thing. No handler runs an arbitrary command, or reads or writes an arbitrary path on behalf of the renderer outside what the file panes need.
- Everything a server sends is untrusted: terminal output, file names, directory listings, error text. It is rendered as text, never as HTML, and a remote file name is resolved inside the download directory before anything is written.
- Host key checking is never skipped or switched off. A changed key blocks the connection until the stored key is removed by hand.
- The renderer loads the app's own files only: a CSP that allows the app's own scripts, fonts and images and nothing from outside, with inline styles for the terminal and the colour bindings; navigation and new windows denied, links opened in the system browser and only for `http` and `https`.
- Passwords leave the machine in one way: the passphrase-encrypted export.
- Dependencies stay few, are pinned by the lockfile and checked with `npm audit`. A new one in the main process is weighed against writing the code ourselves.
- Packaged builds set the Electron fuses in the `build` section of `package.json`: `RunAsNode`, the `NODE_OPTIONS` variable and the inspect arguments off, cookie encryption on, the app loaded from the asar only, with its integrity checked.
- An update is installed only when it is signed with the release key. The key stays on the machine that builds releases.

## Commands

- `npm run dev` starts the app with hot reload. `F12` opens the developer tools.
- `npm run build` builds to `out/`, `npm start` runs that build.
- `npm test` runs Vitest. `npm run lint` runs ESLint.
- `npm run dist` packs the Windows installer into `dist/`. The release commands are under Releases.
- Installing needs `FONTAWESOME_PACKAGE_TOKEN` in the environment for Font Awesome Pro.
- `npm run icon` renders `build/icon.svg` to `build/icon.ico` and `build/icon.png`. The drawing sits on a 16 by 16 grid so the 16 pixel image is sharp; run it after changing the SVG.

## Releases

- Windows only. The installer is `dist/Siteline-Setup-<version>.exe`: per user, without a wizard, not signed with a Windows certificate. Uninstalling leaves the data directory in place.
- A release is published in three steps: raise `version` in `package.json`, run `npm run release`, run `npm run release:publish`.
- `npm run release` builds the installer and writes `latest.json`, `notes.json`, a `.sig` for each and the installer to `dist/feed`. `latest.json` names the version, the installer file, its size and its SHA-512. `notes.json` holds the version and the release notes. Each `.sig` is an Ed25519 signature over its file.
- The release notes are the commit messages since the previous version's tag, without the `Release <version>` commit and issue trailers. The subject and bullets of a commit are what a user reads in the update dialog.
- `npm run release:publish` creates the GitHub release in `jennevdmeer/siteline` from `dist/feed` with `gh`, tagged with the bare version number, with the notes as its text. A release marked as a prerelease is not offered to installed apps.
- Installed apps read the newest release of that repository; the address is `FEED_URL` in `src/main/updates/config.js`. The app offers an update only when the signature holds against the key in `src/main/updates/publicKey.js` and the version is higher than its own, and installs it only when the downloaded installer has the named size and hash. The feed's host is not trusted.
- The app downloads an update after the user chooses to in the update dialog, which shows the notes when their signature holds and their version is the offered one. A skipped version is offered again only by "Check for updates" in the settings.
- The fields of `latest.json` are fixed: an installed app refuses a manifest with a field it does not know. Anything new goes in a file of its own.
- The release key is `release-key.pem` in the `.siteline` folder of the home directory, or the file `SITELINE_RELEASE_KEY` names. It is not in the repository. `npm run release:key` creates one and writes its public half into `publicKey.js`; it never overwrites a key. An install only takes updates signed with the key it was built with.
- The updater is its own code in `src/main/updates`; the main process takes no dependency for it.

## Layout

- `src/main`: the main process. One folder per module (`sites`, `connections`, `terminal`, `files`, `transfers`, `settings`, `updates`, `app`), each with its service and an `ipc.js` that registers its handlers. `storage` holds the stores and the export file.
- `src/preload/index.js`: the whole API the renderer gets, with its JSDoc types. A new handler is added here and in the module's `ipc.js`.
- `src/renderer/src`: the Vue app. `stores` are Pinia stores, `components/dialogs` are opened through `ui.open(type, props)` and registered in `DialogHost.vue`.
- `tests`: mirrors `src/main`. `tests/support/sshServer.js` is the SSH and SFTP server the integration test connects to.

## Conventions

- Plain JavaScript, no TypeScript. Types exist only as JSDoc in the preload file.
- Only `src/main/index.js` and `src/preload/index.js` import `electron`. Everything else in `src/main` gets what it needs passed in, so it runs under Vitest.
- Every IPC handler goes through `router.handle` or `router.listen` with a `valibot` schema, and takes a site id instead of a host or connection options.
- A value sent over IPC is a plain object or array, never a Vue reactive one.
- Colours come from the `--sb-*` custom properties in `styles/themes.css`, used through the Tailwind names mapped in `styles/app.css` (`bg-surface`, `text-muted`, `border-env`). Light and Dark are the built-in themes in `themes.css`. Every other theme is a JSON file in the `themes` folder of the data directory, read and checked by `src/main/themes/service.js`; the ones that ship are in `src/main/themes/seeds.js`.
- The data files are `sites.json`, `hostkeys.json` and `settings.json` in Electron's `userData` folder, with the theme files in `themes` beside them.
