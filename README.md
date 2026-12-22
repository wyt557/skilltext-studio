# 译技 SkillText · 游戏技能描述模板化翻译助手

> 把英文技能描述，译成中文玩家习惯的写法。

一个面向游戏本地化译者的**模板化翻译辅助工具**：粘贴英文技能 / 状态 / 被动描述，自动按中文游戏文本的句式习惯给出**可编辑的中文初译草稿**，并把每一条语序调整、术语取舍的理由摊开给你看。

纯静态网页，**零后端、零构建、零第三方库、零网络请求**，双击 `index.html` 就能用，也可以直接托管到 GitHub Pages。

![工作台首屏](screenshots/01-workbench.png)

---

## 一、项目简介

### 1. 要解决的小问题

游戏里的技能与状态描述是一种高度**公式化**的受控文本：句子结构重复、术语固定、数值密集。英译中时，译者几乎每一条都要重复做同样的判断：

| 难点 | 英文原文 | 直译的问题 | 中文习惯写法 |
| --- | --- | --- | --- |
| 语序重排 | Deals 150 magic damage **to the target** | "造成150点魔法伤害对目标" | 对目标造成150点魔法伤害 |
| 术语固定 | attack damage / stun | "攻击伤害" / "击晕、昏迷"混用 | 攻击力 / 眩晕（全篇统一） |
| 数值格式 | 120% attack damage / 4 meters | "120%攻击伤害" / "4米内" 量词缺失 | 相当于攻击力120% / 4米内 |
| 代词指代 | stuns **it** for 1.5 seconds | "眩晕它1.5秒" | 使其眩晕1.5秒 |
| 时长后置 | slows them by 30% **for 2 seconds** | 时长夹在句中 | 使其减速30%，持续2秒 |
| 触发条件 | **Every third attack** deals… | 条件留在句尾或丢掉 | 每第3次攻击…… |
| 参数行 | **Cooldown: 12 seconds.** | 格式、单位不统一 | 冷却时间：12秒。 |

这类文本数量大、句式雷同、容错率低（术语错一个，整部游戏都不一致），但又**不需要译者的文学创造**——正好适合用"模板 + 术语表"的方式做半自动初译。

### 2. 这个项目做了什么

**译技 SkillText** 用一套透明的规则引擎（受控语言 + 基于规则的机器翻译思路），把一条英文技能描述拆成"触发条件 → 事件 → 槽位 → 中文句式"，再按内置的 13 类句式模板和 80 条固定译名重组为中文草稿：

```
Deals 150 magic damage to the target and stuns it for 1.5 seconds.
        ↓
对目标造成150点魔法伤害，并使其眩晕1.5秒。
```

它给出的是**初译草稿**，不是终稿：每条结果都附带「语序与术语说明」，解释为什么这么排、术语取自哪个词条；译文框可以直接改，改完可以单条复制、全部复制或导出 CSV。遇到不认识的句式，它**不硬译**，而是明确标出"未识别片段"，交还给译者。

---

## 二、功能介绍

### 1. 翻译工作台

![翻译结果区](screenshots/02-results.png)

- **批量输入**：每行一条英文技能描述，支持整表粘贴；默认开启自动翻译（180 ms 防抖），也可以关掉后手动点「翻译成中文」。
- **结构化结果卡片**：每条结果展示英文原文、命中模板编号与名称（如 `T01 固定伤害`）、匹配状态、中文草稿、抽取出的槽位（数值 / 类型 / 目标 / 效果 / 时长……）、以及「语序与术语说明」。
- **三种匹配状态**，不骗人：

  | 状态 | 含义 | 界面表现 |
  | --- | --- | --- |
  | 完全匹配 `100%` | 整句被模板 + 词表完整覆盖 | 绿色状态点，可直接采用或微调 |
  | 部分匹配 | 部分片段命中，剩余片段未识别 | 黄色状态点，给出覆盖率，并标出"未识别片段" |
  | 未识别 `0%` | 没有任何可用的句式模板 | 红色状态点，不生成译文，提示人工处理 |

  ![部分匹配与未识别](screenshots/07-mixed-status.png)

