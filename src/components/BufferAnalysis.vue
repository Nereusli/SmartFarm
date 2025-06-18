<template>
  <div
    v-if="isDialogVisible"
    class="buffer-dialog"
    :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
    @mousedown="startDrag"
  >
    <div class="dialog-header">
      <span>缓冲区分析</span>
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
          :class="{ active: activeTab === 'shp' }"
          @click="activeTab = 'shp'"
        >
          上传 SHP 文件
        </button>
      </div>

      <!-- 手动绘制模式 -->
      <div v-if="activeTab === 'draw'" class="tab-content">
        <div class="input-group">
          <label>几何类型:</label>
          <select v-model="geometryType">
            <option value="point">点</option>
            <option value="line">线</option>
            <option value="polygon">面</option>
          </select>
        </div>
        <div class="input-group">
          <label>几何信息:</label>
          <input type="text" v-model="geometryInfo" placeholder="点击绘制几何" readonly />
        </div>
        <div class="input-group">
          <label>缓冲区半径 (米):</label>
          <input type="number" v-model.number="bufferRadius" placeholder="输入半径 (米)" min="1" />
        </div>
        <button @click="startDrawing" class="action-btn">开始绘制</button>
        <button @click="calculateBufferFromDraw" class="calculate-btn" :disabled="!geometryInfo || !bufferRadius">
          生成缓冲区
        </button>
        <button @click="clearDrawing" class="clear-btn">清除绘制</button>
      </div>

      <!-- 上传 SHP 文件模式 -->
      <div v-if="activeTab === 'shp'" class="tab-content">
        <div class="input-group">
          <label>上传 SHP 文件:</label>
          <input type="file" accept=".shp" @change="handleFileUpload" />
        </div>
        <div class="input-group">
          <label>缓冲区半径 (米):</label>
          <input type="number" v-model.number="bufferRadius" placeholder="输入半径 (米)" min="1" />
        </div>
        <button @click="calculateBufferFromShp" class="calculate-btn" :disabled="shpFeatures.length === 0 || !bufferRadius">
          生成缓冲区
        </button>
        <button @click="clearShpData" class="clear-btn">清除数据</button>
      </div>

      <!-- 状态信息 -->
      <p v-if="statusMessage" class="status-message">{{ statusMessage }}</p>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium';
import { ref } from 'vue';
import shp from 'shpjs';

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

// 选项卡状态
const activeTab = ref('draw'); // 默认显示手动绘制模式

// 手动绘制模式相关
const geometryType = ref('point'); // 几何类型：点、线、面
const geometryInfo = ref(''); // 几何信息（显示用）
const bufferRadius = ref(100); // 缓冲区半径（默认 100 米）
let positions = ref([]); // 存储绘制的 Cartesian3 坐标
let geometryEntities = ref([]); // 存储绘制的几何实体
let bufferEntities = ref([]); // 存储缓冲区实体
let handler = null;

// SHP 文件模式相关
const shpFeatures = ref([]); // 存储解析后的 SHP 特征
let shpEntities = ref([]); // 存储 SHP 数据对应的实体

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
  clearShpData();
  activeTab.value = 'draw';
  geometryType.value = 'point';
  bufferRadius.value = 100;
  geometryInfo.value = '';
  positions.value = [];
  shpFeatures.value = [];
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
// 功能：初始化绘制状态，清除现有内容，提示用户开始绘制
const startDrawing = () => {
  clearDrawing(); // 清除现有绘制内容
  positions.value = []; // 重置坐标数组
  geometryInfo.value = ''; // 清空几何信息
  statusMessage.value = `请点击绘制${geometryType.value === 'point' ? '点' : geometryType.value === 'line' ? '线（2点完成）' : '面（右键结束）'}`; // 提示绘制类型
  setupEventHandlerForDrawing(); // 设置鼠标事件监听
};

