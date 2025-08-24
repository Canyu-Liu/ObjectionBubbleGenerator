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

// 字体预加载函数
const preloadFonts = () => {
    const fonts = [
        'AlimamaDongFangDaKai',
        'ZitijiaAiZaoZiJianKe', 
        'AlimamaDaoLiTi'
    ];
    
    const commonChars = '一二三四五六七八九十';
    
    fonts.forEach(fontFamily => {
        // 使用document.fonts API预加载字体
        if (document.fonts && document.fonts.load) {
            document.fonts.load(`bold 500px "${fontFamily}"`, commonChars)
                .then(() => {
                    console.log(`字体 ${fontFamily} 预加载完成`);
                })
                .catch(error => {
                    console.warn(`字体 ${fontFamily} 预加载失败:`, error);
                });
        }
    });
};

const app = createApp(App)
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
    app.component(key, component)
  }
app.use(createPinia())
app.use(router)
app.use(ElementPlus)

// 在应用挂载后预加载字体
app.mount('#app')

// 确保DOM加载完成后预加载字体
document.addEventListener('DOMContentLoaded', preloadFonts);
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', preloadFonts);
} else {
    preloadFonts();
}
