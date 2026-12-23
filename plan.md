# Siteline: plan

A desktop app for managing the sites we host: a site list, a terminal and file transfer per site, with room for more remote management.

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
- Packaged builds set the Electron fuses: `RunAsNode` off, `OnlyLoadAppFromAsar` on.
- An update is installed only when it is signed with the release key. The key stays on the machine that builds releases.

## Stack

- Electron, Vue 3 with Pinia for the renderer, Tailwind, `electron-vite` for the build.
- Font Awesome Pro as the webfont from `@fortawesome/fontawesome-pro`.
- Plain JavaScript. One JSDoc-typed file describes the preload API; the main process validates every IPC payload with `valibot`.
- `ssh2` for the SSH shell and SFTP over one connection per site.
- `@xterm/xterm` for the terminal, with the fit, webgl, web-links and search addons.
- Electron `safeStorage` for encrypting stored passwords.
- Vitest for the tests, with an SSH and SFTP server built on `ssh2` that starts inside the test.

## Structure

- Main process: connections, SFTP, file system, storage. Every secret stays here.
- Preload: a narrow API to the renderer. `contextIsolation` on, `nodeIntegration` off, sandboxed renderer.
- Renderer: site list, terminal view, file view. It never sees a password or a private key.
- Each feature is a module with its own main-side service and renderer view, so a new one (cron, databases) plugs in without touching the others.
- Storage sits behind a store interface, with the local store (a JSON file in `userData`, passwords through `safeStorage`) as its first implementation. The interface is asynchronous, several stores can be active side by side, and every site carries a stable id. A password is requested from the site's store at connect time and is not part of the site record.
- The store file and the export file carry a format version. A write to the store copies the current file to a backup, writes the new one, reads it back, and restores the backup when that fails.

## Interface

