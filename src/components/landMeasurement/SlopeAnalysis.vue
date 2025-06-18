<template>
  <!-- 返回按钮 - 完全独立，不依赖覆盖层 -->
  <div v-if="visible" class="back-button-container">
    <button class="back-btn" @click="backToMain">
      <i class="icon-back">←</i>
      <span>返回主面板</span>
    </button>
    <button class="close-analysis-btn" @click="closeDialog">
      <i class="icon-close">✕</i>
      <span>关闭分析</span>
    </button>
  </div>

  <!-- 分析面板 - 独立定位，不使用全屏覆盖层 -->
  <div v-if="visible" class="slope-analysis-panel">
      <div class="panel-header">
        <h4>坡度分析</h4>
        <button class="close-btn" @click="closeDialog">✕</button>
      </div>

      <div class="panel-content">
        <div class="analysis-controls">
          <div class="control-group">
            <label>选择区域:</label>
            <div class="button-group">
              <button 
                class="control-btn" 
                @click="startAreaSelection"
                :class="{ active: isSelecting }"
              >
                绘制分析区域
              </button>
              <button class="control-btn" @click="clearSelection">清除区域</button>
            </div>
          </div>

          <div class="control-group">
            <label>坡度等级分类:</label>
            <div class="slope-levels">
              <div class="level-item">
                <input type="color" v-model="slopeColors.flat" />
                <span>平地 (0-5°)</span>
              </div>
              <div class="level-item">
                <input type="color" v-model="slopeColors.gentle" />
                <span>缓坡 (5-15°)</span>
              </div>
              <div class="level-item">
                <input type="color" v-model="slopeColors.moderate" />
                <span>中坡 (15-25°)</span>
              </div>
              <div class="level-item">
                <input type="color" v-model="slopeColors.steep" />
                <span>陡坡 (25-35°)</span>
              </div>
              <div class="level-item">
                <input type="color" v-model="slopeColors.verysteep" />
                <span>极陡坡 (>35°)</span>
              </div>
            </div>
          </div>

          <div class="control-group">
            <label>分析精度:</label>
            <select v-model="analysisResolution" @change="updateSampleDistance">
              <option value="low">低精度 (100m间距)</option>
              <option value="medium">中精度 (50m间距)</option>
              <option value="high">高精度 (25m间距)</option>
              <option value="ultra">超高精度 (10m间距)</option>
            </select>
            <span class="resolution-info">采样间距: {{ sampleDistance }}m</span>
          </div>

          <div class="control-group">
            <label>显示选项:</label>
            <div class="display-options">
              <label class="checkbox-label">
                <input type="checkbox" v-model="showSlope" @change="updateDisplay">
                显示坡度点
              </label>
              <label class="checkbox-label">
                <input type="checkbox" v-model="showAspect" @change="updateDisplay">
                显示坡向箭头
              </label>
              <label class="checkbox-label">
                <input type="checkbox" v-model="showLabels" @change="toggleLabels">
                显示坡度标签
              </label>
            </div>
          </div>

          <div class="control-group">
            <label>透明度:</label>
            <input 
              type="range" 
              min="0" 
              max="1" 
              step="0.1" 
              v-model="opacity"
              @input="updateOpacity"
            />
            <span>{{ Math.round(opacity * 100) }}%</span>
          </div>
        </div>

        <div class="analysis-actions">
          <button 
            class="action-btn primary" 
            @click="performSlopeAnalysis"
            :disabled="!hasSelectedArea || isAnalyzing"
          >
            {{ isAnalyzing ? '分析中...' : '开始坡度分析' }}
          </button>
          <button class="action-btn secondary" @click="exportResults" :disabled="!analysisResult">
            导出结果
          </button>
          <button class="action-btn danger" @click="clearAnalysis">清除分析</button>
        </div>

        <!-- 分析进度 -->
        <div v-if="isAnalyzing" class="analysis-progress">
          <div class="progress-bar">
            <div class="progress-fill" :style="{ width: analysisProgress + '%' }"></div>
          </div>
          <span class="progress-text">{{ analysisProgressText }}</span>
        </div>

        <!-- 分析结果显示 -->
        <div v-if="analysisResult" class="analysis-results">
          <h5>分析结果</h5>
          <div class="result-stats">
            <div class="stat-item">
              <span class="label">采样点数:</span>
              <span class="value">{{ analysisResult.samplePoints }}</span>
            </div>
            <div class="stat-item">
              <span class="label">平均坡度:</span>
              <span class="value">{{ analysisResult.averageSlope }}°</span>
            </div>
            <div class="stat-item">
              <span class="label">最大坡度:</span>
              <span class="value">{{ analysisResult.maxSlope }}°</span>
            </div>
            <div class="stat-item">
              <span class="label">主要坡向:</span>
              <span class="value">{{ analysisResult.dominantAspect }}</span>
            </div>
            <hr>
            <div class="stat-item">
              <span class="label">平地面积:</span>
              <span class="value">{{ analysisResult.flatArea }} m²</span>
            </div>
            <div class="stat-item">
              <span class="label">缓坡面积:</span>
              <span class="value">{{ analysisResult.gentleArea }} m²</span>
            </div>
            <div class="stat-item">
              <span class="label">中坡面积:</span>
              <span class="value">{{ analysisResult.moderateArea }} m²</span>
            </div>
            <div class="stat-item">
              <span class="label">陡坡面积:</span>
              <span class="value">{{ analysisResult.steepArea }} m²</span>
            </div>
            <div class="stat-item">
              <span class="label">极陡坡面积:</span>
              <span class="value">{{ analysisResult.verysteepArea }} m²</span>
            </div>
            <div class="stat-item total">
              <span class="label">总面积:</span>
              <span class="value">{{ analysisResult.totalArea }} m²</span>
            </div>
          </div>
        </div>

        <div class="tips">
          <p><strong>使用说明:</strong></p>
          <p>1. 确保已切换到 Cesium World Terrain 地形</p>
          <p>2. 点击"绘制分析区域"开始选择分析区域</p>
          <p>3. 在地图上点击绘制多边形区域（至少3个点）</p>
          <p>4. 右键完成区域绘制</p>
          <p>5. 设置分析参数后点击"开始坡度分析"</p>
          <p><strong>注意:</strong> 默认地形无法进行真实坡度分析</p>
        </div>
      </div>
    </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';