- **草稿可编辑**：每个中文草稿框都能直接改；改动后出现「恢复建议译文」，可以一键回到引擎原稿。
- **复制与导出**：单条复制、复制全部译文（只复制非空草稿）、导出 CSV（含 BOM，Excel 打开不乱码；字段为序号、英文原文、中文译文、匹配状态、覆盖率、命中模板、未识别提示）。
- **统计条**：条目总数、完全匹配数、部分匹配数、未识别数、平均覆盖率。

### 2. 句式模板库（13 类）

内置 13 类英文技能描述的高频句式，每类给出英文骨架、中文骨架和改写要点：

| 编号 | 模板 | 分类 | 英文骨架 → 中文骨架 |
| --- | --- | --- | --- |
| T01 | 固定伤害 | 伤害 | Deals N <type> damage to X → 对X造成N点<type>伤害 |
| T02 | 百分比伤害 | 伤害 | Deals N% <stat> as <type> damage to X → 对X造成相当于<stat>N%的<type>伤害 |
| T03 | 控制与状态 | 状态 | Stuns X for D → 使X眩晕D |
| T04 | 治疗与恢复 | 恢复 | Heals X for N health (over D) → (在D内)为X恢复N点生命值 |
| T05 | 护盾 | 防御 | Grants X a shield that absorbs N damage for D → (为X)提供一个可吸收N点伤害的护盾，持续D |
| T06 | 属性增减 | 增益/减益 | Increases X's <stat> by N% for D → 使X的<stat>提高N%，持续D |
| T07 | 冷却缩减 | 参数 | Reduces the cooldown of X by N seconds → 使X的冷却时间缩短N秒 |
| T08 | 持续伤害 | 伤害 | Burns X for N damage per second over D → 使X灼烧，在D内每秒受到N点伤害 |
| T09 | 位移 | 动作 | Teleports / Dashes / Leaps to X → 传送到X / 向前突进 |
| T10 | 击退与击飞 | 控制 | Knocks X back N meters / into the air → 将X击退N米 / 击飞 |
| T11 | 触发与被动 | 句式 | Every third attack / Attacks have a N% chance to / On hit / Passive: … → 每第3次攻击…… / 攻击有N%的几率…… / 命中时…… / 被动：…… |
| T12 | 技能参数行 | 参数 | Cooldown: D. Mana Cost: N. → 冷却时间：D；法力消耗：N。 |
| T13 | 多效果并置 | 句式 | 事件1 and 事件2 → 事件1，并事件2 |

![模板库](screenshots/03-templates.png)

### 3. 术语词表（7 组 · 80 条）

![术语词表](screenshots/04-glossary.png)

| 分组 | 条目数 | 说明 |
| --- | --- | --- |
| 伤害类型 | 12 | 统一"××伤害"的表达；attack damage 不是"攻击伤害" |
| 控制与状态 | 16 | 同一效果全篇用同一个词；默认采用表中译名 |
| 属性与资源 | 15 | 数值型描述里的高频词，注意属性名与资源名区分 |
| 目标与指代 | 9 | 英文靠介词带出目标，中文常需前置；代词统一用"其" |
| 范围与形状 | 7 | 范围、形状短语在中文里统一放到目标前面 |
| 单位与数值 | 9 | 数字与单位之间不加空格；百分比保留 |
| 触发与参数 | 12 | 触发条件句首化，参数行按"标签：数值"直译 |

词表页支持即时搜索（英文、中文、备注均可匹配），词条同步作用于工作台的自动抽取与术语替换。

### 4. 关于项目页

![关于项目](screenshots/05-about.png)

包含项目简介、问题分析、五步解决思路、为什么是"辅助翻译"而非"替代译者"、运行说明与部署步骤、局限与改进方向、数据与版权说明，并实时显示当前站点的访问网址。

### 5. 其他

- 响应式布局，手机端（导航折叠、单列卡片）可用：

  <img src="screenshots/06-mobile.png" alt="移动端" width="300">

