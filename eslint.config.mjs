import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
    { ignores: ['out/', 'dist/', 'node_modules/'] },
    js.configs.recommended,
    ...vue.configs['flat/recommended'],
    {
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
        },
        rules: {
            eqeqeq: ['error', 'always'],
            'no-control-regex': 'off',
            'vue/html-indent': ['error', 4],
            'vue/max-attributes-per-line': 'off',
            'vue/singleline-html-element-content-newline': 'off',
            'vue/html-self-closing': 'off',
            'vue/first-attribute-linebreak': 'off',
            'vue/html-closing-bracket-newline': 'off',
        },
    },
    {
        files: ['src/main/**', 'src/preload/**', 'tests/**', 'build/**', '*.mjs'],
        languageOptions: { globals: globals.node },
    },
    {
        files: ['src/renderer/**', 'src/preload/**'],
        languageOptions: { globals: globals.browser },
    },
]
