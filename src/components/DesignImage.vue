<template>
    <div class="image-editor">
        <div class="canvas-container">
            <div class="canvas-wrapper">
                <canvas ref="sceneCanvas" class="scene-canvas"></canvas>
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
import { POSITION_SCALE } from '@/utils/units.js';

// 声明要触发的事件
const emit = defineEmits<{
  (e: 'export-complete'): void;
}>();

const sceneCanvas = ref<HTMLCanvasElement | null>(null);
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

// 旋转手柄的悬停光标
const ROTATE_CURSOR = 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'24\' height=\'24\' viewBox=\'0 0 24 24\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2\' stroke-linecap=\'round\' stroke-linejoin=\'round\'%3E%3Cpath d=\'M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\'/%3E%3Cpath d=\'m21 3-3 5h5\'/%3E%3C/svg%3E") 12 12, auto';

// 气泡底图缺失时的默认画布尺寸，保证无素材时仍可调试
const DEFAULT_CANVAS_SIZE = { width: 1000, height: 600 };

// ---------- 图片解码缓存 ----------
// 以 url 为 key 缓存已解码的 HTMLImageElement，避免每次重绘重新解码 base64 大图片
const imageCache = new Map<string, Promise<HTMLImageElement>>();

const loadCachedImage = (url: string): Promise<HTMLImageElement> => {
    let promise = imageCache.get(url);
    if (!promise) {
        promise = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => {
                imageCache.delete(url);
                reject(new Error(`图片加载失败: ${url}`));
            };
            img.src = url;
        });
        imageCache.set(url, promise);
    }
    return promise;
};

const bubbleImage = ref<HTMLImageElement | null>(null);

const setCanvasSizes = () => {
    const width = bubbleImage.value?.naturalWidth || DEFAULT_CANVAS_SIZE.width;
    const height = bubbleImage.value?.naturalHeight || DEFAULT_CANVAS_SIZE.height;
    [sceneCanvas.value, interactionCanvas.value].forEach(canvas => {
        if (!canvas) return;
        canvas.width = width;
        canvas.height = height;
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
    });
};

// 加载气泡底图；加载失败时使用默认尺寸兜底
const loadBubble = () => {
    const url = bubbles_style.value;
    bubbleImage.value = null;
    if (!url) {
        setCanvasSizes();
        debounceRedraw();
        return;
    }
    loadCachedImage(url).then(img => {
        if (bubbles_style.value !== url) return; // 加载期间已切换样式
        bubbleImage.value = img;
        setCanvasSizes();
        debounceRedraw();
    }).catch(error => {
        console.warn(error.message + '，使用默认画布尺寸');
        setCanvasSizes();
        debounceRedraw();
    });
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
    } catch {
        // 忽略字体加载错误，继续绘制（会使用回退字体）
    }
};

// ---------- 统一场景绘制 ----------
// 预览与导出共用同一条绘制路径：气泡底图 + 按图层顺序绘制图片/阴影/文字，
// 从根上保证"所见即所得"。
let drawToken = 0;

const drawScene = async () => {
    const canvas = sceneCanvas.value;
    if (!canvas) return;
    const token = ++drawToken;

    const text = bubbles_text.value?.trim();
    if (text) {
        await ensureFontLoadedForText(getCurrentFontFamily(), text);
    }

    // 预加载本次要绘制的所有图片，确保绘制顺序完全由图层顺序决定
    const imagesToDraw = store.getImagesByZIndex().filter(img => img.url);
    const loaded = await Promise.allSettled(imagesToDraw.map(img => loadCachedImage(img.url)));
    if (token !== drawToken) return; // 已有更新的重绘在进行，丢弃本次

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (bubbleImage.value) {
        ctx.drawImage(bubbleImage.value, 0, 0);
    }

    for (const element of store.getAllElementsSortedByZIndex()) {
        if (element.type === 'text') {
            if (shadow_switch.value) {
                drawShadowText(ctx);
            }
            drawText(ctx);
        } else {
            const index = imagesToDraw.findIndex(img => img.id === element.id);
            if (index === -1) continue;
            const result = loaded[index];
            if (result.status !== 'fulfilled') {
                console.warn('图片加载失败，已跳过绘制:', (result.reason as Error)?.message);
                continue;
            }
            drawImageOnCanvas(ctx, result.value, imagesToDraw[index]);
        }
    }

    drawTransformBox();
};