// Props
const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

// Emits
const emit = defineEmits(['close', 'back']);

// 状态管理
const visible = ref(false);
const isSelecting = ref(false);
const hasSelectedArea = ref(false);
const isAnalyzing = ref(false);
const analysisResult = ref(null);
const analysisProgress = ref(0);
const analysisProgressText = ref('');

// 显示选项
const showSlope = ref(true);
const showAspect = ref(false);
const showLabels = ref(false);

// 分析参数
const analysisResolution = ref('medium');
const sampleDistance = ref(50);
const opacity = ref(0.7);

// 坡度颜色配置
const slopeColors = ref({
  flat: '#00ff00',      // 绿色 - 平地
  gentle: '#ffff00',    // 黄色 - 缓坡
  moderate: '#ff8000',  // 橙色 - 中坡
  steep: '#ff0000',     // 红色 - 陡坡
  verysteep: '#800080'  // 紫色 - 极陡坡
});

// Cesium 相关变量
let handler = null;
let selectedPolygon = null;
let slopeAnalysisEntities = [];
let aspectArrows = [];

// 坡向名称映射
const aspectNames = {
  'N': '北', 'NE': '东北', 'E': '东', 'SE': '东南',
  'S': '南', 'SW': '西南', 'W': '西', 'NW': '西北'
};

// 更新采样间距
const updateSampleDistance = () => {
  const distances = {
    low: 100,
    medium: 50,
    high: 25,
    ultra: 10
  };
  sampleDistance.value = distances[analysisResolution.value];
};

// 方法
const openDialog = () => {
  visible.value = true;
  initializeDrawingTools();
  console.log('坡度分析面板已打开');
};

const closeDialog = () => {
  visible.value = false;
  cleanup();
  emit('close');
  console.log('坡度分析面板已关闭');
};

const backToMain = () => {
  visible.value = false;
  emit('back');
  console.log('返回主面板');
};

const initializeDrawingTools = () => {
  if (!props.viewer) return;

  if (handler) {
    handler.destroy();
  }

  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
};

