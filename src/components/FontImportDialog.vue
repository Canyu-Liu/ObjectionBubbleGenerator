<template>
    <transition name="fade">
        <div class="popup-overlay" v-if="visible">
            <el-card class="popup-container" shadow="hover">
                <div class="popup-header">
                    <h1>导入字体</h1>
                </div>
                <div class="popup-content">
                    <div class="upload-section">
                        <el-upload
                            ref="uploadRef"
                            :auto-upload="false"
                            :show-file-list="false"
                            accept=".ttf,.otf,.woff,.woff2"
                            :on-change="handleFontSelect"
                            drag
                        >
                            <el-icon class="el-icon--upload"><upload-filled /></el-icon>
                            <div class="el-upload__text">
                                将字体文件拖到此处，或<em>点击上传</em>
                            </div>
                            <template #tip>
                                <div class="el-upload__tip">
                                    支持 .ttf, .otf, .woff, .woff2 格式的字体文件<br>
                                    文件大小限制: 50MB 以内
                                </div>
                            </template>
                        </el-upload>
                    </div>
                    
                    <div v-if="selectedFile" class="font-preview">
                        <h3>字体预览</h3>
                        <div class="preview-text" :style="previewStyle">
                            {{ previewText }}
                        </div>
                        <el-input 
                            v-model="fontName" 
                            placeholder="请输入字体名称"
                            style="margin-top: 10px;"
                        />
                        <el-input 
                            v-model="previewText" 
                            placeholder="修改预览文字"
                            style="margin-top: 10px;"
                        />
                    </div>
                    
                    <div v-if="customFonts.length > 0" class="custom-fonts-list">
                        <h3>已导入的字体</h3>
                        <div class="font-item" v-for="font in customFonts" :key="font.id">
                            <div class="font-info">
                                <span class="font-name">{{ font.name }}</span>
                                <span class="font-size" v-if="font.fileSize">
                                    {{ formatFileSize(font.fileSize) }}
                                </span>
                            </div>
                            <el-button 
                                type="danger" 
                                size="small" 
                                @click="removeFont(font.id)"
                                :icon="Delete"
                            >
                                删除
                            </el-button>
                        </div>
                    </div>
                </div>
                <div class="popup-footer">
                    <el-button @click="close">取消</el-button>
                    <el-button 
                        type="primary" 
                        @click="importFont"
                        :disabled="!selectedFile || !fontName.trim()"
                        :loading="importing"
                    >
                        导入字体
                    </el-button>
                </div>
            </el-card>
        </div>
    </transition>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { UploadFilled, Delete } from '@element-plus/icons-vue';
import { ElMessage } from 'element-plus';
import { store } from '@/stores/index.js';
import { addFontToDocument, removeFontFromDocument, isFontLoaded } from '@/utils/fontUtils.js';
import { checkFileSizeLimit, formatFileSize } from '@/utils/fontStorage.js';

// 定义 props
const props = defineProps({
    visible: {
        type: Boolean,
        default: false
    }
});

// 定义 emits
const emit = defineEmits(['close']);

// 响应式数据
const uploadRef = ref();
const selectedFile = ref(null);
const fontName = ref('');
const previewText = ref('异议！Objection！');
const importing = ref(false);
const fontDataUrl = ref('');
// 预览字体使用带时间戳的唯一家族名，避免多次选择不同字体时互相覆盖
const previewFamily = ref('');
let previewFace = null;

// 计算属性
const customFonts = computed(() => store.customFonts);

const previewStyle = computed(() => {
    if (!previewFamily.value) return {};
    return {
        fontFamily: `${previewFamily.value}, sans-serif`,
        fontSize: '24px',
        fontWeight: 'bold',
        textAlign: 'center',
        padding: '20px',
        border: '1px solid #ddd',
        borderRadius: '4px',
        backgroundColor: '#f9f9f9'
    };
});

