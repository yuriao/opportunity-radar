# Opportunity Radar · 全球关键词商机雷达

> 把「AI 教我做出海」第 46 期《如何判断一个关键词是否值得去做？》里的**四门筛选模型**，做成一个可视化、可交互、可复现的全球商机看板。

![preview](docs/preview.png)

---

## 这是什么

原文作者（旺旺）用 `youtube banner size` 做示范，提出判断一个关键词值不值得做的**四件事**：

| 门 | 标准 | 判定 |
|---|---|---|
| ① 搜索量 | 低于 1,000/月 直接不看 | `volume ≥ 1000` |
| ② 意图 & CPC | 用户只是想看一眼（信息/导航意图）、没人愿意投广告费 | 意图 ∈ {交易, 商业} 且 `CPC ≥ $0.5` |
| ③ 流量地区 | 主要搜索在印度等低价区，美国高单价部分量小 | 高价区（CPP≥45）流量占比 ≥ 30% |
| ④ 有无专门站在接 | 首页全是大站内页，没有专门域名 | SERP 前十中专门站占比 ≥ 40% |

> 四门**全过** = 值得做；过 3 门 = 可观察；≤2 门 = 不值得做。

这个项目把它从「一篇文章的经验」变成：

- 🌍 **世界地图热力图** —— 84 个经济体按「流量单价指数(CPP)」着色（暗→亮 = 越值钱），叠加当前关键词的地区搜索量气泡（绿色=高价区），点击任何国家可查看详情。
- 🫧 **商机散点图** —— X=月搜索量（对数）、Y=加权流量单价、气泡大小=CPC、颜色=结论状态；虚线是高价区门槛，标签自动避让。
- 🕸 **四门体检雷达** —— 每个关键词在 搜索量/流量单价/意图质量/难度/竞争信号 五个维度上的 0–100 得分拆解。
- 📋 **候选池表格** —— 排序、筛选、点击看详情，一键导出 JSON。
- ⚙️ **规则可调** —— 四条门槛随时拖动，所有结论实时重算（滑块调完，KPI 会从 5 变 3 变 6……）。
- 🧪 **原文回归测试** —— `youtube banner size` 的数据忠实还原原文：搜索量 14.8K 过、CPC $0.5 不过、印度占 47% 不过、无专门站不过 → **1/4 门通过 → 不值得做**。

---

## 快速开始

```bash
# 1. 拉取/刷新数据（世界银行 GDP(PPP) 人均 → 流量单价指数）
npm run fetch:economies
npm run build

# 2. 本地启动
npm run serve
# → http://localhost:4173

# 或者直接用 CLI 看四门筛选结果
npm run screening
```

> 无需 `npm install`：前端零依赖（d3 与 world-atlas 已 vendor），脚本只用 Node 内置模块。

`web/` 目录是**纯静态站点**，没有任何打包依赖；`d3` 与 `world-atlas` 已 vendor 到 `web/vendor/`，断网也能跑。

---

## 目录结构

```
opportunity-radar/
├── web/                         # 纯静态前端（可直接丢 GitHub Pages）
│   ├── index.html
│   ├── css/style.css
│   ├── data/dataset.json        # 由 scripts/build_dataset.mjs 生成
│   ├── src/
│   │   ├── state.js             # 状态 + 四门重算 + 综合分
│   │   ├── app.js               # 入口
│   │   ├── render-map.js        # 世界地图热力
│   │   ├── render-scatter.js    # 散点图（碰撞感知标签）
│   │   ├── render-radar.js      # 四门雷达
│   │   ├── render-region.js     # 地区拆解
│   │   ├── render-table.js      # 候选池表
│   │   ├── actions.js           # 提示/详情
│   │   └── rules-ui.js          # 规则弹窗 + 导出
│   └── vendor/                  # d3.min.js · topojson-client · world-110m.json
├── data/
│   ├── economies.json           # 世界银行 GDP(PPP) 人均 → CPP 指数（84 个经济体）
│   └── keywords.json            # 关键词样本库（可替换为 Semrush/Ahrefs 导出）
├── scripts/
│   ├── fetch_worldbank.py       # 拉世界银行 API
│   ├── build_dataset.mjs        # 四门打分 + 聚合 → web/data/dataset.json
│   ├── run-screening.mjs        # CLI 版四门筛选
│   └── vendor.mjs               # 下载 d3/world-atlas
└── docs/preview.png
```