- 无追踪、无埋点、无 `localStorage`，不保存用户输入的任何文本。
- 不依赖任何 CDN、字体文件或第三方脚本，断网可用。

---

## 三、运行说明

### 方式 A：在线使用（GitHub Pages）

仓库开启 GitHub Pages 后，访问：

```
https://<你的 GitHub 用户名>.github.io/<仓库名>/
```

例如仓库名为 `skilltext-studio` 时，网址为 `https://<你的 GitHub 用户名>.github.io/skilltext-studio/`。

### 方式 B：本地直接打开

下载或克隆本仓库，双击 `index.html`，用 Chrome / Edge / Firefox / Safari 等现代浏览器打开即可。项目没有构建步骤，也不需要安装依赖。

### 方式 C：本地起一个静态服务器（可选）

```bash
# 在项目目录下
python -m http.server 8080
# 然后浏览器访问 http://localhost:8080
```

---

## 四、部署到 GitHub Pages

### 通过网页操作

1. 在 GitHub 新建一个公开仓库，例如 `skilltext-studio`（不要勾选自动生成 README，避免冲突）。
2. 把本文件夹里的全部文件上传到仓库根目录：`index.html`、`data.js`、`engine.js`、`app.js`、`assets/`、`screenshots/`、`README.md`、`LICENSE`、`.gitignore`。
3. 打开仓库的 **Settings → Pages**。
4. 在 **Build and deployment** 中，Source 选择 **Deploy from a branch**，Branch 选择 **main**，目录选择 **/ (root)**，点击 **Save**。
5. 等待约 1 分钟，页面顶部会出现 `Your site is live at https://<用户名>.github.io/skilltext-studio/`，即为可提交的网站网址。

### 通过 Git 命令行

```bash
cd skilltext-studio
git init
git add .
git commit -m "feat: 译技 SkillText 游戏技能描述模板化翻译助手"
git branch -M main
git remote add origin https://github.com/<你的用户名>/skilltext-studio.git
git push -u origin main
```

推送完成后按上面的第 3–5 步开启 Pages 即可。

> 小提示：仓库根目录就是站点根目录，`index.html` 必须在根目录下，Pages 才能直接打开；仓库名使用英文（如 `skilltext-studio`），网址里不容易出现转义问题。

---

## 五、项目结构

```
skilltext-studio/
├── index.html            # 页面结构：工作台 / 模板库 / 词汇表 / 关于
├── assets/
│   └── style.css         # 全部样式与响应式布局
├── data.js               # 术语词表、13 类句式模板、18 条示例句
├── engine.js             # 模板化翻译引擎（规则 + 词表，纯函数，无 DOM 依赖）
├── app.js                # 界面交互：渲染、编辑、复制、导出 CSV、路由
├── screenshots/          # README 与项目说明用截图
├── README.md             # 本文件
├── LICENSE               # MIT 许可证
└── .gitignore
```

四个核心脚本各管一件事，互不缠绕：

- `data.js`：只放数据（词表、模板、示例），想加术语改这里就行。
- `engine.js`：只做翻译，输入一行英文、输出结构化结果对象，不碰页面。
- `app.js`：只做界面（渲染、事件、复制、导出、hash 路由）。
- `index.html` + `assets/style.css`：静态结构与样式。

加载顺序：`data.js` → `engine.js` → `app.js`（普通 `<script>` 标签，无模块打包）。

---

## 六、工作原理

引擎处理一行文本的五个步骤：

| 步骤 | 做什么 | 例子 |
| --- | --- | --- |
| 1. 识别触发与主体 | 识别被动 / 主动前缀和触发条件，中文条件句首化 | `Passive: Every 3 seconds,` → 被动：每3秒 |
| 2. 抽取事件 | 按模板逐条匹配句子中的动作片段（伤害、状态、治疗、护盾、属性、冷却、位移、击退……） | `Deals 150 magic damage`、`stuns it for 1.5 seconds` |
| 3. 抽取槽位 | 从事件中取出数值、单位、伤害类型、目标、持续时间、触发条件等槽位 | 数值 150点 / 类型 魔法伤害 / 目标 目标 / 效果 眩晕 / 时长 1.5秒 |
| 4. 术语转换 | 按词表把每个槽位替换为固定中文译名，补齐量词和格式 | magic damage → 魔法伤害；150 → 150点 |
| 5. 中文句式重组 | 按中文"对象＋范围在前、结果在后"的语序拼接事件，多事件用"，并"连接 | 对目标造成150点魔法伤害，并使其眩晕1.5秒。 |

