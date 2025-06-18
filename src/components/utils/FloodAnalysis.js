// FloodAnalysis.js - 改进版本，参考成功案例实现
class FloodAnalysis {
    constructor(viewer) {
        this.viewer = viewer;
        this.Cesium = window.Cesium;
        this.polygonPoints = [];
        this.terrainInfo = null;
        this.floodEntity = null;
        this.isDrawing = false;
        this.isFlooding = false;
        this.drawingHandler = null;
        this.polygonEntity = null;
        this.drawingPoints = [];
        this.tempEntities = []; // 存储临时绘制的实体
        
        // 回调函数
        this.onStatusChange = null;
        this.onProgress = null;
        this.onComplete = null;
    }

    // 开始绘制多边形 - 参考成功案例
    startDrawing() {
        if (this.isDrawing) return;
        
        this.isDrawing = true;
        this.polygonPoints = [];
        this.drawingPoints = [];
        this.clearTempEntities();
        
        if (this.onStatusChange) {
            this.onStatusChange('drawing_started');
        }

        const viewer = this.viewer;
        const Cesium = this.Cesium;
        
        // 禁用默认事件
        viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_CLICK);
        viewer.cesiumWidget.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
        
        // 创建绘制处理器
        this.drawingHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        
        let activePoints = [];
        let floatingPoint = null;
        let activeShape = null;
        let pointNum = 0;