// 设置绘制的事件监听
// 功能：监听鼠标左键和右键，处理点、线、面的绘制逻辑
const setupEventHandlerForDrawing = () => {
  // 检查场景画布是否加载
  if (!props.viewer.scene.canvas) {
    statusMessage.value = '场景未加载完成，请稍后再试';
    return;
  }

  // 创建 Cesium 事件处理器
  handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

  // 左键点击：添加点并实时更新几何
  handler.setInputAction((click) => {
    // 使用 pickPosition 获取点击位置的 3D 坐标（包含地形高度）
    const cartesian = props.viewer.scene.pickPosition(click.position);
    if (!cartesian) {
      statusMessage.value = '无法拾取位置，请调整视角或确保点击地面';
      return;
    }

    positions.value.push(cartesian); // 添加坐标到数组
    console.log('添加点:', transformCartesianToWGS84(cartesian)); // 调试：记录坐标

    // 更新几何信息：显示所有点的经纬度
    const coords = positions.value.map((pos) => {
      const wgs84 = transformCartesianToWGS84(pos);
      return `${wgs84.lng.toFixed(6)},${wgs84.lat.toFixed(6)}`;
    });
    geometryInfo.value = coords.join(' | ');

    if (geometryType.value === 'point') {
      // 点：点击一次完成
      const positionWGS84 = transformCartesianToWGS84(cartesian);
      geometryInfo.value = `${positionWGS84.lng.toFixed(6)},${positionWGS84.lat.toFixed(6)}`;
      updateGeometryEntity(); // 渲染点
      clearEventHandler(); // 清除事件监听
      statusMessage.value = '点绘制完成，请输入半径并生成缓冲区';
    } else if (geometryType.value === 'line') {
      // 线：2 个点自动完成
      updateGeometryEntity(); // 实时渲染点或线
      if (positions.value.length === 1) {
        statusMessage.value = '已绘制 1 个点，请点击添加第 2 个点';
      } else if (positions.value.length === 2) {
        statusMessage.value = '线绘制完成，请输入半径并生成缓冲区';
        clearEventHandler(); // 自动结束绘制
      }
    } else if (geometryType.value === 'polygon') {
      // 面：至少 3 个点，右键结束
      updateGeometryEntity(); // 实时渲染点、线或面
      if (positions.value.length === 1) {
        statusMessage.value = '已绘制 1 个点，请继续添加点';
      } else if (positions.value.length === 2) {
        statusMessage.value = '已绘制 2 个点，请继续添加点或右键结束';
      } else {
        statusMessage.value = `已绘制 ${positions.value.length} 个点，右键结束绘制（需至少 3 点）`;
      }
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // 右键点击：仅对面有效，结束绘制
  handler.setInputAction(() => {
    if (geometryType.value === 'polygon' && positions.value.length >= 3) {
      clearEventHandler(); // 清除事件监听
      statusMessage.value = '面绘制完成，请输入半径并生成缓冲区';
    } else if (geometryType.value === 'polygon') {
      statusMessage.value = '点数不足，需至少 3 个点';
    }
    // 线绘制无需右键，忽略右键事件
  }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
};

// 更新绘制的几何实体
// 功能：根据点数和几何类型，实时渲染点、线或面，确保贴合地形
const updateGeometryEntity = () => {
  // 移除现有几何实体
  geometryEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
  geometryEntities.value = [];

  if (geometryType.value === 'point' && positions.value.length === 1) {
    // 点：渲染单个点（pickPosition 已包含地形高度）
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
  } else if (geometryType.value === 'line') {
    if (positions.value.length === 1) {
      // 线：1 个点时渲染起点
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
    } else if (positions.value.length >= 2) {
      // 线：2 个点渲染折线，贴合地形
      const entity = props.viewer.entities.add({
        polyline: {
          positions: positions.value,
          width: 3,
          material: Cesium.Color.ORANGE,
          clampToGround: true, // 确保线贴合地形表面
        },
      });
      geometryEntities.value.push(entity);
    }
  } else if (geometryType.value === 'polygon') {
    if (positions.value.length === 1) {
      // 面：1 个点时渲染点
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
      // 面：2 个点时渲染临时线，贴合地形
      const entity = props.viewer.entities.add({
        polyline: {
          positions: positions.value,
          width: 3,
          material: Cesium.Color.ORANGE,
          clampToGround: true, // 确保临时线贴地
        },
      });
      geometryEntities.value.push(entity);
    } else if (positions.value.length >= 3) {
      // 面：3 个点及以上渲染多边形，贴合地形
      const entity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions.value),
          material: Cesium.Color.ORANGE.withAlpha(0.5),
          outline: true,
          outlineColor: Cesium.Color.ORANGE,
          outlineWidth: 2,
          clampToGround: true, // 确保多边形贴合地形
        },
      });
      geometryEntities.value.push(entity);
    }
  }
};

