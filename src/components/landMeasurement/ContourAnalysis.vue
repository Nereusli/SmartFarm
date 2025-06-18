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
      <h4>等高线分析 </h4>
      <button class="close-btn" @click="closeDialog">✕</button>
    </div>
    
    <div class="panel-content">
      <!-- 算法状态指示器 -->
      
      <div class="controls">
        <div class="control-group">
          <label>分析区域:</label>
          <button @click="startDrawing" :class="{ active: isDrawing }">
            {{ isDrawing ? '绘制中...' : '绘制区域' }}
          </button>
          <button @click="clearArea">清除</button>
          <div class="area-status">
            <span v-if="polygonEntity && analysisExtent" class="status-success">
              ✅ 区域已绘制 
            </span>
            <span v-else-if="isDrawing" class="status-drawing">
              🎯 左键点击绘制，右键结束
            </span>
            <span v-else class="status-empty">
              ⚪ 未绘制区域
            </span>
          </div>
        </div>
        
        <div class="control-group">
          <label>等高距 (m):</label>
          <input type="number" v-model.number="contourInterval" min="0.1" step="0.1" />
        </div>
        
        <div class="control-group">
          <label>起始高程 (m):</label>
          <input type="number" v-model.number="startElevation" step="1" />
          <div class="button-group">
            <button @click="autoDetectRange" class="auto-btn">自动检测</button>
            <button @click="testElevationSampling" class="test-btn">测试采样</button>
          </div>
        </div>
        
        <div class="control-group">
          <label>结束高程 (m):</label>
          <input type="number" v-model.number="endElevation" step="1" />
        </div>
        
        <div class="control-group">
          <label>分析精度 (网格间距):</label>
          <select v-model="gridResolution">
            <option value="0.006">超高精度 (~10m)</option>
            <option value="0.03">高精度 (~50m)</option>
            <option value="0.06">中精度 (~100m)</option>
            <option value="0.12">低精度 (~200m)</option>
          </select>
        </div>
        
        <div class="control-group">
          <label>显示选项:</label>
          <div class="display-options">
            <label class="checkbox-label">
              <input type="checkbox" v-model="showMajorContours" />
              <span>主等高线</span>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" v-model="showMinorContours" />
              <span>次等高线</span>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" v-model="showElevationLabels" />
              <span>高程标注</span>
            </label>
            <label class="checkbox-label">
              <input type="checkbox" v-model="enableSmoothing" />
              <span>线条平滑</span>
            </label>
          </div>
        </div>
        
        <div class="control-group">
          <label>线条样式:</label>
          <div class="line-styles">
            <div class="style-item">
              <input type="color" v-model="majorContourColor" />
              <span>主等高线颜色</span>
            </div>
            <div class="style-item">
              <input type="color" v-model="minorContourColor" />
              <span>次等高线颜色</span>
            </div>
            <div class="style-item">
              <input type="range" v-model.number="lineWidth" min="1" max="5" step="1" />
              <span>线宽: {{ lineWidth }}px</span>
            </div>
          </div>
        </div>
        
        <button @click="analyze" :disabled="!canAnalyze || analyzing" class="analyze-btn">
          {{ analyzing ? '生成中...' : '生成等高线' }}
        </button>
        
        <!-- 添加状态提示 -->
        <div v-if="!canAnalyze && !analyzing" class="status-tips">
          <div class="tip-item" v-if="!polygonEntity">
            ❌ 请先绘制分析区域
          </div>
          <div class="tip-item" v-if="contourInterval <= 0">
            ❌ 等高距必须大于0
          </div>
          <div class="tip-item" v-if="endElevation <= startElevation">
            ❌ 结束高程必须大于起始高程
          </div>
          <div class="tip-item" v-if="!analysisExtent">
            ❌ 分析区域未正确设置
          </div>
        </div>
      </div>
      
      <div v-if="result" class="results">
        <h5>等高线分析结果</h5>
        <div class="terrain-stats">
          <div class="stat-item">
            <span class="label">最高点:</span>
            <span class="value">{{ result.maxElevation.toFixed(1) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">最低点:</span>
            <span class="value">{{ result.minElevation.toFixed(1) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">高差:</span>
            <span class="value">{{ result.elevationRange.toFixed(1) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">平均高程:</span>
            <span class="value">{{ result.avgElevation.toFixed(1) }} m</span>
          </div>
          <div class="stat-item">
            <span class="label">等高线数量:</span>
            <span class="value">{{ result.contourCount }}</span>
          </div>
          <div class="stat-item">
            <span class="label">网格点数:</span>
            <span class="value">{{ result.gridPointCount }}</span>
          </div>
        </div>
        
        <div class="elevation-profile">
          <h6>高程分布</h6>
          <div class="profile-chart">
            <div 
              v-for="(band, index) in result.elevationBands" 
              :key="index"
              class="elevation-band"
              :style="{ 
                height: band.percentage + '%',
                backgroundColor: getElevationColor(band.elevation)
              }"
              :title="`${band.elevation}m: ${band.percentage.toFixed(1)}%`"
            >
            </div>
          </div>
        </div>
        
        <div class="analysis-tools">
          <button @click="exportContours" class="tool-btn">导出GeoJSON</button>
          <button @click="adjustView" class="tool-btn">调整视角</button>
          <button @click="refreshContours" class="tool-btn">刷新等高线</button>
          <button @click="debugStatus" class="tool-btn debug-btn">调试状态</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue';
import * as Cesium from 'cesium';

// 尝试导入turf.js，提供版本检查和备用方案
let turf = null;
let turfAvailable = false;

try {
  turf = require('@turf/turf');
  turfAvailable = true;
  console.log('Turf.js加载成功，版本检查...');
  
  // 简单的版本兼容性测试
  try {
    const testBbox = [0, 0, 1, 1];
    const testGrid = turf.pointGrid(testBbox, 1, { units: 'degrees' });
    console.log('✅ Turf.js版本兼容');
  } catch (versionError) {
    console.warn('⚠️ Turf.js版本可能不兼容，将使用备用算法');
    turfAvailable = false;
  }
  
} catch (error) {
  console.warn('Turf.js未安装或加载失败，将使用内置算法:', error);
  turfAvailable = false;
}

const props = defineProps({
  viewer: { type: Object, required: true }
});

// 添加 back 事件
const emit = defineEmits(['close', 'back']);

const visible = ref(false);
const isDrawing = ref(false);
const analyzing = ref(false);
const result = ref(null);

// 分析参数
const contourInterval = ref(5.0);
const startElevation = ref(0);
const endElevation = ref(200); // 增加默认结束高程
const gridResolution = ref(0.06); // 改为英里单位，约等于100米

// 显示选项
const showMajorContours = ref(true);
const showMinorContours = ref(true);
const showElevationLabels = ref(true);
const enableSmoothing = ref(true); // 是否启用线条平滑

// 样式设置
const majorContourColor = ref('#8B4513');
const minorContourColor = ref('#DEB887');
const lineWidth = ref(2);

let handler = null;
let polygonEntity = null;
let contourDataSource = null; // 使用DataSource管理等高线
let activePoints = [];
let analysisExtent = null; // 存储分析区域的边界

const canAnalyze = computed(() => {
  const hasPolygon = !!polygonEntity;
  const hasExtent = !!analysisExtent;
  const validInterval = contourInterval.value > 0;
  const validRange = endElevation.value > startElevation.value;
  const notAnalyzing = !analyzing.value;
  
  // 调试信息
  console.log('CanAnalyze状态检查:', {
    hasPolygon,
    hasExtent,
    validInterval,
    validRange,
    notAnalyzing,
    contourInterval: contourInterval.value,
    startElevation: startElevation.value,
    endElevation: endElevation.value
  });
  
  return hasPolygon && hasExtent && validInterval && validRange && notAnalyzing;
});

const openDialog = () => {
  visible.value = true;
};

const closeDialog = () => {
  visible.value = false;
  cleanup();
  emit('close');
};

// 新增：返回主面板方法
const backToMain = () => {
  visible.value = false;
  emit('back');
  console.log('返回主面板');
};

const startDrawing = () => {
  if (isDrawing.value) return;
  
  clearArea();
  isDrawing.value = true;
  activePoints = [];
  
  if (!handler) {
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  }
  
  // 清理之前的监听器
  handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
  handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  
  handler.setInputAction((click) => {
    const ray = props.viewer.camera.getPickRay(click.position);
    const position = props.viewer.scene.globe.pick(ray, props.viewer.scene);
    if (!position) return;
    
    activePoints.push(position);
    
    if (activePoints.length === 1) {
      polygonEntity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.CallbackProperty(() => 
            new Cesium.PolygonHierarchy(activePoints), false),
          material: Cesium.Color.CYAN.withAlpha(0.3),
          height: 0, // 明确设置高度为0以避免地形贴合问题
          extrudedHeight: 0
        }
      });
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  handler.setInputAction(() => {
    if (activePoints.length > 2) {
      isDrawing.value = false;
      handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
      handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
      
      // 计算分析区域边界
      analysisExtent = calculateExtent(activePoints);
      console.log('分析区域边界:', analysisExtent);
      console.log('绘制完成，activePoints数量:', activePoints.length);
      
      // 更新多边形为固定坐标
      if (polygonEntity) {
        polygonEntity.polygon.hierarchy = new Cesium.PolygonHierarchy(activePoints);
      }
      
      alert(`区域绘制完成！包含${activePoints.length}个点\n建议点击"自动检测"获取高程范围`);
    }
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

const autoDetectRange = async () => {
  if (!polygonEntity || !analysisExtent) return;
  
  try {
    console.log('自动检测高程范围，Turf.js可用:', turfAvailable);
    
    // 使用智能网格点生成
    const pointGrid = generatePointGrid(analysisExtent, gridResolution.value);
    
    // 转换为Cesium格式进行高程采样
    const cartographicPoints = pointGrid.features.map(feature => 
      Cesium.Cartographic.fromDegrees(
        feature.geometry.coordinates[0],
        feature.geometry.coordinates[1]
      )
    );
    
    const elevations = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider, 
      cartographicPoints
    );
    
    const validHeights = elevations
      .map(e => e.height)
      .filter(h => h !== undefined && !isNaN(h));
    
    if (validHeights.length > 0) {
      const minHeight = Math.min(...validHeights);
      const maxHeight = Math.max(...validHeights);
      
      startElevation.value = Math.floor(minHeight / contourInterval.value) * contourInterval.value;
      endElevation.value = Math.ceil(maxHeight / contourInterval.value) * contourInterval.value;
      
      console.log(`自动检测高程范围: ${startElevation.value}m - ${endElevation.value}m`);
      alert(`自动检测完成！\n算法: ${turfAvailable ? 'Turf.js专业算法' : '内置算法'}\n最低点: ${minHeight.toFixed(1)}m\n最高点: ${maxHeight.toFixed(1)}m\n设置范围: ${startElevation.value}m - ${endElevation.value}m\n采样点数: ${validHeights.length}`);
    } else {
      alert('未获取到有效的高程数据，请检查:\n1. 区域是否有地形数据\n2. 网络连接是否正常\n3. 地形服务是否可用');
    }
    
  } catch (error) {
    console.error('自动检测高程范围失败:', error);
    alert('自动检测失败，请手动设置高程范围\n错误: ' + error.message);
  }
};

const clearArea = () => {
  if (polygonEntity) {
    props.viewer.entities.remove(polygonEntity);
    polygonEntity = null;
  }
  clearContours();
  result.value = null;
  analysisExtent = null;
  activePoints = []; // 清除活动点
  isDrawing.value = false;
  
  console.log('清除区域完成');
  
  if (handler) {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  }
};

const clearContours = () => {
  if (contourDataSource) {
    props.viewer.dataSources.remove(contourDataSource);
    contourDataSource = null;
  }
};

const analyze = async () => {
  if (!polygonEntity || analyzing.value || !analysisExtent) return;
  
  analyzing.value = true;
  clearContours();
  
  try {
    console.log('开始等高线分析...');
    console.log('Turf.js可用:', turfAvailable);
    
    // 1. 使用智能网格点生成（自动选择最佳算法）
    console.log('生成网格点，精度:', gridResolution.value);
    const pointGrid = generatePointGrid(analysisExtent, gridResolution.value);
    
    console.log(`生成了 ${pointGrid.features.length} 个网格点`);
    
    // 2. 转换为Cesium格式并采样高程
    const cartographicPoints = pointGrid.features.map(feature => 
      Cesium.Cartographic.fromDegrees(
        feature.geometry.coordinates[0],
        feature.geometry.coordinates[1]
      )
    );
    
    console.log('正在采样地形高程...');
    const elevations = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider,
      cartographicPoints
    );
    
    // 3. 将高程数据附加到网格点
    const validPointCount = elevations.filter(e => e.height !== undefined).length;
    console.log(`成功获取 ${validPointCount} 个点的高程数据`);
    
    if (validPointCount === 0) {
      throw new Error('无法获取地形高程数据，请检查:\n1. 区域是否有地形数据\n2. 网络连接\n3. 地形服务状态');
    }
    
    for (let i = 0; i < pointGrid.features.length; i++) {
      if (elevations[i] && elevations[i].height !== undefined) {
        pointGrid.features[i].properties.height = elevations[i].height;
      } else {
        // 对于无效的高程数据，移除该点
        pointGrid.features[i] = null;
      }
    }
    
    // 移除无效点
    pointGrid.features = pointGrid.features.filter(feature => feature !== null);
    
    // 4. 生成等高线级别
    const breaks = generateContourBreaks(elevations);
    console.log('等高线级别:', breaks);
    
    if (breaks.length === 0) {
      throw new Error('无法生成等高线级别，请检查高程设置');
    }
    
    // 5. 生成等值线（智能选择算法）
    console.log('生成等值线...');
    let isolines;
    
    if (turfAvailable) {
      try {
        isolines = turf.isolines(pointGrid, breaks, {
          zProperty: 'height'
        });
        console.log(`✅ Turf.js生成了 ${isolines.features.length} 条等高线`);
      } catch (isolineError) {
        console.warn('Turf.isolines失败，使用备用方法:', isolineError);
        isolines = generateSimpleContours(pointGrid, breaks);
      }
    } else {
      console.log('使用内置等高线算法...');
      isolines = generateContoursNative(pointGrid, breaks);
    }
    
    console.log(`最终生成了 ${isolines.features.length} 条等高线`);
    
    // 6. 应用线条平滑（如果启用且turf.js可用）
    if (enableSmoothing.value && turfAvailable) {
      console.log('应用线条平滑...');
      isolines.features.forEach(feature => {
        if (feature.geometry.type === 'MultiLineString') {
          const smoothedCoords = [];
          feature.geometry.coordinates.forEach(lineCoords => {
            try {
              if (lineCoords.length >= 4) { // 确保有足够的点进行平滑
                const line = turf.lineString(lineCoords);
                const smoothed = turf.bezierSpline(line, { 
                  resolution: 10000, 
                  sharpness: 0.85 
                });
                smoothedCoords.push(smoothed.geometry.coordinates);
              } else {
                // 点太少，使用原始坐标
                smoothedCoords.push(lineCoords);
              }
            } catch (e) {
              // 如果平滑失败，使用原始坐标
              console.warn('线条平滑失败，使用原始坐标:', e.message);
              smoothedCoords.push(lineCoords);
            }
          });
          feature.geometry.coordinates = smoothedCoords;
        } else if (feature.geometry.type === 'LineString') {
          try {
            if (feature.geometry.coordinates.length >= 4) {
              const line = turf.lineString(feature.geometry.coordinates);
              const smoothed = turf.bezierSpline(line, { 
                resolution: 10000, 
                sharpness: 0.85 
              });
              feature.geometry.coordinates = smoothed.geometry.coordinates;
            }
          } catch (e) {
            console.warn('线条平滑失败，使用原始坐标:', e.message);
          }
        }
      });
    } else if (enableSmoothing.value && !turfAvailable) {
      console.log('Turf.js不可用，跳过线条平滑');
    }
    
    // 7. 加载到Cesium
    await renderContours(isolines);
    
    // 8. 计算统计信息
    result.value = calculateStatistics(elevations, breaks);
    
    console.log('等高线分析完成');
    
  } catch (error) {
    console.error('等高线分析失败:', error);
    alert('等高线分析失败:\n' + error.message);
  } finally {
    analyzing.value = false;
  }
};

// 计算分析区域边界（经纬度范围）
const calculateExtent = (positions) => {
  const cartographics = positions.map(p => Cesium.Cartographic.fromCartesian(p));
  const lons = cartographics.map(c => Cesium.Math.toDegrees(c.longitude));
  const lats = cartographics.map(c => Cesium.Math.toDegrees(c.latitude));
  
  return [
    Math.min(...lons), // west
    Math.min(...lats), // south  
    Math.max(...lons), // east
    Math.max(...lats)  // north
  ];
};

// 生成等高线级别
const generateContourBreaks = (elevations) => {
  const validHeights = elevations
    .map(e => e.height)
    .filter(h => h !== undefined && !isNaN(h));
  
  if (validHeights.length === 0) return [];
  
  validHeights.sort((a, b) => a - b);
  
  const minHeight = validHeights[0];
  const maxHeight = validHeights[validHeights.length - 1];
  
  // 使用用户设置的范围，如果超出实际范围则调整
  const actualStart = Math.max(startElevation.value, minHeight);
  const actualEnd = Math.min(endElevation.value, maxHeight);
  
  const breaks = [];
  for (let elevation = actualStart; elevation <= actualEnd; elevation += contourInterval.value) {
    breaks.push(Math.round(elevation * 10) / 10); // 保留一位小数
  }
  
  return breaks;
};

// 渲染等高线
const renderContours = async (isolines) => {
  try {
    // 为不同类型的等高线设置样式
    isolines.features.forEach(feature => {
      const elevation = feature.properties['height'] || feature.properties['elevation'] || 0;
      const isMajor = (elevation - startElevation.value) % (contourInterval.value * 5) === 0;
      
      // 设置样式属性
      feature.properties.stroke = isMajor ? majorContourColor.value : minorContourColor.value;
      feature.properties['stroke-width'] = isMajor ? lineWidth.value + 1 : lineWidth.value;
      feature.properties['stroke-opacity'] = 0.8;
      feature.properties.title = `高程: ${elevation}m`;
    });
    
    // 使用Cesium的GeoJsonDataSource加载
    contourDataSource = await Cesium.GeoJsonDataSource.load(isolines, {
      clampToGround: true,
      stroke: Cesium.Color.RED, // 默认颜色，会被GeoJSON属性覆盖
      strokeWidth: 2
    });
    
    // 根据用户设置调整显示
    contourDataSource.entities.values.forEach(entity => {
      if (entity.polyline) {
        const elevation = entity.properties?.height?.getValue() || 0;
        const isMajor = (elevation - startElevation.value) % (contourInterval.value * 5) === 0;
        
        // 根据设置决定是否显示
        if ((isMajor && !showMajorContours.value) || (!isMajor && !showMinorContours.value)) {
          entity.show = false;
          return;
        }
        
        // 设置线条样式
        entity.polyline.material = Cesium.Color.fromCssColorString(
          isMajor ? majorContourColor.value : minorContourColor.value
        );
        entity.polyline.width = isMajor ? lineWidth.value + 1 : lineWidth.value;
        
        // 添加高程标签（仅主等高线）
        if (showElevationLabels.value && isMajor && entity.polyline.positions) {
          const positions = entity.polyline.positions.getValue();
          if (positions && positions.length > 0) {
            const midPoint = positions[Math.floor(positions.length / 2)];
            
            props.viewer.entities.add({
              position: midPoint,
              label: {
                text: `${elevation}m`,
                font: '12pt sans-serif',
                fillColor: Cesium.Color.fromCssColorString(majorContourColor.value),
                outlineColor: Cesium.Color.WHITE,
                outlineWidth: 2,
                style: Cesium.LabelStyle.FILL_AND_OUTLINE,
                verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
                pixelOffset: new Cesium.Cartesian2(0, -20),
                disableDepthTestDistance: Number.POSITIVE_INFINITY
              }
            });
          }
        }
      }
    });
    
    props.viewer.dataSources.add(contourDataSource);
    
  } catch (error) {
    console.error('渲染等高线失败:', error);
    throw error;
  }
};

// 计算统计信息
const calculateStatistics = (elevations, breaks) => {
  const validHeights = elevations
    .map(e => e.height)
    .filter(h => h !== undefined && !isNaN(h));
  
  if (validHeights.length === 0) return null;
  
  const minElevation = Math.min(...validHeights);
  const maxElevation = Math.max(...validHeights);
  const avgElevation = validHeights.reduce((sum, h) => sum + h, 0) / validHeights.length;
  const elevationRange = maxElevation - minElevation;
  
  // 生成高程分布带
  const bandCount = 10;
  const bandSize = elevationRange / bandCount;
  const elevationBands = [];
  
  for (let i = 0; i < bandCount; i++) {
    const bandMin = minElevation + i * bandSize;
    const bandMax = minElevation + (i + 1) * bandSize;
    const count = validHeights.filter(h => h >= bandMin && h < bandMax).length;
    const percentage = (count / validHeights.length) * 100;
    
    elevationBands.push({
      elevation: (bandMin + bandMax) / 2,
      percentage: Math.max(percentage, 1)
    });
  }
  
  return {
    minElevation,
    maxElevation,
    avgElevation,
    elevationRange,
    contourCount: breaks.length,
    gridPointCount: validHeights.length,
    elevationBands
  };
};

const getElevationColor = (elevation) => {
  if (!result.value) return '#888888';
  
  const ratio = (elevation - result.value.minElevation) / result.value.elevationRange;
  
  const red = Math.floor(255 * ratio);
  const green = Math.floor(255 * (1 - ratio));
  const blue = 0;
  
  return `rgb(${red}, ${green}, ${blue})`;
};

// 导出等高线数据
const exportContours = () => {
  if (!contourDataSource) {
    alert('没有等高线数据可导出');
    return;
  }
  
  try {
    // 获取原始GeoJSON数据
    const geoJsonData = {
      type: 'FeatureCollection',
      features: []
    };
    
    contourDataSource.entities.values.forEach(entity => {
      if (entity.polyline) {
        const positions = entity.polyline.positions.getValue();
        if (positions) {
          const coordinates = positions.map(pos => {
            const cartographic = Cesium.Cartographic.fromCartesian(pos);
            return [
              Cesium.Math.toDegrees(cartographic.longitude),
              Cesium.Math.toDegrees(cartographic.latitude)
            ];
          });
          
          geoJsonData.features.push({
            type: 'Feature',
            properties: {
              elevation: entity.properties?.height?.getValue() || 0,
              type: 'contour'
            },
            geometry: {
              type: 'LineString',
              coordinates: coordinates
            }
          });
        }
      }
    });
    
    const blob = new Blob([JSON.stringify(geoJsonData, null, 2)], { 
      type: 'application/json' 
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `contours_${Date.now()}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
    
    console.log(`导出了 ${geoJsonData.features.length} 条等高线`);
    
  } catch (error) {
    console.error('导出失败:', error);
    alert('导出失败: ' + error.message);
  }
};

// 调整视角到分析区域
const adjustView = () => {
  if (polygonEntity && activePoints.length > 0) {
    props.viewer.flyTo(polygonEntity);
  }
};

// 刷新等高线
const refreshContours = () => {
  if (canAnalyze.value) {
    analyze();
  }
};

// 内置网格点生成算法（不依赖turf.js）
const generatePointGridNative = (extent, resolution) => {
  console.log('使用内置算法生成网格点...');
  
  const [west, south, east, north] = extent;
  const features = [];
  
  // 将分辨率转换为度数（大致估算）
  const stepDegrees = resolution * 0.009; // 约1km = 0.009度
  
  console.log(`网格范围: ${west.toFixed(4)}, ${south.toFixed(4)} 到 ${east.toFixed(4)}, ${north.toFixed(4)}`);
  console.log(`网格步长: ${stepDegrees.toFixed(6)}度`);
  
  let pointCount = 0;
  for (let lon = west; lon <= east; lon += stepDegrees) {
    for (let lat = south; lat <= north; lat += stepDegrees) {
      features.push({
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Point',
          coordinates: [lon, lat]
        }
      });
      pointCount++;
    }
  }
  
  console.log(`生成了 ${pointCount} 个网格点`);
  
  return {
    type: 'FeatureCollection',
    features: features
  };
};

// 智能生成网格点（turf.js优先，备用内置算法）
const generatePointGrid = (extent, resolution) => {
  if (!turfAvailable) {
    return generatePointGridNative(extent, resolution);
  }
  
  const units = ['degrees', 'miles', 'kilometers'];
  const resolutions = {
    'degrees': resolution * 0.009,
    'miles': resolution * 0.006,
    'kilometers': resolution * 0.01
  };
  
  for (const unit of units) {
    try {
      console.log(`尝试turf.pointGrid - 单位: ${unit}, 分辨率: ${resolutions[unit]}`);
      const grid = turf.pointGrid(extent, resolutions[unit], { units: unit });
      console.log(`✅ Turf.js成功，单位: ${unit}, 点数: ${grid.features.length}`);
      return grid;
    } catch (error) {
      console.warn(`❌ Turf.js单位 ${unit} 失败:`, error.message);
      continue;
    }
  }
  
  console.log('Turf.js所有单位都失败，使用内置算法');
  return generatePointGridNative(extent, resolution);
};

// 内置等高线生成算法（不依赖turf.js）
const generateContoursNative = (pointGrid, breaks) => {
  console.log('使用内置等高线算法...');
  
  const features = [];
  const points = pointGrid.features;
  
  // 按高程分组点
  breaks.forEach(elevation => {
    const elevationPoints = [];
    
    points.forEach(point => {
      const height = point.properties.height;
      if (height && Math.abs(height - elevation) <= contourInterval.value / 2) {
        elevationPoints.push(point.geometry.coordinates);
      }
    });
    
    if (elevationPoints.length >= 2) {
      // 简单的连接算法：按距离排序连接
      const sortedPoints = [...elevationPoints];
      
      // 简单排序，按x坐标排序
      sortedPoints.sort((a, b) => a[0] - b[0]);
      
      features.push({
        type: 'Feature',
        properties: {
          height: elevation,
          elevation: elevation
        },
        geometry: {
          type: 'LineString',
          coordinates: sortedPoints
        }
      });
    }
  });
  
  console.log(`内置算法生成了 ${features.length} 条等高线`);
  
  return {
    type: 'FeatureCollection',
    features: features
  };
};

// 简化的等高线生成（备用方案）
const generateSimpleContours = (pointGrid, breaks) => {
  console.log('使用简化等高线算法...');
  
  const features = [];
  
  breaks.forEach(elevation => {
    // 找到所有接近此高程的点
    const nearPoints = pointGrid.features.filter(point => {
      const height = point.properties.height;
      return height && Math.abs(height - elevation) < contourInterval.value / 2;
    });
    
    if (nearPoints.length >= 2) {
      // 简单连接相近的点形成线条
      const coordinates = nearPoints.map(point => point.geometry.coordinates);
      
      if (coordinates.length >= 2) {
        features.push({
          type: 'Feature',
          properties: {
            height: elevation,
            elevation: elevation
          },
          geometry: {
            type: 'LineString',
            coordinates: coordinates
          }
        });
      }
    }
  });
  
  return {
    type: 'FeatureCollection',
    features: features
  };
};

// 测试高程采样
const testElevationSampling = async () => {
  if (!polygonEntity || !analysisExtent) {
    alert('请先绘制分析区域');
    return;
  }
  
  try {
    console.log('测试高程采样...');
    
    // 简单测试：在区域中心和四个角取样
    const [west, south, east, north] = analysisExtent;
    const centerLon = (west + east) / 2;
    const centerLat = (south + north) / 2;
    
    const testPoints = [
      Cesium.Cartographic.fromDegrees(centerLon, centerLat), // 中心点
      Cesium.Cartographic.fromDegrees(west, south), // 西南角
      Cesium.Cartographic.fromDegrees(east, north), // 东北角
      Cesium.Cartographic.fromDegrees(west, north), // 西北角
      Cesium.Cartographic.fromDegrees(east, south)  // 东南角
    ];
    
    const elevations = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider,
      testPoints
    );
    
    const results = elevations.map((elev, index) => {
      const names = ['中心点', '西南角', '东北角', '西北角', '东南角'];
      return `${names[index]}: ${elev.height ? elev.height.toFixed(1) + 'm' : '无数据'}`;
    });
    
    alert(`高程采样测试结果:\n${results.join('\n')}\n\n${elevations.some(e => e.height) ? '✅ 采样成功，地形数据可用' : '❌ 采样失败，可能无地形数据'}`);
    
  } catch (error) {
    console.error('测试采样失败:', error);
    alert('测试采样失败: ' + error.message);
  }
};

// 调试状态
const debugStatus = () => {
  const status = {
    turfAvailable: turfAvailable,
    polygonEntity: !!polygonEntity,
    analysisExtent: analysisExtent,
    activePoints: activePoints.length,
    isDrawing: isDrawing.value,
    analyzing: analyzing.value,
    contourInterval: contourInterval.value,
    startElevation: startElevation.value,
    endElevation: endElevation.value,
    canAnalyze: canAnalyze.value
  };
  
  console.log('=== 等高线分析状态调试 ===');
  console.table(status);
  
  alert(`等高线分析状态调试:
算法引擎: ${turfAvailable ? '✅ Turf.js专业算法' : '⚠️ 内置备用算法'}
多边形区域: ${status.polygonEntity ? '✅' : '❌'}
区域边界: ${status.analysisExtent ? '✅' : '❌'} 
活动点数: ${status.activePoints}
正在绘制: ${status.isDrawing ? '是' : '否'}
正在分析: ${status.analyzing ? '是' : '否'}
等高距: ${status.contourInterval}m
高程范围: ${status.startElevation}m - ${status.endElevation}m
可以分析: ${status.canAnalyze ? '✅' : '❌'}

${!turfAvailable ? '⚠️ 建议安装Turf.js获得更好效果: npm install @turf/turf' : ''}
${!status.canAnalyze ? '\n❌ 按钮被禁用的原因请查看面板中的红色提示' : ''}
  `);
};

const cleanup = () => {
  clearArea();
  if (handler) {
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

/* 分析面板 - 右侧固定定位，不使用全屏覆盖层 */
.analysis-panel {
  position: fixed;
  top: 20px;
  right: 20px;
  width: 450px;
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
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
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
}

.close-btn {
  background: none;
  border: none;
  color: white;
  font-size: 18px;
  cursor: pointer;
  padding: 5px;
}

.panel-content {
  padding: 20px;
  color: white;
  flex: 1;
  overflow-y: auto;
}

.controls {
  margin-bottom: 20px;
}

.control-group {
  margin-bottom: 15px;
}

.control-group label {
  display: block;
  margin-bottom: 5px;
  font-size: 14px;
  color: #ecf0f1;
}

.control-group button {
  background: #1abc9c;
  border: none;
  color: white;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  margin-right: 5px;
  font-size: 12px;
}

.control-group button.active {
  background: #e74c3c;
}

.auto-btn {
  background: #f39c12 !important;
  margin-top: 5px;
  flex: 1;
}

.test-btn {
  background: #3498db !important;
  margin-top: 5px;
  flex: 1;
  margin-left: 5px;
}

.button-group {
  display: flex;
  gap: 5px;
  margin-top: 5px;
}

.control-group input[type="number"],
.control-group select {
  width: 100%;
  padding: 8px;
  border: 1px solid #1abc9c;
  border-radius: 6px;
  background: #34495e;
  color: white;
  margin-bottom: 5px;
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
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  width: auto;
  margin: 0;
}

.line-styles {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.style-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.style-item input[type="color"] {
  width: 30px;
  height: 25px;
  border: none;
  border-radius: 3px;
}

.style-item input[type="range"] {
  flex: 1;
}

.style-item span {
  font-size: 12px;
  color: #bdc3c7;
  min-width: 100px;
}

.analyze-btn {
  width: 100%;
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
  border: none;
  color: white;
  padding: 12px;
  border-radius: 6px;
  cursor: pointer;
  font-weight: 500;
}

.analyze-btn:disabled {
  background: #7f8c8d;
  cursor: not-allowed;
}

.results {
  background: rgba(52, 73, 94, 0.8);
  border-radius: 8px;
  padding: 15px;
  border: 1px solid #1abc9c;
}

.results h5 {
  margin: 0 0 15px 0;
  color: #1abc9c;
  font-size: 14px;
}

.terrain-stats {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}

.stat-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 5px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.stat-item .label {
  font-size: 12px;
  color: #bdc3c7;
}

.stat-item .value {
  font-size: 12px;
  font-weight: 500;
  color: #ecf0f1;
}

.elevation-profile {
  margin-bottom: 20px;
}

.elevation-profile h6 {
  margin: 0 0 10px 0;
  color: #1abc9c;
  font-size: 12px;
}

.profile-chart {
  display: flex;
  align-items: flex-end;
  height: 80px;
  gap: 2px;
  border-bottom: 1px solid #bdc3c7;
  padding: 5px 0;
}

.elevation-band {
  flex: 1;
  min-height: 5px;
  border-radius: 2px 2px 0 0;
  transition: all 0.3s ease;
  cursor: pointer;
}

.elevation-band:hover {
  opacity: 0.8;
  transform: scaleY(1.1);
}

.analysis-tools {
  display: flex;
  gap: 8px;
}

.tool-btn {
  flex: 1;
  background: linear-gradient(135deg, #34495e 0%, #2c3e50 100%);
  border: none;
  color: white;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 11px;
  transition: all 0.3s ease;
}

.tool-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.debug-btn {
  background: linear-gradient(135deg, #9b59b6 0%, #8e44ad 100%) !important;
}

/* 状态提示样式 */
.status-tips {
  margin-top: 10px;
  padding: 10px;
  background: rgba(231, 76, 60, 0.1);
  border-radius: 6px;
  border: 1px solid #e74c3c;
}

.tip-item {
  font-size: 12px;
  color: #e74c3c;
  margin-bottom: 5px;
}

.tip-item:last-child {
  margin-bottom: 0;
}

.area-status {
  margin-top: 8px;
  font-size: 12px;
}

.status-success {
  color: #2ecc71;
}

.status-drawing {
  color: #f39c12;
}

.status-empty {
  color: #95a5a6;
}

/* 算法状态指示器 */
.algorithm-status {
  margin-bottom: 20px;
  padding: 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.status-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.status-indicator.active {
  color: #2ecc71;
}

.status-indicator.fallback {
  color: #f39c12;
}

.status-icon {
  font-size: 16px;
}

.status-text {
  font-size: 13px;
  font-weight: 500;
}

.status-tip {
  font-size: 11px;
  color: #95a5a6;
  font-style: italic;
}
</style>