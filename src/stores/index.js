// src/store/index.js
import { reactive } from 'vue';

export const store = reactive({
  //气泡样式
  bubbles_style: import.meta.env.BASE_URL +'bubbles.png',
  setBubbles_style(url) {
    this.bubbles_style = url;
  },
  //气泡图片
  bubbles_images: [
    { id: 1, name: '逆转裁判', url: import.meta.env.BASE_URL +'bubbles.png' },
    { id: 2, name: '大逆转裁判', url: import.meta.env.BASE_URL +'bubbles2.png' },
  ],
  //气泡文字
  bubbles_text: '',
  //气泡文字的字体样式 
  bubblesfontstyle: 'AlimamaDongFangDaKai', 
  //气泡文字的颜色
  bubbles_text_color: 'rgb(251, 0, 2)',
  //描边开关
  stroke_switch: true, // 描边开关，默认开启
  stroke_size: 10, // 描边大小，默认值为25
  //文字阴影开关
  shadow_switch: true, // 投影开关，默认开启
  //行间距
  line_spacing: 1, // 行间距，默认值为1.2
  //文字阴影颜色
  bubbles_shadow_color: 'rgb(125, 10, 11)', // 投影颜色
  //文字阴影位置
  shadow_positionx: 5, // 将默认投影的 x 轴偏移增加到 5
  shadow_positiony: 5, // 将默认投影的 y 轴偏移增加到 5
  //文字位置
  text_positionx: 0,
  text_positiony: 0,  // 字体列表
  // 字体列表 - 改为使用字体系列名，因为这些是分片字体
  bubblesfonts: [
    { 
      id: 1, 
      name: '字体家Ai造字剑客', 
      url: 'ZitijiaAiZaoZiJianKe', // 使用字体系列名
      fontFamily: 'ZitijiaAiZaoZiJianKe' // 分片字体系列名
    },
    { 
      id: 2, 
      name: '阿里妈妈东方大楷', 
      url: 'AlimamaDongFangDaKai', // 使用字体系列名
      fontFamily: 'AlimamaDongFangDaKai' // 分片字体系列名
    },
    { 
      id: 3, 
      name: '阿里妈妈刀隶体', 
      url: 'AlimamaDaoLiTi', // 使用字体系列名
      fontFamily: 'AlimamaDaoLiTi' // 分片字体系列名
    }
  ],
  font_size: 500, // 默认字体大小
  // 新增文字间距属性
  letter_spacing: 0, // 默认文字间距为 0
   // 新增文字旋转属性
  text_rotation: 0, // 默认文字旋转角度为 0
  
  // 图片相关状态
  imported_images: [], // 存储导入的图片
  selected_element: null, // 当前选中的元素 ('text' 或图片ID)
  next_image_id: 1, // 下一个图片ID
  
  // 自定义字体管理
  customFonts: [], // 存储用户导入的自定义字体
  
  // 添加自定义字体
  async addCustomFont(fontData) {
    this.customFonts.push(fontData);
    await this.saveCustomFontsToStorage();
  },
  
  // 删除自定义字体
  async removeCustomFont(fontId) {
    this.customFonts = this.customFonts.filter(font => font.id !== fontId);
    await this.saveCustomFontsToStorage();
  },
  
  // 保存自定义字体到存储（使用 IndexedDB）
  async saveCustomFontsToStorage() {
    try {
      const { fontStorage } = await import('@/utils/fontStorage.js');
      
      // 保存每个字体到 IndexedDB
      for (const font of this.customFonts) {
        // 创建一个纯净的字体数据对象，确保可以被 IndexedDB 存储
        const cleanFontData = {
          id: font.id,
          name: font.name,
          url: font.url,
          fontFamily: font.fontFamily,
          isCustom: font.isCustom,
          fileSize: font.fileSize || 0,
          importDate: font.importDate || new Date().toISOString()
        };
        
        await fontStorage.saveFont(cleanFontData);
      }
      
      // 在 localStorage 中只保存字体的元数据（不包含字体文件数据）
      const fontMeta = this.customFonts.map(font => ({
        id: font.id,
        name: font.name,
        fontFamily: font.fontFamily,
        isCustom: font.isCustom
      }));
      
      localStorage.setItem('objection-custom-fonts-meta', JSON.stringify(fontMeta));
    } catch (error) {
      console.error('保存自定义字体失败:', error);
      throw new Error('保存字体失败: ' + error.message);
    }
  },
  
  // 从存储加载自定义字体
  async loadCustomFontsFromStorage() {
    try {
      const { fontStorage } = await import('@/utils/fontStorage.js');
      
      // 从 IndexedDB 加载完整的字体数据
      const storedFonts = await fontStorage.getAllFonts();
      this.customFonts = storedFonts || [];
      
      console.log(`从存储中加载了 ${this.customFonts.length} 个自定义字体`);
    } catch (error) {
      console.warn('加载自定义字体失败，尝试从 localStorage 恢复:', error);
      
      // 备用方案：从 localStorage 加载元数据
      try {
        const saved = localStorage.getItem('objection-custom-fonts-meta');
        if (saved) {
          const fontMeta = JSON.parse(saved);
          console.warn('只能加载字体元数据，字体文件可能丢失。请重新导入字体。');
          // 清空，因为没有完整数据
          this.customFonts = [];
        }
      } catch (metaError) {
        console.warn('加载字体元数据也失败:', metaError);
        this.customFonts = [];
      }
    }
  },
  
  // 删除指定字体的存储数据
  async removeCustomFontFromStorage(fontId) {
    try {
      const { fontStorage } = await import('@/utils/fontStorage.js');
      await fontStorage.deleteFont(fontId);
    } catch (error) {
      console.warn('删除字体存储数据失败:', error);
    }
  },
  
  // 获取所有字体（内置 + 自定义）
  getAllFonts() {
    return [...this.bubblesfonts, ...this.customFonts];
  },
  
  // 图片管理方法
  addImportedImage(imageData) {
    // 为新图片分配图层级别（新图片默认在最上层）
    imageData.zIndex = this.getNextImageZIndex();
    this.imported_images.push(imageData);
    this.next_image_id++;
  },
  
  removeImportedImage(imageId) {
    this.imported_images = this.imported_images.filter(img => img.id !== imageId);
    // 如果删除的是当前选中的图片，清除选择
    if (this.selected_element === imageId) {
      this.selected_element = null;
    }
  },
  
  updateImageTransform(imageId, transform) {
    const image = this.imported_images.find(img => img.id === imageId);
    if (image) {
      Object.assign(image, transform);
    }
  },
  
  setSelectedElement(elementId) {
    this.selected_element = elementId;
  },
  
  // 图层管理方法
  getNextImageZIndex() {
    // 图片图层可以从任意位置开始，新图片默认在最上层
    const existingImageZIndexes = this.imported_images.map(img => img.zIndex || 0);
    const textMaxZIndex = this.getTextMaxZIndex();
    
    if (existingImageZIndexes.length === 0) {
      // 如果没有图片，新图片放在文字之上
      return textMaxZIndex + 1; // 103
    }
    
    const maxImageZIndex = Math.max(...existingImageZIndexes);
    return Math.max(maxImageZIndex + 1, textMaxZIndex + 1);
  },
  
  // 获取文字图层的最大zIndex
  getTextMaxZIndex() {
    // 文字相关图层：阴影(100), 描边(101), 文字(102)
    // 使用固定的高数值确保文字图层相对稳定
    return 102;
  },
  
  // 获取文字图层的最小zIndex 
  getTextMinZIndex() {
    return 100;
  },
  
  moveImageLayer(imageId, direction) {
    const image = this.imported_images.find(img => img.id === imageId);
    if (!image) return;
    
    const currentZIndex = image.zIndex;
    const textMinZIndex = this.getTextMinZIndex();
    const textMaxZIndex = this.getTextMaxZIndex();
    
    if (direction === 'up') {
      // 向上移动图层（增加zIndex）
      const higherImages = this.imported_images
        .filter(img => img.id !== imageId && img.zIndex > currentZIndex)
        .sort((a, b) => a.zIndex - b.zIndex);
      
      if (higherImages.length > 0) {
        const targetZIndex = higherImages[0].zIndex;
        higherImages[0].zIndex = currentZIndex;
        image.zIndex = targetZIndex;
      }
    } else if (direction === 'down') {
      // 向下移动图层（减少zIndex）
      const lowerImages = this.imported_images
        .filter(img => img.id !== imageId && img.zIndex < currentZIndex)
        .sort((a, b) => b.zIndex - a.zIndex);
      
      if (lowerImages.length > 0) {
        const targetZIndex = lowerImages[0].zIndex;
        
        // 如果当前图片在文字上方，且下一个图片在文字层范围内，跳过文字图层
        if (currentZIndex > textMaxZIndex && targetZIndex >= textMinZIndex && targetZIndex <= textMaxZIndex) {
          // 跳过文字图层，移动到文字下方的最高图层
          const belowTextImages = this.imported_images
            .filter(img => img.id !== imageId && img.zIndex < textMinZIndex)
            .sort((a, b) => b.zIndex - a.zIndex);
          
          if (belowTextImages.length > 0) {
            // 与文字下方的最高层图片交换位置
            const newTargetZIndex = belowTextImages[0].zIndex;
            belowTextImages[0].zIndex = currentZIndex;
            image.zIndex = newTargetZIndex;
          } else {
            // 如果文字下方没有图片，直接移动到文字下方
            image.zIndex = textMinZIndex - 1; // 99，在文字下方
          }
        } else {
          // 正常交换位置
          lowerImages[0].zIndex = currentZIndex;
          image.zIndex = targetZIndex;
        }
      } else {
        // 如果没有更低的图片层，且当前在文字上方，移动到文字下方
        if (currentZIndex > textMaxZIndex) {
          image.zIndex = textMinZIndex - 1; // 99，在文字下方
        }
        // 如果当前已经在最下层，不做任何操作
      }
    } else if (direction === 'top') {
      // 移动到最顶层
      const allZIndexes = this.imported_images.map(img => img.zIndex);
      const maxZIndex = Math.max(...allZIndexes, textMaxZIndex);
      image.zIndex = maxZIndex + 1;
    } else if (direction === 'bottom') {
      // 移动到最底层（文字下方）
      const allImages = this.imported_images.filter(img => img.id !== imageId);
      if (allImages.length > 0) {
        // 找到所有层级中的最小值，包括文字层
        const allZIndexes = [...allImages.map(img => img.zIndex), textMinZIndex];
        const minZIndex = Math.min(...allZIndexes);
        image.zIndex = minZIndex - 1; // 移动到比最小值更低的位置
      } else {
        // 如果没有其他图片，移动到文字下方
        image.zIndex = textMinZIndex - 1; // 99，在文字下方
      }
    }
  },
  
  // 获取按图层顺序排序的图片
  getImagesByZIndex() {
    return [...this.imported_images].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
  }
});