
<template>
  <div id="Myapp">
    <!-- 顶部导航栏 -->
    <div id="navbar">
      <div class="nav-left">
              <!-- 新增控制按钮 -->
      <button id="toggle-left-box" @click="toggleLeftBox">
        {{ showLeftBox ? '隐藏功能' : '基础功能' }}
      </button>
        <div class="nav-item"@click="toggleBigScreen">数据监看</div>
        <div class="nav-item"@click="toggletest">农地量测</div>
        <div class="nav-item"@click="toggletest2">突发事件</div>
        <div class="nav-item"@click="toggletest3">高效路径规划</div>
      </div>

      <div class="nav-center">
        <div class="title-cn">智慧农地</div>
        <div class="title-en"> Intelligent Agriculture</div>
      </div>

      <div class="nav-right">
        <div class="nav-item"@click="toggleDisasterSimulation">灾害模拟</div>

        <div class="nav-item-wrapper" @click="toggleDropdown">
          <div class="nav-item">农地规划</div>
            <div v-if="showDropdown" class="dropdown">
              <div @click.stop="toggleFarmPanel">添加农地</div>
              <div @click.stop="toggleDronePanel">农机巡航</div>
            </div>
        </div>

        <div class="nav-item"@click="toggleSceneEffects">场景效果</div>
      </div>
    </div>

    <!-- 主体内容 -->
    <div id="main-content">

      <!-- 盒子-大屏 -->
      <div id="big-screen"v-show="showBigScreen">

        <div class="content">
            <!--左边-->
            <div class="content-left fl">
                <!--左上-->
                <div class="left-top">
                    <div class="title">
                        <span>蔬菜类别</span>
                    </div>
                    <div class="allnav1" id="ceshi1"></div>
                </div>
                <!--左下-->
                <div class="left-bottom">
                    <div class="title">
                        <span>产量/种植面积</span>
                    </div>
                    <div class="allnav2" id="ceshi2"></div>
                </div>
            </div>
            <!--右边-->
            <div class="content-right fr">
                <!--右上-->
                <div class="right-top">
                  <div class="title">
                      <span>基本信息</span>
                  </div>
                  <div class="list">
                      <p>智慧农业大屏融合物联网、传感器、遥感影像、大数据等核心技术，构建集信息采集、数据分析、远程控制、智能预警于一体的数字化平台，全面覆盖气象环境、土壤墒情、作物长势、病虫害监测、农机调度等关键环节，实现农业生产实时感知、精准管理与科学决策支持。</p>
                      <ul>
                          <li><span class="label">建筑面积</span><span class="value">1168亩</span></li>
                          <li><span class="label">农户总数</span><span class="value">867户</span></li>
                          <li><span class="label">人口总数</span><span class="value">13万</span></li>
                          <li><span class="label">年总产值</span><span class="value">680万</span></li>
                          <li><span class="label">年总产值</span><span class="value">4651万</span></li>
                          <li><span class="label">年总产值</span><span class="value">4546万</span></li>
                      </ul>
                  </div>
                </div>  
                <!--右下-->
                <div class="right-bottom">
                    <div class="title">
                        <span>销量排行</span>
                    </div>

                    <div class="echart wenzi">
                        <div class="gun">
                            <span>名称</span>
                            <span>同比</span>
                            <span>销量</span>
                        </div>
                        <div id="FontScroll" class="myscroll">
                            <ul>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b> 1.辣椒</b>
                                        </span>
                                        <span>2.3%</span>
                                        <span>45顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>2.白菜</b>
                                        </span>
                                        <span>2.2%</span>
                                        <span>44.5顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>3.茄子</b>
                                        </span>
                                        <span>2.15%</span>
                                        <span>44.3顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>4.莴笋</b>
                                        </span>
                                        <span>2.1%</span>
                                        <span>43.5顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>5.洋芋</b>
                                        </span>
                                        <span>2%</span>
                                        <span>43顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>6.藕</b>
                                        </span>
                                        <span>1.95%</span>
                                        <span>42.6顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>7.豌豆</b>
                                        </span>
                                        <span>1.93%</span>
                                        <span>42.3顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>8.玉米</b>
                                        </span>
                                        <span>1.9%</span>
                                        <span>42顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>9.西红柿</b>
                                        </span>
                                        <span>1.8%</span>
                                        <span>41顿</span>
                                    </div>
                                </li>
                                <li>
                                    <div class="fontInner clearfix">
                                        <span>
                                            <b>10.西红柿</b>
                                        </span>
                                        <span>1.8%</span>
                                        <span>41顿</span>
                                    </div>
                                </li>

                            </ul>
                        </div>
                    </div>
                </div>

            </div>
       
         </div>


     
     
      </div> 

      <!-- 盒子-左 -->
      <div id="left-box" v-show="showLeftBox">

        <!-- 左侧功能目录box -->
         <div id="sidebar0">
            <!-- 标题 -->
            <div id="Lable">
                    <p>功能目录</p>
            </div>
            <!-- 功能目录内容 -->
            <div id="sidebar">
              <ul>
                <!-- 影像数据切换 -->
                <li>
                  <h4>影像数据切换</h4>
                  <button @click="switchImageryLayer('天地图影像')">天地图影像</button>
                  <button @click="switchImageryLayer('腾讯影像')">腾讯影像</button>
                  <button @click="switchImageryLayer('高德影像')">高德影像</button>
                  <button @click="switchImageryLayer('ArcGIS影像')">ArcGIS影像</button>
                  <button @click="switchImageryLayer('OSM影像')">OSM影像</button>
                </li>

                <!-- 地形数据切换 -->
                <li>
                  <h4>地形数据切换</h4>
                  <button @click="switchTerrainLayer('默认地形')">默认地形</button>
                  <button @click="switchTerrainLayer('Cesium地形')">Cesium地形</button>
                  <button @click="switchTerrainLayer('Google Earth Enterprise地形')">Google Earth Enterprise地形</button>
                  <button @click="switchTerrainLayer('ArcGIS地形')">ArcGIS地形</button>
                  <button @click="switchTerrainLayer('VR地形')">VR地形</button>
                </li>

                <!-- 视角切换 -->
                <li>
                  <h4>视角切换</h4>
                  <button @click="switchView('top')">俯视视角</button>
                  <button @click="switchView('firstPerson')">第一人称视角</button>
                  <button @click="switchView('side')">侧面视角</button>
                </li>

                <!-- 视域切换 -->
                <li>
                  <h4>视域切换</h4>
                  <input type="range" min="30" max="120" step="1" @input="adjustFOV($event.target.value)" />
                </li>

                <!-- 数据加载 -->
                <li>
                  <h4>数据加载</h4>
                  <button @click="loadLocal3DTiles">加载本地 3D Tiles</button>
                  <button @click="loadOnline3DTiles">加载在线 3D Tiles</button>
                  <button @click="loadGLTF">加载 glTF</button>
                  <button @click="toggleGeoJsonPanel">加载 GeoJSON 数据</button>

                </li>

                <!-- 空间分析 -->
                <li>
                  <h4>空间分析</h4>
                  <!-- <button @click="runTerrainTest">从父组件触发地形测试</button>-->
    
                  <!-- 引入子组件 -->
                  <!-- <TestComponent ref="testRef" :viewer="viewer" /> -->
    
                  <button @click="performAnalysis('pathPlanning')">路径规划分析</button>
                  <button @click="performAnalysis('lineOfSight')">通视分析</button>
                  <button @click="performAnalysis('viewshed')">可视域分析</button>
                  <button @click="performAnalysis('buffer')">缓冲区分析</button>
                </li>

              </ul>
            </div>
         </div>


        <!-- 位置坐标信息 -->
        <div id="coordinate-display">
          <h4>位置坐标信息</h4>
          <p>X: {{ cartesian.x }}</p>
          <p>Y: {{ cartesian.y }}</p>
          <p>Z: {{ cartesian.z }}</p>
          <p>经度：{{ longitude }}°</p>
          <p>纬度：{{ latitude }}°</p>
          <p>高度：{{ height }} 米</p>
        </div>
      </div>

      <!-- 盒子右- Cesium 容器 -->
      <div id="cesiumContainer"></div>

       <!-- 弹出 GeoJsonPanel -->
      <GeoJsonPanel ref="geoJsonPanel" v-if="showGeoJsonPanel" :viewer="viewer" @close="toggleGeoJsonPanel" />

      <!-- 弹出 RoutePlanningAnalysis -->
      <RoutePlanningAnalysis ref="routePlanningRef" v-if="showRoutePlanning" :viewer="viewer" @close="toggleRoutePlanning" />

      <!-- 弹出 LineOfSightAnalysis -->
      <LineOfSightAnalysis ref="lineOfSightRef" v-if="showLineOfSight" :viewer="viewer" @close="toggleLineOfSight" />
      
      <!-- 弹出 ViewshedAnalysis -->
      <ViewshedAnalysis ref="viewshedRef" v-if="showViewshed" :viewer="viewer" @close="toggleViewshed" />
      
      <!-- 弹出 BufferAnalysis -->
      <BufferAnalysis ref="bufferRef" v-if="showBuffer" :viewer="viewer" @close="toggleBuffer" />

      <!-- 弹出场景效果面板 -->
      <SceneEffects ref="sceneEffectsRef" v-if="showSceneEffects" :viewer="viewer" @close="toggleSceneEffects" />

      <!-- 弹出灾害模拟面板 -->
      <DisasterSimulation ref="disasterSimulationRef" v-if="showDisasterSimulation" :viewer="viewer"@close="toggleDisasterSimulation" />

      <!-- 弹出农地面板 -->
      <FarmPlanning ref="farmPlanningRef" v-if="showFarmPanel" :viewer="viewer" :farmData="farmData" @updateFarmData="updateFarmData" @close="toggleFarmPanel" />

      <!-- 弹出农机巡航面板 -->
      <DronePatrol ref="dronePatrolRef" v-if="showDronePanel" :viewer="viewer" :farmData="farmData" @close="toggleDronePanel" />

       <!-- 弹出农机巡航面板 -->
      <DronePatrol2 ref="dronePatrolRef" v-if="showDronePanel2" :viewer="viewer" @close="toggletest" />

      <!-- 弹出突发事件面板 -->
      <Contingency ref="contingencyRef" v-if="showContingency" :viewer="viewer" @close="toggletest2" />

      <!-- 弹出路径规划面板 -->
      <Path ref="pathRef" v-if="showPath" :viewer="viewer" @close="toggletest3" />

     

    </div>
  </div>
