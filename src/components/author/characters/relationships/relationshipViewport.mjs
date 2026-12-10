// Pure geometry. Zoom is deliberately bounded to keep transforms finite.
export const MIN_ZOOM = 0.01, MAX_ZOOM = 8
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
// Visible region in graph coordinates, clipped to the actual graph canvas.
// Empty intersections are represented by a zero-size rect, not a fake position.
export function viewportRegion(view, width, height, canvasWidth, canvasHeight) {
  if (![view?.scale,view?.x,view?.y,width,height,canvasWidth,canvasHeight].every(Number.isFinite) || view.scale<=0 || Math.min(width,height,canvasWidth,canvasHeight)<=0) return null
  const clip=(n,max)=>Math.max(0,Math.min(max,n))
  const x=clip(-view.x/view.scale,canvasWidth), y=clip(-view.y/view.scale,canvasHeight)
  const right=clip((width-view.x)/view.scale,canvasWidth), bottom=clip((height-view.y)/view.scale,canvasHeight)
  return {x,y,width:Math.max(0,right-x),height:Math.max(0,bottom-y)}
}
