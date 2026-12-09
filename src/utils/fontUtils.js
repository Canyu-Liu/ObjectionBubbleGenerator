/**
 * 字体管理工具
 */

// 添加字体到文档
export const addFontToDocument = async (fontFace) => {
    try {
        // 使用更通用的方法添加字体
        if (document.fonts && typeof document.fonts.add === 'function') {
            document.fonts.add(fontFace);
        } else {
            // 备用方法：通过样式表添加字体，用 data 属性标记以便精确移除
            const style = document.createElement('style');
            style.dataset.fontFamily = fontFace.family;
            style.textContent = `
                @font-face {
                    font-family: '${fontFace.family}';
                    src: ${fontFace.source};
                }
            `;
            document.head.appendChild(style);
        }
        return true;
    } catch (error) {
        console.warn('添加字体失败:', error);
        return false;
    }
};

// 从文档中删除字体
export const removeFontFromDocument = (fontFamily) => {
    try {
        if (document.fonts && typeof document.fonts.delete === 'function') {
            const fontFace = Array.from(document.fonts).find(f => f.family === fontFamily);
            if (fontFace) {
                document.fonts.delete(fontFace);
            }
        }
        
        // 同时移除通过备用样式表添加的字体（按 data 属性精确匹配，避免误删其他样式）
        document.head.querySelectorAll(`style[data-font-family]`).forEach(style => {
            if (style.dataset.fontFamily === fontFamily) {
                style.remove();
            }
        });
        return true;
    } catch (error) {
        console.warn('删除字体失败:', error);
        return false;
    }
};

// 检查字体是否已加载
export const isFontLoaded = (fontFamily) => {
    try {
        if (document.fonts && typeof document.fonts.check === 'function') {
            return document.fonts.check(`16px "${fontFamily}"`);
        }
        return false;
    } catch (error) {
        console.warn('检查字体状态失败:', error);
        return false;
    }
};