const startAreaSelection = () => {
  if (!props.viewer) return;

  isSelecting.value = true;
  clearSelection();

  if (!handler) {
    initializeDrawingTools();
  }

  let activePoints = [];
  let activeEntity = null;

  // 清理之前的事件监听器
  try {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  } catch (e) {
    // 忽略移除不存在的监听器错误
  }

  handler.setInputAction((click) => {
    try {
      const ray = props.viewer.camera.getPickRay(click.position);
      const position = props.viewer.scene.globe.pick(ray, props.viewer.scene);

      if (!position) {
        console.warn('无法获取有效的地面位置');
        return;
      }

      activePoints.push(position);
      console.log('添加点:', activePoints.length, position);

      if (activePoints.length === 1) {
        // 第一个点，创建一个临时点实体
        activeEntity = props.viewer.entities.add({
          position: position,
          point: {
            pixelSize: 8,
            color: Cesium.Color.CYAN,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
          }
        });
      } else if (activePoints.length === 2) {
        // 第二个点，创建线段
        props.viewer.entities.remove(activeEntity);
        activeEntity = props.viewer.entities.add({
          polyline: {
            positions: activePoints,
            width: 3,
            material: Cesium.Color.CYAN,
            clampToGround: true
          }
        });
      } else if (activePoints.length >= 3) {
        // 三个点及以上，创建多边形
        props.viewer.entities.remove(activeEntity);
        activeEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.CallbackProperty(() => {
              // 确保至少有3个点才返回有效的 hierarchy
              if (activePoints.length >= 3) {
                return new Cesium.PolygonHierarchy(activePoints);
              }
              return undefined;
            }, false),
            material: Cesium.Color.CYAN.withAlpha(0.3),
            outline: false,
            height: 0,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            classificationType: Cesium.ClassificationType.BOTH
          },
          polyline: {
            positions: new Cesium.CallbackProperty(() => {
              // 创建闭合的边界线
              if (activePoints.length >= 3) {
                return [...activePoints, activePoints[0]];
              }
              return activePoints;
            }, false),
            width: 2,
            material: Cesium.Color.CYAN,
            clampToGround: true
          }
        });
      }
    } catch (error) {
      console.error('点击处理错误:', error);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  handler.setInputAction(() => {
    try {
      console.log('检测到右键点击，当前点数:', activePoints.length);

      if (activePoints.length >= 3) {
        selectedPolygon = activeEntity;
        hasSelectedArea.value = true;
        isSelecting.value = false;

        // 确保最终的多边形有正确的层次结构
        if (activeEntity && activeEntity.polygon) {
          activeEntity.polygon.hierarchy = new Cesium.PolygonHierarchy(activePoints);
          activeEntity.polyline.positions = [...activePoints, activePoints[0]];
        }

        // 移除绘制事件监听
        handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
        handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);

        console.log('区域选择完成，总点数:', activePoints.length);
      } else {
        console.log('点数不足，无法完成绘制，至少需要3个点');
        // 清理不完整的绘制
        if (activeEntity) {
          props.viewer.entities.remove(activeEntity);
          activeEntity = null;
        }
        activePoints = [];
      }
    } catch (error) {
      console.error('右键处理错误:', error);
    }
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

const clearSelection = () => {
  try {
    if (selectedPolygon && props.viewer && props.viewer.entities.contains(selectedPolygon)) {
      props.viewer.entities.remove(selectedPolygon);
    }
    selectedPolygon = null;
    hasSelectedArea.value = false;
    isSelecting.value = false;

    // 安全地清除事件监听
    if (handler) {
      try {
        handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
        handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
      } catch (e) {
        console.warn('清除事件监听器时出现警告:', e);
      }
    }
    console.log('选择区域已清除');
  } catch (error) {
    console.error('清除选择时出错:', error);
  }
};

// 真实坡度分析实现
const performSlopeAnalysis = async () => {
  if (!hasSelectedArea.value || !props.viewer) return;

  isAnalyzing.value = true;
  analysisProgress.value = 0;
  analysisProgressText.value = '准备分析...';

  try {
    const hierarchy = selectedPolygon.polygon.hierarchy.getValue();
    const positions = hierarchy.positions;

    // 第一步：生成采样点网格
    analysisProgressText.value = '生成采样点网格...';
    const samplePoints = await generateSampleGrid(positions, sampleDistance.value);
    analysisProgress.value = 20;

    // 第二步：获取高程数据
    analysisProgressText.value = '获取地形高程数据...';
    const elevationData = await getElevationData(samplePoints);
    analysisProgress.value = 50;

    // 第三步：计算坡度和坡向
    analysisProgressText.value = '计算坡度和坡向...';
    const slopeAspectData = calculateSlopeAndAspect(elevationData, sampleDistance.value);
    analysisProgress.value = 80;

    // 第四步：生成分析结果
    analysisProgressText.value = '生成分析结果...';
    const result = generateAnalysisResult(slopeAspectData, positions);
    analysisProgress.value = 90;

    // 第五步：在地图上显示结果
    analysisProgressText.value = '渲染分析结果...';
    await displayRealSlopeAnalysis(slopeAspectData);
    analysisProgress.value = 100;

    analysisResult.value = result;
    analysisProgressText.value = '分析完成';

    console.log('真实坡度分析完成', result);

  } catch (error) {
    console.error('坡度分析失败:', error);
    analysisProgressText.value = '分析失败: ' + error.message;
  } finally {
    setTimeout(() => {
      isAnalyzing.value = false;
    }, 1000);
  }
};

// 生成采样点网格
const generateSampleGrid = async (polygonPositions, distance) => {
  return new Promise((resolve) => {
    // 计算边界框
    const bounds = calculateBounds(polygonPositions);
    const samplePoints = [];

    // 网格采样
    for (let x = bounds.west; x <= bounds.east; x += distance / 111320) { // 度转米近似
      for (let y = bounds.south; y <= bounds.north; y += distance / 111320) {
        const cartographic = new Cesium.Cartographic(x, y, 0);
        const cartesian = Cesium.Cartographic.toCartesian(cartographic);

        // 检查点是否在多边形内
        if (isPointInPolygon(cartesian, polygonPositions)) {
          samplePoints.push({
            position: cartesian,
            cartographic: cartographic,
            longitude: x,
            latitude: y
          });
        }
      }
    }

    resolve(samplePoints);
  });
};

// 计算多边形边界框
const calculateBounds = (positions) => {
  let west = Infinity, east = -Infinity;
  let south = Infinity, north = -Infinity;

  positions.forEach(position => {
    const cartographic = Cesium.Cartographic.fromCartesian(position);
    west = Math.min(west, cartographic.longitude);
    east = Math.max(east, cartographic.longitude);
    south = Math.min(south, cartographic.latitude);
    north = Math.max(north, cartographic.latitude);
  });

  return { west, east, south, north };
};

// 检查点是否在多边形内
const isPointInPolygon = (point, polygonPositions) => {
  const cartographic = Cesium.Cartographic.fromCartesian(point);
  const testPoint = [cartographic.longitude, cartographic.latitude];

  const polygon = polygonPositions.map(pos => {
    const cart = Cesium.Cartographic.fromCartesian(pos);
    return [cart.longitude, cart.latitude];
  });

  // 射线法判断点是否在多边形内
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    if (((polygon[i][1] > testPoint[1]) !== (polygon[j][1] > testPoint[1])) &&
        (testPoint[0] < (polygon[j][0] - polygon[i][0]) * (testPoint[1] - polygon[i][1]) / (polygon[j][1] - polygon[i][1]) + polygon[i][0])) {
      inside = !inside;
    }
  }

  return inside;
};

// 获取高程数据
const getElevationData = async (samplePoints) => {
  return new Promise(async (resolve, reject) => {
    try {
      const terrainProvider = props.viewer.terrainProvider;
      console.log('地形提供者:', terrainProvider.constructor.name);

      // 检查是否有有效的地形提供者
      if (!terrainProvider || terrainProvider.constructor.name === 'EllipsoidTerrainProvider') {
        reject(new Error('当前使用默认地形，无法进行真实坡度分析。请切换到 Cesium World Terrain 或其他地形数据源。'));
        return;
      }

      // 分批处理避免一次性请求过多
      const batchSize = 50; // 减小批次大小
      const results = [];

      for (let i = 0; i < samplePoints.length; i += batchSize) {
        const batch = samplePoints.slice(i, i + batchSize);
        console.log(`处理批次 ${Math.floor(i/batchSize) + 1}/${Math.ceil(samplePoints.length/batchSize)}`);

        try {
          const cartographics = batch.map(point => point.cartographic);
          const updatedPositions = await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);

          const batchResults = batch.map((point, index) => ({
            ...point,
            elevation: updatedPositions[index].height || 0
          }));

          results.push(...batchResults);

          // 添加小延迟避免过快请求
          if (i + batchSize < samplePoints.length) {
            await new Promise(resolve => setTimeout(resolve, 100));
          }

        } catch (error) {
          console.warn(`批次处理失败`, error);
          reject(error);
          return;
        }
      }

      console.log(`高程数据获取完成，共 ${results.length} 个点`);
      resolve(results);

    } catch (error) {
      console.error(`获取高程数据失败:`, error);
      reject(error);
    }
  });
};

