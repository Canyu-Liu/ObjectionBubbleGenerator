<template>
    <div class="image-editor">
        <div class="canvas-container">
            <div class="canvas-wrapper">
                <canvas ref="bubbleCanvas" class="bubble-canvas"></canvas>
                <canvas ref="shadowCanvas" class="shadow-canvas"></canvas>
                <canvas ref="textCanvas" class="text-canvas"></canvas>
                <canvas ref="imageCanvas" class="image-canvas"></canvas>
                <canvas ref="interactionCanvas" class="interaction-canvas" 
                        @mousedown="handleMouseDown"
                        @mousemove="handleMouseMove"
                        @mouseup="handleMouseUp"
                        @mouseleave="handleMouseUp"></canvas>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import { ref, onMounted, watch, computed } from 'vue';
import { store } from '@/stores/index.js';
import '@/assets/AlimamaDongFangDaKai-font.css'; // 导入阿里妈妈东方大楷分片字体CSS
import '@/assets/ZitijiaAiZaoZiJianKe-font.css'; // 导入新字体的分片CSS
import '@/assets/AlimamaDaoLiTi-font.css'; // 阿里妈妈刀隶体

// 声明要触发的事件
const emit = defineEmits<{
  (e: 'export-complete'): void;
}>();

const bubbleCanvas = ref<HTMLCanvasElement | null>(null);
const shadowCanvas = ref<HTMLCanvasElement | null>(null);
const textCanvas = ref<HTMLCanvasElement | null>(null);
const imageCanvas = ref<HTMLCanvasElement | null>(null);
const interactionCanvas = ref<HTMLCanvasElement | null>(null);

const bubbles_text = computed(() => store.bubbles_text);
const bubblesfontstyle = computed(() => store.bubblesfontstyle);
const bubbles_text_color = computed(() => store.bubbles_text_color);
const bubbles_style = computed(() => store.bubbles_style);
const text_positionx = computed(() => store.text_positionx);
const text_positiony = computed(() => store.text_positiony);
const shadow_positionx = computed(() => store.shadow_positionx);
const shadow_positiony = computed(() => store.shadow_positiony);
const font_size = computed(() => store.font_size);
const bubbles_shadow_color = computed(() => store.bubbles_shadow_color);
const shadow_switch = computed(() => store.shadow_switch);
const letter_spacing = computed(() => store.letter_spacing);
const line_spacing = computed(() => store.line_spacing);

// 引入描边开关和描边大小
const stroke_switch = computed(() => store.stroke_switch);
const stroke_size = computed(() => store.stroke_size);
const text_rotation = computed(() => store.text_rotation);

// 图片相关的响应式数据
const imported_images = computed(() => store.imported_images);
const selected_element = computed(() => store.selected_element);
const text_zIndex = computed(() => store.text_zIndex);

// 交互状态管理
interface TransformHandle {
    type: 'move' | 'resize' | 'rotate';
    corner: 'tl' | 'tr' | 'bl' | 'br' | 'center' | 'rotate';
    x: number;
    y: number;
    size: number;
}

interface ElementBounds {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    elementType: 'text' | 'image';
    elementId: string;
}

const isInteracting = ref(false);
const currentHandle = ref<TransformHandle | null>(null);
const lastMousePos = ref({ x: 0, y: 0 });
const currentElementBounds = ref<ElementBounds | null>(null);
const showTransformBox = ref(false);

// 更新Canvas图层的CSS z-index以反映正确的显示顺序
const updateCanvasZIndex = () => {
    if (!shadowCanvas.value || !textCanvas.value || !imageCanvas.value || !interactionCanvas.value) return;

    // 获取统一排序的图层
    const allElements = store.getAllElementsSortedByZIndex();
    
    // 重置所有Canvas的z-index
    shadowCanvas.value.style.zIndex = '';
    textCanvas.value.style.zIndex = '';
    imageCanvas.value.style.zIndex = '';
    
    // 基础z-index，确保在bubble之上，interaction之下
    let baseZIndex = 1;
    let maxZIndex = baseZIndex;
    
    // 遍历所有元素，设置对应Canvas的z-index
    allElements.forEach((element, index) => {
        const zIndex = baseZIndex + index * 10; // 使用10的倍数，为文字组合留出空间
        
        if (element.type === 'text') {
            // 文字相关的Canvas作为一个整体
            // 阴影层在最底层，文字层在最顶层
            if (shadow_switch.value) {
                shadowCanvas.value.style.zIndex = zIndex.toString(); // 阴影层
            }
            textCanvas.value.style.zIndex = (zIndex + 1).toString(); // 文字层在阴影之上
            maxZIndex = Math.max(maxZIndex, zIndex + 1);
        } else if (element.type === 'image') {
            // 图片Canvas
            imageCanvas.value.style.zIndex = zIndex.toString();
            maxZIndex = Math.max(maxZIndex, zIndex);
        }
    });
    
    // 确保交互画布始终在最顶层
    interactionCanvas.value.style.zIndex = (maxZIndex + 10).toString();
};