选择规则引擎而不是调用机器翻译模型，有三个考虑：

1. **可控**：术语永远取自词表，不会这次译"眩晕"下次译"击晕"；
2. **可解释**：每一条语序与术语说明都能追溯到具体规则或词条，正好适合当"辅助翻译"的教学案例；
3. **可离线**：纯前端单页，不需要任何密钥、接口或网络，双击即可运行，托管到 GitHub Pages 也是零成本。

### 输出结构

`SkillEngine.translateLine(source)` 返回：

```js
{
  source: "Deals 150 magic damage to the target and stuns it for 1.5 seconds.",
  draft: "对目标造成150点魔法伤害，并使其眩晕1.5秒。",
  status: "ok",            // "ok" 完全匹配 | "partial" 部分匹配 | "unknown" 未识别 | "empty" 空行
  coverage: 100,           // 覆盖率（%）
  templates: ["T01", "T03"],
  slots: [ /* 槽位列表 */ ],
  notes: [ /* 语序与术语说明 */ ],
  warnings: [ /* 未识别片段等提示 */ ]
}
```

`SkillEngine.translateBatch(text)` 按行批量翻译并汇总统计；`SkillEngine.summarize(results)` 返回总数、各状态数量与平均覆盖率。

---

## 七、支持的句式示例

以下 18 条均由引擎实际跑通（完全匹配 100%），前 12 条是打开页面时的默认示例：

| # | 英文原文 | 中文草稿 |
| --- | --- | --- |
| 1 | Deals 150 magic damage to the target and stuns it for 1.5 seconds. | 对目标造成150点魔法伤害，并使其眩晕1.5秒。 |
| 2 | Restores 200 health to the target ally and increases their movement speed by 20% for 3 seconds. | 为目标友方恢复200点生命值，并使其移动速度提高20%，持续3秒。 |
| 3 | Grants a shield that absorbs 300 damage for 4 seconds. | 获得一个可吸收300点伤害的护盾，持续4秒。 |
| 4 | Reduces the cooldown of all abilities by 2 seconds. | 使所有技能的冷却时间缩短2秒。 |
| 5 | Every third attack deals 60 bonus physical damage to all enemies in a cone in front of you. | 每第3次攻击对前方锥形区域内的所有敌人造成60点额外物理伤害。 |
| 6 | Teleports to the target location and silences all enemies within 5 meters for 2 seconds. | 传送到目标位置，并使5米内的所有敌人沉默2秒。 |
| 7 | Deals 80 magic damage to all enemies within 4 meters and slows them by 30% for 2 seconds. | 对4米内的所有敌人造成80点魔法伤害，并使其减速30%，持续2秒。 |
| 8 | Heals the lowest health ally for 250 health over 3 seconds. | 在3秒内为生命值最低的友方目标恢复250点生命值。 |
| 9 | Deals 120% attack damage as physical damage to the target. | 对目标造成相当于攻击力120%的物理伤害。 |
| 10 | Attacks have a 25% chance to deal 40 bonus fire damage to nearby enemies. | 攻击有25%的几率对附近的敌人造成40点额外火焰伤害。 |
| 11 | Passive: Every 3 seconds, deals 45 true damage to all enemies within 6 meters. | 被动：每3秒对6米内的所有敌人造成45点真实伤害。 |
| 12 | Cooldown: 12 seconds. Mana Cost: 60. | 冷却时间：12秒；法力消耗：60。 |
| 13 | Burns the target for 30 damage per second over 3 seconds. | 使目标灼烧，在3秒内每秒受到30点伤害。 |
| 14 | Increases the target's armor by 30% for 4 seconds. | 使目标的护甲提高30%，持续4秒。 |
| 15 | Dashes forward and grants a shield that absorbs 120 damage for 2 seconds. | 向前突进，并获得一个可吸收120点伤害的护盾，持续2秒。 |
| 16 | Knocks the target back 3 meters and stuns it for 1 second. | 将目标击退3米，并使其眩晕1秒。 |
| 17 | Slows all enemies within 4 meters by 40% for 1.5 seconds. | 使4米内的所有敌人减速40%，持续1.5秒。 |
| 18 | Stuns the target for 2 seconds and deals 50 magic damage to it. | 使目标眩晕2秒，并对其造成50点魔法伤害。 |

