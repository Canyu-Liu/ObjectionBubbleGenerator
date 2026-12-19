<template>
  <transition name="fade">
    <div class="popup-overlay" v-if="dialogVisible">
      <el-card class="popup-container" shadow="hover">
        <div class="popup-header">
          <h1>素材库</h1>
        </div>
        <div class="popup-content">
          <el-tabs v-model="activeTab" class="material-tabs">
            <!-- 内置素材标签页 -->
            <el-tab-pane label="内置素材" name="built-in">
              <div class="built-in-materials">
                <!-- 搜索框 -->
                <div class="search-section">
                  <el-input
                    v-model="searchKeyword"
                    placeholder="搜索素材名称..."
                    prefix-icon="Search"
                    clearable
                    size="default"
                    class="search-input"
                  />
                </div>
                
                <!-- 分类选择器 -->
                <div class="category-selector">
                  <el-radio-group v-model="activeCategory" size="small">
                    <el-radio-button 
                      v-for="category in categories" 
                      :key="category.key"
                      :label="category.key"
                    >
                      {{ category.label }}
                    </el-radio-button>
                  </el-radio-group>
                </div>
                
                <div class="materials-grid">
                  <div 
                    v-for="material in filteredMaterials" 
                    :key="material.id"
                    class="material-item"
                    :class="{ selected: selectedMaterial?.id === material.id }"
                    @click="selectMaterial(material)"
                  >
                    <div class="material-preview">
                      <img :src="material.url" :alt="material.name" />
                    </div>
                    <div class="material-info">
                      <div class="material-name">{{ material.name }}</div>
                      <div class="material-category">{{ getCategoryLabel(material.category) }}</div>
                    </div>
                  </div>
                </div>
                <div v-if="filteredMaterials.length === 0" class="empty-state">
                  <el-icon class="empty-icon"><Picture /></el-icon>
                  <p v-if="searchKeyword.trim()">
                    未找到与 "{{ searchKeyword }}" 相关的素材
                  </p>
                  <p v-else>
                    {{ activeCategory === 'all' ? '暂无内置素材' : '该分类下暂无素材' }}
                  </p>
                </div>
              </div>
            </el-tab-pane>

            <!-- 本地导入标签页 -->
            <el-tab-pane label="本地导入" name="local-import">
              <div class="local-import-area">
                <el-upload
                  ref="uploadRef"
                  class="upload-demo"
                  drag
                  action="#"
                  :auto-upload="false"
                  :show-file-list="false"
                  accept="image/*"
                  :on-change="handleFileChange"
                  :before-upload="() => false"
                >
                  <el-icon class="el-icon--upload"><upload-filled /></el-icon>
                  <div class="el-upload__text">
                    将图片文件拖到此处，或<em>点击上传</em>
                  </div>
                  <template #tip>
                    <div class="el-upload__tip">
                      支持 jpg/png/gif/bmp/webp 格式的图片文件（最大10MB）
                    </div>
                  </template>
                </el-upload>
                
                <div v-if="previewImage" class="preview-section">
                  <div class="preview-title">预览：</div>
                  <div class="material-item selected">
                    <div class="material-preview">
                      <img :src="previewImage" alt="预览图片" />
                    </div>
                    <div class="material-info">
                      <div class="material-name">{{ selectedFile?.name }}</div>
                      <div class="material-size">{{ formatFileSize(selectedFile?.size) }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
        <div class="popup-footer">
          <el-button @click="handleClose">取消</el-button>
          <el-button
            type="primary"
            @click="handleImport"
            :disabled="!canImport"
            :loading="importing"
          >
            {{ importing ? '导入中...' : '使用素材' }}
          </el-button>
        </div>
      </el-card>
    </div>
  </transition>
</template>

<script lang="ts" setup>
import { ref, computed, watch, onMounted } from 'vue';
import { UploadFilled, Picture } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { store } from '@/stores/index.js';
import { formatFileSize } from '@/utils/fontStorage.js';

interface Props {
  visible: boolean;
}

interface Material {
  id: string;
  name: string;
  url: string;
  type: 'built-in' | 'local';
  category: string;
  filename: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'import-success'): void;
}>();

