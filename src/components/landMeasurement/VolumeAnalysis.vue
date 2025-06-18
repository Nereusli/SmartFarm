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
      <h4>等高线分析</h4>
      <button class="close-btn" @click="closeDialog">✕</button>
    </div>
    
    <div class="panel-content">
      <div class="controls">
        <div class="control-group">
          <label>分析区域:</label>
          <button @click="startDrawing" :class="{ active: isDrawing }">绘制区域</button>
          <button @click="clearArea">清除</button>
        </div>
        
        <div class="control-group">
          <label>等高距 (m):</label>
          <input type="number" v-model.number="contourInterval" min="0.1" step="0.1" />
        </div>
        
        <div class="control-group">
          <label>起始高程 (m):</label>
          <input type="number" v-model.number="startElevation" step="1" />
          <button @click="autoDetectRange" class="auto-btn">自动检测</button>
        </div>
        
        <div class="control-group">
          <label>结束高程 (m):</label>
          <input type="number" v-model.number="endElevation" step="1" />
        </div>
        
        <div class="control-group">
          <label>分析精度:</label>
          <select v-model="gridResolution">
            <option value="5">超高精度 (5m)</option>
            <option value="10">高精度 (10m)</option>
            <option value="20">中精度 (20m)</option>
            <option value="50">低精度 (50m)</option>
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
              <input type="checkbox" v-model="showSlopeShading" />
              <span>坡度晕渲</span>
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
            <span class="label">平均坡度:</span>
            <span class="value">{{ result.avgSlope.toFixed(1) }}°</span>
          </div>
          <div class="stat-item">
            <span class="label">平均坡向:</span>
            <span class="value">{{ result.avgAspect.toFixed(1) }}°</span>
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
          <button @click="calculateSlope" class="tool-btn">坡度分析</button>
          <button @click="calculateAspect" class="tool-btn">坡向分析</button>
          <button @click="exportContours" class="tool-btn">导出等高线</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import * as turf from 'turf';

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
const endElevation = ref(100);
const gridResolution = ref(20);

// 显示选项
const showMajorContours = ref(true);
const showMinorContours = ref(true);
const showElevationLabels = ref(true);
const showSlopeShading = ref(false);

// 样式设置
const majorContourColor = ref('#8B4513');
const minorContourColor = ref('#DEB887');
const lineWidth = ref(2);

let handler = null;
let polygonEntity = null;
let contourEntities = [];
let activePoints = [];
let elevationGrid = [];

const canAnalyze = computed(() => {
  const conditions = polygonEntity && !analyzing.value && 
    contourInterval.value > 0 && 
    endElevation.value > startElevation.value;
  console.log('canAnalyze conditions:', {
    polygonEntity: !!polygonEntity,
    analyzing: analyzing.value,
    contourInterval: contourInterval.value,
    elevationCheck: endElevation.value > startElevation.value,
    result: conditions
  });
  return conditions;
});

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

