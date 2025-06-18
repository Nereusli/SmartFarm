<template>
    <div
      v-if="isDialogVisible"
      class="farm-dialog"
      :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
      @mousedown="startDrag"
    >
      <div class="dialog-header">
        <span>农地规划</span>
        <button class="close-btn" @click="closeDialog">×</button>
      </div>
      <div class="dialog-content">
        <!-- 选项卡切换 -->
        <div class="tabs">
          <button
            :class="{ active: activeTab === 'draw' }"
            @click="activeTab = 'draw'"
          >
            手动绘制
          </button>
          <button
            :class="{ active: activeTab === 'geojson' }"
            @click="activeTab = 'geojson'"
          >
            上传 GeoJSON
          </button>
        </div>
  
        <!-- 手动绘制模式 -->
        <div v-if="activeTab === 'draw'" class="tab-content">
          <div class="input-group">
            <label>几何信息:</label>
            <input type="text" v-model="geometryInfo" placeholder="点击绘制农地（右键结束）" readonly />
          </div>
          <div class="input-group">
            <label>作物类型:</label>
            <select v-model="cropType">
              <option value="wheat">小麦</option>
              <option value="rice">水稻</option>
              <option value="empty">空地</option>
            </select>
          </div>
          <button @click="startDrawing" class="action-btn">开始绘制</button>
          <button @click="applyAttributes" class="calculate-btn" :disabled="!geometryInfo">
            应用属性
          </button>
          <button @click="clearDrawing" class="clear-btn">清除绘制</button>
        </div>
  
        <!-- 上传 GeoJSON 模式 -->
        <div v-if="activeTab === 'geojson'" class="tab-content">
          <div class="input-group">
            <label>上传 GeoJSON 文件:</label>
            <input type="file" accept=".geojson" @change="handleGeoJsonUpload" />
          </div>
          <div class="input-group">
            <label>作物类型:</label>
            <select v-model="cropType">
              <option value="wheat">小麦</option>
              <option value="rice">水稻</option>
              <option value="empty">空地</option>
            </select>
          </div>
          <button @click="applyGeoJsonAttributes" class="calculate-btn" :disabled="geoJsonFeatures.length === 0">
            应用属性
          </button>
          <button @click="clearGeoJsonData" class="clear-btn">清除数据</button>
        </div>
  
        <!-- 状态信息 -->
        <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
      </div>
    </div>
  </template>
  
  <script setup>
  import * as Cesium from 'cesium';
  import { ref, onBeforeUnmount } from 'vue';
  
  // Props: 接收 Cesium Viewer 和 farmData
  const props = defineProps({
    viewer: {
      type: Object,
      required: true,
    },
    farmData: {
      type: Array,
      required: true,
    },
  });
  
  // Emits: 关闭事件和更新农田数据
  const emit = defineEmits(['close', 'update-farm']);
  
  // 对话框状态
  const isDialogVisible = ref(false);
  const dialogPosition = ref({ x: 100, y: 100 });
  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };
  const dialogWidth = 300;
  const dialogHeight = 200;
  const statusMessage = ref('');
  
  // 选项卡状态
  const activeTab = ref('draw'); // 默认显示手动绘制模式
  
  // 手动绘制模式相关
  const geometryInfo = ref(''); // 显示绘制的点坐标
  const cropType = ref('wheat'); // 默认作物类型
  const positions = ref([]); // 存储绘制的 Cartesian3 坐标
  const geometryEntities = ref([]); // 存储绘制几何实体
  let handler = null;
  
  // GeoJSON 模式相关
  const geoJsonFeatures = ref([]); // 存储解析后的 GeoJSON 特征
  const geoJsonEntities = ref([]); // 存储 GeoJSON 对应的实体
  
  // 作物类型和颜色映射
  const cropTypes = {
    wheat: { name: '小麦', color: Cesium.Color.GREEN.withAlpha(0.5) },
    rice: { name: '水稻', color: Cesium.Color.BLUE.withAlpha(0.5) },
    empty: { name: '空地', color: Cesium.Color.GRAY.withAlpha(0.5) },
  };
  
  // 坐标转换方法
  const transformCartesianToWGS84 = (cartesian) => {
    if (!cartesian) return { lng: 0, lat: 0, alt: 0 };
    const ellipsoid = Cesium.Ellipsoid.WGS84;
    const cartographic = ellipsoid.cartesianToCartographic(cartesian);
    if (!cartographic) return { lng: 0, lat: 0, alt: 0 };
    return {
      lng: Cesium.Math.toDegrees(cartographic.longitude),
      lat: Cesium.Math.toDegrees(cartographic.latitude),
      alt: cartographic.height,
    };
  };
  
  // 打开对话框
  const openDialog = () => {
    if (!props.viewer || !props.viewer.scene) {
      statusMessage.value = 'Viewer 未初始化，请稍后再试';
      return;
    }
    isDialogVisible.value = true;
    dialogPosition.value = { x: 100, y: 100 };
    statusMessage.value = '';
    resetAll();
  };
  
  // 关闭对话框
  const closeDialog = () => {
    isDialogVisible.value = false;
    clearEventHandler();
    resetAll();
    emit('close');
  };
  
  // 重置所有状态
  const resetAll = () => {
    clearDrawing();
    clearGeoJsonData();
    activeTab.value = 'draw';
    cropType.value = 'wheat';
    geometryInfo.value = '';
    positions.value = [];
    geoJsonFeatures.value = [];
  };
  
  // 清除事件监听
  const clearEventHandler = () => {
    if (handler) {
      handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
      handler.removeInputAction(Cesium.ScreenSpaceEventType.RIGHT_CLICK);
      handler = null;
    }
  };
  
  // --- 手动绘制模式 ---
  
  // 开始绘制
  const startDrawing = async () => {
    clearDrawing();
    positions.value = [];
    geometryInfo.value = '';
    statusMessage.value = '请点击绘制农地（右键结束，至少 3 点）';
    setupEventHandlerForDrawing();
  };
  
  // 设置绘制的事件监听
  const setupEventHandlerForDrawing = () => {
    if (!props.viewer.scene.canvas) {
      statusMessage.value = '场景未加载完成，请稍后再试';
      return;
    }
  
    handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  
    handler.setInputAction(async (click) => {
      const cartesian = props.viewer.scene.pickPosition(click.position) || props.viewer.camera.pickEllipsoid(click.position);
      if (!cartesian) {
        statusMessage.value = '无法拾取位置，请调整视角或确保点击地面';
        return;
      }
  
      // 采样地形高度
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
      const terrainProvider = props.viewer.terrainProvider;
      const sampledPositions = await Cesium.sampleTerrainMostDetailed(terrainProvider, [
        new Cesium.Cartographic(cartographic.longitude, cartographic.latitude),
      ]);
      const height = sampledPositions[0]?.height || 0;
      const adjustedCartesian = Cesium.Cartesian3.fromRadians(
        cartographic.longitude,
        cartographic.latitude,
        height
      );
  
      positions.value.push(adjustedCartesian);
      const coords = positions.value.map(pos => {
        const wgs84 = transformCartesianToWGS84(pos);
        return `${wgs84.lng.toFixed(6)},${wgs84.lat.toFixed(6)}`;
      });
      geometryInfo.value = coords.join(' | ');
  
      updateGeometryEntity();
      statusMessage.value = `已绘制 ${positions.value.length} 个点，右键结束绘制（需至少 3 点）`;
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
  
    handler.setInputAction(() => {
      if (positions.value.length >= 3) {
        clearEventHandler();
        saveFarmPlot();
        statusMessage.value = '农地绘制完成，请选择作物类型并应用属性';
      } else {
        statusMessage.value = '点数不足，需至少 3 个点';
      }
    }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
  };
  
  // 更新绘制的几何实体
  const updateGeometryEntity = () => {
    geometryEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geometryEntities.value = [];
  
    if (positions.value.length === 1) {
      const entity = props.viewer.entities.add({
        position: positions.value[0],
        point: {
          color: Cesium.Color.ORANGE,
          pixelSize: 10,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
        },
      });
      geometryEntities.value.push(entity);
    } else if (positions.value.length === 2) {
      const entity = props.viewer.entities.add({
        polyline: {
          positions: positions.value,
          width: 3,
          material: Cesium.Color.ORANGE,
          clampToGround: true,
        },
      });
      geometryEntities.value.push(entity);
    } else if (positions.value.length >= 3) {
      const entity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions.value),
          material: cropTypes[cropType.value].color,
          outline: true,
          outlineColor: Cesium.Color.ORANGE,
          outlineWidth: 2,
          clampToGround: true,
        },
      });
      geometryEntities.value.push(entity);
    }
  };
  
  // 保存农地数据
  const saveFarmPlot = async () => {
    if (positions.value.length < 3) {
      statusMessage.value = '无法保存，需至少 3 个点';
      return;
    }
  
    const geojson = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [positions.value.map(pos => {
          const wgs84 = transformCartesianToWGS84(pos);
          return [wgs84.lng, wgs84.lat];
        })],
      },
      properties: { cropType: cropType.value },
    };
  
    try {
      await fetch('http://localhost:5173/api/save-farm', {
        method: 'POST',
        body: JSON.stringify(geojson),
        headers: { 'Content-Type': 'application/json' },
      });
      emit('update-farm', geojson);
      statusMessage.value = '农地保存成功';
    } catch (error) {
      console.error('保存农地失败:', error);
      statusMessage.value = '保存农地失败，请检查网络';
    }
  };
  
  // 应用作物属性
  const applyAttributes = () => {
    if (!geometryInfo.value) {
      statusMessage.value = '请先绘制农地';
      return;
    }
    updateGeometryEntity();
    saveFarmPlot();
  };
  
  // 清除绘制
  const clearDrawing = () => {
    geometryInfo.value = '';
    positions.value = [];
    geometryEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geometryEntities.value = [];
    clearEventHandler();
    statusMessage.value = '绘制已清除';
  };
  
  // --- GeoJSON 模式 ---
  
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
        loadGeoJsonToScene();
        statusMessage.value = `GeoJSON 文件加载完成，共 ${geoJsonFeatures.value.length} 个特征`;
      } catch (error) {
        console.error('GeoJSON 文件解析失败:', error);
        statusMessage.value = 'GeoJSON 文件解析失败，请检查文件格式';
      }
    };
    reader.readAsText(file);
  };
  
  // 将 GeoJSON 数据加载到场景
  const loadGeoJsonToScene = async () => {
    geoJsonEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geoJsonEntities.value = [];
  
    for (const feature of geoJsonFeatures.value) {
      if (feature.geometry.type === 'Polygon') {
        const positions = feature.geometry.coordinates[0].map(coord =>
          Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
        );
        const cartographics = positions.map(pos => Cesium.Cartographic.fromCartesian(pos));
        const terrainProvider = props.viewer.terrainProvider;
        await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
        const adjustedPositions = cartographics.map(cartographic =>
          Cesium.Cartesian3.fromRadians(cartographic.longitude, cartographic.latitude, cartographic.height)
        );
  
        const cropTypeValue = feature.properties?.cropType || cropType.value;
        const entity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(adjustedPositions),
            material: cropTypes[cropTypeValue]?.color || Cesium.Color.GRAY.withAlpha(0.5),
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
      emit('update-farm', {
        type: 'FeatureCollection',
        features: geoJsonFeatures.value,
      });
    }
  };
  
  // 应用 GeoJSON 作物属性
  const applyGeoJsonAttributes = () => {
    if (geoJsonFeatures.value.length === 0) {
      statusMessage.value = '请先上传 GeoJSON 文件';
      return;
    }
  
    geoJsonFeatures.value.forEach(feature => {
      feature.properties = feature.properties || {};
      feature.properties.cropType = cropType.value;
    });
    loadGeoJsonToScene();
    statusMessage.value = '作物属性已应用';
  };
  
  // 清除 GeoJSON 数据
  const clearGeoJsonData = () => {
    geoJsonFeatures.value = [];
    geoJsonEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geoJsonEntities.value = [];
    statusMessage.value = 'GeoJSON 数据已清除';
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
    clearEventHandler();
    geometryEntities.value.forEach(entity => props.viewer.entities.remove(entity));
    geoJsonEntities.value.forEach(entity => props.viewer.entities.remove(entity));
  });
  
  // 暴露方法
  defineExpose({ openDialog });
  </script>
  
  <style scoped>
  .farm-dialog {
    position: fixed;
    background: rgba(0, 0, 0, 0.9);
    border-radius: 12px;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
    width: 300px;
    color: white;
    z-index: 2050;
    user-select: none;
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
  
  .tabs {
    display: flex;
    margin-bottom: 15px;
  }
  
  .tabs button {
    flex: 1;
    padding: 8px;
    background: #34495e;
    border: none;
    color: white;
    cursor: pointer;
    transition: background 0.3s;
  }
  
  .tabs button.active {
    background: #1abc9c;
  }
  
  .tab-content {
    display: flex;
    flex-direction: column;
  }
  
  .input-group {
    margin-bottom: 15px;
  }
  
  .input-group label {
    display: block;
    margin-bottom: 5px;
  }
  
  .input-group input,
  .input-group select {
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