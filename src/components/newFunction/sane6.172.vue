<template>
    <div class="drone-patrol" ref="panelRef">
      <div class="panel-header" @mousedown="startDrag">
        <div class="drag-indicator">::::</div>
        <div class="panel-title"><i class="title-icon">🛸</i> 校园安全巡航</div>
        <button class="panel-close" @click="$emit('close')">×</button>
      </div>
  
      <div class="panel-content">
        <div class="analysis-options">
          <!-- 文件上传区域 -->
          <div class="section-panel">
            <div class="section-title">
              <i class="section-icon">📁</i>
              区域选择
            </div>
            <div class="upload-container">
              <button
                class="upload-btn"
                :class="{ 'has-file': geoJsonFeatures.length > 0 }"
                @click="handleFileClick"
              >
                <i class="btn-icon">{{
                  geoJsonFeatures.length > 0 ? "📄" : "📁"
                }}</i>
                <span>{{
                  geoJsonFeatures.length > 0 ? "重新选择区域" : "选择巡航区域"
                }}</span>
              </button>
              <input
                ref="fileInput"
                type="file"
                accept=".geojson"
                @change="handleGeoJsonUpload"
                style="display: none"
              />
            </div>
            <div class="file-info" v-if="geoJsonFeatures.length > 0">
              <i class="info-icon">📊</i>
              <span>已加载 {{ geoJsonFeatures.length }} 个巡航区域</span>
            </div>
          </div>
  
          <!-- 区域类型选择 -->
          <div class="area-type-selection">
            <label>📍区域类型：</label>
            <div class="select-container">
              <select
                v-model="areaType"
                :disabled="isProcessing"
                @change="handleAreaTypeChange"
              >
                <option value="buildings">校园建筑物</option>
                <option value="walkable">步行可达区</option>
              </select>
              <div class="select-icon">▼</div>
            </div>
            <div class="type-description">
              {{ areaTypeDescription }}
            </div>
          </div>
  
          <!-- 在参数设置区域内添加 -->
          <div class="section-panel" v-if="geoJsonFeatures.length > 0">
            <div class="section-title">
              <i class="section-icon">📍</i>
              基站设置
            </div>
            <div class="parameter-list">
              <!-- 基站状态显示 -->
              <div class="info-row" v-if="hasStation">
                <span class="info-label">基站位置:</span>
                <span class="info-value">已设置</span>
                <button class="small-btn" @click="clearStation">重置</button>
              </div>
              <!-- 基站设置按钮 -->
              <button
                v-else
                class="control-btn"
                @click="startStationPicking"
                :disabled="isProcessing"
              >
                <i class="btn-icon">📍</i>
                点击设置基站位置
              </button>
            </div>
          </div>
  
          <!-- 参数设置区域 -->
          <div class="section-panel" v-if="geoJsonFeatures.length > 0">
            <div class="section-title">
              <i class="section-icon">⚙️</i>
              巡航参数
            </div>
            <div class="parameter-list">
              <div class="parameter-item">
                <label>扫视宽度:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="scanWidth"
                    min="2"
                    max="100"
                    step="2"
                  />
                  <span class="value-label">{{ scanWidth }}米</span>
                </div>
              </div>
              <div class="parameter-item">
                <label>扫视长度:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="scanLength"
                    min="2"
                    max="100"
                    step="2"
                  />
                  <span class="value-label">{{ scanLength }}米</span>
                </div>
              </div>
              <div class="parameter-item">
                <label>巡航速度:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="animationSpeed"
                    min="1"
                    max="20"
                    step="1"
                  />
                  <span class="value-label">{{ animationSpeed }}x</span>
                </div>
              </div>
              <div class="parameter-item">
                <label>巡航高度:</label>
                <div class="slider-container">
                  <input
                    type="range"
                    v-model.number="flightHeight"
                    min="10"
                    max="100"
                    step="5"
                  />
                  <span class="value-label">{{ flightHeight }}米</span>
                </div>
              </div>
            </div>
          </div>
  
          <!-- 操作控制区域 -->
          <div class="section-panel" v-if="geoJsonFeatures.length > 0">
            <div class="section-title">
              <i class="section-icon">🎮</i>
              操作控制
            </div>
            <div class="control-buttons">
              <button
                class="control-btn"
                :class="{ active: hasPlannedRoute }"
                @click="planRoute"
                :disabled="isProcessing"
              >
                <i class="btn-icon">🗺️</i>
                {{ isProcessing ? "规划中..." : "规划路径" }}
              </button>
  
              <!-- 导出按钮 -->
              <button
                class="control-btn export-btn"
                @click="exportRoute"
                :disabled="!hasPlannedRoute || isProcessing"
              >
                <i class="btn-icon">📥</i>
                导出路径
              </button>
  
              <button
                class="control-btn animate-btn"
                :class="{ active: animationRunning }"
                @click="toggleAnimation"
                :disabled="!hasPlannedRoute || isProcessing"
              >
                <i class="btn-icon">{{ animationRunning ? "⏸️" : "▶️" }}</i>
                {{ animationRunning ? "停止巡航" : "开始巡航" }}
              </button>
  
              <button
                class="control-btn clear-btn"
                @click="clearData"
                :disabled="!hasData || isProcessing"
              >
                <i class="btn-icon">🗑️</i>
                清除数据
              </button>
            </div>
          </div>
  
          <!-- 状态信息区域 -->
          <div class="section-panel" v-if="hasData">
            <div class="section-title">
              <i class="section-icon">📊</i>
              状态信息
            </div>
            <div class="status-info">
              <div class="info-row">
                <span class="info-label">当前状态:</span>
                <span class="info-value">{{ currentStatus }}</span>
              </div>
              <div class="info-row" v-if="hasPlannedRoute">
                <span class="info-label">路径长度:</span>
                <span class="info-value">{{ formatDistance(routeLength) }}</span>
              </div>
              <div class="info-row" v-if="animationRunning">
                <span class="info-label">巡航进度:</span>
                <div class="progress-container">
                  <div class="progress-bar">
                    <div
                      class="progress-fill"
                      :style="{ width: `${animationProgress}%` }"
                    ></div>
                  </div>
                  <span class="progress-value"
                    >{{ Math.round(animationProgress) }}%</span
                  >
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
  
      <!-- 加载遮罩 -->
      <LoadingSpinner
        v-if="isProcessing"
        overlay
        :text="loadingText"
        spinnerStyle="rhombus"
      />
    </div>
  </template>
  <script setup>
  import { ref, computed, watch, onBeforeUnmount } from "vue";
  import * as Cesium from "cesium";
  import LoadingSpinner from "@/views/demo/Cesium/components/common/LoadingSpinner.vue";
  
  const props = defineProps({
    viewer: {
      type: Object,
      required: true,
    },
  });
  
  const emit = defineEmits(["close"]);
  
  // 拖拽相关
  const panelRef = ref(null);
  const isDragging = ref(false);
  const dragOffset = ref({ x: 0, y: 0 });
  
  // 核心状态
  const isProcessing = ref(false);
  const loadingText = ref("");
  const fileInput = ref(null);
  const animationProgress = ref(0);
  const animationSpeed = ref(5);
  const routeLength = ref(0);
  const flightHeight = ref(30);
  // 修改原有的 scanRange 为 scanWidth 和 scanLength
  const scanWidth = ref(20); // 扫视区域宽度
  const scanLength = ref(30); // 扫视区域长度
  
  // 区域类型相关
  const areaType = ref("buildings");
  
  // 无人机基站相关
  const droneStation = ref(null); // 存储基站位置
  const hasStation = computed(() => droneStation.value !== null);
  
  // 数据状态
  const geoJsonFeatures = ref([]);
  const geoJsonEntities = ref([]);
  const routePositions = ref([]);
  const routeEntities = ref([]);
  const droneEntity = ref(null);
  const animationRunning = ref(false);
  
  // 计算属性
  const hasData = computed(
    () => geoJsonFeatures.value.length > 0 || routePositions.value.length > 0,
  );
  
  const hasPlannedRoute = computed(() => routePositions.value.length > 0);
  
  const currentStatus = computed(() => {
    if (isProcessing.value) return "处理中...";
    if (animationRunning.value) return "巡航中...";
    if (hasPlannedRoute.value) return "路径已规划";
    if (geoJsonFeatures.value.length > 0) return "区域已加载";
    return "等待上传区域";
  });
  
  // 区域类型描述
  const areaTypeDescription = computed(() => {
    if (areaType.value === "buildings") {
      return "适用于多个规则几何形状的建筑区域，生成精确的覆盖路径";
    } else {
      return "适用于大面积不规则形状的步行区域，生成高效的覆盖路径";
    }
  });
  
  // 基站相关方法
  const startStationPicking = () => {
    if (!props.viewer) return;
  
    loadingText.value = "请在地图上点击选择基站位置";
  
    // 添加点击事件处理器
    const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
    handler.setInputAction((click) => {
      try {
        const pickedLocation = props.viewer.scene.pickPosition(click.position);
        if (Cesium.defined(pickedLocation)) {
          setDroneStation(pickedLocation);
          handler.destroy(); // 清理事件处理器
          loadingText.value = "基站位置已设置";
        }
      } catch (error) {
        console.error("选择基站位置失败:", error);
        loadingText.value = "选择基站位置失败，请重试";
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  };
  
  const setDroneStation = (position) => {
    if (!props.viewer) return;
  
    // 清除已有基站
    clearStation();
  
    // 创建基站实体
    const station = props.viewer.entities.add({
      position: position,
      model: {
        uri: "/models/drone-station.glb", // 确保有这个模型
        minimumPixelSize: 32,
        maximumScale: 20,
      },
      label: {
        text: "无人机基站",
        font: "14px sans-serif",
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 2,
        verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
        pixelOffset: new Cesium.Cartesian2(0, -10),
      },
    });
  
    droneStation.value = {
      entity: station,
      position: position,
    };
  };
  
  const clearStation = () => {
    if (droneStation.value?.entity && props.viewer) {
      props.viewer.entities.remove(droneStation.value.entity);
    }
    droneStation.value = null;
  };
  
  // 拖拽处理
  const startDrag = (e) => {
    if (e.target.closest(".panel-close")) return;
  
    isDragging.value = true;
    const rect = panelRef.value.getBoundingClientRect();
    dragOffset.value = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  
    document.addEventListener("mousemove", handleDrag);
    document.addEventListener("mouseup", stopDrag);
  };
  
  const handleDrag = (e) => {
    if (!isDragging.value) return;
  
    const x = e.clientX - dragOffset.value.x;
    const y = e.clientY - dragOffset.value.y;
  
    const maxX = window.innerWidth - panelRef.value.offsetWidth;
    const maxY = window.innerHeight - panelRef.value.offsetHeight;
  
    panelRef.value.style.left = `${Math.min(Math.max(0, x), maxX)}px`;
    panelRef.value.style.top = `${Math.min(Math.max(0, y), maxY)}px`;
  };
  
  const stopDrag = () => {
    isDragging.value = false;
    document.removeEventListener("mousemove", handleDrag);
    document.removeEventListener("mouseup", stopDrag);
  };
  
  // 点是否在多边形内
  const isPointInPolygon = (point, polygon) => {
    try {
      if (!point || !polygon || polygon.length < 3) {
        return false;
      }
  
      const cartoPoint = Cesium.Cartographic.fromCartesian(point);
      if (
        !cartoPoint ||
        !isFinite(cartoPoint.latitude) ||
        !isFinite(cartoPoint.longitude)
      ) {
        return false; 
      }
  
      const pointLon = Cesium.Math.toDegrees(cartoPoint.longitude);
      const pointLat = Cesium.Math.toDegrees(cartoPoint.latitude);
  
      if (!isFinite(pointLon) || !isFinite(pointLat)) {
        return false;
      }
  
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        try {
          const cartoI = Cesium.Cartographic.fromCartesian(polygon[i]);
          const cartoJ = Cesium.Cartographic.fromCartesian(polygon[j]);
  
          if (
            !cartoI ||
            !cartoJ ||
            !isFinite(cartoI.latitude) ||
            !isFinite(cartoI.longitude) ||
            !isFinite(cartoJ.latitude) ||
            !isFinite(cartoJ.longitude)
          ) {
            continue;
          }
  
          const lonI = Cesium.Math.toDegrees(cartoI.longitude);
          const latI = Cesium.Math.toDegrees(cartoI.latitude);
          const lonJ = Cesium.Math.toDegrees(cartoJ.longitude);
          const latJ = Cesium.Math.toDegrees(cartoJ.latitude);
  
          if (
            latI > pointLat !== latJ > pointLat &&
            pointLon < ((lonJ - lonI) * (pointLat - latI)) / (latJ - latI) + lonI
          ) {
            inside = !inside;
          }
        } catch (e) {
          console.warn("点位判断计算出错，跳过当前边");
          continue;
        }
      }
      return inside;
    } catch (error) {
      console.error("点位判断失败:", error);
      return false;
    }
  };
  
  // 文件处理
  const handleFileClick = () => {
    fileInput.value?.click();
  };
  
  // const handleGeoJsonUpload = async (event) => {
  //   const file = event.target.files[0];
  //   if (!file) {
  //     loadingText.value = '请选择 GeoJSON 文件';
  //     return;
  //   }
  
  //   isProcessing.value = true;
  //   loadingText.value = '正在解析 GeoJSON 文件...';
  
  //   try {
  //     const reader = new FileReader();
  //     reader.onload = async () => {
  //       try {
  //         const geojson = JSON.parse(reader.result);
  //         geoJsonFeatures.value = Array.isArray(geojson.features)
  //           ? geojson.features
  //           : [geojson];
  //         await loadGeoJsonToScene();
  //         loadingText.value = `GeoJSON 加载完成，共 ${geoJsonFeatures.value.length} 个面元素`;
  //       } catch (error) {
  //         console.error('GeoJSON 解析失败:', error);
  //         loadingText.value = 'GeoJSON 解析失败，请检查文件格式';
  //       } finally {
  //         isProcessing.value = false;
  //       }
  //     };
  //     reader.readAsText(file);
  //   } catch (error) {
  //     console.error('文件读取失败:', error);
  //     loadingText.value = '文件读取失败';
  //     isProcessing.value = false;
  //   }
  // };
  
  // 加载 GeoJSON 到场景
  
  // 修改文件上传处理函数
  const handleGeoJsonUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) {
      loadingText.value = "请选择 GeoJSON 文件";
      return;
    }
  
    isProcessing.value = true;
    loadingText.value = "正在解析 GeoJSON 文件...";
  
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const geojson = JSON.parse(reader.result);
          geoJsonFeatures.value = Array.isArray(geojson.features)
            ? geojson.features
            : [geojson];
  
          // 根据加载的区域特征自动推荐区域类型
          const recommendedType = analyzeAreaType(geoJsonFeatures.value);
          areaType.value = recommendedType;
  
          await loadGeoJsonToScene();
          loadingText.value = `GeoJSON 加载完成，共 ${geoJsonFeatures.value.length} 个区域`;
        } catch (error) {
          console.error("GeoJSON 解析失败:", error);
          loadingText.value = "GeoJSON 解析失败，请检查文件格式";
        } finally {
          isProcessing.value = false;
        }
      };
      reader.readAsText(file);
    } catch (error) {
      console.error("文件读取失败:", error);
      loadingText.value = "文件读取失败";
      isProcessing.value = false;
    }
  };
  
  // 分析区域类型
  const analyzeAreaType = (features) => {
    try {
      // 如果只有1-2个区域，且面积较大或形状复杂，推荐为步行可达区
      if (features.length <= 2) {
        const complexityThreshold = 20; // 多边形顶点数阈值
        const isComplex = features.some((feature) => {
          const coordinates = feature.geometry.coordinates[0];
          return coordinates.length > complexityThreshold;
        });
  
        if (isComplex) {
          return "walkable";
        }
      }
  
      // 默认为建筑物类型
      return "buildings";
    } catch (error) {
      console.warn("区域类型分析失败，使用默认类型:", error);
      return "buildings";
    }
  };
  
  const loadGeoJsonToScene = async () => {
    if (!props.viewer) return;
  
    try {
      // 清除现有实体
      clearExistingEntities();
  
      // 准备样式选项
      const styleOptions = {
        stroke: true,
        fill: true,
        strokeColor: Cesium.Color.ORANGE,
        fillColor: Cesium.Color.YELLOW.withAlpha(0.3),
        strokeWidth: 2,
        clampToGround: true,
      };
  
      // 将features转换为FeatureCollection
      const geoJsonData = {
        type: "FeatureCollection",
        features: geoJsonFeatures.value,
      };
  
      // 使用GeoJsonDataSource加载数据
      const dataSource = await Cesium.GeoJsonDataSource.load(
        geoJsonData,
        styleOptions,
      );
  
      // 处理每个实体
      const entities = dataSource.entities.values;
      for (const entity of entities) {
        if (entity.polygon) {
          // 设置多边形样式
          entity.polygon.material = new Cesium.ColorMaterialProperty(
            styleOptions.fillColor,
          );
          entity.polygon.outline = true;
          entity.polygon.outlineColor = styleOptions.strokeColor;
          entity.polygon.outlineWidth = styleOptions.strokeWidth;
  
          // 特别处理 MultiPolygon 的内部环
          if (entity.properties?.isMultiPolygon?.getValue()) {
            // 获取原始的 MultiPolygon 坐标数据
            const coordinates = entity.properties.coordinates?.getValue();
            if (coordinates) {
              try {
                const polygons = JSON.parse(coordinates);
                // 为每个多边形的内环创建新的实体
                polygons.forEach((polygon) => {
                  // 跳过外环(索引0)，处理所有内环
                  for (let i = 1; i < polygon.length; i++) {
                    const innerRing = polygon[i];
                    const positions = innerRing.map((coord) =>
                      Cesium.Cartesian3.fromDegrees(coord[0], coord[1]),
                    );
  
                    // 创建内环边界线
                    props.viewer.entities.add({
                      polyline: {
                        positions: [...positions, positions[0]], // 闭合环
                        width: styleOptions.strokeWidth,
                        material: new Cesium.ColorMaterialProperty(
                          Cesium.Color.ORANGE.withAlpha(0.8),
                        ),
                        clampToGround: true,
                      },
                      parent: entity, // 关联到父实体
                    });
                  }
                });
              } catch (e) {
                console.warn("处理多边形内环失败:", e);
              }
            }
          }
  
          // 如果实体有属性，添加标签
          if (entity.properties) {
            addEntityLabel(entity);
          }
        }
      }
  
      // 自定义处理 MultiPolygon 类型
      const processMultiPolygon = (feature) => {
        if (feature.geometry.type === "MultiPolygon") {
          feature.geometry.coordinates.forEach((polygonCoords) => {
            // 处理每个多边形的所有环（包括外环和内环）
            polygonCoords.forEach((ring, index) => {
              const positions = ring.map((coord) =>
                Cesium.Cartesian3.fromDegrees(coord[0], coord[1]),
              );
  
              // 创建边界线实体
              props.viewer.entities.add({
                polyline: {
                  positions: [...positions, positions[0]], // 闭合环
                  width: styleOptions.strokeWidth,
                  material: new Cesium.ColorMaterialProperty(
                    index === 0 // 外环使用橙色，内环使用稍亮的颜色
                      ? Cesium.Color.ORANGE
                      : Cesium.Color.fromCssColorString("#FFB74D"),
                  ),
                  clampToGround: true,
                },
              });
            });
          });
        }
      };
  
      // 处理所有 MultiPolygon 特征
      geoJsonFeatures.value.forEach((feature) => {
        if (feature.geometry?.type === "MultiPolygon") {
          processMultiPolygon(feature);
        }
      });
  
      // 添加到查看器
      await props.viewer.dataSources.add(dataSource);
      geoJsonEntities.value.push(dataSource);
  
      // 定位到数据范围
      props.viewer.zoomTo(dataSource);
    } catch (error) {
      console.error("加载GeoJSON数据失败:", error);
      throw error;
    }
  };
  
  // 清除现有实体
  const clearExistingEntities = () => {
    geoJsonEntities.value.forEach((entity) => {
      if (props.viewer.dataSources.contains(entity)) {
        props.viewer.dataSources.remove(entity);
      }
    });
    geoJsonEntities.value = [];
  };
  
  // 添加实体标签
  const addEntityLabel = (entity) => {
    try {
      // 查找合适的标签属性
      const labelProperty = findLabelProperty(entity.properties);
      if (labelProperty) {
        entity.label = new Cesium.LabelGraphics({
          text: labelProperty.toString(),
          font: "14px sans-serif",
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 2,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
          pixelOffset: new Cesium.Cartesian2(0, -10),
          showBackground: true,
          backgroundColor: new Cesium.Color(0.165, 0.165, 0.165, 0.7),
          backgroundPadding: new Cesium.Cartesian2(7, 5),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        });
      }
    } catch (e) {
      console.warn("添加实体标签失败:", e);
    }
  };
  
  // 查找标签属性
  const findLabelProperty = (properties) => {
    if (!properties) return null;
  
    const labelProperties = ["name", "名称", "title", "标题"];
    const propertyNames = properties.propertyNames || [];
  
    for (const name of propertyNames) {
      if (labelProperties.includes(name.toLowerCase())) {
        return properties[name].getValue();
      }
    }
    return null;
  };
  
  // 路径规划相关
  const calculateRoute = async (features) => {
    try {
      if (areaType.value === "buildings") {
        return await calculateBuildingsRoute(features);
      } else {
        return await calculateWalkableRoute(features);
      }
    } catch (error) {
      console.error("路径计算失败:", error);
      throw error;
    }
  };
  
  // 校园建筑物类型路径规划
  const calculateBuildingsRoute = async (features) => {
    try {
      console.log("开始路径规划，输入数据:", features);
  
      // 1. 计算矩形扫视区域覆盖所需的参数
      const calculateCoverageParams = (minLat, maxLat, minLon, maxLon) => {
        const metersPerDegree = 111319.9; // 赤道上每度对应的米数
        const centerLat = (minLat + maxLat) / 2;
        const latCorrectionFactor = Math.cos(Cesium.Math.toRadians(centerLat));
  
        // 转换扫视区域为经纬度增量
        const deltaLat = scanLength.value / metersPerDegree;
        const deltaLon =
          scanWidth.value / (metersPerDegree * latCorrectionFactor);
  
        // 计算需要的行数和列数
        const areaWidth =
          (maxLon - minLon) * metersPerDegree * latCorrectionFactor;
        const areaHeight = (maxLat - minLat) * metersPerDegree;
  
        // 计算重叠率（保证20%的重叠）
        const overlapFactor = 0.8;
        const effectiveWidth = scanWidth.value * overlapFactor;
        const effectiveLength = scanLength.value * overlapFactor;
  
        const rows = Math.ceil(areaHeight / effectiveLength);
        const cols = Math.ceil(areaWidth / effectiveWidth);
  
        return {
          deltaLat,
          deltaLon,
          rows,
          cols,
          effectiveWidth,
          effectiveLength,
        };
      };
  
      // 2. 生成覆盖路径点
      const generateCoveragePath = (polygon, bounds, coverageParams) => {
        const { minLat, maxLat, minLon, maxLon } = bounds;
        const { deltaLat, deltaLon, rows, cols } = coverageParams;
  
        const path = [];
        let isReverse = false;
  
        // 选择较小的维度作为主扫描方向
        const scanVertically = rows < cols;
  
        if (scanVertically) {
          // 垂直扫描模式
          for (let j = 0; j <= cols; j++) {
            const lon = minLon + j * deltaLon * 0.8; // 0.8为重叠系数
            const columnPoints = [];
  
            for (let i = 0; i <= rows; i++) {
              const lat = minLat + i * deltaLat * 0.8;
  
              // 验证点是否在多边形内
              const point = Cesium.Cartesian3.fromDegrees(
                lon,
                lat,
                flightHeight.value,
              );
              if (isPointInPolygon(point, polygon)) {
                columnPoints.push(point);
              }
            }
  
            if (isReverse) {
              columnPoints.reverse();
            }
  
            path.push(...columnPoints);
            isReverse = !isReverse;
          }
        } else {
          // 水平扫描模式
          for (let i = 0; i <= rows; i++) {
            const lat = minLat + i * deltaLat * 0.8;
            const rowPoints = [];
  
            for (let j = 0; j <= cols; j++) {
              const lon = minLon + j * deltaLon * 0.8;
  
              // 验证点是否在多边形内
              const point = Cesium.Cartesian3.fromDegrees(
                lon,
                lat,
                flightHeight.value,
              );
              if (isPointInPolygon(point, polygon)) {
                rowPoints.push(point);
              }
            }
  
            if (isReverse) {
              rowPoints.reverse();
            }
  
            path.push(...rowPoints);
            isReverse = !isReverse;
          }
        }
  
        return path;
      };
  
      // 3. 处理每个多边形
      const allRoutes = [];
  
      for (const feature of features) {
        try {
          const coords = feature.geometry.coordinates[0];
  
          // 构建多边形顶点
          const polygon = coords.map((coord) => {
            if (!Array.isArray(coord) || coord.length < 2) {
              throw new Error("无效的坐标数据");
            }
            return Cesium.Cartesian3.fromDegrees(
              coord[0],
              coord[1],
              flightHeight.value,
            );
          });
  
          // 计算边界
          const lats = coords.map((coord) => coord[1]);
          const lons = coords.map((coord) => coord[0]);
          const bounds = {
            minLat: Math.min(...lats),
            maxLat: Math.max(...lats),
            minLon: Math.min(...lons),
            maxLon: Math.max(...lons),
          };
  
          // 计算覆盖参数
          const coverageParams = calculateCoverageParams(
            bounds.minLat,
            bounds.maxLat,
            bounds.minLon,
            bounds.maxLon,
          );
  
          // 生成覆盖路径
          const path = generateCoveragePath(polygon, bounds, coverageParams);
  
          if (path.length > 0) {
            allRoutes.push(path);
          }
        } catch (error) {
          console.error("处理多边形失败:", error);
          continue;
        }
      }
  
      if (allRoutes.length === 0) {
        throw new Error("未能生成有效路径");
      }
  
      // 4. 连接多个多边形的路径
      const finalRoute = [];
      let currentRoute = allRoutes[0];
      const remainingRoutes = new Set(allRoutes.slice(1));
  
      finalRoute.push(...currentRoute);
  
      while (remainingRoutes.size > 0) {
        const lastPoint = finalRoute[finalRoute.length - 1];
        let minDistance = Infinity;
        let nextRoute = null;
        let shouldReverse = false;
  
        for (const route of remainingRoutes) {
          const startDist = Cesium.Cartesian3.distance(lastPoint, route[0]);
          const endDist = Cesium.Cartesian3.distance(
            lastPoint,
            route[route.length - 1],
          );
  
          if (startDist < minDistance) {
            minDistance = startDist;
            nextRoute = route;
            shouldReverse = false;
          }
          if (endDist < minDistance) {
            minDistance = endDist;
            nextRoute = route;
            shouldReverse = true;
          }
        }
  
        if (nextRoute) {
          if (shouldReverse) {
            finalRoute.push(...nextRoute.reverse());
          } else {
            finalRoute.push(...nextRoute);
          }
          remainingRoutes.delete(nextRoute);
        }
      }
  
      // 5. 添加返回起点的路径
      if (finalRoute.length > 0) {
        finalRoute.push(finalRoute[0]);
      }
  
      console.log("生成的路径点数:", finalRoute.length);
      return finalRoute;
    } catch (error) {
      console.error("路径计算失败:", error);
      throw error;
    }
  };
  
  // 步行可达区的路径规划（新增算法）
  const calculateWalkableRoute = async (features) => {
    try {
      // 0. 验证输入数据是否为 MultiPolygon
      const validFeatures = features.filter(
        (feature) => feature.geometry?.type === "MultiPolygon",
      );
  
      if (validFeatures.length === 0) {
        throw new Error("没有找到有效的 MultiPolygon 数据");
      }
  
      console.log("开始处理多孔洞多边形路径规划，特征数:", validFeatures.length);
  
      // 1. 计算扫描参数，考虑重叠
      const calculateScanParameters = (centerLat) => {
        const metersPerDegree = 111319.9;
        const latCorrectionFactor = Math.cos(Cesium.Math.toRadians(centerLat));
  
        // 增加重叠率以确保完整覆盖
        const overlapFactor = 0.7; // 30%重叠以确保更好的覆盖
        return {
          latSpacing: (scanLength.value * overlapFactor) / metersPerDegree,
          lonSpacing:
            (scanWidth.value * overlapFactor) /
            (metersPerDegree * latCorrectionFactor),
        };
      };
  
      // 2. 判断点是否在有效区域内（在外环内且不在任何内环内）
      const isPointInValidArea = (point, outerRing, innerRings) => {
        // 首先检查点是否在外环内
        if (!isPointInPolygon(point, outerRing)) {
          return false;
        }
  
        // 然后检查点是否在任何内环内
        for (const innerRing of innerRings) {
          if (isPointInPolygon(point, innerRing)) {
            return false; // 如果在任何内环内，则点无效
          }
        }
  
        return true; // 在外环内且不在任何内环内
      };
  
      // 3. 为多孔洞多边形生成优化的扫描路径
      const generateOptimizedPath = (outerRing, innerRings, bounds) => {
        const { minLat, maxLat, minLon, maxLon } = bounds;
        const { latSpacing, lonSpacing } = calculateScanParameters(
          (minLat + maxLat) / 2,
        );
  
        // 计算最佳扫描方向
        const areaWidth = maxLon - minLon;
        const areaHeight = maxLat - minLat;
        const scanVertically = areaWidth > areaHeight;
  
        // 存储所有有效路径段
        const pathSegments = [];
        let currentSegment = [];
  
        const processValidPoint = (point, isLastInLine) => {
          if (isPointInValidArea(point, outerRing, innerRings)) {
            currentSegment.push(point);
          } else if (currentSegment.length > 0) {
            // 当遇到无效点且当前段不为空时，保存当前段
            if (currentSegment.length > 1) {
              pathSegments.push([...currentSegment]);
            }
            currentSegment = [];
          }
  
          // 处理行/列结束
          if (isLastInLine && currentSegment.length > 1) {
            pathSegments.push([...currentSegment]);
            currentSegment = [];
          }
        };
  
        // 根据最佳方向生成扫描路径
        if (scanVertically) {
          let isReverse = false;
          for (let lon = minLon; lon <= maxLon; lon += lonSpacing) {
            const columnPoints = [];
            for (let lat = minLat; lat <= maxLat; lat += latSpacing) {
              const point = Cesium.Cartesian3.fromDegrees(
                lon,
                lat,
                flightHeight.value,
              );
              processValidPoint(point, lat + latSpacing > maxLat);
            }
            if (isReverse && currentSegment.length > 0) {
              currentSegment.reverse();
            }
            isReverse = !isReverse;
          }
        } else {
          let isReverse = false;
          for (let lat = minLat; lat <= maxLat; lat += latSpacing) {
            const rowPoints = [];
            for (let lon = minLon; lon <= maxLon; lon += lonSpacing) {
              const point = Cesium.Cartesian3.fromDegrees(
                lon,
                lat,
                flightHeight.value,
              );
              processValidPoint(point, lon + lonSpacing > maxLon);
            }
            if (isReverse && currentSegment.length > 0) {
              currentSegment.reverse();
            }
            isReverse = !isReverse;
          }
        }
  
        // 优化路径段的连接顺序
        return optimizePathSegments(pathSegments);
      };
  
      // 4. 优化路径段的连接顺序
      const optimizePathSegments = (segments) => {
        if (segments.length === 0) return [];
  
        const optimizedPath = [...segments[0]];
        const remainingSegments = segments.slice(1);
  
        while (remainingSegments.length > 0) {
          const lastPoint = optimizedPath[optimizedPath.length - 1];
          let bestSegmentIndex = 0;
          let bestDistance = Infinity;
          let shouldReverse = false;
  
          // 找到最近的段
          remainingSegments.forEach((segment, index) => {
            const startDistance = Cesium.Cartesian3.distance(
              lastPoint,
              segment[0],
            );
            const endDistance = Cesium.Cartesian3.distance(
              lastPoint,
              segment[segment.length - 1],
            );
  
            if (startDistance < bestDistance) {
              bestDistance = startDistance;
              bestSegmentIndex = index;
              shouldReverse = false;
            }
            if (endDistance < bestDistance) {
              bestDistance = endDistance;
              bestSegmentIndex = index;
              shouldReverse = true;
            }
          });
  
          // 添加过渡点（略微升高）
          const nextSegment = remainingSegments[bestSegmentIndex];
          const transitionPoint = Cesium.Cartesian3.fromDegrees(
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(lastPoint).longitude,
            ),
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(lastPoint).latitude,
            ),
            flightHeight.value * 1.2,
          );
          optimizedPath.push(transitionPoint);
  
          // 添加最近的段
          const segmentToAdd = shouldReverse
            ? [...nextSegment].reverse()
            : [...nextSegment];
          optimizedPath.push(...segmentToAdd);
  
          remainingSegments.splice(bestSegmentIndex, 1);
        }
  
        return optimizedPath;
      };
  
      // 5. 处理每个 MultiPolygon
      const allRoutes = [];
  
      for (const feature of validFeatures) {
        try {
          for (const polygonCoords of feature.geometry.coordinates) {
            // 构建外环和内环
            const outerRing = polygonCoords[0].map((coord) =>
              Cesium.Cartesian3.fromDegrees(
                coord[0],
                coord[1],
                flightHeight.value,
              ),
            );
  
            const innerRings = polygonCoords
              .slice(1)
              .map((ring) =>
                ring.map((coord) =>
                  Cesium.Cartesian3.fromDegrees(
                    coord[0],
                    coord[1],
                    flightHeight.value,
                  ),
                ),
              );
  
            // 计算边界
            const coords = polygonCoords[0];
            const lats = coords.map((coord) => coord[1]);
            const lons = coords.map((coord) => coord[0]);
            const bounds = {
              minLat: Math.min(...lats),
              maxLat: Math.max(...lats),
              minLon: Math.min(...lons),
              maxLon: Math.max(...lons),
            };
  
            // 生成优化的扫描路径
            const path = generateOptimizedPath(outerRing, innerRings, bounds);
            if (path.length > 0) {
              allRoutes.push(path);
            }
          }
        } catch (error) {
          console.error("处理多孔洞多边形失败:", error);
          continue;
        }
      }
  
      // 6. 连接所有路径并返回
      if (allRoutes.length === 0) {
        throw new Error("未能生成有效的扫描路径");
      }
  
      const finalRoute = [];
      finalRoute.push(...allRoutes[0]);
  
      // 优化连接多个多边形的路径
      for (let i = 1; i < allRoutes.length; i++) {
        const lastPoint = finalRoute[finalRoute.length - 1];
        const nextRoute = allRoutes[i];
  
        // 添加升高的过渡点
        const transitionPoint = Cesium.Cartesian3.fromDegrees(
          Cesium.Math.toDegrees(
            Cesium.Cartographic.fromCartesian(lastPoint).longitude,
          ),
          Cesium.Math.toDegrees(
            Cesium.Cartographic.fromCartesian(lastPoint).latitude,
          ),
          flightHeight.value * 1.5,
        );
        finalRoute.push(transitionPoint);
        finalRoute.push(...nextRoute);
      }
  
      // 添加返回起点的路径
      if (finalRoute.length > 0) {
        const startPoint = finalRoute[0];
        const lastPoint = finalRoute[finalRoute.length - 1];
  
        // 添加升高的返回路径
        finalRoute.push(
          Cesium.Cartesian3.fromDegrees(
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(lastPoint).longitude,
            ),
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(lastPoint).latitude,
            ),
            flightHeight.value * 1.5,
          ),
          Cesium.Cartesian3.fromDegrees(
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(startPoint).longitude,
            ),
            Cesium.Math.toDegrees(
              Cesium.Cartographic.fromCartesian(startPoint).latitude,
            ),
            flightHeight.value * 1.5,
          ),
          startPoint,
        );
      }
  
      return finalRoute;
    } catch (error) {
      console.error("多孔洞多边形路径规划失败:", error);
      throw error;
    }
  };
  
  // const planRoute = async () => {
  //   if (!geoJsonFeatures.value.length) {
  //     loadingText.value = '请先上传 GeoJSON 文件';
  //     return;
  //   }
  
  //   isProcessing.value = true;
  //   loadingText.value = '正在规划路径...';
  
  //   try {
  //     // 清除现有路径
  //     routeEntities.value.forEach(entity => {
  //       if (props.viewer.entities.contains(entity)) {
  //         props.viewer.entities.remove(entity);
  //       }
  //     });
  //     routeEntities.value = [];
  
  //     const features = geoJsonFeatures.value.filter(
  //       feature => feature.geometry?.type === 'Polygon'
  //     );
  //     if (!features.length) {
  //       throw new Error('无有效的 Polygon 面元素');
  //     }
  
  //     // 计算路径
  //     const calculatedRoute = await calculateRoute(features);
  //     routePositions.value = calculatedRoute;
  
  //     if (calculatedRoute.length > 1) {
  //       // 计算路径长度
  //       routeLength.value = calculateRouteLength(calculatedRoute);
  
  //       // 创建路径实体
  //       const pathEntity = props.viewer.entities.add({
  //         polyline: {
  //           positions: calculatedRoute,
  //           width: 3,
  //           material: new Cesium.PolylineDashMaterialProperty({
  //             color: Cesium.Color.LIME.withAlpha(0.8),
  //             dashLength: 16.0,
  //             dashPattern: parseInt('1111111100000000', 2)
  //           }),
  //           clampToGround: false
  //         }
  //       });
  //       routeEntities.value.push(pathEntity);
  
  //       // 添加起点和终点标记
  //       const startPoint = props.viewer.entities.add({
  //         position: calculatedRoute[0],
  //         point: {
  //           pixelSize: 10,
  //           color: Cesium.Color.BLUE,
  //           outlineColor: Cesium.Color.WHITE,
  //           outlineWidth: 2
  //         },
  //         label: {
  //           text: '起点',
  //           font: '14px sans-serif',
  //           fillColor: Cesium.Color.WHITE,
  //           style: Cesium.LabelStyle.FILL_AND_OUTLINE,
  //           outlineWidth: 2,
  //           verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
  //           pixelOffset: new Cesium.Cartesian2(0, -10)
  //         }
  //       });
  //       routeEntities.value.push(startPoint);
  
  //       // 更新状态
  //       loadingText.value = `路径规划完成，共 ${calculatedRoute.length} 个路径点`;
  
  //       // 调整视角
  //       setTimeout(() => {
  //         props.viewer.zoomTo(pathEntity, {
  //           offset: new Cesium.HeadingPitchRange(0, -Math.PI/4, 0)
  //         });
  //       }, 100);
  
  //     } else {
  //       throw new Error('未生成有效路径点');
  //     }
  //   } catch (error) {
  //     console.error('路径规划失败:', error);
  //     loadingText.value = error.message || '路径规划失败';
  //     routePositions.value = [];
  //   } finally {
  //     isProcessing.value = false;
  //   }
  // };
  
  // 动画控制
  
  // 修改 planRoute 函数，添加扫视区域的可视化
  const planRoute = async () => {
    if (!geoJsonFeatures.value.length) {
      loadingText.value = "请先上传 GeoJSON 文件";
      return;
    }
  
    isProcessing.value = true;
    loadingText.value = "正在规划路径...";
  
    try {
      // 清除现有路径和实体
      clearRouteEntities();
  
      const features = geoJsonFeatures.value.filter((feature) => {
        const geometryType = feature.geometry?.type;
        return geometryType === "Polygon" || geometryType === "MultiPolygon";
      });
  
      // const features = geoJsonFeatures.value.filter(
      //   feature => feature.geometry?.type === 'Polygon'
      // );
      if (!features.length) {
        throw new Error("无有效的 Polygon 面元素");
      }
  
      // 计算路径
      const calculatedRoute = await calculateRoute(features);
      console.log("计算得到的路径点数:", calculatedRoute.length);
  
      if (calculatedRoute && calculatedRoute.length > 1) {
        // 保存路径点
        routePositions.value = calculatedRoute;
  
        // 计算路径长度
        routeLength.value = calculateRouteLength(calculatedRoute);
  
        try {
          // 1. 验证并过滤无效的路径点
          const validPositions = calculatedRoute.filter(
            (pos) =>
              pos &&
              Cesium.defined(pos) &&
              pos instanceof Cesium.Cartesian3 &&
              isFinite(pos.x) &&
              isFinite(pos.y) &&
              isFinite(pos.z),
          );
  
          if (validPositions.length < 2) {
            throw new Error("有效路径点不足");
          }
  
          // 2. 添加主路径线
          const pathEntity = props.viewer.entities.add({
            polyline: {
              positions: validPositions,
              width: 2,
              material: new Cesium.PolylineGlowMaterialProperty({
                color: Cesium.Color.CYAN.withAlpha(0.8),
                glowPower: 0.25,
              }),
              clampToGround: false,
            },
          });
          routeEntities.value.push(pathEntity);
  
          // 3. 添加起点
          const startPoint = props.viewer.entities.add({
            position: validPositions[0],
            point: {
              pixelSize: 12,
              color: Cesium.Color.BLUE,
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              heightReference: Cesium.HeightReference.NONE,
            },
            label: {
              text: "起点",
              font: "14px sans-serif",
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              pixelOffset: new Cesium.Cartesian2(0, -10),
              heightReference: Cesium.HeightReference.NONE,
            },
          });
          routeEntities.value.push(startPoint);
  
          // 4. 添加终点
          const endPoint = props.viewer.entities.add({
            position: validPositions[validPositions.length - 1],
            point: {
              pixelSize: 12,
              color: Cesium.Color.RED,
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              heightReference: Cesium.HeightReference.NONE,
            },
            label: {
              text: "终点",
              font: "14px sans-serif",
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              pixelOffset: new Cesium.Cartesian2(0, -10),
              heightReference: Cesium.HeightReference.NONE,
            },
          });
          routeEntities.value.push(endPoint);
  
          // 5. 可视化扫视区域（每隔一定距离添加一个指示器）
          const interval = Math.max(1, Math.floor(validPositions.length / 20));
          for (let i = 0; i < validPositions.length - 1; i += interval) {
            try {
              const currentPos = validPositions[i];
              const nextPos = validPositions[i + 1];
  
              if (!currentPos || !nextPos) continue;
  
              // 计算当前段的方向
              const direction = Cesium.Cartesian3.subtract(
                nextPos,
                currentPos,
                new Cesium.Cartesian3(),
              );
  
              // 仅在方向向量有效时添加可视化
              if (Cesium.Cartesian3.magnitude(direction) > 0) {
                const normalizedDir = Cesium.Cartesian3.normalize(
                  direction,
                  new Cesium.Cartesian3(),
                );
  
                // 添加方向指示器
                const directionEntity = props.viewer.entities.add({
                  position: currentPos,
                  polyline: {
                    positions: [
                      currentPos,
                      Cesium.Cartesian3.add(
                        currentPos,
                        Cesium.Cartesian3.multiplyByScalar(
                          normalizedDir,
                          10, // 指示器长度
                          new Cesium.Cartesian3(),
                        ),
                        new Cesium.Cartesian3(),
                      ),
                    ],
                    width: 2,
                    material: Cesium.Color.YELLOW.withAlpha(0.5),
                    clampToGround: false,
                  },
                });
                routeEntities.value.push(directionEntity);
              }
            } catch (error) {
              console.warn("跳过无效扫视区域可视化点:", error);
              continue;
            }
          }
  
          loadingText.value = `路径规划完成，共 ${validPositions.length} 个航点`;
        } catch (error) {
          console.error("创建路径可视化失败:", error);
          throw new Error("路径可视化失败");
        }
      } else {
        throw new Error("生成的路径点无效");
      }
    } catch (error) {
      console.error("路径规划失败:", error);
      loadingText.value = error.message || "路径规划失败";
      routePositions.value = [];
    } finally {
      isProcessing.value = false;
    }
  };
  
  // 辅助函数：清除路径实体
  const clearRouteEntities = () => {
    routeEntities.value.forEach((entity) => {
      if (props.viewer.entities.contains(entity)) {
        props.viewer.entities.remove(entity);
      }
    });
    routeEntities.value = [];
  };
  
  // 导出路径为JSON文件
  const exportRoute = () => {
    try {
      if (!routePositions.value || routePositions.value.length === 0) {
        loadingText.value = "没有可导出的路径数据";
        return;
      }
  
      // 转换路径点为经纬度格式
      const routeData = {
        type: "FeatureCollection",
        properties: {
          createdBy: "Nereusli",
          createdAt: new Date().toISOString(),
          routeInfo: {
            totalPoints: routePositions.value.length,
            totalDistance: routeLength.value,
            flightHeight: flightHeight.value,
            scanWidth: scanWidth.value,
            scanLength: scanLength.value,
          },
        },
        features: [
          {
            type: "Feature",
            geometry: {
              type: "LineString",
              coordinates: routePositions.value.map((position) => {
                const cartographic = Cesium.Cartographic.fromCartesian(position);
                return [
                  Cesium.Math.toDegrees(cartographic.longitude),
                  Cesium.Math.toDegrees(cartographic.latitude),
                  cartographic.height,
                ];
              }),
            },
            properties: {
              name: "DroneRoute",
              timestamp: new Date().toISOString(),
            },
          },
        ],
      };
  
      // 创建Blob对象
      const blob = new Blob([JSON.stringify(routeData, null, 2)], {
        type: "application/json",
      });
  
      // 创建下载链接
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
  
      // 生成文件名
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      link.download = `drone-route-${timestamp}.json`;
  
      // 触发下载
      document.body.appendChild(link);
      link.click();
  
      // 清理
      URL.revokeObjectURL(url);
      document.body.removeChild(link);
  
      loadingText.value = "路径导出成功";
    } catch (error) {
      console.error("导出路径失败:", error);
      loadingText.value = "导出路径失败";
    }
  };
  
  const toggleAnimation = () => {
    if (animationRunning.value) {
      stopAnimation();
    } else {
      startAnimation();
    }
  };
  
  const startAnimation = () => {
    if (!routePositions.value.length) return;
  
    if (!droneEntity.value) {
      droneEntity.value = props.viewer.entities.add({
        position: routePositions.value[0],
        model: {
          uri: "/models/drone.glb",
          minimumPixelSize: 32,
          maximumScale: 20,
          heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND,
        },
        path: {
          resolution: 1,
          material: new Cesium.PolylineGlowMaterialProperty({
            glowPower: 0.1,
            color: Cesium.Color.YELLOW,
          }),
          width: 2,
          show: true,
        },
        orientation: new Cesium.VelocityOrientationProperty(
          new Cesium.SampledPositionProperty(),
        ),
      });
    }
  
    const positionProperty = new Cesium.SampledPositionProperty();
    const startTime = Cesium.JulianDate.now();
  
    routePositions.value.forEach((pos, index) => {
      const time = Cesium.JulianDate.addSeconds(
        startTime,
        index * (1 / animationSpeed.value),
        new Cesium.JulianDate(),
      );
      positionProperty.addSample(time, pos);
    });
  
    droneEntity.value.position = positionProperty;
  
    props.viewer.clock.startTime = startTime;
    props.viewer.clock.currentTime = startTime;
    props.viewer.clock.stopTime = Cesium.JulianDate.addSeconds(
      startTime,
      routePositions.value.length * (1 / animationSpeed.value),
      new Cesium.JulianDate(),
    );
    props.viewer.clock.multiplier = animationSpeed.value;
    props.viewer.clock.shouldAnimate = true;
    props.viewer.clock.onTick.addEventListener(updateProgress);
  
    props.viewer.trackedEntity = droneEntity.value;
  
    animationRunning.value = true;
  };
  
  const stopAnimation = () => {
    if (!animationRunning.value) return;
  
    if (props.viewer.clock) {
      props.viewer.clock.shouldAnimate = false;
      props.viewer.clock.onTick.removeEventListener(updateProgress);
    }
  
    if (props.viewer.trackedEntity === droneEntity.value) {
      props.viewer.trackedEntity = undefined;
    }
  
    animationRunning.value = false;
    animationProgress.value = 0;
  };
  
  const updateProgress = () => {
    if (!animationRunning.value || !droneEntity.value?.position) return;
  
    const current = props.viewer.clock.currentTime;
    const start = props.viewer.clock.startTime;
    const stop = props.viewer.clock.stopTime;
  
    const progress =
      (Cesium.JulianDate.secondsDifference(current, start) /
        Cesium.JulianDate.secondsDifference(stop, start)) *
      100;
  
    animationProgress.value = Math.min(Math.max(progress, 0), 100);
  
    if (progress >= 100) {
      stopAnimation();
    }
  };
  
  // 辅助函数
  const calculateRouteLength = (positions) => {
    let length = 0;
    for (let i = 1; i < positions.length; i++) {
      length += Cesium.Cartesian3.distance(positions[i - 1], positions[i]);
    }
    return length;
  };
  
  const formatDistance = (meters) => {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(2)} 千米`;
    }
    return `${Math.round(meters)} 米`;
  };
  
  const clearData = () => {
    clearStation();
    clearExistingEntities();
    stopAnimation();
  
    geoJsonEntities.value.forEach((entity) => {
      if (props.viewer.entities.contains(entity)) {
        props.viewer.entities.remove(entity);
      }
    });
    routeEntities.value.forEach((entity) => {
      if (props.viewer.entities.contains(entity)) {
        props.viewer.entities.remove(entity);
      }
    });
    if (droneEntity.value && props.viewer.entities.contains(droneEntity.value)) {
      props.viewer.entities.remove(droneEntity.value);
    }
  
    geoJsonFeatures.value = [];
    geoJsonEntities.value = [];
    routePositions.value = [];
    routeEntities.value = [];
    droneEntity.value = null;
    routeLength.value = 0;
    animationProgress.value = 0;
    loadingText.value = "数据已清除";
  };
  
  // 监听器
  watch(animationSpeed, (newSpeed) => {
    if (animationRunning.value && props.viewer.clock) {
      props.viewer.clock.multiplier = newSpeed;
    }
  });
  
  // 清理
  onBeforeUnmount(() => {
    document.removeEventListener("mousemove", handleDrag);
    document.removeEventListener("mouseup", stopDrag);
    stopAnimation();
    clearData();
    clearStation();
  });
  </script>
  
  <style scoped>
  .drone-patrol {
    position: absolute;
    top: 70px;
    right: 10px;
    width: 350px;
    max-width: 95vw;
    background: linear-gradient(
      135deg,
      rgba(30, 31, 48, 0.94),
      rgba(25, 26, 38, 0.92)
    );
    border-radius: 12px;
    box-shadow:
      0 8px 32px rgba(0, 0, 0, 0.3),
      0 0 0 1px rgba(255, 255, 255, 0.1);
    backdrop-filter: blur(10px);
    color: white;
    font-family: "PingFang SC", "Microsoft YaHei", sans-serif;
    z-index: 1000;
    transition: all 0.3s ease;
  }
  
  .panel-header {
    display: flex;
    align-items: center;
    padding: 15px;
    background: rgba(0, 0, 0, 0.2);
    border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px 12px 0 0;
    user-select: none;
  }
  
  .drag-indicator {
    font-size: 12px;
    color: rgba(255, 255, 255, 0.6);
    margin-right: 8px;
    letter-spacing: -2px;
    cursor: move;
  }
  
  .panel-title {
    flex: 1;
    font-size: 16px;
    font-weight: 600;
    text-align: center;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  
  .title-icon {
    margin-right: 8px;
    font-style: normal;
  }
  
  .panel-close {
    background: none;
    border: none;
    color: rgba(255, 255, 255, 0.7);
    font-size: 20px;
    cursor: pointer;
    padding: 0;
    transition: all 0.2s;
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
  }
  
  .panel-close:hover {
    color: #ff4d4f;
    background: rgba(255, 77, 79, 0.1);
  }
  
  .panel-content {
    padding: 15px;
    overflow-y: auto;
    max-height: calc(80vh - 60px);
  }
  
  .section-panel {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 12px;
    transition: all 0.3s ease;
  }
  
  .section-panel:hover {
    background: rgba(0, 0, 0, 0.25);
  }
  
  .section-title {
    display: flex;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
    color: #7cffcb;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(124, 255, 203, 0.2);
  }
  
  .section-icon {
    margin-right: 8px;
    font-style: normal;
  }
  
  .upload-container {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  
  .upload-btn {
    width: 100%;
    padding: 12px;
    background: rgba(124, 255, 203, 0.2);
    border: 1px solid rgba(124, 255, 203, 0.3);
    border-radius: 6px;
    color: white;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.3s;
  }
  
  .upload-btn:hover {
    background: rgba(124, 255, 203, 0.3);
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
  }
  
  .upload-btn.has-file {
    background: rgba(24, 144, 255, 0.2);
    border-color: rgba(24, 144, 255, 0.3);
  }
  
  .upload-btn.has-file:hover {
    background: rgba(24, 144, 255, 0.3);
    box-shadow: 0 2px 8px rgba(24, 144, 255, 0.2);
  }
  
  .parameter-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  
  .parameter-item {
    display: flex;
    align-items: center;
  }
  
  .parameter-item label {
    flex: 0 0 80px;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.8);
  }
  
  .slider-container {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  
  .slider-container input[type="range"] {
    flex: 1;
    height: 4px;
    -webkit-appearance: none;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    transition: all 0.3s;
  }
  
  .slider-container input[type="range"]:hover {
    background: rgba(255, 255, 255, 0.3);
  }
  
  .slider-container input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #7cffcb;
    cursor: pointer;
    border: 2px solid rgba(255, 255, 255, 0.8);
    box-shadow: 0 0 5px rgba(0, 0, 0, 0.3);
    transition: all 0.3s;
  }
  
  .slider-container input[type="range"]::-webkit-slider-thumb:hover {
    transform: scale(1.2);
  }
  
  .value-label {
    min-width: 50px;
    text-align: right;
    font-size: 13px;
    color: #7cffcb;
  }
  
  .control-buttons {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  
  .control-btn {
    width: 100%;
    padding: 10px;
    border: none;
    border-radius: 6px;
    color: white;
    cursor: pointer;
    font-size: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    transition: all 0.3s;
    background: rgba(124, 255, 203, 0.2);
  }
  
  .control-btn:hover:not(:disabled) {
    background: rgba(124, 255, 203, 0.3);
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
  }
  
  .control-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }
  
  .control-btn.animate-btn {
    background: rgba(24, 144, 255, 0.2);
  }
  
  .control-btn.animate-btn:hover:not(:disabled) {
    background: rgba(24, 144, 255, 0.3);
    box-shadow: 0 2px 8px rgba(24, 144, 255, 0.2);
  }
  
  .control-btn.animate-btn.active {
    background: rgba(82, 196, 26, 0.3);
  }
  
  .control-btn.clear-btn {
    background: rgba(255, 77, 79, 0.2);
  }
  
  .control-btn.clear-btn:hover:not(:disabled) {
    background: rgba(255, 77, 79, 0.3);
    box-shadow: 0 2px 8px rgba(255, 77, 79, 0.2);
  }
  
  .status-info {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  
  .info-row {
    display: flex;
    align-items: center;
    font-size: 13px;
  }
  
  .info-label {
    flex: 0 0 80px;
    color: rgba(255, 255, 255, 0.7);
  }
  
  .info-value {
    color: #7cffcb;
  }
  
  .progress-container {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .progress-bar {
    flex: 1;
    height: 4px;
    background: rgba(255, 255, 255, 0.2);
    border-radius: 2px;
    overflow: hidden;
  }
  
  .progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #7cffcb, #52c41a);
    transition: width 0.3s ease;
  }
  
  .progress-value {
    min-width: 40px;
    text-align: right;
    color: #7cffcb;
  }
  
  .file-info {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: rgba(124, 255, 203, 0.1);
    border-radius: 4px;
    font-size: 13px;
    color: #7cffcb;
    animation: fadeIn 0.3s ease;
  }
  
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(-5px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }
  
  /* 滚动条样式 */
  .panel-content::-webkit-scrollbar {
    width: 6px;
  }
  
  .panel-content::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.1);
    border-radius: 3px;
  }
  
  .panel-content::-webkit-scrollbar-thumb {
    background: rgba(124, 255, 203, 0.3);
    border-radius: 3px;
  }
  
  .panel-content::-webkit-scrollbar-thumb:hover {
    background: rgba(124, 255, 203, 0.5);
  }
  /* 修改区域类型选择的样式，保持与其他section-panel一致 */
  .area-type-selection {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 12px;
    transition: all 0.3s ease;
  }
  
  .area-type-selection:hover {
    background: rgba(0, 0, 0, 0.25);
  }
  
  .area-type-selection label {
    display: flex;
    align-items: center;
    font-size: 14px;
    font-weight: 600;
    color: #7cffcb;
    margin-bottom: 12px;
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(124, 255, 203, 0.2);
  }
  
  .select-container {
    position: relative;
    margin-bottom: 12px;
  }
  
  .select-container select {
    width: 100%;
    padding: 10px 12px;
    background: rgba(124, 255, 203, 0.1);
    border: 1px solid rgba(124, 255, 203, 0.3);
    border-radius: 6px;
    color: rgb(255, 255, 255);
    font-size: 13px;
    appearance: none;
    cursor: pointer;
    transition: all 0.3s;
  }
  
  .select-container select:hover:not(:disabled) {
    background: rgba(124, 255, 203, 0.2);
    transform: translateY(-1px);
    box-shadow: 0 2px 8px rgba(124, 255, 203, 0.2);
  }
  
  .select-container select:disabled {
    opacity: 0.5;
    cursor: not-allowed;
    transform: none;
  }
  
  .select-container .select-icon {
    position: absolute;
    right: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: rgba(124, 255, 203, 0.8);
    pointer-events: none;
    font-size: 12px;
    transition: transform 0.3s;
  }
  
  .select-container:hover .select-icon {
    transform: translateY(-50%) scale(1.1);
  }
  
  .select-container select option {
    background-color: rgba(30, 31, 48, 0.95); /* 与面板背景色一致 */
    color: white;
    padding: 8px 12px;
    font-size: 13px;
  }
  
  .type-description {
    padding: 8px 12px;
    background: rgba(124, 255, 203, 0.1);
    border-radius: 4px;
    font-size: 13px;
    color: rgba(255, 255, 255, 0.8);
    line-height: 1.4;
    transition: all 0.3s ease;
  }
  
  .type-description:hover {
    background: rgba(124, 255, 203, 0.15);
  }
  </style>
  

         <!-- 添加校园安全巡航组件 -->
         <DronePatrol
         v-if="toolStates.showDronePatrol"
         :viewer="viewerRef"
         @close="toolStates.showDronePatrol = false"
       />

<!-- 添加校园安全巡航 -->
        <div class="tool-item">
          <span>🛸 安全巡航</span>
          <label class="switch">
            <input
              type="checkbox"
              v-model="toolStates.showDronePatrol"
              @change="emitToolChange('showDronePatrol')"
            />
            <span class="slider"></span>
          </label>
        </div>

        //导入校园安全巡航组件
import DronePatrol from '@/views/demo/Cesium/components/analysis/DronePatrol.vue'

<!-- 添加校园安全巡航组件 -->
        <DronePatrol v-if="toolStates.showDronePatrol" :viewer="viewerRef"
          @close="toolStates.showDronePatrol = false" />