// 获取文字边界框
const getTextBounds = (): ElementBounds => {
    if (!textCanvas.value) return { x: 0, y: 0, width: 0, height: 0, elementType: 'text', elementId: 'text' };
    
    const canvas = textCanvas.value;
    const text = bubbles_text.value || '';
    const lines = text.split('\n');
    
    // 创建临时canvas来测量文字尺寸
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    if (!tempCtx) return { x: 0, y: 0, width: 0, height: 0, elementType: 'text', elementId: 'text' };
    
    const fontFamily = getCurrentFontFamily();
    tempCtx.font = `bold ${font_size.value}px '${fontFamily}', sans-serif`;
    
    let maxWidth = 0;
    lines.forEach(line => {
        if (letter_spacing.value !== 0) {
            const totalTextWidth = getTotalTextWidth(tempCtx, line, letter_spacing.value * 10);
            maxWidth = Math.max(maxWidth, totalTextWidth);
        } else {
            maxWidth = Math.max(maxWidth, tempCtx.measureText(line).width);
        }
    });
    
    const totalHeight = lines.length * font_size.value * line_spacing.value;
    const centerX = canvas.width / 2 + (text_positionx.value * 10 || 0);
    const centerY = canvas.height / 2 + (text_positiony.value * 10 || 0);
    
    return {
        x: centerX - maxWidth / 2,
        y: centerY - totalHeight / 2,
        width: maxWidth,
        height: totalHeight,
        rotation: text_rotation.value,
        elementType: 'text',
        elementId: 'text'
    };
};

// 获取图片边界框
const getImageBounds = (imageId: string): ElementBounds | null => {
    const image = imported_images.value.find(img => img.id === imageId);
    if (!image || !imageCanvas.value) return null;
    
    const canvas = imageCanvas.value;
    const centerX = canvas.width / 2 + (image.x || 0);
    const centerY = canvas.height / 2 + (image.y || 0);
    
    return {
        x: centerX - (image.width * image.scaleX) / 2,
        y: centerY - (image.height * image.scaleY) / 2,
        width: image.width * image.scaleX,
        height: image.height * image.scaleY,
        rotation: image.rotation || 0,
        elementType: 'image',
        elementId: imageId
    };
};

// 获取当前选中元素的边界框
const getCurrentElementBounds = (): ElementBounds | null => {
    if (!selected_element.value) return null;
    
    if (selected_element.value === 'text') {
        const text = bubbles_text.value?.trim();
        if (!text) return null;
        return getTextBounds();
    } else {
        return getImageBounds(selected_element.value);
    }
};

