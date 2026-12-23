# Userscripts

个人维护与推荐使用的油猴（Tampermonkey）脚本集合。

## 脚本列表

| 脚本 | 维护方式 | 匹配站点 | 安装链接 | 说明 |
| --- | --- | --- | --- | --- |
| **X Viral Monitor Minimal Badge** (`v0.3.4`) | 自行维护（基于 [Icy-Cat/x-viral-monitor](https://github.com/Icy-Cat/x-viral-monitor) MIT 改版） | `x.com`、`pro.x.com` | [GitHub Raw 安装](https://raw.githubusercontent.com/OiAnthony/userscripts/main/scripts/x-viral-monitor-minimal-badge/x-viral-monitor.user.js) · [jsDelivr 镜像](https://cdn.jsdelivr.net/gh/OiAnthony/userscripts@main/scripts/x-viral-monitor-minimal-badge/x-viral-monitor.user.js) | 在 X 页面显示推文传播速度徽章与悬浮/侧栏停靠榜单，适配 2026 新版 x-web Relay/Tailwind DOM 与 `api.x.com/graphql`，并过滤推广推文。 |
| **Twitter/X Media Downloader** | 跟踪上游（[ChinaGodMan/UserScripts](https://github.com/ChinaGodMan/UserScripts)） | `x.com`、`twitter.com` | [上游直装](https://raw.githubusercontent.com/ChinaGodMan/UserScripts/main/twitter-media-downloader/twitter-media-downloader.user.js) | 一键下载 X / Twitter 视频与图片，支持批量自动打包为 ZIP。 |

## 效果预览

### X Viral Monitor Minimal Badge

在时间线推文右侧显示分级传播速度徽章（`🔥` 爆款 / `🚀` 蹿升 / `🌱` 常规），并在右侧栏停靠展示「本页热点」完整排行与点击联动定位连线：

![X Viral Monitor Minimal Badge 预览](assets/x-viral-monitor-minimal-badge.png)

### Twitter/X Media Downloader

在包含视频或图片的推文操作栏右侧添加一键下载按钮（右下角高亮 `↓` 图标）：

<img src="assets/twitter-media-downloader.png" alt="Twitter/X Media Downloader 预览" width="600" />

## 安装步骤

1. 在浏览器中安装用户脚本管理器，推荐 [Tampermonkey](https://www.tampermonkey.net/)（也兼容 Violentmonkey / ScriptCat）。
2. **开启用户脚本权限（Chrome / Edge / Aside 等 Chromium 浏览器必需）**：
   - 打开浏览器扩展管理页，进入 Tampermonkey 详情页，开启 **「允许用户脚本（Allow User Scripts）」**（旧版 Chromium 需开启扩展页右上角的「开发者模式」）。
3. 点击上方表格中的 **安装链接**，在 Tampermonkey 弹出的页面点击「安装」即可。

## 维护说明

- 自维护脚本头部已配置 `@updateURL` 与 `@downloadURL` 指向本仓库 `main` 分支；后续更新只需递增 `@version` 并推送到 `main`，已安装用户的 Tampermonkey 即可自动检查更新。
- 跟踪上游的脚本不在本仓库拷贝源码，直接由用户从上游链接安装并跟随上游更新。