---

## 数据来源

| 数据 | 来源 | 说明 |
|---|---|---|
| 经济体购买力 | [World Bank API](https://api.worldbank.org/v2/) · `NY.GDP.PCAP.PP.CD` | GDP per capita, PPP (2023 或最近可得年份) |
| 流量单价指数 CPP | `max(0.5, 100 × gdpPppPc / max(gdpPppPc))` | 近似「流量单价」，**非官方 CPC**；美国≈54，德国≈48，英国≈40，印度≈6.5 |
| 关键词样本 | `data/keywords.json` | 12 个候选词，含官网示范词；volume/cpc/kd/regions/serp 为整理快照 |
| 地图几何 | world-atlas `countries-110m.json` | TopoJSON |

> ⚠️ 关键词数据是**演示用样本**，不是实时抓取的 Semrush 数据。接入真实数据只需替换 `data/keywords.json` 后重新 `npm run build`。

### 如何接入真实数据

把你的 Semrush / Ahrefs / Google Keyword Planner 导出改成 `data/keywords.json` 的结构即可：

```json
{
  "id": "my-keyword",
  "term": "my keyword",
  "category": "分类",
  "volume": 12000,
  "intent": "transactional",
  "cpc": 1.8,
  "kd": 34,
  "regions": [{ "iso": "US", "volume": 8000 }, { "iso": "OTHER", "volume": 4000 }],
  "serp": [{ "site": "example.com", "type": "工具站", "dedicated": true }],
  "notes": "备注"
}
```

`regions` 的 `iso` 用 ISO2（`OTHER` 表示其他国家）；`serp` 里 `dedicated: true` 表示**专门为该词做的站点/工具页**。

---

## 四门模型的计算细节

```
门1  搜索量        volume ≥ minVolume（默认 1000）
门2  意图 & CPC    (intent ∈ {commercial, transactional}) && cpc ≥ minCpc（默认 0.5）
门3  流量地区      Σ(cpp_i ≥ highCpp 的 volume_i) / Σ(volume) ≥ coreMarketShare（默认 30%）
门4  有无专门站    dedicated 的 serp 条数 / serp 总条数 ≥ dedicatedThreshold（默认 40%）
```

- **加权流量单价 (weightedCpp)** = `Σ(cpp_i × volume_i) / Σ(volume_i)`
- **综合分 (0–100)** —— 本项目自创的**排序用**指标，不等同原文：
  `流量 25 + 单价 25 + 意图 20 + 难度 15 + 竞争信号 15`
  （流量按 log 归一、单价按 log 归一、KD 越高分越低、SERP 越少专门站分越高——留出机会）
- 规则可在页面右上角「⚙ 调整规则」里实时改，前端 `state.js` 的 `rescreen()` 与 `scripts/build_dataset.mjs` 保持同一套公式。
- 判定：**四门全过** = 值得做；**3 门** = 可观察；**≤2 门** = 不值得做。原文示范词是 1/4 → 不值得做。

---

## 原文链接

「AI 教我做出海」第 46 期 · 旺旺
<https://mp.weixin.qq.com/s?__biz=Mzg2MDU5MTMyNA==&mid=2247487915&idx=1&sn=68a1dde4f05a1a1f32740af626ddc486>

---

## 局限与免责声明

- 关键词样本数据为**演示用估算快照**，仅供展示筛选逻辑，不代表实时市场数据。
- CPP 指数是用 GDP(PPP) 人均做的**代理指标**，与真实流量单价存在偏差；正式使用请替换为多源数据（Semrush CPC、各市场 CPM、支付能力等）。
- 综合分与阈值均为启发式，请结合自己的业务经验调整。
- 世界银行数据由 `scripts/fetch_worldbank.py` 拉取，个别国家/地区（如列支敦士登、中国台湾）在 API 中缺失会自动跳过。

## License

MIT