// 从绘制生成缓冲区
// 功能：为点、线、面生成缓冲区，确保所有缓冲区贴合地形表面
const calculateBufferFromDraw = async () => {
  // 验证输入：需要几何信息和有效半径
  if (!geometryInfo.value || !bufferRadius.value || bufferRadius.value <= 0) {
    statusMessage.value = '请先绘制几何并输入有效的半径';
    return;
  }

  statusMessage.value = '正在查询地形高度...'; // 提示地形采样

  try {
    // 清除现有缓冲区实体
    bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
    bufferEntities.value = [];

    // 获取地形提供者（确保地形服务可用）
    const terrainProvider = props.viewer.terrainProvider;
    if (!terrainProvider) {
      console.error('地形服务不可用');
      
    }

    if (geometryType.value === 'point') {
      // 点缓冲区：生成圆形缓冲区，贴合地形
      const center = positions.value[0];
      // 生成圆形缓冲区坐标
      let positionsBuffer = createCircularBuffer(center, bufferRadius.value);
      // 为每个边界点采样地形高度
      const cartographics = positionsBuffer.map((pos) =>
        Cesium.Cartographic.fromCartesian(pos)
      );
      await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
      positionsBuffer = cartographics.map((cartographic) =>
        Cesium.Cartesian3.fromRadians(
          cartographic.longitude,
          cartographic.latitude,
          cartographic.height
        )
      );
      // 创建缓冲区实体
      const bufferEntity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
          material: Cesium.Color.YELLOW.withAlpha(0.3),
          outline: true,
          outlineColor: Cesium.Color.YELLOW,
          outlineWidth: 2,
          clampToGround: true, // 确保缓冲区贴地
        },
      });
      bufferEntities.value.push(bufferEntity);
      props.viewer.zoomTo(bufferEntity);
    } else if (geometryType.value === 'line') {
      // 线缓冲区：为点和线段生成缓冲区，贴合地形
      // 为每个点生成圆形缓冲区
      for (const point of positions.value) {
        let positionsBuffer = createCircularBuffer(point, bufferRadius.value);
        // 采样地形高度
        const cartographics = positionsBuffer.map((pos) =>
          Cesium.Cartographic.fromCartesian(pos)
        );
        await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
        positionsBuffer = cartographics.map((cartographic) =>
          Cesium.Cartesian3.fromRadians(
            cartographic.longitude,
            cartographic.latitude,
            cartographic.height
          )
        );
        // 创建缓冲区实体
        const bufferEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
            material: Cesium.Color.YELLOW.withAlpha(0.3),
            outline: true,
            outlineColor: Cesium.Color.YELLOW,
            outlineWidth: 2,
            clampToGround: true, // 确保圆形缓冲区贴地
          },
        });
        bufferEntities.value.push(bufferEntity);
      }
      // 为每段线生成矩形缓冲区
      for (let i = 0; i < positions.value.length - 1; i++) {
        let bufferPositions = createLineBuffer(
          positions.value[i],
          positions.value[i + 1],
          bufferRadius.value
        );
        // 采样地形高度
        const cartographics = bufferPositions.map((pos) =>
          Cesium.Cartographic.fromCartesian(pos)
        );
        await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
        bufferPositions = cartographics.map((cartographic) =>
          Cesium.Cartesian3.fromRadians(
            cartographic.longitude,
            cartographic.latitude,
            cartographic.height
          )
        );
        // 创建缓冲区实体
        const bufferEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(bufferPositions),
            material: Cesium.Color.YELLOW.withAlpha(0.3),
            outline: true,
            outlineColor: Cesium.Color.YELLOW,
            outlineWidth: 2,
            clampToGround: true, // 确保矩形缓冲区贴地
          },
        });
        bufferEntities.value.push(bufferEntity);
      }
      props.viewer.zoomTo(bufferEntities.value);
    } else if (geometryType.value === 'polygon') {
      // 面缓冲区：扩展多边形，贴合地形
      let expandedPositions = expandPolygon(positions.value, bufferRadius.value);
      // 采样地形高度
      const cartographics = expandedPositions.map((pos) =>
        Cesium.Cartographic.fromCartesian(pos)
      );
      await Cesium.sampleTerrainMostDetailed(terrainProvider, cartographics);
      expandedPositions = cartographics.map((cartographic) =>
        Cesium.Cartesian3.fromRadians(
          cartographic.longitude,
          cartographic.latitude,
          cartographic.height
        )
      );
      // 创建缓冲区实体
      const bufferEntity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(expandedPositions),
          material: Cesium.Color.YELLOW.withAlpha(0.3),
          outline: true,
          outlineColor: Cesium.Color.YELLOW,
          outlineWidth: 2,
          clampToGround: true, // 确保扩展多边形贴地
        },
      });
      bufferEntities.value.push(bufferEntity);
      props.viewer.zoomTo(bufferEntity);
    }

    statusMessage.value = `缓冲区生成完成，半径: ${bufferRadius.value} 米`;
  } catch (error) {
    console.error('缓冲区生成失败:', error);
    statusMessage.value = '缓冲区生成失败，请检查地形服务或重试';
  }
};