</template>

<script setup>
//样式
import "./Style/App.css"

import registerPolylineTrailLinkMaterial from './Style/js/registerPolylineTrailLinkMaterial.js';//引入自定义材质


import { onMounted} from 'vue'//引入vue的onMounted
import * as Cesium from 'cesium'//把cesium引入进来，支持cesium.
import { ref } from 'vue'//引入vue的ref
import { nextTick } from 'vue';////引入vue的nextTick
import * as echarts from 'echarts';

import GeoJsonPanel from './components/GeoJsonPanel.vue';
import RoutePlanningAnalysis from './components/RoutePlanningAnalysis.vue';
import LineOfSightAnalysis from './components/LineOfSightAnalysis.vue';
import ViewshedAnalysis from './components/ViewshedAnalysis.vue';
import BufferAnalysis from './components/BufferAnalysis.vue';

import DronePatrol2 from './components/DronePatrol2.vue';//引入农机巡航组件2

import Contingency from "./components/Contingency.vue";

//新功能
import SceneEffects from './components/newFunction/SceneEffects.vue';//引入场景效果组件
import FarmPlanning from './components/newFunction/FarmPlanning.vue';
import DronePatrol from './components/newFunction/DronePatrol.vue';
import DisasterSimulation from './components/newFunction/DisasterSimulation.vue';//引入灾害模拟组件
import Path from './components/newFunction/Path.vue';//引入路径规划组件

