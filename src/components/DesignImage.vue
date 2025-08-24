<template>
    <div class="image-editor">
        <div class="canvas-container">
            <div class="canvas-wrapper">
                <canvas ref="bubbleCanvas" class="bubble-canvas"></canvas>
                <canvas ref="shadowCanvas" class="shadow-canvas"></canvas>
                <canvas ref="textCanvas" class="text-canvas"></canvas>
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

// 获取当前字体的字体系列名
const getCurrentFontFamily = () => {
    const currentFont = store.bubblesfonts.find(font => font.url === bubblesfontstyle.value);
    return currentFont?.fontFamily || 'ZitijiaAiZaoZiJianKe'; // 默认使用阿里妈妈东方大楷
};

// 字体加载状态管理
const fontLoadingPromises = new Map();
let redrawTimer: ReturnType<typeof setTimeout> | null = null;

// 防抖重绘函数
const debounceRedraw = () => {
    if (redrawTimer) {
        clearTimeout(redrawTimer);
    }
    redrawTimer = setTimeout(async () => {
        await drawTextCanvas();
        await drawShadowCanvas();
        redrawTimer = null;
    }, 50);
};

// 检查字体是否已加载
const checkFontLoaded = async (fontFamily: string, text: string) => {
    // 如果已经有正在加载的Promise，直接返回
    const key = `${fontFamily}-${text}`;
    if (fontLoadingPromises.has(key)) {
        return fontLoadingPromises.get(key);
    }

    // 创建字体加载Promise
    const fontLoadPromise = new Promise<void>((resolve, reject) => {
        let timeoutId: ReturnType<typeof setTimeout>;
        
        // 设置超时机制，避免无限等待
        const timeout = setTimeout(() => {
            console.warn(`字体 ${fontFamily} 加载超时`);
            resolve(); // 超时时也resolve，让绘制继续进行
        }, 3000); // 3秒超时

        // 检查document.fonts API是否可用
        if (document.fonts && document.fonts.check) {
            const checkFont = () => {
                try {
                    // 检查指定字体和文字是否可用
                    if (document.fonts.check(`bold ${font_size.value}px "${fontFamily}"`, text)) {
                        clearTimeout(timeout);
                        resolve();
                    } else {
                        // 如果字体还没加载完成，等待一小段时间后再检查
                        timeoutId = setTimeout(checkFont, 50);
                    }
                } catch (error) {
                    clearTimeout(timeout);
                    console.warn('字体检查出错:', error);
                    resolve(); // 出错时也resolve，让绘制继续进行
                }
            };
            checkFont();
        } else {
            // 如果浏览器不支持document.fonts API，使用备用方案
            // 创建测试元素来检测字体是否加载
            const testElement = document.createElement('span');
            testElement.style.fontFamily = `"${fontFamily}", serif`;
            testElement.style.fontSize = `${font_size.value}px`;
            testElement.style.position = 'absolute';
            testElement.style.left = '-9999px';
            testElement.style.top = '-9999px';
            testElement.style.visibility = 'hidden';
            testElement.textContent = text || '测试';
            document.body.appendChild(testElement);

            const checkFont = () => {
                try {
                    const width = testElement.offsetWidth;
                    // 设置为serif字体进行对比
                    testElement.style.fontFamily = 'serif';
                    const serifWidth = testElement.offsetWidth;
                    
                    if (width !== serifWidth) {
                        // 字体已加载，清理测试元素
                        document.body.removeChild(testElement);
                        clearTimeout(timeout);
                        resolve();
                    } else {
                        // 继续等待
                        timeoutId = setTimeout(checkFont, 50);
                    }
                } catch (error) {
                    // 清理测试元素
                    if (document.body.contains(testElement)) {
                        document.body.removeChild(testElement);
                    }
                    clearTimeout(timeout);
                    console.warn('字体检查出错:', error);
                    resolve(); // 出错时也resolve，让绘制继续进行
                }
            };
            
            // 延迟一点开始检查，给字体加载一些时间
            setTimeout(checkFont, 100);
        }
    });

    fontLoadingPromises.set(key, fontLoadPromise);
    return fontLoadPromise;
};

const loadFont = async () => {
    const fontFamily = getCurrentFontFamily();
    const text = bubbles_text.value || '测试';
    
    try {
        // 等待字体加载完成
        await checkFontLoaded(fontFamily, text);
        // 字体加载完成后再绘制
        drawTextCanvas();
        drawShadowCanvas();
    } catch (error) {
        console.warn('字体加载检测失败，使用默认绘制:', error);
        // 即使检测失败也要绘制，避免界面卡死
        drawTextCanvas();
        drawShadowCanvas();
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

const drawShadowCanvas = async () => {
    if (!shadowCanvas.value) return;

    const canvas = shadowCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);    // 如果阴影开关关闭，直接返回
    if (!shadow_switch.value) return;

    const fontFamily = getCurrentFontFamily();
    const text = bubbles_text.value || '';
    
    // 如果有文字且字体还未加载完成，等待字体加载
    if (text) {
        try {
            await checkFontLoaded(fontFamily, text);
        } catch (error) {
            console.warn('等待字体加载时出错:', error);
        }
    }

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
};

const drawTextCanvas = async () => {
    if (!textCanvas.value) return;

    const canvas = textCanvas.value;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const fontFamily = getCurrentFontFamily();
    const text = bubbles_text.value || '';
    
    // 如果有文字且字体还未加载完成，等待字体加载
    if (text) {
        try {
            await checkFontLoaded(fontFamily, text);
        } catch (error) {
            console.warn('等待字体加载时出错:', error);
        }
    }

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
};

const exportAsImage = () => {
    if (!bubbleCanvas.value || !textCanvas.value || !shadowCanvas.value) return;

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = bubbleCanvas.value.width;
    exportCanvas.height = bubbleCanvas.value.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(bubbleCanvas.value, 0, 0);
    ctx.drawImage(shadowCanvas.value, 0, 0);
    ctx.drawImage(textCanvas.value, 0, 0);

    const link = document.createElement('a');
    link.href = exportCanvas.toDataURL('image/png');
    link.download = 'design.png';
    link.click();

    // 触发导出完成事件
    emit('export-complete');
};

defineExpose({ exportAsImage });

watch(bubbles_style, drawBubbleCanvas);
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
    bubblesfontstyle // 添加对字体样式的监听
  ],
  () => {
    debounceRedraw(); // 使用防抖重绘
  }
);

// 特别监听字体样式变化，清理字体加载缓存
watch(bubblesfontstyle, () => {
    // 当字体变化时，清除所有字体加载缓存
    fontLoadingPromises.clear();
    debounceRedraw();
});

onMounted(async () => {
    // 预加载常用字符的字体
    const commonChars = '一二三四五六七八九十abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const fontFamily = getCurrentFontFamily();
    
    try {
        // 预加载字体
        await checkFontLoaded(fontFamily, commonChars);
    } catch (error) {
        console.warn('预加载字体失败:', error);
    }
    
    await loadFont();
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
</style>