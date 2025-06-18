<template>
  <div
    ref="panelRef"
    class="disaster-simulation-panel"
    @mousedown="startDrag"
    @mouseup="stopDrag"
    @mousemove="dragPanel"
  >
    <div class="panel-header">
      <h4>火灾模拟</h4>
      <button class="close-btn" @click="closePanel">关闭</button>
    </div>
    <div class="panel-content">
      <div class="disaster-params">
        <label>风向:</label>
        <select v-model="windDirection">
          <option value="east">东</option>
          <option value="south">南</option>
          <option value="west">西</option>
          <option value="north">北</option>
        </select>
      </div>
      <div class="disaster-params">
        <button @click="selectFireOrigin">选择起火点</button>
        <p v-if="fireOrigin">起火点: {{ fireOriginLon }}, {{ fireOriginLat }}</p>
      </div>
      <button @click="startFireSimulation" :disabled="!fireOrigin">开始模拟</button>
      <div v-if="fireWarning" class="warning">
        火灾警告：农地 {{ affectedArea }} 受影响！请立即采取措施。
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import * as Cesium from 'cesium';
import fireImage from '../../assets/image/fire.png';

// 通过 props 接收 viewer 和 farmData
const props = defineProps({
  viewer: {
    type: Object,
    required: true,
  },
  farmData: {
    type: Array,
    required: true,
  },
  close: {
    type: Function,
    required: true,
  },
});

// 定义 emits 用于触发父组件的 close 事件
const emit = defineEmits(['close']);

// 状态变量
const windDirection = ref('east');
const fireOrigin = ref(null);
const fireOriginLon = ref(null);
const fireOriginLat = ref(null);
const fireWarning = ref(false);
const affectedArea = ref('');
let particleSystem = null;
let fireTimer = null;

// 拖拽相关变量
const panelRef = ref(null);
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });

// 打开弹窗
const openDialog = () => {
  console.log('DisasterSimulation 面板已打开');
};

// 关闭弹窗
const closePanel = () => {
  clearSimulation();
  emit('close');
};

// 清除火灾模拟效果
const clearSimulation = () => {
  if (props.viewer) {
    if (particleSystem) {
      props.viewer.scene.primitives.remove(particleSystem);
      particleSystem = null;
    }
    if (fireTimer) {
      clearInterval(fireTimer);
      fireTimer = null;
    }
    fireWarning.value = false;
    affectedArea.value = '';
    props.viewer.scene.requestRender();
    console.log('火灾模拟已清除');
  }
};

