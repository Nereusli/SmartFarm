<template>
  <!-- 对话框容器，只有当 isDialogVisible 为 true 时显示 -->
  <div
    v-if="isDialogVisible"
    class="geojson-dialog"
    :style="{ top: dialogPosition.y + 'px', left: dialogPosition.x + 'px' }"
    @mousedown="startDrag"
  >
    <!-- 对话框头部，包含标题和关闭按钮 -->
    <div class="dialog-header">
      <span>GeoJSON 数据管理</span>
      <button class="close-btn" @click="closeDialog">×</button>
    </div>

    <!-- 对话框内容区域 -->
    <div class="dialog-content">
      <!-- 选项卡导航 -->
      <div class="tabs">
        <!-- 动态渲染选项卡按钮，activeTab 决定当前激活的选项卡 -->
        <button
          v-for="tab in tabs"
          :key="tab"
          :class="{ active: activeTab === tab }"
          @click="activeTab = tab"
        >
          {{ tab }}
        </button>
      </div>

      <!-- 选项卡内容区域 -->
      <div class="tab-content">
        <!-- 加载 GeoJSON 选项卡 -->
        <div v-if="activeTab === '加载 GeoJSON'" class="tab-pane">
          <h3>加载本地 GeoJSON 文件</h3>
          <!-- 文件输入框，用于选择本地 GeoJSON 文件 -->
          <input
            type="file"
            accept=".json,.geojson"
            @change="loadGeoJsonFile"
            class="file-input"
          />
          <!-- 清除按钮，仅在有数据源时显示 -->
          <button
            v-if="dataSource"
            @click="clearGeoJson"
            class="clear-btn"
          >
            清除 GeoJSON 数据
          </button>
          <!-- 显示加载或清除状态 -->
          <p v-if="loadStatus" class="status-message">{{ loadStatus }}</p>
        </div>

        <!-- 分色渲染选项卡 -->
        <div v-if="activeTab === '分色渲染'" class="tab-pane">
          <h3>根据属性分色</h3>
          <!-- 下拉菜单，选择用于分色的属性 -->
          <select v-model="colorProperty" class="select-input" @change="updateColors">
            <option value="">请选择属性</option>
            <option v-for="field in availableFields" :key="field" :value="field">{{ field }}</option>
          </select>
          <!-- 动态渲染每个实体的颜色选择器 -->
          <div v-for="(entity, index) in entities" :key="index" class="color-item">
            <span>{{ entity.name || `实体 ${index + 1}` }}</span>
            <input
              type="color"
              v-model="entityColors[index]"
              @input="updateEntityColor(index)"
            />
            <span>{{ getPropertyValue(entity, colorProperty) || 'N/A' }}</span>
          </div>
        </div>

        <!-- 注记设置选项卡 -->
        <div v-if="activeTab === '注记设置'" class="tab-pane">
          <h3>添加实体注记</h3>
          <!-- 下拉菜单，选择用于注记的属性 -->
          <select v-model="labelProperty" class="select-input" @change="updateLabels">
            <option value="">请选择属性</option>
            <option v-for="field in availableFields" :key="field" :value="field">{{ field }}</option>
          </select>
          <!-- 切换注记显示/隐藏的按钮 -->
          <button @click="toggleLabels" class="toggle-btn">
            {{ showLabels ? '隐藏注记' : '显示注记' }}
          </button>
        </div>

        <!-- 高度可视化选项卡 -->
        <div v-if="activeTab === '高度可视化'" class="tab-pane">
          <h3>设置实体高度</h3>
          <!-- 下拉菜单，选择用于高度的属性 -->
          <select v-model="heightProperty" class="select-input" @change="updateHeights">
            <option value="">请选择属性</option>
            <option v-for="field in availableFields" :key="field" :value="field">{{ field }}</option>
          </select>
          <!-- 动态渲染每个实体的高度调整输入框 -->
          <div v-for="(entity, index) in entities" :key="index" class="height-item">
            <span>{{ entity.name || `实体 ${index + 1}` }}</span>
            <input
              type="number"
              v-model.number="entityHeights[index]"
              @input="updateEntityHeight(index)"
              min="0"
              step="10"
            />
            <span>米 (基于 {{ getPropertyValue(entity, heightProperty) || 0 }})</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium'; // 导入 Cesium 库，用于渲染 3D 地球和 GeoJSON 数据