// 绘制变换控制框
const drawTransformBox = () => {
    if (!interactionCanvas.value || !showTransformBox.value) return;
    
    const canvas = interactionCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const bounds = getCurrentElementBounds();
    if (!bounds) return;
    
    currentElementBounds.value = bounds;
    
    // 计算旋转中心
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    
    // 保存当前的变换状态
    ctx.save();
    
    // 应用旋转变换
    ctx.translate(centerX, centerY);
    ctx.rotate((bounds.rotation || 0) * (Math.PI / 180));
    ctx.translate(-centerX, -centerY);
    
    // 设置样式
    ctx.strokeStyle = '#007acc';
    ctx.fillStyle = '#007acc';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    
    // 绘制边界框（带白色背景描边提高可见性）
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.setLineDash([]);
    ctx.strokeRect(bounds.x - 10, bounds.y - 10, bounds.width + 20, bounds.height + 20);
    
    ctx.strokeStyle = '#007acc';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.strokeRect(bounds.x - 10, bounds.y - 10, bounds.width + 20, bounds.height + 20);
    
    // 绘制控制点
    const handleSize = 8;
    const handles = [
        // 四个角的缩放控制点
        { type: 'resize', corner: 'tl', x: bounds.x - 10, y: bounds.y - 10 },
        { type: 'resize', corner: 'tr', x: bounds.x + bounds.width + 10, y: bounds.y - 10 },
        { type: 'resize', corner: 'br', x: bounds.x + bounds.width + 10, y: bounds.y + bounds.height + 10 },
        { type: 'resize', corner: 'bl', x: bounds.x - 10, y: bounds.y + bounds.height + 10 },
        // 旋转控制点
        { type: 'rotate', corner: 'rotate', x: bounds.x + bounds.width / 2, y: bounds.y - 30 }
    ];
    
    ctx.setLineDash([]);
    handles.forEach(handle => {
        if (handle.type === 'resize') {
            // 绘制白色边框的蓝色方块
            ctx.fillStyle = '#007acc';
            ctx.fillRect(handle.x - handleSize / 2, handle.y - handleSize / 2, handleSize, handleSize);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.strokeRect(handle.x - handleSize / 2, handle.y - handleSize / 2, handleSize, handleSize);
        } else if (handle.type === 'rotate') {
            // 绘制旋转控制点到中心的连线
            ctx.beginPath();
            ctx.strokeStyle = '#007acc';
            ctx.lineWidth = 1;
            ctx.setLineDash([2, 2]);
            ctx.moveTo(handle.x, handle.y);
            ctx.lineTo(centerX, centerY);
            ctx.stroke();
            ctx.setLineDash([]);
            
            // 绘制旋转箭头图标
            const arrowSize = 22;
            ctx.fillStyle = '#007acc';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            
            // 绘制圆形背景
            ctx.beginPath();
            ctx.arc(handle.x, handle.y, arrowSize, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            
            // 绘制旋转箭头 - 完整的圆形箭头
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.5;
            ctx.lineCap = 'round';
            
            // 绘制几乎完整的圆弧，留出箭头位置
            ctx.beginPath();
            ctx.arc(handle.x, handle.y, arrowSize * 0.6, Math.PI * 0.2, Math.PI * 1.8);
            ctx.stroke();
            
            // 绘制箭头头部
            const arrowAngle = Math.PI * 1.8;
            const arrowHeadX = handle.x + Math.cos(arrowAngle) * arrowSize * 0.6;
            const arrowHeadY = handle.y + Math.sin(arrowAngle) * arrowSize * 0.6;
            
            // 计算箭头方向（切线方向）
            const tangentAngle = arrowAngle + Math.PI / 2;
            const arrowHeadLength = 5;
            
            ctx.beginPath();
            // 右侧箭头线
            ctx.moveTo(arrowHeadX, arrowHeadY);
            ctx.lineTo(
                arrowHeadX - Math.cos(tangentAngle + 0.5) * arrowHeadLength,
                arrowHeadY - Math.sin(tangentAngle + 0.5) * arrowHeadLength
            );
            // 左侧箭头线
            ctx.moveTo(arrowHeadX, arrowHeadY);
            ctx.lineTo(
                arrowHeadX - Math.cos(tangentAngle - 0.5) * arrowHeadLength,
                arrowHeadY - Math.sin(tangentAngle - 0.5) * arrowHeadLength
            );
            ctx.stroke();
        }
    });
    
    // 恢复变换状态
    ctx.restore();
};

// 获取鼠标相对于canvas的位置
const getMousePos = (event: MouseEvent) => {
    if (!interactionCanvas.value) return { x: 0, y: 0 };
    
    const rect = interactionCanvas.value.getBoundingClientRect();
    const scaleX = interactionCanvas.value.width / rect.width;
    const scaleY = interactionCanvas.value.height / rect.height;
    
    return {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY
    };
};

// 旋转点的辅助函数
const rotatePoint = (x: number, y: number, centerX: number, centerY: number, angle: number) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const dx = x - centerX;
    const dy = y - centerY;
    return {
        x: centerX + dx * cos - dy * sin,
        y: centerY + dx * sin + dy * cos
    };
};

// 检测鼠标是否在控制点上
const getHandleAtPos = (mousePos: { x: number, y: number }): TransformHandle | null => {
    const bounds = currentElementBounds.value;
    if (!bounds) return null;
    
    const handleSize = 8;
    const centerX = bounds.x + bounds.width / 2;
    const centerY = bounds.y + bounds.height / 2;
    const rotationAngle = (bounds.rotation || 0) * (Math.PI / 180);
    
    const handles = [
        { type: 'resize' as const, corner: 'tl' as const, x: bounds.x - 10, y: bounds.y - 10, size: handleSize },
        { type: 'resize' as const, corner: 'tr' as const, x: bounds.x + bounds.width + 10, y: bounds.y - 10, size: handleSize },
        { type: 'resize' as const, corner: 'br' as const, x: bounds.x + bounds.width + 10, y: bounds.y + bounds.height + 10, size: handleSize },
        { type: 'resize' as const, corner: 'bl' as const, x: bounds.x - 10, y: bounds.y + bounds.height + 10, size: handleSize },
        { type: 'rotate' as const, corner: 'rotate' as const, x: bounds.x + bounds.width / 2, y: bounds.y - 30, size: handleSize }
    ];
    
    // 检测旋转后的控制点
    for (const handle of handles) {
        const rotatedHandle = rotatePoint(handle.x, handle.y, centerX, centerY, rotationAngle);
        const distance = Math.sqrt(
            Math.pow(mousePos.x - rotatedHandle.x, 2) + Math.pow(mousePos.y - rotatedHandle.y, 2)
        );
        if (distance <= handle.size) {
            return handle;
        }
    }
    
    // 检查是否在元素区域内（用于移动）
    const inverseRotatedMouse = rotatePoint(mousePos.x, mousePos.y, centerX, centerY, -rotationAngle);
    
    if (inverseRotatedMouse.x >= bounds.x - 10 && inverseRotatedMouse.x <= bounds.x + bounds.width + 10 &&
        inverseRotatedMouse.y >= bounds.y - 10 && inverseRotatedMouse.y <= bounds.y + bounds.height + 10) {
        return { type: 'move', corner: 'center', x: mousePos.x, y: mousePos.y, size: 0 };
    }
    
    return null;
};