- Sidebar on the left: a button that opens Go to anything on top, in a bar that lines up with the bar above a site's views, then Dashboard, then the sites by group, with the fixed items (add site, settings) at the bottom. Selecting a site shows it in the main area; a connected site carries a plug button beside its sidebar entry that disconnects it. There is no tab bar of open sites.
- Main area: the Dashboard, or the selected site. A site has three views to switch between: Terminal, Files, and Split, which puts the terminal under the files with a divider to drag. A site opens in the default view from the settings, or in the view it was left in when "Remember the view of each site" is on. The bar above them shows the site's environment, a plug button that connects or disconnects, and `user@host`; the site's name is in the title bar.
- Settings open as a dialog that covers the whole window, with its sections (General, Notifications, Transfers, Environments, Sites) as tabs in a sidebar on the left and the content left-aligned beside it. The Sites tab lists the sites by group; a click on one opens its dialog.
- The taskbar button flashes (the dock icon bounces on macOS) for an idle warning, a failed transfer and a lost connection, while the window is not in front. Each of the three has its own switch under Notifications.
- Title bar: drawn by the app, with the system's window buttons on top of it. It holds the app icon and name, which open a menu (add a site, settings, quit), and the selected site. It follows the theme, and takes the background and text colour of the selected site's environment.
- Tray: two switches under General, off by default: minimise to the tray, and keep running in the tray when the window is closed. With either on, the app has a tray icon; a click on it shows the window, and its right-click menu holds Show, Sites and Quit. Sites lists the groups, each with its sites; choosing one shows the window and opens that site. Quitting with transfers running asks first.
- App icon: `build/icon.svg`, three blocks on a bracket, rendered to `build/icon.ico` and `build/icon.png`.
- Dashboard: the view the app opens in. Recently used sites on top, then the connected sites, each with a plug button that disconnects it, then running and failed transfers.
- The sidebar and the settings tabs share one width, set by dragging their right edge. Dragged narrow they collapse, dragged back out they expand; `Ctrl+B` and a double-click on the edge do the same. Collapsed, a site shows its three-letter code and a fixed item shows its icon, each with its name in a tooltip to the right on hover.
- Transfers: a drawer at the bottom, shared by all sites, collapsed to one status line.
- Go to anything: double Shift opens a search over sites, modules and actions. Enter selects the site, connects it or runs the action.
- Adding and editing a site happens in a `<dialog>`. With unsaved changes it stays open on Escape and on a click outside it, and closing asks first.
- The site dialog groups its fields under Site, Connection and Folders, with a preview of the sidebar entry on top. The environment is picked from swatches. Pasting `user@host:port` or an `sftp://` address into the host field fills the other fields. Browse for the local directory starts in the field's folder, or in the folder chosen last when the field is empty. Duplicate opens the dialog for a new site with the same details and the same stored password, copied inside the main process. "Test the connection" tries the typed details without saving, and "Clear the saved password" removes the stored one on save.
- Icons: Font Awesome Pro as the webfont, with the `<i class="fa-light fa-...">` markup of the admin UI kit.
- Fonts: Mulish for text, Bitter for headings, labels, buttons and badges, Cascadia Code for the terminal and code, from `@fontsource-variable`. Each is a CSS custom property of its own.
- Every font file, the icon font included, is bundled in the app. Nothing loads from a CDN or a Font Awesome kit.
- The light and dark themes that ship follow the admin UI kit (`ui/admin/` in the `lensmedia/docs` repository): the Tailwind slate scale for surfaces and text, sky as the accent, `text-sm` as the base size.
- Themes: a theme is one set of CSS custom properties that covers the interface and the terminal; the `xterm` theme is built from the same properties. Light and Dark are built into the app. Every other theme is a JSON file in the `themes` folder of the data directory: a name, the built-in theme it extends, and the colours it changes. The folder starts out with twenty themes: Ayu (Light, Mirage, Dark), Catppuccin (Latte, Mocha), Dracula, GitHub (Light, Dark), Gruvbox (Light, Dark), Monokai, Night Owl, Nord, One (Light, Dark), Rosé Pine (and Dawn), Solarized (Light, Dark) and Tokyo Night. A file may only name known colours with hex values, and a file with a mistake is skipped and reported in settings. The app has one theme for every site, and the terminal can take another theme than the interface. The settings show the theme being picked on a sample terminal with its sixteen ANSI colours, and the window takes that theme while the settings are open; closing without saving puts the saved one back.
- Environment: a site is marked with one of the environments from the settings, or with none. An environment has a name, an icon chosen from a searchable picker of the bundled Font Awesome icons, a background and a text colour, and an "ask first" switch for each of four actions; Live and Test ship as the defaults. The colour shows as a border around the whole window while the site is selected, as the background and text colour of the code badge on its sidebar entry, and with the icon on that entry and on its view buttons, in every theme.
- The four "ask first" actions are deleting, overwriting, uploading a folder and pasting several lines into the terminal. Deleting and overwriting always ask, and a folder upload always shows its options; with the switch on, that question names the site and its environment as a warning. A paste of several lines asks only with its switch on.
- The sidebar and the settings tabs use the page background, the same as the action bar of a dialog, with a line on their right.

## Version 1

- Site list: name, three-letter code, group, environment, host, port, user, password, default remote directory, default local directory. Add, edit, duplicate, delete. A site is found through Go to anything.
- Export and import of the site list, passwords and host keys as one file encrypted with a passphrase (`scrypt`, AES-256-GCM). Import merges by site id and asks before overwriting a site.
- Connecting a site opens it with a terminal tab and a file tab on the same connection.
- A failed login, or a site without a stored password, opens a dialog with the server's message, a password field and a "save password" checkbox, ticked when the site already stores one.
- The connection sends keepalives. A site that sits idle (no terminal input, no transfer) longer than a set time raises a notification.
- Terminal: resize, copy and paste, bracketed paste handled, reconnect.
- Files: local pane and remote pane, each opening in the site's default directory and remembering the last one used. A remote path may start with `~` for the login directory. The panes sit under each other, and next to each other once the view is wide enough.
- File actions in both panes: rename, move, delete, new folder, new file, permissions on the remote side, refresh, sorting, showing hidden files. An action the server refuses shows the server's message.
- Upload and download of files and folders, recursively, by button and by drag between the panes.
- A transfer carries folders and regular files and keeps their modification time. Symlinks are skipped.
- A folder transfer opens a dialog with two options, preset from the settings: skip hidden files, and skip the names on the ignore list (`Thumbs.db`, `desktop.ini`, `.DS_Store`, `._*`).
- A download is scanned before it starts. Names the local system refuses, and names that differ only in case, are listed in one dialog with a proposed new name each: rename all, skip all, or cancel the transfer.
- Transfer list with progress and a question before overwriting.
- A dropped connection moves that site's running and waiting transfers to a failed list. They stay there while the app is open, and are requeued or removed by hand, one at a time or all at once.
- Closing the app with transfers running asks first.
- Settings: theme and terminal theme, default view and remembering it per site, sidebar width and state, window size and position, tray behaviour, idle time, ignore list, skipping hidden files.
- One instance: starting the app again shows and focuses the running window.
- Windows. Shortcuts use `Ctrl` on Windows and `Cmd` on macOS.
- Host keys: asked on first connect, stored per host, and a blocking warning when a stored key changes.

