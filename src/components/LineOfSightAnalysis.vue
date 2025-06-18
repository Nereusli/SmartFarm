<template>
  <div
    v-if="isDialogVisible"
    class="los-dialog"
    :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
    @mousedown="startDrag"
  >
    <div class="dialog-header">
      <span>通视分析</span>
      <button class="close-btn" @click="closeDialog">×</button>
    </div>
    <div class="dialog-content">
      <div class="input-group">
        <label>观察点经纬度:</label>
        <input type="text" v-model="observerPoint" placeholder="点击选择观察点" readonly />
      </div>
      <div class="input-group">
        <label>目标点经纬度:</label>
        <input type="text" v-model="targetPoint" placeholder="点击选择目标点" readonly />
      </div>
      <button @click="undoLastPoint" class="undo-btn" :disabled="positions.length === 0">
        撤销上一点
      </button>
      <button @click="calculateLineOfSight" class="calculate-btn" :disabled="!observerPoint || !targetPoint || isCalculating">
        {{ isCalculating ? '计算中...' : '计算通视' }}
      </button>
      <button @click="clearAllEntities" class="clear-btn">清除结果</button>
      <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
      <div v-if="analysisResult" class="result-box">
        <p>是否通视: {{ analysisResult.isVisible ? '是' : '否' }}</p>
        <p>总距离: {{ analysisResult.distance }} 米</p>
        <p v-if="!analysisResult.isVisible">遮挡物高度: {{ analysisResult.obstructionHeight.toFixed(2) }} 米</p>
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
const dialogPosition = ref({ x: 100, y: 100 }); // 对话框位置
let isDragging = false;
let dragOffset = { x: 0, y: 0 };
const dialogWidth = 300;
const dialogHeight = 200;
const statusMessage = ref(''); // 状态提示
const isCalculating = ref(false); // 计算状态

// 通视数据
const observerPoint = ref(''); // 观察点经纬度
const targetPoint = ref(''); // 目标点经纬度
const analysisResult = ref(null); // 分析结果
let observerEntity = null; // 观察点实体
let targetEntity = null; // 目标点实体
let lineEntity = null; // 视线实体
let obstructionEntity = null; // 遮挡点实体
let tipEntity = null; // 提示标签实体
let handler = null;
const positions = ref([]); // 存储点击点的 Cartesian3 坐标

// 工具函数
// 功能：将 Cartesian3 坐标转换为 WGS84 经纬高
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

// 功能：计算两点之间的欧几里得距离
const getPositionDistance = (position1, position2) => {
  if (!position1 || !position2) return 0;
  return Cesium.Cartesian3.distance(position1, position2).toFixed(3);
};

// 功能：检测两点之间的交点（地形或场景对象）
const getIntersections = (startPoint, endPoint) => {
  if (!startPoint || !endPoint) return [];
  const ray = new Cesium.Ray(
    startPoint,
    Cesium.Cartesian3.normalize(
      Cesium.Cartesian3.subtract(endPoint, startPoint, new Cesium.Cartesian3()),
      new Cesium.Cartesian3()
    )
  );
  const intersections = props.viewer.scene.drillPickFromRay(ray) || [];
  return intersections.filter(
    (intersection) =>
      intersection?.position &&
      Cesium.Cartesian3.distance(startPoint, intersection.position) <
      Cesium.Cartesian3.distance(startPoint, endPoint)
  );
};

// 功能：通过地形采样调整点的高度，添加备用逻辑
const adjustPointHeight = async (cartesian) => {
  const terrainProvider = props.viewer.terrainProvider;


  try {
    const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
    const positionsToSample = [cartographic];
    await Cesium.sampleTerrainMostDetailed(terrainProvider, positionsToSample);
    const height = positionsToSample[0].height;
    if (height === undefined || height === null) {
      console.warn('地形高度采样失败，使用原始高度');
      return cartesian;
    }
    return Cesium.Cartesian3.fromRadians(
      cartographic.longitude,
      cartographic.latitude,
      height
    );
  } catch (error) {
    console.error('地形采样失败:', error);
    return cartesian;
  }
};

// 打开对话框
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

  // 测试地形高度采样
  const center = props.viewer.camera.positionWC;
  const cartographic = Cesium.Cartographic.fromCartesian(center);
  try {
    const updated = await Cesium.sampleTerrainMostDetailed(terrainProvider, [cartographic]);
    console.log('✅ 当前中心位置地形高度:', updated[0].height?.toFixed(2) ?? '未知', '米');
  } catch (err) {
    console.error('❌ 地形采样失败:', err);
    statusMessage.value = '地形采样失败，将使用默认高度';
  }

  isDialogVisible.value = true;
  dialogPosition.value = { x: 100, y: 100 };
  statusMessage.value = '请点击选择观察点';
  analysisResult.value = null;
  positions.value = [];
  setupEventHandler();
};