// 检测鼠标点击的元素
const getElementAtPos = (mousePos: { x: number, y: number }): string | null => {
    // 检查图片
    for (const image of imported_images.value) {
        const bounds = getImageBounds(image.id);
        if (!bounds) continue;
        
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        const rotationAngle = (bounds.rotation || 0) * (Math.PI / 180);
        
        // 将鼠标位置逆向旋转
        const inverseRotatedMouse = rotatePoint(mousePos.x, mousePos.y, centerX, centerY, -rotationAngle);
        
        if (inverseRotatedMouse.x >= bounds.x && inverseRotatedMouse.x <= bounds.x + bounds.width &&
            inverseRotatedMouse.y >= bounds.y && inverseRotatedMouse.y <= bounds.y + bounds.height) {
            return image.id;
        }
    }
    
    // 检查文字
    const text = bubbles_text.value?.trim();
    if (text) {
        const bounds = getTextBounds();
        const centerX = bounds.x + bounds.width / 2;
        const centerY = bounds.y + bounds.height / 2;
        const rotationAngle = (bounds.rotation || 0) * (Math.PI / 180);
        
        const inverseRotatedMouse = rotatePoint(mousePos.x, mousePos.y, centerX, centerY, -rotationAngle);
        
        if (inverseRotatedMouse.x >= bounds.x && inverseRotatedMouse.x <= bounds.x + bounds.width &&
            inverseRotatedMouse.y >= bounds.y && inverseRotatedMouse.y <= bounds.y + bounds.height) {
            return 'text';
        }
    }
    
    return null;
};

// 鼠标事件处理
const handleMouseDown = (event: MouseEvent) => {
    const mousePos = getMousePos(event);
    
    // 如果当前有选中的元素，先检查控制点
    if (selected_element.value) {
        const handle = getHandleAtPos(mousePos);
        if (handle) {
            isInteracting.value = true;
            currentHandle.value = handle;
            lastMousePos.value = mousePos;
            
            // 设置鼠标样式
            if (interactionCanvas.value) {
                if (handle.type === 'move') {
                    interactionCanvas.value.style.cursor = 'move';
                } else if (handle.type === 'resize') {
                    // 根据角设置不同的缩放光标
                    switch (handle.corner) {
                        case 'tl':
                        case 'br':
                            interactionCanvas.value.style.cursor = 'nw-resize';
                            break;
                        case 'tr':
                        case 'bl':
                            interactionCanvas.value.style.cursor = 'ne-resize';
                            break;
                    }
                } else if (handle.type === 'rotate') {
                    interactionCanvas.value.style.cursor = 'crosshair';
                }
            }
            return;
        }
    }
    
    // 检查是否点击了其他元素
    const clickedElement = getElementAtPos(mousePos);
    if (clickedElement) {
        store.setSelectedElement(clickedElement);
        showTransformBox.value = true;
        drawTransformBox();
    } else {
        // 点击空白区域，取消选择
        store.setSelectedElement(null);
        showTransformBox.value = false;
        drawTransformBox();
    }
};

