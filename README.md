# 智慧农地 · Intelligent Agriculture

基于 **Cesium 三维地球** 的智慧农地可视化管理平台：把真实农地搬进数字三维场景，集数据大屏、农机巡航、农田规划、灾害模拟与专业空间分析于一体，实现"一张图"管理农地。

> 技术栈：Vue 3 + Vite + Cesium（3D Tiles / glTF）+ ECharts + jQuery

> 🌐 **在线体验**：**[https://nereusli.github.io/SmartFarm/](https://nereusli.github.io/SmartFarm/)**（GitHub Pages 部署，首次打开需加载三维模型，请耐心等待数秒）

---

## 功能模块

| 模块 | 说明 |
|---|---|
| 🗺️ 三维场景 | Cesium 加载 3D Tiles 倾斜摄影模型与 glTF 资产（含 3D 钟楼等模型），还原真实农地地貌 |
| 📊 数据监看大屏 | ECharts 实时图表大屏，农地关键指标一屏总览 |
| 🚜 农机巡航 | 农机沿规划路径巡航的 3D 动画演示（含流动虚线轨迹特效） |
| 🌾 农地规划 | 在三维地图上添加 / 规划农地块 |
| 📏 农地量测 | 坡度分析、等高线分析、填挖方分析、淹没分析、土方量计算 |
| 🧭 空间分析 | 缓冲区分析、可视域分析、通视分析、高效路径规划 |
| ⛈️ 灾害模拟 | 火灾、暴雨、降雪等灾害场景模拟，辅助应急决策 |
| 🚨 突发事件 | 突发事件应急处理面板 |
| 🌤️ 场景效果 | 雨、雪等天气特效一键切换 |

---

## 目录结构

```
SmartFarm/
├── src/
│   ├── App.vue                          主框架：顶部导航 + 三维场景 + 面板切换
│   ├── components/
│   │   ├── BufferAnalysis.vue           缓冲区分析
│   │   ├── LineOfSightAnalysis.vue      通视分析
│   │   ├── ViewshedAnalysis.vue         可视域分析
│   │   ├── RoutePlanningAnalysis.vue    高效路径规划
│   │   ├── GeoJsonPanel.vue             GeoJSON 图层面板
│   │   ├── DronePatrol.vue              农机巡航
│   │   ├── landMeasurement/             农地量测：坡度 / 等高线 / 填挖方 / 淹没 / 土方量
│   │   └── newFunction/                 灾害模拟 / 农地规划 / 场景效果
│   ├── Style/js/                        ECharts、jQuery、轨迹流动材质等工具库
│   └── assets/image/                    界面与天气特效素材
├── public/
│   ├── 3d/Cesium/                       Cesium 引擎静态资源
│   ├── 3d/AnimationDashLine.js          流动虚线动画材质
│   └── model/                           3D Tiles 倾斜摄影与 glTF 模型
└── vite.config.js
```

---

## 快速开始

```bash
npm install
npm run dev      # 本地开发
npm run build    # 生产构建
```

> Cesium 引擎与三维模型资源已放在 `public/3d` 和 `public/model`，克隆后无需额外下载即可运行。
> 构建产物推送到 `gh-pages` 分支即可通过 GitHub Pages 在线访问。

---

## 说明

- `public/model` 下的 3D Tiles 数据体积较大，如仓库克隆缓慢可考虑浅克隆：`git clone --depth=1`
- 界面数据大屏为演示用途，接入真实业务时替换为你的数据源即可