// 关闭对话框
const closeDialog = () => {
  isDialogVisible.value = false;
  clearEventHandler();
  clearAllEntities();
  emit('close');
};

// 设置点击事件监听
const setupEventHandler = () => {
  if (!props.viewer.scene.canvas) {
    statusMessage.value = '场景未加载完成，请稍后再试';
    return;
  }

  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  let isSelectingObserver = true;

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
    positions.value.push(cartesian);

    const positionWGS84 = transformCartesianToWGS84(cartesian);
    const pointStr = `${positionWGS84.lng.toFixed(6)},${positionWGS84.lat.toFixed(6)}`;

    if (isSelectingObserver) {
      observerPoint.value = pointStr;
      updateObserverMarker(cartesian);
      isSelectingObserver = false;
      statusMessage.value = '请选择目标点';
      tipEntity.label.text = '点击选择目标点';
    } else {
      targetPoint.value = pointStr;
      updateTargetMarker(cartesian);
      isSelectingObserver = true;
      statusMessage.value = '点击选择完成，点击计算通视';
      tipEntity.label.text = '点击计算通视';
      clearEventHandler();
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  handler.setInputAction((movement) => {
    const cartesian = props.viewer.scene.pickPosition(movement.endPosition);
    if (!cartesian) return;
    tipEntity.position = cartesian;
    tipEntity.label.text = isSelectingObserver ? '点击选择观察点' : '点击选择目标点';
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);
};

// 更新观察点标记
const updateObserverMarker = (position) => {
  if (observerEntity) props.viewer.entities.remove(observerEntity);
  const cartographic = Cesium.Cartographic.fromCartesian(position);
  const liftedPosition = Cesium.Cartesian3.fromRadians(
    cartographic.longitude,
    cartographic.latitude,
    cartographic.height + 2
  );
  observerEntity = props.viewer.entities.add({
    position: liftedPosition,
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
};

// 更新目标点标记
const updateTargetMarker = (position) => {
  if (targetEntity) props.viewer.entities.remove(targetEntity);
  targetEntity = props.viewer.entities.add({
    position: position,
    point: {
      color: Cesium.Color.BLUE,
      pixelSize: 10,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
    },
    label: {
      text: '目标点',
      font: '12px monospace',
      fillColor: Cesium.Color.BLUE,
      showBackground: true,
      horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
      verticalOrigin: Cesium.VerticalOrigin.TOP,
      pixelOffset: new Cesium.Cartesian2(10, 0),
    },
  });
};

// 撤销上一点
const undoLastPoint = () => {
  if (positions.value.length === 0) return;
  positions.value.pop();
  if (positions.value.length === 0) {
    observerPoint.value = '';
    if (observerEntity) props.viewer.entities.remove(observerEntity);
    observerEntity = null;
    statusMessage.value = '请点击选择观察点';
    tipEntity.label.text = '点击选择观察点';
  } else {
    targetPoint.value = '';
    if (targetEntity) props.viewer.entities.remove(targetEntity);
    targetEntity = null;
    statusMessage.value = '请选择目标点';
    tipEntity.label.text = '点击选择目标点';
  }
  if (lineEntity) props.viewer.entities.remove(lineEntity);
  if (obstructionEntity) props.viewer.entities.remove(obstructionEntity);
  lineEntity = null;
  obstructionEntity = null;
  analysisResult.value = null;
};

// 清除事件监听
const clearEventHandler = () => {
  if (handler) {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
    handler.removeInputAction(Cesium.ScreenSpaceEventType.MOUSE_MOVE);
    handler = null;
  }
  if (tipEntity) {
    props.viewer.entities.remove(tipEntity);
    tipEntity = null;
  }
};

// 计算通视
const calculateLineOfSight = async () => {
  if (!observerPoint.value || !targetPoint.value) {
    statusMessage.value = '请先选择观察点和目标点';
    return;
  }

  isCalculating.value = true;
  statusMessage.value = '正在计算通视结果...';

  try {
    if (positions.value.length < 2) {
      statusMessage.value = '未获取到足够的坐标点，请重新选择';
      return;
    }

    let observerPos = positions.value[0];
    let targetPos = positions.value[1];

    observerPos = await adjustPointHeight(observerPos);
    targetPos = await adjustPointHeight(targetPos);
    const observerCartographic = Cesium.Cartographic.fromCartesian(observerPos);
    observerPos = Cesium.Cartesian3.fromRadians(
      observerCartographic.longitude,
      observerCartographic.latitude,
      observerCartographic.height + 2
    );

    if (!observerPos || !targetPos) {
      statusMessage.value = '坐标无效，请重新选择点';
      return;
    }

    updateObserverMarker(observerPos);
    updateTargetMarker(targetPos);


    // 计算距离
    const distance = getPositionDistance(observerPos, targetPos);
    if (!distance || isNaN(distance)) {
      statusMessage.value = '无法计算距离，请重试';
      return;
    }

    let isVisible = true;
    let obstructionHeight = 0;
    let obstructionPoint = null;

    // 优先使用 drillPickFromRay 检测遮挡
    const intersections = getIntersections(observerPos, targetPos);
    if (intersections.length > 0) {
      isVisible = false;
      const nearestIntersection = intersections.reduce((min, curr) =>
        Cesium.Cartesian3.distance(observerPos, curr.position) < Cesium.Cartesian3.distance(observerPos, min.position) ? curr : min
      );
      obstructionPoint = nearestIntersection.position;
      const cartographic = Cesium.Cartographic.fromCartesian(obstructionPoint);
      obstructionHeight = cartographic?.height || 0;
    } else {
      // 如果没有场景交点，检查地形高度
      const terrainProvider = props.viewer.terrainProvider;
      if (terrainProvider && terrainProvider.ready) {
        const samples = Math.min(50, Math.ceil(parseFloat(distance) / 100)); // 根据距离动态调整采样点
        const startCartographic = Cesium.Cartographic.fromCartesian(observerPos);
        const endCartographic = Cesium.Cartographic.fromCartesian(targetPos);
        const positionsToSample = [];
        for (let i = 0; i <= samples; i++) {
          const lerp = i / samples;
          const lng = Cesium.Math.lerp(startCartographic.longitude, endCartographic.longitude, lerp);
          const lat = Cesium.Math.lerp(startCartographic.latitude, endCartographic.latitude, lerp);
          positionsToSample.push(new Cesium.Cartographic(lng, lat));
        }
        await Cesium.sampleTerrainMostDetailed(terrainProvider, positionsToSample);
        for (let i = 1; i < samples; i++) {
          const height = positionsToSample[i].height;
          if (height === undefined || height === null) continue;
          const samplePos = Cesium.Cartesian3.fromRadians(positionsToSample[i].longitude, positionsToSample[i].latitude, height);
          const observerHeight = Cesium.Cartographic.fromCartesian(observerPos).height;
          const targetHeight = Cesium.Cartographic.fromCartesian(targetPos).height;
          const expectedHeight = Cesium.Math.lerp(observerHeight, targetHeight, i / samples);
          if (height > expectedHeight) {
            isVisible = false;
            obstructionPoint = samplePos;
            obstructionHeight = height;
            break;
          }
        }
      }
    }

    if (lineEntity) props.viewer.entities.remove(lineEntity);
    lineEntity = props.viewer.entities.add({
      polyline: {
        positions: [observerPos, targetPos],
        width: 5,
        material: isVisible ? Cesium.Color.GREEN : Cesium.Color.RED,
        clampToGround: true,
      },
    });

    if (!isVisible && obstructionPoint) {
      if (obstructionEntity) props.viewer.entities.remove(obstructionEntity);
      obstructionEntity = props.viewer.entities.add({
        position: obstructionPoint,
        point: {
          color: Cesium.Color.YELLOW,
          pixelSize: 8,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
        },
        label: {
          text: `遮挡点 (${obstructionHeight.toFixed(2)} m)`,
          font: '14px monospace',
          fillColor: Cesium.Color.YELLOW,
          showBackground: true,
          horizontalOrigin: Cesium.HorizontalOrigin.LEFT,
          verticalOrigin: Cesium.VerticalOrigin.TOP,
          pixelOffset: new Cesium.Cartesian2(10, -10),
        },
      });
    }

    analysisResult.value = {
      isVisible,
      distance,
      obstructionHeight: isVisible ? null : obstructionHeight,
    };

    props.viewer.zoomTo(lineEntity);
    statusMessage.value = '通视分析完成';
  } catch (error) {
    console.error('通视分析失败:', error);
    statusMessage.value = '通视分析失败，请检查地形服务或重试';
  } finally {
    isCalculating.value = false;
  }
};

// 清除所有实体
const clearAllEntities = () => {
  observerPoint.value = '';
  targetPoint.value = '';
  analysisResult.value = null;
  positions.value = [];
  if (observerEntity) props.viewer.entities.remove(observerEntity);
  if (targetEntity) props.viewer.entities.remove(targetEntity);
  if (lineEntity) props.viewer.entities.remove(lineEntity);
  if (obstructionEntity) props.viewer.entities.remove(obstructionEntity);
  if (tipEntity) props.viewer.entities.remove(tipEntity);
  observerEntity = null;
  targetEntity = null;
  lineEntity = null;
  obstructionEntity = null;
  tipEntity = null;
  statusMessage.value = '结果已清除';
};

// 拖拽功能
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

// 暴露方法
defineExpose({ openDialog });
</script>

<style scoped>
.los-dialog {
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

.input-group input {
  width: 100%;
  padding: 5px;
  border-radius: 5px;
  border: 1px solid #444;
  background: #34495e;
  color: white;
}

.calculate-btn,
.undo-btn,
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

.undo-btn {
  background: #ffa940;
}

.undo-btn:hover {
  background: #ffc107;
}

.undo-btn:disabled {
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
```