const handleMouseMove = (event: MouseEvent) => {
    const mousePos = getMousePos(event);
    
    if (isInteracting.value && currentHandle.value && currentElementBounds.value) {
        const deltaX = mousePos.x - lastMousePos.value.x;
        const deltaY = mousePos.y - lastMousePos.value.y;
        const bounds = currentElementBounds.value;
        
        if (currentHandle.value.type === 'move') {
            // 移动元素
            if (bounds.elementType === 'text') {
                store.text_positionx += deltaX / 10;
                store.text_positiony += deltaY / 10;
            } else {
                const image = imported_images.value.find(img => img.id === bounds.elementId);
                if (image) {
                    store.updateImageTransform(image.id, {
                        x: (image.x || 0) + deltaX,
                        y: (image.y || 0) + deltaY
                    });
                }
            }
        } else if (currentHandle.value.type === 'resize') {
            // 缩放元素 - 基于到中心点的距离变化
            const centerX = bounds.x + bounds.width / 2;
            const centerY = bounds.y + bounds.height / 2;
            
            // 计算之前和当前鼠标位置到中心的距离
            const lastDistance = Math.sqrt(
                Math.pow(lastMousePos.value.x - centerX, 2) + 
                Math.pow(lastMousePos.value.y - centerY, 2)
            );
            const currentDistance = Math.sqrt(
                Math.pow(mousePos.x - centerX, 2) + 
                Math.pow(mousePos.y - centerY, 2)
            );
            
            // 计算缩放比例：距离增加表示放大，距离减少表示缩小
            if (lastDistance > 0) {
                const scaleFactor = currentDistance / lastDistance;
                
                if (bounds.elementType === 'text') {
                    const newSize = Math.max(10, Math.min(1000, font_size.value * scaleFactor));
                    store.font_size = newSize;
                } else {
                    const image = imported_images.value.find(img => img.id === bounds.elementId);
                    if (image) {
                        const newScaleX = Math.max(0.1, Math.min(5, image.scaleX * scaleFactor));
                        const newScaleY = Math.max(0.1, Math.min(5, image.scaleY * scaleFactor));
                        store.updateImageTransform(image.id, {
                            scaleX: newScaleX,
                            scaleY: newScaleY
                        });
                    }
                }
            }
        } else if (currentHandle.value.type === 'rotate') {
            // 旋转元素
            const centerX = bounds.x + bounds.width / 2;
            const centerY = bounds.y + bounds.height / 2;
            
            const angle1 = Math.atan2(lastMousePos.value.y - centerY, lastMousePos.value.x - centerX);
            const angle2 = Math.atan2(mousePos.y - centerY, mousePos.x - centerX);
            let deltaAngle = (angle2 - angle1) * (180 / Math.PI);
            
            // 处理角度跨越-180/180边界的情况
            if (deltaAngle > 180) {
                deltaAngle -= 360;
            } else if (deltaAngle < -180) {
                deltaAngle += 360;
            }
            
            if (bounds.elementType === 'text') {
                // 累加角度变化，不限制范围，让computed setter处理范围限制
                let newRotation = store.text_rotation + deltaAngle;
                
                // 将角度标准化到-180到180范围内
                while (newRotation > 180) {
                    newRotation -= 360;
                }
                while (newRotation < -180) {
                    newRotation += 360;
                }
                
                store.text_rotation = newRotation;
            } else {
                const image = imported_images.value.find(img => img.id === bounds.elementId);
                if (image) {
                    let newRotation = (image.rotation || 0) + deltaAngle;
                    
                    // 将角度标准化到-180到180范围内
                    while (newRotation > 180) {
                        newRotation -= 360;
                    }
                    while (newRotation < -180) {
                        newRotation += 360;
                    }
                    
                    store.updateImageTransform(image.id, {
                        rotation: newRotation
                    });
                }
            }
        }
        
        lastMousePos.value = mousePos;
        drawTransformBox();
    } else {
        // 更新鼠标样式
        const handle = getHandleAtPos(mousePos);
        if (interactionCanvas.value) {
            if (handle) {
                if (handle.type === 'move') {
                    interactionCanvas.value.style.cursor = 'move';
                } else if (handle.type === 'resize') {
                    // 根据角设置不同的缩放光标
                    switch (handle.corner) {
                        case 'tl':
                        case 'br':
                            interactionCanvas.value.style.cursor = 'nw-resize';
                            break;
                        case 'tr':
                        case 'bl':
                            interactionCanvas.value.style.cursor = 'ne-resize';
                            break;
                    }
                } else if (handle.type === 'rotate') {
                    interactionCanvas.value.style.cursor = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\'/%3E%3Cpath d=\'m21 3-3 5h5\'/%3E%3C/svg%3E") 12 12, auto';
                }
            } else {
                interactionCanvas.value.style.cursor = 'default';
            }
        }
    }
};

const handleMouseUp = () => {
    isInteracting.value = false;
    currentHandle.value = null;
    if (interactionCanvas.value) {
        interactionCanvas.value.style.cursor = 'default';
    }
};

// 获取当前字体的字体系列名
const getCurrentFontFamily = () => {
    // 如果bubblesfontstyle直接是字体系列名，直接返回
    if (typeof bubblesfontstyle.value === 'string' && !bubblesfontstyle.value.includes('/')) {
        return bubblesfontstyle.value;
    }
    
    // 从所有字体（内置+自定义）中查找当前选中的字体
    const allFonts = store.getAllFonts();
    const currentFont = allFonts.find(font => font.url === bubblesfontstyle.value);
    return currentFont?.fontFamily || 'AlimamaDongFangDaKai'; // 默认使用阿里妈妈东方大楷
};

// 绘制防抖管理
let redrawTimer: ReturnType<typeof setTimeout> | null = null;

// 防抖重绘函数 
const debounceRedraw = () => {
    if (redrawTimer) {
        clearTimeout(redrawTimer);
    }
    redrawTimer = setTimeout(async () => {
        try {
            // 如果没有文字内容，清空文字相关画布
            const text = bubbles_text.value?.trim();
            if (!text) {
                if (textCanvas.value) {
                    const ctx = textCanvas.value.getContext('2d');
                    if (ctx) {
                        ctx.clearRect(0, 0, textCanvas.value.width, textCanvas.value.height);
                    }
                }
                if (shadowCanvas.value) {
                    const ctx = shadowCanvas.value.getContext('2d');
                    if (ctx) {
                        ctx.clearRect(0, 0, shadowCanvas.value.width, shadowCanvas.value.height);
                    }
                }
            } else {
                // 在绘制前尝试确保当前字体对要绘制的文本已加载（对分片字体有效）
                const fontFamily = getCurrentFontFamily();
                await ensureFontLoadedForText(fontFamily, text);

                // 执行文字绘制
                await drawTextCanvas();
                await drawShadowCanvas();
            }
            
            // 绘制图片
            drawImageCanvas();
            
            // 更新Canvas图层的z-index
            updateCanvasZIndex();
            
            // 重新绘制变换框
            drawTransformBox();
        } catch (error) {
            console.warn('绘制时出错:', error);
        } finally {
            redrawTimer = null;
        }
    }, 150); // 增加防抖时间到150ms
};

