<template>
  <!-- 返回按钮 - 只在有子分析时显示，独立定位 -->
  <div v-if="visible && hasActiveAnalysis" class="back-button-container">
    <button class="back-btn" @click="backToMain">
      <i class="icon-back">←</i>
      <span>返回主面板</span>
    </button>
    <button class="close-analysis-btn" @click="closeDialog">
      <i class="icon-close">✕</i>
      <span>关闭分析</span>
    </button>
  </div>

  <!-- 主面板 - 只在没有子分析时显示，独立定位 -->
  <div v-if="visible && !hasActiveAnalysis" class="land-measurement-panel">
      <div class="panel-header">
        <h3>土地量测分析</h3>
        <button class="close-btn" @click="closeDialog">✕</button>
      </div>
      
      <div class="panel-content">
        <div class="analysis-grid">
          <button 
            class="analysis-btn"
            @click="openAnalysis('slope')"
          >
            <i class="icon-slope"></i>
            <span>坡度分析</span>
          </button>
          
          <button 
            class="analysis-btn"
            @click="openAnalysis('flood')"
          >
            <i class="icon-flood"></i>
            <span>淹没分析</span>
          </button>
          
          <button 
            class="analysis-btn"
            @click="openAnalysis('cutfill')"
          >
            <i class="icon-cutfill"></i>
            <span>填挖分析</span>
          </button>
          
          <!-- <button 
            class="analysis-btn"
            @click="openAnalysis('volume')"
          >
            <i class="icon-volume"></i>
            <span>方量分析</span>
          </button> -->
          
          <button 
            class="analysis-btn"
            @click="openAnalysis('contour')"
          >
            <i class="icon-contour"></i>
            <span>等高线分析</span>
          </button>
        </div>
        
        <div class="operation-buttons">
          <button class="clear-btn" @click="clearAllAnalysis">清除所有分析</button>
          <button class="reset-btn" @click="resetView">重置视角</button>
        </div>
      </div>
    </div>
    
    <!-- 返回按钮 - 只在有子分析时显示 -->
    <div v-if="hasActiveAnalysis" class="back-button-container">
      <button class="back-btn" @click="backToMain">
        <i class="icon-back">←</i>
        <span>返回主面板</span>
      </button>
      <button class="close-analysis-btn" @click="closeDialog">
        <i class="icon-close">✕</i>
        <span>关闭分析</span>
      </button>
    </div>
    
    <!-- 子分析组件 -->
    <SlopeAnalysis 
      ref="slopeRef" 
      v-if="showSlope" 
      :viewer="viewer" 
      @close="closeAnalysis('slope')" 
      @back="backToMain"
    />
    
    <FloodAnalysis 
      ref="floodRef" 
      v-if="showFlood" 
      :viewer="viewer" 
      @close="closeAnalysis('flood')" 
      @back="backToMain"
    />
    
    <CutFillAnalysis 
      ref="cutfillRef" 
      v-if="showCutFill" 
      :viewer="viewer" 
      @close="closeAnalysis('cutfill')" 
      @back="backToMain"
    />
    
    <VolumeAnalysis 
      ref="volumeRef" 
      v-if="showVolume" 
      :viewer="viewer" 
      @close="closeAnalysis('volume')" 
      @back="backToMain"
    />
    
    <ContourAnalysis 
      ref="contourRef" 
      v-if="showContour" 
      :viewer="viewer" 
      @close="closeAnalysis('contour')" 
      @back="backToMain"
    />

</template>

<script setup>
import { ref, nextTick, computed } from 'vue';
import SlopeAnalysis from './SlopeAnalysis.vue';
import FloodAnalysis from './FloodAnalysis.vue';
import CutFillAnalysis from './CutFillAnalysis.vue';
import VolumeAnalysis from './VolumeAnalysis.vue';
import ContourAnalysis from './ContourAnalysis.vue';

// Props
const props = defineProps({
  viewer: {
    type: Object,
    required: true
  }
});

// Emits
const emit = defineEmits(['close']);

// 状态管理
const visible = ref(false);
const currentAnalysis = ref('');

// 各分析组件的显示状态
const showSlope = ref(false);
const showFlood = ref(false);
const showCutFill = ref(false);
const showVolume = ref(false);
const showContour = ref(false);

// 组件引用
const slopeRef = ref(null);
const floodRef = ref(null);
const cutfillRef = ref(null);
const volumeRef = ref(null);
const contourRef = ref(null);

// 计算属性：是否有活跃的分析
const hasActiveAnalysis = computed(() => {
  return showSlope.value || showFlood.value || showCutFill.value || 
         showVolume.value || showContour.value;
});

// 方法
const openDialog = () => {
  visible.value = true;
  console.log('土地量测面板已打开');
};

const closeDialog = () => {
  visible.value = false;
  closeAllAnalysis();
  emit('close');
  console.log('土地量测面板已关闭');
};

const openAnalysis = (type) => {
  // 先关闭其他分析
  closeAllAnalysis();
  
  currentAnalysis.value = type;
  
  switch(type) {
    case 'slope':
      showSlope.value = true;
      nextTick(() => {
        if (slopeRef.value) {
          slopeRef.value.openDialog();
        }
      });
      break;
    case 'flood':
      showFlood.value = true;
      nextTick(() => {
        if (floodRef.value) {
          floodRef.value.openDialog();
        }
      });
      break;
    case 'cutfill':
      showCutFill.value = true;
      nextTick(() => {
        if (cutfillRef.value) {
          cutfillRef.value.openDialog();
        }
      });
      break;
    case 'volume':
      showVolume.value = true;
      nextTick(() => {
        if (volumeRef.value) {
          volumeRef.value.openDialog();
        }
      });
      break;
    case 'contour':
      showContour.value = true;
      nextTick(() => {
        if (contourRef.value) {
          contourRef.value.openDialog();
        }
      });
      break;
  }
  
  console.log(`打开${type}分析`);
};

