<script lang="ts" setup>
import AppHeader from '../components/AppHeader.vue'
import HomeView from './HomeView.vue';
import AppFooter from '../components/AppFooter.vue';
import { ref, onMounted } from 'vue';
import DesignImage from '@/components/DesignImage.vue';
import ExportDialog from '@/components/ExportDialog.vue';
import AboutDialog from '@/components/AboutDialog.vue';
import FontImportDialog from '@/components/FontImportDialog.vue';
import MaterialLibraryDialog from '@/components/MaterialLibraryDialog.vue';
import { store } from '@/stores/index.js';
import { addFontToDocument } from '@/utils/fontUtils.js';

const aboutVisible = ref(false);
const fontImportVisible = ref(false);
const materialLibraryVisible = ref(false);

const openAboutDialog = () => {
  aboutVisible.value = true;
};

const openFontImportDialog = () => {
  fontImportVisible.value = true;
};

const openMaterialLibraryDialog = () => {
  materialLibraryVisible.value = true;
};

// 画布组件的唯一实例，通过 slot 渲染在 HomeView 的左侧栏，导出时直接使用其 ref
const designImageRef = ref();
const dialogVisible = ref(false);

// 打开导出对话框
const openExportDialog = () => {
  dialogVisible.value = true;
};

// 处理进度条完成后开始导出
const handleStartExport = () => {
  designImageRef.value?.exportAsImage();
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
      } catch (error) {
        console.warn(`自定义字体 ${font.name} 加载失败:`, error);
      }
    }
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
          @import-image="openMaterialLibraryDialog"
        />
      </el-header>
      <el-main>
        <HomeView>
          <template #canvas>
            <DesignImage ref="designImageRef" />
          </template>
        </HomeView>
      </el-main>
      <el-footer><AppFooter /></el-footer>
    </el-container>
    <ExportDialog 
      :visible="dialogVisible" 
      @close="dialogVisible = false" 
      @start-export="handleStartExport" 
    />
    <AboutDialog :visible="aboutVisible"  @close="aboutVisible = false" />
    <FontImportDialog :visible="fontImportVisible"  @close="fontImportVisible = false" />
    <MaterialLibraryDialog :visible="materialLibraryVisible" @close="materialLibraryVisible = false" />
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