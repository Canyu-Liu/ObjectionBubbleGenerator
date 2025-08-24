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
  bubblesfontstyle: import.meta.env.BASE_URL +'fonts/AlimamaDongFangDaKai-Regular.ttf',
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
  bubblesfonts: [
    { 
      id: 1, 
      name: '字体家Ai造字剑客', 
      url: import.meta.env.BASE_URL +'fonts/ZitijiaAiZaoZiJianKe.ttf',
      fontFamily: 'ZitijiaAiZaoZiJianKe' // 分片字体系列名
    },
    { 
      id: 2, 
      name: '阿里妈妈东方大楷', 
      url: import.meta.env.BASE_URL +'fonts/AlimamaDongFangDaKai-Regular.ttf',
      fontFamily: 'AlimamaDongFangDaKai' // 分片字体系列名
    },
    { 
      id: 3, 
      name: '阿里妈妈刀隶体', 
      url: import.meta.env.BASE_URL +'fonts/AlimamaDaoLiTi.ttf',
      fontFamily: 'AlimamaDaoLiTi' // 如果有分片版本的话
    }
  ],
  font_size: 500, // 默认字体大小
  // 新增文字间距属性
  letter_spacing: 0, // 默认文字间距为 0
   // 新增文字旋转属性
  text_rotation: 0, // 默认文字旋转角度为 0
  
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
  }
});