// 计算坡度和坡向
const calculateSlopeAndAspect = (elevationData, gridSpacing) => {
  const results = [];
  const gridSize = Math.sqrt(elevationData.length);

  // 为每个点创建网格索引
  const grid = {};
  elevationData.forEach((point, index) => {
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;
    grid[`${row}_${col}`] = point;
  });

  elevationData.forEach((point, index) => {
    const row = Math.floor(index / gridSize);
    const col = index % gridSize;

    // 获取周围8个点的高程（3x3窗口）
    const neighbors = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const neighborKey = `${row + dr}_${col + dc}`;
        const neighbor = grid[neighborKey];
        neighbors.push(neighbor ? neighbor.elevation : point.elevation);
      }
    }

    // Sobel算子计算坡度和坡向
    const [dzdx, dzdy] = calculateGradient(neighbors, gridSpacing);
    const slope = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * 180 / Math.PI;
    let aspect = Math.atan2(dzdy, -dzdx) * 180 / Math.PI;

    // 标准化坡向到0-360度
    if (aspect < 0) aspect += 360;

    results.push({
      ...point,
      slope: slope,
      aspect: aspect,
      slopeCategory: getSlopeCategory(slope),
      aspectDirection: getAspectDirection(aspect)
    });
  });

  return results;
};

