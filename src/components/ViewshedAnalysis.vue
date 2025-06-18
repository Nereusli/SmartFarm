<template>
  <div
    v-if="isDialogVisible"
    class="viewshed-dialog"
    :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
    @mousedown="startDrag"
  >
    <div class="dialog-header">
      <span>可视域分析</span>
      <button class="close-btn" @click="closeDialog">×</button>
    </div>
    <div class="dialog-content">
      <div class="input-group">
        <label>观察点经纬度:</label>
        <input type="text" v-model="observerPoint" placeholder="点击选择观察点" readonly />
      </div>
      <div class="input-group">
        <label>可视距离 (米): {{ viewDistance }}</label>
        <input type="range" v-model.number="viewDistance" min="100" max="2000" step="100" />
        <input type="number" v-model.number="viewDistance" min="100" max="2000" step="100" />
      </div>
      <div class="input-group">
        <label>观察高度 (米): {{ observerHeight }}</label>
        <input type="range" v-model.number="observerHeight" min="0" max="100" step="0.1" />
        <input type="number" v-model.number="observerHeight" min="0" max="100" step="0.1" />
      </div>
      <div class="input-group">
        <label>方位角 (度): {{ viewAzimuth }}</label>
        <input type="range" v-model.number="viewAzimuth" min="0" max="360" step="1" @input="updateDirectionArrow" />
        <input type="number" v-model.number="viewAzimuth" min="0" max="360" step="1" @input="updateDirectionArrow" />
      </div>
      <div class="input-group">
        <label>俯仰角 (度): {{ viewPitch }}</label>
        <input type="range" v-model.number="viewPitch" min="-90" max="90" step="1" />
        <input type="number" v-model.number="viewPitch" min="-90" max="90" step="1" />
      </div>
      <div class="input-group">
        <label>水平角 (度): {{ horizontalFOV }}</label>
        <input type="range" v-model.number="horizontalFOV" min="10" max="180" step="1" />
        <input type="number" v-model.number="horizontalFOV" min="10" max="180" step="1" />
      </div>
      <button @click="calculateViewshed" class="calculate-btn" :disabled="!observerPoint || isCalculating">
        {{ isCalculating ? '计算中...' : '计算可视域' }}
      </button>
      <button @click="clearAllEntities" class="clear-btn">清除结果</button>
      <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
      <div v-if="analysisResult" class="result-box">
        <p>可见区域占比: {{ analysisResult.visibleRatio.toFixed(2) }}%</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium';
import { ref } from 'vue';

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
const dialogHeight = 300;
const statusMessage = ref('');
const isCalculating = ref(false);

// 可视域数据
const observerPoint = ref('');
const viewDistance = ref(1000);
const observerHeight = ref(2);
const viewAzimuth = ref(0);
const viewPitch = ref(0);
const horizontalFOV = ref(60);
const analysisResult = ref(null);
let observerEntity = null;
let directionArrow = null;
let visibleEntities = [];
let invisibleEntities = [];
let tipEntity = null;
let handler = null;

// 工具函数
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

const adjustPointHeight = async (cartesian, timeout = 5000) => {
  const terrainProvider = props.viewer.terrainProvider;

  try {
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const positionsToSample = [
      new Cesium.Cartographic(cartographic.longitude, cartographic.latitude, cartographic.height),
    ];
    const updated = await Promise.race([
      Cesium.sampleTerrainMostDetailed(terrainProvider, positionsToSample),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('地形采样超时')), timeout)
      ),
    ]);
    const height = updated[0]?.height ?? cartographic.height;
    return Cesium.Cartesian3.fromRadians(
      cartographic.longitude,
      cartographic.latitude,
      height + 1
    );
  } catch (error) {
    console.error('地形采样失败:', error);
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    return Cesium.Cartesian3.fromRadians(
      cartographic.longitude,
      cartographic.latitude,
      cartographic.height + 1
    );
  }
};