// 清除绘制
// 功能：移除几何和缓冲区实体，重置绘制状态
const clearDrawing = () => {
  geometryInfo.value = ''; // 清空几何信息
  positions.value = []; // 清空坐标
  geometryEntities.value.forEach((entity) => props.viewer.entities.remove(entity)); // 移除几何实体
  bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity)); // 移除缓冲区实体
  geometryEntities.value = []; // 重置几何实体数组
  bufferEntities.value = []; // 重置缓冲区实体数组
  clearEventHandler(); // 清除事件监听
  statusMessage.value = '绘制已清除';
};



// --- SHP 文件模式 ---

// 处理 SHP 文件上传
// 功能：读取用户上传的 SHP 文件，解析为 GeoJSON 格式，并触发场景加载
// 参数：event - 文件输入事件，包含用户选择的文件
// 输出：将解析后的特征存储在 shpFeatures 中，并调用 loadShpToScene 渲染
const handleFileUpload = async (event) => {
  // 获取用户选择的文件（只取第一个文件）
  const file = event.target.files[0];
  // 检查文件是否有效
  if (!file) {
    statusMessage.value = '请选择 SHP 文件';
    return;
  }

  // 提示用户文件正在解析
  statusMessage.value = '正在解析 SHP 文件...';

  try {
    // 将文件读取为 ArrayBuffer（二进制数据）
    const arrayBuffer = await file.arrayBuffer();
    // 使用 shpjs 解析 SHP 文件，转换为 GeoJSON 格式
    const geojson = await shp.parseShp(arrayBuffer);
    // 规范化 GeoJSON 数据：确保 shpFeatures 是特征数组
    // 如果 geojson 是数组，直接使用；否则尝试获取 features 属性
    shpFeatures.value = Array.isArray(geojson) ? geojson : geojson.features || [];
    // 将解析后的特征加载到 Cesium 场景
    loadShpToScene();
    // 提示解析成功及特征数量
    statusMessage.value = `SHP 文件加载完成，共 ${shpFeatures.value.length} 个特征`;
  } catch (error) {
    // 捕获解析错误（如文件格式错误或缺少配套文件）
    console.error('SHP 文件解析失败:', error);
    statusMessage.value = 'SHP 文件解析失败，请检查文件格式';
  }
};