// 使用Sobel算子计算梯度
const calculateGradient = (neighbors, spacing) => {
  // Sobel算子
  const sobelX = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1]
  ];

  const sobelY = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1]
  ];

  let dzdx = 0;
  let dzdy = 0;

  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      const elevation = neighbors[i * 3 + j];
      dzdx += sobelX[i][j] * elevation;
      dzdy += sobelY[i][j] * elevation;
    }
  }

  // 归一化
  dzdx /= (8 * spacing);
  dzdy /= (8 * spacing);

  return [dzdx, dzdy];
};

// 获取坡度类别
const getSlopeCategory = (slope) => {
  if (slope <= 5) return 'flat';
  if (slope <= 15) return 'gentle';
  if (slope <= 25) return 'moderate';
  if (slope <= 35) return 'steep';
  return 'verysteep';
};

// 获取坡向方向
const getAspectDirection = (aspect) => {
  if (aspect >= 337.5 || aspect < 22.5) return 'N';
  if (aspect < 67.5) return 'NE';
  if (aspect < 112.5) return 'E';
  if (aspect < 157.5) return 'SE';
  if (aspect < 202.5) return 'S';
  if (aspect < 247.5) return 'SW';
  if (aspect < 292.5) return 'W';
  if (aspect < 337.5) return 'NW';
  return 'N';
};

// 生成分析结果统计
const generateAnalysisResult = (slopeAspectData, polygonPositions) => {
  const totalPoints = slopeAspectData.length;
  const cellArea = sampleDistance.value * sampleDistance.value; // 每个采样点代表的面积

  // 统计各坡度等级的点数
  const categoryCounts = {
    flat: 0, gentle: 0, moderate: 0, steep: 0, verysteep: 0
  };

  // 坡向统计
  const aspectCounts = {
    N: 0, NE: 0, E: 0, SE: 0, S: 0, SW: 0, W: 0, NW: 0
  };

  let totalSlope = 0;
  let maxSlope = 0;

  slopeAspectData.forEach(point => {
    categoryCounts[point.slopeCategory]++;
    aspectCounts[point.aspectDirection]++;
    totalSlope += point.slope;
    maxSlope = Math.max(maxSlope, point.slope);
  });

  // 找出主要坡向
  const dominantAspectKey = Object.keys(aspectCounts).reduce((a, b) => 
    aspectCounts[a] > aspectCounts[b] ? a : b
  );

  const totalArea = totalPoints * cellArea;

  return {
    samplePoints: totalPoints,
    averageSlope: (totalSlope / totalPoints).toFixed(1),
    maxSlope: maxSlope.toFixed(1),
    dominantAspect: `${aspectNames[dominantAspectKey]} (${dominantAspectKey})`,
    flatArea: Math.round(categoryCounts.flat * cellArea),
    gentleArea: Math.round(categoryCounts.gentle * cellArea),
    moderateArea: Math.round(categoryCounts.moderate * cellArea),
    steepArea: Math.round(categoryCounts.steep * cellArea),
    verysteepArea: Math.round(categoryCounts.verysteep * cellArea),
    totalArea: Math.round(totalArea),
    aspectDistribution: aspectCounts
  };
};

