import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { sculpt } from './sculpt.mjs'

// Build the sculpture from the same equations used by bake.mjs. The film
// is never sampled by this renderer. It can run without any media files.
export function createStudy(canvas) {
  const compact = matchMedia('(pointer:coarse)').matches || innerWidth < 650
  const scene = sculpt(compact)
  scene.background = new THREE.Color(0x1b1019)
  const renderer = new THREE.WebGLRenderer({canvas, antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const camera = new THREE.PerspectiveCamera(32,1,.025,180)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan = false
  controls.rotateSpeed = .55
  const head = scene.children[0], face = head.children[0]
  // The wireframe pass uses exactly the position and index buffers of the
  // face. Offset the solid pass so the lines on the far side stay hidden.
  const edges = new THREE.Mesh(face.geometry,new THREE.MeshBasicMaterial({
    color:0x2d1211,wireframe:true,transparent:true,opacity:.72,depthWrite:false
  }))
  face.add(edges)
  face.material.polygonOffset = true
  face.material.polygonOffsetFactor = 1
  face.material.polygonOffsetUnits = 1
  face.material.color.setHex(0x624450)
  for(const child of scene.children) if(child.material?.userData.id===5)child.material.color.setHex(0x4b1821)
  scene.add(new THREE.HemisphereLight(0xffe6dc,0xb34f67,1.6))
  function light(color,intensity,x,y,z){
    const source = new THREE.DirectionalLight(color,intensity)
    source.position.set(x,y,z)
    scene.add(source)
  }
  light(0xffd5b8,3.2,4,6,4)
  light(0xff6327,5,-3,3,-4)
  light(0xffb55b,3,1,-4,2)
  let mode = '', ready = false
  function draw(){
    if(mode && ready) renderer.render(scene,camera)
  }
  function resize(){
    camera.aspect = innerWidth/innerHeight
    camera.fov = THREE.MathUtils.radToDeg(2*Math.atan(.285/Math.min(1,camera.aspect)))
    camera.updateProjectionMatrix()
    renderer.setSize(innerWidth,innerHeight,false)
    draw()
  }
  controls.addEventListener('change',draw)
  window.addEventListener('resize',resize)
  resize()
  return function show(next){
    ready = false
    mode = next
    canvas.hidden = !mode
    controls.enabled = !!mode
    if (!mode) return
    const detail = mode === 'edges'
    edges.visible = detail
    face.material.color.setHex(detail ? 0xc58b68 : 0x624450)
    controls.minDistance = detail ? .5 : 13
    controls.maxDistance = detail ? 6 : 26
    controls.minAzimuthAngle = detail ? -.05 : -Infinity
    controls.maxAzimuthAngle = detail ? .91 : Infinity
    controls.minPolarAngle = detail ? .84 : .08
    controls.maxPolarAngle = detail ? 1.93 : Math.PI/2+.08
    if(detail){
      controls.target.set(.76,2.43,1.91)
      camera.position.set(1.28,2.75,3.61)
    }else{
      controls.target.set(0,3.12,0)
      camera.position.set(7.2,4.15,16.3)
    }
    controls.update()
    ready = true
    draw()
  }
}