// 确保指定字体已为要绘制的文本加载完毕（用于分片字体按需加载后触发重绘）
const ensureFontLoadedForText = async (fontFamily: string, text: string) => {
    if (!text || !fontFamily) return;
    try {
        // 如果支持 FontFaceSet API，尝试加载包含当前文本的字体片段
        if (document.fonts && typeof document.fonts.load === 'function') {
            // load 的第二个参数可传要测试的字符/字符串，以便按需加载对应的分片
            const size = Math.max(16, Math.floor(font_size.value));
            const loadPromise = document.fonts.load(`bold ${size}px "${fontFamily}"`, text);
            // 设置一个短超时（800ms）以避免阻塞渲染
            await Promise.race([loadPromise, new Promise(resolve => setTimeout(resolve, 800))]);
        }
    } catch (e) {
        // 忽略字体加载错误，继续绘制（会使用回退字体）
        // console.warn('字体加载等待失败:', e);
    }
};

const drawBubbleCanvas = () => {
    if (!bubbleCanvas.value) return;

    const canvas = bubbleCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (bubbles_style.value) {
        const bgImg = new Image();
        bgImg.onload = () => {
            canvas.width = bgImg.width;
            canvas.height = bgImg.height;
            canvas.style.width = '100%';
            canvas.style.height = 'auto';
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(bgImg, 0, 0);

            // 同步所有画布的尺寸
            if (shadowCanvas.value) {
                shadowCanvas.value.width = canvas.width;
                shadowCanvas.value.height = canvas.height;
                shadowCanvas.value.style.width = '100%';
                shadowCanvas.value.style.height = 'auto';
                drawShadowCanvas();
            }
            if (textCanvas.value) {
                textCanvas.value.width = canvas.width;
                textCanvas.value.height = canvas.height;
                textCanvas.value.style.width = '100%';
                textCanvas.value.style.height = 'auto';
                drawTextCanvas();
            }
            if (imageCanvas.value) {
                imageCanvas.value.width = canvas.width;
                imageCanvas.value.height = canvas.height;
                imageCanvas.value.style.width = '100%';
                imageCanvas.value.style.height = 'auto';
                drawImageCanvas();
            }
            if (interactionCanvas.value) {
                interactionCanvas.value.width = canvas.width;
                interactionCanvas.value.height = canvas.height;
                interactionCanvas.value.style.width = '100%';
                interactionCanvas.value.style.height = 'auto';
                drawTransformBox();
            }
            
            // 更新Canvas图层的z-index
            updateCanvasZIndex();
        };
        bgImg.src = bubbles_style.value;
    }
};

const drawTextWithSpacing = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  letterSpacing: number
) => {
  const characters = text.split('');
  
  let currentX = x;

  characters.forEach((char) => {
    ctx.fillText(char, currentX, y);
    currentX += ctx.measureText(char).width + letterSpacing;
  });
};

// 辅助函数：计算总文本宽度
const getTotalTextWidth = (ctx, text, letterSpacing) => {
  const characters = text.split('');
  return characters.reduce(
    (acc, char) => acc + ctx.measureText(char).width + letterSpacing,
    -letterSpacing // 最后一个字符不需要额外的字间距
  );
};

const drawStrokeTextWithSpacing = (
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    letterSpacing: number
) => {
    const characters = text.split('');
    let currentX = x;

    characters.forEach((char) => {
        ctx.strokeText(char, currentX, y);
        currentX += ctx.measureText(char).width + letterSpacing;
    });
};

// 绘制图片画布
const drawImageCanvas = () => {
    if (!imageCanvas.value) return;

    const canvas = imageCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 按图层顺序绘制所有导入的图片
    const sortedImages = store.getImagesByZIndex();
    
    sortedImages.forEach(imageData => {
        if (!imageData.url) return;

        const img = new Image();
        img.onload = () => {
            ctx.save();

            // 计算图片在画布上的位置
            const centerX = canvas.width / 2 + (imageData.x || 0);
            const centerY = canvas.height / 2 + (imageData.y || 0);
            const width = imageData.width * (imageData.scaleX || 1);
            const height = imageData.height * (imageData.scaleY || 1);

            // 应用变换
            ctx.translate(centerX, centerY);
            ctx.rotate((imageData.rotation || 0) * (Math.PI / 180));
            ctx.translate(-centerX, -centerY);

            // 绘制图片
            ctx.drawImage(
                img,
                centerX - width / 2,
                centerY - height / 2,
                width,
                height
            );

            ctx.restore();
        };
        img.src = imageData.url;
    });
};