// 在地图上显示真实的坡度分析结果
const displayRealSlopeAnalysis = async (slopeAspectData) => {
  if (!props.viewer) return;

  clearAnalysisDisplay();

  try {
    // 显示坡度
    if (showSlope.value) {
      console.log('开始显示坡度分析结果...');

      slopeAspectData.forEach((point, index) => {
        try {
          const color = getSlopeColor(point.slopeCategory);

          // 使用广告牌或点实体，避免与地形冲突
          const entity = props.viewer.entities.add({
            position: point.position,
            point: {
              pixelSize: 6,
              color: color.withAlpha(opacity.value),
              outlineColor: color,
              outlineWidth: 1,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              disableDepthTestDistance: Number.POSITIVE_INFINITY, // 防止被地形遮挡
              scaleByDistance: new Cesium.NearFarScalar(1000, 1.0, 10000, 0.5) // 距离缩放
            },
            // 添加标签显示坡度值
            label: {
              text: point.slope.toFixed(1) + '°',
              font: '10px sans-serif',
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 1,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              pixelOffset: new Cesium.Cartesian2(0, -20),
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
              show: false, // 默认不显示，可以通过控制面板开启
              scale: 0.8
            }
          });

          slopeAnalysisEntities.push(entity);

        } catch (error) {
          console.warn(`显示坡度点 ${index} 时出错:`, error);
        }
      });

      console.log(`坡度显示完成，共 ${slopeAnalysisEntities.length} 个点`);
    }

    // 显示坡向箭头
    if (showAspect.value) {
      console.log('开始显示坡向箭头...');

      // 降低箭头密度，避免过于密集
      const arrowSpacing = Math.max(3, Math.floor(Math.sqrt(slopeAspectData.length) / 10));
      let arrowCount = 0;

      slopeAspectData.forEach((point, index) => {
        if (index % arrowSpacing === 0 && point.slope > 2) { // 只在有明显坡度的地方显示箭头
          try {
            const arrow = createAspectArrow(point);
            if (arrow) {
              aspectArrows.push(arrow);
              arrowCount++;
            }
          } catch (error) {
            console.warn(`创建坡向箭头 ${index} 时出错:`, error);
          }
        }
      });

      console.log(`坡向箭头显示完成，共 ${arrowCount} 个箭头`);
    }

  } catch (error) {
    console.error(`显示分析结果时出错:`, error);
  }
};

// 获取坡度颜色
const getSlopeColor = (category) => {
  const colorString = slopeColors.value[category];
  return Cesium.Color.fromCssColorString(colorString);
};

// 创建坡向箭头
const createAspectArrow = (point) => {
  if (!props.viewer) return null;

  try {
    const position = point.position;
    const aspectRad = point.aspect * Math.PI / 180;

    // 计算箭头终点，长度基于坡度
    const baseLength = sampleDistance.value * 1.5;
    const lengthMultiplier = Math.min(point.slope / 30, 1); // 坡度越大箭头越长
    const length = baseLength * (0.5 + lengthMultiplier * 0.5);

    // 获取位置的地理坐标
    const cartographic = Cesium.Cartographic.fromCartesian(position);

    // 计算新的经纬度位置
    const deltaLon = (Math.sin(aspectRad) * length) / (111320 * Math.cos(cartographic.latitude));
    const deltaLat = (Math.cos(aspectRad) * length) / 111320;

    const endCartographic = new Cesium.Cartographic(
      cartographic.longitude + deltaLon,
      cartographic.latitude + deltaLat,
      cartographic.height
    );

    const endPosition = Cesium.Cartographic.toCartesian(endCartographic);

    // 创建箭头线段
    const entity = props.viewer.entities.add({
      polyline: {
        positions: [position, endPosition],
        width: 3,
        material: new Cesium.PolylineArrowMaterialProperty(
          Cesium.Color.YELLOW.withAlpha(0.8)
        ),
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        clampToGround: true
      }
    });

    return entity;

  } catch (error) {
    console.warn('创建坡向箭头失败:', error);
    return null;
  }
};