// 将 SHP 数据加载到场景
// 功能：将解析后的 GeoJSON 特征转换为 Cesium 实体，渲染到 3D 场景
// 输入：shpFeatures - 存储 GeoJSON 特征的响应式数组
// 输出：在 Cesium 场景中显示点、线或面实体，并缩放到可见范围
const loadShpToScene = () => {
  // 清除现有 SHP 实体
  shpEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
  shpEntities.value = [];

  // 遍历每个 GeoJSON 特征
  shpFeatures.value.forEach((feature) => {
    // 获取特征的几何信息
    const geometry = feature.geometry;
    // 处理点几何
    if (geometry.type === 'Point') {
      // 提取点坐标（经度、纬度）
      const coords = geometry.coordinates;
      // 将经纬度转换为 Cesium 的 Cartesian3 坐标
      const position = Cesium.Cartesian3.fromDegrees(coords[0], coords[1]);
      // 创建点实体（橙色点，带白色边框）
      const entity = props.viewer.entities.add({
        position: position,
        point: {
          color: Cesium.Color.ORANGE,
          pixelSize: 10,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
        },
      });
      // 将实体添加到 shpEntities 数组
      shpEntities.value.push(entity);
    } else if (geometry.type === 'LineString') {
      // 处理线几何
      // 将每个坐标点转换为 Cartesian3 坐标
      const positions = geometry.coordinates.map((coord) =>
        Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
      );
      // 创建线实体（橙色折线）
      const entity = props.viewer.entities.add({
        polyline: {
          positions: positions,
          width: 3,
          material: Cesium.Color.ORANGE,
        },
      });
      // 将实体添加到 shpEntities 数组
      shpEntities.value.push(entity);
    } else if (geometry.type === 'Polygon') {
      // 处理面几何
      // 提取多边形外环坐标（geometry.coordinates[0] 是外环）
      const positions = geometry.coordinates[0].map((coord) =>
        Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
      );
      // 创建面实体（橙色半透明多边形，带橙色边框）
      const entity = props.viewer.entities.add({
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions),
          material: Cesium.Color.ORANGE.withAlpha(0.5),
          outline: true,
          outlineColor: Cesium.Color.ORANGE,
          outlineWidth: 2,
        },
      });
      // 将实体添加到 shpEntities 数组
      shpEntities.value.push(entity);
    }
  });

  // 如果有实体，缩放到实体可见范围
  if (shpEntities.value.length > 0) {
    props.viewer.zoomTo(shpEntities.value);
  }
};