// 绘制防抖管理
let redrawTimer: ReturnType<typeof setTimeout> | null = null;

// 防抖重绘函数
const debounceRedraw = () => {
    if (redrawTimer) {
        clearTimeout(redrawTimer);
    }
    redrawTimer = setTimeout(async () => {
        redrawTimer = null;
        try {
            await drawScene();
        } catch (error) {
            console.warn('绘制时出错:', error);
        }
    }, 150);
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
const getTotalTextWidth = (ctx: CanvasRenderingContext2D, text: string, letterSpacing: number) => {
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

// 文字绘制的公共设置
const setupTextContext = (ctx: CanvasRenderingContext2D) => {
    const fontFamily = getCurrentFontFamily();
    ctx.font = `bold ${font_size.value}px '${fontFamily}', sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = letter_spacing.value !== 0 ? 'left' : 'center';
    ctx.lineJoin = 'round'; // 改善描边效果
};

// 文字布局基准点
const getTextLayout = () => {
    const canvas = sceneCanvas.value!;
    const text = bubbles_text.value || '';
    const lines = text.split('\n');
    const totalHeight = lines.length * font_size.value * line_spacing.value;
    const baseX = canvas.width / 2 + (text_positionx.value * POSITION_SCALE || 0);
    const baseY = (canvas.height / 2) - (totalHeight / 2) + (font_size.value * line_spacing.value) / 2 + (text_positiony.value * POSITION_SCALE || 0);
    return { lines, baseX, baseY };
};

// 应用文字旋转变换
const applyTextRotation = (ctx: CanvasRenderingContext2D, baseX: number, baseY: number) => {
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(text_rotation.value * (Math.PI / 180));
    ctx.translate(-baseX, -baseY);
};

const drawShadowText = (ctx: CanvasRenderingContext2D) => {
    if (!sceneCanvas.value) return;

    setupTextContext(ctx);
    const { lines, baseX, baseY } = getTextLayout();

    // 应用旋转变换
    applyTextRotation(ctx, baseX, baseY);

    // 定义多个阴影层次
    const shadowLayers = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map(multiplier => ({
        offsetX: shadow_positionx.value * multiplier,
        offsetY: shadow_positiony.value * multiplier,
        color: bubbles_shadow_color.value
    }));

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
                    const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * POSITION_SCALE);
                    const x = baseX + layer.offsetX - totalTextWidth / 2;
                    drawStrokeTextWithSpacing(ctx, line, x, y + layer.offsetY, letter_spacing.value * POSITION_SCALE);
                } else {
                    const x = baseX + layer.offsetX;
                    ctx.strokeText(line, x, y + layer.offsetY);
                }
            }

            // 绘制填充文字
            ctx.fillStyle = layer.color;
            if (letter_spacing.value !== 0) {
                const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * POSITION_SCALE);
                const x = baseX + layer.offsetX - totalTextWidth / 2;
                drawTextWithSpacing(ctx, line, x, y + layer.offsetY, letter_spacing.value * POSITION_SCALE);
            } else {
                const x = baseX + layer.offsetX;
                ctx.fillText(line, x, y + layer.offsetY);
            }
        });
    }

    // 恢复画布状态
    ctx.restore();
};

const drawText = (ctx: CanvasRenderingContext2D) => {
    if (!sceneCanvas.value) return;

    setupTextContext(ctx);
    const { lines, baseX, baseY } = getTextLayout();

    // 应用旋转变换
    applyTextRotation(ctx, baseX, baseY);

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const y = baseY + i * font_size.value * line_spacing.value;

        // 绘制描边文字
        if (stroke_switch.value) {
            ctx.lineWidth = stroke_size.value;
            ctx.strokeStyle = bubbles_shadow_color.value; // 描边颜色保持不变

            if (letter_spacing.value !== 0) {
                const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * POSITION_SCALE);
                const x = baseX - totalTextWidth / 2;
                drawStrokeTextWithSpacing(ctx, line, x, y, letter_spacing.value * POSITION_SCALE);
            } else {
                const x = baseX;
                ctx.strokeText(line, x, y);
            }
        }

        // 绘制填充文字
        ctx.fillStyle = bubbles_text_color.value;
        if (letter_spacing.value !== 0) {
            const totalTextWidth = getTotalTextWidth(ctx, line, letter_spacing.value * POSITION_SCALE);
            const x = baseX - totalTextWidth / 2;
            drawTextWithSpacing(ctx, line, x, y, letter_spacing.value * POSITION_SCALE);
        } else {
            const x = baseX;
            ctx.fillText(line, x, y);
        }
    }
    
    // 恢复画布状态
    ctx.restore();
};

// 将已解码的图片按变换绘制到场景画布
const drawImageOnCanvas = (
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    imageData: { x?: number; y?: number; width: number; height: number; scaleX?: number; scaleY?: number; rotation?: number }
) => {
    const canvas = sceneCanvas.value;
    if (!canvas) return;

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

// ---------- 命中检测与变换框 ----------

// 获取文字边界框
const getTextBounds = (): ElementBounds => {
    if (!sceneCanvas.value) return { x: 0, y: 0, width: 0, height: 0, elementType: 'text', elementId: 'text' };
    
    const canvas = sceneCanvas.value;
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
            const totalTextWidth = getTotalTextWidth(tempCtx, line, letter_spacing.value * POSITION_SCALE);
            maxWidth = Math.max(maxWidth, totalTextWidth);
        } else {
            maxWidth = Math.max(maxWidth, tempCtx.measureText(line).width);
        }
    });
    
    const totalHeight = lines.length * font_size.value * line_spacing.value;
    const centerX = canvas.width / 2 + (text_positionx.value * POSITION_SCALE || 0);
    const centerY = canvas.height / 2 + (text_positiony.value * POSITION_SCALE || 0);
    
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
    if (!image || !sceneCanvas.value) return null;
    
    const canvas = sceneCanvas.value;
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

// 清空交互画布（隐藏变换框）
const clearTransformBox = () => {
    const canvas = interactionCanvas.value;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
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
    // 检查图片（后画的图层在上，优先命中）
    const sortedImages = store.getImagesByZIndex().slice().reverse();
    for (const image of sortedImages) {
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

// 设置缩放控制点对应的光标
const applyResizeCursor = (corner: string) => {
    if (!interactionCanvas.value) return;
    if (corner === 'tl' || corner === 'br') {
        interactionCanvas.value.style.cursor = 'nw-resize';
    } else {
        interactionCanvas.value.style.cursor = 'ne-resize';
    }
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
                    applyResizeCursor(handle.corner);
                } else if (handle.type === 'rotate') {
                    interactionCanvas.value.style.cursor = ROTATE_CURSOR;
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
        clearTransformBox();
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
                store.text_positionx += deltaX / POSITION_SCALE;
                store.text_positiony += deltaY / POSITION_SCALE;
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
                // 累加角度变化并标准化到-180到180范围内
                let newRotation = store.text_rotation + deltaAngle;
                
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
                    applyResizeCursor(handle.corner);
                } else if (handle.type === 'rotate') {
                    interactionCanvas.value.style.cursor = ROTATE_CURSOR;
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

// ---------- 导出 ----------
const exportAsImage = async () => {
    const canvas = sceneCanvas.value;
    if (!canvas) return;

    // 确保所有图片已解码，然后强制完成一次完整绘制，导出与预览完全一致的场景
    await Promise.allSettled(
        store.imported_images.filter(img => img.url).map(img => loadCachedImage(img.url))
    );
    await drawScene();

    // 下载图片（文件名带文字摘要）
    const snippet = (bubbles_text.value || '').trim().slice(0, 12).replace(/[\\/:*?"<>|\s]+/g, '_');
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = snippet ? `objection-${snippet}.png` : 'objection-design.png';
    link.click();

    // 触发导出完成事件
    emit('export-complete');
};

defineExpose({ exportAsImage });

// ---------- 监听 ----------
watch(bubbles_style, loadBubble);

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
    debounceRedraw();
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
        clearTransformBox();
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
    loadBubble();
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

.scene-canvas {
    /* 场景画布处于文档流中，决定容器高度 */
    position: relative;
    display: block;
    z-index: 1;
}

.interaction-canvas {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 2;
    pointer-events: auto;
}

</style>
