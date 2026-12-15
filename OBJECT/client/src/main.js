import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import './styles/tokens.css'
import './styles/base.css'
import './styles/quiet-room.css'
import { parallax, magnetic } from './composables/usePointer'

const app = createApp(App)
app.directive('parallax', parallax)
app.directive('magnetic', magnetic)
app.use(createPinia()).use(router).mount('#app')
