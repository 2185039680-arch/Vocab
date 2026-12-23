# 物理词卡 · College Physics I

<img src="docs/banner.svg" alt="物理词卡：看英文，写中文" width="100%">

[![Static](https://img.shields.io/badge/site-static%20%C2%B7%20no%20build-d97757)](https://2185039680-arch.github.io/Vocab/)
[![Words](https://img.shields.io/badge/words-243-3f6b53)](data.js)
[![Hosted on WorkBuddy](https://img.shields.io/badge/live-WorkBuddy%20Cloud-1f1e1d)](https://physics-vocab-84953.app.workbuddy.host/?sharecode=Q3ICCXFGNE)

给大学物理期末复习做的**英译中术语闪卡**：屏幕给英文术语，你打出中文释义，判分只看“意思对不对”。答错或不认识的词会留到下一轮，直到整组清空。

题库覆盖 243 个物理术语，来自课程公式表与 2020–2025 期末真题里最容易卡住理解的词：**124 个公式概念**、**80 个真题补充**、**39 个常量与单位**。

## 在线使用

| 入口 | 说明 |
| --- | --- |
| **[WorkBuddy 在线版](https://physics-vocab-84953.app.workbuddy.host/?sharecode=Q3ICCXFGNE)** | 完整功能：本地判分 + AI 语义复核 + 登录后云端同步进度 |
| **[GitHub Pages](https://2185039680-arch.github.io/Vocab/)** | 静态镜像：本地判分、本机进度（登录回调只绑定 WorkBuddy 域名，所以这里没有 AI 复核和云同步） |

## 它做了什么

- **看英文，写中文**：提交后毫秒级给出结论；拿不准的同义表述再交给快速模型复核，结果会标明「AI 复核」。
- **错了就重来**：每一轮里答错或不认识的词全部进入下一轮，答对的留在本轮；整轮清空后才会放进下一组新词。
- **循环可调**：自动开始（5 秒倒计时）/ 手动开始 / 不再循环；新循环可以沿用当前范围，也可以只练曾经错过的词。
- **范围与节奏**：全部 / 公式概念 / 真题补充 / 常量与单位；每轮 20、30、50 题或全部剩余词；随机或按章节顺序。
- **词库随手翻**：按类别筛选、按来源或英文搜索，展开看可接受的其他译法与一句辨析提示。
- **学习记录**：作答次数、正确率、已清空进度、掌握度与每一轮的历史。
- **手动改判**：判分是辅助，反馈区可以一键改成「算答对」或「仍加入复习」。
- **进度跟着账号走**：登录 WorkBuddy 后，进度快照会自动保存到账号，换设备登录同一个账号即可接着练。
- **键盘友好**：输入框内 `Enter` 提交，反馈页 `Enter` 进入下一题；桌面与手机都有完整布局。

## 判分逻辑

判分分三层，越靠前越快，越靠后越“懂人话”：

1. **本地规则（即时）**：`grader.js` 先做中文归一化（全半角、标点、常见同义字），再拿你的答案和「参考释义 + 可接受表述」逐一比对：
   - 词义高度重合 → 通过；
   - 命中**对立概念**（如把 speed 写成“速度”、把 elastic collision 写成“非弹性碰撞”、把 frequency 写成“角频率”）→ 直接判错；
   - 在参考释义上**多加了限定词**（如把“静摩擦力”写成“最大静摩擦力”）→ 判错；
   - 只写了半个词、只写单个字、或原样抄英文 → 判错。
2. **AI 语义复核（边界情况）**：只有本地规则拿不准时，才把「英文术语、参考释义、你的回答」发给快速模型，要求只回一行 JSON（`temperature: 0`，流式读取）。超时 3.2 秒或失败就退回本地规则，不打断练习。相同「词 + 答案」会缓存结果。
3. **手动改判**：最终解释权在你。

## 数据与隐私

- 未登录时，所有进度、统计、设置只存在当前浏览器的 `localStorage` 里，不会上传。
- 登录后，同步的是**整份进度快照**（作答统计、当前轮次、历史、设置），写进本站云数据库的 `physics_progress` 表；行级安全策略只允许本人读写自己的那一行。
- AI 复核只发送：英文术语、参考释义、你的中文回答。不发送账号信息，也不发送你的其他进度。
- 判分规则与 AI 都只是复习辅助，释义以你的教材和老师为准。

## 本地运行

不需要构建、不需要安装依赖，任何静态服务器都行：

```bash
# 在仓库根目录
python -m http.server 8000
# 打开 http://localhost:8000
```

直接双击 `index.html` 也能用（脚本与样式都是本地文件，只有 WorkBuddy 云 SDK 走 CDN）。

## 部署

- **GitHub Pages**：仓库已开启 Pages（Source 为 **GitHub Actions**，见 `.github/workflows/pages.yml`），每次推送 `main` 都会自动发布到 <https://2185039680-arch.github.io/Vocab/>。如果你 fork 了本仓库，需要到自己仓库的 **Settings → Pages → Build and deployment** 把 Source 选成 **GitHub Actions**，再在 Actions 页手动运行一次工作流。
- **WorkBuddy 云托管**：发布后的链接由 WorkBuddy 托管，`.cloud` 下的登录、模型、数据库能力都绑定在 `physics-vocab-84953.app.workbuddy.host` 这个域名上。换到其他域名时，`app.js` 顶部的 `CLOUD_CONFIG` 需要换成你自己的云应用配置；`canUseOAuth()` 也只会在这个云服务域名上开放登录，其他域名自动降级为纯本地模式。

## 目录结构

```
.
├── index.html              # 单页骨架：导航 + 四个视图 + 账号浮层 + 确认弹窗
├── styles.css              # 暖纸色 + 墨色 + 一点陶土橙（Claude 风格的浅色调）
├── data.js                 # 词库：英文、参考释义、可接受表述、类别、来源、辨析提示
├── grader.js               # 本地判分：归一化、同义覆盖、对立概念检测、包含关系处理
├── app.js                  # 状态机（轮次/循环/掌握度）、渲染、AI 复核、云端同步
├── docs/banner.svg         # 本 README 的横幅
└── .github/workflows/pages.yml
```

| 文件 | 大致职责 |
| --- | --- |
| `data.js` | 纯数据。`window.PHYSICS_WORDS` 每项含 `term / zh / alt / group / chapter / source / note`，`alt` 用 `|` 分隔；`zh` 用 `；` 分隔多个义项，第一个是主释义。 |
| `grader.js` | 纯函数。`PhysicsGrader.gradeLocal(word, answer)` 返回 `decision / fallbackCorrect / reason / sim / cover / conflict`。 |
| `app.js` | 阅读顺序：持久化 → 云同步 → 轮次状态机 → 答题与判分 → AI 与账号 → 各页渲染 → 事件绑定。 |
| `styles.css` | 所有主题变量集中在 `:root`，改配色只动那几十行。 |

## 词库怎么维护

- 加一个词：在 `data.js` 末尾按同样格式追加一行 `["英文术语", "主释义；第二义项", "可接受表述|同义写法", "core|exam|constants", "章节或真题", "来源", "一句辨析提示"]`，重新数一下 README 和开始页里的总数即可。
- `alt` 里可以放心写同义表述和常见误写，判分器会去掉与主释义重复的条目；但不要把**另一个概念**写进 `alt`。
- 改完建议在浏览器控制台跑一遍：`__PHYSICS_VOCAB__.gradeLocal("w001", "你的答案")`，或直接手动答几题看反馈。

## 技术栈

原生 HTML / CSS / JavaScript，零框架、零构建；[WorkBuddy Cloud SDK](https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js) 提供登录、模型与数据库能力。桌面与移动端响应式，支持 `prefers-reduced-motion`。

---

如果这个词卡帮你少错了一个词，那它就值了。