const drawShadowCanvas = () => {
    if (!shadowCanvas.value) return Promise.resolve();

    const canvas = shadowCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve();

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // 如果阴影开关关闭，直接返回
    if (!shadow_switch.value) return Promise.resolve();

    const fontFamily = getCurrentFontFamily();
    const text = bubbles_text.value || '';
    
    // 对于分片字体，直接绘制，不需要等待检查
    ctx.font = `bold ${font_size.value}px '${fontFamily}', sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = letter_spacing.value !== 0 ? 'left' : 'center';
    ctx.lineJoin = 'round'; // 改善描边效果

    const lines = text.split('\n');
    const totalHeight = lines.length * font_size.value * line_spacing.value;
    const baseX = canvas.width / 2 + (text_positionx.value * 10 || 0);
    const baseY = (canvas.height / 2) - (totalHeight / 2) + (font_size.value * line_spacing.value) / 2 + (text_positiony.value * 10 || 0);
    
    // 应用旋转变换
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(text_rotation.value * (Math.PI / 180));
    ctx.translate(-baseX, -baseY);

    // 定义多个阴影层次
    const shadowLayers = [
        { offsetX: shadow_positionx.value, offsetY: shadow_positiony.value, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 1.5, offsetY: shadow_positiony.value * 1.5, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 2, offsetY: shadow_positiony.value * 2, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 2.5, offsetY: shadow_positiony.value * 2.5, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 3, offsetY: shadow_positiony.value * 3, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 3.5, offsetY: shadow_positiony.value * 3.5, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 4, offsetY: shadow_positiony.value * 4, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 4.5, offsetY: shadow_positiony.value * 4.5, color: bubbles_shadow_color.value },
        { offsetX: shadow_positionx.value * 5, offsetY: shadow_positiony.value * 5, color: bubbles_shadow_color.value },
        // 可根据需要添加更多阴影层次
    ];

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const y = baseY + i * font_size.value * line_spacing.value;

        shadowLayers.forEach(layer => {
            // 绘制描边文字
            if (stroke_switch.value) {
                ctx.lineWidth = stroke_size.value * 3;
                ctx.strokeStyle = bubbles_shadow_color.value; // 描边颜色保持不变

                ctx.fillStyle = layer.color;

                if (letter_spacing.value !== 0) {
                    const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * 10);
                    const x = baseX + layer.offsetX - totalTextWidth / 2;
                    drawStrokeTextWithSpacing(ctx, line, x, y + layer.offsetY, letter_spacing.value * 10);
                } else {
                    const x = baseX + layer.offsetX;
                    ctx.strokeText(line, x, y + layer.offsetY);
                }
            }

            // 绘制填充文字
            ctx.fillStyle = layer.color;
            if (letter_spacing.value !== 0) {
                const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * 10);
                const x = baseX + layer.offsetX - totalTextWidth / 2;
                drawTextWithSpacing(ctx, line, x, y + layer.offsetY, letter_spacing.value * 10);
            } else {
                const x = baseX + layer.offsetX;
                ctx.fillText(line, x, y + layer.offsetY);
            }
        });
    }

    // 恢复画布状态
    ctx.restore();
    return Promise.resolve();
};

const drawTextCanvas = () => {
    if (!textCanvas.value) return Promise.resolve();

    const canvas = textCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return Promise.resolve();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const fontFamily = getCurrentFontFamily();
    const text = bubbles_text.value || '';
    
    // 对于分片字体，直接绘制，不需要等待检查
    ctx.font = `bold ${font_size.value}px '${fontFamily}', sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = letter_spacing.value !== 0 ? 'left' : 'center';
    ctx.lineJoin = 'round'; // 改善描边效果

    const lines = text.split('\n');
    const totalHeight = lines.length * font_size.value * line_spacing.value;
    const baseX = canvas.width / 2 + (text_positionx.value * 10 || 0);
    const baseY = (canvas.height / 2) - (totalHeight / 2) + (font_size.value * line_spacing.value) / 2  + (text_positiony.value * 10 || 0);

    // 应用旋转变换
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(text_rotation.value * (Math.PI / 180));
    ctx.translate(-baseX, -baseY);

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const y = baseY + i * font_size.value * line_spacing.value;

        // 绘制描边文字
        if (stroke_switch.value) {
            ctx.lineWidth = stroke_size.value;
            ctx.strokeStyle = bubbles_shadow_color.value; // 描边颜色保持不变

            if (letter_spacing.value !== 0) {
                const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * 10);
                const x = baseX - totalTextWidth / 2;
                drawStrokeTextWithSpacing(ctx, line, x, y, letter_spacing.value * 10);
            } else {
                const x = baseX;
                ctx.strokeText(line, x, y);
            }
        }

        // 绘制填充文字
        ctx.fillStyle = bubbles_text_color.value;
        if (letter_spacing.value !== 0) {
            const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * 10);
            const x = baseX - totalTextWidth / 2;
            drawTextWithSpacing(ctx, line, x, y, letter_spacing.value * 10);
        } else {
            const x = baseX;
            ctx.fillText(line, x, y);
        }
    }
    
    // 恢复画布状态
    ctx.restore();
    return Promise.resolve();
};

