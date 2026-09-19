import type {
  Parameter,
  SceneDefinition,
  SceneId,
  SceneParameterMap,
} from "../types";
const slider = (
  key: string,
  label: string,
  min: number,
  max: number,
  step = 1,
  unit = "",
): Parameter => ({ key, label, min, max, step, unit });
const toggle = (key: string, label: string): Parameter => ({
  key,
  label,
  type: "toggle",
});
function scene<K extends SceneId>(
  id: K,
  title: string,
  subtitle: string,
  number: string,
  defaults: SceneParameterMap[K],
  controls: Parameter[],
  description: string,
  principles: string[],
  limits: string,
  engine: "cesium" | "three" = "cesium",
): SceneDefinition {
  return {
    id,
    title,
    subtitle,
    number,
    defaults:
      engine === "cesium"
        ? { quality: 1, buildingError: 10, ...defaults }
        : defaults,
    controls:
      engine === "cesium"
        ? [
            ...controls,
            slider("quality", "渲染分辨率倍率", 0.5, 1.5, 0.25, "×"),
            slider(
              "buildingError",
              "建筑误差阈值（越小越精细）",
              2,
              32,
              2,
              "px",
            ),
          ]
        : controls,
    description,
    principles,
    limits,
    engine,
    group:
      id === "campus"
        ? "精选场景"
        : id === "stress"
          ? "性能实验"
          : engine === "three"
            ? "渲染技术"
            : "地理空间",
  };
}
export const scenes: SceneDefinition[] = [
  scene(
    "campus",
    "智慧园区",
    "SMART CAMPUS · HANGZHOU INSPIRED",
    "00",
    { night: true, flow: true, fence: true, scan: true, speed: 1 },
    [
      toggle("night", "夜景模式"),
      toggle("flow", "道路流光"),
      toggle("fence", "电子围栏"),
      toggle("scan", "建筑扫描"),
      slider("speed", "动画速度", 0, 3, 0.1, "×"),
    ],
    "以杭州科创园区为设计意向，演示烟感报警、警情通报、现场处置与警情关闭。",
    [
      "程序化生成裙楼、玻璃幕墙与屋顶设备",
      "GLSL 楼层窗格、扫描光带与流动围栏",
      "火警定位、分步通报与处置状态流转",
    ],
    "虚构园区与模拟业务数据；采用局部坐标，1 单位约 10 米；不对应杭州真实地块，面积为模拟估算。",
    "three",
  ),
  scene(
    "overview",
    "空间探索",
    "SPATIAL EXPLORER",
    "01",
    { buildings: true },
    [toggle("buildings", "建筑 / 实景图层")],
    "选择旧金山或太浩湖，探索城市建筑与山地地形。",
    [
      "WGS84 经纬度与 ECEF 世界坐标转换",
      "3D Tiles 分层加载与屏幕空间误差",
      "建筑属性拾取、空间距离与面积测量",
    ],
    "支持测量绘制与建筑属性拾取；数据来自 Cesium 场景服务。",
  ),
  scene(
    "water",
    "动态水面",
    "WATER SURFACE",
    "02",
    { speed: 1, wave: 1.5, opacity: 0.75, foam: true },
    [
      slider("speed", "波浪速度", 0, 3, 0.05, "×"),
      slider("wave", "波浪强度", 0.1, 3, 0.1),
      slider("opacity", "水体透明度", 0.1, 1, 0.01),
      toggle("foam", "浪花粒子"),
    ],
    "光线在波峰上跳动，水面随时间缓缓起伏。",
    [
      "多频程序噪声生成扰动法线",
      "菲涅尔近似与 Blinn–Phong 高光",
      "GPU 浪花点精灵与透明混合",
    ],
    "使用程序生成法线与环境色近似，不是实际场景的反射/折射。",
  ),
  scene(
    "flood",
    "淹没分析",
    "FLOOD ANALYSIS",
    "03",
    { level: 1900, playing: false, speed: 2 },
    [
      slider("level", "水位 · 椭球高", 1880, 2050, 1, "m"),
      toggle("playing", "水位上涨"),
      slider("speed", "上涨速度", 0.5, 10, 0.5, "m/s"),
    ],
    "定义分析边界，观察水位变化如何重塑地形。",
    [
      "绘制多边形并采样真实地形",
      "将高程网格编码为纹理，GLSL 比较水位",
      "网格积分估算淹没面积",
    ],
    "等水位模型，不考虑水流连通性、堤坝和水动力。面积受采样间距影响；建筑不参与淹没体积计算。",
  ),
  scene(
    "weather",
    "雨雾天气",
    "ATMOSPHERIC EFFECTS",
    "04",
    { rain: true, fog: true, density: 0.45, speed: 1, fogDensity: 0.35 },
    [
      toggle("rain", "降雨"),
      slider("density", "雨丝密度", 0.05, 1, 0.01),
      slider("speed", "下落速度", 0.1, 3, 0.1, "×"),
      toggle("fog", "距离雾"),
      slider("fogDensity", "雾浓度", 0, 1, 0.01),
    ],
    "为城市叠加流动的天气，理解深度驱动的后处理。",
    [
      "深度重建视空间距离",
      "指数雾与场景颜色混合",
      "屏幕空间哈希函数生成动态雨丝",
    ],
    "屏幕空间雨丝不检测屋顶遮挡，雾对透明物体的深度支持有限。",
  ),
  scene(
    "flight",
    "巡检漫游",
    "CAMERA FLIGHT",
    "05",
    { playing: false, speed: 1, progress: 0, path: true },
    [
      toggle("playing", "播放漫游"),
      slider("speed", "漫游速度", 0.1, 3, 0.1, "×"),
      slider("progress", "路径进度", 0, 100, 0.1, "%"),
      toggle("path", "显示路径"),
    ],
    "沿预设巡检路线穿行城市，用连续视角讲述空间。",
    [
      "时间归一化与 Catmull–Rom 路径插值",
      "相机位置和朝向连续更新",
      "统一时钟控制暂停、变速和进度",
    ],
    "预设空中路线，不提供自动避障。",
  ),
  scene(
    "outline",
    "建筑描边",
    "BUILDING OUTLINE",
    "06",
    { width: 1.5, strength: 0.8 },
    [
      slider("width", "描边宽度", 1, 4, 0.5, "px"),
      slider("strength", "描边强度", 0.1, 1, 0.05),
    ],
    "让建筑轮廓从城市肌理中显现。点击建筑查看属性。",
    [
      "采样邻域深度并检测不连续边缘",
      "将边缘颜色与原始场景合成",
      "独立建筑拾取高亮",
    ],
    "自定义深度描边作用于场景不透明深度边缘，包含地形边缘；不是单栋建筑的语义轮廓。",
  ),
  scene(
    "elevation",
    "高程分层",
    "ELEVATION SHADING",
    "07",
    { low: 1800, high: 3000, blend: 0.85 },
    [
      slider("low", "低海拔阈值", 0, 2500, 50, "m"),
      slider("high", "高海拔阈值", 2600, 4500, 50, "m"),
      slider("blend", "着色强度", 0, 1, 0.05),
    ],
    "把连续的地势转化为可以阅读的色彩。",
    [
      "Globe 材质读取地形 height",
      "分段插值植被、裸土与积雪颜色",
      "独立于相机距离的高程映射",
    ],
    "高程为数据源采用的椭球高，不等同于当地海拔基准。",
  ),
  scene(
    "flow",
    "流动线与围栏",
    "FLOW & GEOFENCE",
    "08",
    { speed: 1, height: 180, opacity: 0.75 },
    [
      slider("speed", "流动速度", 0, 3, 0.1, "×"),
      slider("height", "围栏高度", 30, 400, 10, "m"),
      slider("opacity", "透明度", 0.1, 1, 0.05),
    ],
    "用方向和节奏表达连接，用边界标记空间。",
    [
      "沿线 UV 驱动流动光带",
      "墙体几何 + 纵向衰减",
      "动态围栏高度与材质同步更新",
    ],
    "为预设几何演示，不包含真实设备告警联动。",
  ),
  scene(
    "heatmap",
    "空间热力场",
    "KRIGING HEATMAP",
    "09",
    { gain: 1, opacity: 0.75, raised: false },
    [
      slider("gain", "数值增益", 0.5, 2, 0.1, "×"),
      slider("opacity", "透明度", 0.1, 1, 0.05),
      toggle("raised", "三维热力曲面"),
    ],
    "从离散监测点出发，重建连续的空间分布。",
    [
      "Worker 中执行普通克里金插值",
      "指数半变异函数与约束线性方程求解",
      "二维颜色与三维曲面共享同一热力场",
    ],
    "使用模拟温度数据（°C）；局部平面坐标适合小范围演示，外推不代表实测。",
  ),
  scene(
    "visibility",
    "通视与视域",
    "VISIBILITY ANALYSIS",
    "10",
    {
      observerHeight: 30,
      targetHeight: 2,
      radius: 700,
      fov: 90,
      heading: 45,
      verticalFov: 60,
      pitch: -10,
    },
    [
      slider("observerHeight", "观察点离地高度", 2, 150, 1, "m"),
      slider("targetHeight", "目标点离地高度", 0, 100, 1, "m"),
      slider("radius", "视域半径", 100, 1500, 50, "m"),
      slider("heading", "观察方向", 0, 360, 5, "°"),
      slider("fov", "水平视角", 30, 160, 5, "°"),
      slider("verticalFov", "垂直视角", 20, 120, 5, "°"),
      slider("pitch", "俯仰角", -80, 60, 5, "°"),
    ],
    "从观察者的视角出发，判断城市中什么可见、什么被遮挡。",
    [
      "真实地形采样与已加载建筑射线求交",
      "观察点深度立方体比较与世界位置重建",
      "视锥范围过滤 + 可见/遮挡着色",
    ],
    "视域依赖观察点深度捕获和已加载瓦片，存在深度偏差和 LOD 误差；不是测绘级结果。",
  ),
  scene(
    "radar",
    "动态警戒圈",
    "RADAR PULSE",
    "11",
    { speed: 1, radius: 600, rings: 3 },
    [
      slider("speed", "扩散速度", 0.1, 3, 0.1, "×"),
      slider("radius", "警戒半径", 100, 1500, 50, "m"),
      slider("rings", "波纹数量", 1, 6, 1),
    ],
    "让不可见的警戒范围，以脉冲的形式被感知。",
    ["径向距离场与时间相位", "环形脉冲和透明度衰减", "深度重建实现贴地投影"],
    "视觉警戒范围，不包含目标检测。",
  ),
  scene(
    "particles",
    "Shader 粒子",
    "GPU PARTICLES",
    "12",
    { count: 30000, speed: 1, size: 5, opacity: 0.55 },
    [
      slider("count", "粒子数量", 1000, 100000, 1000),
      slider("speed", "运动速度", 0.1, 3, 0.1, "×"),
      slider("size", "粒子尺寸", 1, 12, 0.5),
      slider("opacity", "透明度", 0.1, 1, 0.05),
    ],
    "让数万个粒子在 GPU 中演化，汇聚成流动的形态。",
    [
      "静态种子属性 + GPU 顶点运动",
      "点精灵圆形裁切和边缘羽化",
      "加法混合与透视尺寸衰减",
    ],
    "粒子无碰撞与流体求解，轨迹由解析函数生成。",
    "three",
  ),
  scene(
    "bloom",
    "辉光管线",
    "BLOOM PIPELINE",
    "13",
    { threshold: 0.65, strength: 1.2, radius: 2 },
    [
      slider("threshold", "亮度阈值", 0, 2, 0.05),
      slider("strength", "辉光强度", 0, 3, 0.05),
      slider("radius", "模糊半径", 0.5, 5, 0.25),
    ],
    "把光从发光体中释放出来，逐层拆解后处理管线。",
    [
      "半浮点 FBO 记录线性 HDR 场景",
      "亮部提取 + 横纵两遍高斯模糊",
      "线性合成后色调映射与 sRGB 输出",
    ],
    "额外四个全屏 Pass，低分辨率模糊降低带宽开销。",
    "three",
  ),
  scene(
    "explode",
    "装配体拆解",
    "ASSEMBLY EXPLODE",
    "14",
    { amount: 0, rotate: true },
    [slider("amount", "拆解进度", 0, 1, 0.01), toggle("rotate", "自动旋转")],
    "从整体到零件，探索机械装配体的内部关系。",
    [
      "程序生成多零件机械装配体",
      "每个零件统一方向的顶点位移",
      "拾取、标签、隔离与整体复位",
    ],
    "使用程序生成模型，无需外部模型资源。",
    "three",
  ),
  scene(
    "stress",
    "性能实验室",
    "PERFORMANCE LAB",
    "15",
    { running: false, count: 100000, resolution: 1, speed: 1, bloom: true },
    [
      toggle("running", "启动压力测试"),
      slider("count", "粒子数量", 10000, 1000000, 10000),
      slider("resolution", "渲染分辨率倍率", 0.5, 2, 0.25, "×"),
      toggle("bloom", "多 Pass 辉光"),
    ],
    "在可控负载下观察性能，让每一次优化都有依据。",
    [
      "固定 30 秒镜头路径与确定性粒子种子",
      "调整粒子数量、像素填充率和后处理负载",
      "汇总有效采样的平均 FPS 与帧耗时",
    ],
    "独立 Three.js 压力测试，Cesium 的建筑/视域负载在对应场景调节；统计不等于显存或 GPU 计时。",
    "three",
  ),
];
export const sceneById = (id: SceneId): SceneDefinition =>
  scenes.find((s) => s.id === id) ?? scenes[0]!;
export const CITY = { longitude: -122.4075, latitude: 37.7935, height: 1100 };
export const LAKE = { longitude: -120.04, latitude: 38.945, height: 6500 };
