# Star Map Prints

<p align="center"><em>✦ 献给云逸 ✦</em></p>

[English](README.md) | 中文

为任意地点、任意时刻，生成一张真实星空的艺术海报。
在线地址：<https://01iverx.github.io/star-map-prints/>

## 功能

- **真实星空。** 5000 多颗星表恒星（到 6 等）按所选日期做岁差修正，再用 [Astronomy Engine](https://github.com/cosinekitty/astronomy) 转换到当地地平坐标。太阳、月亮（真实月相和亮面朝向）和五颗肉眼行星来自同一星历。只画地平线以上的天体。
- **当地时间正确。** 输入的时间按出生地的当地时间理解。时区按经纬度自动查出，夏令时的跳变和重叠都有处理。
- **三种版式。** 经典（纯圆星空）、星图集（方位环、图例、月相、太阳星座）、典藏（刻度环、十六方位、双线框）。
- **五套配色、两种字体、可开关的图层**，海报文字可选中文或英文。
- **输出用途** 让同一个设计适配不同的复制方式：

| 用途 | 适用 | 调整内容 |
|---|---|---|
| 屏幕 | 手机、显示器 | 颜色原样，2400 px PNG 或 SVG |
| 照片冲印 | 冲印店、相纸 | 300 dpi JPEG/PNG，略提暗部，细线加粗 |
| 印刷厂 | 胶印、大幅面 | 带 3 mm 出血和裁切线的 PDF，线宽和透明度满足网点印刷 |
| 家用打印机 | 办公室、喷墨 | 白纸深墨，不会整页铺墨 |

导出时嵌入按需裁剪的网页字体，SVG、PNG、JPEG、PDF 与预览一致。PDF 分条渲染，大尺寸也保持 300 dpi。

## 视图

星图采用以天顶为中心的方位等距投影：地平线以上的整个天穹，相当于躺下仰望、头朝北。所以东在左边。

## 开发

```bash
npm install
npm run dev       # http://127.0.0.1:5173/star-map-prints/
npm test          # 时区、天文和格式化测试
npm run build     # 类型检查 + 生产构建到 dist/
npm run catalog   # 从 d3-celestial 重新生成 src/data/sky.json（需联网）
```

## 部署

`.github/workflows/deploy.yml` 在每次推送到 `main` 时测试、构建并把 `dist/` 发布到 GitHub Pages。PR 只构建和测试。
首次需要在仓库设置里把 **Pages → Source** 设为 **GitHub Actions**。

## 致谢

- 恒星、星座和银河数据：Olaf Frohn 的 [d3-celestial](https://github.com/ofrohn/d3-celestial)（BSD-3-Clause），恒星来自 HYG 数据库。
- 星历：[Astronomy Engine](https://github.com/cosinekitty/astronomy)（MIT）。
- 地点搜索：[Open-Meteo 地理编码](https://open-meteo.com/en/docs/geocoding-api)（GeoNames，CC BY 4.0），备用 [OpenStreetMap Nominatim](https://nominatim.org/) © OpenStreetMap 贡献者。
- 时区：[@photostructure/tz-lookup](https://github.com/photostructure/tz-lookup)。
- 字体：Cormorant Garamond、Jost、Noto Serif SC、Noto Sans SC（SIL OFL），经 Google Fonts 提供。
- 篆书：[崇羲篆體](https://xiaoxue.iis.sinica.edu.tw/chongxi/) © 中央研究院，[CC BY-ND 3.0 TW](https://creativecommons.org/licenses/by-nd/3.0/tw/)。字体文件原样放在 `public/fonts/`，未做任何修改；授权见 `public/fonts/LICENSE-chongxi_seal.txt`。

MIT © 01iverx
