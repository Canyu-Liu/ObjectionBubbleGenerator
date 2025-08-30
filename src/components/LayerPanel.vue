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
      <!-- 统一的图层列表，按zIndex从高到低排列 -->
      <div class="layer-group unified-layers">
        <div class="group-title">图层列表 (可调整顺序)</div>
        <div 
          v-for="element in sortedElements" 
          :key="element.id"
          class="layer-item"
          :class="{ 
            active: selected_element === element.id,
            'text-layer': element.type === 'text'
          }"
          @click="selectElement(element.id)"
        >
          <div class="layer-info">
            <!-- 图标 -->
            <el-icon v-if="element.type === 'text'" class="layer-icon text-icon">
              <EditPen />
            </el-icon>
            <img 
              v-else 
              :src="element.thumbnail" 
              alt="图层预览" 
              class="layer-thumbnail" 
            />
            
            <div class="layer-details">
              <span class="layer-name">{{ element.name }}</span>
              <span class="layer-index">图层 {{ element.zIndex }}</span>
              <span v-if="element.type === 'text'" class="layer-type">文字图层</span>
              <span v-else class="layer-type">图片图层</span>
            </div>
          </div>
          
          <div class="layer-controls">
            <el-button-group size="small">
              <el-tooltip content="移至顶层">
                <el-button 
                  size="small" 
                  :icon="Top"
                  @click.stop="moveLayer(element.id, element.type, 'top')"
                  :disabled="isTopLayer(element)"
                />
              </el-tooltip>
              
              <el-tooltip content="上移一层">
                <el-button 
                  size="small" 
                  :icon="ArrowUp"
                  @click.stop="moveLayer(element.id, element.type, 'up')"
                  :disabled="!canMoveUp(element)"
                />
              </el-tooltip>
              
              <el-tooltip content="下移一层">
                <el-button 
                  size="small" 
                  :icon="ArrowDown"
                  @click.stop="moveLayer(element.id, element.type, 'down')"
                  :disabled="!canMoveDown(element)"
                />
              </el-tooltip>
              
              <el-tooltip content="移至底层">
                <el-button 
                  size="small" 
                  :icon="Bottom"
                  @click.stop="moveLayer(element.id, element.type, 'bottom')"
                  :disabled="isBottomLayer(element)"
                />
              </el-tooltip>
            </el-button-group>
            
            <!-- 只有图片有删除按钮 -->
            <el-tooltip v-if="element.type === 'image'" content="删除图片">
              <el-button 
                type="danger" 
                size="small" 
                :icon="Delete"
                @click.stop="deleteImage(element.id)"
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

// 获取统一排序的所有元素
const sortedElements = computed(() => {
  const allElements = store.getAllElementsSortedByZIndex();
  
  // 为每个元素添加必要的显示信息
  return allElements.map(element => {
    if (element.type === 'image') {
      const imageData = imported_images.value.find(img => img.id === element.id);
      return {
        ...element,
        thumbnail: imageData?.url || '',
        name: imageData?.name || `图片 ${element.id}`
      };
    } else {
      return {
        ...element,
        thumbnail: null,
        name: '异议文字'
      };
    }
  }).reverse(); // 反转以显示高层级在上
});

// 方法
const togglePanel = () => {
  isExpanded.value = !isExpanded.value;
};

const selectElement = (elementId: string) => {
  store.setSelectedElement(elementId);
};

const moveLayer = (elementId: string, elementType: string, direction: string) => {
  console.log(`移动图层: ${elementId} (${elementType}), 方向: ${direction}`);
  
  if (elementType === 'image') {
    store.moveImageLayer(elementId, direction);
  } else if (elementType === 'text') {
    // 对于文字图层，我们需要创建一个特殊的处理方法
    store.moveTextLayer(direction);
  }
  
  ElMessage.success(`图层已${getDirectionText(direction)}`);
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
const isTopLayer = (element: any): boolean => {
  const allElements = sortedElements.value;
  return allElements.length > 0 && allElements[0].id === element.id;
};

const isBottomLayer = (element: any): boolean => {
  const allElements = sortedElements.value;
  return allElements.length > 0 && allElements[allElements.length - 1].id === element.id;
};

const canMoveUp = (element: any): boolean => {
  const allElements = sortedElements.value;
  const currentIndex = allElements.findIndex(el => el.id === element.id);
  return currentIndex > 0;
};

const canMoveDown = (element: any): boolean => {
  const allElements = sortedElements.value;
  const currentIndex = allElements.findIndex(el => el.id === element.id);
  return currentIndex < allElements.length - 1;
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

/* 文字图层的特殊样式 */
.layer-item.text-layer {
  background: #fff7e6;
}

.layer-item.text-layer:hover {
  background: #fff1dc;
}

.layer-item.text-layer.active {
  background: #fff1dc;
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

.text-icon {
  color: #e6a23c;
  font-size: 16px;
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

.layer-type {
  font-size: 10px;
  color: #67c23a;
  margin-top: 1px;
  font-weight: 500;
}

.text-layer .layer-type {
  color: #e6a23c;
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