const startDrawing = () => {
  if (isDrawing.value) return;
  
  clearArea();
  isDrawing.value = true;
  activePoints = [];
  
  if (!handler) {
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  }
  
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
          outline: false // Disable outline to avoid terrain clamping issue
        }
      });
      console.log('Polygon entity created:', polygonEntity);
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
  handler.setInputAction(() => {
    if (activePoints.length > 2) {
      isDrawing.value = false;
      handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
      handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
      console.log('Polygon drawing completed, polygonEntity:', polygonEntity);
    }
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

const autoDetectRange = async () => {
  if (!polygonEntity) return;
  
  try {
    const bounds = calculateBounds(activePoints);
    const samplePoints = generateSamplePoints(bounds, 50);
    
    const cartographicPoints = samplePoints.map(p => 
      Cesium.Cartographic.fromCartesian(p)
    );
    
    const elevations = await Cesium.sampleTerrainMostDetailed(
      props.viewer.terrainProvider, 
      cartographicPoints
    );
    
    const heights = elevations.map(e => e.height).filter(h => h !== undefined);
    if (heights.length > 0) {
      const minHeight = Math.min(...heights);
      const maxHeight = Math.max(...heights);
      
      startElevation.value = Math.floor(minHeight / 5) * 5;
      endElevation.value = Math.ceil(maxHeight / 5) * 5;
    }
  } catch (error) {
    console.error('自动检测高程范围失败:', error);
  }
};

const clearArea = () => {
  if (polygonEntity) {
    props.viewer.entities.remove(polygonEntity);
    polygonEntity = null;
  }
  clearContourEntities();
  result.value = null;
  elevationGrid = [];
  isDrawing.value = false;
  
  if (handler) {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  }
};

const clearContourEntities = () => {
  contourEntities.forEach(entity => props.viewer.entities.remove(entity));
  contourEntities = [];
};

const analyze = async () => {
  if (!polygonEntity || analyzing.value) return;

  analyzing.value = true;
  clearContourEntities();

  try {
    const bounds = calculateBounds(activePoints);
    const extent = [
      Cesium.Math.toDegrees(bounds.west),
      Cesium.Math.toDegrees(bounds.south),
      Cesium.Math.toDegrees(bounds.east),
      Cesium.Math.toDegrees(bounds.north)
    ];

    // Ensure the viewer is positioned over the analysis area
    const center = Cesium.Rectangle.fromDegrees(extent[0], extent[1], extent[2], extent[3]);
    await new Promise(resolve => {
      props.viewer.camera.flyTo({
        destination: center,
        duration: 1,
        complete: resolve
      });
    });

    // Generate a grid of points using turf.pointGrid
    const midLat = (bounds.south + bounds.north) / 2;
    const latFactor = Math.cos(midLat);
    const metersPerDegreeLon = 111000 * latFactor;
    const resolution = gridResolution.value / metersPerDegreeLon;
    if (!isFinite(resolution) || resolution <= 0) {
      throw new Error(`Invalid resolution calculated: ${resolution}. Check gridResolution and bounds.`);
    }
    console.log('turf.pointGrid inputs:', {
      extent,
      resolution,
      units: 'degrees',
      gridResolution: gridResolution.value,
      latFactor,
      metersPerDegreeLon
    });
    const pointGrid = turf.pointGrid(extent, resolution, { units: 'degrees' });

    // Sample terrain heights
    const heightArr = pointGrid.features.map(feature =>
      Cesium.Cartographic.fromDegrees(
        feature.geometry.coordinates[0],
        feature.geometry.coordinates[1]
      )
    );

    const updatedPositions = await Cesium.environmentMostDetailed(
      props.viewer.terrainProvider,
      heightArr
    );

    // Assign heights to the point grid
    const heights = updatedPositions.map(pos => pos.height);
    pointGrid.features.forEach((feature, i) => {
      feature.properties.height = heights[i] || 0;
    });

    // Calculate contour breaks
    const validHeights = heights.filter(h => h !== undefined && !isNaN(h));
    if (validHeights.length === 0) throw new Error('No valid heights found');

    const minHeight = Math.min(...validHeights);
    const maxHeight = Math.max(...validHeights);

    const adjustedStart = Math.max(startElevation.value, Math.floor(minHeight));
    const adjustedEnd = Math.min(endElevation.value, Math.ceil(maxHeight));

    const breaks = [];
    for (let elevation = adjustedStart; elevation <= adjustedEnd; elevation += contourInterval.value) {
      breaks.push(elevation);
    }

    // Generate contours using turf.isolines
    const lines = turf.isolines(pointGrid, breaks, { zProperty: 'height' });

    // Smooth the contour lines
    const lineFeatures = lines.features;
    lineFeatures.forEach(feature => {
      let coords = feature.geometry.coordinates;
      let lineCoords = [];
      coords.forEach(coord => {
        const line = turf.lineString(coord);
        const curve = turf.bezierSpline(line);
        lineCoords.push(curve.geometry.coordinates);
      });
      feature.geometry.coordinates = lineCoords;
    });

    // Render contours
    const contours = lineFeatures.map(feature => {
      const elevation = feature.properties.height;
      const isMajor = (elevation - adjustedStart) % (contourInterval.value * 5) === 0;
      const positions = feature.geometry.coordinates.map(coord =>
        Cesium.Cartesian3.fromDegrees(coord[0], coord[1], elevation)
      );
      return {
        elevation,
        isMajor,
        positions,
        color: isMajor ? majorContourColor.value : minorContourColor.value
      };
    });

    await renderContours(contours);

    // Generate elevation grid for slope/aspect analysis
    elevationGrid = await generateElevationGrid(bounds, gridResolution.value);
    result.value = calculateTerrainStatistics(elevationGrid);

  } catch (error) {
    console.error('等高线分析失败:', error);
    throw error; // Re-throw to see the full stack trace in the console
  } finally {
    analyzing.value = false;
  }
};
const calculateBounds = (positions) => {
  const cartographics = positions.map(p => Cesium.Cartographic.fromCartesian(p));
  const lons = cartographics.map(c => c.longitude);
  const lats = cartographics.map(c => c.latitude);
  
  return {
    west: Math.min(...lons),
    east: Math.max(...lons),
    south: Math.min(...lats),
    north: Math.max(...lats)
  };
};

const generateSamplePoints = (bounds, resolution) => {
  const points = [];
  const midLat = (bounds.south + bounds.north) / 2;
  const latFactor = Math.cos(midLat);
  const metersPerDegreeLon = 111000 * latFactor;
  const metersPerDegreeLat = 111000;
  const stepLon = Cesium.Math.toRadians(resolution / metersPerDegreeLon);
  const stepLat = Cesium.Math.toRadians(resolution / metersPerDegreeLat);
  
  for (let lon = bounds.west; lon <= bounds.east; lon += stepLon) {
    for (let lat = bounds.south; lat <= bounds.north; lat += stepLat) {
      const point = Cesium.Cartesian3.fromRadians(lon, lat);
      if (isPointInPolygon(point, activePoints)) {
        points.push(point);
      }
    }
  }
  return points;
};

const generateElevationGrid = async (bounds, resolution) => {
  const samplePoints = generateSamplePoints(bounds, resolution);
  const cartographicPoints = samplePoints.map(p => Cesium.Cartographic.fromCartesian(p));
  
  const elevations = await Cesium.sampleTerrainMostDetailed(
    props.viewer.terrainProvider,
    cartographicPoints
  );
  
  const midLat = (bounds.south + bounds.north) / 2;
  const latFactor = Math.cos(midLat);
  const metersPerDegreeLon = 111000 * latFactor;
  const metersPerDegreeLat = 111000;
  const stepLon = Cesium.Math.toRadians(resolution / metersPerDegreeLon);
  const stepLat = Cesium.Math.toRadians(resolution / metersPerDegreeLat);
  
  const cols = Math.round((bounds.east - bounds.west) / stepLon) + 1;
  const rows = Math.round((bounds.north - bounds.south) / stepLat) + 1;
  
  const grid = Array(rows).fill().map(() => Array(cols).fill(null));
  
  elevations.forEach((elevation, index) => {
    const col = Math.round((elevation.longitude - bounds.west) / stepLon);
    const row = Math.round((elevation.latitude - bounds.south) / stepLat);
    
    if (row >= 0 && row < rows && col >= 0 && col < cols) {
      grid[row][col] = {
        longitude: elevation.longitude,
        latitude: elevation.latitude,
        height: elevation.height || 0
      };
    }
  });
  
  return grid;
};

const renderContours = async (contours) => {
  contours.forEach(contour => {
    if (contour.positions.length < 2) return;
    
    if ((contour.isMajor && !showMajorContours.value) || 
        (!contour.isMajor && !showMinorContours.value)) {
      return;
    }
    
    const entity = props.viewer.entities.add({
      polyline: {
        positions: contour.positions,
        width: contour.isMajor ? lineWidth.value + 1 : lineWidth.value,
        material: Cesium.Color.fromCssColorString(contour.color),
        clampToGround: true
      }
    });
    
    contourEntities.push(entity);
    
    if (showElevationLabels.value && contour.isMajor && contour.positions.length > 0) {
      const midPoint = contour.positions[Math.floor(contour.positions.length / 2)];
      const labelEntity = props.viewer.entities.add({
        position: midPoint,
        label: {
          text: `${contour.elevation}m`,
          font: '12pt sans-serif',
          fillColor: Cesium.Color.fromCssColorString(contour.color),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          disableDepthTestDistance: Number.POSITIVE_INFINITY
        }
      });
      
      contourEntities.push(labelEntity);
    }
  });
  
  if (showSlopeShading.value) {
    await renderSlopeShading();
  }
};

const renderSlopeShading = async () => {
  const rows = elevationGrid.length;
  const cols = elevationGrid[0].length;
  
  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      const center = elevationGrid[row][col];
      if (!center || center.height === undefined) continue;
      
      const neighbors = [
        elevationGrid[row - 1][col],
        elevationGrid[row + 1][col],
        elevationGrid[row][col - 1],
        elevationGrid[row][col + 1]
      ];
      
      if (neighbors.every(n => n && n.height !== undefined)) {
        const dzdx = (neighbors[3].height - neighbors[2].height) / (2 * gridResolution.value);
        const dzdy = (neighbors[1].height - neighbors[0].height) / (2 * gridResolution.value);
        const slope = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * 180 / Math.PI;
        
        const alpha = Math.min(slope / 45, 0.6);
        
        const shadingEntity = props.viewer.entities.add({
          position: Cesium.Cartesian3.fromRadians(center.longitude, center.latitude),
          point: {
            pixelSize: gridResolution.value / 2,
            color: Cesium.Color.BLACK.withAlpha(alpha),
            disableDepthTestDistance: Number.POSITIVE_INFINITY
          }
        });
        
        contourEntities.push(shadingEntity);
      }
    }
  }
};