        // 鼠标移动事件
        this.drawingHandler.setInputAction((movement) => {
            if (Cesium.defined(floatingPoint)) {
                const newPosition = viewer.scene.pickPosition(movement.endPosition);
                if (Cesium.defined(newPosition)) {
                    floatingPoint.position.setValue(newPosition);
                    activePoints.pop();
                    activePoints.push(newPosition);
                }
            }
        }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

        // 左键点击事件
        this.drawingHandler.setInputAction((click) => {
            const earthPosition = viewer.scene.pickPosition(click.position);
            if (Cesium.defined(earthPosition)) {
                if (activePoints.length === 0) {
                    floatingPoint = this.createDrawingPoint(earthPosition);
                    activePoints.push(earthPosition);
                    
                    // 创建动态多边形
                    const dynamicPositions = new Cesium.CallbackProperty(() => {
                        return new Cesium.PolygonHierarchy(activePoints);
                    }, false);
                    
                    activeShape = this.createTempPolygon(dynamicPositions);
                }
                activePoints.push(earthPosition);
                this.polygonPoints.push(earthPosition);
                pointNum++;
                
                // 添加点标签
                const pointLabel = this.createPointLabel(earthPosition, pointNum.toString());
                this.tempEntities.push(pointLabel);
                
                if (this.onStatusChange) {
                    this.onStatusChange('point_added', { pointCount: this.polygonPoints.length });
                }
                
                // 绘制线段
                if (this.polygonPoints.length > 1) {
                    const lineEntity = this.createPolyline([
                        this.polygonPoints[this.polygonPoints.length - 2], 
                        this.polygonPoints[this.polygonPoints.length - 1]
                    ]);
                    this.tempEntities.push(lineEntity);
                }
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        // 右键完成绘制
        this.drawingHandler.setInputAction(() => {
            if (this.polygonPoints.length >= 3) {
                this.completeDrawing();
                
                // 清理绘制状态
                activePoints.pop();
                if (floatingPoint) viewer.entities.remove(floatingPoint);
                if (activeShape) viewer.entities.remove(activeShape);
                
                // 闭合多边形
                if (this.polygonPoints.length >= 3) {
                    const closingLine = this.createPolyline([
                        this.polygonPoints[0], 
                        this.polygonPoints[this.polygonPoints.length - 1]
                    ]);
                    this.tempEntities.push(closingLine);
                }
                
                // 创建最终多边形
                this.polygonEntity = this.createFinalPolygon();
                
                if (this.onStatusChange) {
                    this.onStatusChange('drawing_complete', { pointCount: this.polygonPoints.length });
                }
            }
            
            this.completeDrawing();
        }, Cesium.ScreenSpaceEventType.RIGHT_CLICK);
    }

    // 创建绘制点
    createDrawingPoint(position) {
        return this.viewer.entities.add({
            name: 'drawing_point',
            position: position,
            point: {
                pixelSize: 8,
                color: this.Cesium.Color.YELLOW,
                outlineColor: this.Cesium.Color.BLACK,
                outlineWidth: 2,
                heightReference: this.Cesium.HeightReference.CLAMP_TO_GROUND
            }
        });
    }

    // 创建点标签
    createPointLabel(position, text) {
        return this.viewer.entities.add({
            name: 'temp_entity',
            position: position,
            point: {
                color: this.Cesium.Color.WHEAT,
                pixelSize: 5,
                outlineWidth: 3,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                heightReference: this.Cesium.HeightReference.CLAMP_TO_GROUND
            },
            label: {
                text: text,
                font: '20px sans-serif',
                fillColor: this.Cesium.Color.WHITE,
                outlineWidth: 2,
                backgroundColor: this.Cesium.Color.BLACK,
                showBackground: true,
                style: this.Cesium.LabelStyle.FILL,
                verticalOrigin: this.Cesium.VerticalOrigin.BOTTOM,
                horizontalOrigin: this.Cesium.HorizontalOrigin.CENTER,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
                heightReference: this.Cesium.HeightReference.CLAMP_TO_GROUND
            }
        });
    }

    // 创建线段
    createPolyline(positions) {
        if (positions.length < 2) return null;
        return this.viewer.entities.add({
            name: 'temp_entity',
            polyline: {
                positions: positions,
                width: 5.0,
                material: new this.Cesium.PolylineGlowMaterialProperty({
                    color: this.Cesium.Color.WHEAT
                }),
                depthFailMaterial: new this.Cesium.PolylineGlowMaterialProperty({
                    color: this.Cesium.Color.WHEAT
                }),
                clampToGround: true
            }
        });
    }

    // 创建临时多边形
    createTempPolygon(positions) {
        return this.viewer.entities.add({
            name: 'temp_polygon',
            polygon: {
                hierarchy: positions,
                material: this.Cesium.Color.CYAN.withAlpha(0.3),
                outline: true,
                outlineColor: this.Cesium.Color.CYAN
            }
        });
    }

    // 创建最终多边形
    createFinalPolygon() {
        return this.viewer.entities.add({
            name: 'flood_area',
            polygon: {
                hierarchy: this.polygonPoints,
                material: this.Cesium.Color.BLUE.withAlpha(0.3),
                outline: true,
                outlineColor: this.Cesium.Color.BLUE,
                heightReference: this.Cesium.HeightReference.CLAMP_TO_GROUND
            }
        });
    }

    // 完成绘制
    completeDrawing() {
        this.isDrawing = false;
        if (this.drawingHandler) {
            this.drawingHandler.destroy();
            this.drawingHandler = null;
        }
    }

    // 分析地形高程 - 参考成功案例的简化方法
    async analyzeTerrainElevation() {
        if (this.polygonPoints.length < 3) {
            throw new Error('需要至少3个点来分析地形');
        }

        if (this.onStatusChange) {
            this.onStatusChange('terrain_analyzing');
        }

        try {
            const heightArray = [];
            
            // 参考成功案例：生成网格点并计算高程
            if (this.polygonPoints.length >= 4) {
                // 使用前4个点构建矩形区域
                const heights = await this.calculateGridHeights(this.polygonPoints.slice(0, 4));
                heightArray.push(...heights);
            } else {
                // 对于三角形，使用简化方法
                for (const point of this.polygonPoints) {
                    const cartographic = this.Cesium.Cartographic.fromCartesian(point);
                    const height = this.viewer.scene.globe.getHeight(cartographic);
                    if (height !== undefined) {
                        heightArray.push(height);
                    }
                }
            }

            if (heightArray.length === 0) {
                throw new Error('无法获取有效的地形高度数据');
            }

            // 计算统计信息
            const minHeight = Math.min(...heightArray);
            const maxHeight = Math.max(...heightArray);
            const avgHeight = heightArray.reduce((sum, h) => sum + h, 0) / heightArray.length;

            this.terrainInfo = {
                minHeight,
                maxHeight,
                avgHeight,
                validPoints: heightArray.length
            };

            if (this.onStatusChange) {
                this.onStatusChange('terrain_analyzed', this.terrainInfo);
            }

            return this.terrainInfo;

        } catch (error) {
            if (this.onStatusChange) {
                this.onStatusChange('terrain_error', { error: error.message });
            }
            throw error;
        }
    }

    // 计算网格高程 - 参考成功案例
    async calculateGridHeights(fourPoints) {
        const heightArray = [];
        
        // 生成第一条线上的点
        let waterArray1 = [fourPoints[0], fourPoints[1]];
        for (let i = 0; i < 5; i++) {
            let waterArray2 = [];
            for (let j = 0; j < waterArray1.length; j++) {
                if (j === waterArray1.length - 1) {
                    waterArray2.push(waterArray1[j]);
                } else {
                    const midpoint = this.getMidpoint(waterArray1[j], waterArray1[j + 1]);
                    waterArray2.push(waterArray1[j]);
                    waterArray2.push(midpoint);
                }
            }
            waterArray1 = waterArray2;
        }
        const pointOnline1 = waterArray1;
        
        // 生成第二条线上的点
        waterArray1 = [fourPoints[3], fourPoints[2]];
        for (let i = 0; i < 5; i++) {
            let waterArray2 = [];
            for (let j = 0; j < waterArray1.length; j++) {
                if (j === waterArray1.length - 1) {
                    waterArray2.push(waterArray1[j]);
                } else {
                    const midpoint = this.getMidpoint(waterArray1[j], waterArray1[j + 1]);
                    waterArray2.push(waterArray1[j]);
                    waterArray2.push(midpoint);
                }
            }
            waterArray1 = waterArray2;
        }
        const pointOnline2 = waterArray1;
        
        // 生成网格并计算高程
        for (let i = 0; i < pointOnline1.length; i++) {
            waterArray1 = [pointOnline1[i], pointOnline2[i]];
            for (let j = 0; j < 5; j++) {
                let waterArray2 = [];
                for (let k = 0; k < waterArray1.length; k++) {
                    if (k === waterArray1.length - 1) {
                        waterArray2.push(waterArray1[k]);
                    } else {
                        const midpoint = this.getMidpoint(waterArray1[k], waterArray1[k + 1]);
                        waterArray2.push(waterArray1[k]);
                        waterArray2.push(midpoint);
                    }
                }
                
                // 计算每个点的高程
                for (const point of waterArray2) {
                    const cartographic = this.Cesium.Cartographic.fromCartesian(point);
                    const height = this.viewer.scene.globe.getHeight(cartographic);
                    if (height !== undefined) {
                        heightArray.push(Number(height.toFixed(2)));
                    }
                }
            }
        }
        
        return heightArray;
    }

    // 获取中点
    getMidpoint(start, end) {
        const startPoint = this.Cesium.Cartographic.fromCartesian(start);
        const endPoint = this.Cesium.Cartographic.fromCartesian(end);
        const geodesic = new this.Cesium.EllipsoidGeodesic();
        geodesic.setEndPoints(startPoint, endPoint);
        const geoPoint = geodesic.interpolateUsingFraction(0.5);
        return this.Cesium.Ellipsoid.WGS84.cartographicToCartesian(geoPoint);
    }

    // 设置淹没参数
    setFloodParameters(startHeight, targetHeight, speed = 0.5) {
        this.startHeight = startHeight;
        this.targetHeight = targetHeight;
        this.floodSpeed = speed;
    }

    // 开始淹没分析 - 完全参考成功案例
    startFloodAnalysis() {
        if (!this.terrainInfo || this.polygonPoints.length < 3) {
            throw new Error('请先完成区域绘制和地形分析');
        }

        this.isFlooding = true;

        if (this.onStatusChange) {
            this.onStatusChange('flood_started');
        }

        // 移除现有的水体实体
        if (this.floodEntity) {
            this.viewer.entities.remove(this.floodEntity);
            this.floodEntity = null;
        }

        // 转换多边形点为地面坐标（关键：确保z=0）
        const adaptedCoords = this.polygonPoints.map(point => {
            const cartographic = this.Cesium.Cartographic.fromCartesian(point);
            const lon = this.Cesium.Math.toDegrees(cartographic.longitude);
            const lat = this.Cesium.Math.toDegrees(cartographic.latitude);
            return this.Cesium.Cartesian3.fromDegrees(lon, lat, 0);
        });

        // 局部变量用于CallbackProperty（避免this作用域问题）
        let waterHeight = this.startHeight;
        const targetHeight = this.targetHeight;
        const floodSpeed = this.floodSpeed;
        const self = this;

        // 创建水体实体 - 完全按照成功案例的方式
        this.floodEntity = this.viewer.entities.add({
            name: 'flood_water',
            polygon: {
                hierarchy: adaptedCoords,
                perPositionHeight: true,
                // 关键：使用CallbackProperty实现动态挤出高度
                extrudedHeight: new this.Cesium.CallbackProperty(() => {
                    if (!self.isFlooding) {
                        return waterHeight;
                    }

                    // 按照成功案例：直接递增水位
                    waterHeight += floodSpeed;
                    
                    // 检查是否达到目标高度
                    if (waterHeight >= targetHeight) {
                        waterHeight = targetHeight;
                        // 设置一个延迟来完成淹没
                        setTimeout(() => {
                            if (self.isFlooding) {
                                self.completeFloodAnalysis();
                            }
                        }, 100);
                    }

                    // 触发进度回调
                    if (self.onProgress) {
                        const progress = ((waterHeight - self.startHeight) / 
                                        (targetHeight - self.startHeight)) * 100;
                        self.onProgress(waterHeight, Math.min(progress, 100));
                    }

                    return waterHeight;
                }, false),
                // 使用与成功案例相似的材质
                material: new this.Cesium.Color.fromBytes(0, 191, 255, 100),
                outline: false
            }
        });
    }

    // 完成淹没分析
    completeFloodAnalysis() {
        this.isFlooding = false;
        
        // 计算淹没面积（简化计算）
        const floodedArea = this.calculateFloodedArea();
        
        const result = {
            floodedArea: floodedArea,
            finalWaterLevel: this.targetHeight,
            waterRise: this.targetHeight - this.startHeight
        };

        if (this.onStatusChange) {
            this.onStatusChange('flood_completed', result);
        }

        if (this.onComplete) {
            this.onComplete(result);
        }
    }

    // 计算淹没面积（简化计算）
    calculateFloodedArea() {
        if (!this.polygonPoints || this.polygonPoints.length < 3) {
            return 0;
        }

        try {
            // 简化的面积计算
            const positions = this.polygonPoints.map(point => {
                return this.Cesium.Cartographic.fromCartesian(point);
            });

            let area = 0;
            for (let i = 0; i < positions.length - 1; i++) {
                const p1 = positions[i];
                const p2 = positions[i + 1];
                
                const lat1 = p1.latitude;
                const lon1 = p1.longitude;
                const lat2 = p2.latitude;
                const lon2 = p2.longitude;
                
                area += (lon2 - lon1) * (lat2 + lat1);
            }
            
            // 转换为平方米（粗略计算）
            return Math.abs(area) * 6371000 * 6371000 * Math.cos(positions[0].latitude);
        } catch (error) {
            console.warn('面积计算失败:', error);
            return 0;
        }
    }

    // 暂停/继续淹没分析
    pauseFloodAnalysis() {
        if (this.isFlooding) {
            this.isFlooding = false;
            if (this.onStatusChange) {
                this.onStatusChange('flood_paused');
            }
        } else {
            this.isFlooding = true;
            if (this.onStatusChange) {
                this.onStatusChange('flood_resumed');
            }
        }
    }

    // 停止淹没分析
    stopFloodAnalysis() {
        this.isFlooding = false;
        if (this.floodEntity) {
            this.viewer.entities.remove(this.floodEntity);
            this.floodEntity = null;
        }
        
        if (this.onStatusChange) {
            this.onStatusChange('flood_stopped');
        }
    }

    // 优化视角
    optimizeView() {
        if (this.polygonPoints.length > 0) {
            this.viewer.zoomTo(this.viewer.entities);
        }
    }

    // 清理临时实体
    clearTempEntities() {
        this.tempEntities.forEach(entity => {
            try {
                this.viewer.entities.remove(entity);
            } catch (error) {
                console.warn('移除实体失败:', error);
            }
        });
        this.tempEntities = [];
        
        // 清理其他绘制相关的实体
        const entities = this.viewer.entities.values;
        for (let i = entities.length - 1; i >= 0; i--) {
            const entity = entities[i];
            if (entity.name === 'temp_entity' || 
                entity.name === 'drawing_point' || 
                entity.name === 'temp_polygon' ||
                entity.name === 'flood_area' ||
                entity.name === 'flood_water') {
                this.viewer.entities.remove(entity);
            }
        }
    }

    // 重置所有状态
    reset() {
        this.stopFloodAnalysis();
        this.completeDrawing();
        this.clearTempEntities();
        
        if (this.polygonEntity) {
            this.viewer.entities.remove(this.polygonEntity);
            this.polygonEntity = null;
        }
        
        this.polygonPoints = [];
        this.terrainInfo = null;
        
        if (this.onStatusChange) {
            this.onStatusChange('reset');
        }
    }

    // 销毁实例
    destroy() {
        this.reset();
        if (this.drawingHandler) {
            this.drawingHandler.destroy();
            this.drawingHandler = null;
        }
        this.viewer = null;
        this.Cesium = null;
    }
}

export default FloodAnalysis;