const dialogVisible = computed(() => props.visible);

const activeTab = ref('built-in');
const activeCategory = ref('all');
const searchKeyword = ref('');
const uploadRef = ref();
const selectedFile = ref<File | null>(null);
const previewImage = ref<string>('');
const selectedMaterial = ref<Material | null>(null);
const importing = ref(false);

// 内置素材列表和分类
const builtInMaterials = ref<Material[]>([]);
const categories = ref<{key: string, label: string}[]>([
  { key: 'all', label: '全部' },
  { key: 'item', label: '物品' },
  { key: 'role', label: '人物' }
]);

// 过滤后的素材列表
const filteredMaterials = computed(() => {
  let materials = builtInMaterials.value;
  
  // 先按分类过滤
  if (activeCategory.value !== 'all') {
    materials = materials.filter(material => material.category === activeCategory.value);
  }
  
  // 再按搜索关键词过滤（只搜索名称）
  if (searchKeyword.value.trim()) {
    const keyword = searchKeyword.value.trim().toLowerCase();
    materials = materials.filter(material => {
      const name = material.name.toLowerCase();
      return name.includes(keyword);
    });
  }
  
  return materials;
});

// 计算是否可以导入
const canImport = computed(() => {
  if (activeTab.value === 'built-in') {
    return selectedMaterial.value !== null;
  } else {
    return selectedFile.value !== null && previewImage.value !== '';
  }
});

// 加载内置素材 - 基于清单文件
// 清单条目支持两种写法：
//   1. 纯文件名字符串（会逐文件 HEAD 探测并从前缀解析分类/名称）
//   2. { file, name, category } 对象（推荐，直接使用，无额外请求）
const normalizeManifestEntry = (entry: any): { file: string; name?: string; category?: string } | null => {
  if (typeof entry === 'string') return { file: entry };
  if (entry && typeof entry.file === 'string') return entry;
  return null;
};

const loadBuiltInMaterials = async () => {
  try {
    const baseUrl = window.location.origin + window.location.pathname;
    const materials: Material[] = [];

    // 从清单文件加载素材列表
    const manifestResponse = await fetch(`${baseUrl}materials.json`);
    if (!manifestResponse.ok) {
      console.warn('素材清单文件不存在，请创建 public/materials.json 文件');
      builtInMaterials.value = [];
      return;
    }

    const manifest = await manifestResponse.json();
    const fileList = manifest.files || [];

    // 检查每个文件是否存在并添加到素材列表
    for (const rawEntry of fileList) {
      const entry = normalizeManifestEntry(rawEntry);
      if (!entry) continue;

      const filename = entry.file;
      const url = `${baseUrl}${filename}`;
      let category = entry.category;
      let displayName = entry.name;

      // 旧格式清单（纯文件名）：需要探测文件存在性并解析名称/分类
      if (!category || !displayName) {
        try {
          const response = await fetch(url, { method: 'HEAD' });
          if (!response.ok) {
            console.warn(`清单中的文件不存在: ${filename}`);
            continue;
          }
        } catch (error) {
          console.warn(`检查素材文件失败: ${filename}`, error);
          continue;
        }
        const parsed = parseMaterialFilename(filename);
        category = category || parsed.category;
        displayName = displayName || parsed.displayName;
      }

      materials.push({
        id: `material_${filename.replace(/[^a-zA-Z0-9]/g, '_')}`,
        name: displayName,
        url: url,
        type: 'built-in',
        category: category,
        filename: filename
      });
    }

    builtInMaterials.value = materials;
  } catch (error) {
    console.error('加载内置素材失败:', error);
    builtInMaterials.value = [];
  }
};

// 解析素材文件名（旧格式清单的兜底逻辑）
const parseMaterialFilename = (filename: string): { category: string, displayName: string } => {
  // 移除文件扩展名
  const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
  
  // 检查前缀以确定分类
  let category = 'other';
  if (nameWithoutExt.startsWith('item-')) {
    category = 'item';
  } else if (nameWithoutExt.startsWith('role-')) {
    category = 'role';
  }
  
  // 提取显示名称 (去掉分类前缀)
  let displayName = nameWithoutExt;
  if (nameWithoutExt.includes('-')) {
    displayName = nameWithoutExt.split('-').slice(1).join('-');
  }
  
  // 将驼峰命名转换为空格分隔的标题格式，并确保首字母大写
  displayName = displayName.replace(/([A-Z])/g, ' $1').trim();
  displayName = displayName.charAt(0).toUpperCase() + displayName.slice(1);
  
  return { category, displayName };
};

