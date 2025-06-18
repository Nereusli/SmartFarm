import * as Cesium from "cesium";

let RegisteredMaterial = null;

export default function registerPolylineTrailLinkMaterial() {
  if (RegisteredMaterial) return RegisteredMaterial;

  class PolylineTrailLinkMaterialProperty {
    constructor(color, duration) {
      this._definitionChanged = new Cesium.Event();
      this._color = undefined;
      this.color = color;
      this.duration = duration;
      this._time = (new Date()).getTime();
    }
    get isConstant() { return false; }
    get definitionChanged() { return this._definitionChanged; }
    getType() { return 'PolylineTrailLink'; }
    getValue(time, result) {
      if (!Cesium.defined(result)) result = {};
      result.color = Cesium.Property.getValueOrClonedDefault(
        this._color, time, Cesium.Color.WHITE, result.color
      );
      result.image = Cesium.Material.PolylineTrailLinkImage;
      result.time = (((new Date()).getTime() - this._time) % this.duration) / this.duration;
      return result;
    }
    equals(other) {
      return this === other || (
        other instanceof PolylineTrailLinkMaterialProperty &&
        Cesium.Property.equals(this._color, other._color)
      );
    }
  }

  Cesium.Material.PolylineTrailLinkType = 'PolylineTrailLink';
  Cesium.Material.PolylineTrailLinkImage = "./p.png"; // 你可以放一个红色渐变条纹
  Cesium.Material.PolylineTrailLinkSource = `
    czm_material czm_getMaterial(czm_materialInput materialInput)
    {
      czm_material material = czm_getDefaultMaterial(materialInput);
      vec2 st = materialInput.st;
      vec4 colorImage = texture2D(image, vec2(fract(st.s - time), st.t));
      material.alpha = colorImage.a * color.a;
      material.diffuse = (colorImage.rgb+color.rgb)/2.0;
      return material;
    }
  `;
  Cesium.Material._materialCache.addMaterial(Cesium.Material.PolylineTrailLinkType, {
    fabric: {
      type: Cesium.Material.PolylineTrailLinkType,
      uniforms: {
        color: new Cesium.Color(1, 1, 1, 1),
        image: Cesium.Material.PolylineTrailLinkImage,
        time: 0
      },
      source: Cesium.Material.PolylineTrailLinkSource
    },
    translucent: () => true
  });

  RegisteredMaterial = PolylineTrailLinkMaterialProperty;
  return PolylineTrailLinkMaterialProperty;
}