## Distribution

- Windows only. `npm run dist` builds the app and packs it with `electron-builder` into `dist/Siteline-Setup-<version>.exe`: a per-user installer without a wizard, with a Start menu entry and an uninstaller under "Installed apps". Uninstalling leaves the data directory in place.
- The installer is not signed with a Windows certificate, so Windows asks before the first install.
- The packaged app sets the fuses: `RunAsNode`, the `NODE_OPTIONS` variable and the inspect arguments off, cookie encryption on, the app loaded from the asar only, with its integrity checked.
- Updates are checked against a feed: the newest release of the project's public repository, `jennevdmeer/siteline` on GitHub. A release holds `latest.json`, `latest.json.sig` and the installer. The address is `FEED_URL` in `src/main/updates/config.js`.
- `latest.json` names the version, the installer file, its size and its SHA-512. `latest.json.sig` is an Ed25519 signature over that file, made with the release key. The app carries the public half in `src/main/updates/publicKey.js` and takes an update only when the signature holds, the version is higher than its own, and the downloaded installer has the named size and hash. The feed's host is not trusted.
- The release key is `release-key.pem` in the `.siteline` folder of the home directory, or the file `SITELINE_RELEASE_KEY` names. `npm run release:key` creates it and writes the public half into `publicKey.js`; it never overwrites a key. The key is not in the repository. An install only takes updates signed with the key it was built with.
- `npm run release` runs `dist`, then writes the three feed files to `dist/feed`. `npm run release:publish` creates the GitHub release `v<version>` from that folder with `gh`, which publishes the version.
- The app checks on start when "Check for updates when the app starts" is on, and on the button under Settings, General. A found update is downloaded and then offered: "Restart and install" runs the installer silently and starts the new version.
- The updater is its own code in `src/main/updates`; the main process takes no dependency for it.

## Later

- Editing remote files, compare and sync.
- A macOS build, signed with the company's Developer ID and notarised, with updates through the same feed.
- Several terminal tabs per site, on the same connection.
- Importing sites from other tools.
- A command check as a fifth "ask first" action: on Enter, the current terminal line is matched against a list of patterns (`rm -rf`, `DROP`) and a match asks before it is sent. A warning sign, not a guarantee.
- Font settings: choosing the text, heading and terminal font and the terminal font size, from the bundled fonts and the ones installed on the machine.
- cPanel through its UAPI with an API token per account: PHP version, cron jobs, databases, email accounts, SSL status, disk usage.
- A shared store hosted on one of our sites, next to the local one: sites and credentials the team shares come from the shared store, personal ones stay local. A shared credential is fetched per connection, held in memory in the main process only, never written to disk. Access is role based and enforced by the shared store: a user signs in and receives only the sites, credentials and modules their role allows, and the app shows what it was given.
- Open: whether the shared store replaces Hypervault or reads from it.

## Checks

- Unit tests for the site store, the host key store, the transfer queue and the export file: round trip, wrong passphrase, tampered file.
- Unit tests for the store's failed write and restore, the ignore list, and the file name check with Windows and macOS rules.
- An integration test against an SSH server started inside the test: connect, list, upload a folder, download it, compare.