// 获取分类标签
const getCategoryLabel = (categoryKey: string): string => {
  const category = categories.value.find(cat => cat.key === categoryKey);
  return category ? category.label : categoryKey;
};

// 选择素材
const selectMaterial = (material: Material) => {
  selectedMaterial.value = material;
};

// 处理文件选择
const handleFileChange = (file: any) => {
  const rawFile = file.raw;
  
  // 验证文件类型
  if (!rawFile.type.startsWith('image/')) {
    ElMessage.error('请选择有效的图片文件');
    return;
  }

  // 验证文件大小 (限制为10MB)
  const maxSize = 10 * 1024 * 1024;
  if (rawFile.size > maxSize) {
    ElMessage.error('图片文件大小不能超过10MB');
    return;
  }

  selectedFile.value = rawFile;
  selectedMaterial.value = null; // 清除内置素材选择
  
  // 创建预览
  const reader = new FileReader();
  reader.onload = (e) => {
    previewImage.value = e.target?.result as string;
  };
  reader.readAsDataURL(rawFile);
};

// 处理导入
const handleImport = async () => {
  if (!canImport.value) {
    ElMessage.error('请先选择素材');
    return;
  }

  importing.value = true;

  try {
    let imageData: any;

    if (activeTab.value === 'built-in' && selectedMaterial.value) {
      // 导入内置素材
      imageData = {
        id: crypto.randomUUID(),
        name: selectedMaterial.value.name,
        url: selectedMaterial.value.url,
        size: 0, // 内置素材不记录大小
        type: 'image/png', // 假设为PNG格式
        importDate: new Date().toISOString(),
        isMaterial: true, // 标记为素材
        // 变换属性
        x: 0,
        y: 0,
        width: 200,
        height: 200,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        zIndex: 0,
      };

      // 获取图片真实尺寸
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = selectedMaterial.value!.url;
      });

      // 计算适合的初始尺寸
      const maxSize = 300;
      const aspectRatio = img.width / img.height;
      
      if (img.width > img.height) {
        imageData.width = Math.min(img.width, maxSize);
        imageData.height = imageData.width / aspectRatio;
      } else {
        imageData.height = Math.min(img.height, maxSize);
        imageData.width = imageData.height * aspectRatio;
      }

    } else if (activeTab.value === 'local-import' && selectedFile.value && previewImage.value) {
      // 导入本地图片
      imageData = {
        id: crypto.randomUUID(),
        name: selectedFile.value.name,
        url: previewImage.value, // base64 URL
        size: selectedFile.value.size,
        type: selectedFile.value.type,
        importDate: new Date().toISOString(),
        isMaterial: false, // 标记为用户导入的图片
        // 变换属性
        x: 0,
        y: 0,
        width: 200,
        height: 200,
        rotation: 0,
        scaleX: 1,
        scaleY: 1,
        zIndex: 0,
      };

      // 获取图片真实尺寸
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = previewImage.value;
      });

      // 计算适合的初始尺寸
      const maxSize = 300;
      const aspectRatio = img.width / img.height;
      
      if (img.width > img.height) {
        imageData.width = Math.min(img.width, maxSize);
        imageData.height = imageData.width / aspectRatio;
      } else {
        imageData.height = Math.min(img.height, maxSize);
        imageData.width = imageData.height * aspectRatio;
      }
    }

    // 添加到store
    store.addImportedImage(imageData);
    
    // 自动选中新导入的图片
    store.setSelectedElement(imageData.id);

    ElMessage.success('素材导入成功');
    emit('import-success');
    handleClose();

  } catch (error) {
    console.error('导入素材失败:', error);
    ElMessage.error('导入素材失败: ' + (error.message || '未知错误'));
  } finally {
    importing.value = false;
  }
};