//样式相关的变量——显示消失功能面板
const showLeftBox = ref(false) // 新增控制 left-box 显示的变量
// 切换 left-box 显示/隐藏
const toggleLeftBox = () => {
  showLeftBox.value = !showLeftBox.value
}

//下拉按钮
const showDropdown = ref(false)

const toggleDropdown = () => {
  showDropdown.value = !showDropdown.value
}

//测试农地量测
const showDronePanel2 = ref(false); // 控制农地量测面板的显示状态
const toggletest = () => {
  showDronePanel2.value = !showDronePanel2.value;
};

//path
const showPath = ref(false); // 控制路径规划面板的显示状态
const toggletest3 = () => {
  showPath.value = !showPath.value;
  console.log('路径规划面板切换状态:', showPath.value);
 
};

//测试突发事件
const showContingency = ref(false); // 控制突发事件面板的显示状态
const toggletest2 = () => {
  showContingency.value = !showContingency.value;
  console.log('突发事件面板切换状态:', showContingency.value);
};


//大屏显示
const showBigScreen = ref(false) // 控制大屏显示的变量
// 切换大屏显示/隐藏
const toggleBigScreen = () => {
  showBigScreen.value = !showBigScreen.value;
};

//灾害模拟面板
const showDisasterSimulation = ref(false); // 控制灾害模拟面板的显示状态
const disasterSimulationRef = ref(null); // 引用灾害模拟组件
const toggleDisasterSimulation = () => {
  showDisasterSimulation.value = !showDisasterSimulation.value;
  console.log('灾害模拟面板切换状态:', showDisasterSimulation.value);
  if (showDisasterSimulation.value) {
    nextTick(() => {
      if (disasterSimulationRef.value) {
        disasterSimulationRef.value.openDialog(); // 调用子组件的 openDialog 方法
        console.log('DisasterSimulation openDialog 已调用');
      } else {
        console.error('DisasterSimulation 引用未找到');
      }
    });
  }
};

//农地规划面板
const showFarmPanel = ref(false);
const farmPlanningRef = ref(null); // 引用农地规划组件
const toggleFarmPanel = () => {
  showFarmPanel.value = !showFarmPanel.value;
  console.log('农地规划面板切换状态:', showFarmPanel.value);
  if (showFarmPanel.value) {
    nextTick(() => {
      if (farmPlanningRef.value) {
        farmPlanningRef.value.openDialog(); // 调用子组件的 openDialog 方法
        console.log('FarmPlanning openDialog 已调用');
      } else {
        console.error('FarmPlanning 引用未找到');
      }
    });
  }
};

// 农机巡航面板
const showDronePanel = ref(false);
const dronePatrolRef = ref(null); // 引用农机巡航组件
const farmData = ref([]); // 共享农田数据
// 新增切换农机巡航面板
const toggleDronePanel = () => {
  showDronePanel.value = !showDronePanel.value;
  console.log('农机巡航面板切换状态:', showDronePanel.value);
  if (showDronePanel.value) {
    nextTick(() => {
      if (dronePatrolRef.value) {
        dronePatrolRef.value.openDialog(); // 调用子组件的 openDialog 方法
        console.log('DronePatrol openDialog 已调用');
      } else {
        console.error('DronePatrol 引用未找到');
      }
    });
  }
};
// 更新农田数据
const updateFarmData = (farm) => {
  farmData.value.push(farm);
};


const cesiumContainer = ref(null); // cesium的容器
const viewer = ref(null);
const terrainProviders = ref({}); // 地形图层
// 初始化坐标信息
const cartesian = ref({ x: 0, y: 0, z: 0 });
const longitude = ref(0);
const latitude = ref(0);
const height = ref(0);
const showGeoJsonPanel = ref(false); // 控制 GeoJsonPanel 的显示状态
const geoJsonPanel = ref(null);//链接父子组件的接口，在上面声明的一个，ref="geoJsonPanel" 代表子组件的引用

const showRoutePlanning = ref(false); // 控制路径规划分析面板的显示状态
const routePlanningRef = ref(null); // 路径规划分析组件的引用

const showLineOfSight = ref(false); // 控制通视分析面板的显示状态
const lineOfSightRef = ref(null); // 通视分析组件的引用

const showViewshed = ref(false); // 控制可视域分析面板的显示状态
const viewshedRef = ref(null); // 可视域分析组件的引用

