<template>
    <div class="path-container">
      <h2>步行可达区路径规划</h2>
      <div id="map" class="map"></div>
      <button @click="handlePlanRoute" class="plan-btn">路径规划</button>
    </div>
  </template>
  
  <script>
  import * as turf from "@turf/turf";
  import axios from "axios";
  
  export default {
    name: "Path",
    data() {
      return {
        geojson: null,
        map: null,
        polygonsLayer: null,
        routeLayer: null,
        plannedRoute: null, // 规划出的路径
      };
    },
    mounted() {
      this.initMap();
      this.loadGeoJson();
    },
    methods: {
      async loadGeoJson() {
        // 相对路径加载GeoJSON
        const response = await axios.get("public/model/步行可达区.geojson");
        this.geojson = response.data;
        this.drawPolygons();
      },
      initMap() {
        // 使用leaflet展示地图
        this.map = L.map("map").setView([31.22, 121.48], 14); // 默认上海中心
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap contributors"
        }).addTo(this.map);
      },
      drawPolygons() {
        if (this.polygonsLayer) {
          this.map.removeLayer(this.polygonsLayer);
        }
        this.polygonsLayer = L.geoJSON(this.geojson, {
          style: { color: "#3388ff", weight: 2, fillOpacity: 0.15 }
        }).addTo(this.map);
        this.map.fitBounds(this.polygonsLayer.getBounds());
      },
      drawRoute(routeGeoJson) {
        if (this.routeLayer) {
          this.map.removeLayer(this.routeLayer);
        }
        this.routeLayer = L.geoJSON(routeGeoJson, {
          style: { color: "red", weight: 4 }
        }).addTo(this.map);
      },
      handlePlanRoute() {
        // 1. 获取MultiPolygon中的所有点
        const coordinates = this.geojson.features[0].geometry.coordinates;
        // 2. 选择起点终点，或让用户选择
        //    这里只是举例，取第一个多边形的第一个点作为起点，最后一个作为终点
        const points = coordinates.flat(2);
        const start = points[0];
        const end = points[points.length - 1];
        // 3. 路径规划算法（调用外部函数）
        //    你只需实现planRouteInPolygon(points, start, end)，返回路径坐标数组
        //    这里用虚拟数据作为示例
        const routeCoords = this.planRouteInPolygon(points, start, end);
        // 4. 可视化路径
        const routeGeoJson = {
          type: "Feature",
          geometry: {
            type: "LineString",
            coordinates: routeCoords
          }
        };
        this.drawRoute(routeGeoJson);
      },
      /**
       * 路径规划函数接口（你需要实现具体逻辑）
       * @param {Array} polygonPoints - 多边形所有点 [lng,lat]数组
       * @param {Array} start - 起点 [lng,lat]
       * @param {Array} end - 终点 [lng,lat]
       * @return {Array} 路径点数组 [ [lng,lat], ... ]
       */
      planRouteInPolygon(polygonPoints, start, end) {
        // TODO: 实现路径规划算法
        // 示例：直接起点-终点连线
        return [start, end];
      }
    }
  };
  </script>
  
  <style scoped>
  .path-container {
    padding: 12px;
    background: #fff;
    border-radius: 8px;
    box-shadow: 0 2px 8px #eee;
  }
  .map {
    width: 100%;
    height: 400px;
    margin-bottom: 18px;
    border-radius: 6px;
    border: 1px solid #d0d0d0;
  }
  .plan-btn {
    background: #3388ff;
    color: #fff;
    border: none;
    padding: 8px 22px;
    border-radius: 4px;
    font-size: 16px;
    cursor: pointer;
  }
  .plan-btn:hover {
    background: #2266cc;
  }
  </style>