// 从 SHP 文件生成缓冲区
// 功能：为 SHP 文件中的点、线、面生成缓冲区，并渲染到 Cesium 场景
// 输入：shpFeatures - GeoJSON 特征数组，bufferRadius - 缓冲区半径
// 输出：在场景中显示黄色半透明缓冲区实体，并缩放到可见范围
const calculateBufferFromShp = () => {
  // 检查输入有效性：需要有特征且半径大于 0
  if (shpFeatures.value.length === 0 || !bufferRadius.value || bufferRadius.value <= 0) {
    statusMessage.value = '请先上传 SHP 文件并输入有效的半径';
    return;
  }

  // 提示用户正在生成缓冲区
  statusMessage.value = '正在生成缓冲区...';

  try {
    // 清除现有缓冲区实体
    bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
    bufferEntities.value = [];

    // 遍历每个 GeoJSON 特征
    shpFeatures.value.forEach((feature) => {
      const geometry = feature.geometry;
      if (geometry.type === 'Point') {
        // 点缓冲区：生成圆形缓冲区
        // 将点坐标转换为 Cartesian3
        const position = Cesium.Cartesian3.fromDegrees(geometry.coordinates[0], geometry.coordinates[1]);
        // 计算圆形缓冲区坐标
        const positionsBuffer = createCircularBuffer(position, bufferRadius.value);
        // 创建缓冲区实体（黄色半透明多边形）
        const bufferEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
            material: Cesium.Color.YELLOW.withAlpha(0.3),
            outline: true,
            outlineColor: Cesium.Color.YELLOW,
            outlineWidth: 2,
          },
        });
        // 将缓冲区实体添加到 bufferEntities
        bufferEntities.value.push(bufferEntity);
      } else if (geometry.type === 'LineString') {
        // 线缓冲区：为每个点和线段生成缓冲区
        // 将线坐标转换为 Cartesian3 数组
        const positions = geometry.coordinates.map((coord) =>
          Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
        );
        // 为每个点生成圆形缓冲区
        positions.forEach((point, index) => {
          const positionsBuffer = createCircularBuffer(point, bufferRadius.value);
          const bufferEntity = props.viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
              material: Cesium.Color.YELLOW.withAlpha(0.3),
              outline: true,
              outlineColor: Cesium.Color.YELLOW,
              outlineWidth: 2,
            },
          });
          bufferEntities.value.push(bufferEntity);
        });
        // 为每段线生成矩形缓冲区
        for (let i = 0; i < positions.length - 1; i++) {
          const bufferPositions = createLineBuffer(positions[i], positions[i + 1], bufferRadius.value);
          const bufferEntity = props.viewer.entities.add({
            polygon: {
              hierarchy: new Cesium.PolygonHierarchy(bufferPositions),
              material: Cesium.Color.YELLOW.withAlpha(0.3),
              outline: true,
              outlineColor: Cesium.Color.YELLOW,
              outlineWidth: 2,
            },
          });
          bufferEntities.value.push(bufferEntity);
        }
      } else if (geometry.type === 'Polygon') {
        // 面缓冲区：扩展多边形
        // 提取多边形外环坐标并转换为 Cartesian3
        const positions = geometry.coordinates[0].map((coord) =>
          Cesium.Cartesian3.fromDegrees(coord[0], coord[1])
        );
        // 计算扩展后的多边形坐标
        const expandedPositions = expandPolygon(positions, bufferRadius.value);
        // 创建缓冲区实体（黄色半透明多边形）
        const bufferEntity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(expandedPositions),
            material: Cesium.Color.YELLOW.withAlpha(0.3),
            outline: true,
            outlineColor: Cesium.Color.YELLOW,
            outlineWidth: 2,
          },
        });
        // 将缓冲区实体添加到 bufferEntities
        bufferEntities.value.push(bufferEntity);
      }
    });

    // 缩放到缓冲区实体可见范围
    props.viewer.zoomTo(bufferEntities.value);
    // 提示缓冲区生成成功
    statusMessage.value = `缓冲区生成完成，半径: ${bufferRadius.value} 米`;
  } catch (error) {
    // 捕获缓冲区生成错误（如坐标无效或渲染失败）
    console.error('缓冲区生成失败:', error);
    statusMessage.value = '缓冲区生成失败，请重试';
  }
};

// 清除 SHP 数据
// 功能：移除 SHP 特征、实体和缓冲区，重置相关状态
// 输出：清空 shpFeatures、shpEntities 和 bufferEntities，更新状态提示
const clearShpData = () => {
  // 清空 GeoJSON 特征数组
  shpFeatures.value = [];
  // 移除所有 SHP 实体
  shpEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
  // 移除所有缓冲区实体
  bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
  // 重置实体数组
  shpEntities.value = [];
  bufferEntities.value = [];
  // 提示用户数据已清除
  statusMessage.value = 'SHP 数据已清除';
};

// --- 缓冲区计算工具函数 ---