const closeAnalysis = (type) => {
  switch(type) {
    case 'slope':
      showSlope.value = false;
      break;
    case 'flood':
      showFlood.value = false;
      break;
    case 'cutfill':
      showCutFill.value = false;
      break;
    case 'volume':
      showVolume.value = false;
      break;
    case 'contour':
      showContour.value = false;
      break;
  }
  
  if (currentAnalysis.value === type) {
    currentAnalysis.value = '';
  }
  
  console.log(`关闭${type}分析`);
};

const closeAllAnalysis = () => {
  showSlope.value = false;
  showFlood.value = false;
  showCutFill.value = false;
  showVolume.value = false;
  showContour.value = false;
  currentAnalysis.value = '';
};

// 新增：返回主面板方法
const backToMain = () => {
  closeAllAnalysis();
  console.log('返回主面板');
};

const clearAllAnalysis = () => {
  // 清除所有分析结果
  closeAllAnalysis();
  if (props.viewer) {
    // 清除所有图元和实体
    props.viewer.scene.primitives.removeAll();
    props.viewer.entities.removeAll();
  }
  console.log('已清除所有分析结果');
};

const resetView = () => {
  if (props.viewer) {
    props.viewer.camera.flyHome(2.0);
  }
  console.log('视角已重置');
};

// 暴露方法给父组件
defineExpose({
  openDialog,
  closeDialog
});
</script>

<style scoped>
/* 返回按钮容器 */
.back-button-container {
  position: fixed;
  top: 20px;
  left: 20px;
  display: flex;
  gap: 10px;
  z-index: 1002;
}

.back-btn, .close-analysis-btn {
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 10px 15px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(26, 188, 156, 0.3);
}

.back-btn:hover, .close-analysis-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(26, 188, 156, 0.4);
}

.close-analysis-btn {
  background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);
  box-shadow: 0 4px 12px rgba(231, 76, 60, 0.3);
}

.close-analysis-btn:hover {
  box-shadow: 0 6px 20px rgba(231, 76, 60, 0.4);
}

.icon-back, .icon-close {
  font-size: 16px;
  font-weight: bold;
}

/* 主面板 - 居中显示，不使用全屏覆盖 */
.land-measurement-panel {
  position: fixed;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
  border-radius: 12px;
  box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
  padding: 0;
  width: 500px;
  max-height: 600px;
  overflow: hidden;
  border: 1px solid #52c4b3;
  z-index: 1000;
  pointer-events: auto;
}

.panel-header {
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
  color: white;
  padding: 15px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.panel-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.close-btn {
  background: none;
  border: none;
  color: white;
  font-size: 20px;
  cursor: pointer;
  padding: 5px;
  border-radius: 50%;
  transition: background-color 0.3s;
}

.close-btn:hover {
  background-color: rgba(255, 255, 255, 0.2);
}

.panel-content {
  padding: 20px;
}

.analysis-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 15px;
  margin-bottom: 20px;
}

.analysis-btn {
  background: linear-gradient(135deg, #3498db 0%, #2980b9 100%);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 15px 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(52, 152, 219, 0.3);
}

.analysis-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(52, 152, 219, 0.4);
}

.analysis-btn i {
  font-size: 24px;
  width: 24px;
  height: 24px;
}

.analysis-btn span {
  font-size: 12px;
  font-weight: 500;
}

/* 图标样式 */
.icon-slope::before { content: "⛰️"; }
.icon-flood::before { content: "🌊"; }
.icon-cutfill::before { content: "⚒️"; }
.icon-volume::before { content: "📐"; }
.icon-contour::before { content: "🗺️"; }

.operation-buttons {
  display: flex;
  gap: 10px;
  justify-content: center;
}

.clear-btn, .reset-btn {
  background: linear-gradient(135deg, #95a5a6 0%, #7f8c8d 100%);
  border: none;
  border-radius: 6px;
  color: white;
  padding: 10px 15px;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.3s ease;
}

.clear-btn:hover, .reset-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(149, 165, 166, 0.3);
}

.clear-btn {
  background: linear-gradient(135deg, #e67e22 0%, #d35400 100%);
}

.clear-btn:hover {
  box-shadow: 0 4px 12px rgba(230, 126, 34, 0.3);
}

/* 返回按钮容器 */
.back-button-container {
  position: fixed;
  top: 20px;
  left: 20px;
  display: flex;
  gap: 10px;
  z-index: 1001;
}

.back-btn, .close-analysis-btn {
  background: linear-gradient(135deg, #1abc9c 0%, #16a085 100%);
  border: none;
  border-radius: 8px;
  color: white;
  padding: 10px 15px;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  transition: all 0.3s ease;
  box-shadow: 0 4px 12px rgba(26, 188, 156, 0.3);
}

.back-btn:hover, .close-analysis-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 20px rgba(26, 188, 156, 0.4);
}

.close-analysis-btn {
  background: linear-gradient(135deg, #e74c3c 0%, #c0392b 100%);
  box-shadow: 0 4px 12px rgba(231, 76, 60, 0.3);
}

.close-analysis-btn:hover {
  box-shadow: 0 6px 20px rgba(231, 76, 60, 0.4);
}

.icon-back, .icon-close {
  font-size: 16px;
  font-weight: bold;
}
</style>