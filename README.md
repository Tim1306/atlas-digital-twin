# ATLAS 空间可视化实验室

ATLAS 将园区设备监测、告警处置和三维演示组织为一个运营中心。登录后进入驾驶舱，通过防汛、消防和工业设备健康三条剧情展示完整业务闭环；技术实验室保留 16 个既有场景、参数调节、GLSL 源码、分析说明和性能实验。界面支持中文与英文。

## 启动

推荐 Node.js 22.12+（本工程使用 Node.js 22.22.1 验证）。

```bash
npm ci
npm run dev
```

打开终端显示的本地地址，默认 `http://localhost:5173/`。配置启用了严格端口检查；端口被占用时启动失败，可通过 `npm run dev -- --port 5174` 指定其他端口。

当前工作区的 `.env.local` 已配置用户提供的客户端 Token。重新获取工程时，复制 `.env.example` 为 `.env.local` 并填写自己的 `VITE_CESIUM_ION_TOKEN`。修改环境变量后重启开发服务。

```bash
npm run typecheck   # Vue + TypeScript 严格类型检查
npm test            # 空间分析、数据生成、剧情与翻译测试
npm run build       # 类型检查 + 生产打包
npm run preview     # 本地预览生产构建
npm run format      # 整理源码格式
```

没有 Token 也可以启动界面与 Three.js 案例，Cesium 使用基础椭球演示；依赖真实地形或建筑的分析会阻止执行并显示原因。不会生成假分析结果。

## 技术与目录

- Vite、Vue 3、TypeScript strict；组件使用 `<script setup lang="ts">`。
- Cesium **1.145.0** 固定版本，Three.js 0.180；WebGL2 渲染。
- 手写 GLSL 以 TypeScript 字符串导出；原生 CSS + 轻量图标，无大型 UI 库。
- 普通克里金算法在 Worker 中运行；WebGPU 仅做 API 存在性探测。

```text
src/
├── components/
│   ├── CesiumScene/    # 探索入口 + 共享 CesiumCanvas
│   ├── ThreeScene/     # 园区入口 + 共享 ThreeCanvas
│   └── common/         # 导航、参数、源码、性能与原理开关
├── scenes/            # Cesium 视觉效果、Three 辉光管线
├── shaders/
│   ├── cesium/        # Fabric 材质、点精灵和后处理 GLSL
│   └── three/         # 粒子、FBO 后处理、拆解 GLSL
├── composables/       # 交互分析与绘制协调
│   ├── analysis/      # 淹没、热力、通视/视域与异步任务代次
│   ├── tools/         # 测距、面积、标记与清除状态机
│   └── useFlight.ts   # 预设巡检路径与进度协调
├── hooks/
│   ├── useCesium.ts   # Viewer、在线资源、事件和生命周期
│   ├── useThree.ts    # Renderer、相机、帧循环和 GPU 资源释放
│   ├── useIncident.ts # 火警状态流与自动演示计时器
│   └── useWebGPU.ts
├── utils/
│   ├── kriging.ts
│   ├── kriging.test.ts
│   ├── cesiumHelper.ts
│   ├── cesiumInternals.ts # 版本相关的视域/建筑射线适配
│   ├── cleanup.ts     # 可重复调用的逆序资源释放
│   ├── threeResources.ts # GPU 资源去重释放
│   ├── webglHelper.ts
│   └── async.ts       # 外部请求等待上限
├── config/            # 场景参数、异步组件选择、区域与源码索引
├── workers/           # 克里金计算线程
├── types/             # 场景、参数、分析与 uniform 接口
├── App.vue
└── main.ts
```

## 场景与操作

