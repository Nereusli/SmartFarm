<!-- test.vue -->
<template>
  <div>
    <button @click="testTerrainAccess">测试地形访问</button>
  </div>
</template>

<script setup>
import * as Cesium from 'cesium'
import { defineExpose } from 'vue'

// 接收父组件传入的 viewer 实例
const props = defineProps({
  viewer: Object
})

// 测试函数：采样地形
const testTerrainAccess = async () => {
  if (!props.viewer) {
    console.error("未获取到 Cesium Viewer 实例")
    return
  }

  const terrainProvider = props.viewer.terrainProvider
  if (!terrainProvider) {
    console.error("❌ 未获取到 terrainProvider")
    return
  }

  const center = props.viewer.camera.positionWC
  const cartographic = Cesium.Cartographic.fromCartesian(center)

  try {
    const updated = await Cesium.sampleTerrainMostDetailed(terrainProvider, [cartographic])
    console.log("✅ 当前中心位置地形高度:", updated[0].height.toFixed(2), "米")
  } catch (err) {
    console.error("❌ 地形采样失败:", err)
  }
}

// ✨暴露方法供父组件调用
defineExpose({
  testTerrainAccess
})
</script>

<style scoped>
button {
  margin: 10px;
  padding: 6px 12px;
  font-size: 14px;
}
</style>