// 清除分析显示
const clearAnalysisDisplay = () => {
  try {
    // 清除坡度点
    slopeAnalysisEntities.forEach(entity => {
      if (props.viewer && props.viewer.entities && props.viewer.entities.contains(entity)) {
        props.viewer.entities.remove(entity);
      }
    });
    slopeAnalysisEntities = [];

    // 清除坡向箭头
    aspectArrows.forEach(entity => {
      if (props.viewer && props.viewer.entities && props.viewer.entities.contains(entity)) {
        props.viewer.entities.remove(entity);
      }
    });
    aspectArrows = [];

    console.log('分析显示已清除');
  } catch (error) {
    console.error('清除分析显示时出错:', error);
  }
};

// 切换标签显示
const toggleLabels = () => {
  slopeAnalysisEntities.forEach(entity => {
    if (entity.label) {
      entity.label.show = showLabels.value;
    }
  });
};

// 更新显示
const updateDisplay = () => {
  if (analysisResult.value) {
    // 需要保存之前的数据以重新显示
    console.log('更新显示设置');
    // 这里可以重新调用 displayRealSlopeAnalysis 如果有保存的数据
  }
};

const updateOpacity = () => {
  slopeAnalysisEntities.forEach(entity => {
    if (entity.point) {
      const currentColor = entity.point.color.getValue();
      entity.point.color = currentColor.withAlpha(opacity.value);
    }
  });
};