const showBuffer = ref(false); // 控制缓冲区分析面板的显示状态
const bufferRef = ref(null); // 缓冲区分析组件的引用


const showSceneEffects = ref(false);// 控制场景效果面板显示
const sceneEffectsRef = ref(null); // 场景效果组件的引用

// 切换 GeoJSON 面板显示状态
const toggleGeoJsonPanel = () => {
  showGeoJsonPanel.value = !showGeoJsonPanel.value;
  console.log('toggleGeoJsonPanel 被调用，当前 showGeoJsonPanel:', showGeoJsonPanel.value);
  if (showGeoJsonPanel.value) {
    nextTick(() => {
      if (geoJsonPanel.value) {
        geoJsonPanel.value.openDialog();// 调用子组件的 openDialog 方法
        console.log('openDialog 已调用');
      } else {
        console.error('GeoJsonPanel 引用未找到');
      }
    });
  }
};

// 切换路径规划分析面板显示状态
const toggleRoutePlanning = () => {
  showRoutePlanning.value = !showRoutePlanning.value;
  console.log('toggleRoutePlanning 被调用，当前 showRoutePlanning:', showRoutePlanning.value);
  if (showRoutePlanning.value) {
    nextTick(() => {
      if (routePlanningRef.value) {
        routePlanningRef.value.openDialog();
        console.log('RoutePlanningAnalysis openDialog 已调用');
      } else {
        console.error('RoutePlanningAnalysis 引用未找到');
      }
    });
  }
};

// 切换通视分析面板显示状态
const toggleLineOfSight = () => {
  showLineOfSight.value = !showLineOfSight.value;
  console.log('toggleLineOfSight 被调用，当前 showLineOfSight:', showLineOfSight.value);
  if (showLineOfSight.value) {
    nextTick(() => {
      if (lineOfSightRef.value) {
        lineOfSightRef.value.openDialog();
        console.log('LineOfSightAnalysis openDialog 已调用');
      } else {
        console.error('LineOfSightAnalysis 引用未找到');
      }
    });
  }
};

// 切换可视域分析面板显示状态
const toggleViewshed = () => {
  showViewshed.value = !showViewshed.value;
  console.log('toggleViewshed 被调用，当前 showViewshed:', showViewshed.value);
  if (showViewshed.value) {
    nextTick(() => {
      if (viewshedRef.value) {
        viewshedRef.value.openDialog();
        console.log('ViewshedAnalysis openDialog 已调用');
      } else {
        console.error('ViewshedAnalysis 引用未找到');
      }
    });
  }
};

//切换缓冲区
const toggleBuffer = () => {
  showBuffer.value = !showBuffer.value;
  console.log('toggleBuffer 被调用，当前 showBuffer:', showBuffer.value);
  if (showBuffer.value) {
    nextTick(() => {
      if (bufferRef.value) {
        bufferRef.value.openDialog();
        console.log('BufferAnalysis openDialog 已调用');
      } else {
        console.error('BufferAnalysis 引用未找到');
      }
    });
  }
};

// 切换场景效果面板显示状态
const toggleSceneEffects = () => {
  showSceneEffects.value = !showSceneEffects.value;
  if (showSceneEffects.value) {
    nextTick(() => {
      if (sceneEffectsRef.value) {
        sceneEffectsRef.value.openDialog();
        console.log('SceneEffects 面板已打开');
      } else {
        console.error('SceneEffects 引用未找到');
      }
    });
  }
};

// 空间分析功能
const performAnalysis = async (type) => {
  if (type === 'pathPlanning') {
    toggleRoutePlanning();
    console.log('执行路径规划分析...');
  } else if (type === 'lineOfSight') {
    toggleLineOfSight();
    console.log('执行通视分析...');
  } else if (type === 'viewshed') {
    toggleViewshed();
    console.log('执行可视域分析...');
  } else if (type === 'buffer') {
    toggleBuffer();
    console.log('执行缓冲区分析...');
  }
};

// 定义影像图层映射
const imageryProviders = {
  "天地图影像": new Cesium.WebMapTileServiceImageryProvider({
   // url: 'http://{s}.tianditu.com/DataServer?T=img_w&X={x}&Y={y}&L={z}&tk=d98251e89ed4ea15dcf65711ed859ad0',
    url: "http://{s}.tianditu.com/img_w/wmts?tk=d98251e89ed4ea15dcf65711ed859ad0",  
    layer: "img",
    style: "default",
    format: "tiles",
    tileMatrixSetID: "w",
    maximumLevel: 18,
    subdomains: ["t0", "t1", "t2", "t3", "t4", "t5", "t6", "t7"],
    credit: "天地图影像服务",
  }),
  "腾讯影像": new Cesium.UrlTemplateImageryProvider({
    url: "https://p2.map.gtimg.com/sateTiles/{z}/{sx}/{sy}/{x}_{reverseY}.jpg?version=400",
    customTags: {
      sx: function (imageryProvider, x, y, level) {
        return x >> 4;
      },
      sy: function (imageryProvider, x, y, level) {
        return ((1 << level) - y) >> 4;
      },
    },
    name: "腾讯影像",
  }),
  "高德影像": new Cesium.UrlTemplateImageryProvider({
    url: "http://webst02.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}",
    name: "高德影像",
  }),
  "ArcGIS影像":new Cesium.WebMapTileServiceImageryProvider({
    url : 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/WMTS',
    layer : 'USGSShadedReliefOnly',
    style : 'default',
    format : 'image/jpeg',
    tileMatrixSetID : 'default028mm',
    // tileMatrixLabels : ['default028mm:0', 'default028mm:1', 'default028mm:2' ...],
    maximumLevel: 19,
    credit : new Cesium.Credit('U. S. Geological Survey')
  }),
  "OSM影像": new Cesium.OpenStreetMapImageryProvider({
    url: "https://a.tile.openstreetmap.org/",
    name: "OSM影像",
  }),
};

