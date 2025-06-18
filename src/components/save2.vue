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
  
  const adjustPointHeight = async (cartesian) => {
    const terrainProvider = props.viewer.terrainProvider;
  
    try {
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian);
      const positionsToSample = [cartographic];
      const updated = await Cesium.sampleTerrainMostDetailed(terrainProvider, positionsToSample);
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
      );
  
      // 清理旧实体
      visibleEntities.forEach(entity => props.viewer.entities.remove(entity));
      invisibleEntities.forEach(entity => props.viewer.entities.remove(entity));
      visibleEntities = [];
      invisibleEntities = [];
  
      // 按角度生成扇形点
      const angleStep = Math.max(1, Math.ceil(360 / (viewDistance.value / 50))); // 动态调整角度步长
      const startAngle = viewAzimuth.value - horizontalFOV.value / 2;
      const endAngle = viewAzimuth.value + horizontalFOV.value / 2;
      const angles = [];
      for (let angle = startAngle; angle <= endAngle; angle += angleStep) {
        angles.push(angle);
      }
  
      // 沿每个角度方向采样
      const distanceStep = Math.max(50, Math.floor(viewDistance.value / 20)); // 动态调整距离步长
      let visiblePointsCount = 0;
      let totalPointsCount = 0;
  
      for (let i = 0; i < angles.length - 1; i++) {
        const angle1 = angles[i];
        const angle2 = angles[i + 1];
        const rad1 = Cesium.Math.toRadians(angle1);
        const rad2 = Cesium.Math.toRadians(angle2);
        let isVisible = true;
  
        // 沿该方向采样
        for (let distance = distanceStep; distance <= viewDistance.value; distance += distanceStep) {
          const lng1 = Cesium.Math.toDegrees(observerCartographic.longitude) + (distance / 111320) * Math.cos(rad1);
          const lat1 = Cesium.Math.toDegrees(observerCartographic.latitude) + (distance / 111320) * Math.sin(rad1);
          const pos = Cesium.Cartesian3.fromDegrees(lng1, lat1);
          const adjustedPos = await adjustPointHeight(pos);
          const cartographic = Cesium.Cartographic.fromCartesian(adjustedPos);
          const height = cartographic.height;
          const expectedHeight = observerHeightValue + (distance * Math.tan(Cesium.Math.toRadians(viewPitch.value)));
          if (height > expectedHeight) {
            isVisible = false;
            break;
          }
          const intersections = getIntersections(observerPos, adjustedPos);
          if (intersections.length > 0) {
            isVisible = false;
            break;
          }
        }
  
        totalPointsCount++;
        if (isVisible) visiblePointsCount++;
  
        // 生成扇形片段
        const outerPoints1 = [];
        const outerPoints2 = [];
        for (let distance = 0; distance <= viewDistance.value; distance += viewDistance.value) {
          const lng1 = Cesium.Math.toDegrees(observerCartographic.longitude) + (distance / 111320) * Math.cos(rad1);
          const lat1 = Cesium.Math.toDegrees(observerCartographic.latitude) + (distance / 111320) * Math.sin(rad1);
          const lng2 = Cesium.Math.toDegrees(observerCartographic.longitude) + (distance / 111320) * Math.cos(rad2);
          const lat2 = Cesium.Math.toDegrees(observerCartographic.latitude) + (distance / 111320) * Math.sin(rad2);
          const pos1 = Cesium.Cartesian3.fromDegrees(lng1, lat1);
          const pos2 = Cesium.Cartesian3.fromDegrees(lng2, lat2);
          const adjustedPos1 = await adjustPointHeight(pos1);
          const adjustedPos2 = await adjustPointHeight(pos2);
          outerPoints1.push(adjustedPos1);
          outerPoints2.push(adjustedPos2);
        }
  
        const corners = [
          observerPos,
          outerPoints1[1],
          outerPoints2[1],
        ];
  
        const entity = props.viewer.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(corners),
            material: new Cesium.ColorMaterialProperty(
              isVisible ? new Cesium.Color(0, 1, 0, 0.5) : new Cesium.Color(1, 0, 0, 0.5)
            ),
            height: observerCartographic.height,
          },
        });
  
        if (isVisible) {
          visibleEntities.push(entity);
        } else {
          invisibleEntities.push(entity);
        }
      }
  
      // 计算可见区域占比
      const visibleRatio = totalPointsCount > 0 ? (visiblePointsCount / totalPointsCount) * 100 : 0;
  
      analysisResult.value = {
        visibleRatio,
      };
  
      statusMessage.value = '可视域分析完成';
    } catch (error) {
      console.error('可视域分析失败:', error);
      statusMessage.value = '可视域分析失败，请检查地形服务或重试';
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

  // // --- 手动绘制模式 ---

// // 开始绘制
// const startDrawing = () => {
//   clearDrawing(); // 清除现有绘制内容
//   positions.value = []; // 重置坐标数组
//   geometryInfo.value = ''; // 清空几何信息
//   statusMessage.value = `请点击绘制${geometryType.value === 'point' ? '点' : geometryType.value === 'line' ? '线（2点完成）' : '面（右键结束）'}`; // 提示绘制类型
//   setupEventHandlerForDrawing(); // 设置鼠标事件监听
// };

// // 设置绘制的事件监听
// const setupEventHandlerForDrawing = () => {
//   if (!props.viewer.scene.canvas) {
//     statusMessage.value = '场景未加载完成，请稍后再试';
//     return;
//   }

//   handler = new Cesium.ScreenSpaceEventHandler(props.viewer.scene.canvas);

//    // 左键点击事件
//   handler.setInputAction((click) => {
//     // 使用 pickPosition 获取点击位置的 3D 坐标
//     const cartesian = props.viewer.scene.pickPosition(click.position);
//     if (!cartesian) {
//       statusMessage.value = '无法拾取位置，请调整视角后重试';
//       return;
//     }

//     positions.value.push(cartesian);// 添加坐标到 positions
//     console.log('添加点:', transformCartesianToWGS84(cartesian));

//     // 更新几何信息：显示所有点的经纬度
//     const coords = positions.value.map((pos) => {
//       const wgs84 = transformCartesianToWGS84(pos);
//       return `${wgs84.lng.toFixed(6)},${wgs84.lat.toFixed(6)}`;
//     });
//     geometryInfo.value = coords.join(' | ');
    
//     if (geometryType.value === 'point') {
//       // 点：点击一次即可
//       const positionWGS84 = transformCartesianToWGS84(cartesian);
//       geometryInfo.value = `${positionWGS84.lng.toFixed(6)},${positionWGS84.lat.toFixed(6)}`;
//       updateGeometryEntity();
//       clearEventHandler();
//       statusMessage.value = '点绘制完成，请输入半径并生成缓冲区';
//     } else if (geometryType.value === 'line') {
//       // 线：至少两个点，右键结束
//       updateGeometryEntity();

//       if (positions.value.length === 1) {
//         statusMessage.value = '已绘制 1 个点，请点击添加第 2 个点';
//       } else if (positions.value.length === 2) {
//         statusMessage.value = '线绘制完成，请输入半径并生成缓冲区';
//         clearEventHandler(); // 自动结束绘制
//       }
//     } else if (geometryType.value === 'polygon') {
//       // 面：至少三个点，右键结束
//       updateGeometryEntity();

//       if (positions.value.length === 1) {
//         statusMessage.value = '已绘制 1 个点，请继续添加点';
//       } else if (positions.value.length === 2) {
//         statusMessage.value = '已绘制 2 个点，请继续添加点或右键结束';
//       } else {
//         statusMessage.value = `已绘制 ${positions.value.length} 个点，右键结束绘制（需至少 3 点）`;
//       }
//     }
//   }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

//   // 右键点击：仅对面有效，结束绘制
//   handler.setInputAction(() => {
//     if (geometryType.value === 'polygon' && positions.value.length >= 3) {
//       clearEventHandler(); // 清除事件监听
//       statusMessage.value = '面绘制完成，请输入半径并生成缓冲区';
//     } else if (geometryType.value === 'polygon') {
//       statusMessage.value = '点数不足，需至少 3 个点';
//     }
//     // 线绘制无需右键，忽略右键事件
//   }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
// };

// // 更新绘制的几何实体
// const updateGeometryEntity = () => {
//   geometryEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
//   geometryEntities.value = [];

//   if (geometryType.value === 'point' && positions.value.length === 1) {
//     const entity = props.viewer.entities.add({
//       position: positions.value[0],
//       point: {
//         color: Cesium.Color.ORANGE,
//         pixelSize: 10,
//         outlineColor: Cesium.Color.WHITE,
//         outlineWidth: 2,
//       },
//     });
//     geometryEntities.value.push(entity);
//   } else if (geometryType.value === 'line' ) {
//     if (positions.value.length === 1) {
//       // 线：1 个点时渲染起点
//       const entity = props.viewer.entities.add({
//         position: positions.value[0],
//         point: {
//           color: Cesium.Color.ORANGE,
//           pixelSize: 10,
//           outlineColor: Cesium.Color.WHITE,
//           outlineWidth: 2,
//         },
//       });
//       geometryEntities.value.push(entity);
//     } else if (positions.value.length >= 2) {
//       // 线：2 个点渲染折线
//       const entity = props.viewer.entities.add({
//         polyline: {
//           positions: positions.value,
//           width: 3,
//           material: Cesium.Color.ORANGE,
//           clampToGround: true, // 贴地显示
//         },
//       });
//       geometryEntities.value.push(entity);
//     }

//   } else if (geometryType.value === 'polygon') {
//     if (positions.value.length === 1) {
//       // 面：1 个点时渲染点
//       const entity = props.viewer.entities.add({
//         position: positions.value[0],
//         point: {
//           color: Cesium.Color.ORANGE,
//           pixelSize: 10,
//           outlineColor: Cesium.Color.WHITE,
//           outlineWidth: 2,
//         },
//       });
//       geometryEntities.value.push(entity);
//     } else if (positions.value.length === 2) {
//       // 面：2 个点时渲染临时线
//       const entity = props.viewer.entities.add({
//         polyline: {
//           positions: positions.value,
//           width: 3,
//           material: Cesium.Color.ORANGE,
//           clampToGround: true,
//         },
//       });
//       geometryEntities.value.push(entity);
//     } else if (positions.value.length >= 3) {
//       // 面：3 个点及以上渲染多边形
//       const entity = props.viewer.entities.add({
//         polygon: {
//           hierarchy: new Cesium.PolygonHierarchy(positions.value),
//           material: Cesium.Color.ORANGE.withAlpha(0.5),
//           outline: true,
//           outlineColor: Cesium.Color.ORANGE,
//           outlineWidth: 2,
//           perPositionHeight: true, // 支持高度
//         },
//       });
//       geometryEntities.value.push(entity);
//     }
//   }
// };

// // 从绘制生成缓冲区
// const calculateBufferFromDraw = () => {
//   if (!geometryInfo.value || !bufferRadius.value || bufferRadius.value <= 0) {
//     statusMessage.value = '请先绘制几何并输入有效的半径';
//     return;
//   }

//   statusMessage.value = '正在生成缓冲区...';

//   try {
//     bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
//     bufferEntities.value = [];

//     if (geometryType.value === 'point') {
//       // 点缓冲区
//       const center = positions.value[0];
//       const positionsBuffer = createCircularBuffer(center, bufferRadius.value);
//       const bufferEntity = props.viewer.entities.add({
//         polygon: {
//           hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
//           material: Cesium.Color.YELLOW.withAlpha(0.3),
//           outline: true,
//           outlineColor: Cesium.Color.YELLOW,
//           outlineWidth: 2,
//         },
//       });
//       bufferEntities.value.push(bufferEntity);
//       props.viewer.zoomTo(bufferEntity);
//     } else if (geometryType.value === 'line') {
//       // 线缓冲区
//       positions.value.forEach((point) => {
//         const positionsBuffer = createCircularBuffer(point, bufferRadius.value);
//         const bufferEntity = props.viewer.entities.add({
//           polygon: {
//             hierarchy: new Cesium.PolygonHierarchy(positionsBuffer),
//             material: Cesium.Color.YELLOW.withAlpha(0.3),
//             outline: true,
//             outlineColor: Cesium.Color.YELLOW,
//             outlineWidth: 2,
//             perPositionHeight: true,
//           },
//         });
//         // 添加缓冲区实体
//         bufferEntities.value.push(bufferEntity);
//       });
//       // 连接线的缓冲区
//       for (let i = 0; i < positions.value.length - 1; i++) {
//         const bufferPositions = createLineBuffer(positions.value[i], positions.value[i + 1], bufferRadius.value);
//         const bufferEntity = props.viewer.entities.add({
//           polygon: {
//             hierarchy: new Cesium.PolygonHierarchy(bufferPositions),
//             material: Cesium.Color.YELLOW.withAlpha(0.3),
//             outline: true,
//             outlineColor: Cesium.Color.YELLOW,
//             outlineWidth: 2,
//             perPositionHeight: true,
//           },
//         });
//         bufferEntities.value.push(bufferEntity);
//       }
//       props.viewer.zoomTo(bufferEntities.value);
//     } else if (geometryType.value === 'polygon') {
//       // 面缓冲区
//       const expandedPositions = expandPolygon(positions.value, bufferRadius.value);
//       const bufferEntity = props.viewer.entities.add({
//         polygon: {
//           hierarchy: new Cesium.PolygonHierarchy(expandedPositions),
//           material: Cesium.Color.YELLOW.withAlpha(0.3),
//           outline: true,
//           outlineColor: Cesium.Color.YELLOW,
//           outlineWidth: 2,
//           perPositionHeight: true,
//         },
//       });
//       bufferEntities.value.push(bufferEntity);
//       props.viewer.zoomTo(bufferEntity);
//     }

//     statusMessage.value = `缓冲区生成完成，半径: ${bufferRadius.value} 米`;
//   } catch (error) {
//     console.error('缓冲区生成失败:', error);
//     statusMessage.value = '缓冲区生成失败，请重试';
//   }
// };

// // 清除绘制
// const clearDrawing = () => {
//   geometryInfo.value = '';
//   positions.value = [];
//   geometryEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
//   bufferEntities.value.forEach((entity) => props.viewer.entities.remove(entity));
//   geometryEntities.value = [];
//   bufferEntities.value = [];
//   clearEventHandler();
//   statusMessage.value = '绘制已清除';
// };
  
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