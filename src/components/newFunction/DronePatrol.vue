<template>
    <div
      v-if="isDialogVisible"
      class="drone-dialog"
      :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
      @mousedown="startDrag"
    >
      <div class="dialog-header">
        <span>农机巡航</span>
        <button class="close-btn" @click="closeDialog">×</button>
      </div>
      <div class="dialog-content">
        <div class="input-group">
          <label>上传 GeoJSON 文件:</label>
          <input type="file" accept=".geojson" @change="handleGeoJsonUpload" />
        </div>
        <div class="input-group">
          <label>农机扫视范围 (米):</label>
          <input type="number" v-model.number="scanRange" min="1" placeholder="默认 5 米" />
        </div>
        <button @click="planRoute" class="action-btn" :disabled="!geoJsonFeatures.length">规划路径</button>
        <button @click="startAnimation" class="calculate-btn" :disabled="!routePositions.length">执行动画</button>
        <button @click="clearData" class="clear-btn">清除数据</button>
        <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
      </div>
    </div>
  </template>
  
  <script setup>
  import * as Cesium from 'cesium';
  import { ref, onBeforeUnmount, nextTick } from 'vue';
  
  // Props: 接收 Cesium Viewer
  const props = defineProps({
    viewer: {
      type: Object,
      required: true,
    },
  });
  
  // Emits: 关闭事件
  const emit = defineEmits(['close']);
  
  // 对话框状态
  const isDialogVisible = ref(false);
  const dialogPosition = ref({ x: 100, y: 100 });
  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };
  const dialogWidth = 300;
  const dialogHeight = 200;
  const statusMessage = ref('');
  
  // 核心数据
  const geoJsonFeatures = ref([]); // 解析的 GeoJSON 面元素
  const geoJsonEntities = ref([]); // 渲染的实体
  const routePositions = ref([]); // 巡航路径坐标
  const routeEntities = ref([]); // 路径实体
  const scanRange = ref(5); // 扫视范围，单位：米
  const droneEntity = ref(null); // 无人机实体
  let animationRunning = ref(false);
  
  // 打开对话框
  const openDialog = () => {
    if (!props.viewer || !props.viewer.scene) {
      statusMessage.value = '地图未初始化，请稍后再试';
      return;
    }
    isDialogVisible.value = true;
    dialogPosition.value = { x: 100, y: 100 };
    statusMessage.value = '';
    resetData();
    nextTick(() => {
      const dialog = document.querySelector('.drone-dialog');
      if (dialog) dialog.classList.add('visible');
    });
  };
  
  // 关闭对话框
  const closeDialog = () => {
    isDialogVisible.value = false;
    stopAnimation();
    clearData();
    emit('close');
  };
  
  // 重置数据
  const resetData = () => {
    geoJsonFeatures.value = [];
    geoJsonEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geoJsonEntities.value = [];
    routePositions.value = [];
    routeEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    routeEntities.value = [];
    if (droneEntity.value) props.viewer.entities.remove(droneEntity.value);
    droneEntity.value = null;
    animationRunning.value = false;
    statusMessage.value = '';
  };
  
  // 清除数据
  const clearData = () => {
    resetData();
    statusMessage.value = '数据已清除';
  };
  
  // 处理 GeoJSON 文件上传
  const handleGeoJsonUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) {
      statusMessage.value = '请选择 GeoJSON 文件';
      return;
    }
  
    statusMessage.value = '正在解析 GeoJSON 文件...';
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const geojson = JSON.parse(reader.result);
        geoJsonFeatures.value = Array.isArray(geojson.features) ? geojson.features : [geojson];
        await loadGeoJsonToScene();
        statusMessage.value = `GeoJSON 加载完成，共 ${geoJsonFeatures.value.length} 个面元素`;
      } catch (error) {
        console.error('GeoJSON 解析失败:', error);
        statusMessage.value = 'GeoJSON 解析失败，请检查文件格式';
      }
    };
    reader.readAsText(file);
  };
  
  // 加载 GeoJSON 到场景
  const loadGeoJsonToScene = async () => {
    geoJsonEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geoJsonEntities.value = [];
  
    for (const feature of geoJsonFeatures.value) {
      if (feature.geometry.type === 'Polygon') {
        const coords = feature.geometry.coordinates[0];
        const positions = coords.map(coord => Cesium.Cartesian3.fromDegrees(coord[0], coord[1]));
        const cartographics = positions.map(pos => Cesium.Cartographic.fromCartesian(pos));
        const terrainProvider = props.viewer.terrainProvider;
        await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
        const adjustedPositions = cartographics.map(cartographic =>
          Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, cartographic.height)
        );
  
        const entity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(adjustedPositions),
            material: Cesium.Color.YELLOW.withAlpha(0.3),
            outline: true,
            outlineColor: Cesium.Color.ORANGE,
            outlineWidth: 2,
            clampToGround: true,
          },
        });
        geoJsonEntities.value.push(entity);
      }
    }
  
    if (geoJsonEntities.value.length > 0) {
      props.viewer.zoomTo(geoJsonEntities.value);
    }
  };
  

  
