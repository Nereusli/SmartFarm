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
  <div v-if="visible" class="analysis-panel">
    <div class="panel-header">
      <h4>填挖分析</h4>
      <button class="close-btn" @click="closeDialog">✕</button>
    </div>
    
    <div class="panel-content">
      <!-- 错误提示 -->
      <div v-if="errorMessage" class="error-message">
        <span>{{ errorMessage }}</span>
        <button @click="errorMessage = null" class="close-error">✕</button>
      </div>

      <div class="controls">
        <div class="control-group">
          <label>1. 绘制分析区域:</label>
          <div class="button-group">
            <button @click="startDrawing" :class="{ active: isDrawing }" :disabled="isDrawing">
              {{ isDrawing ? '绘制中...' : '绘制区域' }}
            </button>
            <button @click="clearArea" :disabled="isDrawing">清除</button>
          </div>
        </div>
        
        <div class="control-group">
          <label>2. 设置基准高程:</label>
          <div class="elevation-controls">
            <input 
              type="number" 
              v-model.number="baseHeight" 
              step="0.1" 
              placeholder="输入高程值"
              :disabled="isDrawing || analyzing"
            />
            <button @click="pickElevation" class="pick-btn" :disabled="isDrawing || analyzing">
              点选高程
            </button>
          </div>
          <div class="tips-small">当前基准高程: {{ baseHeight.toFixed(1) }}m</div>
        </div>
        
        <div class="control-group">
          <label>3. 分析精度:</label>
          <select v-model="sampleDensity" :disabled="analyzing">
            <option value="low">低精度 (快速)</option>
            <option value="medium">中精度 (推荐)</option>
            <option value="high">高精度 (较慢)</option>
          </select>
        </div>
        
        <div class="control-group">
          <label>4. 显示设置:</label>
          <div class="color-settings">
            <div class="color-item">
              <input type="color" v-model="cutColor" />
              <span>挖方颜色 (高于基准面)</span>
            </div>
            <div class="color-item">
              <input type="color" v-model="fillColor" />
              <span>填方颜色 (低于基准面)</span>
            </div>
          </div>
        </div>
        
        <button 
          @click="performCutFillAnalysis" 
          :disabled="!canAnalyze || analyzing" 
          class="analyze-btn"
        >
          {{ analyzing ? '分析中...' : '开始填挖分析' }}
        </button>
        
        <!-- 调试信息 -->
        <div v-if="showDebugInfo" class="debug-info">
          <h6>调试信息:</h6>
          <div class="debug-item">
            <span>多边形存在: {{ !!polygonEntity }}</span>
          </div>
          <div class="debug-item">
            <span>绘制点数: {{ activePoints.length }}</span>
          </div>
          <div class="debug-item">
            <span>基准高程: {{ baseHeight }}</span>
          </div>
          <div class="debug-item">
            <span>正在分析: {{ analyzing }}</span>
          </div>
          <div class="debug-item">
            <span>可以分析: {{ canAnalyze }}</span>
          </div>
        </div>
        
        <button @click="toggleDebugInfo" class="debug-btn">
          {{ showDebugInfo ? '隐藏调试信息' : '显示调试信息' }}
        </button>
      </div>
      
      <!-- 分析进度 -->
      <div v-if="analyzing" class="analysis-progress">
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progress + '%' }"></div>
        </div>
        <span class="progress-text">{{ progressText }}</span>
      </div>
      
      <!-- 分析结果 -->
      <div v-if="analysisResult" class="results">
        <h5>填挖分析结果</h5>
        <div class="stats">
          <div class="stat-item">
            <span class="label">基准高程:</span>
            <span class="value">{{ analysisResult.baseHeight.toFixed(2) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">分析面积:</span>
            <span class="value">{{ analysisResult.totalArea.toFixed(0) }} m²</span>
          </div>
          <div class="stat-item">
            <span class="label">采样点数:</span>
            <span class="value">{{ analysisResult.samplePoints }}</span>
          </div>
          <hr>
          <div class="stat-item">
            <span class="label">最高点:</span>
            <span class="value">{{ analysisResult.maxHeight.toFixed(2) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">最低点:</span>
            <span class="value">{{ analysisResult.minHeight.toFixed(2) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">平均高程:</span>
            <span class="value">{{ analysisResult.avgHeight.toFixed(2) }} m</span>
          </div>
          <hr>
          <div class="stat-item cut">
            <span class="label">挖方体积:</span>
            <span class="value">{{ analysisResult.cutVolume.toFixed(2) }} m³</span>
          </div>
          <div class="stat-item fill">
            <span class="label">填方体积:</span>
            <span class="value">{{ analysisResult.fillVolume.toFixed(2) }} m³</span>
          </div>
          <div class="stat-item">
            <span class="label">净土方量:</span>
            <span class="value">{{ (analysisResult.cutVolume - analysisResult.fillVolume).toFixed(2) }} m³</span>
          </div>
          <div class="stat-item">
            <span class="label">土方平衡率:</span>
            <span class="value">{{ calculateBalanceRatio().toFixed(1) }}%</span>
          </div>
        </div>
        
        <!-- 体积对比图 -->
        <div class="volume-chart">
          <div class="chart-title">体积对比</div>
          <div class="chart-bars">
            <div class="bar-item">
              <div class="bar cut-bar" :style="{ width: getCutPercentage() + '%' }">
                <span>挖方 {{ getCutPercentage().toFixed(1) }}%</span>
              </div>
            </div>
            <div class="bar-item">
              <div class="bar fill-bar" :style="{ width: getFillPercentage() + '%' }">
                <span>填方 {{ getFillPercentage().toFixed(1) }}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 使用说明 -->
      <div class="usage-tips">
        <h6>使用说明:</h6>
        <ol>
          <li>点击"绘制区域"开始绘制分析区域</li>
          <li>在地图上点击至少3个点形成多边形</li>
          <li>右键完成区域绘制</li>
          <li>设置基准高程（可手动输入或点选）</li>
          <li>选择分析精度后开始分析</li>
        </ol>
        <div class="warning">
          <strong>注意:</strong> 需要真实地形数据才能进行准确分析
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue';
import * as Cesium from 'cesium';

const props = defineProps({
  viewer: { type: Object, required: true }
});

const emit = defineEmits(['close', 'back']);

// 状态管理
const visible = ref(false);
const isDrawing = ref(false);
const analyzing = ref(false);
const progress = ref(0);
const progressText = ref('');
const errorMessage = ref(null);
const analysisResult = ref(null);
const showDebugInfo = ref(false);

// 分析参数
const baseHeight = ref(100.0);
const sampleDensity = ref('medium');
const cutColor = ref('#ff4444');
const fillColor = ref('#44ff44');

// Cesium 相关变量
let handler = null;
let polygonEntity = null;
let analysisEntities = [];
let activePoints = [];

// 计算属性
const canAnalyze = computed(() => {
  const hasPolygon = !!polygonEntity;
  const hasEnoughPoints = activePoints.length >= 3;
  const notAnalyzing = !analyzing.value;
  const hasBaseHeight = baseHeight.value !== null && baseHeight.value !== undefined;
  
  console.log('canAnalyze 检查:', {
    hasPolygon,
    hasEnoughPoints,
    notAnalyzing,
    hasBaseHeight,
    polygonEntity: !!polygonEntity,
    pointsCount: activePoints.length,
    analyzing: analyzing.value,
    baseHeight: baseHeight.value
  });
  
  return hasPolygon && hasEnoughPoints && notAnalyzing && hasBaseHeight;
});

// 方法定义
const openDialog = () => {
  visible.value = true;
  initializeHandler();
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

const toggleDebugInfo = () => {
  showDebugInfo.value = !showDebugInfo.value;
};

const initializeHandler = () => {
  if (!handler && props.viewer) {
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  }
};

const startDrawing = () => {
  if (isDrawing.value || !props.viewer) return;
  
  clearArea();
  isDrawing.value = true;
  activePoints = [];
  errorMessage.value = null;
  
  try {
    initializeHandler();
    
    // 清理之前的监听器
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    
    // 左键点击添加点
    handler.setInputAction((click) => {
      try {
        const ray = props.viewer.camera.getPickRay(click.position);
        if (!ray) {
          console.warn('无法获取射线');
          return;
        }
        
        const position = props.viewer.scene.globe.pick(ray, props.viewer.scene);
        if (!position) {
          console.warn('请点击地形表面');
          return;
        }
        
        activePoints.push(position);
        
        // 添加点标记
        const pointEntity = props.viewer.entities.add({
          name: "点几何对象",
          position: position,
          point: {
            color: Cesium.Color.RED,
            pixelSize: 8,
            outlineColor: Cesium.Color.WHITE,
            outlineWidth: 2,
            heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        });
        analysisEntities.push(pointEntity);
        
        // 绘制连线
        if (activePoints.length > 1) {
          const lineEntity = props.viewer.entities.add({
            name: "线几何对象",
            polyline: {
              positions: [activePoints[activePoints.length - 2], activePoints[activePoints.length - 1]],
              width: 2,
              material: new Cesium.PolylineGlowMaterialProperty({
                color: Cesium.Color.RED,
              }),
              clampToGround: true
            }
          });
          analysisEntities.push(lineEntity);
        }
        
        // 三个点以上时显示多边形预览
        if (activePoints.length >= 3) {
          if (polygonEntity) {
            props.viewer.entities.remove(polygonEntity);
          }
          
          polygonEntity = props.viewer.entities.add({
            name: "面几何对象",
            polygon: {
              hierarchy: new Cesium.CallbackProperty(() => 
                new Cesium.PolygonHierarchy(activePoints), false),
              material: Cesium.Color.YELLOW.withAlpha(0.3),
              outline: true,
              outlineColor: Cesium.Color.RED,
              outlineWidth: 2,
              height: 0,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            }
          });
        }
        
        console.log(`已添加第 ${activePoints.length} 个点`);
        
      } catch (error) {
        console.error('点击处理错误:', error);
        errorMessage.value = '添加点时发生错误: ' + error.message;
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    
    // 右键完成绘制
    handler.setInputAction(() => {
      console.log('右键点击，当前点数:', activePoints.length);
      
      if (activePoints.length >= 3) {
        isDrawing.value = false;
        
        // 添加闭合线
        const closingLineEntity = props.viewer.entities.add({
          name: "线几何对象",
          polyline: {
            positions: [activePoints[activePoints.length - 1], activePoints[0]],
            width: 2,
            material: new Cesium.PolylineGlowMaterialProperty({
              color: Cesium.Color.RED,
            }),
            clampToGround: true
          }
        });
        analysisEntities.push(closingLineEntity);
        
        // 确保多边形实体存在
        if (!polygonEntity) {
          polygonEntity = props.viewer.entities.add({
            name: "面几何对象",
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(activePoints),
              material: Cesium.Color.CYAN.withAlpha(0.1),
              outline: true,
              outlineColor: Cesium.Color.CYAN,
              outlineWidth: 2,
              height: 0,
              heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
            }
          });
        } else {
          // 更新多边形为最终状态
          polygonEntity.polygon.hierarchy = new Cesium.PolygonHierarchy(activePoints);
          polygonEntity.polygon.material = Cesium.Color.CYAN.withAlpha(0.1);
          polygonEntity.polygon.outlineColor = Cesium.Color.CYAN;
        }
        
        // 清理事件监听
        handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
        handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
        
        console.log(`绘制完成，共 ${activePoints.length} 个点，多边形实体:`, !!polygonEntity);
        
        // 强制触发响应式更新
        setTimeout(() => {
          console.log('延迟检查 canAnalyze:', canAnalyze.value);
        }, 100);
        
      } else {
        errorMessage.value = '至少需要3个点才能完成绘制';
        console.log('点数不足，无法完成绘制');
      }
    }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    
  } catch (error) {
    console.error('开始绘制错误:', error);
    errorMessage.value = '开始绘制失败: ' + error.message;
    isDrawing.value = false;
  }
};

const pickElevation = () => {
  if (isDrawing.value || analyzing.value) return;
  
  const tempHandler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
  tempHandler.setInputAction(async (click) => {
    try {
      const ray = props.viewer.camera.getPickRay(click.position);
      if (!ray) {
        errorMessage.value = '无法获取射线';
        tempHandler.destroy();
        return;
      }
      
      const intersection = props.viewer.scene.globe.pick(ray, props.viewer.scene);
      if (!intersection) {
        errorMessage.value = '请点击地形表面';
        tempHandler.destroy();
        return;
      }
      
      const cartographic = Cesium.Cartographic.fromCartesian(intersection);
      const height = await sampleTerrainHeight([cartographic]);
      
      if (height && height.length > 0 && height[0].height !== undefined) {
        baseHeight.value = Math.round(height[0].height * 10) / 10;
        console.log('获取基准高程:', baseHeight.value);
      } else {
        baseHeight.value = 0;
        console.warn('无法获取准确高程，使用默认值0');
      }
      
    } catch (error) {
      console.error('获取高程错误:', error);
      errorMessage.value = '获取高程失败: ' + error.message;
    } finally {
      tempHandler.destroy();
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 地形高程采样
const sampleTerrainHeight = async (cartographicPoints) => {
  try {
    if (!props.viewer.terrainProvider) {
      throw new Error('地形提供者未初始化');
    }
    
    // 检查是否是椭球体地形
    if (props.viewer.terrainProvider instanceof Cesium.EllipsoidTerrainProvider) {
      console.warn('使用默认椭球体地形，高程设为0');
      return cartographicPoints.map(pos => ({
        longitude: pos.longitude,
        latitude: pos.latitude,
        height: 0
      }));
    }
    
    const positions = cartographicPoints.map(pos => Cesium.Cartographic.clone(pos));
    const updatedPositions = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider,
      positions
    );
    
    return updatedPositions;
  } catch (error) {
    console.error('地形采样错误:', error);
    throw error;
  }
};

const clearArea = () => {
  // 清除多边形
  if (polygonEntity) {
    props.viewer.entities.remove(polygonEntity);
    polygonEntity = null;
  }
  
  // 清除分析实体
  clearAnalysisEntities();
  
  // 重置状态
  activePoints = [];
  analysisResult.value = null;
  errorMessage.value = null;
  isDrawing.value = false;
  
  // 清理事件监听
  if (handler) {
    try {
      handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
      handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    } catch (e) {
      // 忽略清理错误
    }
  }
};

const clearAnalysisEntities = () => {
  analysisEntities.forEach(entity => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  analysisEntities = [];
};

// 执行填挖分析
const performCutFillAnalysis = async () => {
  console.log('=== 开始填挖分析 ===');
  console.log('canAnalyze:', canAnalyze.value);
  console.log('polygonEntity:', !!polygonEntity);
  console.log('activePoints.length:', activePoints.length);
  console.log('baseHeight:', baseHeight.value);
  console.log('analyzing:', analyzing.value);
  
  if (!canAnalyze.value || !props.viewer) {
    console.log('分析条件不满足，退出');
    errorMessage.value = '分析条件不满足：请确保已绘制区域（至少3个点）且设置了基准高程';
    return;
  }
  
  analyzing.value = true;
  progress.value = 0;
  progressText.value = '开始分析...';
  errorMessage.value = null;
  
  try {
    console.log('第1步：生成采样点');
    // 第1步：生成采样点
    progressText.value = '生成采样点...';
    const samplePoints = generateSamplePoints(activePoints, sampleDensity.value);
    progress.value = 20;
    console.log('生成采样点数量:', samplePoints.length);
    
    if (samplePoints.length === 0) {
      throw new Error('无法生成有效的采样点，请检查绘制区域');
    }
    
    console.log('第2步：获取地形高程');
    // 第2步：获取地形高程
    progressText.value = `获取 ${samplePoints.length} 个点的地形高程...`;
    const cartographicPoints = samplePoints.map(p => Cesium.Cartographic.fromCartesian(p));
    const elevationData = await sampleTerrainHeight(cartographicPoints);
    progress.value = 60;
    console.log('获取高程数据完成:', elevationData.length);
    
    console.log('第3步：计算体积');
    // 第3步：计算体积
    progressText.value = '计算填挖体积...';
    const volumeResult = calculateCutFillVolumes(elevationData, baseHeight.value, sampleDensity.value);
    progress.value = 80;
    console.log('体积计算完成:', volumeResult);
    
    console.log('第4步：显示结果');
    // 第4步：显示结果
    progressText.value = '生成分析结果...';
    await displayAnalysisResult(elevationData, volumeResult);
    progress.value = 100;
    
    analysisResult.value = volumeResult;
    progressText.value = '分析完成';
    
    console.log('填挖分析完成:', volumeResult);
    
  } catch (error) {
    console.error('填挖分析失败:', error);
    errorMessage.value = '分析失败: ' + error.message;
  } finally {
    setTimeout(() => {
      analyzing.value = false;
    }, 1000);
  }
};

// 生成采样点
const generateSamplePoints = (polygonPositions, density) => {
  const points = [];
  
  // 根据精度设置采样密度
  const densityMap = {
    low: 50,    // 50米间距
    medium: 25, // 25米间距  
    high: 10    // 10米间距
  };
  
  const spacing = densityMap[density] || 25;
  
  // 计算边界框
  const bounds = calculatePolygonBounds(polygonPositions);
  
  // 网格采样
  const stepLon = spacing / 111320; // 大约转换为度
  const stepLat = spacing / 111320;
  
  for (let lon = bounds.west; lon <= bounds.east; lon += stepLon) {
    for (let lat = bounds.south; lat <= bounds.north; lat += stepLat) {
      const cartesian = Cesium.Cartesian3.fromRadians(lon, lat);
      
      if (isPointInPolygon(cartesian, polygonPositions)) {
        points.push(cartesian);
      }
    }
  }
  
  console.log(`生成 ${points.length} 个采样点`);
  return points;
};

// 计算多边形边界
const calculatePolygonBounds = (positions) => {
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

// 点在多边形内判断
const isPointInPolygon = (point, polygonPositions) => {
  const cartographic = Cesium.Cartographic.fromCartesian(point);
  const testPoint = [cartographic.longitude, cartographic.latitude];
  
  const polygon = polygonPositions.map(pos => {
    const cart = Cesium.Cartographic.fromCartesian(pos);
    return [cart.longitude, cart.latitude];
  });
  
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    if (((polygon[i][1] > testPoint[1]) !== (polygon[j][1] > testPoint[1])) &&
        (testPoint[0] < (polygon[j][0] - polygon[i][0]) * (testPoint[1] - polygon[i][1]) / (polygon[j][1] - polygon[i][1]) + polygon[i][0])) {
      inside = !inside;
    }
  }
  
  return inside;
};

// 计算填挖体积
const calculateCutFillVolumes = (elevationData, baseElevation, density) => {
  const densityMap = {
    low: 50,
    medium: 25,
    high: 10
  };
  
  const cellArea = Math.pow(densityMap[density] || 25, 2); // 每个采样点的代表面积
  
  let cutVolume = 0;
  let fillVolume = 0;
  let minHeight = Infinity;
  let maxHeight = -Infinity;
  let totalHeight = 0;
  let validPoints = 0;
  
  elevationData.forEach(point => {
    const height = point.height || 0;
    const difference = height - baseElevation;
    
    totalHeight += height;
    minHeight = Math.min(minHeight, height);
    maxHeight = Math.max(maxHeight, height);
    validPoints++;
    
    if (difference > 0) {
      // 地面高于基准面 - 挖方
      cutVolume += difference * cellArea;
    } else if (difference < 0) {
      // 地面低于基准面 - 填方
      fillVolume += Math.abs(difference) * cellArea;
    }
  });
  
  return {
    baseHeight: baseElevation,
    samplePoints: validPoints,
    totalArea: validPoints * cellArea,
    minHeight: minHeight === Infinity ? 0 : minHeight,
    maxHeight: maxHeight === -Infinity ? 0 : maxHeight,
    avgHeight: validPoints > 0 ? totalHeight / validPoints : 0,
    cutVolume,
    fillVolume
  };
};

// 显示分析结果
const displayAnalysisResult = async (elevationData, volumeResult) => {
  try {
    // 清除之前的显示
    clearResultDisplay();
    
    // 显示基准面
    if (polygonEntity) {
      const baseEntity = props.viewer.entities.add({
        polygon: {
          hierarchy: activePoints,
          material: Cesium.Color.BROWN.withAlpha(0.3),
          height: baseHeight.value,
          outline: true,
          outlineColor: Cesium.Color.BROWN,
          outlineWidth: 2
        }
      });
      analysisEntities.push(baseEntity);
    }
    
    // 显示采样点（根据填挖情况着色）
    elevationData.forEach((point, index) => {
      const height = point.height || 0;
      const difference = height - baseHeight.value;
      
      if (Math.abs(difference) > 0.1) { // 只显示有明显差异的点
        let color, label;
        
        if (difference > 0) {
          // 挖方点
          color = Cesium.Color.fromCssColorString(cutColor.value);
          label = `挖方\n${difference.toFixed(1)}m`;
        } else {
          // 填方点
          color = Cesium.Color.fromCssColorString(fillColor.value);
          label = `填方\n${Math.abs(difference).toFixed(1)}m`;
        }
        
        const entity = props.viewer.entities.add({
          position: Cesium.Cartesian3.fromRadians(point.longitude, point.latitude, height),
          point: {
            pixelSize: 4,
            color: color.withAlpha(0.8),
            outlineColor: color,
            outlineWidth: 1,
            heightReference: Cesium.HeightReference.NONE
          }
        });
        
        analysisEntities.push(entity);
      }
    });
    
    console.log('分析结果显示完成');
    
  } catch (error) {
    console.error('显示分析结果错误:', error);
  }
};

const clearResultDisplay = () => {
  // 只清除结果显示实体，保留绘制的多边形
  const displayEntities = analysisEntities.filter(entity => 
    entity.name !== "点几何对象" && 
    entity.name !== "线几何对象" && 
    entity.name !== "面几何对象"
  );
  
  displayEntities.forEach(entity => {
    if (props.viewer.entities.contains(entity)) {
      props.viewer.entities.remove(entity);
    }
  });
  
  // 更新数组
  analysisEntities = analysisEntities.filter(entity => 
    entity.name === "点几何对象" || 
    entity.name === "线几何对象" || 
    entity.name === "面几何对象"
  );
};

// 辅助计算函数
const calculateBalanceRatio = () => {
  if (!analysisResult.value) return 0;
  const { cutVolume, fillVolume } = analysisResult.value;
  const total = cutVolume + fillVolume;
  if (total === 0) return 100;
  return Math.min(cutVolume, fillVolume) / Math.max(cutVolume, fillVolume) * 100;
};

const getCutPercentage = () => {
  if (!analysisResult.value) return 0;
  const { cutVolume, fillVolume } = analysisResult.value;
  const total = cutVolume + fillVolume;
  return total > 0 ? (cutVolume / total) * 100 : 0;
};

const getFillPercentage = () => {
  if (!analysisResult.value) return 0;
  const { cutVolume, fillVolume } = analysisResult.value;
  const total = cutVolume + fillVolume;
  return total > 0 ? (fillVolume / total) * 100 : 0;
};

const cleanup = () => {
  clearArea();
  if (handler && !handler.isDestroyed()) {
    handler.destroy();
    handler = null;
  }
};

onUnmounted(() => {
  cleanup();
});

defineExpose({
  openDialog,
  closeDialog
});
</script>

<style scoped>
/* 返回按钮容器 */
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

.close-analysis-btn:hover {
 box-shadow: 0 6px 20px rgba(231, 76, 60, 0.4);
}

.icon-back, .icon-close {
 font-size: 16px;
 font-weight: bold;
}

/* 分析面板 */
.analysis-panel {
 position: fixed;
 top: 20px;
 right: 20px;
 width: 450px;
 max-height: calc(100vh - 40px);
 background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
 border-radius: 12px;
 box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
 border: 1px solid #3498db;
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
 flex: 1;
 overflow-y: auto;
}

/* 错误消息 */
.error-message {
 background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);
 color: white;
 padding: 10px 15px;
 border-radius: 6px;
 margin-bottom: 15px;
 display: flex;
 justify-content: space-between;
 align-items: center;
 font-size: 12px;
 box-shadow: 0 2px 8px rgba(231, 76, 60, 0.3);
}

.close-error {
 background: none;
 border: none;
 color: white;
 font-size: 16px;
 cursor: pointer;
 padding: 2px 5px;
 border-radius: 3px;
 transition: background 0.3s ease;
}

.close-error:hover {
 background: rgba(255, 255, 255, 0.2);
}

/* 控制组 */
.controls {
 margin-bottom: 20px;
}

.control-group {
 margin-bottom: 18px;
}

.control-group label {
 display: block;
 margin-bottom: 8px;
 font-size: 14px;
 font-weight: 500;
 color: #ecf0f1;
}

.button-group {
 display: flex;
 gap: 8px;
}

.button-group button {
 flex: 1;
 background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
 border: none;
 color: white;
 padding: 10px 15px;
 border-radius: 6px;
 cursor: pointer;
 font-size: 12px;
 font-weight: 500;
 transition: all 0.3s ease;
}

.button-group button:hover:not(:disabled) {
 transform: translateY(-1px);
 box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
}

.button-group button.active {
 background: linear-gradient(135deg, #e67e22 0%, #d35400 100%);
}

.button-group button:disabled {
 background: #7f8c8d;
 cursor: not-allowed;
 transform: none;
 box-shadow: none;
}

/* 高程控制 */
.elevation-controls {
 display: flex;
 gap: 8px;
 align-items: center;
 margin-bottom: 5px;
}

.elevation-controls input[type="number"] {
 flex: 1;
 padding: 8px 12px;
 border: 1px solid #3498db;
 border-radius: 6px;
 background: #34495e;
 color: white;
}

.elevation-controls input[type="number"]:focus {
 outline: none;
 border-color: #2980b9;
 box-shadow: 0 0 5px rgba(52, 152, 219, 0.5);
}

.pick-btn {
 background: linear-gradient(135deg, #f39c12 0%, #e67e22 100%);
 border: none;
 color: white;
 padding: 8px 12px;
 border-radius: 6px;
 cursor: pointer;
 font-size: 12px;
 white-space: nowrap;
 transition: all 0.3s ease;
}

.pick-btn:hover:not(:disabled) {
 background: linear-gradient(135deg, #e67e22 0%, #d35400 100%);
 transform: translateY(-1px);
}

.pick-btn:disabled {
 background: #7f8c8d;
 cursor: not-allowed;
 transform: none;
}

.tips-small {
 font-size: 11px;
 color: #95a5a6;
 font-style: italic;
}

/* 选择框 */
.control-group select {
 width: 100%;
 padding: 8px 12px;
 border: 1px solid #3498db;
 border-radius: 6px;
 background: #34495e;
 color: white;
 cursor: pointer;
}

.control-group select:focus {
 outline: none;
 border-color: #2980b9;
 box-shadow: 0 0 5px rgba(52, 152, 219, 0.5);
}

/* 颜色设置 */
.color-settings {
 display: flex;
 flex-direction: column;
 gap: 10px;
}

.color-item {
 display: flex;
 align-items: center;
 gap: 10px;
}

.color-item input[type="color"] {
 width: 35px;
 height: 25px;
 border: none;
 border-radius: 4px;
 cursor: pointer;
}

.color-item span {
 font-size: 12px;
 color: #bdc3c7;
}

/* 分析按钮 */
.analyze-btn {
 width: 100%;
 background: linear-gradient(135deg, #27ae60 0%, #229954 100%);
 border: none;
 color: white;
 padding: 14px;
 border-radius: 6px;
 cursor: pointer;
 font-weight: 600;
 font-size: 14px;
 transition: all 0.3s ease;
 margin-top: 10px;
}

.analyze-btn:hover:not(:disabled) {
 background: linear-gradient(135deg, #229954 0%, #1e8449 100%);
 transform: translateY(-1px);
 box-shadow: 0 6px 20px rgba(39, 174, 96, 0.4);
}

.analyze-btn:disabled {
 background: #7f8c8d;
 cursor: not-allowed;
 transform: none;
 box-shadow: none;
}

/* 进度条 */
.analysis-progress {
 background: rgba(52, 73, 94, 0.8);
 border-radius: 8px;
 padding: 15px;
 margin-bottom: 20px;
 border: 1px solid #3498db;
}

.progress-bar {
 width: 100%;
 height: 8px;
 background: #34495e;
 border-radius: 4px;
 overflow: hidden;
 margin-bottom: 10px;
}

.progress-fill {
 height: 100%;
 background: linear-gradient(90deg, #3498db 0%, #27ae60 100%);
 transition: width 0.3s ease;
}

.progress-text {
 font-size: 12px;
 color: #bdc3c7;
 text-align: center;
 display: block;
}

/* 结果显示 */
.results {
 background: rgba(52, 73, 94, 0.8);
 border-radius: 8px;
 padding: 18px;
 border: 1px solid #3498db;
 margin-bottom: 20px;
}

.results h5 {
 margin: 0 0 15px 0;
 color: #3498db;
 font-size: 15px;
 font-weight: 600;
 text-align: center;
}

.stats {
 display: flex;
 flex-direction: column;
 gap: 8px;
 margin-bottom: 18px;
}

.stats hr {
 border: none;
 border-top: 1px solid rgba(52, 152, 219, 0.3);
 margin: 8px 0;
}

.stat-item {
 display: flex;
 justify-content: space-between;
 align-items: center;
 padding: 6px 0;
 border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.stat-item:last-child {
 border-bottom: none;
}

.stat-item.cut .label {
 color: #e74c3c;
}

.stat-item.fill .label {
 color: #27ae60;
}

.stat-item .label {
 font-size: 12px;
 color: #bdc3c7;
 font-weight: 500;
}

.stat-item .value {
 font-size: 12px;
 font-weight: 600;
 color: #ecf0f1;
}

/* 体积对比图 */
.volume-chart {
 margin-top: 15px;
}

.chart-title {
 font-size: 13px;
 font-weight: 600;
 color: #3498db;
 margin-bottom: 10px;
 text-align: center;
}

.chart-bars {
 display: flex;
 flex-direction: column;
 gap: 8px;
}

.bar-item {
 width: 100%;
}

.bar {
 height: 30px;
 border-radius: 6px;
 display: flex;
 align-items: center;
 padding: 0 12px;
 font-size: 11px;
 font-weight: 600;
 color: white;
 transition: width 0.8s ease;
 min-width: 80px;
 box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.cut-bar {
 background: linear-gradient(90deg, #e74c3c 0%, #c0392b 100%);
}

.fill-bar {
 background: linear-gradient(90deg, #27ae60 0%, #229954 100%);
}

/* 使用说明 */
.usage-tips {
 background: rgba(52, 73, 94, 0.6);
 border-radius: 8px;
 padding: 15px;
 margin-top: 15px;
}

.usage-tips h6 {
 margin: 0 0 10px 0;
 color: #3498db;
 font-size: 13px;
 font-weight: 600;
}

.usage-tips ol {
 margin: 0;
 padding-left: 18px;
 font-size: 12px;
 color: #bdc3c7;
 line-height: 1.5;
}

.usage-tips li {
 margin-bottom: 4px;
}

.warning {
 background: rgba(230, 126, 34, 0.2);
 border: 1px solid #e67e22;
 border-radius: 4px;
 padding: 8px;
 margin-top: 10px;
}

.warning strong {
 color: #e67e22;
}

/* 滚动条样式 */
.panel-content::-webkit-scrollbar {
 width: 6px;
}

.panel-content::-webkit-scrollbar-track {
 background: rgba(255, 255, 255, 0.1);
 border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb {
 background: #3498db;
 border-radius: 3px;
}

.panel-content::-webkit-scrollbar-thumb:hover {
 background: #2980b9;
}

/* 响应式设计 */
@media (max-width: 768px) {
 .analysis-panel {
   width: calc(100vw - 40px);
   height: calc(100vh - 40px);
 }
 
 .back-button-container {
   flex-direction: column;
   gap: 5px;
 }
 
 .back-btn, .close-analysis-btn {
   padding: 8px 12px;
   font-size: 12px;
 }
}

</style>