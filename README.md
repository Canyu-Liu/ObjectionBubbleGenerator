# 异议气泡制作器

快速生成仿逆转裁判风格的文字气泡。

## 在线体验

https://objection.yvfox.com/generate/

## 关于内置字体与素材
出于版权与仓库体积考虑，以下运行所需的静态资源**未包含在本仓库中**，需自行准备并放入 `public/` 对应位置：

| 资源 | 路径 | 说明 |
| --- | --- | --- |
| 分片字体 | `public/fonts/*.woff2` | 文件名与 `src/assets/*-font.css` 中 `/fonts/...` 的引用一一对应（字体需先分片） |
| 气泡底图 | `public/bubbles.webp`、`bubbles2.webp`、`bubbles3.webp` | 分别对应"逆转裁判 / 大逆转裁判 / 无"三种气泡样式；缺失时画布回退为 1000×600 默认尺寸 |
| Logo | `public/logo.webp` | 页头桌面端与移动端各引用一次 |
| 素材库图片 | `public/` 根目录，文件名见清单 | 由 `public/materials.json` 清单列出 |

素材清单 `public/materials.json` 支持两种条目写法：

```json
{
  "files": [
    "item-Badge.webp",
    { "file": "role-PhoenixWright.webp", "name": "Phoenix Wright", "category": "role" }
  ]
}
```

- 推荐使用 `{ file, name, category }` 对象写法：直接展示指定名称与分类，不发额外请求。
- 纯文件名字符串为兼容写法：会逐文件 `HEAD` 探测存在性，并按 `item-`/`role-` 前缀解析分类、从驼峰文件名解析显示名。

## 开发

```sh
npm install
npm run dev        # 本地开发
npm run lint       # ESLint
npm run type-check # vue-tsc 类型检查
npm run build      # 生产构建
```

## 部署

```sh
npm run build
```

位于ExportDialog.vue的startProgress不是必须的，导出图像并不需要等待。   
为什么要加个进度条？因为我想让别人停下来看一眼这个弹窗（） 

```js
//进度条
const startProgress = () => {
    progress.value = 0;
    isComplete.value = false;
    const totalDuration = 2000; // 总时长2秒
    const intervalTime = 100; // 每100ms增加一次
    const steps = totalDuration / intervalTime; // 总步数
    const increment = 100 / steps; // 每步增加的百分比

    interval.value = setInterval(() => {
        if (progress.value < 100) {
            progress.value += increment;
            if (progress.value >= 100) {
                progress.value = 100;
                isComplete.value = true;
                clearInterval(interval.value);
                emit('start-export'); // 进度完成后触发导出事件（其实导出根本不需要等）
            }
        }
    }, intervalTime);
};
```

## 许可证
项目采用GPL-3.0开源，详细内容请查看[LICENSE](./LICENSE)文件。