// 选择起火点
const selectFireOrigin = () => {
  if (!props.viewer || !props.viewer.scene) {
    console.error('Viewer 或 Scene 未初始化');
    return;
  }

  const handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);
  handler.setInputAction((click) => {
    const cartesian = props.viewer.camera.pickEllipsoid(click.position, props.viewer.scene.globe.ellipsoid);
    if (Cesium.defined(cartesian)) {
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
      fireOrigin.value = cartesian;
      fireOriginLon.value = Cesium.Math.toDegrees(cartographic.longitude).toFixed(3);
      fireOriginLat.value = Cesium.Math.toDegrees(cartographic.latitude).toFixed(3);
      console.log(`起火点: ${fireOriginLon.value}, ${fireOriginLat.value}`);
    } else {
      console.warn('未拾取到有效位置');
    }
    handler.destroy();
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
};

// 开始火灾模拟
const startFireSimulation = async () => {
  if (!props.viewer || !props.viewer.scene) {
    console.error('Viewer 或 Scene 未初始化');
    return;
  }
  if (!fireOrigin.value) {
    console.error('未选择起火点');
    return;
  }

  await waitForViewerReady();
  clearSimulation();

  const windSpeed = 5; // 固定风速 5m/s
  const windVectors = {
    east: new Cesium.Cartesian3(windSpeed, 0, 0),
    south: new Cesium.Cartesian3(0, -windSpeed, 0),
    west: new Cesium.Cartesian3(-windSpeed, 0, 0),
    north: new Cesium.Cartesian3(0, windSpeed, 0),
  };
  const windVector = windVectors[windDirection.value];

  const fireUpdate = (particle, dt) => {
    particle.velocity = Cesium.Cartesian3.add(particle.velocity, windVector, particle.velocity);
    const distance = Cesium.Cartesian3.distance(props.viewer.scene.camera.position, particle.position);
    particle.endColor.alpha = distance > 50000 ? 0.0 : 1.0 / (distance / 50000 + 0.1);
  };

  try {
    particleSystem = new Cesium.ParticleSystem({
      modelMatrix: new Cesium.Matrix4.fromTranslation(fireOrigin.value),
      minimumSpeed: 1.0,
      maximumSpeed: 5.0,
      lifetime: 30.0,
      emitter: new Cesium.CircleEmitter(100.0),
      startScale: 1.0,
      endScale: 5.0,
      image: fireImage,
      emissionRate: 1000.0,
      startColor: Cesium.Color.RED.withAlpha(0.8),
      endColor: Cesium.Color.ORANGE.withAlpha(0.2),
      minimumImageSize: new Cesium.Cartesian2(10.0, 10.0),
      maximumImageSize: new Cesium.Cartesian2(20.0, 20.0),
      updateCallback: fireUpdate,
    });
    props.viewer.scene.primitives.add(particleSystem);
    props.viewer.scene.requestRender();
    console.log('火灾粒子系统已创建');

    const startTime = new Date().getTime() / 1000;
    fireTimer = setInterval(async () => {
      const elapsedTime = (new Date().getTime() / 1000) - startTime;
      const fireExtent = await simulateFireSpread(fireOrigin.value, elapsedTime);
      await checkFireImpact(fireExtent);
    }, 1000);
  } catch (error) {
    console.error('火灾模拟初始化失败:', error);
  }
};

// 模拟火灾蔓延
const simulateFireSpread = async (origin, time) => {
  const spreadRate = 10; // 固定蔓延速度 10m/s
  const cartographic = Cesium.Cartographic.fromCartesian(origin);
  const extent = new Cesium.Rectangle();
  extent.west = cartographic.longitude - Cesium.Math.toRadians(spreadRate * time / 6378137);
  extent.east = cartographic.longitude + Cesium.Math.toRadians(spreadRate * time / 6378137);
  extent.south = cartographic.latitude - Cesium.Math.toRadians(spreadRate * time / 6378137);
  extent.north = cartographic.latitude + Cesium.Math.toRadians(spreadRate * time / 6378137);
  return extent;
};

// 检查火灾对农田的影响
const checkFireImpact = async (fireExtent) => {
  fireWarning.value = false;
  affectedArea.value = '';
  for (const farm of props.farmData) {
    if (!farm.geometry || !farm.geometry.coordinates || !farm.geometry.coordinates[0]) {
      console.warn(`农地数据格式错误: ${JSON.stringify(farm)}`);
      continue;
    }
    const farmCoords = farm.geometry.coordinates[0].map(coord =>
      Cesium.Cartographic.fromDegrees(coord[0], coord[1])
    );
    if (farmCoords.some(coord => Cesium.Rectangle.contains(fireExtent, coord))) {
      fireWarning.value = true;
      affectedArea.value = farm.properties?.name || '未知农地';
      console.log(`火灾影响农地: ${affectedArea.value}`);
      break;
    }
  }
};

// 等待 Viewer 场景加载完成
const waitForViewerReady = async () => {
  return new Promise((resolve) => {
    const checkReady = () => {
      if (props.viewer.scene.isReady()) {
        console.log('Viewer 场景已准备就绪');
        resolve();
      } else {
        console.log('Viewer 场景未就绪，等待 100ms...');
        setTimeout(checkReady, 100);
      }
    };
    checkReady();
  });
};

// 拖拽功能
const startDrag = (event) => {
  if (event.target.classList.contains('panel-header')) {
    isDragging.value = true;
    const rect = panelRef.value.getBoundingClientRect();
    dragOffset.value = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }
};

const dragPanel = (event) => {
  if (isDragging.value) {
    const panel = panelRef.value;
    let newLeft = event.clientX - dragOffset.value.x;
    let newTop = event.clientY - dragOffset.value.y;

    // 限制拖拽范围，避免超出屏幕
    const maxX = window.innerWidth - panel.offsetWidth;
    const maxY = window.innerHeight - panel.offsetHeight;
    newLeft = Math.max(0, Math.min(newLeft, maxX));
    newTop = Math.max(0, Math.min(newTop, maxY));

    panel.style.left = `${newLeft}px`;
    panel.style.top = `${newTop}px`;
  }
};

const stopDrag = () => {
  isDragging.value = false;
};

// 初始化时打开面板
onMounted(async () => {
  await waitForViewerReady();
  openDialog();
  // 初始化面板位置
  if (panelRef.value) {
    panelRef.value.style.position = 'absolute';
    panelRef.value.style.left = 'auto';
    panelRef.value.style.right = '20px';
    panelRef.value.style.top = '60px';
  }
});

// 组件卸载时清理效果
onUnmounted(() => {
  clearSimulation();
  console.log('DisasterSimulation 组件已卸载');
});

// 暴露 openDialog 方法给父组件
defineExpose({
  openDialog,
});
</script>

<style scoped>
.disaster-simulation-panel {
  position: absolute;
  background: linear-gradient(135deg, rgba(50, 50, 50, 0.9), rgba(20, 20, 20, 0.9));
  color: #fff;
  padding: 15px;
  border-radius: 8px;
  border: 1px solid #ff4500; /* 火焰橙色边框 */
  box-shadow: 0 0 15px rgba(255, 69, 0, 0.5); /* 火焰光晕 */
  z-index: 1000;
  min-width: 220px;
  cursor: move; /* 指示可拖拽 */
  transition: box-shadow 0.3s ease;
}

.disaster-simulation-panel:hover {
  box-shadow: 0 0 20px rgba(255, 69, 0, 0.7); /* 悬浮时增强光晕 */
}

.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  background: linear-gradient(90deg, #ff4500, #ff8c00); /* 火焰渐变 */
  padding: 8px;
  border-radius: 5px;
}

.panel-header h4 {
  margin: 0;
  font-size: 18px;
  font-weight: bold;
  color: #fff;
  text-shadow: 0 0 5px rgba(255, 165, 0, 0.8); /* 文字火焰光晕 */
}

.close-btn {
  background: #ff4444;
  border: none;
  padding: 6px 12px;
  cursor: pointer;
  color: #fff;
  border-radius: 4px;
  font-size: 14px;
  transition: background 0.2s ease, transform 0.2s ease;
}

.close-btn:hover {
  background: #cc0000;
  transform: scale(1.05);
}

.panel-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.disaster-params {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.disaster-params label {
  font-size: 14px;
  font-weight: 500;
  color: #ffd700; /* 金黄色，增加科技感 */
}

.disaster-params select {
  background: #333;
  color: #fff;
  border: 1px solid #ff4500;
  padding: 6px;
  border-radius: 4px;
  font-size: 14px;
  transition: border-color 0.2s ease;
}

.disaster-params select:hover {
  border-color: #ff8c00;
}

.disaster-params p {
  margin: 5px 0;
  font-size: 12px;
  color: #ccc;
}

.panel-content button {
  background: linear-gradient(90deg, #ff4500, #ff8c00); /* 火焰渐变 */
  border: none;
  padding: 8px;
  color: #fff;
  cursor: pointer;
  border-radius: 4px;
  font-size: 14px;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.panel-content button:hover {
  transform: scale(1.05);
  box-shadow: 0 0 10px rgba(255, 69, 0, 0.5);
}

.panel-content button:disabled {
  background: #666;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.warning {
  color: #ff4444;
  font-size: 14px;
  font-weight: bold;
  margin-top: 10px;
  animation: blink 1.5s infinite; /* 闪烁动画 */
  text-shadow: 0 0 5px rgba(255, 69, 0, 0.8);
}

@keyframes blink {
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}
</style>