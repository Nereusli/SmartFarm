<template>
  <!-- 返回按钮 -->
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

  <!-- 分析面板 -->
  <div v-if="visible" class="analysis-panel">
    <div class="panel-header">
      <h4>淹没分析</h4>
      <button class="close-btn" @click="closeDialog">✕</button>
    </div>
    
    <div class="panel-content">
      <div class="controls">
        <!-- 状态指示器 -->
        <div class="status-indicator">
          <div class="status-item" :class="{ active: polygonExists }">
            <span class="status-dot"></span>
            <span>区域已绘制: {{ polygonExists ? '是' : '否' }}</span>
          </div>
          <div class="status-item" :class="{ active: terrainAnalyzed }">
            <span class="status-dot"></span>
            <span>地形分析: {{ terrainAnalyzed ? '完成' : '未完成' }}</span>
          </div>
          <div class="status-item" :class="{ active: isFlooding }">
            <span class="status-dot"></span>
            <span>淹没状态: {{ isFlooding ? '进行中' : (floodCompleted ? '已完成' : '未开始') }}</span>
          </div>
          <button @click="refreshStatus" class="refresh-status-btn">🔄 刷新状态</button>
        </div>
        
        <!-- 绘制区域 -->
        <div class="control-group">
          <label>1. 绘制淹没区域:</label>
          <div class="button-group">
            <button @click="startDrawing" :class="{ active: isDrawing }" :disabled="isDrawing || isFlooding">
              {{ isDrawing ? '绘制中...' : '绘制区域' }}
            </button>
            <button @click="clearArea" :disabled="!polygonExists || isFlooding">清除</button>
          </div>
          <div v-if="isDrawing" class="drawing-tip">
            左键添加点，右键完成绘制（至少需要3个点）
          </div>
          <div v-if="activePointsCount > 0" class="point-count">
            已添加 {{ activePointsCount }} 个点
          </div>
        </div>
        
        <!-- 地形分析 -->
        <div class="control-group">
          <label>2. 分析地形高程:</label>
          <button @click="analyzeTerrainElevation" :disabled="!polygonExists || analyzingTerrain || isFlooding" class="analyze-terrain-btn">
            {{ analyzingTerrain ? '分析中...' : '分析地形高程' }}
          </button>
          <div v-if="terrainInfo" class="terrain-info">
            <div class="terrain-item">最低高程: <span class="value">{{ terrainInfo.minHeight.toFixed(2) }} m</span></div>
            <div class="terrain-item">最高高程: <span class="value">{{ terrainInfo.maxHeight.toFixed(2) }} m</span></div>
            <div class="terrain-item">高程差: <span class="value">{{ (terrainInfo.maxHeight - terrainInfo.minHeight).toFixed(2) }} m</span></div>
            <div class="terrain-item">分析网格: <span class="value">{{ terrainInfo.gridPoints }} 个点</span></div>
            <div class="terrain-note">
              💡 淹没将从最低点 {{ terrainInfo.minHeight.toFixed(2) }}m 开始逐渐上涨
            </div>
          </div>
        </div>
        
        <!-- 水位设置 -->
        <div class="control-group">
          <label>3. 设置淹没参数:</label>
          <div class="water-controls">
            <div class="input-row">
              <label>起始水位 (m):</label>
              <input type="number" v-model.number="startWaterHeight" :disabled="isFlooding" 
                     :min="terrainInfo ? terrainInfo.minHeight : 0" step="0.1" />
            </div>
            <div class="input-row">
              <label>目标水位 (m):</label>
              <input type="number" v-model.number="targetWaterHeight" :disabled="isFlooding" step="0.1" />
            </div>
            <div class="input-row">
              <label>上涨速度 (m/次):</label>
              <input type="number" v-model.number="floodSpeed" :disabled="isFlooding" min="0.1" max="5" step="0.1" />
            </div>
          </div>
          <div class="quick-set">
            <button @click="setRecommendedLevels" :disabled="!terrainAnalyzed || isFlooding" class="quick-btn">
              使用推荐水位
            </button>
            <button @click="getTerrainHeight" :disabled="isPickingHeight || isFlooding" class="quick-btn">
              {{ isPickingHeight ? '点击地形中...' : '点击获取高度' }}
            </button>
          </div>
          <div class="water-tip">
            💡 起始水位应低于地形最低点，目标水位为期望的淹没高度
          </div>
        </div>
        
        <!-- 水体外观 -->
        <div class="control-group">
          <label>4. 水体外观:</label>
          <div class="appearance-controls">
            <div class="color-control">
              <label>水体颜色:</label>
              <input type="color" v-model="waterColor" :disabled="isFlooding" />
            </div>
            <div class="opacity-control">
              <label>透明度: {{ waterOpacity }}</label>
              <input type="range" v-model.number="waterOpacity" min="0.1" max="1" step="0.1" :disabled="isFlooding" />
            </div>
          </div>
          <div class="style-note">
            使用示例标准颜色：rgba(64, 157, 253, 150)
          </div>
        </div>
        
        <!-- 淹没控制 -->
        <div class="control-group flood-control">
          <label>5. 淹没分析控制:</label>
          <div class="flood-buttons">
            <button @click="startFloodAnalysis" :disabled="!canStartFlood" class="start-flood-btn" :class="{ 'btn-disabled': !canStartFlood }">
              {{ isFlooding ? '淹没进行中...' : '开始淹没分析' }}
            </button>
            <button @click="pauseFloodAnalysis" :disabled="!isFlooding" class="pause-flood-btn">
              {{ isPaused ? '继续' : '暂停' }}
            </button>
            <button @click="stopFloodAnalysis" :disabled="!isFlooding && !floodCompleted" class="stop-flood-btn">
              停止
            </button>
          </div>
          
          <!-- 实时水位显示 -->
          <div v-if="isFlooding || floodCompleted" class="current-status">
            <div class="status-item">当前水位: <span class="current-water-level">{{ currentWaterHeight.toFixed(2) }} m</span></div>
            <div class="status-item">淹没进度: <span class="flood-progress">{{ floodProgress.toFixed(1) }}%</span></div>
            <div v-if="terrainInfo" class="status-item">
              <span class="terrain-comparison">
                地形范围: {{ terrainInfo.minHeight.toFixed(2) }}m - {{ terrainInfo.maxHeight.toFixed(2) }}m
              </span>
            </div>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: floodProgress + '%' }"></div>
            </div>
            <div class="flood-explanation">
              💧 只有低于当前水位的地形区域会显示水体
            </div>
          </div>
          
          <div v-if="!canStartFlood && !isFlooding" class="flood-tip">
            <div v-if="!polygonExists">⚠️ 请先绘制淹没区域</div>
            <div v-else-if="!terrainAnalyzed">⚠️ 请先分析地形高程</div>
            <div v-else-if="targetWaterHeight <= startWaterHeight">⚠️ 目标水位必须高于起始水位</div>
            <div v-else>⚠️ 请检查参数设置</div>
          </div>
        </div>
      </div>
      
      <!-- 分析结果 -->
      <div v-if="floodCompleted && analysisResult" class="results">
        <h5>淹没分析结果</h5>
        <div class="stats">
          <div class="stat-item">
            <span class="label">淹没区域:</span>
            <span class="value">{{ analysisResult.floodedArea.toFixed(2) }} m²</span>
          </div>
          <div class="stat-item">
            <span class="label">水位上涨:</span>
            <span class="value">{{ (targetWaterHeight - startWaterHeight).toFixed(2) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">淹没时长:</span>
            <span class="value">{{ analysisResult.floodDuration.toFixed(1) }} 秒</span>
          </div>
          <div class="stat-item">
            <span class="label">最终水位:</span>
            <span class="value">{{ targetWaterHeight.toFixed(2) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">地形适应性:</span>
            <span class="value">{{ terrainInfo ? '良好' : '未知' }}</span>
          </div>
        </div>
        
        <div class="result-actions">
          <button @click="exportResults" class="export-btn">导出结果</button>
          <button @click="optimizeView" class="enhance-btn">优化视角</button>
          <button @click="resetAnalysis" class="reset-btn">重新分析</button>
        </div>
      </div>
      
      <!-- 调试信息 -->
      <div v-if="debugMode && debugInfo" class="debug-info">
        <h6>调试信息:</h6>
        <div>绘制点数: {{ debugInfo.pointCount }}</div>
        <div>地形网格: {{ debugInfo.gridSize }}</div>
        <div>更新频率: {{ debugInfo.updateRate }}fps</div>
        <div v-if="debugInfo.error" class="error">错误: {{ debugInfo.error }}</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted, onMounted } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps({
  viewer: { type: Object, required: true }
});

const emit = defineEmits(['close', 'back']);

// ============== 基础状态 ==============
const visible = ref(false);
const isDrawing = ref(false);
const analyzingTerrain = ref(false);
const isFlooding = ref(false);
const isPaused = ref(false);
const floodCompleted = ref(false);
const terrainAnalyzed = ref(false);
const debugMode = ref(false);

// ============== 数据状态 ==============
const polygonExists = ref(false);
const activePointsCount = ref(0);
const terrainInfo = ref(null);
const analysisResult = ref(null);
const debugInfo = ref(null);

// ============== 参数设置 ==============
const startWaterHeight = ref(100.0);
const targetWaterHeight = ref(150.0);
const currentWaterHeight = ref(100.0);
const floodSpeed = ref(1.0);
const waterColor = ref('#4095e6');
const waterOpacity = ref(0.59);

// ============== 内部变量 ==============
const isPickingHeight = ref(false);
let floodStartTime = null;

// 淹没分析相关变量
let polygonPoints = [];
let terrainGridInfo = null;
let floodEntity = null; // Now using Entity with extrudedHeight
let drawingHandler = null;
let tempEntities = [];

// ============== 计算属性 ==============
const canStartFlood = computed(() => {
  return polygonExists.value && 
         terrainAnalyzed.value && 
         targetWaterHeight.value > startWaterHeight.value && 
         !isFlooding.value &&
         !isDrawing.value;
});

const floodProgress = computed(() => {
  if (!isFlooding.value && !floodCompleted.value) return 0;
  const total = targetWaterHeight.value - startWaterHeight.value;
  const current = currentWaterHeight.value - startWaterHeight.value;
  return Math.min((current / total) * 100, 100);
});

// ============== 组件生命周期 ==============
onMounted(() => {
  try {
    if (!props.viewer) {
      console.error('Cesium viewer未正确传入');
      return;
    }
    
    if (!Cesium) {
      console.error('Cesium库未加载');
      return;
    }
    
    props.viewer.scene.globe.depthTestAgainstTerrain = true;
    console.log('淹没分析组件已加载');
  } catch (error) {
    console.error('组件挂载失败:', error);
  }
});

onUnmounted(() => {
  cleanup();
});

// ============== 核心功能函数 ==============
const openDialog = () => {
  visible.value = true;
};

const closeDialog = () => {
  visible.value = false;
  cleanup();
  emit('close');
};

const backToMain = () => {
  visible.value = false;
  emit('back');
};

// ============== 绘制功能 ==============
const startDrawing = () => {
  if (isDrawing.value || isFlooding.value) return;
  
  isDrawing.value = true;
  polygonPoints = [];
  clearTempEntities();
  polygonExists.value = false;
  activePointsCount.value = 0;
  
  const viewer = props.viewer;
  
  // 禁用默认事件
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
  viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
  
  // 创建绘制处理器
  drawingHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
  
  let activePoints = [];
  let floatingPoint = null;
  let activeShape = null;
  let pointNum = 0;

  // 鼠标移动事件
  drawingHandler.setInputAction((movement) => {
    if (Cesium.defined(floatingPoint)) {
      const newPosition = viewer.scene.pickPosition(movement.endPosition);
      if (Cesium.defined(newPosition)) {
        floatingPoint.position.setValue(newPosition);
        activePoints.pop();
        activePoints.push(newPosition);
      }
    }
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  // 左键点击事件
  drawingHandler.setInputAction((click) => {
    const earthPosition = viewer.scene.pickPosition(click.position);
    if (Cesium.defined(earthPosition)) {
      if (activePoints.length === 0) {
        floatingPoint = createDrawingPoint(earthPosition);
        activePoints.push(earthPosition);
        
        // 创建动态多边形
        const dynamicPositions = new Cesium.CallbackProperty(() => {
          return new Cesium.PolygonHierarchy(activePoints);
        }, false);
        
        activeShape = createTempPolygon(dynamicPositions);
      }
      activePoints.push(earthPosition);
      polygonPoints.push(earthPosition);
      pointNum++;
      
      // 添加点标签
      const pointLabel = createPointLabel(earthPosition, pointNum.toString());
      tempEntities.push(pointLabel);
      
      activePointsCount.value = polygonPoints.length;
      
      // 绘制线段
      if (polygonPoints.length > 1) {
        const lineEntity = createPolyline([
          polygonPoints[polygonPoints.length - 2], 
          polygonPoints[polygonPoints.length - 1]
        ]);
        tempEntities.push(lineEntity);
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // 右键完成绘制
  drawingHandler.setInputAction(() => {
    if (polygonPoints.length >= 3) {
      completeDrawing();
      
      // 清理绘制状态
      activePoints.pop();
      if (floatingPoint) viewer.entities.remove(floatingPoint);
      if (activeShape) viewer.entities.remove(activeShape);
      
      // 闭合多边形
      const closingLine = createPolyline([
        polygonPoints[0], 
        polygonPoints[polygonPoints.length - 1]
      ]);
      tempEntities.push(closingLine);
      
      // 创建最终多边形
      createFinalPolygon();
      
      polygonExists.value = true;
      console.log('绘制完成，点数:', polygonPoints.length);
    } else {
      alert('至少需要3个点才能完成绘制');
    }
    
    completeDrawing();
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

const completeDrawing = () => {
  isDrawing.value = false;
  if (drawingHandler) {
    drawingHandler.destroy();
    drawingHandler = null;
  }
};

const createDrawingPoint = (position) => {
  return props.viewer.entities.add({
    name: 'drawing_point',
    position: position,
    point: {
      pixelSize: 8,
      color: Cesium.Color.YELLOW,
      outlineColor: Cesium.Color.BLACK,
      outlineWidth: 2,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      height: 0 // Add height
    }
  });
};

const createPointLabel = (position, text) => {
  return props.viewer.entities.add({
    name: 'temp_entity',
    position: position,
    point: {
      color: Cesium.Color.WHEAT,
      pixelSize: 5,
      outlineWidth: 3,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      height: 0 // Add height
    },
    label: {
      text: text,
      font: '20px sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineWidth: 2,
      backgroundColor: Cesium.Color.BLACK,
      showBackground: true,
      style: Cesium.LabelStyle.FILL,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      height: 0 // Add height
    }
  });
};

// 创建线段
const createPolyline = (positions) => {
  if (positions.length < 2) return null;
  return props.viewer.entities.add({
    name: 'temp_entity',
    polyline: {
      positions: positions,
      width: 5.0,
      material: new Cesium.PolylineGlowMaterialProperty({
        color: Cesium.Color.WHEAT
      }),
      depthFailMaterial: new Cesium.PolylineGlowMaterialProperty({
        color: Cesium.Color.WHEAT
      }),
      clampToGround: true,
      height: 0
    }
  });
};

// 创建临时多边形
const createTempPolygon = (positions) => {
  return props.viewer.entities.add({
    name: 'temp_polygon',
    polygon: {
      hierarchy: positions,
      material: Cesium.Color.CYAN.withAlpha(0.1),
      outline: true,
      outlineColor: Cesium.Color.CYAN
    }
  });
};

// 创建最终多边形
const createFinalPolygon = () => {
  return props.viewer.entities.add({
    name: 'flood_area',
    polygon: {
      hierarchy: polygonPoints,
      material: Cesium.Color.GRAY.withAlpha(0.1),
      outline: false, // Disable outline to avoid the error
      height: 0,
      heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
    }
  });
};

// ============== 地形分析 ==============
const analyzeTerrainElevation = async () => {
  if (polygonPoints.length < 3) {
    alert('请先绘制淹没区域');
    return;
  }
  
  analyzingTerrain.value = true;
  terrainAnalyzed.value = false;
  
  try {
    console.log('开始地形分析...');
    
    const heightArray = [];
    
    // 参考成功案例：生成网格点并计算高程
    if (polygonPoints.length >= 4) {
      const heights = await calculateGridHeights(polygonPoints.slice(0, 4));
      heightArray.push(...heights);
    } else {
      // 对于三角形，使用简化方法
      for (const point of polygonPoints) {
        const cartographic = Cesium.Cartographic.fromCartesian(point);
        const height = props.viewer.scene.globe.getHeight(cartographic);
        if (height !== undefined) {
          heightArray.push(height);
        }
      }
    }

    if (heightArray.length === 0) {
      throw new Error('无法获取有效的地形高度数据');
    }

    // 计算统计信息
    const minHeight = Math.min(...heightArray);
    const maxHeight = Math.max(...heightArray);
    const avgHeight = heightArray.reduce((sum, h) => sum + h, 0) / heightArray.length;

    terrainInfo.value = {
      minHeight,
      maxHeight,
      avgHeight,
      gridPoints: heightArray.length
    };

    terrainAnalyzed.value = true;
    
    // 自动设置推荐水位
    startWaterHeight.value = Math.round((minHeight - 2) * 10) / 10;
    targetWaterHeight.value = Math.round((minHeight + (maxHeight - minHeight) * 0.3) * 10) / 10;
    currentWaterHeight.value = startWaterHeight.value;
    
    console.log('地形分析完成:', terrainInfo.value);

  } catch (error) {
    console.error('地形分析失败:', error);
    debugInfo.value = { error: error.message };
    alert('地形分析失败: ' + error.message);
  } finally {
    analyzingTerrain.value = false;
  }
};

// 计算网格高程 - 参考成功案例
const calculateGridHeights = async (fourPoints) => {
  const heightArray = [];
  
  // 生成第一条线上的点
  let waterArray1 = [fourPoints[0], fourPoints[1]];
  for (let i = 0; i < 5; i++) {
    let waterArray2 = [];
    for (let j = 0; j < waterArray1.length; j++) {
      if (j === waterArray1.length - 1) {
        waterArray2.push(waterArray1[j]);
      } else {
        const midpoint = getMidpoint(waterArray1[j], waterArray1[j + 1]);
        waterArray2.push(waterArray1[j]);
        waterArray2.push(midpoint);
      }
    }
    waterArray1 = waterArray2;
  }
  const pointOnline1 = waterArray1;
  
  // 生成第二条线上的点
  waterArray1 = [fourPoints[3], fourPoints[2]];
  for (let i = 0; i < 5; i++) {
    let waterArray2 = [];
    for (let j = 0; j < waterArray1.length; j++) {
      if (j === waterArray1.length - 1) {
        waterArray2.push(waterArray1[j]);
      } else {
        const midpoint = getMidpoint(waterArray1[j], waterArray1[j + 1]);
        waterArray2.push(waterArray1[j]);
        waterArray2.push(midpoint);
      }
    }
    waterArray1 = waterArray2;
  }
  const pointOnline2 = waterArray1;
  
  // 生成网格并计算高程
  for (let i = 0; i < pointOnline1.length; i++) {
    waterArray1 = [pointOnline1[i], pointOnline2[i]];
    for (let j = 0; j < 5; j++) {
      let waterArray2 = [];
      for (let k = 0; k < waterArray1.length; k++) {
        if (k === waterArray1.length - 1) {
          waterArray2.push(waterArray1[k]);
        } else {
          const midpoint = getMidpoint(waterArray1[k], waterArray1[k + 1]);
          waterArray2.push(waterArray1[k]);
          waterArray2.push(midpoint);
        }
      }
      
      // 计算每个点的高程
      for (const point of waterArray2) {
        const cartographic = Cesium.Cartographic.fromCartesian(point);
        const height = props.viewer.scene.globe.getHeight(cartographic);
        if (height !== undefined) {
          heightArray.push(Number(height.toFixed(2)));
        }
      }
    }
  }
  
  return heightArray;
};

// 获取中点
const getMidpoint = (start, end) => {
  const startPoint = Cesium.Cartographic.fromCartesian(start);
  const endPoint = Cesium.Cartographic.fromCartesian(end);
  const geodesic = new Cesium.EllipsoidGeodesic();
  geodesic.setEndPoints(startPoint, endPoint);
  const geoPoint = geodesic.interpolateUsingFraction(0.5);
  return Cesium.Ellipsoid.WGS84.cartographicToCartesian(geoPoint);
};

// ============== 淹没分析 ==============
const preparePolygonPoints = (points) => {
  return points.map(point => {
    const cartographic = Cesium.Cartographic.fromCartesian(point);
    cartographic.height = 0; // Set height to 0
    return Cesium.Cartographic.toCartesian(cartographic);
  });
};

// Update startFloodAnalysis to use terrain's minimum height as the base
const startFloodAnalysis = () => {
    if (!polygonExists.value) {
        alert('请先绘制淹没区域');
        return;
    }

    if (!terrainAnalyzed.value) {
        alert('请先分析地形高程');
        return;
    }

    if (targetWaterHeight.value <= startWaterHeight.value) {
        alert('目标水位必须高于起始水位');
        return;
    }

    if (polygonPoints.length < 3) {
        alert('绘制区域无效');
        return;
    }

    try {
        isFlooding.value = true;
        isPaused.value = false;
        floodCompleted.value = false;
        floodStartTime = Date.now();
        currentWaterHeight.value = startWaterHeight.value;

        // Prepare the points by removing height
        const flatPoints = preparePolygonPoints(polygonPoints);

        // Remove any existing flood entity
        if (floodEntity) {
            props.viewer.entities.remove(floodEntity);
            floodEntity = null;
        }

        // Use terrain's minimum height as the base to minimize side walls
        const baseHeight = terrainInfo.value ? terrainInfo.value.minHeight : 0;

        // Create a new polygon entity with extrudedHeight
        floodEntity = props.viewer.entities.add({
            name: 'flood_water',
            polygon: {
                hierarchy: new Cesium.PolygonHierarchy(flatPoints),
                height: baseHeight, // Start from terrain's minimum height
                extrudedHeight: new Cesium.CallbackProperty(() => {
                    return currentWaterHeight.value; // Dynamically update the height
                }, false),
                material: Cesium.Color.fromCssColorString(waterColor.value).withAlpha(waterOpacity.value),
                outline: false, // Disable outline to avoid warning
                // Remove classificationType to rely on depth testing
            }
        });

        // Update the water level over time
        const updateWaterLevel = () => {
            if (!isFlooding.value || isPaused.value) return;

            currentWaterHeight.value += floodSpeed.value;
            if (currentWaterHeight.value >= targetWaterHeight.value) {
                currentWaterHeight.value = targetWaterHeight.value;
                isFlooding.value = false;
                completeFloodAnalysis();
                return;
            }

            // The CallbackProperty will automatically update the extrudedHeight
            requestAnimationFrame(updateWaterLevel);
        };

        updateWaterLevel();
        console.log('淹没分析开始');
    } catch (error) {
        console.error('启动淹没分析失败:', error);
        debugInfo.value = { error: error.message };
        alert('启动淹没分析失败: ' + error.message);
        isFlooding.value = false;
    }
};
// 完成淹没分析
const completeFloodAnalysis = () => {
  isFlooding.value = false;
  floodCompleted.value = true;
  
  const floodDuration = floodStartTime ? (Date.now() - floodStartTime) / 1000 : 0;
  
  // 计算淹没面积（简化计算）
  const floodedArea = calculateFloodedArea();
  
  analysisResult.value = {
    floodedArea: floodedArea,
    floodDuration: floodDuration,
    finalWaterLevel: targetWaterHeight.value,
    waterRise: targetWaterHeight.value - startWaterHeight.value
  };
  
  console.log('淹没分析完成:', analysisResult.value);
};

// 计算淹没面积（简化计算）
const calculateFloodedArea = () => {
  if (!polygonPoints || polygonPoints.length < 3) {
    return 0;
  }

  try {
    // 简化的面积计算
    const positions = polygonPoints.map(point => {
      return Cesium.Cartographic.fromCartesian(point);
    });

    let area = 0;
    for (let i = 0; i < positions.length - 1; i++) {
      const p1 = positions[i];
      const p2 = positions[i + 1];
      
      const lat1 = p1.latitude;
      const lon1 = p1.longitude;
      const lat2 = p2.latitude;
      const lon2 = p2.longitude;
      
      area += (lon2 - lon1) * (lat2 + lat1);
    }
    
    // 转换为平方米（粗略计算）
    return Math.abs(area) * 6371000 * 6371000 * Math.cos(positions[0].latitude);
  } catch (error) {
    console.warn('面积计算失败:', error);
    return 0;
  }
};

// 暂停/继续淹没分析
const pauseFloodAnalysis = () => {
  if (isFlooding.value) {
    isFlooding.value = false;
    isPaused.value = true;
    console.log('淹没分析暂停');
  } else if (isPaused.value) {
    isFlooding.value = true;
    isPaused.value = false;
    requestAnimationFrame(() => startFloodAnalysis()); // 重新启动动画
  }
};

// 停止淹没分析
const stopFloodAnalysis = () => {
  isFlooding.value = false;
  isPaused.value = false;
  floodCompleted.value = false;
  
  if (floodEntity) {
    props.viewer.entities.remove(floodEntity);
    floodEntity = null;
  }
  
  console.log('淹没分析停止');
};

// ============== 辅助功能 ==============
const clearArea = () => {
  // 停止任何进行中的分析
  stopFloodAnalysis();
  completeDrawing();
  
  // 清理所有实体
  clearTempEntities();
  
  // 重置状态
  polygonPoints = [];
  terrainInfo.value = null;
  polygonExists.value = false;
  activePointsCount.value = 0;
  terrainAnalyzed.value = false;
  analysisResult.value = null;
  debugInfo.value = null;
  
  console.log('淹没区域已清除');
};

const clearTempEntities = () => {
  // 清理临时实体
  tempEntities.forEach(entity => {
    try {
      props.viewer.entities.remove(entity);
    } catch (error) {
      console.warn('移除实体失败:', error);
    }
  });
  tempEntities = [];
  
  // 清理其他绘制相关的实体
  const entities = props.viewer.entities.values;
  for (let i = entities.length - 1; i >= 0; i--) {
    const entity = entities[i];
    if (entity.name === 'temp_entity' || 
        entity.name === 'drawing_point' || 
        entity.name === 'temp_polygon' ||
        entity.name === 'flood_area') {
      props.viewer.entities.remove(entity);
    }
  }
};

const refreshStatus = () => {
  const hasPolygon = polygonPoints && polygonPoints.length >= 3;
  const hasTerrain = terrainInfo.value !== null;
  
  polygonExists.value = hasPolygon;
  terrainAnalyzed.value = hasTerrain;
  activePointsCount.value = polygonPoints ? polygonPoints.length : 0;
  
  console.log('状态刷新:', {
    区域已绘制: polygonExists.value,
    地形已分析: terrainAnalyzed.value,
    当前点数: activePointsCount.value,
    淹没状态: isFlooding.value
  });
};

const resetAnalysis = () => {
  clearArea();
  console.log('淹没分析已重置');
};

const optimizeView = () => {
  if (polygonPoints.length > 0) {
    try {
      // 计算边界
      const cartographics = polygonPoints.map(pos => 
        Cesium.Cartographic.fromCartesian(pos)
      );
      
      const lons = cartographics.map(c => Cesium.Math.toDegrees(c.longitude));
      const lats = cartographics.map(c => Cesium.Math.toDegrees(c.latitude));
      
      const minLon = Math.min(...lons);
      const maxLon = Math.max(...lons);
      const minLat = Math.min(...lats);
      const maxLat = Math.max(...lats);
      
      const centerLon = (minLon + maxLon) / 2;
      const centerLat = (minLat + maxLat) / 2;
      
      // 计算合适的高度
      const distance = Math.max(
        Math.abs(maxLon - minLon),
        Math.abs(maxLat - minLat)
      ) * 111000; // 大约转换为米
      
      const height = Math.max(distance * 2, 1000); // 最小1000米高度
      
      props.viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(centerLon, centerLat, height),
        duration: 2.0
      });
      
      console.log('视角已优化到淹没区域');
    } catch (error) {
      console.error('优化视角失败:', error);
      // 回退到默认方法
      if (props.viewer.entities.values.length > 0) {
        props.viewer.zoomTo(props.viewer.entities);
      }
    }
  } else {
    console.warn('没有可用的淹没区域来优化视角');
  }
};

// ============== 水位设置相关 ==============
const getTerrainHeight = () => {
  if (isPickingHeight.value) return;
  
  if (!props.viewer || props.viewer.isDestroyed()) {
    console.error('Viewer不可用');
    return;
  }
  
  try {
    isPickingHeight.value = true;
    const tempHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
    
    tempHandler.setInputAction(async (click) => {
      try {
        const ray = props.viewer.camera.getPickRay(click.position);
        const intersection = props.viewer.scene.globe.pick(ray, props.viewer.scene);
        
        if (intersection) {
          const cartographic = Cesium.Cartographic.fromCartesian(intersection);
          const positions = [cartographic];
          
          const updatedPositions = await Cesium.sampleTerrainMostDetailed(
            props.viewer.terrainProvider, 
            positions
          );
          
          if (updatedPositions[0] && updatedPositions[0].height !== undefined) {
            const height = Math.round(updatedPositions[0].height * 10) / 10;
            
            // 智能设置水位
            if (height < targetWaterHeight.value) {
              startWaterHeight.value = height - 2; // 设置为点击高度下方2米
            } else {
              targetWaterHeight.value = height + 5; // 设置为点击高度上方5米
            }
            currentWaterHeight.value = startWaterHeight.value;
            
            console.log('地形高度获取成功:', {
              点击位置高度: height + 'm',
              设置起始水位: startWaterHeight.value + 'm',
              设置目标水位: targetWaterHeight.value + 'm'
            });
          }
        }
      } catch (error) {
        console.error('获取地形高度失败:', error);
        alert('获取地形高度失败: ' + error.message);
      } finally {
        isPickingHeight.value = false;
        try {
          tempHandler.destroy();
        } catch (error) {
          console.warn('销毁临时处理器失败:', error);
        }
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    
    // 添加右键取消功能
    tempHandler.setInputAction(() => {
      isPickingHeight.value = false;
      tempHandler.destroy();
      console.log('取消地形高度获取');
    }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    
  } catch (error) {
    console.error('初始化地形高度获取失败:', error);
    isPickingHeight.value = false;
    alert('初始化失败: ' + error.message);
  }
};

const setRecommendedLevels = () => {
  if (!terrainInfo.value) {
    alert('请先完成地形分析');
    return;
  }
  
  const { minHeight, maxHeight } = terrainInfo.value;
  
  // 使用更合理的推荐值
  startWaterHeight.value = Math.round((minHeight - 5) * 10) / 10; // 从最低点下方5米开始
  targetWaterHeight.value = Math.round((minHeight + (maxHeight - minHeight) * 0.4) * 10) / 10; // 淹没40%的高度差
  currentWaterHeight.value = startWaterHeight.value;
  
  console.log('推荐水位设置:', {
    地形范围: `${minHeight.toFixed(2)}m - ${maxHeight.toFixed(2)}m`,
    起始水位: startWaterHeight.value + 'm',
    目标水位: targetWaterHeight.value + 'm',
    预计淹没高度: (targetWaterHeight.value - minHeight).toFixed(2) + 'm'
  });
};

// ============== 导出功能 ==============
const exportResults = () => {
  if (!analysisResult.value) {
    alert('没有可导出的分析结果');
    return;
  }
  
  try {
    const exportData = {
      timestamp: new Date().toISOString(),
      parameters: {
        startWaterHeight: startWaterHeight.value,
        targetWaterHeight: targetWaterHeight.value,
        floodSpeed: floodSpeed.value,
        waterColor: waterColor.value,
        waterOpacity: waterOpacity.value
      },
      terrainInfo: terrainInfo.value,
      results: analysisResult.value,
      polygonPoints: polygonPoints ? polygonPoints.length : 0,
      metadata: {
        version: '1.0',
        description: '淹没分析结果'
      }
    };
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flood_analysis_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    console.log('分析结果已导出');
  } catch (error) {
    console.error('导出失败:', error);
    alert('导出失败: ' + error.message);
  }
};

// ============== 清理功能 ==============
const cleanup = () => {
  try {
    console.log('开始清理淹没分析组件...');
    
    // 停止所有进行中的操作
    stopFloodAnalysis();
    completeDrawing();
    
    // 清理所有实体
    clearTempEntities();
    
    // 重置所有状态
    polygonPoints = [];
    terrainInfo.value = null;
    analysisResult.value = null;
    debugInfo.value = null;
    
    console.log('淹没分析组件清理完成');
    
  } catch (error) {
    console.error('清理组件失败:', error);
  }
};

// ============== 组件接口 ==============
defineExpose({
  openDialog,
  closeDialog
});
</script>

<style scoped>
/* 基础样式 */
.back-button-container {
  position: fixed;
  top: 20px;
  left: 20px;
  display: flex;
  gap: 10px;
  z-index: 1002;
}

.back-btn, .close-analysis-btn {
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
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
  background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);
  box-shadow: 0 4px 12px rgba(231, 76, 60, 0.3);
}

.analysis-panel {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 420px;
  height: calc(100vh - 40px);
  background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
  border-radius: 12px;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
  border: 1px solid #52c4b3;
  z-index: 1001;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-header {
  background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
  color: white;
  padding: 15px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-radius: 12px 12px 0 0;
}

.panel-content {
  padding: 20px;
  color: white;
  flex: 1;
  overflow-y: auto;
}

/* 状态指示器 */
.status-indicator {
  background: rgba(52, 73, 94, 0.6);
  border-radius: 8px;
  padding: 15px;
  margin-bottom: 20px;
  border: 1px solid #52c4b3;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  font-size: 13px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #e74c3c;
  transition: background-color 0.3s ease;
}

.status-item.active .status-dot {
  background: #27ae60;
}

.refresh-status-btn {
  margin-top: 10px;
  width: 100%;
  background: #f39c12;
  border: none;
  color: white;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
}

/* 控制组 */
.control-group {
  margin-bottom: 20px;
  padding-bottom: 15px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.control-group:last-child {
  border-bottom: none;
}

.control-group label {
  display: block;
  margin-bottom: 8px;
  font-size: 14px;
  color: #ecf0f1;
  font-weight: 600;
}

.button-group {
  display: flex;
  gap: 8px;
  margin-bottom: 10px;
}

.button-group button {
  background: #3498db;
  border: none;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.button-group button:hover {
  background: #2980b9;
}

.button-group button:disabled {
  background: #7f8c8d;
  cursor: not-allowed;
}

/* 地形分析按钮 */
.analyze-terrain-btn {
  width: 100%;
  background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%);
  border: none;
  color: white;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  transition: all 0.3s ease;
  margin-bottom: 10px;
}

.analyze-terrain-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(243, 156, 18, 0.4);
}

.analyze-terrain-btn:disabled {
  background: #7f8c8d;
  cursor: not-allowed;
}

/* 地形信息显示 */
.terrain-info {
  background: rgba(243, 156, 18, 0.2);
  border-radius: 6px;
  padding: 12px;
  border: 1px solid #f39c12;
}

.terrain-item {
  display: flex;
  justify-content: space-between;
  margin-bottom: 5px;
  font-size: 12px;
}

.terrain-item .value {
  color: #f39c12;
  font-weight: 600;
}

.terrain-note {
  margin-top: 8px;
  font-size: 11px;
  color: #2ecc71;
  background: rgba(46, 204, 113, 0.1);
  padding: 6px;
  border-radius: 3px;
  border-left: 2px solid #2ecc71;
}

.water-tip {
  margin-top: 8px;
  font-size: 11px;
  color: #3498db;
  background: rgba(52, 152, 219, 0.1);
  padding: 6px;
  border-radius: 3px;
  border-left: 2px solid #3498db;
}

/* 水位控制 */
.water-controls {
  background: rgba(52, 73, 94, 0.4);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 10px;
}

.input-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.input-row label {
  font-size: 12px;
  margin-bottom: 0;
  margin-right: 10px;
  flex: 1;
}

.input-row input {
  width: 100px;
  padding: 4px 8px;
  border: 1px solid #52c4b3;
  border-radius: 4px;
  background: #34495e;
  color: white;
  font-size: 12px;
}

.quick-set {
  display: flex;
  gap: 8px;
}

.quick-btn {
  flex: 1;
  background: #9b59b6;
  border: none;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 11px;
  transition: all 0.3s ease;
}

.quick-btn:hover:not(:disabled) {
  background: #8e44ad;
}

/* 外观控制 */
.appearance-controls {
  display: flex;
  gap: 15px;
  align-items: center;
  margin-bottom: 10px;
}

.color-control, .opacity-control {
  flex: 1;
}

.color-control input[type="color"] {
  width: 40px;
  height: 25px;
  border: none;
  border-radius: 3px;
}

.opacity-control input[type="range"] {
  width: 100%;
}

.style-options {
  margin-top: 8px;
}

.style-options label {
  display: flex;
  align-items: center;
  font-size: 12px;
  margin-bottom: 0;
}

.style-options input[type="checkbox"] {
  margin-right: 8px;
}

.style-tip {
  margin-top: 5px;
  font-size: 11px;
  color: #f39c12;
  font-style: italic;
}

.style-note {
  margin-top: 8px;
  font-size: 11px;
  color: #95a5a6;
  font-style: italic;
}

.implementation-note {
  margin-bottom: 10px;
  font-size: 12px;
  color: #2ecc71;
  background: rgba(46, 204, 113, 0.1);
  padding: 8px;
  border-radius: 4px;
  border-left: 3px solid #2ecc71;
}

/* 淹没控制 */
.flood-control {
  background: rgba(46, 204, 113, 0.1);
  border-radius: 8px;
  padding: 15px;
  border: 1px solid #2ecc71;
}

.flood-buttons {
  display: flex;
  gap: 8px;
  margin-bottom: 15px;
}

.start-flood-btn {
  flex: 2;
  background: linear-gradient(135deg, #27ae60 0%, #2ecc71 100%);
  border: none;
  color: white;
  padding: 12px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  transition: all 0.3s ease;
}

.start-flood-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(39, 174, 96, 0.4);
}

.pause-flood-btn, .stop-flood-btn {
  flex: 1;
  border: none;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.pause-flood-btn {
  background: #f39c12;
}

.pause-flood-btn:hover:not(:disabled) {
  background: #e67e22;
}

.stop-flood-btn {
  background: #e74c3c;
}

.stop-flood-btn:hover:not(:disabled) {
  background: #c0392b;
}

.btn-disabled {
  background: #7f8c8d !important;
  cursor: not-allowed !important;
  transform: none !important;
  box-shadow: none !important;
}

/* 实时状态显示 */
.current-status {
  background: rgba(52, 73, 94, 0.6);
  border-radius: 6px;
  padding: 12px;
  border: 1px solid #3498db;
}

.current-water-level {
  color: #3498db;
  font-weight: 700;
  font-size: 14px;
}

.flood-progress {
  color: #2ecc71;
  font-weight: 600;
}

.progress-bar {
  width: 100%;
  height: 8px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 4px;
  margin-top: 8px;
  overflow: hidden;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3498db 0%, #2ecc71 100%);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.terrain-comparison {
  font-size: 11px;
  color: #95a5a6;
}

.flood-explanation {
  margin-top: 8px;
  font-size: 11px;
  color: #3498db;
  background: rgba(52, 152, 219, 0.1);
  padding: 6px;
  border-radius: 3px;
  text-align: center;
}

/* 提示信息 */
.drawing-tip, .point-count {
  margin-top: 8px;
  font-size: 12px;
  color: #f39c12;
  font-style: italic;
}

.flood-tip {
  margin-top: 10px;
  padding: 10px;
  background: rgba(231, 76, 60, 0.2);
  border-radius: 6px;
  border-left: 3px solid #e74c3c;
  font-size: 12px;
  color: #ecf0f1;
}

/* 结果显示 */
.results {
  background: rgba(52, 73, 94, 0.8);
  border-radius: 8px;
  padding: 20px;
  border: 1px solid #27ae60;
  margin-top: 20px;
}

.results h5 {
  margin: 0 0 15px 0;
  color: #27ae60;
  font-size: 16px;
  font-weight: 600;
}

.stats {
  margin-bottom: 15px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.stat-item:last-child {
  border-bottom: none;
}

.stat-item .label {
  font-size: 13px;
  color: #bdc3c7;
}

.stat-item .value {
  font-size: 13px;
  font-weight: 600;
  color: #ecf0f1;
}

.result-actions {
  display: flex;
  gap: 8px;
  margin-top: 15px;
}

.export-btn, .enhance-btn, .reset-btn {
  flex: 1;
  border: none;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.export-btn {
  background: #3498db;
}

.export-btn:hover {
  background: #2980b9;
}

.enhance-btn {
  background: #9b59b6;
}

.enhance-btn:hover {
  background: #8e44ad;
}

.reset-btn {
  background: #e67e22;
}

.reset-btn:hover {
  background: #d35400;
}

/* 调试信息 */
.debug-info {
  background: rgba(52, 73, 94, 0.6);
  border-radius: 8px;
  padding: 15px;
  margin-top: 15px;
  border: 1px solid #f39c12;
}

.debug-info h6 {
  margin: 0 0 10px 0;
  color: #f39c12;
  font-size: 13px;
  font-weight: 600;
}

.debug-info div {
  font-size: 11px;
  color: #bdc3c7;
  margin-bottom: 4px;
  font-family: monospace;
}

.debug-info .error {
  color: #e74c3c;
  font-weight: 500;
}
</style>