import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import App from './App.vue'
import router from './router'

// 导入字体CSS文件
import './assets/AlimamaDongFangDaKai-font.css'
import './assets/ZitijiaAiZaoZiJianKe-font.css'
import './assets/AlimamaDaoLiTi-font.css'


const app = createApp(App)
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
  }
app.use(createPinia())
app.use(router)
app.use(ElementPlus)

// 在应用挂载后预加载字体
app.mount('#app')
