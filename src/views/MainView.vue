<script lang="ts" setup>
import AppHeader from '../components/AppHeader.vue'
import HomeView from './HomeView.vue';
import AppFooter from '../components/AppFooter.vue';
import { ref, onMounted } from 'vue';
import DesignImage from '@/components/DesignImage.vue';
import ExportDialog from '@/components/ExportDialog.vue'; // 导入 ExportDialog 组件
import AboutDialog from '@/components/AboutDialog.vue'; // 导入 AboutDialog 组件
import FontImportDialog from '@/components/FontImportDialog.vue'; // 导入 FontImportDialog 组件
import ImageImportDialog from '@/components/MaterialLibraryDialog.vue'; // 导入 MaterialLibraryDialog 组件
import { store } from '@/stores/index.js';
import { addFontToDocument } from '@/utils/fontUtils.js';

const aboutVisible = ref(false); // 控制 AboutDialog 可见性的变量
const fontImportVisible = ref(false); // 控制 FontImportDialog 可见性的变量
const imageImportVisible = ref(false); // 控制 MaterialLibraryDialog 可见性的变量

const openAboutDialog = () => {
  aboutVisible.value = true; // 显示 AboutDialog
};

const openFontImportDialog = () => {
  fontImportVisible.value = true; // 显示 FontImportDialog
};

const openImageImportDialog = () => {
  imageImportVisible.value = true; // 显示 MaterialLibraryDialog
};

const designImageRef = ref();
const dialogVisible = ref(false); // 控制 ExportDialog 可见性的变量

// 打开导出对话框
const openExportDialog = () => {
  dialogVisible.value = true; // 显示 ExportDialog
};

// 处理进度条完成后开始导出
const handleStartExport = () => {
  designImageRef.value.exportAsImage(); 
};

// 处理导出完成后的逻辑
const handleExportComplete = () => {
  console.log('导出完成');
};

// 初始化自定义字体
const initializeCustomFonts = async () => {
  try {
    // 从存储加载自定义字体
    await store.loadCustomFontsFromStorage();
    
    // 将所有自定义字体加载到文档中
    for (const font of store.customFonts) {
      try {
        const fontFace = new FontFace(font.fontFamily, `url(${font.url})`);
        await fontFace.load();
        await addFontToDocument(fontFace);
        console.log(`自定义字体 ${font.name} 加载成功`);
      } catch (error) {
        console.warn(`自定义字体 ${font.name} 加载失败:`, error);
      }
    }
    
    console.log(`成功初始化 ${store.customFonts.length} 个自定义字体`);
  } catch (error) {
    console.error('初始化自定义字体失败:', error);
  }
};

onMounted(() => {
  initializeCustomFonts();
});
</script>

<template>
  <div class="common-layout">
    <el-container>
      <el-header>
        <AppHeader 
          @export="openExportDialog" 
          @about="openAboutDialog"
          @import-font="openFontImportDialog"
          @import-image="openImageImportDialog"
        />
      </el-header>
      <el-main><HomeView /></el-main>
      <el-footer><AppFooter /></el-footer>
    </el-container>
    <!-- 隐藏 DesignImage 组件 -->
    <DesignImage ref="designImageRef" style="display: none;" />
    <ExportDialog 
      :visible="dialogVisible" 
      @close="dialogVisible = false" 
      @start-export="handleStartExport" 
      @export-complete="handleExportComplete" 
    />
    <AboutDialog :visible="aboutVisible"  @close="aboutVisible = false" />
    <FontImportDialog :visible="fontImportVisible"  @close="fontImportVisible = false" />
    <ImageImportDialog :visible="imageImportVisible" @close="imageImportVisible = false" />
  </div>
</template>

<style>
  .common-layout {
    height: 100vh;
  }
  .el-header, .el-footer {
    background-color: #B3C0D1;
    color: #333;
    text-align: center;
    line-height: 60px;
    padding: 0;
  }
  .el-footer {
    height: auto;
    overflow: hidden;
  }
  .el-main {
    background-color: #E9EEF3;
    color: #333;
    text-align: center;
    min-height: calc(100vh - 120px);
  }
  body > .el-container {
    margin-bottom: 40px;
  }
</style>