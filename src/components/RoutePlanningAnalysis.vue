<template>
  <div
    v-if="isDialogVisible"
    class="route-dialog"
    :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
    @mousedown="startDrag"
  >
    <div class="dialog-header">
      <span>路径规划分析</span>
      <button class="close-btn" @click="closeDialog">×</button>
    </div>
    <div class="dialog-content">
      <div class="input-group">
        <label>起点经纬度:</label>
        <input type="text" v-model="startPoint" placeholder="双击选择起点" readonly />
      </div>
      <div class="input-group">
        <label>终点经纬度:</label>
        <input type="text" v-model="endPoint" placeholder="双击选择终点" readonly />
      </div>
      <div class="input-group">
        <label>路径类型:</label>
        <select v-model="pathType">
          <option value="shortest">最短路径</option>
          <option value="flattest">最平坦路径</option>
          <option value="avoidObstacles">避开障碍</option>
        </select>
      </div>
      <button @click="calculatePath" class="calculate-btn" :disabled="!startPoint || !endPoint">
        计算路径
      </button>
      <button @click="clearAllEntities" class="clear-btn">清除路径</button>
      <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
      <p v-if="pathDistance" class="distance-message">路径长度: {{ pathDistance }} 米</p>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium';
import { ref, computed, watch } from 'vue';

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
const pathDistance = ref(null); // 路径长度

// 路径数据
const startPoint = ref('');
const endPoint = ref('');
const pathPositions = ref([]);
let startEntity = null;
let endEntity = null;
let pathEntity = null;
let osmBuildings = null;
const pathType = ref('shortest');
let handler = null;

// 高德地图 API 密钥
const AMAP_API_KEY = 'c4f8673a82a5df936e355a172a9edd06';

// 获取高德地图驾车路径规划
const getGaodeDrivePath = async (startPoint, endPoint, type = 0) => {
  try {
    const response = await fetch(
      `https://restapi.amap.com/v3/direction/driving?` +
        `origin=${startPoint}&` +
        `destination=${endPoint}&` +
        `output=json&` +
        `key=${AMAP_API_KEY}&` +
        `strategy=${type}`
    );

    if (!response.ok) {
      throw new Error('网络请求失败');
    }

    const data = await response.json();
    if (data.status === '1') {
      return data;
    } else {
      throw new Error(data.info || '路径规划失败');
    }
  } catch (error) {
    console.error('获取路径规划失败:', error);
    throw error;
  }
};

// 打开对话框
const openDialog = async () => {
  isDialogVisible.value = true;
  dialogPosition.value = { x: 100, y: 100 };
  statusMessage.value = '';
  pathDistance.value = null;

  // 加载 OSM 建筑数据（用于避开障碍）
  try {
    if (!osmBuildings) {
      osmBuildings = await Cesium.createOsmBuildingsAsync();
      osmBuildings.heightReference = Cesium.HeightReference.RELATIVE_TO_GROUND;
      props.viewer.scene.primitives.add(osmBuildings);
      console.log('OSM 建筑数据已加载');
    }
  } catch (error) {
    console.error('加载 OSM 建筑数据失败:', error);
    statusMessage.value = '加载建筑数据失败，使用默认路径计算';
  }

  setupEventHandler();
};

// 关闭对话框
const closeDialog = () => {
  isDialogVisible.value = false;
  clearEventHandler();
  clearAllEntities();
  if (osmBuildings) {
    props.viewer.scene.primitives.remove(osmBuildings);
    osmBuildings = null;
  }
  emit('close');
};