// 处理关闭
const handleClose = () => {
  selectedFile.value = null;
  previewImage.value = '';
  selectedMaterial.value = null;
  importing.value = false;
  activeTab.value = 'built-in';
  activeCategory.value = 'all';
  searchKeyword.value = '';
  emit('close');
};

// 重置状态当对话框关闭时
watch(() => props.visible, (newVal) => {
  if (!newVal) {
    selectedFile.value = null;
    previewImage.value = '';
    selectedMaterial.value = null;
    importing.value = false;
    activeTab.value = 'built-in';
    activeCategory.value = 'all';
    searchKeyword.value = '';
  } else {
    // 对话框打开时加载内置素材
    loadBuiltInMaterials();
  }
});

// 监听搜索关键词变化
watch(searchKeyword, (newVal) => {
  // 当有搜索关键词时，重置选中的素材
  if (newVal.trim()) {
    selectedMaterial.value = null;
  }
});

// 组件挂载时加载内置素材
onMounted(() => {
  if (props.visible) {
    loadBuiltInMaterials();
  }
});
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.popup-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0, 0, 0, 0.5);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
}

.popup-container {
  background: #fff;
  width: 75%;
  max-width: 1200px;
  border-radius: 8px;
  overflow: hidden;
  max-height: 95vh;
}

.popup-header {
  padding: 20px;
  padding-bottom: 10px;
  border-bottom: 1px solid #ebeef5;
}

.popup-header h1 {
  color: black;
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.popup-content {
  padding: 16px;
  max-height: 75vh;
  overflow: auto;
}

.popup-footer {
  padding: 16px;
  text-align: right;
  border-top: 1px solid #ebeef5;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.material-tabs {
  min-height: 500px;
}

/* 内置素材样式 */
.built-in-materials {
  padding: 20px 0;
}

.search-section {
  margin-bottom: 16px;
  display: flex;
  justify-content: center;
}

.search-input {
  max-width: 400px;
  width: 100%;
}

.category-selector {
  margin-bottom: 20px;
  display: flex;
  justify-content: center;
}

.materials-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 12px;
  margin-bottom: 20px;
  max-height: 55vh;
  overflow-y: auto;
  padding-right: 8px;
}

.material-item {
  border: 2px solid #e4e7ed;
  border-radius: 6px;
  padding: 10px;
  cursor: pointer;
  transition: all 0.3s ease;
  background: #fff;
}

.material-item:hover {
  border-color: #409eff;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.2);
}

.material-item.selected {
  border-color: #409eff;
  background-color: #f0f9ff;
}

.material-preview {
  width: 100%;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  background-color: #f8f9fa;
  border-radius: 4px;
  margin-bottom: 6px;
  overflow: hidden;
}

.material-preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.material-info {
  text-align: center;
}

.material-name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
  margin-bottom: 2px;
  line-height: 1.3;
  height: 34px; /* 足够显示两行文字 (13px * 1.3 * 2 ≈ 34px) */
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  word-wrap: break-word;
  word-break: break-word;
}

.material-category {
  font-size: 12px;
  color: #909399;
}

.material-size {
  font-size: 12px;
  color: #909399;
}

/* 本地导入样式 */
.local-import-area {
  padding: 20px 0;
}

.upload-demo {
  margin-bottom: 20px;
}

.preview-section {
  border-top: 1px solid #ebeef5;
  padding-top: 20px;
}

.preview-title {
  font-weight: 600;
  margin-bottom: 16px;
  color: #303133;
}

/* 空状态样式 */
.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #909399;
}

.empty-icon {
  font-size: 48px;
  margin-bottom: 16px;
  color: #c0c4cc;
}

.empty-state p {
  margin: 0;
  font-size: 14px;
}

@media (max-width: 768px) {
  .popup-container {
    width: 95%;
  }
  
  .materials-grid {
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: 10px;
  }
  
  .material-preview {
    height: 70px;
  }
}

/* 滚动条样式 */
.materials-grid::-webkit-scrollbar {
  width: 6px;
}

.materials-grid::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.materials-grid::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.materials-grid::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
