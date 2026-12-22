// Map precision grows with world span, while physical close-up camera distances stay fixed.
export function atlasZoomLimit(span=133){return 12*Math.max(1,span/133)}
export function atlasScaleMeters(span,zoom){const original=zoom>5?5:zoom>2?10:25;return original*Math.max(1,span/133)}
export function islandCameraLimits(terrain){const scale=terrain.horizontal??1;return {far:(terrain.experimental?1500:1100)*scale,maxFocusHeight:terrain.experimental?60*(terrain.vertical??1):14}}