// 处理字体文件选择
const handleFontSelect = (file) => {
    // 检查文件大小
    if (!checkFileSizeLimit(file.raw)) {
        ElMessage.error(`字体文件过大（${formatFileSize(file.raw.size)}），请选择小于 50MB 的字体文件`);
        return;
    }
    
    selectedFile.value = file;
    
    // 从文件名提取字体名称（去掉扩展名）
    const fileName = file.name;
    fontName.value = fileName.substring(0, fileName.lastIndexOf('.')) || fileName;
    
    // 读取字体文件并创建预览
    const reader = new FileReader();
    reader.onload = (e) => {
        fontDataUrl.value = e.target.result;
        loadFontForPreview();
    };
    reader.readAsDataURL(file.raw);
};

// 清理预览字体，避免残留 FontFace 累积
const cleanupPreviewFont = () => {
    if (previewFace) {
        removeFontFromDocument(previewFace.family);
        previewFace = null;
    }
    previewFamily.value = '';
};

// 加载字体用于预览
const loadFontForPreview = () => {
    if (!fontDataUrl.value) return;
    
    cleanupPreviewFont();
    
    // 创建字体面（唯一家族名）
    const family = `CustomFontPreview_${Date.now()}`;
    const fontFace = new FontFace(family, `url(${fontDataUrl.value})`);
    
    fontFace.load().then(async (loadedFont) => {
        await addFontToDocument(loadedFont);
        previewFace = loadedFont;
        previewFamily.value = family;
    }).catch((error) => {
        console.warn('字体预览加载失败:', error);
        ElMessage.warning('字体预览加载失败，但不影响导入');
    });
};

// 导入字体
const importFont = async () => {
    if (!selectedFile.value || !fontName.value.trim()) {
        ElMessage.warning('请选择字体文件并输入字体名称');
        return;
    }
    
    importing.value = true;
    
    try {
        // 检查是否已存在同名字体
        const existingFont = store.customFonts.find(font => font.name === fontName.value.trim());
        if (existingFont) {
            ElMessage.warning('已存在同名字体，请使用不同的名称');
            importing.value = false;
            return;
        }
        
        // 创建字体数据对象
        const fontData = {
            id: Date.now(), // 使用时间戳作为ID
            name: String(fontName.value.trim()),
            url: String(fontDataUrl.value),
            fontFamily: String(`CustomFont_${Date.now()}`), // 生成唯一的字体族名
            isCustom: true, // 标记为自定义字体
            fileSize: Number(selectedFile.value.raw.size), // 保存文件大小信息
            importDate: String(new Date().toISOString()) // 导入日期
        };
        
        // 添加到store（这里会使用 IndexedDB 存储）
        await store.addCustomFont(fontData);
        
        // 加载字体到文档
        const fontFace = new FontFace(fontData.fontFamily, `url(${fontData.url})`);
        await fontFace.load();
        await addFontToDocument(fontFace);
        
        ElMessage.success(`字体导入成功！文件大小: ${formatFileSize(fontData.fileSize)}`);
        
        // 重置状态
        selectedFile.value = null;
        fontName.value = '';
        fontDataUrl.value = '';
        cleanupPreviewFont();
        uploadRef.value?.clearFiles();
        
    } catch (error) {
        console.error('字体导入失败:', error);
        
        // 提供更具体的错误信息
        let errorMessage = '字体导入失败: ';
        if (error.message.includes('QuotaExceeded')) {
            errorMessage += '存储空间不足，请删除一些字体后重试，或选择更小的字体文件';
        } else if (error.message.includes('NetworkError')) {
            errorMessage += '网络错误，请检查网络连接';
        } else if (error.message.includes('NotSupportedError')) {
            errorMessage += '浏览器不支持此字体格式';
        } else {
            errorMessage += error.message || '未知错误';
        }
        
        ElMessage.error(errorMessage);
    } finally {
        importing.value = false;
    }
};

