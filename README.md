# NewHU

NewHU is an Android-first React Native and Expo client focused on reading,
offline content, and on-device recommendation experiments.

## Development

```sh
# Checkout both pinned component repositories (local Mac setup).
bash scripts/init-components.sh
npm ci
npm run android
```

### Component repositories

NewHu is the app repository. The following directories are independent Git
repositories checked out as submodules, not copies of the application:

- `project/react-native-hyper-ui`: UI, theme tokens and motion.
- `project/react-native-liquid-glass`: native optics, React Native adapter,
  independent Android example and renderer research branches.

See [repository layout and local setup](docs/development/component-repositories.md).
NewHu keeps its existing local `file:` package dependencies. `npm ci` builds both
libraries in dependency order; run `npm run components:build` after changing them.
Run `npm run components:check` for reusable-library tests.

Use `npm run check` before committing: it runs typecheck, lint, the tsx tests
and the Python performance gates. `npm run lint`, `npm run typecheck`,
`npm test` and `npm run test:gates` still work on their own.

`npm install` patches `node_modules/liquid-glass-kit` through
`scripts/apply-native-patches.mjs`. The patch implementation and patches live in the independent
`project/react-native-liquid-glass` repository and are applied in order; a tree
that already carries them is detected and skipped, so reinstalling on a built
checkout is safe.

The login flow uses the local `expo-cookie-storage` Android module, backed by
`android.webkit.CookieManager`, to read the WebView cookie header including
HttpOnly session cookies and to clear WebView cookies on logout.

## Current status

已落地的主要能力：

- [x] 评论区与正文切换、子评论、评论回复、问题页与评论图片查看。
- [x] 首页普通 / 卡片 / 瀑布流三种显示模式。
- [x] 知乎内容搜索与首页分享。
- [x] 本地已推送列表与重复推荐过滤。
- [x] SQLite 内容缓存、批量离线缓存、离线首页与存储管理。
- [x] 稍后阅读：详情页快速加入、可拖动悬浮球、多页面式列表、本地持久化。
- [x] Product V1 本地推荐：Tiny Encoder、兴趣画像、搜索种子、破圈与高质量策略。
- [x] Product V1 推荐原因解释：首页/详情展示兴趣命中、语义匹配、质量信号与破圈原因，并随 Feed 本地持久化。
- [x] 本地 AI 写作特征检测：TAIDTF1 模型、设置开关、首页/详情页“疑似 AI”胶囊。
- [x] AI 检测三档标定灵敏度：保守 / 平衡 / 高召回，使用冻结模型报告中的正式 operating points。
- [x] 本地内容领域识别：首页与详情页支持最多 3 个不同颜色的领域胶囊。
- [x] 登录 Cookie 原生桥接：本地 `expo-cookie-storage` 直接使用 Android `CookieManager`，已移除停止维护的第三方 Cookie 包。
- [x] 阅读进度：SQLite 本地保存当前/最大滚动进度与已读完状态，未读完内容再次打开时自动恢复阅读位置。
- [x] 本地划线、摘录和笔记：WebView 精确选区持久化，支持划线/摘录/笔记、原文定位与删除，并保存标题、作者、来源链接和时间。
- [x] 知识卡片：标注一键生成卡片，保留原文快照与来源，支持我的理解、标签、复习状态、全局管理和回到原文。
- [x] 回答/文章基础导出能力。

## Roadmap

### P0 — 当前收尾

- [ ] Android 真机回归：覆盖稍后阅读、AI 检测、领域胶囊、三种首页模式、暗色主题和离线切换。
- [x] 领域识别结果持久缓存，避免 App 重启后对同一内容重复跑 Tiny Encoder。
- [x] 领域识别调度优化：可见卡片优先、离屏任务低优先级/可取消，减少首页胶囊延迟。
- [x] 推荐原因解释：复用 Product V1 的兴趣命中、semantic score、质量信号和破圈信息。
- [x] 已移除停止维护的 `@react-native-cookies/cookies`，改用本地 Android Cookie bridge。

### P1 — 阅读体验

- [x] 阅读进度：记录每篇文章/回答的滚动位置、已读完状态并支持继续阅读。
- [x] 本地划线、摘录和笔记：保存出处、标题、作者、链接和时间。
- [x] 知识卡片：原文摘录、我的理解、标签、复习状态，并与笔记联动。
- [x] 本地全文搜索：覆盖已读、收藏、离线缓存、稍后阅读、笔记和评论草稿；支持知识卡片与离线评论命中、来源胶囊和结果回跳。
- [x] 稍后阅读增强：可选离线正文保存、批量管理、排序与已读状态。
- [x] 评论区增强：作者评论高亮、作者回复聚合、高赞/争议/认真讨论筛选；争议仅按回复/点赞结构信号判断，不做情绪或立场推断。
- [x] 评论回复表情与回复辅助：82 个知乎表情支持光标/选区插入，提供离线可用的常用回复辅助短语，并继续复用实时草稿与离线发送队列。

### P2 — AI 与推荐

- [x] 文章/回答 AI 分析面板：设置中可配置 OpenAI 兼容 Base URL / API Key / 模型并自动获取模型列表；详情页 AI 小球按需分析总结、关键词、核心观点、信息密度、收藏价值、AI 写作特征风险、综合评价和需核实点。
- [x] AI 摘要第一版：详情页“本地摘要”完全在本机从正文提取小标题、稳定关键词和代表性核心句，不调用外部 API。
- [x] AI 摘要第二版：外部可选模型一次请求同时生成一句话总结、严格 3 条核心观点、反方/反例视角和适合谁看，并复用现有 AI 分析面板。
- [x] 内容质量评分：AI 同一次正文分析给出结构清晰度、标题党风险、广告/软文风险和模板化程度；评论区质量基于本地/首屏真实评论样本独立评分，评论正文不发送给外部模型。
- [ ] 推荐反馈细化：多看这个、少看这个、很有价值、不感兴趣、不是我想看的。
- [ ] 今日知识流：强相关、破圈、高质量长文和短内容的每日聚合。
- [ ] 阅读画像：最近 7 天阅读/收藏领域、高质量内容比例、兴趣变化趋势。
- [ ] 每日内容通知与本地推荐推送。
- [ ] 当前文章聊天：只围绕当前文章、收藏和笔记进行问答。

### P3 — UI、性能与工程

- [ ] 实现真正的 ColorOS palette；当前 `coloros.ts` 仍复用 HyperOS tokens。
- [ ] 实现真正的 Liquid Glass 主题与 glass surface tokens；当前仍为结构占位。
- [ ] 安装包大小、启动速度、首页内存与长列表性能优化。
- [ ] 统一设置页与高级功能的信息架构。
- [ ] 建立更完整的真机 smoke / regression 测试清单。

## Reusable UI package

The extracted HyperOS-inspired React Native components live in [project/react-native-hyper-ui](project/react-native-hyper-ui/README.md). NewHu consumes this package through a local file dependency while its npm package metadata and build outputs are prepared.
