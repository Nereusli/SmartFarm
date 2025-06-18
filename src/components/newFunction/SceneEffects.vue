<template>
    <div class="scene-effects-panel">
      <div class="panel-header">
        <h4>场景效果</h4>
        <button class="close-btn" @click="closePanel">关闭</button>
      </div>
      <div class="panel-content">
        <button @click="applyEffect('sunny')">晴天</button>
        <button @click="applyEffect('rain')">下雨</button>
        <button @click="applyEffect('snow')">下雪</button>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, onMounted, onUnmounted } from 'vue';
  import * as Cesium from 'cesium';
  import snowImage from '../../assets/image/snow.png';
  import rainImage from '../../assets/image/rain.png';

  
  const props = defineProps({
    viewer: {
      type: Object,
      required: true,
    },
  });
  
  
  const emit = defineEmits(['close']);
  const currentEffect = ref(null);
  let particleSystem = null;
  
  // 雪花参数
  const snowParticleSize = 12.0;
  const snowRadius = 100000.0;
  const minimumSnowImageSize = new Cesium.Cartesian2(snowParticleSize, snowParticleSize);
  const maximumSnowImageSize = new Cesium.Cartesian2(snowParticleSize * 2.0, snowParticleSize * 2.0);
  let snowGravityScratch = new Cesium.Cartesian3();
  
  // 雨滴参数
  const rainParticleSize = 15.0;
  const rainRadius = 100000.0;
  const rainImageSize = new Cesium.Cartesian2(rainParticleSize, rainParticleSize * 2.0);
  let rainGravityScratch = new Cesium.Cartesian3();
  
  const openDialog = () => {
    console.log('场景效果面板已打开');
  };
  
  const closePanel = () => {
    clearEffect();
    emit('close');
  };
  
  const applyEffect = async (effect) => {
    if (!props.viewer || !props.viewer.scene) {
      console.error('Viewer 或 Scene 未初始化');
     
    }

  
    // 清除当前效果
    clearEffect();
    currentEffect.value = effect;
  
    console.log(`应用效果: ${effect}`);
  
    switch (effect) {
      case 'sunny':
        applySunnyEffect();
        break;
      case 'rain':
        await applyRainEffect();
        break;
      case 'snow':
        await applySnowEffect();
        break;
      default:
        console.warn('未知效果:', effect);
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
  
  const clearEffect = () => {
    if (props.viewer) {
      console.log('清除当前效果');
      props.viewer.scene.postProcessStages.removeAll();
      props.viewer.scene.fog.enabled = false;
      props.viewer.scene.skyAtmosphere.brightnessShift = 0;
      props.viewer.scene.skyAtmosphere.hueShift = 0;
      props.viewer.scene.skyAtmosphere.saturationShift = 0;
      if (particleSystem) {
        console.log('移除粒子系统:', particleSystem);
        props.viewer.scene.primitives.remove(particleSystem);
        particleSystem = null;
      }
      props.viewer.scene.requestRender(); // 强制刷新场景
    }
    currentEffect.value = null;
  };
  
  const applySunnyEffect = () => {
    props.viewer.scene.postProcessStages.add(
      new Cesium.PostProcessStage({
        name: 'sunny',
        fragmentShader: `
          uniform sampler2D colorTexture;
          varying vec2 v_textureCoordinates;
          void main() {
            vec4 color = texture2D(colorTexture, v_textureCoordinates);
            color.rgb *= 1.2; // 增加亮度
            gl_FragColor = color;
          }
        `,
      })
    );
    props.viewer.scene.skyAtmosphere.brightnessShift = 0.2;
    props.viewer.scene.fog.enabled = false;
    props.viewer.scene.requestRender();
    console.log('应用晴天效果');
  };
  
  const applySnowEffect = async () => {
    // 雪花更新函数
    const snowUpdate = (particle, dt) => {
      snowGravityScratch = Cesium.Cartesian3.normalize(particle.position, snowGravityScratch);
      Cesium.Cartesian3.multiplyByScalar(
        snowGravityScratch,
        Cesium.Math.randomBetween(-30.0, -300.0),
        snowGravityScratch
      );
      particle.velocity = Cesium.Cartesian3.add(
        particle.velocity,
        snowGravityScratch,
        particle.velocity
      );
      const distance = Cesium.Cartesian3.distance(props.viewer.scene.camera.position, particle.position);
      particle.endColor.alpha = distance > snowRadius ? 0.0 : 1.0 / (distance / snowRadius + 0.1);
    };
  
    try {
      particleSystem = new Cesium.ParticleSystem({
        modelMatrix: new Cesium.Matrix4.fromTranslation(props.viewer.scene.camera.position),
        minimumSpeed: -1.0,
        maximumSpeed: 0.0,
        lifetime: 15.0,
        emitter: new Cesium.SphereEmitter(snowRadius),
        startScale: 0.5,
        endScale: 1.0,
        image: snowImage,
        emissionRate: 500.0, // 降低发射率以优化性能
        startColor: Cesium.Color.WHITE.withAlpha(0.0),
        endColor: Cesium.Color.WHITE.withAlpha(1.0),
        minimumImageSize: minimumSnowImageSize,
        maximumImageSize: maximumSnowImageSize,
        updateCallback: snowUpdate,
      });
      console.log('雪花粒子系统已创建:', particleSystem);
      props.viewer.scene.primitives.add(particleSystem);
      props.viewer.scene.requestRender();
  
      // 设置天空和雾效
      props.viewer.scene.skyAtmosphere.hueShift = -0.8;
      props.viewer.scene.skyAtmosphere.saturationShift = -0.7;
      props.viewer.scene.skyAtmosphere.brightnessShift = -0.33;
      props.viewer.scene.fog.enabled = true;
      props.viewer.scene.fog.density = 0.001;
      props.viewer.scene.fog.minimumBrightness = 0.8;
      console.log('应用下雪效果');
    } catch (error) {
      console.error('下雪效果初始化失败:', error);
    }
  };
  
  const applyRainEffect = async () => {
    // 雨滴更新函数
    const rainUpdate = (particle, dt) => {
      rainGravityScratch = Cesium.Cartesian3.normalize(particle.position, rainGravityScratch);
      Cesium.Cartesian3.multiplyByScalar(rainGravityScratch, -1050.0, rainGravityScratch);
      particle.position = Cesium.Cartesian3.add(particle.position, rainGravityScratch, particle.position);
      const distance = Cesium.Cartesian3.distance(props.viewer.scene.camera.position, particle.position);
      particle.endColor.alpha = distance > rainRadius ? 0.0 : Cesium.Color.BLUE.alpha / (distance / rainRadius + 0.1);
    };
  
    try {
      particleSystem = new Cesium.ParticleSystem({
        modelMatrix: new Cesium.Matrix4.fromTranslation(props.viewer.scene.camera.position),
        speed: -1.0,
        lifetime: 15.0,
        emitter: new Cesium.SphereEmitter(rainRadius),
        startScale: 1.0,
        endScale: 0.0,
        image: rainImage,
        emissionRate: 6000.0, // 降低发射率以优化性能
        startColor: new Cesium.Color(0.27, 0.5, 0.7, 0.0),
        endColor: new Cesium.Color(0.27, 0.5, 0.7, 0.98),
        imageSize: rainImageSize,
        updateCallback: rainUpdate,
      });
      console.log('雨滴粒子系统已创建:', particleSystem);
      props.viewer.scene.primitives.add(particleSystem);
      props.viewer.scene.requestRender();
  
      // 设置天空和雾效
      props.viewer.scene.skyAtmosphere.hueShift = -0.97;
      props.viewer.scene.skyAtmosphere.saturationShift = 0.25;
      props.viewer.scene.skyAtmosphere.brightnessShift = -0.4;
      props.viewer.scene.fog.enabled = true;
      props.viewer.scene.fog.density = 0.00025;
      props.viewer.scene.fog.minimumBrightness = 0.01;
      console.log('应用下雨效果');
    } catch (error) {
      console.error('下雨效果初始化失败:', error);
    }
  };
  
  onMounted(() => {
    console.log('SceneEffects 组件已挂载，检查 Viewer 状态...');
    if (props.viewer) {
      console.log('Viewer 已传递:', props.viewer);
    } else {
      console.error('Viewer 未传递');
    }
  });
  
  onUnmounted(() => {
    clearEffect();
    console.log('SceneEffects 组件已卸载');
  });

  defineExpose({
    openDialog,
  });
  </script>
  
  <style scoped>
  .scene-effects-panel {
    position: absolute;
    top: 60px;
    right: 20px;
    background: rgba(0, 0, 0, 0.8);
    color: white;
    padding: 10px;
    border-radius: 5px;
    z-index: 1000;
    min-width: 150px;
  }
  
  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 10px;
  }
  
  .panel-header h4 {
    margin: 0;
    font-size: 16px;
  }
  
  .close-btn {
    background: #ff4444;
    border: none;
    padding: 5px 10px;
    cursor: pointer;
    color: white;
    border-radius: 3px;
  }
  
  .close-btn:hover {
    background: #cc0000;
  }
  
  .panel-content {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  
  .panel-content button {
    background: #444;
    border: none;
    padding: 8px;
    color: white;
    cursor: pointer;
    border-radius: 3px;
  }
  
  .panel-content button:hover {
    background: #666;
  }
  </style>