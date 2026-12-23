# Siteline

Desktop app for managing the sites we host. The plan, the security rules and the interface decisions are in [plan.md](plan.md); read its Security section before changing anything in `src/main` or `src/preload`.

## Commands

- `npm run dev` starts the app with hot reload. `F12` opens the developer tools.
- `npm run build` builds to `out/`, `npm start` runs that build.
- `npm test` runs Vitest. `npm run lint` runs ESLint.
- `npm run dist` packs the Windows installer into `dist/`. `npm run release` does that and writes the signed update files to `dist/feed`; it needs the release key described under Distribution in [plan.md](plan.md). `npm run release:publish` puts those files on GitHub as a release, which makes the version available to installed apps.
- Installing needs `FONTAWESOME_PACKAGE_TOKEN` in the environment for Font Awesome Pro.
- `npm run icon` renders `build/icon.svg` to `build/icon.ico` and `build/icon.png`. The drawing sits on a 16 by 16 grid so the 16 pixel image is sharp; run it after changing the SVG.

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
