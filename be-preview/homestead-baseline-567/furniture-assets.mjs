// Model bounds and material names read from the imported glTF geometry.
import {expansionAssets} from './furniture-expansion-assets.mjs?v=1';
export const furnitureAssets={...expansionAssets,
 "single-bed": {
  "source": "ken",
  "file": "bedSingle",
  "bounds": [
   0.385,
   0.0,
   -1.125,
   0.956,
   0.375,
   0.0
  ],
  "materials": [
   "carpetWhite",
   "wood",
   "metal",
   "carpet"
  ],
  "nodes": [
   "bedSingle(Clone)",
   "cover",
   "pillow"
  ],
  "triangles": 214
 },
 "double-bed": {
  "source": "ken",
  "file": "bedDouble",
  "bounds": [
   -0.0,
   0.0,
   -1.125,
   0.956,
   0.375,
   0.0
  ],
  "materials": [
   "carpetWhite",
   "wood",
   "metal",
   "carpet"
  ],
  "nodes": [
   "bedDouble(Clone)",
   "cover",
   "pillowLeft",
   "pillowRight"
  ],
  "triangles": 264
 },
 "nightstand": {
  "source": "ken",
  "file": "cabinetBedDrawer",
  "bounds": [
   -0.01,
   0.0,
   -0.205,
   0.256,
   0.2632,
   0.0123
  ],
  "materials": [
   "wood",
   "_defaultMat",
   "metal"
  ],
  "nodes": [
   "cabinetBedDrawer(Clone)",
   "door",
   "drawer"
  ],
  "triangles": 182
 },
 "wardrobe": {
  "source": "ken",
  "file": "bookcaseClosedDoors",
  "bounds": [
   0.0,
   0.0,
   -0.25,
   0.4,
   0.85,
   0.0
  ],
  "materials": [
   "wood",
   "metal"
  ],
  "nodes": [
   "bookcaseClosedDoors(Clone)",
   "doorLeft",
   "doorRight"
  ],
  "triangles": 296
 },
 "vanity": {
  "source": "extra",
  "file": "vanity",
  "bounds": [
   -0.549707,
   2.5e-05,
   -0.234676,
   0.549707,
   1.425,
   0.234676
  ],
  "materials": [
   "Satin oak | longitudinal grain",
   "Satin oak | end grain",
   "Black felt floor glides",
   "Satin champagne bronze",
   "Warm ivory satin cabinet enamel",
   "Polished silver mirror"
  ],
  "nodes": [
   "vanity"
  ],
  "triangles": 5499
 },
 "table-lamp": {
  "source": "ken",
  "file": "lampRoundTable",
  "bounds": [
   -0.01602,
   0.0,
   -0.14778,
   0.13602,
   0.31425,
   0.02778
  ],
  "materials": [
   "metal",
   "lamp"
  ],
  "nodes": [
   "lampRoundTable(Clone)"
  ],
  "triangles": 76
 },
 "rug": {
  "source": "kay",
  "file": "rug_oval_A",
  "bounds": [
   -1.5,
   0.0,
   -1.0,
   1.5,
   0.1,
   1.0
  ],
  "materials": [
   "furniture_texture"
  ],
  "nodes": [
   "rug_oval_A"
  ],
  "triangles": 176
 },
 "armchair": {
  "source": "ken",
  "file": "loungeChair",
  "bounds": [
   0.0,
   0.0,
   -0.41,
   0.49,
   0.46,
   0.0
  ],
  "materials": [
   "carpet",
   "wood"
  ],
  "nodes": [
   "loungeChair(Clone)"
  ],
  "triangles": 128
 },
 "sofa": {
  "source": "ken",
  "file": "loungeSofa",
  "bounds": [
   0.0,
   0.0,
   -0.41,
   0.98,
   0.46,
   0.0
  ],
  "materials": [
   "carpet",
   "wood"
  ],
  "nodes": [
   "loungeSofa(Clone)"
  ],
  "triangles": 128
 },
 "coffee-table": {
  "source": "ken",
  "file": "tableCoffee",
  "bounds": [
   -0.460996,
   -0.0,
   -0.3,
   0.2,
   0.23,
   0.1
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "tableCoffee(Clone)"
  ],
  "triangles": 124
 },
 "bench": {
  "source": "ken",
  "file": "bench",
  "bounds": [
   0.0,
   0.0,
   -0.2,
   0.4,
   0.47,
   0.0
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "bench(Clone)"
  ],
  "triangles": 170
 },
 "bookcase": {
  "source": "ken",
  "file": "bookcaseOpen",
  "bounds": [
   0.0,
   0.0,
   -0.25,
   0.4,
   0.88,
   0.0
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "bookcaseOpen(Clone)"
  ],
  "triangles": 320
 },
 "fireplace": {
  "source": "extra",
  "file": "fireplace",
  "bounds": [
   -1.624901,
   -0.0,
   -0.492433,
   1.624906,
   2.561197,
   0.665413
  ],
  "materials": [
   "Marble"
  ],
  "nodes": [
   "RootNode",
   "Fireplace"
  ],
  "triangles": 360
 },
 "floor-lamp": {
  "source": "ken",
  "file": "lampRoundFloor",
  "bounds": [
   -0.01602,
   0.0,
   -0.14778,
   0.13602,
   0.86,
   0.02778
  ],
  "materials": [
   "metal",
   "lamp"
  ],
  "nodes": [
   "lampRoundFloor(Clone)"
  ],
  "triangles": 76
 },
 "stove": {
  "source": "ken",
  "file": "kitchenStove",
  "bounds": [
   0.0,
   0.0,
   -0.45,
   0.43,
   0.45,
   0.0
  ],
  "materials": [
   "metal",
   "wood",
   "metalDark",
   "carpetWhite",
   "glass"
  ],
  "nodes": [
   "kitchenStove(Clone)",
   "door"
  ],
  "triangles": 830
 },
 "kitchen-cabinet": {
  "source": "ken",
  "file": "kitchenCabinet",
  "bounds": [
   0.0,
   0.0,
   -0.45,
   0.43,
   0.45,
   0.0
  ],
  "materials": [
   "metal",
   "wood",
   "woodDark"
  ],
  "nodes": [
   "kitchenCabinet(Clone)",
   "door"
  ],
  "triangles": 114
 },
 "sink": {
  "source": "ken",
  "file": "kitchenSink",
  "bounds": [
   0.0,
   0.0,
   -0.45,
   0.43,
   0.49,
   0.0
  ],
  "materials": [
   "wood",
   "metal",
   "metalDark",
   "metalLight",
   "_defaultMat",
   "woodDark"
  ],
  "nodes": [
   "kitchenSink(Clone)",
   "door"
  ],
  "triangles": 318
 },
 "dining-table": {
  "source": "ken",
  "file": "tableCross",
  "bounds": [
   0.0,
   0.0,
   -0.447373,
   0.85212,
   0.347413,
   0.0
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "tableCross(Clone)"
  ],
  "triangles": 178
 },
 "dining-chair": {
  "source": "ken",
  "file": "chairCushion",
  "bounds": [
   0.0,
   0.0,
   -0.2,
   0.2,
   0.46,
   0.0
  ],
  "materials": [
   "wood",
   "carpet"
  ],
  "nodes": [
   "chairCushion(Clone)"
  ],
  "triangles": 198
 },
 "plate": {
  "source": "fantasy",
  "file": "Table_Plate",
  "bounds": [
   -0.166528,
   -0.000755,
   -0.168466,
   0.166751,
   0.019403,
   0.168466
  ],
  "materials": [
   "MI_Trim_Metal"
  ],
  "nodes": [
   "Table_Plate"
  ],
  "triangles": 172
 },
 "bathtub": {
  "source": "ken",
  "file": "bathtub",
  "bounds": [
   0.0,
   -0.0,
   -0.56,
   1.19,
   0.42,
   0.0
  ],
  "materials": [
   "carpetWhite",
   "metalLight",
   "metalDark"
  ],
  "nodes": [
   "bathtub(Clone)"
  ],
  "triangles": 602
 },
 "washbasin": {
  "source": "ken",
  "file": "bathroomSink",
  "bounds": [
   0.0,
   -0.4,
   -0.29,
   0.34,
   0.16,
   0.0
  ],
  "materials": [
   "_defaultMat",
   "metalLight",
   "carpetWhite"
  ],
  "nodes": [
   "bathroomSink(Clone)"
  ],
  "triangles": 316
 },
 "toilet": {
  "source": "ken",
  "file": "toilet",
  "bounds": [
   0.0,
   0.0,
   -0.0,
   0.31255,
   0.450965,
   0.477177
  ],
  "materials": [
   "carpetWhite",
   "metalLight",
   "metalDark",
   "_defaultMat"
  ],
  "nodes": [
   "toilet(Clone)",
   "cover"
  ],
  "triangles": 230
 },
 "mirror": {
  "source": "ken",
  "file": "bathroomMirror",
  "bounds": [
   0.0,
   0.0,
   -0.0488,
   0.30134,
   0.434625,
   0.0956
  ],
  "materials": [
   "wood",
   "metal",
   "glass"
  ],
  "nodes": [
   "bathroomMirror(Clone)"
  ],
  "triangles": 72
 },
 "shelf": {
  "source": "ken",
  "file": "bookcaseOpenLow",
  "bounds": [
   0.0,
   0.0,
   -0.25,
   0.4,
   0.4,
   0.0
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "bookcaseOpenLow(Clone)"
  ],
  "triangles": 184
 },
 "desk": {
  "source": "ken",
  "file": "desk",
  "bounds": [
   -0.01,
   0.0,
   -0.38,
   0.724475,
   0.384408,
   0.0123
  ],
  "materials": [
   "wood",
   "metal"
  ],
  "nodes": [
   "desk(Clone)",
   "drawer"
  ],
  "triangles": 198
 },
 "desk-chair": {
  "source": "ken",
  "file": "chairDesk",
  "bounds": [
   -0.0,
   0.0,
   -0.314299,
   0.33495,
   0.6076,
   -0.0
  ],
  "materials": [
   "metalMedium",
   "carpet"
  ],
  "nodes": [
   "chairDesk(Clone)",
   "chair"
  ],
  "triangles": 588
 },
 "study-cabinet": {
  "source": "ken",
  "file": "bookcaseClosedWide",
  "bounds": [
   0.0,
   0.0,
   -0.25,
   0.8,
   0.79,
   0.0
  ],
  "materials": [
   "wood"
  ],
  "nodes": [
   "bookcaseClosedWide(Clone)"
  ],
  "triangles": 372
 },
 "books": {
  "source": "kay",
  "file": "book_set",
  "bounds": [
   -0.389999,
   -0.25,
   -0.177457,
   0.390001,
   0.25,
   0.187543
  ],
  "materials": [
   "furniture_texture"
  ],
  "nodes": [
   "book_set"
  ],
  "triangles": 196
 },
 "piano": {
  "source": "extra",
  "file": "piano",
  "bounds": [
   -0.765,
   0.0,
   -0.3285,
   0.765,
   1.21,
   0.935
  ],
  "materials": [
   "black",
   "steel",
   "rubber",
   "music_walnut",
   "brass",
   "music_ivory"
  ],
  "nodes": [
   "piano"
  ],
  "triangles": 7500
 },
 "vase": {
  "source": "fantasy",
  "file": "Vase_2",
  "bounds": [
   -0.347341,
   -0.000894,
   -0.347341,
   0.347341,
   0.515419,
   0.347341
  ],
  "materials": [
   "MI_Trim_Props_Vertex"
  ],
  "nodes": [
   "Vase_2"
  ],
  "triangles": 598
 },
 "plant": {
  "source": "kay",
  "file": "cactus_medium_A",
  "bounds": [
   -0.439963,
   2e-06,
   -0.418422,
   0.439947,
   0.827248,
   0.418422
  ],
  "materials": [
   "furniture_texture"
  ],
  "nodes": [
   "cactus_medium_A"
  ],
  "triangles": 448
 },
 "frame": {
  "source": "kay",
  "file": "pictureframe_large_A",
  "bounds": [
   -0.5,
   -0.6,
   -0.0,
   0.51,
   0.6,
   0.2
  ],
  "materials": [
   "furniture_texture"
  ],
  "nodes": [
   "pictureframe_large_A"
  ],
  "triangles": 60
 },
 "curtains": {
  "source": "extra",
  "file": "curtains",
  "bounds": [
   -1.693962,
   -0.005857,
   -0.36203,
   1.774836,
   4.338622,
   0.114448
  ],
  "materials": [
   "LightMetal",
   "Couch_Blue"
  ],
  "nodes": [
   "RootNode",
   "Curtains_Double"
  ],
  "triangles": 320
 },
 "candle": {
  "source": "fantasy",
  "file": "CandleStick",
  "bounds": [
   -0.176287,
   0.001461,
   -0.089676,
   0.084631,
   0.15668,
   0.089676
  ],
  "materials": [
   "MI_Trim_Metal"
  ],
  "nodes": [
   "CandleStick"
  ],
  "triangles": 730
 },
 "clock": {
  "source": "extra",
  "file": "clock",
  "bounds": [
   -0.15,
   0.0,
   -0.092514,
   0.15,
   0.62,
   0.092501
  ],
  "materials": [
   "Original polished brass",
   "Original dark rubber",
   "Original clear finished walnut",
   "Original clear finished oak",
   "Original polished steel",
   "Original black enamel",
   "Original clear clock glazing",
   "Original original Arabic numeral dial",
   "Original red enamel"
  ],
  "nodes": [
   "clock"
  ],
  "triangles": 4100
 },
 "ceiling-lamp": {
  "source": "ken",
  "file": "lampSquareCeiling",
  "bounds": [
   0.0,
   0.0,
   -0.12,
   0.12,
   0.23,
   0.0
  ],
  "materials": [
   "lamp",
   "metal"
  ],
  "nodes": [
   "lampSquareCeiling(Clone)"
  ],
  "triangles": 60
 },
 "wall-lamp": {
  "source": "ken",
  "file": "lampWall",
  "bounds": [
   -0.113318,
   0.0,
   0.0,
   0.113318,
   0.0928,
   0.150336
  ],
  "materials": [
   "metal",
   "lamp"
  ],
  "nodes": [
   "lampWall(Clone)"
  ],
  "triangles": 42
 },
 "pet-bed": {
  "source": "extra",
  "file": "pet-bed",
  "bounds": [
   -0.399995,
   2e-06,
   -0.400003,
   0.400005,
   0.170002,
   0.399997
  ],
  "materials": [
   "Bed fabric, grey",
   "Bed cushion, beige"
  ],
  "nodes": [
   "Bed base - Bed fabric, grey",
   "Cushion - Bed cushion, beige",
   "Round dog bed, bolster - Bed fabric, grey",
   "Dog bed, round, 80 cm"
  ],
  "triangles": 2560
 }
};