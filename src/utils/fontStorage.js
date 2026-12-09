/**
 * IndexedDB 字体存储工具
 *
 * 字体二进制以 ArrayBuffer 存储（比 base64 dataURL 节省约 25-33% 空间），
 * 读取时再还原为 dataURL，保持调用方拿到的 font.url 接口不变。
 * 兼容旧记录：早期直接存有 url 字符串的记录仍然可用。
 */

const DB_NAME = 'ObjectionFontStorage';
const DB_VERSION = 1;
const STORE_NAME = 'customFonts';

const mimeTypeFromDataUrl = (dataUrl) => {
    const match = /^data:([^;,]+)/.exec(dataUrl);
    return match ? match[1] : 'font/ttf';
};

const dataUrlToArrayBuffer = (dataUrl) => {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
};

const arrayBufferToDataUrl = (buffer, mime) => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000; // 分块避免 String.fromCharCode 参数过多
    for (let i = 0; i < bytes.length; i += chunkSize) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunkSize));
    }
    return `data:${mime || 'font/ttf'};base64,${btoa(binary)}`;
};

// 把 IndexedDB 记录还原为带 url 的字体对象
const hydrateFont = (stored) => {
    if (!stored) return stored;
    if (stored.data) {
        return { ...stored, url: arrayBufferToDataUrl(stored.data, stored.mime) };
    }
    return stored;
};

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
                const record = {
                    id: fontData.id,
                    name: fontData.name,
                    fontFamily: fontData.fontFamily,
                    isCustom: fontData.isCustom,
                    fileSize: fontData.fileSize,
                    importDate: fontData.importDate
                };
                
                // 验证数据类型
                if (typeof record.id !== 'number') {
                    throw new Error('字体ID必须是数字类型');
                }
                if (typeof record.name !== 'string') {
                    throw new Error('字体名称必须是字符串类型');
                }
                if (typeof fontData.url !== 'string') {
                    throw new Error('字体URL必须是字符串类型');
                }
                
                // 本地导入的字体是 dataURL，转成二进制存储；其他（如远程 URL）按字符串保留
                if (fontData.url.startsWith('data:')) {
                    record.mime = mimeTypeFromDataUrl(fontData.url);
                    record.data = dataUrlToArrayBuffer(fontData.url);
                } else {
                    record.url = fontData.url;
                }
                
                const transaction = this.db.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.put(record);

                request.onsuccess = () => {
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

            request.onsuccess = () => resolve(hydrateFont(request.result));
            request.onerror = () => reject(request.error);
        });
    }

    async getAllFonts() {
        if (!this.db) await this.init();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => resolve((request.result || []).map(hydrateFont));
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

// 检查文件大小
export const checkFileSizeLimit = (file) => {
    const maxSize = 50 * 1024 * 1024; // 50MB 限制
    return file.size <= maxSize;
};

// 获取文件大小的可读格式
export const formatFileSize = (bytes) => {
    if (!bytes) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};