import { ref, computed, watch } from 'vue'; // 导入 Vue 的响应式 API

// 定义 props，用于接收父组件传递的 Cesium Viewer 对象
const props = defineProps({
  viewer: {
    type: Object,
    required: true, // viewer 是必需的
  },
});

// 定义 emit 事件，用于通知父组件关闭对话框
const emit = defineEmits(['close']);

// 对话框状态管理
const isDialogVisible = ref(false); // 控制对话框是否可见
const dialogPosition = ref({ x: 100, y: 100 }); // 对话框的初始位置（像素）
let isDragging = false; // 标记是否正在拖拽对话框
let dragOffset = { x: 0, y: 0 }; // 拖拽时的偏移量
const dialogWidth = 350; // 对话框宽度（像素）
const dialogHeight = 400; // 对话框高度（像素）
const loadStatus = ref(''); // 加载或清除操作的状态信息
const tabs = ['加载 GeoJSON', '分色渲染', '注记设置', '高度可视化']; // 选项卡列表
const activeTab = ref('加载 GeoJSON'); // 当前激活的选项卡

// GeoJSON 数据管理
const dataSource = ref(null); // 存储加载的 GeoJSON 数据源
const entities = computed(() => dataSource.value?.entities.values || []); // 计算属性，获取所有实体
const availableFields = ref([]); // 存储 GeoJSON 属性字段列表
const entityColors = ref([]); // 存储每个实体的颜色
const entityHeights = ref([]); // 存储每个实体的高度
const colorProperty = ref(''); // 用于分色的属性
const labelProperty = ref(''); // 用于注记的属性
const heightProperty = ref(''); // 用于高度的属性
const showLabels = ref(false); // 控制注记是否显示

// 打开对话框的方法
const openDialog = () => {
  isDialogVisible.value = true; // 显示对话框
  dialogPosition.value = { x: 100, y: 100 }; // 重置位置
  loadStatus.value = ''; // 清空状态信息
};

// 关闭对话框的方法
const closeDialog = () => {
  isDialogVisible.value = false; // 隐藏对话框
  emit('close'); // 触发关闭事件，通知父组件
};

// 加载本地 GeoJSON 文件
const loadGeoJsonFile = (event) => {
  const file = event.target.files[0]; // 获取用户选择的文件
  if (!file) {
    loadStatus.value = '未选择文件'; // 未选择文件时显示提示
    return;
  }

  const reader = new FileReader(); // 创建文件读取器
  reader.onload = (e) => {
    try {
      const geojson = JSON.parse(e.target.result); // 解析文件内容为 JSON
      loadGeoJsonData(geojson); // 加载 GeoJSON 数据
    } catch (error) {
      loadStatus.value = '文件解析失败，请确保是有效的GeoJSON文件'; // 解析失败时显示提示
      console.error('解析GeoJSON失败:', error); // 记录错误日志
    }
  };
  reader.onerror = () => {
    loadStatus.value = '读取文件失败'; // 读取失败时显示提示
  };
  reader.readAsText(file); // 以文本形式读取文件
};

// 计算多边形中心点，用于设置注记位置
const getPolygonCentroid = (entity) => {
  if (entity.polygon && entity.polygon.hierarchy) {
    const positions = entity.polygon.hierarchy.getValue().positions; // 获取多边形的顶点位置
    let x = 0, y = 0, z = 0;
    positions.forEach(pos => {
      const cartographic = Cesium.Cartographic.fromCartesian(pos); // 转换为经纬高坐标
      x += cartographic.longitude;
      y += cartographic.latitude;
      z += cartographic.height;
    });
    const count = positions.length;
    return Cesium.Cartesian3.fromRadians(x / count, y / count, z / count); // 计算中心点并转换为笛卡尔坐标
  }
  return entity.position?.getValue(Cesium.JulianDate.now()) || Cesium.Cartesian3.ZERO; // 如果不是多边形，返回实体位置或默认值
};