const getIntersections = (startPoint, endPoint, timeout = 5000) => {
  if (!startPoint || !endPoint) return [];
  const safeStartPoint = new Cesium.Cartesian3(startPoint.x, startPoint.y, startPoint.z);
  const safeEndPoint = new Cesium.Cartesian3(endPoint.x, endPoint.y, endPoint.z);
  const direction = Cesium.Cartesian3.normalize(
    Cesium.Cartesian3.subtract(safeEndPoint, safeStartPoint, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  );
  const ray = new Cesium.Ray(safeStartPoint, direction);
  try {
    const intersections = Promise.race([
      props.viewer.scene.drillPickFromRay(ray) || [],
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('射线拾取超时')), timeout)
      ),
    ]);
    return intersections.filter(
      (intersection) =>
        intersection?.position &&
        Cesium.Cartesian3.distance(safeStartPoint, intersection.position) <
        Cesium.Cartesian3.distance(safeStartPoint, safeEndPoint)
    );
  } catch (error) {
    //console.error('射线拾取失败:', error);
    return [];
  }
};

const openDialog = async () => {
  if (!props.viewer || !props.viewer.scene || props.viewer.scene.isDestroyed()) {
    console.error('Viewer 未初始化或场景已销毁');
    statusMessage.value = 'Viewer 未初始化，请稍后再试';
    return;
  }

  const terrainProvider = props.viewer.terrainProvider;
  if (!terrainProvider) {
    console.error('❌ 未获取到 terrainProvider');
    statusMessage.value = '未获取到地形提供者，请检查配置';
    return;
  }

  const center = props.viewer.camera.positionWC;
  const cartographic = Cesium.Cartographic.fromCartesian(center);
  let isTerrainValid = false;
  try {
    const updated = await Cesium.sampleTerrainMostDetailed(terrainProvider, [cartographic]);
    const height = updated[0]?.height;
    console.log('✅ 当前中心位置地形高度:', height?.toFixed(2) ?? '未知', '米');
    isTerrainValid = height !== undefined && height !== null && !isNaN(height);
    if (!isTerrainValid) {
      statusMessage.value = '地形高度不可用，将使用默认高度';
    }
  } catch (err) {
    console.error('❌ 地形采样失败:', err);
    statusMessage.value = '地形采样失败，将使用默认高度';
  }

  isDialogVisible.value = true;
  dialogPosition.value = { x: 100, y: 100 };
  statusMessage.value = isTerrainValid ? '请点击选择观察点' : '地形不可用，部分功能受限';
  setupEventHandler();
};

const closeDialog = () => {
  isDialogVisible.value = false;
  clearEventHandler();
  clearAllEntities();
  emit('close');
};