const calculateTerrainStatistics = (grid) => {
  const validCells = [];
  
  grid.forEach(row => {
    row.forEach(cell => {
      if (cell && cell.height !== undefined) {
        validCells.push(cell);
      }
    });
  });
  
  if (validCells.length === 0) {
    return null;
  }
  
  const heights = validCells.map(cell => cell.height);
  const minElevation = Math.min(...heights);
  const maxElevation = Math.max(...heights);
  const avgElevation = heights.reduce((sum, h) => sum + h, 0) / heights.length;
  const elevationRange = maxElevation - minElevation;
  
  const contourCount = Math.floor(elevationRange / contourInterval.value) + 1;
  
  let totalSlope = 0;
  let slopeCount = 0;
  let totalAspect = 0;
  let aspectCount = 0;
  
  for (let row = 1; row < grid.length - 1; row++) {
    for (let col = 1; col < grid[0].length - 1; col++) {
      const center = grid[row][col];
      if (!center || center.height === undefined) continue;
      
      const neighbors = [
        grid[row - 1][col],
        grid[row + 1][col],
        grid[row][col - 1],
        grid[row][col + 1]
      ];
      
      if (neighbors.every(n => n && n.height !== undefined)) {
        const dzdx = (neighbors[3].height - neighbors[2].height) / (2 * gridResolution.value);
        const dzdy = (neighbors[1].height - neighbors[0].height) / (2 * gridResolution.value);
        const slope = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI);
        totalSlope += slope;
        slopeCount++;
        
        let aspect = Math.atan2(dzdy, dzdx) * (180 / Math.PI);
        if (aspect < 0) aspect += 360;
        totalAspect += aspect;
        aspectCount++;
      }
    }
  }
  
  const avgSlope = slopeCount > 0 ? totalSlope / slopeCount : 0;
  const avgAspect = aspectCount > 0 ? totalAspect / aspectCount : 0;
  
  const bandCount = 10;
  const bandSize = elevationRange / bandCount;
  const elevationBands = [];
  
  for (let i = 0; i < bandCount; i++) {
    const bandMin = minElevation + i * bandSize;
    const bandMax = minElevation + (i + 1) * bandSize;
    const count = heights.filter(h => h >= bandMin && h < bandMax).length;
    const percentage = (count / heights.length) * 100;
    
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
    contourCount,
    avgSlope,
    avgAspect,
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

const calculateSlope = () => {
  if (!elevationGrid.length) return;

  const slopes = [];
  const rows = elevationGrid.length;
  const cols = elevationGrid[0].length;

  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      const center = elevationGrid[row][col];
      if (!center || center.height === undefined) continue;

      const neighbors = [
        elevationGrid[row - 1][col],
        elevationGrid[row + 1][col],
        elevationGrid[row][col - 1],
        elevationGrid[row][col + 1]
      ];

      if (neighbors.every(n => n && n.height !== undefined)) {
        const dzdx = (neighbors[3].height - neighbors[2].height) / (2 * gridResolution.value);
        const dzdy = (neighbors[1].height - neighbors[0].height) / (2 * gridResolution.value);
        const slope = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI);
        slopes.push(slope);
      }
    }
  }

  const avgSlope = slopes.length > 0 ? slopes.reduce((sum, s) => sum + s, 0) / slopes.length : 0;
  if (result.value) {
    result.value.avgSlope = avgSlope;
  }
};

