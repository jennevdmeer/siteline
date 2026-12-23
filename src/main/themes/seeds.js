const ANSI = ['black', 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white']

function theme(name, base, ui, [background, foreground, cursor, selection], ansi) {
    const colors = { ...ui, 'term-bg': background, 'term-fg': foreground, 'term-cursor': cursor, 'term-selection': selection }

    ANSI.forEach((color, index) => {
        colors[`ansi-${color}`] = ansi[index]
    })

    ANSI.forEach((color, index) => {
        colors[`ansi-bright-${color}`] = ansi[index + ANSI.length]
    })

    return { name, extends: base, colors }
}

export const seeds = {
    'ayu-light.json': theme('Ayu Light', 'light', {
        page: '#f8f9fa', surface: '#fcfcfc', raised: '#ebeef0', line: '#ebedef', 'field-line': '#d0d5db',
        text: '#5c6166', muted: '#828e9f', heading: '#5c6166', accent: '#f29718',
        primary: '#f29718', 'primary-hover': '#e08a10', 'on-primary': '#7e4b01',
        soft: '#fdebd0', 'soft-hover': '#fbdcae', 'on-soft': '#7e4b01', danger: '#e65050', backdrop: '#5c616666',
    }, ['#fcfcfc', '#5c6166', '#f29718', '#d7e4f6'], [
        '#86878c', '#f07171', '#86b300', '#eba400', '#22a4e6', '#a37acc', '#4cbf99', '#adaeb1',
        '#939498', '#f07171', '#86b300', '#eba400', '#22a4e6', '#a37acc', '#4cbf99', '#c5c5c8',
    ]),
    'ayu-mirage.json': theme('Ayu Mirage', 'dark', {
        page: '#1f2430', surface: '#242936', raised: '#2d3445', line: '#171b24', 'field-line': '#454d5c',
        text: '#cccac2', muted: '#707a8c', heading: '#cccac2', accent: '#ffcc66',
        primary: '#ffcc66', 'primary-hover': '#eebd55', 'on-primary': '#735923',
        soft: '#45413d', 'soft-hover': '#544d41', 'on-soft': '#ffcc66', danger: '#ff6666', backdrop: '#181c26b3',
    }, ['#242936', '#cccac2', '#ffcc66', '#2b4768'], [
        '#171b24', '#f06b5c', '#bfe76d', '#e6b752', '#3bbbf4', '#d09ffd', '#84ceb5', '#d2d6dc',
        '#6e7c8f', '#f39184', '#d5ff80', '#ffcd66', '#73d0ff', '#dfbfff', '#95e6cb', '#e3e6ea',
    ]),
    'ayu-dark.json': theme('Ayu Dark', 'dark', {
        page: '#0d1017', surface: '#10141c', raised: '#1e242f', line: '#1b1f29', 'field-line': '#3f4656',
        text: '#bfbdb6', muted: '#5a6378', heading: '#bfbdb6', accent: '#e6b450',
        primary: '#e6b450', 'primary-hover': '#d4a543', 'on-primary': '#765b24',
        soft: '#302c24', 'soft-hover': '#3f3727', 'on-soft': '#e6b450', danger: '#d95757', backdrop: '#010102b3',
    }, ['#10141c', '#bfbdb6', '#e6b450', '#193155'], [
        '#1b1f29', '#e6495a', '#97c142', '#e89d37', '#17acf2', '#c385fe', '#84ceb5', '#ffffff',
        '#5a6673', '#f07178', '#aad94c', '#ffb454', '#59c2ff', '#d2a6ff', '#95e6cb', '#ffffff',
    ]),
    'catppuccin-latte.json': theme('Catppuccin Latte', 'light', {
        page: '#e6e9ef', surface: '#eff1f5', raised: '#dce0e8', line: '#dce0e8', 'field-line': '#bcc0cc',
        text: '#4c4f69', muted: '#6c6f85', heading: '#4c4f69', accent: '#8839ef',
        primary: '#8839ef', 'primary-hover': '#7530d4', 'on-primary': '#eff1f5',
        soft: '#ccd0da', 'soft-hover': '#bcc0cc', 'on-soft': '#4c4f69', danger: '#d20f39', backdrop: '#4c4f6966',
    }, ['#eff1f5', '#4c4f69', '#dc8a78', '#acb0be'], [
        '#bcc0cc', '#d20f39', '#40a02b', '#df8e1d', '#1e66f5', '#ea76cb', '#179299', '#5c5f77',
        '#acb0be', '#e7103f', '#46b02f', '#e49931', '#3878f6', '#ef95d7', '#19a1a8', '#6c6f85',
    ]),
    'catppuccin-mocha.json': theme('Catppuccin Mocha', 'dark', {
        page: '#181825', surface: '#1e1e2e', raised: '#313244', line: '#313244', 'field-line': '#45475a',
        text: '#cdd6f4', muted: '#a6adc8', heading: '#cdd6f4', accent: '#cba6f7',
        primary: '#cba6f7', 'primary-hover': '#b4befe', 'on-primary': '#1e1e2e',
        soft: '#45475a', 'soft-hover': '#585b70', 'on-soft': '#cdd6f4', danger: '#f38ba8', backdrop: '#11111bb3',
    }, ['#1e1e2e', '#cdd6f4', '#f5e0dc', '#585b70'], [
        '#45475a', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#f5c2e7', '#94e2d5', '#bac2de',
        '#585b70', '#f7aec2', '#c2ecbf', '#fcd682', '#aeccfc', '#f398da', '#b1eae1', '#a6adc8',
    ]),
    'dracula.json': theme('Dracula', 'dark', {
        page: '#21222c', surface: '#282a36', raised: '#343746', line: '#343746', 'field-line': '#44475a',
        text: '#f8f8f2', muted: '#8b93b9', heading: '#f8f8f2', accent: '#bd93f9',
        primary: '#bd93f9', 'primary-hover': '#a87ef0', 'on-primary': '#282a36',
        soft: '#44475a', 'soft-hover': '#50546a', 'on-soft': '#f8f8f2', danger: '#ff5555', backdrop: '#191a21b3',
    }, ['#282a36', '#f8f8f2', '#f8f8f2', '#44475a'], [
        '#21222c', '#ff5555', '#50fa7b', '#f1fa8c', '#bd93f9', '#ff79c6', '#8be9fd', '#f8f8f2',
        '#6272a4', '#ff6e6e', '#69ff94', '#ffffa5', '#d6acff', '#ff92df', '#a4ffff', '#ffffff',
    ]),
    'github-dark.json': theme('GitHub Dark', 'dark', {
        page: '#010409', surface: '#0d1117', raised: '#21262d', line: '#21262d', 'field-line': '#30363d',
        text: '#e6edf3', muted: '#8b949e', heading: '#f0f6fc', accent: '#58a6ff',
        primary: '#238636', 'primary-hover': '#2ea043', 'on-primary': '#ffffff',
        soft: '#13233a', 'soft-hover': '#183051', 'on-soft': '#58a6ff', danger: '#f85149', backdrop: '#010409b3',
    }, ['#0d1117', '#e6edf3', '#2f81f7', '#1e4273'], [
        '#2f3742', '#ff7b72', '#3fb950', '#d29922', '#58a6ff', '#be8fff', '#39c5cf', '#f0f6fc',
        '#656c76', '#ffa198', '#56d364', '#e3b341', '#79c0ff', '#d2a8ff', '#56d4dd', '#ffffff',
    ]),
    'github-light.json': theme('GitHub Light', 'light', {
        page: '#f6f8fa', surface: '#ffffff', raised: '#eaeef2', line: '#d8dee4', 'field-line': '#d0d7de',
        text: '#1f2328', muted: '#59636e', heading: '#1f2328', accent: '#0969da',
        primary: '#1f883d', 'primary-hover': '#1a7f37', 'on-primary': '#ffffff',
        soft: '#ddf4ff', 'soft-hover': '#b6e3ff', 'on-soft': '#0969da', danger: '#cf222e', backdrop: '#1f232866',
    }, ['#ffffff', '#1f2328', '#0969da', '#bbdfff'], [
        '#1f2328', '#cf222e', '#116329', '#4d2d00', '#0969da', '#8250df', '#1b7c83', '#59636e',
        '#393f46', '#a40e26', '#1a7f37', '#633c01', '#218bff', '#a475f9', '#3192aa', '#818b98',
    ]),
    'gruvbox-dark.json': theme('Gruvbox Dark', 'dark', {
        page: '#1d2021', surface: '#282828', raised: '#3c3836', line: '#3c3836', 'field-line': '#504945',
        text: '#ebdbb2', muted: '#a89984', heading: '#fbf1c7', accent: '#fabd2f',
        primary: '#d79921', 'primary-hover': '#b57614', 'on-primary': '#282828',
        soft: '#504945', 'soft-hover': '#665c54', 'on-soft': '#ebdbb2', danger: '#fb4934', backdrop: '#1d2021b3',
    }, ['#282828', '#ebdbb2', '#ebdbb2', '#665c54'], [
        '#282828', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#a89984',
        '#928374', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c', '#ebdbb2',
    ]),
    'gruvbox-light.json': theme('Gruvbox Light', 'light', {
        page: '#f2e5bc', surface: '#fbf1c7', raised: '#ebdbb2', line: '#ebdbb2', 'field-line': '#d5c4a1',
        text: '#3c3836', muted: '#7c6f64', heading: '#282828', accent: '#076678',
        primary: '#076678', 'primary-hover': '#05505e', 'on-primary': '#fbf1c7',
        soft: '#d5c4a1', 'soft-hover': '#bdae93', 'on-soft': '#3c3836', danger: '#9d0006', backdrop: '#3c383666',
    }, ['#fbf1c7', '#3c3836', '#3c3836', '#d5c4a1'], [
        '#fbf1c7', '#cc241d', '#98971a', '#d79921', '#458588', '#b16286', '#689d6a', '#7c6f64',
        '#928374', '#9d0006', '#79740e', '#b57614', '#076678', '#8f3f71', '#427b58', '#3c3836',
    ]),
    'monokai.json': theme('Monokai', 'dark', {
        page: '#1e1f1c', surface: '#272822', raised: '#3e3d32', line: '#3e3d32', 'field-line': '#57584f',
        text: '#f8f8f2', muted: '#a59f85', heading: '#f8f8f2', accent: '#66d9ef',
        primary: '#a6e22e', 'primary-hover': '#92c925', 'on-primary': '#272822',
        soft: '#49483e', 'soft-hover': '#57584f', 'on-soft': '#f8f8f2', danger: '#f92672', backdrop: '#1e1f1cb3',
    }, ['#272822', '#fdfff1', '#c0c1b5', '#57584f'], [
        '#272822', '#f92672', '#a6e22e', '#e6db74', '#fd971f', '#ae81ff', '#66d9ef', '#fdfff1',
        '#6e7066', '#f92672', '#a6e22e', '#e6db74', '#fd971f', '#ae81ff', '#66d9ef', '#fdfff1',
    ]),
    'night-owl.json': theme('Night Owl', 'dark', {
        page: '#010e1a', surface: '#011627', raised: '#0b2942', line: '#122d42', 'field-line': '#1d3b53',
        text: '#d6deeb', muted: '#5f7e97', heading: '#d6deeb', accent: '#82aaff',
        primary: '#7e57c2', 'primary-hover': '#6d48b0', 'on-primary': '#ffffff',
        soft: '#1d3b53', 'soft-hover': '#234d70', 'on-soft': '#d6deeb', danger: '#ef5350', backdrop: '#010e1ab3',
    }, ['#011627', '#d6deeb', '#7e57c2', '#1d3b53'], [
        '#011627', '#ef5350', '#22da6e', '#addb67', '#82aaff', '#c792ea', '#21c7a8', '#ffffff',
        '#575656', '#ef5350', '#22da6e', '#ffeb95', '#82aaff', '#c792ea', '#7fdbca', '#ffffff',
    ]),
    'nord.json': theme('Nord', 'dark', {
        page: '#242933', surface: '#2e3440', raised: '#3b4252', line: '#3b4252', 'field-line': '#4c566a',
        text: '#eceff4', muted: '#9aa5b8', heading: '#e5e9f0', accent: '#88c0d0',
        primary: '#5e81ac', 'primary-hover': '#4c6f99', 'on-primary': '#eceff4',
        soft: '#434c5e', 'soft-hover': '#4c566a', 'on-soft': '#88c0d0', danger: '#d08770', backdrop: '#242933b3',
    }, ['#2e3440', '#d8dee9', '#eceff4', '#434c5e'], [
        '#3b4252', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0', '#e5e9f0',
        '#596377', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#8fbcbb', '#eceff4',
    ]),
    'one-dark.json': theme('One Dark', 'dark', {
        page: '#21252b', surface: '#282c34', raised: '#323842', line: '#181a1f', 'field-line': '#3e4451',
        text: '#abb2bf', muted: '#7f848e', heading: '#d7dae0', accent: '#61afef',
        primary: '#4d78cc', 'primary-hover': '#4269b9', 'on-primary': '#ffffff',
        soft: '#3a3f4b', 'soft-hover': '#444a58', 'on-soft': '#d7dae0', danger: '#e06c75', backdrop: '#181a1fb3',
    }, ['#282c34', '#abb2bf', '#528bff', '#3e4451'], [
        '#21252b', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#abb2bf',
        '#767676', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2', '#abb2bf',
    ]),
    'one-light.json': theme('One Light', 'light', {
        page: '#eaeaeb', surface: '#fafafa', raised: '#e5e5e6', line: '#dbdbdc', 'field-line': '#c8c8ca',
        text: '#383a42', muted: '#696c77', heading: '#232324', accent: '#4078f2',
        primary: '#4078f2', 'primary-hover': '#3266d9', 'on-primary': '#ffffff',
        soft: '#dbe4fb', 'soft-hover': '#c6d5f8', 'on-soft': '#2f5ecc', danger: '#ca1243', backdrop: '#383a4266',
    }, ['#fafafa', '#383a42', '#526fff', '#d0dffc'], [
        '#000000', '#de3e35', '#3f953a', '#d2b67c', '#2f5af3', '#950095', '#0184bc', '#bbbbbb',
        '#000000', '#de3e35', '#3f953a', '#d2b67c', '#2f5af3', '#a00095', '#0184bc', '#ffffff',
    ]),
    'rose-pine.json': theme('Rosé Pine', 'dark', {
        page: '#191724', surface: '#1f1d2e', raised: '#26233a', line: '#26233a', 'field-line': '#403d52',
        text: '#e0def4', muted: '#908caa', heading: '#e0def4', accent: '#c4a7e7',
        primary: '#ebbcba', 'primary-hover': '#e0a8a6', 'on-primary': '#191724',
        soft: '#403d52', 'soft-hover': '#524f67', 'on-soft': '#e0def4', danger: '#eb6f92', backdrop: '#191724b3',
    }, ['#191724', '#e0def4', '#e0def4', '#403d52'], [
        '#26233a', '#eb6f92', '#31748f', '#f6c177', '#9ccfd8', '#c4a7e7', '#ebbcba', '#e0def4',
        '#6e6a86', '#eb6f92', '#31748f', '#f6c177', '#9ccfd8', '#c4a7e7', '#ebbcba', '#e0def4',
    ]),
    'rose-pine-dawn.json': theme('Rosé Pine Dawn', 'light', {
        page: '#faf4ed', surface: '#fffaf3', raised: '#f2e9e1', line: '#f2e9e1', 'field-line': '#cecacd',
        text: '#575279', muted: '#797593', heading: '#575279', accent: '#907aa9',
        primary: '#286983', 'primary-hover': '#1f5870', 'on-primary': '#faf4ed',
        soft: '#dfdad9', 'soft-hover': '#cecacd', 'on-soft': '#575279', danger: '#b4637a', backdrop: '#57527966',
    }, ['#faf4ed', '#575279', '#575279', '#dfdad9'], [
        '#f2e9e1', '#b4637a', '#286983', '#ea9d34', '#56949f', '#907aa9', '#d7827e', '#575279',
        '#9893a5', '#b4637a', '#286983', '#ea9d34', '#56949f', '#907aa9', '#d7827e', '#575279',
    ]),
    'solarized-dark.json': theme('Solarized Dark', 'dark', {
        page: '#00212b', surface: '#002b36', raised: '#073642', line: '#073642', 'field-line': '#1c4b57',
        text: '#93a1a1', muted: '#657b83', heading: '#eee8d5', accent: '#268bd2',
        primary: '#268bd2', 'primary-hover': '#1f76b5', 'on-primary': '#fdf6e3',
        soft: '#0b3d4a', 'soft-hover': '#104a59', 'on-soft': '#eee8d5', danger: '#dc322f', backdrop: '#00212bb3',
    }, ['#002b36', '#839496', '#839496', '#073642'], [
        '#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#eee8d5',
        '#335e69', '#cb4b16', '#586e75', '#657b83', '#839496', '#6c71c4', '#93a1a1', '#fdf6e3',
    ]),
    'solarized-light.json': theme('Solarized Light', 'light', {
        page: '#eee8d5', surface: '#fdf6e3', raised: '#e9e2cc', line: '#e4dcc5', 'field-line': '#d3c9ab',
        text: '#073642', muted: '#657b83', heading: '#073642', accent: '#268bd2',
        primary: '#268bd2', 'primary-hover': '#1f76b5', 'on-primary': '#fdf6e3',
        soft: '#d5e6ee', 'soft-hover': '#c3dbe6', 'on-soft': '#1f6fa8', danger: '#dc322f', backdrop: '#07364266',
    }, ['#fdf6e3', '#657b83', '#657b83', '#eee8d5'], [
        '#073642', '#dc322f', '#859900', '#b58900', '#268bd2', '#d33682', '#2aa198', '#bbb5a2',
        '#002b36', '#cb4b16', '#586e75', '#657b83', '#839496', '#6c71c4', '#93a1a1', '#fdf6e3',
    ]),
    'tokyo-night.json': theme('Tokyo Night', 'dark', {
        page: '#16161e', surface: '#1a1b26', raised: '#292e42', line: '#24283b', 'field-line': '#3b4261',
        text: '#c0caf5', muted: '#787c99', heading: '#c0caf5', accent: '#7aa2f7',
        primary: '#3d59a1', 'primary-hover': '#34498a', 'on-primary': '#ffffff',
        soft: '#2e3c64', 'soft-hover': '#33467c', 'on-soft': '#c0caf5', danger: '#f7768e', backdrop: '#16161eb3',
    }, ['#1a1b26', '#c0caf5', '#c0caf5', '#33467c'], [
        '#15161e', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff', '#a9b1d6',
        '#414868', '#ff899d', '#9fe044', '#faba4a', '#8db0ff', '#c7a9ff', '#a4daff', '#c0caf5',
    ]),
}