// 加载 GeoJSON 数据到 Cesium 场景
const loadGeoJsonData = (geojson) => {
  if (!props.viewer) {
    loadStatus.value = 'Viewer未初始化'; // 如果 viewer 未初始化，显示提示
    return;
  }

  // 清除之前的 GeoJSON 数据源
  if (dataSource.value) {
    props.viewer.dataSources.remove(dataSource.value, true);
  }

  Cesium.GeoJsonDataSource.load(geojson, {
    stroke: Cesium.Color.YELLOW, // 设置线条颜色为黄色
    fill: Cesium.Color.BLUE.withAlpha(0.5), // 设置填充颜色为半透明蓝色
    strokeWidth: 2, // 设置线条宽度
  })
    .then((loadedDataSource) => {
      dataSource.value = loadedDataSource; // 保存加载的数据源
      props.viewer.dataSources.add(dataSource.value); // 将数据源添加到 viewer
      props.viewer.zoomTo(dataSource.value); // 聚焦到加载的数据

      // 初始化颜色和高度
      entityColors.value = entities.value.map(() =>
        Cesium.Color.fromRandom({ alpha: 0.5 }).toCssColorString() // 为每个实体生成随机颜色
      );
      entityHeights.value = entities.value.map(() => 0); // 初始化高度为 0

      // 收集可用字段
      availableFields.value = collectAvailableFields();

      // 初始化注记
      updateLabels();

      loadStatus.value = 'GeoJSON加载成功'; // 显示成功信息
      console.log('GeoJSON加载成功:', dataSource.value); // 记录成功日志
    })
    .catch((error) => {
      loadStatus.value = '加载GeoJSON失败'; // 显示失败信息
      console.error('加载GeoJSON失败:', error); // 记录错误日志
    });
};

// 清除 GeoJSON 数据
const clearGeoJson = () => {
  if (dataSource.value) {
    props.viewer.dataSources.remove(dataSource.value, true); // 移除数据源并销毁相关实体
    dataSource.value = null; // 清空数据源
    entityColors.value = []; // 清空颜色数组
    entityHeights.value = []; // 清空高度数组
    availableFields.value = []; // 清空字段列表
    colorProperty.value = ''; // 重置分色属性
    labelProperty.value = ''; // 重置注记属性
    heightProperty.value = ''; // 重置高度属性
    showLabels.value = false; // 隐藏注记
    loadStatus.value = 'GeoJSON 数据已清除'; // 显示清除信息
    console.log('GeoJSON 数据已清除'); // 记录清除日志
  } else {
    loadStatus.value = '当前无 GeoJSON 数据可清除'; // 如果无数据，显示提示
  }
};

// 收集 GeoJSON 实体的可用属性字段
const collectAvailableFields = () => {
  const fields = new Set(); // 使用 Set 去重
  entities.value.forEach((entity) => {
    if (entity.properties) {
      const props = entity.properties.getValue ? entity.properties.getValue(Cesium.JulianDate.now()) : entity.properties; // 获取属性值
      Object.keys(props).forEach((key) => fields.add(key)); // 收集所有字段名
    }
  });
  return Array.from(fields); // 转换为数组
};

// 获取实体的指定属性值
const getPropertyValue = (entity, property) => {
  if (!property || !entity.properties) return null; // 如果属性名或 properties 不存在，返回 null
  const props = entity.properties.getValue ? entity.properties.getValue(Cesium.JulianDate.now()) : entity.properties; // 获取属性值
  const value = props[property];
  return value !== undefined ? value : null; // 返回属性值，若不存在返回 null
};