// 切换影像图层-函数
const switchImageryLayer = async (name) => {
  const MyimageryLayers = ref(null); // 使用 ref 存储 imageryLayers
  MyimageryLayers.value = viewer.value.imageryLayers;
  if (!viewer.value) {
    console.error("Viewer 未初始化");
    return;
  }
  if (!MyimageryLayers.value) {
    console.error("MyimageryLayers 未初始化");
    return;
  }
  const provider = imageryProviders[name];
  if (!provider) {
    console.error(`影像图层 "${name}" 不存在`);
    return;
  }
  MyimageryLayers.value.removeAll(true); // 移除所有影像图层
  MyimageryLayers.value.addImageryProvider(provider); // 添加新的影像图层
  console.log("影像图层已切换:", name);
};


// //定义地形图层映射
// const terrainProviders = {
//   "默认地形": new Cesium.EllipsoidTerrainProvider(), // 默认地形
//   "Cesium地形": await Cesium.CesiumTerrainProvider({
//     url: Cesium.IonResource.fromAssetId(3956), // Cesium 提供的 DEM 地形
//     requestVertexNormals: true, // 请求法线数据
//   }),
//   "Google Earth Enterprise地形": new Cesium.GoogleEarthEnterpriseTerrainProvider({
//     metadata: new Cesium.GoogleEarthEnterpriseMetadata('http://www.earthenterprise.org/3d'),
//   }),
//   "ArcGIS地形": new Cesium.ArcGISTiledElevationTerrainProvider({
//     url: 'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer',
//     token: 'KED1aF_I4UzXOHy3BnhwyBHU4l5oY6rO6walkmHoYqGp4XyIWUd5YZUC1ZrLAzvV40pR6gBXQayh0eFA8m6vPg..',
//   }),
//   "VR地形": new Cesium.VRTheWorldTerrainProvider({
//     url: 'https://www.vr-theworld.com/vr-theworld/tiles1.0.0/73/',
//   }),

// };


// 切换地形图层-函数
const switchTerrainLayer = async (name) => {
  if (!viewer.value) {
    console.error("Viewer 未初始化");
    return;
  }
  const provider = terrainProviders.value[name];
  if (!provider) {
    console.error(`地形图层 "${name}" 不存在`);
    return;
  }
  try {
    console.log(`正在加载 ${name} 地形...`);
    viewer.value.terrainProvider = provider;
    console.log("地形图层已切换:", name);
  } catch (error) {
    console.error(`切换地形 "${name}" 失败:`, error);
  }
};
// 切换视角-函数
const switchView = (view) => {
  if (!viewer.value) return;

  const views = {
    top: {
      destination: Cesium.Cartesian3.fromDegrees(114.61315, 30.457571, 5000), // 俯视视角
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-90), // 垂直向下
        roll: 0,
      },
    },
    firstPerson: {
      destination: Cesium.Cartesian3.fromDegrees(114.61315, 30.457571, 50), // 第一人称视角
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(0), // 水平视角
        roll: 0,
      },
    },
    side: {
      destination: Cesium.Cartesian3.fromDegrees(114.61315, 30.457571, 500), // 侧面视角
      orientation: {
        heading: Cesium.Math.toRadians(90), // 朝向东侧
        pitch: Cesium.Math.toRadians(-10), // 轻微向下
        roll: 0,
      },
    },
  };

  const selectedView = views[view];
  if (!selectedView) {
    console.error(`视角 "${view}" 不存在`);
    return;
  }

  viewer.value.camera.flyTo(selectedView);
};

// 调整视域-函数
const adjustFOV = (fov) => {
  if (!viewer.value) return;

  // 将 FOV 从角度转换为弧度
  const fovInRadians = Cesium.Math.toRadians(fov);
  viewer.value.scene.camera.frustum.fov = fovInRadians;

  console.log(`视场角已调整为: ${fov} 度`);
};

// 加载本地 3D Tiles
const loadLocal3DTiles = () => {
  if (!viewer.value) return;

  try {
    const tileset = new Cesium.Cesium3DTileset({
      url: '/model/wlc.geojson', // 本地路径
    });

    viewer.value.scene.primitives.add(tileset);

    tileset.readyPromise.then(() => {
      viewer.value.camera.flyToBoundingSphere(tileset.boundingSphere, {
        duration: 2.0,
      });
    });

    console.log('本地 3D Tiles 加载成功');
  } catch (error) {
    console.error('加载本地 3D Tiles 失败:', error);
    alert('加载本地 3D Tiles 失败，请检查路径或文件格式');
  }
};

// 加载 在线3D Tiles
const loadOnline3DTiles = async () => {
  if (!viewer.value) return;
  try {
    var position = Cesium.Cartesian3.fromDegrees(113.3191, 23.109, 1000);
    viewer.value.camera.flyTo({
      destination: position,
      orientation: {
        heading: Cesium.Math.toRadians(0.0),
        pitch: Cesium.Math.toRadians(-90.0),
        roll: 0.0,
      },
    });

    const osmBuildings = await Cesium.createOsmBuildingsAsync();
    osmBuildings.heightReference = Cesium.HeightReference.RELATIVE_TO_GROUND;
    viewer.value.scene.primitives.add(osmBuildings);
  } catch (error) {
    console.error('加载失败:', error);
  }
};


