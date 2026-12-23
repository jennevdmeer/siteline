# Siteline

Siteline is a Windows desktop app for managing the websites you host. It keeps every site in one list and gives each one a terminal and a file browser over a single SSH connection, so the daily work on a server happens in one window.

## Key features

- **Site list**: sites by group, each with a three-letter code, its login and its default local and remote folder. Go to anything (double Shift) finds a site or an action.
- **Terminal and files per site**: a terminal, a local and a remote file pane, or both in a split view, all on the same connection.
- **File transfer**: upload and download files and folders by button or by dragging between the panes, with a queue, progress, a question before overwriting, and a list of failed transfers to retry.
- **Environments**: mark a site as Live, Test or one of your own. Its colour shows around the window, and the app asks first before deleting, overwriting, uploading a folder or pasting several lines.
- **Credentials kept safe**: passwords are encrypted with the operating system's key store and stay out of the interface. Host keys are checked on every connection, and a changed key blocks it.
- **Export and import**: the site list with its passwords and host keys in one file, encrypted with a passphrase.
- **Themes**: light, dark and twenty well-known colour schemes, a separate theme for the terminal, and your own as a JSON file.
- **Tray and updates**: runs in the tray with your sites in its menu, and installs new versions that are signed with the project's release key.

## Download

The installer is on the [releases page](https://github.com/jennevdmeer/siteline/releases/latest). It is not signed with a Windows certificate, so Windows asks before the first install.