// 更新实体颜色（分色渲染）
const updateColors = () => {
  if (!colorProperty.value) return; // 如果未选择分色属性，直接返回
  entities.value.forEach((entity, index) => {
    const value = getPropertyValue(entity, colorProperty.value); // 获取分色属性值
    entityColors.value[index] = value
      ? Cesium.Color.fromHsl((value % 360) / 360, 0.7, 0.5).toCssColorString() // 根据属性值生成颜色
      : Cesium.Color.fromRandom({ alpha: 0.5 }).toCssColorString(); // 如果无值，生成随机颜色
    updateEntityColor(index); // 更新实体颜色
  });
};

// 更新单个实体的颜色
const updateEntityColor = (index) => {
  const entity = entities.value[index];
  if (entity.polygon) { // 仅对多边形实体设置颜色
    entity.polygon.material = new Cesium.ColorMaterialProperty(
      Cesium.Color.fromCssColorString(entityColors.value[index]) // 应用颜色
    );
  }
};

// 更新注记
// const updateLabels = () => {
//   if (!labelProperty.value) { // 如果未选择注记属性，隐藏所有注记
//     entities.value.forEach((entity) => {
//       if (entity.label) {
//         entity.label.show = new Cesium.ConstantProperty(false);
//       }
//     });
//     return;
//   }

//   entities.value.forEach((entity, index) => {
//     const value = getPropertyValue(entity, labelProperty.value); // 获取注记属性值
//     const labelText = value?.toString() || '未命名'; // 如果无值，使用默认文本

//     // 确保实体有位置（注记需要绑定到某个位置）
//     const position = getPolygonCentroid(entity);
//     if (!Cesium.defined(entity.position)) {
//       entity.position = new Cesium.ConstantPositionProperty(position); // 设置位置
//     }

//     // 创建或更新注记
//     if (!entity.label) {
//       entity.label = new Cesium.LabelGraphics({
//         text: labelText, // 注记文本
//         show: showLabels.value, // 是否显示
//         font: '14px sans-serif', // 字体样式
//         fillColor: Cesium.Color.WHITE, // 文本颜色
//         style: Cesium.LabelStyle.FILL, // 填充样式
//         verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式
//         pixelOffset: new Cesium.Cartesian2(0, -20), // 像素偏移
//         distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 10000), // 可见距离范围
//       });
//     } else {
//       entity.label.text = new Cesium.ConstantProperty(labelText); // 更新文本
//       entity.label.show = new Cesium.ConstantProperty(showLabels.value); // 更新显示状态
//     }
//   });
// };

// 更新注记
const updateLabels = () => {
  if (!labelProperty.value) {
    entities.value.forEach((entity) => {
      if (entity.label) {
        entity.label.show = new Cesium.ConstantProperty(false);
      }
    });
    return;
  }

  entities.value.forEach((entity, index) => {
    const value = getPropertyValue(entity, labelProperty.value);
    const labelText = value?.toString() || '未命名';

    // 确保实体有位置（注记需要绑定到某个位置）
    const position = getPolygonCentroid(entity);
    if (!Cesium.defined(entity.position)) {
      entity.position = new Cesium.ConstantPositionProperty(position);
    }

    // 计算高度偏移，确保注记在多边形上层
    const heightOffset = (entity.polygon?.extrudedHeight?.getValue() || 0) + 50; // 增加 50 米高度

    // 注记样式配置
    const labelOptions = {
      text: new Cesium.ConstantProperty(labelText), // 注记文本
      show: new Cesium.ConstantProperty(showLabels.value), // 是否显示
      font: '18px sans-serif', // 增大字体，调整样式
      fillColor: Cesium.Color.WHITE, // 文本颜色
      outlineColor: Cesium.Color.BLACK, // 描边颜色
      outlineWidth: 2, // 描边宽度
      style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 填充并描边
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM, // 垂直对齐方式
      pixelOffset: new Cesium.Cartesian2(0, -10), // 像素偏移，稍微靠近中心
      heightReference: Cesium.HeightReference.RELATIVE_TO_GROUND, // 相对于地面高度
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 15000), // 增加可见距离
      showBackground: true, // 显示背景
      backgroundColor: Cesium.Color.BLACK.withAlpha(0.5), // 半透明黑色背景
      backgroundPadding: new Cesium.Cartesian2(5, 3), // 背景内边距
      eyeOffset: new Cesium.Cartesian3(0, 0, -heightOffset), // 提升注记高度
    };

    // 创建或更新注记
    if (!entity.label) {
      entity.label = new Cesium.LabelGraphics(labelOptions);
    } else {
      Object.assign(entity.label, labelOptions); // 更新现有注记的属性
    }
  });
};