其他已验证的写法（节选）：

| 英文原文 | 中文草稿 |
| --- | --- |
| Deals 60 (+15 per level) true damage to the target. | 对目标造成60（+15/级）点真实伤害。 |
| Deals 8% of the target's max health as magic damage to all enemies within 4 meters. | 对4米内的所有敌人造成相当于目标最大生命值8%的魔法伤害。 |
| Reduces all damage taken by 30% for 3 seconds. | 使受到的所有伤害降低30%，持续3秒。 |
| On hit, deals 20 bonus damage. | 命中时，造成20点额外伤害。 |
| Heals you for 50 health. | 为你恢复50点生命值。 |
| Knocks all enemies within 3 meters back 2 meters. | 将3米内的所有敌人击退2米。 |
| Range: 600 units. | 射程：600单位。 |

**未覆盖的写法会明确提示**，例如：

- `The next spell you cast is free.` → 状态「未识别」，不生成译文，提示"未匹配到支持的句式模板，请人工翻译"。
- `Deals 100 damage to the target and then vanishes into thin air.` → 状态「部分匹配 · 56%」，草稿为"对目标造成100点伤害。"，并提示未识别片段 `then vanishes into thin air`。

---

## 八、如何扩展

### 加一条术语

打开 `data.js`，在 `GLOSSARY` 对应分组里加一行，并在 `LEX` 的相应词表里补上英文键（引擎抽取槽位时用 `LEX`）：

```js
{ en: "shield break", zh: "破盾", note: "统一用“破盾”，不写“击破护盾”" }
```

### 加一条示例

在 `data.js` 的 `DEFAULT_EXAMPLES`（首屏预填）或 `ALL_EXAMPLES`（「载入全部示例」按钮）中追加英文句子即可。

### 加一类句式模板

1. 在 `data.js` 的 `TEMPLATES` 里登记模板编号、名称、标签与中英文骨架；
2. 在 `engine.js` 的 `tryEvents()` 里仿照现有 `matchDamageFlat` / `matchStatus` 写一个 `matchXxx` 函数，返回事件片段与说明；
3. 用工作台实际测几句，确认「完全匹配 100%」。

---

## 九、局限与改进方向

- **覆盖范围有限**：目前聚焦常见战斗技能与状态描述；偏叙事、诗歌化、带复杂条件从句的文本（如 `If the target is below 30% health…`）不在覆盖范围内，会被标为部分匹配或未识别，交人工处理。
- **不是通用翻译器**：不翻译剧情、UI 风格文本或文化梗——那些需要译者的创译判断，规则引擎不擅长也不应该假装擅长。
- **格式提示有限**：未命中模板时给出的覆盖率是按未识别字符数估算的，只用于提示人工关注，不代表译文质量评分。
- **可扩展方向**：补充条件从句、引导类（channel）技能、装备词条与成就描述模板；允许导入自定义术语表（CSV / JSON）；把每条草稿与翻译记忆库匹配，形成"模板初译 + 记忆库复用 + 人工润色"的小型 CAT 流程。

---

## 十、数据与版权说明

- 全部英文例句均为**自拟的通用 RPG 技能描述**，不取自任何具体游戏，不代表任何官方译法。
- 术语译名参考中文玩家社区与常见游戏本地化的通用表达，仅用于教学演示。
- 项目不包含任何游戏美术、图标、字库或其它受版权保护的素材。

## License

[MIT](LICENSE)
