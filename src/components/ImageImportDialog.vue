<template>
  <transition name="fade">
    <div class="popup-overlay" v-if="dialogVisible">
      <el-card class="popup-container" shadow="hover">
        <div class="popup-header">
          <h1>导入图片</h1>
        </div>
        <div class="popup-content">
          <div class="import-area">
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
                  支持 jpg/png/gif/bmp/webp 格式的图片文件，导入的图片仅当前会话可用，不会存入素材库。
                </div>
              </template>
            </el-upload>
            
            <div v-if="previewImage" class="preview-section">
              <div class="preview-title">预览：</div>
              <img :src="previewImage" alt="预览图片" class="preview-image" />
              <div class="image-info">
                <p>文件名：{{ selectedFile?.name }}</p>
                <p>大小：{{ formatFileSize(selectedFile?.size) }}</p>
              </div>
            </div>
          </div>
        </div>
        <div class="popup-footer">
          <el-button @click="handleClose">取消</el-button>
          <el-button
            type="primary"
            @click="handleImport"
            :disabled="!selectedFile"
            :loading="importing"
          >
            {{ importing ? '导入中...' : '导入' }}
          </el-button>
        </div>
      </el-card>
    </div>
  </transition>
</template>

<script lang="ts" setup>
import { ref, computed, watch } from 'vue';
import { UploadFilled } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { store } from '@/stores/index.js';

interface Props {
  visible: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'import-success'): void;
}>();

const dialogVisible = computed({
  get: () => props.visible,
  set: () => {
    // 不再需要 setter，因为我们直接使用 props.visible
  }
});

const uploadRef = ref();
const selectedFile = ref<File | null>(null);
const previewImage = ref<string>('');
const importing = ref(false);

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
  
  // 创建预览
  const reader = new FileReader();
  reader.onload = (e) => {
    previewImage.value = e.target?.result as string;
  };
  reader.readAsDataURL(rawFile);
};

// 处理导入
const handleImport = async () => {
  if (!selectedFile.value || !previewImage.value) {
    ElMessage.error('请先选择图片文件');
    return;
  }

  importing.value = true;

  try {
    // 创建图片数据对象
    const imageData = {
      id: `img_${store.next_image_id}_${Date.now()}`, // 使用更可靠的唯一ID
      name: selectedFile.value.name,
      url: previewImage.value, // base64 URL
      size: selectedFile.value.size,
      type: selectedFile.value.type,
      importDate: new Date().toISOString(),
      // 变换属性
      x: 0, // 相对于画布中心的位置
      y: 0,
      width: 200, // 默认宽度
      height: 200, // 默认高度
      rotation: 0, // 旋转角度
      scaleX: 1, // X轴缩放
      scaleY: 1, // Y轴缩放
      zIndex: 0, // 图层级别，将在addImportedImage中设置
    };

    // 获取图片的真实尺寸
    const img = new Image();
    img.onload = () => {
      // 计算适合的初始尺寸 (最大300px)
      const maxSize = 300;
      const aspectRatio = img.width / img.height;
      
      if (img.width > img.height) {
        imageData.width = Math.min(img.width, maxSize);
        imageData.height = imageData.width / aspectRatio;
      } else {
        imageData.height = Math.min(img.height, maxSize);
        imageData.width = imageData.height * aspectRatio;
      }

      // 添加到store
      store.addImportedImage(imageData);
      
      // 自动选中新导入的图片
      store.setSelectedElement(imageData.id);

      ElMessage.success('图片导入成功');
      emit('import-success');
      handleClose();
    };
    img.src = previewImage.value;

  } catch (error) {
    console.error('导入图片失败:', error);
    ElMessage.error('导入图片失败: ' + (error.message || '未知错误'));
  } finally {
    importing.value = false;
  }
};

// 格式化文件大小
const formatFileSize = (bytes: number | undefined): string => {
  if (!bytes) return '0 B';
  
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// 处理关闭
const handleClose = () => {
  selectedFile.value = null;
  previewImage.value = '';
  importing.value = false;
  emit('close');
};

// 重置状态当对话框关闭时
watch(() => props.visible, (newVal) => {
  if (!newVal) {
    selectedFile.value = null;
    previewImage.value = '';
    importing.value = false;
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
  width: 50%;
  border-radius: 8px;
  overflow: hidden;
  max-height: 90vh;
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
  max-height: 60vh;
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

.import-area {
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
  margin-bottom: 10px;
  color: #303133;
}

.preview-image {
  max-width: 100%;
  max-height: 200px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  display: block;
  margin: 0 auto 10px;
}

.image-info {
  font-size: 12px;
  color: #909399;
  text-align: center;
}

.image-info p {
  margin: 4px 0;
}

@media (max-width: 768px) {
  .popup-container {
    width: 80%;
  }
}
</style>
