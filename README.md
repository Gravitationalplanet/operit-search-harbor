# 拾光 · 综合搜索

<img src="search_harbor/resources/logo.svg" width="72" align="right" alt="拾光">

Search Harbor 是一款适用于 Operit 2 的原生搜索插件。搜到几篇资料后，可以勾选其中一到六篇，读原文、对照同一字段，再把结果复制到表格里。也可以让 AI 直接调用这七个工具。

[下载 1.2.2 预发布安装包](https://github.com/Gravitationalplanet/OperitForge/releases/download/preview-search-harbor-v1.2.2/local-operit-search-harbor-v1.2.2.toolpkg) · [使用说明](search_harbor/README.md) · [TypeScript 源码](search_harbor/src) · [离线测试](search_harbor/tests/run.cjs)

## 第一次使用

在 Operit 2 导入 `.toolpkg`，从侧边栏或工具箱打开拾光。进入「账号」选择已在用的平台，添加自己的 API Key。配置一家即可开始。使用喜鹊还需要自己的网关地址。

可以先试一句「帮我找两篇介绍 CSS Grid 的文档，列出处，再读第一篇」。要比较多份资料，可以在面板勾选结果，打开「字段对照」，填入原文里的字段名。字段匹配在本地完成，遇到截断或未匹配的内容请回到原文核对。

| 工具 | 适合做什么 |
| --- | --- |
| `search` | 选来源、限定网站、合并同一网址，按需补搜 |
| `fetch` | 提取正文，按来源和偏移量继续阅读 |
| `site_map` | 查看网站目录，再挑选需要的页面 |
| `batch_read` | 批读网页或公开 PDF，提取字段并保留原文行号 |
| `images` | 搜索图片，查看来源和预览 |
| `answer` | 生成附引用的综述，方便回查原文 |
| `status` | 查看本机账号可用性和用量，按需刷新余额 |

支持 Tavily、Exa、Firecrawl、AnySearch、TinyFish、Crawl4AI、喜鹊和知乎。各平台能力不同，知乎仅用于检索。查询词或链接会发送给选中的服务商，图片预览会访问图片原站。缓存默认关闭，融合、补搜、批读和续读可能额外计费。反馈问题时请移除密钥、网关和个人查询记录。

## 从源码构建

使用 Node.js 22 或 24、npm 10 以上和 Python 3.10 以上。在仓库根目录运行以下两行。

```sh
npm ci --prefix compiler --ignore-scripts --no-audit --no-fund
python3 -B build.py --verify
```

首次构建需要访问 npm 和 GitHub。`prepare.py` 从 [Operit 2 官方仓库](https://github.com/AAswordman/Operit2/tree/47bbc9c5be94d4f203f6c562247774c9fc2db366/plugins/types/v201) 获取 ToolPkg API 2.0.1 的类型声明，并逐文件核对 `sdk.lock.json`。编译器锁定为 TypeScript 5.9.3。测试用模拟宿主和网络响应，运行时无需真实账号。

生成文件位于 `artifacts/search_harbor-1.2.2.toolpkg`。`--verify` 比对 [参考安装包的 SHA-256](SHA256SUMS)。参考环境为 Linux、Node.js 24 和 Python 3.12，不同系统的换行和压缩库可能影响归档字节。修改源码后用 `python3 -B build.py` 编译、测试和打包，单独重跑测试用 `node search_harbor/tests/run.cjs`。

## 代码导览

- [engine.ts](search_harbor/src/engine.ts) 处理平台请求、结果解析、排序和去重。[service.ts](search_harbor/src/service.ts) 负责账号、缓存、用量和失败回退。
- [extras.ts](search_harbor/src/extras.ts) 处理批读、图片、目录和综述。[compare.ts](search_harbor/src/compare.ts) 匹配字段并生成表格。
- [panel.ts](search_harbor/src/panel.ts) 和 [harbor.ts](search_harbor/src/harbor.ts) 实现原生界面与插画。[main.ts](search_harbor/src/main.ts) 注册入口，[tools.ts](search_harbor/src/tools.ts) 声明 AI 工具。

插件 ID 为 `local.operit.search_harbor`，工具包名为 `search_harbor`。提交源码不会自动发布。向 Operit 市场引用 GitHub Release 时，由市场发布者本人创建 Release，附上与本地安装件一致的 `.toolpkg`。GitHub Actions 机器人创建的 Release 无法通过市场的发布者校验。