// 加载 glTF 模型（本地）
const loadGLTF = () => {
  if (!viewer.value) return;

  // 本地 glTF 模型 URL，public 目录中的指定模型
  const modelUrl = '/model/salamon_car_showroom .glb';

  // 设置模型地理位置：武汉未来城，初始高度为 0（贴椭球面）
  const position = Cesium.Cartesian3.fromDegrees(
    114.464,    // 经度 (longitude)，武汉未来城的经度坐标
    30.4338,    // 纬度 (latitude)，武汉未来城的纬度坐标
    5            // 高度 (height)，0米表示贴在WGS84椭球面上
  );

  // 添加模型实体到场景中
  const modelEntity = viewer.value.entities.add({
    name: '本地 glTF 模型',  // 实体的名称，方便调试或标识
    position: position,      // 模型的地理位置，使用上面定义的坐标
    model: {
      uri: modelUrl,           // 模型文件的URL路径
      minimumPixelSize: 64,    // 模型的最小像素大小（像素单位），确保远距离可见
      maximumScale: 2000,      // 模型的最大缩放比例（倍数），防止无限放大
      scale: 1.0,              // 模型的整体缩放比例，1.0为原始大小，可调整为0.5放大或2.0缩小
      //color: Cesium.Color.BLACK.withAlpha(0.9), // 模型颜色，设置为红色，透明度0.8（范围：0.0-1.0）
      // silhouetteColor: Cesium.Color.YELLOW,   // 轮廓颜色，设置为黄色
      // silhouetteSize: 2.0,                    // 轮廓宽度（像素单位），可调整为1.0-5.0
      // colorBlendMode: Cesium.ColorBlendMode.MIX, // 颜色混合模式：HIGHLIGHT、REPLACE、MIX
      // colorBlendAmount: 0.5,                  // 混合比例，0.0为原始颜色，1.0为完全覆盖，实现渐变效果
      lighting: true,                          // 启用光照效果，基于场景光源
      imageBasedLighting: true,                // 启用基于图像的光照（IBL），增强PBR效果
      // lightColor: Cesium.Color.WHITE,          // 自定义光照颜色，设置为白色，可调整为其他颜色
      shadows: true,                           // 启用阴影效果，增加真实感
    },
  });

  // 飞行至模型位置
  viewer.value.camera.flyTo({
    destination: position,   // 相机飞行的目标位置，与模型位置一致
    orientation: {
      heading: Cesium.Math.toRadians(0),   // 偏航角（heading），0度表示朝北，可调整为其他角度（0-360度）
      pitch: Cesium.Math.toRadians(-30),   // 俯仰角（pitch），-30度表示向下看，可调整为-90到90度
      roll: 0,                            // 翻滚角（roll），0度表示无侧倾，可调整为-180到180度
    },
    duration: 2.5,           // 飞行动画的持续时间（秒），可调整为1.0或3.0等
  });

  console.log('glTF 模型加载成功');
};


/*在组件挂载到网页后，才执行cesium的Viewer，添加cesium的容器
  cesium的Viewer是cesium的一个类，cesiumContainer是cesium的容器
  cesiumContainer是cesium的容器*/  