// 设置双击事件监听
const setupEventHandler = () => {
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  let isSelectingStart = true;

  handler.setInputAction((click) => {
    const pickedPosition = props.viewer.scene.pickPosition(click.position);
    if (Cesium.defined(pickedPosition)) {
      const cartographic = Cesium.Cartographic.fromCartesian(pickedPosition);
      const longitude = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6);
      const latitude = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6);
      const pointStr = `${longitude},${latitude}`;

      if (isSelectingStart) {
        startPoint.value = pointStr;
        updateStartMarker(pickedPosition);
        isSelectingStart = false;
        statusMessage.value = '请选择终点';
      } else {
        endPoint.value = pointStr;
        updateEndMarker(pickedPosition);
        isSelectingStart = true;
        statusMessage.value = '双击选择完成，点击计算路径';
        clearEventHandler();
      }
    } else {
      statusMessage.value = '无效位置，请在地面上双击';
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
};

// 更新起点标记
const updateStartMarker = (position) => {
  if (startEntity) props.viewer.entities.remove(startEntity);
  startEntity = props.viewer.entities.add({
    position: position,
    point: {
      color: Cesium.Color.RED,
      pixelSize: 10,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
    },
  });
};

// 更新终点标记
const updateEndMarker = (position) => {
  if (endEntity) props.viewer.entities.remove(endEntity);
  endEntity = props.viewer.entities.add({
    position: position,
    point: {
      color: Cesium.Color.BLUE,
      pixelSize: 10,
      outlineColor: Cesium.Color.WHITE,
      outlineWidth: 2,
    },
  });
};

// 清除事件监听
const clearEventHandler = () => {
  if (handler) {
    handler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    handler = null;
  }
};

// 计算路径
const calculatePath = async () => {
  if (!startPoint.value || !endPoint.value) return;

  const [startLon, startLat] = startPoint.value.split(',').map(parseFloat);
  const [endLon, endLat] = endPoint.value.split(',').map(parseFloat);

  let path = [];

  try {
    if (pathType.value === 'shortest') {
      // 使用高德地图 API 计算最短路径
      const amapData = await getGaodeDrivePath(`${startLon},${startLat}`, `${endLon},${endLat}`, 10); // 10 表示最短距离
      if (amapData.route && amapData.route.paths && amapData.route.paths.length > 0) {
        const pathPoints = amapData.route.paths[0].steps.reduce((points, step) => {
          const polyline = step.polyline.split(';').map(point => {
            const [lon, lat] = point.split(',').map(parseFloat);
            return Cesium.Cartesian3.fromDegrees(lon, lat, 0);
          });
          return points.concat(polyline);
        }, []);

        // 显示路径长度
        pathDistance.value = amapData.route.paths[0].distance;

        // 结合地形高度调整路径点
        path = await Promise.all(
          pathPoints.map(async position => {
            const cartographic = Cesium.Cartographic.fromCartesian(position);
            let height = 0;
            try {
              const terrainSample = await props.viewer.terrainProvider.sampleTerrainMostDetailed([cartographic]);
              height = terrainSample[0]?.height || 0;
              // if (props.viewer.terrainProvider && typeof props.viewer.terrainProvider.sampleTerrainMostDetailed === 'function') {
              //   const terrainSample = await props.viewer.terrainProvider.sampleTerrainMostDetailed([cartographic]);
              //   height = terrainSample[0]?.height || 0;
              // }
            } catch (error) {
              //console.error('地形采样失败，使用默认高度 0:', error);
              height = 0;
            }
            position.z += height;
            return position;
          })
        );
      } else {
        throw new Error('高德地图未返回有效路径');
      }
    } else {
      // 其他路径类型（最平坦、避开障碍）使用直线插值并调整
      const startPos = Cesium.Cartesian3.fromDegrees(startLon, startLat, 0);
      const endPos = Cesium.Cartesian3.fromDegrees(endLon, endLat, 0);
      const samples = 20; // 减少采样点以提高性能

      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const position = Cesium.Cartesian3.lerp(startPos, endPos, t, new Cesium.Cartesian3());
        const cartographic = Cesium.Cartographic.fromCartesian(position);
        let height = 0;
        try {
          const terrainSample = await props.viewer.terrainProvider.sampleTerrainMostDetailed([cartographic]);
          height = terrainSample[0]?.height || 0;
          // if (props.viewer.terrainProvider && typeof props.viewer.terrainProvider.sampleTerrainMostDetailed === 'function') {
          //   const terrainSample = await props.viewer.terrainProvider.sampleTerrainMostDetailed([cartographic]);
          //   height = terrainSample[0]?.height || 0;
          // }
        } catch (error) {
          //console.error('地形采样失败，使用默认高度 0:', error);
          height = 0;
        }
        position.z += height;
        path.push(position);
      }

      // 根据路径类型调整
      if (pathType.value === 'flattest') {
        // 计算最小坡度路径：动态调整高度以减少坡度变化
        const heights = path.map(p => p.z);
        let smoothedPath = [...path];
        for (let i = 1; i < smoothedPath.length - 1; i++) {
          const prevHeight = smoothedPath[i - 1].z;
          const nextHeight = smoothedPath[i + 1].z;
          smoothedPath[i].z = (prevHeight + nextHeight) / 2; // 平滑处理
        }
        path = smoothedPath;
      } else if (pathType.value === 'avoidObstacles' && osmBuildings) {
        // 检测障碍物并调整路径（尝试横向偏移）
        const safetyHeight = 10; // 安全高度（米）
        const offsetDistance = Cesium.Math.toRadians(0.001); // 横向偏移距离（约100米）
        for (let i = 0; i < path.length; i++) {
          let position = path[i];
          let cartographic = Cesium.Cartographic.fromCartesian(position);
          let attempts = 0;
          const maxAttempts = 2; // 最多尝试两次偏移（左右）

          while (attempts < maxAttempts) {
            const windowPosition = Cesium.SceneTransforms.wgs84ToWindowCoordinates(props.viewer.scene, position);
            if (windowPosition) {
              const picked = props.viewer.scene.pick(windowPosition);
              if (picked && picked.primitive === osmBuildings) {
                const clampedPosition = await props.viewer.scene.clampToHeight(position, [osmBuildings]);
                if (clampedPosition) {
                  const buildingHeight = Cesium.Cartesian3.distance(clampedPosition, position);
                  position.z += buildingHeight + safetyHeight; // 抬高路径

                  // 尝试横向偏移（先向右，再向左）
                  cartographic.longitude += (attempts === 0 ? offsetDistance : -offsetDistance);
                  const newPosition = Cesium.Cartesian3.fromRadians(
                    cartographic.longitude,
                    cartographic.latitude,
                    cartographic.height
                  );
                  const newWindowPosition = Cesium.SceneTransforms.wgs84ToWindowCoordinates(props.viewer.scene, newPosition);
                  const newPicked = newWindowPosition ? props.viewer.scene.pick(newWindowPosition) : null;
                  if (!newPicked || newPicked.primitive !== osmBuildings) {
                    position = newPosition; // 如果偏移后没有障碍，使用新位置
                    break;
                  }
                }
                attempts++;
              } else {
                break; // 没有障碍，直接跳出循环
              }
            } else {
              break;
            }
          }
          path[i] = position;
        }
      }
    }

    pathPositions.value = path;
    visualizePath();
    statusMessage.value = '路径计算完成';
  } catch (error) {
    console.error('路径计算失败:', error);
    statusMessage.value = '路径计算失败，请重试';
  }
};

// 可视化路径
const visualizePath = () => {
  if (pathPositions.value.length) {
    if (pathEntity) props.viewer.entities.remove(pathEntity);
    pathEntity = props.viewer.entities.add({
      polyline: {
        positions: pathPositions.value,
        width: 5,
        material: Cesium.Color.GREEN,
        clampToGround: pathType.value !== 'avoidObstacles', // 避开障碍时不贴地
      },
    });
    props.viewer.zoomTo(pathEntity);
  }
};

// 清除所有实体
const clearAllEntities = () => {
  startPoint.value = '';
  endPoint.value = '';
  pathPositions.value = [];
  pathDistance.value = null;
  if (startEntity) props.viewer.entities.remove(startEntity);
  if (endEntity) props.viewer.entities.remove(endEntity);
  if (pathEntity) props.viewer.entities.remove(pathEntity);
  startEntity = null;
  endEntity = null;
  pathEntity = null;
  statusMessage.value = '路径已清除';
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
.route-dialog {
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

.input-group select {
  width: 100%;
  padding: 5px;
  border-radius: 5px;
  border: 1px solid #444;
  background: #34495e;
  color: white;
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

.distance-message {
  margin-top: 10px;
  font-size: 14px;
  color: #1abc9c;
}
</style>