| 案例         | 操作                                            | 实现要点                                                       |
| ------------ | ----------------------------------------------- | -------------------------------------------------------------- |
| 空间探索     | 点击建筑，读取属性；右侧地图工具选择距离或面积  | 3D Tiles 拾取、ECEF/经纬度转换、ENU 面积                       |
| 动态水面     | 调波速、波强、透明度、浪花开关                  | 程序波法线、菲涅尔近似、Blinn–Phong 高光、GPU 点精灵           |
| 淹没分析     | 绘制多边形并完成，点击计算淹没，再调整水位/播放 | 48×48 真实地形采样、16 位高程纹理、GLSL 水位比较、网格面积积分 |
| 雨雾天气     | 分别开关雨/雾并调参                             | 视空间距离指数雾、哈希雨丝                                     |
| 巡检漫游     | 播放/暂停，拖动进度，调速和路径显隐             | Catmull–Rom 预设路线和相机朝向                                 |
| 建筑描边     | 调边缘宽度、强度，点击查看属性                  | 自定义邻域深度边缘检测，非复制缩放建筑                         |
| 高程分层     | 调低/高阈值、混合强度                           | Globe 材质读取地形 height 并分段插色                           |
| 流动线与围栏 | 调速度、围栏高度和透明度                        | Polyline/Wall 几何与 UV 时间动画                               |
| 空间热力场   | 修改/增加/删除模拟温度点，切换二维/三维         | 普通克里金、Worker、共享插值场颜色与曲面高度                   |
| 通视与视域   | 两点通视；或点击设置观察点                      | 地形采样 + 建筑精细射线；观察点阴影立方体深度比较              |
| 动态警戒圈   | 调半径、环数和扩散速度                          | 世界位置重建、地面径向距离和透明衰减                           |
| Shader 粒子  | 调数量、尺寸、速度和透明度                      | 确定性种子、GPU 运动、圆形裁切和羽化                           |
| 辉光管线     | 调阈值、模糊半径、合成强度                      | HDR FBO → 亮部 → 横/纵高斯 → 合成与色调映射                    |
| 装配体拆解   | 调展开进度，点击零件，隔离/显示全部             | 程序机械零件、每零件统一 Shader 位移、同步 CPU 拾取            |
| 性能实验室   | 选择负载并启动，30 秒结束输出结果               | 固定镜头、确定性粒子种子、分辨率与 Bloom 负载                  |

地图工具：⌂ 视角复位、⌖ 属性拾取、↔ 空间折线长度、▱ 多边形面积、× 清除。绘制使用单击加点、右键或「完成绘制」结束。区域按钮提供旧金山与太浩湖相机预设；业务几何仍位于各案例的预设区域，使用复位返回。

顶部可关闭原理面板、查看实际 GLSL 源码、隐藏参数区或全屏。侧栏按地理空间、渲染技术、性能实验和园区场景分组。场景使用 `/lab/flood`、`/lab/visibility`、`/lab/bloom` 直达；旧 `/#flood` 等书签自动迁移，未登录时先完成演示登录。

## 分析精度与边界

- 高程使用数据源的椭球高；不保证等于当地海拔基准。距离是三维折线长度，面积是局部 ENU 平面近似，适合小范围演示。
- 淹没为等水位模型，不包含水流连通性、流速、堤坝和水动力。纹理采用最近邻采样，避免 16 位编码跨字节线性插值失真；面积使用相同高程单元。几何水面以 0.5m 步长更新，面积按精确参数值计算。默认区域约 54m 采样间距。
- 通视先采样地形确定观察点/目标点离地高度，再沿连线采样地形并执行建筑精细射线求交。采样数有上限，远距离分析误差会增大。没有地形或建筑时不把“未加载”解释为“无遮挡”。
- 视域使用 1024×1024 点光源阴影立方体；绿色可见、红色遮挡。依赖**当前加载的建筑/地形**与主相机瓦片选择，不能保证主相机外或缺失数据的遮挡完整性。调整分析参数需重新计算；不是测绘级全区域可见性分析。
- `utils/cesiumInternals.ts` 集中封装非完整公开声明的 ShadowMap 构造参数、阴影纹理与精细射线接口。已固定引擎版本；升级必须重新验证，不能只改版本号。
- 水面是近似光照与环境色，没有真实场景反射/折射缓冲；浪花动画使用引擎帧计数。雨丝是屏幕空间特效，不与屋顶碰撞。
- 深度描边覆盖所有不透明深度边缘，包括地形边缘；不等同于建筑语义轮廓。热力值是**模拟温度（°C）**，不是实测监测数据，曲面悬浮高度用于展示。
- 拆解使用程序生成装配体，不需要外部模型。零件整体移动，区别于逐顶点法向膨胀。