onMounted(async () => {

  Cesium.Ion.defaultAccessToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiJhYTk5ZDMxZi0xNmIwLTRlZWUtYTI3NC03YjM2NjYzNDUxMjEiLCJpZCI6MjkzOTMxLCJpYXQiOjE3NDQ2MzA3NzB9._4ymqlBgbHM5bfFoLGCwomS9uR54_a3bjvg07aCdOTk";

  registerPolylineTrailLinkMaterial() // 注册自定义材质
  console.log('自定义材质注册完成');

  //默认显示的视角在中国/武汉-传入经纬度——一个矩形视图框
  Cesium.Camera.DEFAULT_VIEW_RECTANGLE = Cesium.Rectangle.fromDegrees(
    114.29, //经度
    30.56,  //纬度
    114.31, //经度
    30.58  //纬度
  );

  // 异步加载地形提供者
  terrainProviders.value = {
    "默认地形": new Cesium.EllipsoidTerrainProvider(),
    "Cesium地形": await Cesium.createWorldTerrainAsync({
    requestWaterMask: true,
    requestVertexNormals: true,
    }),
    "Google Earth Enterprise地形": new Cesium.GoogleEarthEnterpriseTerrainProvider({
      metadata: new Cesium.GoogleEarthEnterpriseMetadata('http://www.earthenterprise.org/3d'),
    }),
    // "ArcGIS地形": new Cesium.ArcGISTiledElevationTerrainProvider({
    //   url: 'https://elevation3d.arcgis.com/arcgis/rest/services/WorldElevation3D/Terrain3D/ImageServer',
    //   token: 'KED1aF_I4UzXOHy3BnhwyBHU4l5oY6rO6walkmHoYqGp4XyIWUd5YZUC1ZrLAzvV40pR6gBXQayh0eFA8m6vPg..',
    // }),
    // "VR地形": new Cesium.VRTheWorldTerrainProvider({
    //   url: 'https://www.vr-theworld.com/vr-theworld/tiles1.0.0/73/',
    // }),
  };

  // 异步加载地形
  // const terrainProvider = await Cesium.createWorldTerrainAsync({
  //   requestWaterMask: true,
  //   requestVertexNormals: true,
  // });

  const terrainProvider = terrainProviders.value["Cesium地形"]; // 使用初始化的 Cesium 地形

  // 初始化 Cesium Viewer,
  viewer.value=new Cesium.Viewer('cesiumContainer',{
    //各种控件
    homeButton: false,//是否显示home按钮
    sceneModePicker: false,//是否显示场景模式选择器：3D/2D
    navigationHelpButton: false,//是否显示导航帮助按钮
    geocoder: false,//是否显示地名查询控件
    baseLayerPicker: false,//不使用默认的图层选择器
    timeline: false,//是否显示时间轴
    animation: false,//是否显示动画
    fullscreenButton: false,//是否显示全屏按钮


    //terrainProvider: terrainProvider,
    terrainProvider: await Cesium.createWorldTerrainAsync({
    requestWaterMask: true,
    requestVertexNormals: true,
    }),
    

    infoBox: false,//是否显示信息框
    selectionIndicator: false,//是否显示选中指示器

    // 控制默认影像图层
    //imageryProvider:false,
    baselayer: new Cesium.ArcGisMapServerImageryProvider({
      url: 'https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer',
    }),
  })
  console.log('Viewer 初始化完成:', viewer.value);

  //隐藏cesiumlogo
  viewer.value.cesiumWidget.creditContainer.style.display = 'none';

  // 确保 viewer 完全初始化后执行后续操作
  // nextTick(() => {
  //   if (viewer.value) {
  //     console.log('Viewer 已初始化');
  //     // 执行与 Cesium 相关的操作
  //     // 初始化图表和滚动
  //     try {
  //       ceshi1();
  //       ceshi2();
  //     } catch (error) {
  //       console.error('Error initializing charts:', error);
  //     }

  //     const fontScrollElement = document.getElementById('FontScroll');
  //     if (fontScrollElement) {
  //       try {
  //         myScroll(fontScrollElement, { speed: 60, rowHeight: 30 });
  //       } catch (error) {
  //         console.error('Error initializing scroll:', error);
  //       }
  //     } else {
  //       console.error('FontScroll element not found');
  //     }
  //   } else {
  //     console.error('Viewer 初始化失败');
  //   }
  // });

  // 添加双击事件监听
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.value.scene.canvas);
  handler.setInputAction((click) => {
    console.log('双击事件触发');
    const pickedPosition = viewer.value.scene.pickPosition(click.position);
    if (Cesium.defined(pickedPosition)) {
      console.log('位置已定义:', pickedPosition);
      // 更新笛卡尔坐标
      cartesian.value = {
        x: pickedPosition.x.toFixed(2),
        y: pickedPosition.y.toFixed(2),
        z: pickedPosition.z.toFixed(2),
      };

      // 转换为经纬度
      const cartographic = Cesium.Cartographic.fromCartesian(pickedPosition);
      longitude.value = Cesium.Math.toDegrees(cartographic.longitude).toFixed(6);
      latitude.value = Cesium.Math.toDegrees(cartographic.latitude).toFixed(6);
      height.value = cartographic.height.toFixed(2);
    }else {
      console.log('位置未定义');
    }
  }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);


  
})
 console.log(Cesium);

// 图表和滚动函数
const ceshi1 = () => {
  const myChart = echarts.init(document.getElementById('ceshi1'));
  const ydata = [
    { name: '白菜', value: 18 }, { name: '西红柿', value: 16 }, { name: '茄子', value: 15 },
    { name: '辣椒', value: 14 }, { name: '大蒜', value: 10 }, { name: '莴笋', value: 7.9 },
    { name: '洋芋', value: 6.7 }, { name: '藕', value: 6 }, { name: '豌豆', value: 4.5 },
    { name: '玉米', value: 3 },
  ];
  const color = ['#8d7fec', '#5085f2', '#e75fc3', '#f87be2', '#f2719a', '#fca4bb', '#f59a8f', '#fdb301', '#57e7ec', '#cf9ef1'];
  const xdata = ['白菜', '西红柿', '茄子', '辣椒', '大蒜', '莴笋', '洋芋', '藕', '豌豆', '玉米'];

  const option = {
    color: color,
    legend: { orient: 'vertical', x: 'left', top: 'center', left: '53%', bottom: '0%', data: xdata, itemWidth: 8, itemHeight: 8, textStyle: { color: '#fff' }, formatter: name => name },
    series: [{
      type: 'pie', clockwise: false, minAngle: 2, radius: ['20%', '60%'], center: ['30%', '45%'], avoidLabelOverlap: false,
      itemStyle: { normal: { borderColor: '#ffffff', borderWidth: 1 } },
      label: { normal: { show: false, position: 'center', formatter: '{text|{b}}\n{c} ({d}%)', rich: { text: { color: '#fff', fontSize: 14, align: 'center', verticalAlign: 'middle', padding: 8 }, value: { color: '#8693F3', fontSize: 24, align: 'center', verticalAlign: 'middle' } } }, emphasis: { show: true, textStyle: { fontSize: 24 } } },
      data: ydata,
    }],
  };

  myChart.setOption(option);

  myChart.on('click', () => {
    alert("更多模板，关注公众号【DreamCoders】\n回复'BigDataView'即可获取\n或前往Gitee下载 https://gitee.com/iGaoWei/big-data-view");
    setTimeout(() => location.href = 'https://gitee.com/iGaoWei/big-data-view', 20000);
  });

  setTimeout(() => {
    myChart.on('mouseover', params => params.name === ydata[0].name ? myChart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: 0 }) : myChart.dispatchAction({ type: 'downplay', seriesIndex: 0, dataIndex: 0 }));
    myChart.on('mouseout', () => myChart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: 0 }));
    myChart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: 0 });
  }, 1000);

  myChart.currentIndex = -1;
  setInterval(() => {
    const dataLen = option.series[0].data.length;
    myChart.dispatchAction({ type: 'downplay', seriesIndex: 0, dataIndex: myChart.currentIndex });
    myChart.currentIndex = (myChart.currentIndex + 1) % dataLen;
    myChart.dispatchAction({ type: 'highlight', seriesIndex: 0, dataIndex: myChart.currentIndex });
  }, 1000);

  window.addEventListener('resize', () => myChart.resize());
};

