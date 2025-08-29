<template>
  <div class="layer-panel" v-if="hasElements">
    <div class="panel-header">
      <h4>图层管理</h4>
      <el-button 
        text 
        :icon="isExpanded ? ArrowDown : ArrowRight" 
        @click="togglePanel"
        class="toggle-btn"
      >
        {{ isExpanded ? '收起' : '展开' }}
      </el-button>
    </div>
    
    <div v-show="isExpanded" class="panel-content">
      <!-- 文字图层（固定） -->
      <div v-if="hasText" class="layer-group text-layers">
        <div class="group-title">文字图层组 (固定图层 100-102)</div>
        <div 
          class="layer-item fixed-layer"
          :class="{ active: selected_element === 'text' }"
          @click="selectElement('text')"
        >
          <div class="layer-info">
            <el-icon class="layer-icon"><EditPen /></el-icon>
            <span class="layer-name">异议文字</span>
            <span class="layer-index">阴影+描边+文字</span>
          </div>
        </div>
      </div>

      <!-- 图片图层 -->
      <div v-if="sortedImages.length > 0" class="layer-group image-layers">
        <div class="group-title">图片图层 (可调整顺序)</div>
        <div 
          v-for="image in sortedImages" 
          :key="image.id"
          class="layer-item"
          :class="{ active: selected_element === image.id }"
          @click="selectElement(image.id)"
        >
          <div class="layer-info">
            <img :src="image.url" alt="图层预览" class="layer-thumbnail" />
            <div class="layer-details">
              <span class="layer-name">{{ image.name }}</span>
              <span class="layer-index">图层 {{ image.zIndex }}</span>
              <span class="layer-position">{{ getLayerPosition(image.zIndex) }}</span>
            </div>
          </div>
          
          <div class="layer-controls">
            <el-button-group size="small">
              <el-tooltip content="移至顶层">
                <el-button 
                  size="small" 
                  :icon="Top"
                  @click.stop="moveLayer(image.id, 'top')"
                  :disabled="isTopLayer(image)"
                />
              </el-tooltip>
              
              <el-tooltip content="上移一层">
                <el-button 
                  size="small" 
                  :icon="ArrowUp"
                  @click.stop="moveLayer(image.id, 'up')"
                  :disabled="!canMoveUp(image)"
                />
              </el-tooltip>
              
              <el-tooltip content="下移一层">
                <el-button 
                  size="small" 
                  :icon="ArrowDown"
                  @click.stop="moveLayer(image.id, 'down')"
                  :disabled="!canMoveDown(image)"
                />
              </el-tooltip>
              
              <el-tooltip content="移至底层">
                <el-button 
                  size="small" 
                  :icon="Bottom"
                  @click.stop="moveLayer(image.id, 'bottom')"
                  :disabled="isBottomLayer(image)"
                />
              </el-tooltip>
            </el-button-group>
            
            <el-tooltip content="删除图片">
              <el-button 
                type="danger" 
                size="small" 
                :icon="Delete"
                @click.stop="deleteImage(image.id)"
              />
            </el-tooltip>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
import { ref, computed } from 'vue';
import { 
  ArrowUp, 
  ArrowDown, 
  ArrowRight, 
  Delete, 
  EditPen,
  Top,
  Bottom
} from '@element-plus/icons-vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { store } from '@/stores/index.js';

const isExpanded = ref(true);

// 计算属性
const imported_images = computed(() => store.imported_images);
const selected_element = computed(() => store.selected_element);
const bubbles_text = computed(() => store.bubbles_text);

const hasText = computed(() => {
  return bubbles_text.value && bubbles_text.value.trim().length > 0;
});

const hasElements = computed(() => {
  return hasText.value || imported_images.value.length > 0;
});

const sortedImages = computed(() => {
  return store.getImagesByZIndex().reverse(); // 反转以显示高层级在上
});

// 方法
const togglePanel = () => {
  isExpanded.value = !isExpanded.value;
};

const selectElement = (elementId: string) => {
  store.setSelectedElement(elementId);
};

const moveLayer = (imageId: string, direction: string) => {
  console.log(`移动图层: ${imageId}, 方向: ${direction}`);
  const image = imported_images.value.find(img => img.id === imageId);
  console.log(`当前图层: ${image?.zIndex}, 文字图层范围: 100-102`);
  
  store.moveImageLayer(imageId, direction);
  
  const updatedImage = imported_images.value.find(img => img.id === imageId);
  console.log(`移动后图层: ${updatedImage?.zIndex}`);
  
  const position = getLayerPosition(updatedImage?.zIndex || 0);
  ElMessage.success(`图层已${getDirectionText(direction)} (图层${updatedImage?.zIndex} ${position})`);
};

