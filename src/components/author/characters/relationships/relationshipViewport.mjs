// Pure geometry shared by touch pinch, mouse wheel and toolbar zoom.
export const MIN_ZOOM = 0.01, MAX_ZOOM = 3
export const clampZoom = value => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value))
export function zoomAt(view, scale, from, to = from) {
  const next = clampZoom(scale), ratio = next / view.scale
  return { scale: next, x: to.x - (from.x - view.x) * ratio, y: to.y - (from.y - view.y) * ratio }
}
export const midpoint = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
export const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
export function fitViewport(width,height,canvasWidth,canvasHeight) {
  const scale=clampZoom(Math.min(1,Math.max(1,width-24)/canvasWidth,Math.max(1,height-24)/canvasHeight))
  return {scale,x:(width-canvasWidth*scale)/2,y:12}
}