const setupEventHandler = () => {
  if (!props.viewer.scene.canvas) {
    statusMessage.value = '场景未加载完成，请稍后再试';
    return;
  }

  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  tipEntity = props.viewer.entities.add({
    label: {
      fillColor: Cesium.Color.YELLOW,
      showBackground: true,
      font: '14px monospace',
      horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -10),
      text: '点击选择观察点',
    },
  });

  handler.setInputAction(async (click) => {
    let cartesian = props.viewer.scene.pickPosition(click.position);
    if (!cartesian) {
      statusMessage.value = '无法拾取位置，请调整视角后重试';
      return;
    }

    cartesian = await adjustPointHeight(cartesian);
    observerPoint.value = `${transformCartesianToWGS84(cartesian).lng.toFixed(6)},${transformCartesianToWGS84(cartesian).lat.toFixed(6)}`;
    if (observerEntity) props.viewer.entities.remove(observerEntity);
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const positionsToSample = [cartographic];
    const updated = await Cesium.sampleTerrainMostDetailed(props.viewer.terrainProvider, positionsToSample);
    const height = updated[0]?.height ?? cartographic.height;
    let adjustedPosition = cartesian;
    if (height !== undefined && height !== null && !isNaN(height)) {
      adjustedPosition = Cesium.Cartesian3.fromRadians(
        cartographic.longitude,
        cartographic.latitude,
        height + observerHeight.value
      );
    }
    observerEntity = props.viewer.entities.add({
      position: adjustedPosition,
      point: {
        color: Cesium.Color.GREEN,
        pixelSize: 10,
        outlineColor: Cesium.Color.WHITE,
        outlineWidth: 2,
      },
      label: {
        text: '观察点',
        font: '12px monospace',
        fillColor: Cesium.Color.GREEN,
        showBackground: true,
        horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
        verticalOrigin: Cesium.VerticalOrigin.TOP,
        pixelOffset: new Cesium.Cartesian2(10, 0),
      },
    });
    updateDirectionArrow();
    statusMessage.value = '观察点已选择，调整方向或点击计算';
    tipEntity.label.text = '调整方向或点击计算';
    setupDirectionHandler();
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  handler.setInputAction((movement) => {
    const cartesian = props.viewer.scene.pickPosition(movement.endPosition);
    if (!cartesian) return;
    tipEntity.position = cartesian;
    tipEntity.label.text = '点击选择观察点';
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

const setupDirectionHandler = () => {
  clearEventHandler();
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  let isDraggingArrow = false;
  handler.setInputAction((click) => {
    const pickedObject = props.viewer.scene.pick(click.position);
    if (pickedObject && pickedObject.id === directionArrow) {
      isDraggingArrow = true;
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

  handler.setInputAction((movement) => {
    if (!isDraggingArrow) return;
    const cartesian = props.viewer.scene.pickPosition(movement.endPosition);
    if (!cartesian) return;
    const observerPos = observerEntity.position.getValue(Cesium.JulianDate.now());
    const observerCartographic = Cesium.Cartographic.fromCartesian(observerPos);
    const targetCartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const deltaX = targetCartographic.longitude - observerCartographic.longitude;
    const deltaY = targetCartographic.latitude - observerCartographic.latitude;
    let angle = (Math.atan2(deltaY, deltaX) * 180) / Math.PI;
    angle = (angle + 360) % 360;
    viewAzimuth.value = Math.round(angle);
    updateDirectionArrow();
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

  handler.setInputAction(() => {
    isDraggingArrow = false;
  }, Cesium.ScreenSpaceEventType.LEFT_UP);
};

const updateDirectionArrow = () => {
  if (!observerEntity) return;
  const observerPos = observerEntity.position.getValue(Cesium.JulianDate.now());
  const observerCartographic = Cesium.Cartographic.fromCartesian(observerPos);
  const angleRad = Cesium.Math.toRadians(viewAzimuth.value);
  const length = 50;
  const endLng = Cesium.Math.toDegrees(observerCartographic.longitude) + (length / 111320) * Math.cos(angleRad);
  const endLat = Cesium.Math.toDegrees(observerCartographic.latitude) + (length / 111320) * Math.sin(angleRad);
  const endPos = Cesium.Cartesian3.fromDegrees(endLng, endLat, observerCartographic.height);

  if (directionArrow) props.viewer.entities.remove(directionArrow);
  directionArrow = props.viewer.entities.add({
    polyline: {
      positions: [observerPos, endPos],
      width: 3,
      material: new Cesium.PolylineArrowMaterialProperty(Cesium.Color.YELLOW),
    },
  });
};

const clearEventHandler = () => {
  if (handler) {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOWN);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_UP);
    handler = null;
  }
  if (tipEntity) {
    props.viewer.entities.remove(tipEntity);
    tipEntity = null;
  }
};

const calculateViewshed = async () => {
  if (!observerPoint.value || !observerPoint.value.includes(',')) {
    statusMessage.value = '请先选择有效的观察点';
    return;
  }

  isCalculating.value = true;
  statusMessage.value = '正在计算可视域...';

  try {
    const [lng, lat] = observerPoint.value.split(',').map(parseFloat);
    if (isNaN(lng) || isNaN(lat)) {
      throw new Error('观察点经纬度无效');
    }

    const observerCartographic = Cesium.Cartographic.fromCartesian(
      Cesium.Cartesian3.fromDegrees(lng, lat)
    );
    const positionsToSample = [observerCartographic];
    const updated = await Cesium.sampleTerrainMostDetailed(props.viewer.terrainProvider, positionsToSample);
    const observerHeightValue = (updated[0]?.height ?? observerCartographic.height) + observerHeight.value;
    const observerPos = Cesium.Cartesian3.fromRadians(
      observerCartographic.longitude,
      observerCartographic.latitude,
      observerHeightValue
    );A

    // 清理旧实体
    visibleEntities.forEach(entity => props.viewer.entities.remove(entity));
    invisibleEntities.forEach(entity => props.viewer.entities.remove(entity));
    visibleEntities = [];
    invisibleEntities = [];

    // 按角度生成扇形点
    const angleStep = 30; // 每 ?° 一步
    const startAngle = viewAzimuth.value - horizontalFOV.value / 2;
    const endAngle = viewAzimuth.value + horizontalFOV.value / 2;
    const angles = [];
    for (let angle = startAngle; angle <= endAngle; angle += angleStep) {
      angles.push(angle);
    }

    // 沿每个角度方向找到最近遮挡点
    const distanceStep = 20; // 初始步长
    let visiblePointsCount = 0;
    let totalPointsCount = 0;
    const maxEntities = 100; // 限制最大实体数

    for (let i = 0; i < angles.length - 1 && visibleEntities.length + invisibleEntities.length < maxEntities; i++) {
      const angle1 = angles[i];
      const angle2 = angles[i + 1];
      const rad1 = Cesium.Math.toRadians(angle1);
      const rad2 = Cesium.Math.toRadians(angle2);

      let isBlocked1 = false;
      let isBlocked2 = false;
      let blockDistance1 = viewDistance.value;
      let blockDistance2 = viewDistance.value;

      // 找到最近遮挡点
      for (let distance = distanceStep; distance <= viewDistance.value; distance += distanceStep) {
        const lng1 = Cesium.Math.toDegrees(observerCartographic.longitude) + (distance / 111320) * Math.cos(rad1);
        const lat1 = Cesium.Math.toDegrees(observerCartographic.latitude) + (distance / 111320) * Math.sin(rad1);
        const lng2 = Cesium.Math.toDegrees(observerCartographic.longitude) + (distance / 111320) * Math.cos(rad2);
        const lat2 = Cesium.Math.toDegrees(observerCartographic.latitude) + (distance / 111320) * Math.sin(rad2);

        const pos1 = Cesium.Cartesian3.fromDegrees(lng1, lat1);
        const pos2 = Cesium.Cartesian3.fromDegrees(lng2, lat2);
        const adjustedPos1 = await adjustPointHeight(pos1);
        const adjustedPos2 = await adjustPointHeight(pos2);

        const cartographic1 = Cesium.Cartographic.fromCartesian(adjustedPos1);
        const cartographic2 = Cesium.Cartographic.fromCartesian(adjustedPos2);
        const height1 = cartographic1.height;
        const height2 = cartographic2.height;
        const expectedHeight1 = observerHeightValue + (distance * Math.tan(Cesium.Math.toRadians(viewPitch.value)));
        const expectedHeight2 = observerHeightValue + (distance * Math.tan(Cesium.Math.toRadians(viewPitch.value)));

        if (!isBlocked1) {
          const intersections1 = await getIntersections(observerPos, adjustedPos1);
          if (height1 > expectedHeight1 || intersections1.length > 0) {
            isBlocked1 = true;
            blockDistance1 = distance;
            console.log(`Angle ${angle1}: 最近遮挡点距离 ${distance} 米`);
            break; // 找到遮挡点后停止
          }
        }

        if (!isBlocked2) {
          const intersections2 = await getIntersections(observerPos, adjustedPos2);
          if (height2 > expectedHeight2 || intersections2.length > 0) {
            isBlocked2 = true;
            blockDistance2 = distance;
            console.log(`Angle ${angle2}: 最近遮挡点距离 ${distance} 米`);
            break; // 找到遮挡点后停止
          }
        }

        if (isBlocked1 && isBlocked2) break;
      }

      totalPointsCount++;
      if (!isBlocked1 && !isBlocked2) visiblePointsCount++;

      // 渲染可见区域（绿色）
      const visibleDistance1 = Math.max(distanceStep, blockDistance1);
      const visibleDistance2 = Math.max(distanceStep, blockDistance2);
      const visibleLng1 = Cesium.Math.toDegrees(observerCartographic.longitude) + (visibleDistance1 / 111320) * Math.cos(rad1);
      const visibleLat1 = Cesium.Math.toDegrees(observerCartographic.latitude) + (visibleDistance1 / 111320) * Math.sin(rad1);
      const visibleLng2 = Cesium.Math.toDegrees(observerCartographic.longitude) + (visibleDistance2 / 111320) * Math.cos(rad2);
      const visibleLat2 = Cesium.Math.toDegrees(observerCartographic.latitude) + (visibleDistance2 / 111320) * Math.sin(rad2);
      const visiblePos1 = Cesium.Cartesian3.fromDegrees(visibleLng1, visibleLat1);
      const visiblePos2 = Cesium.Cartesian3.fromDegrees(visibleLng2, visibleLat2);
      const adjustedVisiblePos1 = await adjustPointHeight(visiblePos1);
      const adjustedVisiblePos2 = await adjustPointHeight(visiblePos2);

      const cornersVisible = [
        observerPos,
        adjustedVisiblePos1,
        adjustedVisiblePos2,
      ];
      if (visibleEntities.length < maxEntities) {
        const entityVisible = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(cornersVisible),
            material: new Cesium.ColorMaterialProperty(new Cesium.Color(0, 1, 0, 0.5)),
          },
        });
        visibleEntities.push(entityVisible);
      }

      // 渲染不可见区域（红色）
      if (isBlocked1 || isBlocked2) {
        const endLng1 = Cesium.Math.toDegrees(observerCartographic.longitude) + (viewDistance.value / 111320) * Math.cos(rad1);
        const endLat1 = Cesium.Math.toDegrees(observerCartographic.latitude) + (viewDistance.value / 111320) * Math.sin(rad1);
        const endLng2 = Cesium.Math.toDegrees(observerCartographic.longitude) + (viewDistance.value / 111320) * Math.cos(rad2);
        const endLat2 = Cesium.Math.toDegrees(observerCartographic.latitude) + (viewDistance.value / 111320) * Math.sin(rad2);
        const endPos1 = Cesium.Cartesian3.fromDegrees(endLng1, endLat1);
        const endPos2 = Cesium.Cartesian3.fromDegrees(endLng2, endLat2);
        const adjustedEndPos1 = await adjustPointHeight(endPos1);
        const adjustedEndPos2 = await adjustPointHeight(endPos2);

        const cornersInvisible = [
          adjustedVisiblePos1,
          adjustedEndPos1,
          adjustedEndPos2,
          adjustedVisiblePos2,
        ];
        if (invisibleEntities.length < maxEntities) {
          const entityInvisible = props.viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(cornersInvisible),
              material: new Cesium.ColorMaterialProperty(new Cesium.Color(1, 0, 0, 0.5)),
            },
          });
          invisibleEntities.push(entityInvisible);
        }
      }

      // 分批渲染，每 10 个角度段暂停
      if ((i + 1) % 10 === 0) {
        await new Promise(resolve => setTimeout(resolve, 100)); // 暂停 100ms
      }
    }

    // 计算可见区域占比
    const visibleRatio = totalPointsCount > 0 ? (visiblePointsCount / totalPointsCount) * 100 : 0;

    analysisResult.value = {
      visibleRatio,
    };

    // 调整相机视角
    props.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lng, lat, observerHeightValue + viewDistance.value * 2),
      orientation: {
        heading: Cesium.Math.toRadians(viewAzimuth.value),
        pitch: Cesium.Math.toRadians(-45),
      },
      duration: 1,
    });

    statusMessage.value = '可视域分析完成';
  } catch (error) {
    //console.error('可视域分析失败:', error);
    statusMessage.value = `可视域分析失败: ${error.message}`;
  } finally {
    isCalculating.value = false;
  }
};