const ceshi2 = () => {
  const myChart = echarts.init(document.getElementById('ceshi2'));
  const option = {
    tooltip: { trigger: 'axis' },
    toolbox: { show: true, feature: { mark: { show: true }, dataView: { show: true, readOnly: false }, magicType: { show: true, type: ['line', 'bar'] }, restore: { show: true }, saveAsImage: { show: true } } },
    grid: { top: 'middle', left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    legend: { data: ['产量', '种植面积', '同比增加', '平均产量'], textStyle: { color: '#fff' } },
    xAxis: [{ type: 'category', data: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'], axisLabel: { show: true, textStyle: { color: '#ebf8ac' } }, axisLine: { lineStyle: { color: '#01FCE3' } } }],
    yAxis: [{ type: 'value', name: '产量', axisLabel: { formatter: '{value} 吨', textStyle: { color: '#2EC7C9' } }, axisLine: { lineStyle: { color: '#01FCE3' } } }, { type: 'value', name: '种植面积', axisLabel: { formatter: '{value} 亩', textStyle: { color: '#2EC7C9' } } }],
    series: [
      { name: '产量', type: 'bar', itemStyle: { normal: { barBorderRadius: 5, color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#00FFE3' }, { offset: 1, color: '#4693EC' }]) } }, data: [2.0, 4.9, 7.0, 23.2, 25.6, 76.7, 135.6, 162.2, 32.6, 20.0, 6.4, 3.3] },
      { name: '种植面积', type: 'bar', itemStyle: { normal: { barBorderRadius: 5, color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: '#C1B2EA' }, { offset: 1, color: '#8362C6' }]) } }, data: [2.6, 5.9, 9.0, 26.4, 28.7, 70.7, 175.6, 182.2, 48.7, 18.8, 6.0, 2.3] },
      { name: '同比增加', type: 'line', yAxisIndex: 1, data: [2.0, 2.2, 3.3, 4.5, 6.3, 10.2, 20.3, 23.4, 23.0, 16.5, 12.0, 6.2], lineStyle: { normal: { width: 5, color: { type: 'linear', colorStops: [{ offset: 0, color: '#AAF487' }, { offset: 0.4, color: '#47D8BE' }, { offset: 1, color: '#47D8BE' }], globalCoord: false }, shadowColor: 'rgba(71,216,190, 0.5)', shadowBlur: 10, shadowOffsetY: 7 } }, itemStyle: { normal: { color: '#AAF487', borderWidth: 10, borderColor: '#AAF487' } }, smooth: true },
      { name: '平均产量', type: 'line', yAxisIndex: 1, data: [4.0, 3.2, 2.3, 5.5, 4.3, 11.2, 15.3, 22.4, 21.0, 13.5, 12.0, 10.2], lineStyle: { normal: { width: 5, color: { type: 'linear', colorStops: [{ offset: 0, color: '#F8B854' }, { offset: 0.4, color: '#DE801C' }, { offset: 1, color: '#DE801C' }], globalCoord: false }, shadowColor: 'rgba(71,216,190, 0.5)', shadowBlur: 10, shadowOffsetY: 7 } }, itemStyle: { normal: { color: '#F7AD3E', borderWidth: 10, borderColor: '#F7AD3E' } }, smooth: true },
    ],
  };

  myChart.setOption(option);
  window.addEventListener('resize', () => myChart.resize());
};

const myScroll = (element, options = {}) => {
  const defaults = { speed: 60, rowHeight: 24 };
  const opts = { ...defaults, ...options };
  const sh = opts.rowHeight;
  const speed = opts.speed;

  const obj = element instanceof HTMLElement ? element : document.querySelector(element);
  if (!obj) return console.error('Element not found for myScroll');
  const ul = obj.querySelector('ul');
  if (!ul) return console.error('No <ul> found inside element for myScroll');

  let intId = null;

  function marquee() {
    const currentMarginTop = parseInt(getComputedStyle(ul).marginTop) || 0;
    ul.style.marginTop = `${currentMarginTop - 1}px`;
    const s = Math.abs(currentMarginTop);
    if (s >= sh) {
      const firstLi = ul.querySelector('li');
      if (firstLi) {
        ul.appendChild(firstLi);
        ul.style.marginTop = '0px';
      }
    }
  }

  function startScroll() {
    if (ul.offsetHeight <= obj.offsetHeight) return clearInterval(intId);
    marquee();
  }

  intId = setInterval(startScroll, speed);
  obj.addEventListener('mouseenter', () => clearInterval(intId));
  obj.addEventListener('mouseleave', () => intId = setInterval(startScroll, speed));
};

</script>


/* 这里是样式部分 */
<style scoped>
/*放在   ./Style/App.css里面了 */
</style>
vw