## 资源与 Token

业务地形、建筑与默认影像远程读取；模型、热力纹理、法线波和粒子由程序生成。不提交本地模型/图片/地形。Cesium 必需的 Workers、Assets、ThirdParty、Widgets 从 npm 包复制到开发服务及 `dist/cesium/`，属于引擎运行文件。

- [Cesium World Terrain 与 OSM Buildings 接入](https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/)：地形资产 1，建筑资产 96188。
- [Cesium ion Token](https://cesium.com/learn/ion/cesium-ion-access-tokens/)：客户端只读 Token，限制资产与来源 URL。
- 默认影像通过 `createWorldImageryAsync`，可用性由账户授权决定；可配置 `VITE_IMAGERY_URL` 替换为有使用权限的 XYZ 影像。
- 地图保留引擎与数据署名及归属面板。自定义影像需填入对应署名，不应删除服务要求的归属信息。

`VITE_*` 通常会进入前端构建；本项目在所有生产构建中将 `VITE_CESIUM_ION_TOKEN` 强制替换为空字符串，即使构建机器存在 `.env.local` 或同名环境变量也不注入。客户端 Token 不是服务器秘密。`.env.local` 被 Git 忽略，README 和源码不包含真实 Token。不要填入管理或上传权限的凭据。

## 生命周期与性能

场景入口通过动态导入懒加载。切换时先卸载旧场景，Cesium 与 Three.js 不共用 WebGL 上下文，也不使用 KeepAlive 保留后台实例。

Cesium 销毁 Viewer、材质、后处理、事件监听、ResizeObserver 和 Worker；异步结果检查生命周期与任务版本。Three.js 取消 RAF、销毁 Controls、geometry、material、texture、FBO，再销毁 Renderer 并释放上下文。隐藏标签页暂停 Three.js 动画与统计。完整显存/堆泄漏评估仍需浏览器性能工具，不能用单次 FPS 或 canvas 数量证明绝对无泄漏。

Three.js DrawCall 取自 `renderer.info.render.calls`，每帧统一 reset，包含所有后处理 Pass。Cesium 无稳定公开 DrawCall 计数接口，面板显示 N/A 和原因，不用命令数量冒充精确 DrawCall。帧耗时为帧间隔统计，**不是 GPU Timer Query**。

性能实验室为独立 Three.js 压力页，手动启动；GIS 页提供建筑误差阈值和分辨率倍率控制。不要直接比较不同窗口尺寸、DPR、后台状态或硬件的 FPS。RTX 3060 是用户目标环境，本机验证不等同于该显卡的实测报告。

## 部署

执行 `npm run build` 后把整个 `dist/` 部署到静态站点，必须同时部署 `cesium/` 子目录。当前采用根路径 History 路由，服务器须将业务路径回退到 `index.html`，并让 `/assets/` 与 `/cesium/` 缺失资源返回 404。子目录部署须同步修改 Vite base 和 Cesium 资源前缀。为 JS/CSS/纹理启用静态缓存与 Brotli/Gzip，可缓解 Cesium 引擎包较大的首次传输成本。

国内公开访问仍受 Cesium ion 和影像链路影响；应用提供加载、超时、失败与重试处理，无法保证任意国内网络下在线瓦片可达。当前生产产物不携带 ion Token，因此采用椭球降级模式，真实地形淹没与建筑遮挡分析会明确阻止执行；在线数据完整功能在读取 `.env.local` 的本地开发模式验证。此工程不自动购买、绑定域名或发布到公网。

验证结果与复测步骤见 [VALIDATION.md](./VALIDATION.md)。

## 技术实验室：智慧园区

技术实验室的智慧园区入口为 `/lab/campus`，旧 `#campus` 书签继续兼容；应用默认首页现为驾驶舱。杭州科创园区风格的程序模型包含 7 栋建筑、玻璃幕墙楼层、屋顶设备、树列、道路和景观池。支持昼夜、扫描、流光、围栏开关，点击楼宇拾取模拟属性，定位 B2 告警、确认处置及重置。该场景使用独立 Three.js 容器，不需要新增 Token。

这是模拟园区，不是真实杭州三维数据；局部坐标按 1 单位约 10 米展示模拟面积。

## 运营中心导航与登录

| 路径           | 用途                                             |
| -------------- | ------------------------------------------------ |
| `/login`       | 选择 admin、operator、viewer 演示角色            |
| `/dashboard`   | 告警趋势、在线率、水位、温度、区域分布和最近告警 |
| `/story/flood` | 降雨、水位预警、闸门排水与复盘                   |
| `/story/fire`  | 温度异常、火警通知、喷淋及消防到场与复盘         |
| `/story/phm`   | 劣化预测、工单派发、拆解检修、复测与闭环         |
| `/lab/:scene`  | 16 个既有技术场景                                |

这是演示认证：无需密码或真实凭据，刷新页面后会话失效。admin 拥有全部演示权限；operator 可确认与处置告警；viewer 可只读监控和播放自动剧情，不能写入告警处置记录。路由角色守卫和按钮权限只展示产品行为，不替代真实后端鉴权。

驾驶舱每张卡片的 `?` 展开读图要点；打开“演示模式”后按顺序高亮卡片，底部显示讲解台词。模拟时钟支持 1/5/10×，用于遥测与告警数据流。业务剧情另有 0.5/1/2× 播放速度，支持暂停、下一阶段、重置和一键处置。复盘使用实际执行时间，跳过与倍速会缩短真实耗时，不是预设响应成绩。切换剧情会停止原时间轴并清除遥测覆盖，已生成告警保留在本次会话。

顶栏切换中英并持久化语言选择。实验室的原始 GLSL 代码保持原样，界面、参数、原理说明、分析结果与限制说明通过呈现层翻译。

## 数据与业务画质

默认 `VITE_DATA_SOURCE=mock`，种子生成 72 台设备和 4 个区域，持续产生水位、温度、湿度、气体、振动、电流数据。没有后端也能完整演示。通过 `VITE_DATA_SOURCE=http`、`VITE_API_BASE_URL=/api` 切换预留 HTTP repository；需要自行提供符合领域 DTO 的服务，HTTP 模式不支持本地剧情注入。

业务三维页默认高画质，首 4 秒结合 FPS、DPR 和 WebGL 能力分档；持续低于 30 FPS 达 5 秒再降档。高/中/低档分别控制粒子数量、阴影、Bloom 和分辨率倍率，可关闭自动调整并手动选择。此机制仅作用于业务演示，技术实验室保留原压力测试语义。程序化人员、消防车、泵和闸门不依赖外部模型授权。

## 回归与流水线

```bash
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
# 仅在确认视觉变更后重新建立基线
npm run test:e2e:update
```

截图基线位于 `tests/e2e/operations.spec.ts-snapshots/`，覆盖中英登录、驾驶舱、三域业务页及淹没/热力/拆解关键实验室。像素比较屏蔽实时数值、动态曲线与 WebGL canvas，验证稳定界面布局；未屏蔽的完整渲染截图作为报告附件保留，画布数量、页面错误、权限和剧情闭环另有行为断言。截图不是三维算法正确性或 GPU 性能基准。

基线在 macOS ARM64 Chromium 上建立。GitHub Actions 选择 `macos-15`，按类型检查、单测、生产构建、浏览器回归顺序运行；另有 Ubuntu Docker 镜像构建和静态路由检查任务；push、pull_request、手动触发均可。失败时保留 trace 和截图，HTML 报告保留 14 天。不同系统的字体和渲染可能产生像素差异，应在对应环境单独维护基线。

## Docker 静态部署

```bash
docker build -t atlas .
docker run --rm -p 8080:80 atlas
```

多阶段镜像构建后由 Nginx 托管，包含 `cesium/`、History 回退、Gzip 和缓存策略。带哈希的 assets 长缓存，Cesium 未带版本目录使用一天缓存，HTML 不缓存。默认 Nginx 镜像不额外安装 Brotli 模块；可由外层 CDN 提供 Brotli。`.dockerignore` 排除本地环境变量、工作文档和测试报告。生产产物仍不携带 ion Token。