const exportAsImage = async () => {
    if (!bubbleCanvas.value || !textCanvas.value || !shadowCanvas.value || !imageCanvas.value) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = bubbleCanvas.value.width;
    exportCanvas.height = bubbleCanvas.value.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    // 绘制背景气泡
    ctx.drawImage(bubbleCanvas.value, 0, 0);

    // 获取统一排序的图层
    const allElements = store.getAllElementsSortedByZIndex();
    
    // 依次绘制每个图层
    for (const element of allElements) {
        if (element.type === 'text') {
            // 绘制文字相关图层
            const textContent = bubbles_text.value?.trim();
            if (textContent) {
                // 先绘制阴影（如果启用）
                if (shadow_switch.value) {
                    ctx.drawImage(shadowCanvas.value, 0, 0);
                }
                // 然后绘制文字（包含描边）
                ctx.drawImage(textCanvas.value, 0, 0);
            }
        } else if (element.type === 'image') {
            // 绘制图片
            const imageData = imported_images.value.find(img => img.id === element.id);
            if (imageData) {
                await drawSingleImageToCanvas(ctx, imageData, exportCanvas.width, exportCanvas.height);
            }
        }
    }

    // 下载图片
    const link = document.createElement('a');
    link.href = exportCanvas.toDataURL('image/png');
    link.download = 'design.png';
    link.click();

    // 触发导出完成事件
    emit('export-complete');
};

// 辅助函数：将单个图片绘制到指定canvas
const drawSingleImageToCanvas = (ctx: CanvasRenderingContext2D, imageData: any, canvasWidth: number, canvasHeight: number): Promise<void> => {
    return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            ctx.save();

            const centerX = canvasWidth / 2 + (imageData.x || 0);
            const centerY = canvasHeight / 2 + (imageData.y || 0);
            const width = imageData.width * (imageData.scaleX || 1);
            const height = imageData.height * (imageData.scaleY || 1);

            ctx.translate(centerX, centerY);
            ctx.rotate((imageData.rotation || 0) * (Math.PI / 180));
            ctx.translate(-centerX, -centerY);

            ctx.drawImage(
                img,
                centerX - width / 2,
                centerY - height / 2,
                width,
                height
            );

            ctx.restore();
            resolve();
        };
        img.onerror = () => {
            console.warn('图片加载失败:', imageData.url);
            resolve();
        };
        img.src = imageData.url;
    });
};

defineExpose({ exportAsImage });

watch(bubbles_style, drawBubbleCanvas);

// 监听文字相关变化
watch(
  [
    bubbles_text,
    bubbles_text_color,
    text_positionx,
    text_positiony,
    font_size,
    letter_spacing,
    line_spacing,
    shadow_switch,
    shadow_positionx,
    shadow_positiony,
    bubbles_shadow_color,
    stroke_switch,
    stroke_size,
    text_rotation, // 添加对旋转角度的监听
    bubblesfontstyle, // 添加对字体样式的监听
    text_zIndex // 添加对文字图层zIndex的监听
  ],
  () => {
    debounceRedraw(); // 使用防抖重绘
  }
);

// 监听图片变化
watch(imported_images, () => {
    drawImageCanvas();
    updateCanvasZIndex();
    drawTransformBox();
}, { deep: true });

// 监听选中元素变化
watch(selected_element, (newElement) => {
    if (newElement) {
        showTransformBox.value = true;
        setTimeout(() => {
            if (showTransformBox.value) {
                drawTransformBox();
            }
        }, 100);
    } else {
        showTransformBox.value = false;
        if (interactionCanvas.value) {
            const ctx = interactionCanvas.value.getContext('2d');
            if (ctx) {
                ctx.clearRect(0, 0, interactionCanvas.value.width, interactionCanvas.value.height);
            }
        }
    }
});

// 监听文字内容变化，自动选中文字
watch(bubbles_text, (newText) => {
    if (newText && newText.trim()) {
        // 如果有文字内容且没有选中元素，自动选中文字
        if (!selected_element.value) {
            store.setSelectedElement('text');
        }
    }
});

onMounted(() => {
    // 对于分片字体系统，直接初始化绘制即可
    drawBubbleCanvas();
});
</script>

<style scoped>
.canvas-container {
    width: 100%;
    overflow: hidden;
}

.canvas-wrapper {
    position: relative;
    margin: 0 auto;
    width: 90%;
    max-width: 100%;
}

.shadow-canvas {
    position: absolute;
    top: 0;
    left: 0;
}

.text-canvas {
    position: absolute;
    top: 0;
    left: 0;
}

.image-canvas {
    position: absolute;
    top: 0;
    left: 0;
}

.interaction-canvas {
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: auto;
}
</style>