const exportResults = () => {
  if (!analysisResult.value) return;

  const data = {
    analysis: 'real_slope_analysis',
    timestamp: new Date().toISOString(),
    parameters: {
      resolution: analysisResolution.value,
      sampleDistance: sampleDistance.value,
      opacity: opacity.value,
      colors: slopeColors.value,
      showSlope: showSlope.value,
      showAspect: showAspect.value
    },
    results: analysisResult.value
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `real_slope_analysis_${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);

  console.log('真实坡度分析结果已导出');
};

const clearAnalysis = () => {
  clearAnalysisDisplay();
  analysisResult.value = null;
  console.log('坡度分析结果已清除');
};

const cleanup = () => {
  try {
    clearSelection();
    clearAnalysisDisplay();

    if (handler && !handler.isDestroyed()) {
      handler.destroy();
      handler = null;
    }
    console.log('清理完成');
  } catch (error) {
    console.error('清理时出错:', error);
  }
};

onUnmounted(() => {
  cleanup();
});

// 暴露方法给父组件
defineExpose({
  openDialog,
  closeDialog
});
</script>

<style scoped>
/* 返回按钮容器 - 完全独立定位 */
.back-button-container {
  position: fixed;
  top: 20px;
  left: 20px;
  display: flex;
  gap: 10px;
  z-index: 1002;
}

.back-btn, .close-analysis-btn {
  background: linear-gradient(135deg, 
#1abc9c 0%, 
#16a085 100%);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 10px 15px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(26, 188, 156, 0.3);
}

.back-btn:hover, .close-analysis-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(26, 188, 156, 0.4);
}

.close-analysis-btn {
  background: linear-gradient(135deg, 
#e74c3c 0%, 
#c0392b 100%);
  box-shadow: 0 4px 12px rgba(231, 76, 60, 0.3);
}

.close-analysis-btn:hover {
  box-shadow: 0 6px 20px rgba(231, 76, 60, 0.4);
}

.icon-back, .icon-close {
  font-size: 16px;
  font-weight: bold;
}

/* 分析面板 - 右侧固定定位，不使用全屏覆盖 */
.slope-analysis-panel {
  position: fixed;
  top: 20px;
  right: 20px;
  background: linear-gradient(135deg, 
#2c3e50 0%, 
#34495e 100%);
  border-radius: 12px;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
  width: 420px;
  max-height: calc(100vh - 40px);
  overflow-y: auto;
  border: 1px solid 
#52c4b3;
  z-index: 1001;
}

.panel-header {
  background: linear-gradient(135deg, 
#27ae60 0%, 
#229954 100%);
  color: white;
  padding: 15px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-radius: 12px 12px 0 0;
}

.panel-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.close-btn {
  background: none;
  border: none;
  color: white;
  font-size: 18px;
  cursor: pointer;
  padding: 5px;
  border-radius: 50%;
  transition: background-color 0.3s;
}

.close-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.panel-content {
  padding: 20px;
  color: white;
}

.analysis-controls {
  margin-bottom: 20px;
}

.control-group {
  margin-bottom: 15px;
}

.control-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: 
#ecf0f1;
}

.button-group {
  display: flex;
  gap: 10px;
}

.control-btn {
  background: linear-gradient(135deg, 
#3498db 0%, 
#2980b9 100%);
  border: none;
  border-radius: 6px;
  color: white;
  padding: 8px 12px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
  flex: 1;
}

.control-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
}

.control-btn.active {
  background: linear-gradient(135deg, 
#e74c3c 0%, 
#c0392b 100%);
}

.slope-levels {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.level-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.level-item input[type="color"] {
  width: 30px;
  height: 20px;
  border: none;
  border-radius: 3px;
  cursor: pointer;
}

.level-item span {
  font-size: 12px;
  color: 
#bdc3c7;
}

.control-group select {
  width: 100%;
  padding: 8px;
  border: 1px solid 
#52c4b3;
  border-radius: 6px;
  background: 
#34495e;
  color: white;
  margin-bottom: 5px;
}

.resolution-info {
  font-size: 11px;
  color: 
#95a5a6;
  font-style: italic;
}

.display-options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: 
#bdc3c7;
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  margin: 0;
}

.control-group input[type="range"] {
  width: calc(100% - 50px);
  margin-right: 10px;
}

.analysis-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

.action-btn {
  padding: 12px;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
  transition: all 0.3s ease;
}

.action-btn.primary {
  background: linear-gradient(135deg, 
#27ae60 0%, 
#229954 100%);
  color: white;
}

.action-btn.secondary {
  background: linear-gradient(135deg, 
#3498db 0%, 
#2980b9 100%);
  color: white;
}

.action-btn.danger {
  background: linear-gradient(135deg, 
#e74c3c 0%, 
#c0392b 100%);
  color: white;
}

.action-btn:disabled {
  background: 
#7f8c8d;
  cursor: not-allowed;
}

.action-btn:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

/* 分析进度条 */
.analysis-progress {
  margin-bottom: 20px;
  background: rgba(52, 73, 94, 0.8);
  border-radius: 8px;
  padding: 15px;
  border: 1px solid 
#52c4b3;
}

.progress-bar {
  width: 100%;
  height: 8px;
  background: 
#34495e;
  border-radius: 4px;
  overflow: hidden;
  margin-bottom: 10px;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, 
#1abc9c 0%, 
#27ae60 100%);
  transition: width 0.3s ease;
}

.progress-text {
  font-size: 12px;
  color: 
#bdc3c7;
  display: block;
  text-align: center;
}

.analysis-results {
  background: rgba(52, 73, 94, 0.8);
  border-radius: 8px;
  padding: 15px;
  margin-bottom: 20px;
  border: 1px solid 
#52c4b3;
}

.analysis-results h5 {
  margin: 0 0 15px 0;
  color: 
#1abc9c;
  font-size: 14px;
}

.result-stats {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result-stats hr {
  border: none;
  border-top: 1px solid 
#52c4b3;
  margin: 10px 0;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 4px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.stat-item.total {
  border-top: 2px solid 
#1abc9c;
  border-bottom: none;
  font-weight: 600;
  color: 
#1abc9c;
  margin-top: 8px;
  padding-top: 8px;
}

.stat-item .label {
  font-size: 12px;
  color: 
#bdc3c7;
}

.stat-item .value {
  font-size: 12px;
  font-weight: 500;
  color: 
#ecf0f1;
}

.tips {
  background: rgba(52, 73, 94, 0.6);
  border-radius: 6px;
  padding: 15px;
  margin-top: 15px;
}

.tips p {
  margin: 5px 0;
  font-size: 12px;
  color: 
#bdc3c7;
  line-height: 1.4;
}

.tips strong {
  color: 
#1abc9c;
}

/* 滚动条样式 */
.slope-analysis-panel::-webkit-scrollbar {
  width: 6px;
}

.slope-analysis-panel::-webkit-scrollbar-track {
  background: 
#34495e;
  border-radius: 3px;
}

.slope-analysis-panel::-webkit-scrollbar-thumb {
  background: 
#52c4b3;
  border-radius: 3px;
}

.slope-analysis-panel::-webkit-scrollbar-thumb:hover {
  background: 
#1abc9c;
}
</style>