const calculateAspect = () => {
  if (!elevationGrid.length) return;

  const aspects = [];
  const rows = elevationGrid.length;
  const cols = elevationGrid[0].length;

  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      const center = elevationGrid[row][col];
      if (!center || center.height === undefined) continue;

      const neighbors = [
        elevationGrid[row - 1][col],
        elevationGrid[row + 1][col],
        elevationGrid[row][col - 1],
        elevationGrid[row][col + 1]
      ];

      if (neighbors.every(n => n && n.height !== undefined)) {
        const dzdx = (neighbors[3].height - neighbors[2].height) / (2 * gridResolution.value);
        const dzdy = (neighbors[1].height - neighbors[0].height) / (2 * gridResolution.value);
        let aspect = Math.atan2(dzdy, dzdx) * (180 / Math.PI);
        if (aspect < 0) aspect += 360;
        aspects.push(aspect);
      }
    }
  }

  const avgAspect = aspects.length > 0 ? aspects.reduce((sum, a) => sum + a, 0) / aspects.length : 0;
  if (result.value) {
    result.value.avgAspect = avgAspect;
  }
};

const exportContours = () => {
  if (!contourEntities.length) return;
  
  const contourData = [];
  
  contourEntities.forEach(entity => {
    if (entity.polyline) {
      const positions = entity.polyline.positions.getValue();
      const cartographics = positions.map(pos => 
        Cesium.Cartographic.fromCartesian(pos)
      );
      
      contourData.push({
        type: 'contour',
        coordinates: cartographics.map(c => [
          Cesium.Math.toDegrees(c.longitude),
          Cesium.Math.toDegrees(c.latitude),
          c.height
        ])
      });
    }
  });
  
  const geoJson = {
    type: 'FeatureCollection',
    features: contourData.map((contour, index) => ({
      type: 'Feature',
      id: index,
      properties: {
        type: contour.type
      },
      geometry: {
        type: 'LineString',
        coordinates: contour.coordinates
      }
    }))
  };
  
  const blob = new Blob([JSON.stringify(geoJson, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `contours_${Date.now()}.geojson`;
  a.click();
  URL.revokeObjectURL(url);
};

const isPointInPolygon = (point, polygon) => {
  const cartographic = Cesium.Cartographic.fromCartesian(point);
  const polygonCartographics = polygon.map(p => Cesium.Cartographic.fromCartesian(p));
  
  let inside = false;
  for (let i = 0, j = polygonCartographics.length - 1; i < polygonCartographics.length; j = i++) {
    const xi = polygonCartographics[i].longitude;
    const yi = polygonCartographics[i].latitude;
    const xj = polygonCartographics[j].longitude;
    const yj = polygonCartographics[j].latitude;
    
    if (((yi > cartographic.latitude) !== (yj > cartographic.latitude)) &&
        (cartographic.longitude < (xj - xi) * (cartographic.latitude - yi) / (yj - yi) + xi)) {
      inside = !inside;
    }
  }
  return inside;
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
  width: 100%;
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
</style>