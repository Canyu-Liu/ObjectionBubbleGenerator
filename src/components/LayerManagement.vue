<template>
  <div class="layer-management">
    <div class="layer-header">
      <h3>图层管理</h3>
    </div>
    
    <div class="layer-list">
      <!-- 显示所有图层元素 -->
      <div 
        v-for="layer in allLayers" 
        :key="layer.id"
        class="layer-item"
        :class="{ 
          'layer-selected': layer.id === selected_element,
          'layer-text': layer.type === 'text',
          'layer-image': layer.type === 'image'
        }"
        @click="selectLayer(layer.id)"
      >
        <div class="layer-info">
          <div class="layer-icon">
            <el-icon v-if="layer.type === 'text'">
              <Document />
            </el-icon>
            <el-icon v-else-if="layer.type === 'image'">
              <Picture />
            </el-icon>
          </div>
          
          <div class="layer-content">
            <div class="layer-name">{{ layer.name }}</div>
            <div class="layer-detail">图层 {{ layer.zIndex }}</div>
          </div>
        </div>
        
        <div class="layer-actions" v-if="layer.type === 'image'">
          <el-button-group size="small">
            <el-button 
              size="small" 
              @click.stop="moveLayer(layer.id, 'top')"
              :disabled="isTopLayer(layer.id)"
              title="移到顶层"
            >
              <el-icon><Top /></el-icon>
            </el-button>
            <el-button 
              size="small" 
              @click.stop="moveLayer(layer.id, 'up')"
              :disabled="!canMoveUp(layer.id)"
              title="上移一层"
            >
              <el-icon><ArrowUp /></el-icon>
            </el-button>
            <el-button 
              size="small" 
              @click.stop="moveLayer(layer.id, 'down')"
              :disabled="!canMoveDown(layer.id)"
              title="下移一层"
            >
              <el-icon><ArrowDown /></el-icon>
            </el-button>
            <el-button 
              size="small" 
              @click.stop="moveLayer(layer.id, 'bottom')"
              :disabled="isBottomLayer(layer.id)"
              title="移到底层"
            >
              <el-icon><Bottom /></el-icon>
            </el-button>
          </el-button-group>
          
          <el-button 
            type="danger" 
            size="small" 
            @click.stop="deleteImage(layer.id)"
            title="删除图片"
          >
            <el-icon><Delete /></el-icon>
          </el-button>
        </div>
      </div>
    </div>
    
    <div v-if="allLayers.length === 0" class="empty-state">
      <p>暂无图层</p>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue';
import { Document, Picture, Top, Bottom, ArrowUp, ArrowDown, Delete } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { store } from '@/stores/index.js';

const imported_images = computed(() => store.imported_images);
const selected_element = computed(() => store.selected_element);
const bubbles_text = computed(() => store.bubbles_text);

// 计算所有图层元素
const allLayers = computed(() => {
  const layers = [];
  
  // 添加图片图层
  imported_images.value.forEach(image => {
    layers.push({
      id: image.id,
      type: 'image',
      name: image.name || '未命名图片',
      zIndex: image.zIndex || 0,
      data: image
    });
  });
  
  // 添加文字图层（如果有文字内容）
  const textContent = bubbles_text.value?.trim();
  if (textContent) {
    const textMinZIndex = store.getTextMinZIndex();
    
    layers.push({
      id: 'text',
      type: 'text',
      name: '异议文字',
      zIndex: textMinZIndex + 1, // 101 (在阴影和文字之间)
      data: null,
      isTextGroup: true
    });
  }
  
  // 按zIndex排序（从高到低，顶层在上）
  return layers.sort((a, b) => b.zIndex - a.zIndex);
});

// 选择图层
const selectLayer = (layerId: string) => {
  store.setSelectedElement(layerId);
};

// 移动图层
const moveLayer = (imageId: string, direction: 'up' | 'down' | 'top' | 'bottom') => {
  store.moveImageLayer(imageId, direction);
};

// 删除图片
const deleteImage = (imageId: string) => {
  store.removeImportedImage(imageId);
  ElMessage.success('图片已删除');
};

// 检查是否是顶层
const isTopLayer = (imageId: string) => {
  const image = imported_images.value.find(img => img.id === imageId);
  if (!image) return false;
  
  const allImageZIndexes = imported_images.value.map(img => img.zIndex || 0);
  const maxZIndex = Math.max(...allImageZIndexes);
  return image.zIndex === maxZIndex;
};

// 检查是否是底层
const isBottomLayer = (imageId: string) => {
  const image = imported_images.value.find(img => img.id === imageId);
  if (!image) return false;
  
  const allImageZIndexes = imported_images.value.map(img => img.zIndex || 0);
  const minZIndex = Math.min(...allImageZIndexes);
  return image.zIndex === minZIndex;
};

// 检查是否可以上移
const canMoveUp = (imageId: string) => {
  const image = imported_images.value.find(img => img.id === imageId);
  if (!image) return false;
  
  // 检查是否有更高层的图片
  const higherImages = imported_images.value.filter(img => 
    img.id !== imageId && (img.zIndex || 0) > (image.zIndex || 0)
  );
  
  return higherImages.length > 0;
};

// 检查是否可以下移
const canMoveDown = (imageId: string) => {
  const image = imported_images.value.find(img => img.id === imageId);
  if (!image) return false;
  
  // 检查是否有更低层的图片
  const lowerImages = imported_images.value.filter(img => 
    img.id !== imageId && (img.zIndex || 0) < (image.zIndex || 0)
  );
  
  return lowerImages.length > 0;
};
</script>

<style scoped>
.layer-management {
  width: 100%;
  background: #f8f9fa;
  border: 1px solid #e0e6ed;
  border-radius: 8px;
  overflow: hidden;
}

.layer-header {
  background: #fff;
  padding: 12px 16px;
  border-bottom: 1px solid #e0e6ed;
}

.layer-header h3 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #2c3e50;
}

.layer-list {
  max-height: 300px;
  overflow-y: auto;
}

.layer-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid #e0e6ed;
  background: #fff;
  cursor: pointer;
  transition: all 0.2s ease;
}

.layer-item:hover {
  background: #f1f3f5;
}

.layer-item.layer-selected {
  background: #e3f2fd;
  border-left: 3px solid #2196f3;
}

.layer-item.layer-text {
  background: #fff3e0;
}

.layer-item.layer-text.layer-selected {
  background: #ffe0b2;
  border-left: 3px solid #ff9800;
}

.layer-info {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.layer-icon {
  margin-right: 8px;
  color: #666;
}

.layer-content {
  flex: 1;
  min-width: 0;
}

.layer-name {
  font-size: 13px;
  font-weight: 500;
  color: #2c3e50;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.layer-detail {
  font-size: 11px;
  color: #7f8c8d;
  margin-top: 2px;
}

.layer-actions {
  display: flex;
  gap: 6px;
  align-items: center;
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #95a5a6;
}

.empty-state p {
  margin: 0;
  font-size: 14px;
}

/* 按钮组样式 */
:deep(.el-button-group .el-button) {
  padding: 4px 6px;
  border-radius: 4px;
}

:deep(.el-button-group .el-button + .el-button) {
  margin-left: 2px;
}

/* 滚动条样式 */
.layer-list::-webkit-scrollbar {
  width: 6px;
}

.layer-list::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.layer-list::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.layer-list::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