// 删除字体
const removeFont = async (fontId) => {
    try {
        const font = store.customFonts.find(f => f.id === fontId);
        if (font) {
            // 从文档中移除字体
            removeFontFromDocument(font.fontFamily);
            
            // 从存储中移除
            await store.removeCustomFontFromStorage(fontId);
            
            // 从store中移除
            await store.removeCustomFont(fontId);
            
            ElMessage.success('字体删除成功');
        }
    } catch (error) {
        console.error('删除字体失败:', error);
        ElMessage.error('删除字体失败: ' + error.message);
    }
};

// 关闭对话框
const close = () => {
    // 重置状态
    selectedFile.value = null;
    fontName.value = '';
    fontDataUrl.value = '';
    importing.value = false;
    cleanupPreviewFont();
    
    if (uploadRef.value) {
        uploadRef.value.clearFiles();
    }
    
    emit('close');
};

// 监听对话框打开，加载已保存的字体
watch(() => props.visible, async (newVal) => {
    if (newVal) {
        // 重新加载所有自定义字体到文档
        for (const font of store.customFonts) {
            try {
                // 检查字体是否已经加载
                if (!isFontLoaded(font.fontFamily)) {
                    const fontFace = new FontFace(font.fontFamily, `url(${font.url})`);
                    await fontFace.load();
                    await addFontToDocument(fontFace);
                }
            } catch (error) {
                console.warn(`字体 ${font.name} 加载失败:`, error);
            }
        }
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
}

.popup-content {
    padding: 20px;
    max-height: 60vh;
    overflow: auto;
}

.popup-footer {
    padding: 16px 20px;
    text-align: right;
    border-top: 1px solid #ebeef5;
}

.upload-section {
    margin-bottom: 20px;
}

.font-preview {
    margin: 20px 0;
    padding: 15px;
    border: 1px solid #e4e7ed;
    border-radius: 4px;
    background-color: #fafafa;
}

.font-preview h3 {
    margin: 0 0 15px 0;
    color: #333;
}

.preview-text {
    margin-bottom: 15px;
    min-height: 60px;
    display: flex;
    align-items: center;
    justify-content: center;
}

.custom-fonts-list {
    margin-top: 20px;
    padding-top: 20px;
    border-top: 1px solid #e4e7ed;
}

.custom-fonts-list h3 {
    margin: 0 0 15px 0;
    color: #333;
}

.font-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px;
    margin-bottom: 10px;
    background-color: #f9f9f9;
    border-radius: 4px;
    border: 1px solid #e4e7ed;
}

.font-info {
    display: flex;
    flex-direction: column;
    flex: 1;
}

.font-name {
    font-weight: 500;
    color: #333;
    margin-bottom: 4px;
}

.font-size {
    font-size: 12px;
    color: #909399;
}

@media (max-width: 768px) {
    .popup-container {
        width: 80%;
    }
}

/* Element Plus 上传组件样式 */
:deep(.el-upload) {
    width: 100%;
}

:deep(.el-upload-dragger) {
    border: 2px dashed #d9d9d9;
    border-radius: 6px;
    width: 100%;
    height: 180px;
    text-align: center;
    position: relative;
    background-color: #fafafa;
    transition: all 0.3s;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    cursor: pointer;
}

:deep(.el-upload-dragger:hover) {
    border-color: #409eff;
    background-color: #f5f7fa;
}

:deep(.el-upload-dragger.is-dragover) {
    border-color: #409eff;
    background-color: rgba(64, 158, 255, 0.06);
}

:deep(.el-icon--upload) {
    font-size: 67px;
    color: #c0c4cc;
    margin: 0 0 16px 0;
    line-height: 1;
}

:deep(.el-upload__text) {
    color: #606266;
    font-size: 14px;
    text-align: center;
    line-height: 1.4;
}

:deep(.el-upload__text em) {
    color: #409eff;
    font-style: normal;
}

:deep(.el-upload__tip) {
    font-size: 12px;
    color: #909399;
    margin-top: 7px;
    line-height: 1.4;
}
</style>
