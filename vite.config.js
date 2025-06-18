
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium'//3D插件

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), cesium()],
  base: './', // 设置基础路径为相对路径
  server: {
    open: true,
  },
  publicDir: 'public', // 确保 public 文件夹被正确映射
})