// 切换注记显示状态
const toggleLabels = () => {
  showLabels.value = !showLabels.value; // 切换显示状态
  updateLabels(); // 更新注记
};

// 更新实体高度
const updateHeights = () => {
  if (!heightProperty.value) return; // 如果未选择高度属性，直接返回
  entities.value.forEach((entity, index) => {
    const value = getPropertyValue(entity, heightProperty.value); // 获取高度属性值
    entityHeights.value[index] = value ? Number(value) * 10 : 0; // 放大10倍以增强可视化效果
    updateEntityHeight(index); // 更新实体高度
  });
};

// 更新单个实体的高度
const updateEntityHeight = (index) => {
  const entity = entities.value[index];
  if (entity.polygon) { // 仅对多边形实体设置高度
    entity.polygon.extrudedHeight = new Cesium.ConstantProperty(entityHeights.value[index]); // 应用高度
  }
};

// 拖拽功能：开始拖拽
const startDrag = (event) => {
  if (event.target.classList.contains('dialog-header')) { // 只在标题区域触发拖拽
    isDragging = true; // 标记开始拖拽
    dragOffset.x = event.clientX - dialogPosition.value.x; // 计算 X 偏移
    dragOffset.y = event.clientY - dialogPosition.value.y; // 计算 Y 偏移
    document.addEventListener('mousemove', onDrag); // 监听鼠标移动事件
    document.addEventListener('mouseup', stopDrag); // 监听鼠标松开事件
  }
};

// 拖拽功能：拖拽中
const onDrag = (event) => {
  if (isDragging) {
    let newX = event.clientX - dragOffset.x; // 计算新 X 坐标
    let newY = event.clientY - dragOffset.y; // 计算新 Y 坐标
    newX = Math.max(0, Math.min(newX, window.innerWidth - dialogWidth)); // 限制 X 边界
    newY = Math.max(0, Math.min(newY, window.innerHeight - dialogHeight)); // 限制 Y 边界
    dialogPosition.value = { x: newX, y: newY }; // 更新对话框位置
  }
};

// 拖拽功能：结束拖拽
const stopDrag = () => {
  isDragging = false; // 标记结束拖拽
  document.removeEventListener('mousemove', onDrag); // 移除鼠标移动事件监听
  document.removeEventListener('mouseup', stopDrag); // 移除鼠标松开事件监听
};

// 暴露 openDialog 方法给父组件调用
defineExpose({ openDialog });
</script>

<style scoped>
/* 主弹窗容器样式 */
.geojson-dialog {
  position: fixed; /* 固定定位，使对话框悬浮在页面上 */
  background: rgba(0, 0, 0, 0.9); /* 半透明黑色背景 */
  border-radius: 12px; /* 圆角 */
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5); /* 阴影效果 */
  width: 350px; /* 固定宽度 */
  color: white; /* 文字颜色 */
  z-index: 2000; /* 确保在最上层 */
  user-select: none; /* 禁止选中文本 */
}

/* 顶部标题栏样式 */
.dialog-header {
  display: flex; /* 灵活布局 */
  justify-content: space-between; /* 两端对齐 */
  align-items: center; /* 垂直居中 */
  padding: 10px 15px; /* 内边距 */
  background: #2c3e50; /* 深蓝色背景 */
  border-radius: 12px 12px 0 0; /* 上部圆角 */
  cursor: move; /* 鼠标变为移动样式 */
  font-size: 16px; /* 字体大小 */
  font-weight: bold; /* 粗体 */
}

