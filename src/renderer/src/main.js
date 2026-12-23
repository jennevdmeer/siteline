import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { tooltip } from './lib/tooltip.js'
import './styles/app.css'

createApp(App).use(createPinia()).directive('tooltip', tooltip).mount('#app')
