// src/store/index.js
import { reactive } from 'vue';

export const store = reactive({
  //气泡样式
  bubbles_style: import.meta.env.BASE_URL +'bubbles.webp',
  setBubbles_style(url) {
    this.bubbles_style = url;
  },
  //气泡图片
  bubbles_images: [
    { id: 1, name: '逆转裁判', url: import.meta.env.BASE_URL +'bubbles.webp' },
    { id: 2, name: '大逆转裁判', url: import.meta.env.BASE_URL +'bubbles2.webp' },
    { id: 3, name: '无', url: import.meta.env.BASE_URL +'bubbles3.webp' }
  ],
  //气泡文字
  bubbles_text: '',
  
  // 设置文字内容，如果是第一次设置且没有zIndex，自动分配
  setBubbles_text(text) {
    this.bubbles_text = text;
    // 如果是第一次输入文字且还没有设置文字zIndex
    if (text && text.trim() && this.text_zIndex === undefined) {
      this.text_zIndex = this.getNextImageZIndex();
    }
  },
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
  text_positiony: 0,
  // 文字图层的zIndex
  text_zIndex: 50, // 默认在中间位置  // 字体列表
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
    // 新图片默认在最上层
    const allZIndexes = this.getAllZIndexes();
    return allZIndexes.length > 0 ? Math.max(...allZIndexes) + 1 : 1;
  },
  
  // 获取所有图层的zIndex（包括文字和图片）
  getAllZIndexes() {
    const imageZIndexes = this.imported_images.map(img => img.zIndex || 0);
    const textZIndexes = this.getTextZIndexes();
    return [...imageZIndexes, ...textZIndexes];
  },
  
  // 获取文字图层的zIndex数组
  getTextZIndexes() {
    // 文字相关图层：阴影、描边、文字
    // 现在使用动态计算，而不是固定值
    if (!this.bubbles_text || !this.bubbles_text.trim()) {
      return [];
    }
    
    // 如果没有设置文字的zIndex，使用默认值
    if (this.text_zIndex === undefined) {
      this.text_zIndex = 50; // 默认在中间位置
    }
    
    const baseZIndex = this.text_zIndex;
    const zIndexes = [];
    
    // 阴影图层（如果启用）
    if (this.shadow_switch) {
      zIndexes.push(baseZIndex - 1);
    }
    
    // 文字图层（包含描边）
    zIndexes.push(baseZIndex);
    
    return zIndexes;
  },
  
  // 获取文字图层的最大zIndex
  getTextMaxZIndex() {
    const textZIndexes = this.getTextZIndexes();
    return textZIndexes.length > 0 ? Math.max(...textZIndexes) : 0;
  },
  
  // 获取文字图层的最小zIndex 
  getTextMinZIndex() {
    const textZIndexes = this.getTextZIndexes();
    return textZIndexes.length > 0 ? Math.min(...textZIndexes) : 0;
  },
  
  moveImageLayer(imageId, direction) {
    const image = this.imported_images.find(img => img.id === imageId);
    if (!image) return;
    
    const allElements = this.getAllElementsSortedByZIndex();
    const currentIndex = allElements.findIndex(el => 
      el.type === 'image' && el.id === imageId
    );
    
    if (currentIndex === -1) return;
    
    let targetIndex = currentIndex;
    
    if (direction === 'up') {
      targetIndex = Math.min(currentIndex + 1, allElements.length - 1);
    } else if (direction === 'down') {
      targetIndex = Math.max(currentIndex - 1, 0);
    } else if (direction === 'top') {
      targetIndex = allElements.length - 1;
    } else if (direction === 'bottom') {
      targetIndex = 0;
    }
    
    if (targetIndex === currentIndex) return;
    
    // 重新分配所有元素的zIndex
    this.reorderElements(allElements, currentIndex, targetIndex);
  },
  
  // 移动文字图层
  moveTextLayer(direction) {
    const allElements = this.getAllElementsSortedByZIndex();
    const currentIndex = allElements.findIndex(el => el.type === 'text');
    
    if (currentIndex === -1) return;
    
    let targetIndex = currentIndex;
    
    if (direction === 'up') {
      targetIndex = Math.min(currentIndex + 1, allElements.length - 1);
    } else if (direction === 'down') {
      targetIndex = Math.max(currentIndex - 1, 0);
    } else if (direction === 'top') {
      targetIndex = allElements.length - 1;
    } else if (direction === 'bottom') {
      targetIndex = 0;
    }
    
    if (targetIndex === currentIndex) return;
    
    // 重新分配所有元素的zIndex
    this.reorderElements(allElements, currentIndex, targetIndex);
  },
  
  // 重新排列所有元素的zIndex
  reorderElements(allElements, fromIndex, toIndex) {
    // 移动元素到新位置
    const [movedElement] = allElements.splice(fromIndex, 1);
    allElements.splice(toIndex, 0, movedElement);
    
    // 重新分配zIndex，确保连续且无冲突
    allElements.forEach((element, index) => {
      const newZIndex = index + 1; // 从1开始
      
      if (element.type === 'image') {
        const image = this.imported_images.find(img => img.id === element.id);
        if (image) {
          image.zIndex = newZIndex;
        }
      } else if (element.type === 'text') {
        this.text_zIndex = newZIndex;
      }
    });
  },
  
  // 获取所有元素按zIndex排序（包括文字和图片）
  getAllElementsSortedByZIndex() {
    const elements = [];
    
    // 添加图片元素
    this.imported_images.forEach(image => {
      elements.push({
        type: 'image',
        id: image.id,
        name: image.name || '图片',
        zIndex: image.zIndex || 0
      });
    });
    
    // 添加文字元素（如果存在）
    if (this.bubbles_text && this.bubbles_text.trim()) {
      elements.push({
        type: 'text',
        id: 'text',
        name: '异议文字',
        zIndex: this.text_zIndex || 50
      });
    }
    
    // 按zIndex排序
    return elements.sort((a, b) => a.zIndex - b.zIndex);
  },
  
  // 获取按图层顺序排序的图片
  getImagesByZIndex() {
    return [...this.imported_images].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0));
  }
});