/* 关闭按钮样式 */
.close-btn {
  background: none; /* 无背景 */
  border: none; /* 无边框 */
  color: rgb(223, 46, 46); /* 红色文字 */
  font-size: 16px; /* 字体大小 */
  cursor: pointer; /* 鼠标变为手型 */
  transition: color 0.3s; /* 颜色过渡效果 */
}

.close-btn:hover {
  color: #1abc9c; /* 鼠标悬停时变为青色 */
}

/* 内容区域样式 */
.dialog-content {
  padding: 15px; /* 内边距 */
}

/* 选项卡样式 */
.tabs {
  display: flex; /* 灵活布局 */
  border-bottom: 1px solid #444; /* 底部边框 */
  margin-bottom: 15px; /* 下外边距 */
}

.tabs button {
  flex: 1; /* 平均分配宽度 */
  padding: 8px; /* 内边距 */
  background: none; /* 无背景 */
  border: none; /* 无边框 */
  color: white; /* 文字颜色 */
  cursor: pointer; /* 鼠标变为手型 */
  font-size: 14px; /* 字体大小 */
}

.tabs button.active {
  background: #1890ff; /* 激活状态背景色 */
  border-radius: 4px 4px 0 0; /* 上部圆角 */
}

/* 选项卡内容区域样式 */
.tab-content {
  max-height: 300px; /* 最大高度 */
  overflow-y: auto; /* 超出部分显示滚动条 */
}

/* 选项卡面板样式 */
.tab-pane {
  display: flex; /* 灵活布局 */
  flex-direction: column; /* 垂直排列 */
  gap: 10px; /* 元素间距 */
}

/* 面板标题样式 */
.tab-pane h3 {
  margin: 0; /* 移除默认外边距 */
  font-size: 16px; /* 字体大小 */
  color: #ffca46; /* 黄色文字 */
}

/* 输入框和选择框样式 */
.file-input, .select-input {
  padding: 5px; /* 内边距 */
  border-radius: 5px; /* 圆角 */
  border: 1px solid #444; /* 边框 */
  background: #34495e; /* 深蓝色背景 */
  color: white; /* 文字颜色 */
  width: 100%; /* 占满宽度 */
  margin-bottom: 10px; /* 下外边距 */
}

/* 清除按钮样式 */
.clear-btn {
  padding: 6px 12px; /* 内边距 */
  background: #ff4d4f; /* 红色背景 */
  border: none; /* 无边框 */
  border-radius: 4px; /* 圆角 */
  color: white; /* 文字颜色 */
  cursor: pointer; /* 鼠标变为手型 */
  margin-top: 10px; /* 上外边距 */
}

.clear-btn:hover {
  background: #ff7875; /* 鼠标悬停时颜色变亮 */
}

/* 切换按钮样式 */
.toggle-btn {
  padding: 6px 12px; /* 内边距 */
  background: #1890ff; /* 蓝色背景 */
  border: none; /* 无边框 */
  border-radius: 4px; /* 圆角 */
  color: white; /* 文字颜色 */
  cursor: pointer; /* 鼠标变为手型 */
}

.toggle-btn:hover {
  background: #40a9ff; /* 鼠标悬停时颜色变亮 */
}

/* 颜色和高度项样式 */
.color-item, .height-item {
  display: flex; /* 灵活布局 */
  align-items: center; /* 垂直居中 */
  gap: 10px; /* 元素间距 */
  margin-bottom: 8px; /* 下外边距 */
}

.color-item span, .height-item span {
  flex: 1; /* 平均分配宽度 */
}

.color-item input[type="color"],
.height-item input[type="number"] {
  width: 60px; /* 固定宽度 */
  padding: 4px; /* 内边距 */
  border-radius: 4px; /* 圆角 */
  border: none; /* 无边框 */
}

/* 状态信息样式 */
.status-message {
  margin-top: 10px; /* 上外边距 */
  font-size: 14px; /* 字体大小 */
}
</style>