const getDirectionText = (direction: string): string => {
  const textMap = {
    'up': '上移',
    'down': '下移', 
    'top': '移至顶层',
    'bottom': '移至底层'
  };
  return textMap[direction] || '调整';
};

const getLayerPosition = (zIndex: number): string => {
  const textMinZIndex = store.getTextMinZIndex();
  const textMaxZIndex = store.getTextMaxZIndex();
  
  if (zIndex < textMinZIndex) {
    return '(文字下方)';
  } else if (zIndex > textMaxZIndex) {
    return '(文字上方)';
  } else {
    return '(文字层内)'; // 这种情况理论上不应该出现
  }
};

const deleteImage = async (imageId: string) => {
  try {
    await ElMessageBox.confirm(
      '确定要删除这个图片吗？此操作不可撤销。',
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning',
      }
    );
    
    store.removeImportedImage(imageId);
    ElMessage.success('图片已删除');
  } catch {
    // 用户取消删除
  }
};

// 图层移动判断
const isTopLayer = (image: any): boolean => {
  const allImageZIndexes = imported_images.value.map(img => img.zIndex || 0);
  const maxZIndex = Math.max(...allImageZIndexes);
  return image.zIndex === maxZIndex;
};

const isBottomLayer = (image: any): boolean => {
  // 检查是否是所有图片中最底层的，包括可能在文字下方的图片
  const allImageZIndexes = imported_images.value.map(img => img.zIndex || 0);
  const minZIndex = Math.min(...allImageZIndexes);
  return image.zIndex === minZIndex;
};

const canMoveUp = (image: any): boolean => {
  const higherImages = imported_images.value.filter(img => 
    img.id !== image.id && (img.zIndex || 0) > (image.zIndex || 0)
  );
  return higherImages.length > 0;
};

const canMoveDown = (image: any): boolean => {
  // 如果只有一张图片，不能下移
  if (imported_images.value.length <= 1) return false;
  
  // 检查是否有比当前图片更低的层级
  const lowerImages = imported_images.value.filter(img => 
    img.id !== image.id && (img.zIndex || 0) < (image.zIndex || 0)
  );
  
  // 如果有更低层级的图片，可以下移
  // 如果没有更低层级的图片，但当前图片在文字上方，也可以下移到文字下方
  const textMaxZIndex = store.getTextMaxZIndex();
  return lowerImages.length > 0 || (image.zIndex || 0) > textMaxZIndex;
};
</script>

<style scoped>
.layer-panel {
  margin-top: 16px;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #ebeef5;
  background: #f5f7fa;
}

.panel-header h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

.toggle-btn {
  font-size: 12px;
}

.panel-content {
  max-height: 400px;
  overflow-y: auto;
}

.layer-group {
  border-bottom: 1px solid #f0f0f0;
}

.layer-group:last-child {
  border-bottom: none;
}

.group-title {
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 600;
  color: #909399;
  background: #fafafa;
  border-bottom: 1px solid #f0f0f0;
}

.layer-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
}

.layer-item:hover {
  background: #f5f7fa;
}

.layer-item.active {
  background: #e1f3d8;
  border-left: 4px solid #67c23a;
}

.fixed-layer {
  opacity: 0.8;
  pointer-events: auto;
}

.fixed-layer:hover {
  background: #fff7e6 !important;
}

.text-layers .layer-item.active {
  background: #fff7e6;
  border-left: 4px solid #e6a23c;
}

.layer-info {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
}

.layer-icon {
  margin-right: 8px;
  color: #909399;
}

.layer-thumbnail {
  width: 32px;
  height: 32px;
  object-fit: cover;
  border-radius: 4px;
  margin-right: 8px;
  border: 1px solid #dcdfe6;
}

.layer-details {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.layer-name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 120px;
}

.layer-index {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}

.layer-position {
  font-size: 10px;
  color: #f56c6c;
  margin-top: 1px;
  font-weight: 500;
}

.layer-controls {
  display: flex;
  gap: 8px;
  margin-left: 8px;
}

.layer-controls .el-button {
  padding: 4px 6px;
}

.panel-content::-webkit-scrollbar {
  width: 6px;
}

.panel-content::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.panel-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
