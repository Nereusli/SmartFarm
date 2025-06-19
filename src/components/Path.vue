<template>
    <div class="path-panel" ref="panelRef">
      <div class="panel-header" @mousedown="startDrag">
        <div class="drag-indicator">::::</div>
        <div class="panel-title">
          <i class="title-icon">🗺️</i> 路径规划
          <button class="collapse-btn" @click.stop="toggleCollapse">
            {{ isCollapsed ? '⬇️' : '⬆️' }}
          </button>
        </div>
        <button class="panel-close" @click="$emit('close')">×</button>
      </div>
  
      <div class="panel-content" :class="{ 'collapsed': isCollapsed }">
        <div class="controls">
          <!-- 加载可达区按钮 -->
          <button 
            class="control-btn"
            @click="loadWalkableArea"
            :disabled="isProcessing"
          >
            <i class="btn-icon">📍</i>
            {{ hasAreaLoaded ? '重新加载可达区' : '加载可达区' }}
          </button>
  
          <!-- 规划路径按钮 -->
          <button 
            class="control-btn"
            @click="planRoute"
            :disabled="isProcessing || !hasAreaLoaded"
          >
            <i class="btn-icon">🗺️</i>
            规划路径
          </button>
  
          <!-- 清除按钮 -->
          <button 
            class="control-btn clear-btn"
            @click="clearAll"
            :disabled="!hasAreaLoaded"
          >
            <i class="btn-icon">🗑️</i>
            清除数据
          </button>
        </div>
  
        <!-- 状态信息 -->
        <div class="status-info" v-if="hasAreaLoaded || isProcessing">
          <div class="info-row">
            <span class="info-label">当前状态:</span>
            <span class="info-value">{{ currentStatus }}</span>
          </div>
        </div>
      </div>
  
      <!-- 加载遮罩 -->
      <div class="loading-overlay" v-if="isProcessing">
        <div class="loading-spinner"></div>
        <div class="loading-text">{{ loadingText }}</div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, computed, onMounted } from 'vue'
  import * as Cesium from 'cesium'
  
  const props = defineProps({
    viewer: {
      type: Object,
      required: true
    }
  })
  
  const emit = defineEmits(['close'])
  
  // 状态变量
  const isProcessing = ref(false)
  const loadingText = ref('')
  const hasAreaLoaded = ref(false)
  const isCollapsed = ref(false)
  const panelRef = ref(null)
  
  // 实体存储
  const areaDataSource = ref(null)
  const routeEntity = ref(null)
  
  // 计算属性
  const currentStatus = computed(() => {
    if (isProcessing.value) return loadingText.value
    if (!hasAreaLoaded.value) return '等待加载可达区'
    return '可达区已加载'
  })
  
  // 面板拖拽相关
  const isDragging = ref(false)
  const dragOffset = ref({ x: 0, y: 0 })
  
  const startDrag = (e) => {
    if (e.target.closest('.panel-close')) return
    
    isDragging.value = true
    const rect = panelRef.value.getBoundingClientRect()
    dragOffset.value = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    }
  
    document.addEventListener('mousemove', handleDrag)
    document.addEventListener('mouseup', stopDrag)
  }
  
  const handleDrag = (e) => {
    if (!isDragging.value) return
  
    const x = e.clientX - dragOffset.value.x
    const y = e.clientY - dragOffset.value.y
  
    const maxX = window.innerWidth - panelRef.value.offsetWidth
    const maxY = window.innerHeight - panelRef.value.offsetHeight
  
    panelRef.value.style.left = `${Math.min(Math.max(0, x), maxX)}px`
    panelRef.value.style.top = `${Math.min(Math.max(0, y), maxY)}px`
  }
  
  const stopDrag = () => {
    isDragging.value = false
    document.removeEventListener('mousemove', handleDrag)
    document.removeEventListener('mouseup', stopDrag)
  }
  
  // 面板收缩
  const toggleCollapse = (e) => {
    e.stopPropagation()
    isCollapsed.value = !isCollapsed.value
  }
  
  // 加载可达区
  const loadWalkableArea = async () => {
    if (!props.viewer) return
  
    try {
      isProcessing.value = true
      loadingText.value = '正在加载可达区...'
  
      // 清除现有数据
      clearAll()
  
      // 加载 GeoJSON 文件
      const response = await fetch('/model/步行可达区.geojson')
      const geojsonData = await response.json()
  
      // 设置样式选项
      const styleOptions = {
        stroke: true,
        fill: true,
        strokeColor: Cesium.Color.BLUE,
        fillColor: Cesium.Color.BLUE.withAlpha(0.3),
        strokeWidth: 2,
        clampToGround: true
      }
  
      // 使用 GeoJsonDataSource 加载数据
      areaDataSource.value = await Cesium.GeoJsonDataSource.load(geojsonData, styleOptions)
  
      // 设置多边形样式
      areaDataSource.value.entities.values.forEach(entity => {
        if (entity.polygon) {
          entity.polygon.material = new Cesium.ColorMaterialProperty(styleOptions.fillColor)
          entity.polygon.outline = true
          entity.polygon.outlineColor = styleOptions.strokeColor
          entity.polygon.outlineWidth = styleOptions.strokeWidth
        }
      })
  
      // 添加到查看器
      await props.viewer.dataSources.add(areaDataSource.value)
  
      // 定位到数据范围
      await props.viewer.zoomTo(areaDataSource.value)
  
      hasAreaLoaded.value = true
      loadingText.value = '可达区加载完成'
    } catch (error) {
      console.error('加载可达区失败:', error)
      loadingText.value = '加载可达区失败'
    } finally {
      isProcessing.value = false
    }
  }
  
  // 规划路径（预留函数）
  const planRoute = async () => {
    if (!props.viewer || !hasAreaLoaded.value) return
  
    try {
      isProcessing.value = true
      loadingText.value = '正在规划路径...'
  
      // TODO: 在这里实现路径规划算法
      // 这里需要您后续实现具体的路径规划逻辑
  
      loadingText.value = '路径规划完成'
    } catch (error) {
      console.error('路径规划失败:', error)
      loadingText.value = '路径规划失败'
    } finally {
      isProcessing.value = false
    }
  }
  
  // 清除所有数据
  const clearAll = () => {
    if (!props.viewer) return
  
    // 清除可达区
    if (areaDataSource.value) {
      props.viewer.dataSources.remove(areaDataSource.value)
      areaDataSource.value = null
    }
  
    // 清除路径
    if (routeEntity.value) {
      props.viewer.entities.remove(routeEntity.value)
      routeEntity.value = null
    }
  
    hasAreaLoaded.value = false
  }
  
  // 组件卸载时清理
  onMounted(() => {
    clearAll()
  })
  </script>
  
  <style scoped>
  .path-panel {
    position: absolute;
    top: 20px;
    right: 20px;
    width: 320px;
    background: rgba(38, 38, 38, 0.95);
    border-radius: 8px;
    color: white;
    font-size: 14px;
    z-index: 1000;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.5);
  }
  
  .panel-header {
    display: flex;
    align-items: center;
    padding: 8px 12px;
    background: rgba(48, 48, 48, 0.95);
    border-radius: 8px 8px 0 0;
    cursor: move;
  }
  
  .drag-indicator {
    margin-right: 8px;
    color: #666;
    user-select: none;
  }
  
  .panel-title {
    flex: 1;
    font-weight: bold;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .title-icon {
    font-style: normal;
  }
  
  .panel-close {
    background: none;
    border: none;
    color: #999;
    font-size: 20px;
    cursor: pointer;
    padding: 0 4px;
  }
  
  .panel-close:hover {
    color: #fff;
  }
  
  .panel-content {
    padding: 12px;
    max-height: 500px;
    overflow-y: auto;
  }
  
  .panel-content.collapsed {
    display: none;
  }
  
  .controls {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  
  .control-btn {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: rgba(59, 130, 246, 0.9);
    border: none;
    border-radius: 4px;
    color: white;
    cursor: pointer;
    font-size: 14px;
    transition: background-color 0.2s;
  }
  
  .control-btn:hover:not(:disabled) {
    background: rgba(59, 130, 246, 1);
  }
  
  .control-btn:disabled {
    background: rgba(75, 85, 99, 0.9);
    cursor: not-allowed;
  }
  
  .control-btn.clear-btn {
    background: rgba(239, 68, 68, 0.9);
  }
  
  .control-btn.clear-btn:hover:not(:disabled) {
    background: rgba(239, 68, 68, 1);
  }
  
  .btn-icon {
    font-style: normal;
  }
  
  .status-info {
    margin-top: 12px;
    padding: 8px;
    background: rgba(31, 41, 55, 0.5);
    border-radius: 4px;
  }
  
  .info-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .info-label {
    color: #9ca3af;
  }
  
  .loading-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
  }
  
  .loading-spinner {
    width: 32px;
    height: 32px;
    border: 3px solid #f3f3f3;
    border-top: 3px solid #3498db;
    border-radius: 50%;
    animation: spin 1s linear infinite;
  }
  
  .loading-text {
    margin-top: 8px;
    color: white;
  }
  
  @keyframes spin {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  
  .collapse-btn {
    background: none;
    border: none;
    color: #999;
    cursor: pointer;
    padding: 0 4px;
    font-size: 16px;
  }
  
  .collapse-btn:hover {
    color: #fff;
  }
  </style>