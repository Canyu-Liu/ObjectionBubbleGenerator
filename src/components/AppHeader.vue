<template>
    <!-- 桌面端导航 -->
    <el-menu 
        v-if="!isMobile" 
        :default-active="activeIndex" 
        class="el-menu-demo desktop-menu" 
        mode="horizontal" 
        :ellipsis="false"
        @select="handleSelect"
    >
        <el-menu-item index="0">
            <!-- logo 为自备资源，用运行时引用避免构建期强依赖 public/logo.webp -->
            <img style="height: 80%" :src="logoSrc" alt="异议气泡制作器 Logo" />
        </el-menu-item> 
        <el-menu-item index="1"> 
            <el-text class="about-item" @click="$emit('about')">关于</el-text>
        </el-menu-item>
        <el-menu-item index="2"> 
            <el-button @click="$emit('import-font')" :icon="Upload">导入字体</el-button>
        </el-menu-item>
        <el-menu-item index="3"> 
            <el-button @click="$emit('import-image')" :icon="Picture">素材库</el-button>
        </el-menu-item>
        <el-menu-item index="4"> 
            <el-button type="primary" @click="$emit('export')">导出</el-button>
        </el-menu-item>
    </el-menu>

    <!-- 移动端导航 -->
    <div v-else class="mobile-header">
        <div class="mobile-header-content">
            <!-- Logo 和标题 -->
            <div class="mobile-logo">
                <img :src="logoSrc" alt="Logo" class="mobile-logo-img" />
            </div>
            
            <!-- 汉堡菜单按钮 -->
            <el-button 
                class="mobile-menu-toggle"
                :icon="menuVisible ? Close : Menu"
                @click="toggleMenu"
                text
                size="large"
            />
        </div>
        
        <!-- 折叠菜单 -->
        <transition name="mobile-menu">
            <div v-show="menuVisible" class="mobile-menu">
                <div class="mobile-menu-item" @click="handleMobileMenuClick('about')">
                    <el-icon><InfoFilled /></el-icon>
                    <span>关于</span>
                </div>
                <div class="mobile-menu-item" @click="handleMobileMenuClick('import-font')">
                    <el-icon><Upload /></el-icon>
                    <span>导入字体</span>
                </div>
                <div class="mobile-menu-item" @click="handleMobileMenuClick('import-image')">
                    <el-icon><Picture /></el-icon>
                    <span>素材库</span>
                </div>
                <div class="mobile-menu-item export-item" @click="handleMobileMenuClick('export')">
                    <el-icon><Download /></el-icon>
                    <span>导出</span>
                </div>
            </div>
        </transition>
    </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { Upload, Picture, Menu, Close, InfoFilled, Download } from '@element-plus/icons-vue'
import '@/assets/AlimamaDongFangDaKai-font.css'; // 导入阿里妈妈东方大楷分片字体CSS

// 定义emits
const emit = defineEmits(['about', 'import-font', 'import-image', 'export'])

const activeIndex = ref('1')
const isMobile = ref(false)
const menuVisible = ref(false)

// logo 属自备静态资源（见 README），BASE_URL 保证子路径部署也可用
const logoSrc = `${import.meta.env.BASE_URL}logo.webp`

const handleSelect = (key: string, keyPath: string[]) => {
    // console.log(key, keyPath);
}

// 检查是否为移动设备
const checkMobile = () => {
    isMobile.value = window.innerWidth <= 768
    if (!isMobile.value) {
        menuVisible.value = false // 桌面端时关闭移动菜单
    }
}

// 切换移动端菜单
const toggleMenu = () => {
    menuVisible.value = !menuVisible.value
}

// 处理移动端菜单点击
const handleMobileMenuClick = (action: string) => {
    menuVisible.value = false // 点击后关闭菜单
    
    // 发射对应的事件
    switch (action) {
        case 'about':
            emit('about')
            break
        case 'import-font':
            emit('import-font')
            break
        case 'import-image':
            emit('import-image')
            break
        case 'export':
            emit('export')
            break
    }
}

onMounted(() => {
    checkMobile()
    window.addEventListener('resize', checkMobile)
})

onUnmounted(() => {
    window.removeEventListener('resize', checkMobile)
})
</script>

<style>

/* 桌面端样式 */
.desktop-menu.el-menu--horizontal>.el-menu-item:nth-child(1) {
    margin-right: auto;
    --el-menu-active-color: transparent !important;
    color: transparent !important;
}

.desktop-menu .el-menu-item:hover {
    background-color: transparent !important;
    color: inherit !important;
    cursor: default;
}

.desktop-menu .el-menu-item{
    background-color: transparent !important;
    border-bottom: none !important;
    --el-menu-active-color: transparent !important;
    color: transparent !important;
}

.about-item:hover {
    color: #409EFF;
    cursor: pointer;
}

/* 移动端样式 */
.mobile-header {
    background: #fff;
    border-bottom: 1px solid #e4e7ed;
    position: relative;
    z-index: 100;
}

.mobile-header-content {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 12px 16px;
    height: 60px;
}

.mobile-logo {
    display: flex;
    align-items: center;
}

.mobile-logo-img {
    height: 60px;
    width: auto;
}

.mobile-menu-toggle {
    padding: 8px;
    font-size: 20px;
}

.mobile-menu {
    background: #fff;
    border-bottom: 1px solid #e4e7ed;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.mobile-menu-item {
    display: flex;
    align-items: center;
    padding: 16px 20px;
    border-bottom: 1px solid #f5f5f5;
    cursor: pointer;
    transition: background-color 0.3s;
}

.mobile-menu-item:hover {
    background-color: #f5f7fa;
}

.mobile-menu-item:last-child {
    border-bottom: none;
}

.mobile-menu-item.export-item {
    background-color: #409eff;
    color: white;
}

.mobile-menu-item.export-item:hover {
    background-color: #337ecc;
}

.mobile-menu-item .el-icon {
    margin-right: 12px;
    font-size: 18px;
}

.mobile-menu-item span {
    font-size: 16px;
    font-weight: 500;
}

/* 移动端菜单动画 */
.mobile-menu-enter-active,
.mobile-menu-leave-active {
    transition: all 0.3s ease;
    transform-origin: top;
}

.mobile-menu-enter-from,
.mobile-menu-leave-to {
    opacity: 0;
    transform: scaleY(0);
}

.mobile-menu-enter-to,
.mobile-menu-leave-from {
    opacity: 1;
    transform: scaleY(1);
}

/* 响应式断点 */
@media (max-width: 768px) {
    .desktop-menu {
        display: none;
    }
}

@media (min-width: 769px) {
    .mobile-header {
        display: none;
    }
}
</style>