// 规划巡航路径
const planRoute = () => {
  if (geoJsonFeatures.value.length === 0) {
    statusMessage.value = '请先上传 GeoJSON 文件';
    return;
  }

  routeEntities.value.forEach(entity => props.viewer.entities.remove(entity));
  routePositions.value = [];

  const terrainProvider = props.viewer.terrainProvider;
  if (!terrainProvider) {
    statusMessage.value = '地形服务未加载，请稍后再试';
    return;
  }

  // 筛选有效的 Polygon 面元素
  const features = geoJsonFeatures.value.filter(feature => feature.geometry?.type === 'Polygon');
  if (features.length === 0) {
    statusMessage.value = '无有效的 Polygon 面元素';
    return;
  }

  // 转换为 Cesium 坐标并采样地形
  const allCoords = features.map(feature => feature.geometry.coordinates[0].map(coord => Cesium.Cartesian3.fromDegrees(coord[0], coord[1])));
  const promises = allCoords.map(coords => {
    return new Promise((resolve) => {
      const cartographics = coords.map(pos => Cesium.Cartographic.fromCartesian(pos));
      Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics).then(sampled => {
        const adjustedCoords = sampled.map(c => Cesium.Cartesian3.fromRadians(c.longitude, c.latitude, c.height || 0));
        resolve(adjustedCoords);
      }).catch(error => {
        console.error('地形采样失败:', error);
        resolve([]); // 失败时返回空数组
      });
    });
  });

  Promise.all(promises).then(adjustedCoordsArray => {
    const localRoutes = [];
    const stepDegrees = Cesium.Math.toDegrees(scanRange.value / 6378137); // 5 米步长

    adjustedCoordsArray.forEach(adjustedCoords => {
      if (adjustedCoords.length === 0) return;

      const cartographics = adjustedCoords.map(pos => Cesium.Cartographic.fromCartesian(pos));
      const minLat = Cesium.Math.toDegrees(Math.min(...cartographics.map(c => c.latitude)));
      const maxLat = Cesium.Math.toDegrees(Math.max(...cartographics.map(c => c.latitude)));
      const minLng = Cesium.Math.toDegrees(Math.min(...cartographics.map(c => c.longitude)));
      const maxLng = Cesium.Math.toDegrees(Math.max(...cartographics.map(c => c.longitude)));

      let localPositions = [];
      let zigzag = true;
      for (let lat = minLat; lat <= maxLat; lat += stepDegrees) {
        const linePositions = [];
        if (zigzag) {
          for (let lng = minLng; lng <= maxLng; lng += stepDegrees / 2) {
            const pos = Cesium.Cartesian3.fromDegrees(lng, lat);
            if (isPointInPolygon(pos, adjustedCoords)) {
              linePositions.push(pos);
            }
          }
        } else {
          for (let lng = maxLng; lng >= minLng; lng -= stepDegrees / 2) {
            const pos = Cesium.Cartesian3.fromDegrees(lng, lat);
            if (isPointInPolygon(pos, adjustedCoords)) {
              linePositions.push(pos);
            }
          }
        }
        zigzag = !zigzag;
        if (linePositions.length > 1) {
          localPositions.push(...linePositions);
        }
      }
      if (localPositions.length > 0) {
        localRoutes.push(localPositions);
      }
    });

    if (localRoutes.length === 0) {
      statusMessage.value = '未生成局部路径';
      return;
    }

    // 贪婪算法连接路径，确保连续
    let totalRoute = [];
    const visited = new Set();
    let currentIndex = 0;
    visited.add(currentIndex);
    totalRoute.push(...localRoutes[currentIndex]);

    while (visited.size < localRoutes.length) {
      let minDistance = Infinity;
      let nextIndex = -1;
      const lastPoint = totalRoute[totalRoute.length - 1];

      for (let i = 0; i < localRoutes.length; i++) {
        if (visited.has(i)) continue;
        const firstPoint = localRoutes[i][0];
        const distance = Cesium.Cartesian3.distance(lastPoint, firstPoint);
        if (distance < minDistance) {
          minDistance = distance;
          nextIndex = i;
        }
      }

      if (nextIndex !== -1) {
        totalRoute.push(...localRoutes[nextIndex].slice(1)); // 跳过重复的起点
        visited.add(nextIndex);
      }
    }

    // 闭合路径：连接回起点
    if (totalRoute.length > 0) {
      totalRoute.push(totalRoute[0]); // 连接回起点
    }

    // 渲染总路径
    routePositions.value = totalRoute;
    if (routePositions.value.length > 1) {
      const routeEntity = props.viewer.entities.add({
        polyline: {
          positions: routePositions.value,
          width: 2,
          material: Cesium.Color.LIME,
          height: 0,
        },
      });
      routeEntities.value.push(routeEntity);
    }

    statusMessage.value = '路径规划完成，连续闭合路径生成';
  }).catch(error => {
    console.error('路径规划失败:', error);
    statusMessage.value = '路径规划失败，请重试';
  });

  // 点是否在多边形内
  function isPointInPolygon(point, polygon) {
    const cartoPoint = Cesium.Cartographic.fromCartesian(point);
    const lng = Cesium.Math.toDegrees(cartoPoint.longitude);
    const lat = Cesium.Math.toDegrees(cartoPoint.latitude);
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const vi = Cesium.Cartographic.fromCartesian(polygon[i]);
      const vj = Cesium.Cartographic.fromCartesian(polygon[j]);
      const intersect = ((vi.latitude - cartoPoint.latitude) * (vj.longitude - vi.longitude) -
        (vi.longitude - cartoPoint.longitude) * (vj.latitude - vi.latitude)) < 0;
      if (intersect) inside = !inside;
    }
    return inside;
  }
};
  
  // 开始无人机动画
  const startAnimation = () => {
    if (!routePositions.value.length) {
      statusMessage.value = '请先规划路径';
      return;
    }
  
    if (animationRunning.value) {
      stopAnimation();
      return;
    }
  
    // 创建无人机实体
    if (!droneEntity.value) {
      droneEntity.value = props.viewer.entities.add({
        position: new Cesium.ConstantPositionProperty(routePositions.value[0]),
        point: {
          color: Cesium.Color.RED,
          pixelSize: 10,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
        },
      });
    }
  
    // 设置动画属性
    const positionProperty = new Cesium.SampledPositionProperty();
    routePositions.value.forEach((pos, index) => {
      positionProperty.addSample(Cesium.JulianDate.now().addSeconds(index), pos);
    });
    droneEntity.value.position = positionProperty;
  
    // 配置时钟
    props.viewer.clock.shouldAnimate = true;
    props.viewer.clock.multiplier = 10; // 加速动画
    props.viewer.clock.onTick.addEventListener(() => {
      if (Cesium.JulianDate.compare(props.viewer.clock.currentTime, positionProperty._times[positionProperty._times.length - 1]) >= 0) {
        stopAnimation();
      }
    });
    animationRunning.value = true;
    statusMessage.value = '无人机动画开始';
  };
  
  // 停止动画
  const stopAnimation = () => {
    if (animationRunning.value) {
      props.viewer.clock.shouldAnimate = false;
      animationRunning.value = false;
      statusMessage.value = '无人机动画停止';
    }
  };
  
  // --- 拖拽功能 ---
  
  const startDrag = (event) => {
    if (event.target.classList.contains('dialog-header')) {
      isDragging = true;
      dragOffset.x = event.clientX - dialogPosition.value.x;
      dragOffset.y = event.clientY - dialogPosition.value.y;
      document.addEventListener('mousemove', onDrag);
      document.addEventListener('mouseup', stopDrag);
    }
  };
  
  const onDrag = (event) => {
    if (isDragging) {
      let newX = event.clientX - dragOffset.x;
      let newY = event.clientY - dragOffset.y;
      newX = Math.max(0, Math.min(newX, window.innerWidth - dialogWidth));
      newY = Math.max(0, Math.min(newY, window.innerHeight - dialogHeight));
      dialogPosition.value = { x: newX, y: newY };
    }
  };
  
  const stopDrag = () => {
    isDragging = false;
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
  };
  
  // 清理
  onBeforeUnmount(() => {
    stopAnimation();
    clearData();
  });
  
  // 暴露方法
  defineExpose({ openDialog });
  </script>
  
  <style scoped>
  .drone-dialog {
    position: fixed;
    background: rgba(0, 0, 0, 0.9);
    border-radius: 12px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
    width: 300px;
    color: white;
    z-index: 2000;
    user-select: none;
    transition: opacity 0.3s ease, transform 0.3s ease;
    opacity: 0;
    transform: scale(0.95);
  }
  
  .drone-dialog.visible {
    opacity: 1;
    transform: scale(1);
  }
  
  .dialog-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 15px;
    background: #2c3e50;
    border-radius: 12px 12px 0 0;
    cursor: move;
    font-size: 16px;
    font-weight: bold;
  }
  
  .close-btn {
    background: none;
    border: none;
    color: rgb(223, 46, 46);
    font-size: 16px;
    cursor: pointer;
    transition: color 0.3s;
  }
  
  .close-btn:hover {
    color: #1abc9c;
  }
  
  .dialog-content {
    padding: 15px;
  }
  
  .input-group {
    margin-bottom: 15px;
  }
  
  .input-group label {
    display: block;
    margin-bottom: 5px;
  }
  
  .input-group input {
    width: 100%;
    padding: 5px;
    border-radius: 5px;
    border: 1px solid #444;
    background: #34495e;
    color: white;
  }
  
  .action-btn {
    width: 100%;
    padding: 10px;
    background: #e67e22;
    border: none;
    border-radius: 5px;
    color: white;
    cursor: pointer;
    margin-bottom: 10px;
  }
  
  .action-btn:hover {
    background: #f39c12;
  }
  
  .calculate-btn {
    width: 100%;
    padding: 10px;
    background: #1890ff;
    border: none;
    border-radius: 5px;
    color: white;
    cursor: pointer;
    margin-bottom: 10px;
  }
  
  .calculate-btn:hover {
    background: #40a9ff;
  }
  
  .calculate-btn:disabled {
    background: #ccc;
    cursor: not-allowed;
  }
  
  .clear-btn {
    width: 100%;
    padding: 10px;
    background: #ff4d4f;
    border: none;
    border-radius: 5px;
    color: white;
    cursor: pointer;
  }
  
  .clear-btn:hover {
    background: #ff7875;
  }
  
  .status-message {
    margin-top: 10px;
    font-size: 14px;
  }
  </style>