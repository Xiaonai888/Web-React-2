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

// A stable square navigation world: independent of zoom and viewport aspect ratio.
// The graph remains in the center, with compact margins for a legible navigator.
export function navigatorWorld(canvasWidth, canvasHeight) {
  if (![canvasWidth,canvasHeight].every(n=>Number.isFinite(n)&&n>0)) return null
  const extent=Math.max(canvasWidth,canvasHeight)
  const size=extent+2*Math.max(48,extent*.06)
  return {left:(canvasWidth-size)/2,top:(canvasHeight-size)/2,size}
}
const unit=n=>Math.max(0,Math.min(1,n))
export function navigatorPosition(view,width,height,world) {
  if(!world||![view?.x,view?.y,view?.scale,width,height,world.left,world.top,world.size].every(Number.isFinite)||view.scale<=0||width<=0||height<=0||world.size<=0)return null
  return {x:unit(((width/2-view.x)/view.scale-world.left)/world.size),y:unit(((height/2-view.y)/view.scale-world.top)/world.size)}
}
export function navigatorView(view,width,height,world,x,y) {
  if(!world||![view?.scale,width,height,world.left,world.top,world.size,x,y].every(Number.isFinite)||view.scale<=0||width<=0||height<=0||world.size<=0)return null
  return {scale:view.scale,x:width/2-(world.left+unit(x)*world.size)*view.scale,y:height/2-(world.top+unit(y)*world.size)*view.scale}
}
export function clampNavigatorView(view,width,height,world) {
  const p=navigatorPosition(view,width,height,world)
  return p?navigatorView(view,width,height,world,p.x,p.y):view
}

// Keep the cursor in CSS pixels; only the square map grows with graph density.
// These thresholds use the currently loaded layout, not camera zoom or pan.
export const RADAR_CURSOR=26
export function radarSide(layout,width,height) {
  if(!Array.isArray(layout?.positions)||!layout.positions.length||
     ![width,height].every(n=>Number.isFinite(n)&&n>0))return 0
  const rows=new Map()
  let widest=0
  for(const p of layout.positions){
    const level=p.level??p.node?.level??p.y
    const count=(rows.get(level)||0)+1
    rows.set(level,count);widest=Math.max(widest,count)
  }
  const density=Math.max(rows.size,widest)
  const multiplier=density>10||layout.positions.length>=40?3:
    density>=5||layout.positions.length>=16?2:1
  // Reserve the bottom/right offset, card padding, border and zoom caption.
  const available=Math.floor(Math.min(width-38,height-58))
  return available>=48?Math.min(96*multiplier,available):0
}
// Inverse of the drawn cursor centre, with clipping at each map boundary.
export function radarPointer(x,y,rect,side) {
  if(!rect||![x,y,rect.left,rect.top,rect.width,rect.height,side].every(Number.isFinite)||
    rect.width<=0||rect.height<=0||side<=RADAR_CURSOR)return null
  const travel=side-RADAR_CURSOR,half=RADAR_CURSOR/2
  return {x:unit(((x-rect.left)/rect.width*side-half)/travel),
    y:unit(((y-rect.top)/rect.height*side-half)/travel)}
}