// 创建点缓冲区（圆形）
const createCircularBuffer = (center, radius) => {
  const ellipsoid = Cesium.Ellipsoid.WGS84;
  const cartographic = ellipsoid.cartesianToCartographic(center);
  const positions = [];
  const steps = 64;
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const point = Cesium.Cartesian3.fromDegrees(
      Cesium.Math.toDegrees(cartographic.longitude) + (radius * Math.cos(angle)) / 111000,
      Cesium.Math.toDegrees(cartographic.latitude) + (radius * Math.sin(angle)) / 111000,
      cartographic.height
    );
    positions.push(point);
  }
  return positions;
};

// 创建线缓冲区
const createLineBuffer = (start, end, radius) => {
  const ellipsoid = Cesium.Ellipsoid.WGS84;
  const startCartographic = ellipsoid.cartesianToCartographic(start);
  const endCartographic = ellipsoid.cartesianToCartographic(end);
  const startLon = Cesium.Math.toDegrees(startCartographic.longitude);
  const startLat = Cesium.Math.toDegrees(startCartographic.latitude);
  const endLon = Cesium.Math.toDegrees(endCartographic.longitude);
  const endLat = Cesium.Math.toDegrees(endCartographic.latitude);
  const height = startCartographic.height;

  const dx = endLon - startLon;
  const dy = endLat - startLat;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length === 0) return [];

  const nx = -dy / length;
  const ny = dx / length;
  const offset = radius / 111000;

  const positions = [
    Cesium.Cartesian3.fromDegrees(startLon + nx * offset, startLat + ny * offset, height),
    Cesium.Cartesian3.fromDegrees(endLon + nx * offset, endLat + ny * offset, height),
    Cesium.Cartesian3.fromDegrees(endLon - nx * offset, endLat - ny * offset, height),
    Cesium.Cartesian3.fromDegrees(startLon - nx * offset, startLat - ny * offset, height),
  ];

  return positions;
};

// 扩展多边形（面缓冲区）
const expandPolygon = (positions, radius) => {
  const ellipsoid = Cesium.Ellipsoid.WGS84;
  const cartographics = positions.map((pos) => ellipsoid.cartesianToCartographic(pos));
  const expandedPositions = [];
  const offset = radius / 111000;

  for (let i = 0; i < cartographics.length; i++) {
    const current = cartographics[i];
    const lon = Cesium.Math.toDegrees(current.longitude);
    const lat = Cesium.Math.toDegrees(current.latitude);
    const height = current.height;

    const prev = cartographics[i === 0 ? cartographics.length - 1 : i - 1];
    const next = cartographics[i === cartographics.length - 1 ? 0 : i + 1];

    const dx1 = Cesium.Math.toDegrees(current.longitude - prev.longitude);
    const dy1 = Cesium.Math.toDegrees(current.latitude - prev.latitude);
    const dx2 = Cesium.Math.toDegrees(next.longitude - current.longitude);
    const dy2 = Cesium.Math.toDegrees(next.latitude - current.latitude);

    const n1x = -dy1 / Math.sqrt(dx1 * dx1 + dy1 * dy1);
    const n1y = dx1 / Math.sqrt(dx1 * dx1 + dy1 * dy1);
    const n2x = -dy2 / Math.sqrt(dx2 * dx2 + dy2 * dy2);
    const n2y = dx2 / Math.sqrt(dx2 * dx2 + dy2 * dy2);

    const nx = (n1x + n2x) / 2;
    const ny = (n1y + n2y) / 2;
    const length = Math.sqrt(nx * nx + ny * ny);
    if (length === 0) continue;

    const offsetX = (nx / length) * offset;
    const offsetY = (ny / length) * offset;

    const expandedPoint = Cesium.Cartesian3.fromDegrees(lon + offsetX, lat + offsetY, height);
    expandedPositions.push(expandedPoint);
  }

  return expandedPositions;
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

// 暴露方法
defineExpose({ openDialog });
</script>

<style scoped>
.buffer-dialog {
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