const clearAllEntities = () => {
  observerPoint.value = '';
  if (observerEntity) props.viewer.entities.remove(observerEntity);
  if (directionArrow) props.viewer.entities.remove(directionArrow);
  visibleEntities.forEach(entity => props.viewer.entities.remove(entity));
  invisibleEntities.forEach(entity => props.viewer.entities.remove(entity));
  observerEntity = null;
  directionArrow = null;
  visibleEntities = [];
  invisibleEntities = [];
  analysisResult.value = null;
  statusMessage.value = '结果已清除';
};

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

defineExpose({ openDialog });
</script>

<style scoped>
.viewshed-dialog {
  position: fixed;
  background: rgba(0, 0, 0, 0.9);
  border-radius: 12px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
  width: 300px;
  color: white;
  z-index: 2000;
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

.input-group {
  margin-bottom: 15px;
}

.input-group label {
  display: block;
  margin-bottom: 5px;
}

.input-group input[type="text"],
.input-group input[type="number"] {
  width: 100%;
  padding: 5px;
  border-radius: 5px;
  border: 1px solid #444;
  background: #34495e;
  color: white;
}

.input-group input[type="range"] {
  width: 100%;
  margin-top: 5px;
}

.calculate-btn,
.clear-btn {
  width: 100%;
  padding: 10px;
  border: none;
  border-radius: 5px;
  color: white;
  cursor: pointer;
  margin-bottom: 10px;
}

.calculate-btn {
  background: #1890ff;
}

.calculate-btn:hover {
  background: #40a9ff;
}

.calculate-btn:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.clear-btn {
  background: #ff4d4f;
}

.clear-btn:hover {
  background: #ff7875;
}

.status-message {
  margin-top: 10px;
  font-size: 14px;
}

.result-box {
  margin-top: 10px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.1);
  border-radius: 5px;
}

.result-box p {
  margin: 5px 0;
  font-size: 14px;
}
</style>