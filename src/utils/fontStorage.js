/**
 * IndexedDB 字体存储工具
 */

const DB_NAME = 'ObjectionFontStorage';
const DB_VERSION = 1;
const STORE_NAME = 'customFonts';

class FontStorage {
    constructor() {
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                }
            };
        });
    }

    async saveFont(fontData) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            try {
                // 确保数据是可序列化的，移除任何不可克隆的属性
                const cloneableData = {
                    id: fontData.id,
                    name: fontData.name,
                    url: fontData.url,
                    fontFamily: fontData.fontFamily,
                    isCustom: fontData.isCustom,
                    fileSize: fontData.fileSize,
                    importDate: fontData.importDate
                };
                
                // 验证数据类型
                if (typeof cloneableData.id !== 'number') {
                    throw new Error('字体ID必须是数字类型');
                }
                if (typeof cloneableData.name !== 'string') {
                    throw new Error('字体名称必须是字符串类型');
                }
                if (typeof cloneableData.url !== 'string') {
                    throw new Error('字体URL必须是字符串类型');
                }
                
                console.log('准备保存字体数据:', {
                    id: cloneableData.id,
                    name: cloneableData.name,
                    fontFamily: cloneableData.fontFamily,
                    fileSize: cloneableData.fileSize
                });
                
                const transaction = this.db.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.put(cloneableData);

                request.onsuccess = () => {
                    console.log('字体保存成功:', cloneableData.name);
                    resolve();
                };
                request.onerror = () => {
                    console.error('IndexedDB保存错误:', request.error);
                    reject(request.error);
                };
            } catch (error) {
                console.error('数据准备错误:', error);
                reject(error);
            }
        });
    }

    async getFont(id) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(id);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getAllFonts() {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result || []);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteFont(id) {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(id);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }

    async clear() {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }
}

// 创建单例实例
export const fontStorage = new FontStorage();

// 压缩字体数据（如果需要）
export const compressFont = (dataUrl) => {
    try {
        // 如果数据URL太大，可以考虑进一步压缩
        // 这里暂时直接返回，可以根据需要添加压缩逻辑
        return dataUrl;
    } catch (error) {
        console.warn('字体压缩失败:', error);
        return dataUrl;
    }
};

// 检查文件大小
export const checkFontSize = (file) => {
    const maxSize = 50 * 1024 * 1024; // 50MB 限制
    return file.size <= maxSize;
};

// 获取文件大小的可读格式
export const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};
