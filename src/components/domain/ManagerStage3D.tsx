'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Eye, Loader2, Maximize2, RotateCw } from 'lucide-react'
import {
  blendHexColor,
  BOTTOM_COLORS,
  getAgeVisualProfile,
  getGenderOptions,
  HAIR_COLORS,
  LICENSE_FRAMES,
  SHOES_COLORS,
  SIDELINE_POSES,
  SKIN_TONES,
  TOP_COLORS,
  type Manager3DConfig,
} from '@/lib/avatar/managerAvatar'

interface Props {
  config: Manager3DConfig
  age: number
  managerName?: string
  nationality?: string
}

const glbCache = new Map<string, Promise<GLTF>>()

function loadGlbCached(loader: GLTFLoader, url: string): Promise<GLTF> {
  let promise = glbCache.get(url)
  if (!promise) {
    promise = new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject)
    })
    glbCache.set(url, promise)
  }
  return promise
}

function setNodeColor(node: THREE.Object3D, hex: string, frontBias = false) {
  const col = new THREE.Color(`#${hex.replace('#', '')}`)
  node.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      mats.forEach((mat) => {
        if (mat && 'color' in mat) {
          const std = mat as THREE.MeshStandardMaterial
          std.color.copy(col)
          if (frontBias) {
            std.polygonOffset = true
            std.polygonOffsetFactor = -2
            std.polygonOffsetUnits = -2
          }
          std.needsUpdate = true
        }
      })
    }
  })
}

export function ManagerStage3D({ config, age, managerName, nationality }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [cameraMode, setCameraMode] = useState<'full' | 'face'>('full')
  const [autoRotate, setAutoRotate] = useState(true)
  const [loading, setLoading] = useState(true)
  const [webglError, setWebglError] = useState(false)

  const cameraModeRef = useRef(cameraMode)
  const autoRotateRef = useRef(autoRotate)
  cameraModeRef.current = cameraMode
  autoRotateRef.current = autoRotate

  const loaderRef = useRef<GLTFLoader | null>(null)
  const holderRef = useRef<THREE.Group | null>(null)
  const currentModelRef = useRef<THREE.Group | null>(null)
  const currentGlbPathRef = useRef<string | null>(null)
  const mixerRef = useRef<THREE.AnimationMixer | null>(null)
  const clipsRef = useRef<THREE.AnimationClip[]>([])
  const activePoseRef = useRef<string>('')
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const modelHeightRef = useRef<number>(1.72)
  const loadSeqRef = useRef(0)

  const frameObj = LICENSE_FRAMES.find((f) => f.id === config.frame) || LICENSE_FRAMES[0]
  const ageProfile = getAgeVisualProfile(age)
  const gOpts = getGenderOptions(config.gender)
  const activeModel = gOpts.models[config.hair] || gOpts.models[0]
  const activeTop = gOpts.tops[config.top] || gOpts.tops[1]
  const activePose = SIDELINE_POSES[config.beard] || SIDELINE_POSES[0]

  // 1. Inicializa Cena WebGL 3D + Iluminação de Estúdio + Rotação 360°
  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      })
    } catch {
      setWebglError(true)
      return
    }

    const width = container.clientWidth || 340
    const height = container.clientHeight || 500
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30)
    camera.position.set(0, 1.05, 3.3)
    camera.lookAt(0, 0.9, 0)

    // Iluminação 3-Point de Estúdio
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.2)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff9f2, 1.85)
    keyLight.position.set(2.0, 3.2, 3.0)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xc7dcff, 0.95)
    fillLight.position.set(-2.4, 2.0, 2.2)
    scene.add(fillLight)

    const frontFaceLight = new THREE.PointLight(0xffffff, 0.75, 6)
    frontFaceLight.position.set(0, 1.65, 2.1)
    scene.add(frontFaceLight)

    const rimLight = new THREE.PointLight(0x10b981, 3.4, 8)
    rimLight.position.set(-1.3, 2.1, -2.0)
    scene.add(rimLight)
    rimLightRef.current = rimLight

    // Pedestal Metálico Giratório
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.7, 0.07, 48),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 })
    )
    pedestal.position.y = -0.035
    pedestal.receiveShadow = true
    scene.add(pedestal)

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x10b981 })
    ringMatRef.current = ringMat
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.011, 12, 64), ringMat)
    glowRing.rotation.x = Math.PI / 2
    glowRing.position.y = 0.002
    scene.add(glowRing)

    const holder = new THREE.Group()
    scene.add(holder)
    holderRef.current = holder

    loaderRef.current = new GLTFLoader()

    // Rotação 360° no mouse e toque
    let isDragging = false
    let lastX = 0
    let targetRotY = -0.12
    let currentRotY = -0.12

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true
      lastX = e.clientX
      setAutoRotate(false)
      ;(e.target as HTMLElement).setPointerCapture?.(e.pointerId)
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return
      const dx = e.clientX - lastX
      lastX = e.clientX
      targetRotY += dx * 0.012
    }
    const onPointerUp = () => {
      isDragging = false
    }

    const dom = renderer.domElement
    dom.style.cursor = 'grab'
    dom.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)

    const handleResize = () => {
      if (!container) return
      const w = container.clientWidth || 340
      const h = container.clientHeight || 500
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    const ro = new ResizeObserver(handleResize)
    ro.observe(container)

    let rafId = 0
    const clock = new THREE.Clock()
    const targetLook = new THREE.Vector3(0, 0.9, 0)
    const currentLook = new THREE.Vector3(0, 0.9, 0)

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)
      if (mixerRef.current) mixerRef.current.update(delta)

      if (autoRotateRef.current && !isDragging) {
        targetRotY += 0.0038
      }
      currentRotY += (targetRotY - currentRotY) * 0.1
      holder.rotation.y = currentRotY

      const h = modelHeightRef.current
      const desiredCamPos =
        cameraModeRef.current === 'face'
          ? new THREE.Vector3(0, h * 0.88, 0.86)
          : new THREE.Vector3(0, h * 0.54, h * 1.92)
      targetLook.set(0, cameraModeRef.current === 'face' ? h * 0.86 : h * 0.5, 0)

      camera.position.lerp(desiredCamPos, 0.09)
      currentLook.lerp(targetLook, 0.09)
      camera.lookAt(currentLook)

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(rafId)
      ro.disconnect()
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      renderer.dispose()
    }
  }, [])

  // 2. Carrega/troca o modelo 3D fotorrealista e aplica vestimenta, cores, idade e pose
  useEffect(() => {
    const applyAll = async () => {
      const loader = loaderRef.current
      const holder = holderRef.current
      if (!loader || !holder) return

      const seq = ++loadSeqRef.current
      const glbPath = activeModel.glbPath

      if (currentGlbPathRef.current !== glbPath) {
        setLoading(true)
        try {
          const gltf = await loadGlbCached(loader, glbPath)
          if (seq !== loadSeqRef.current) return

          while (holder.children.length > 0) {
            holder.remove(holder.children[0])
          }

          const root = gltf.scene
          root.traverse((node) => {
            if ((node as THREE.Mesh).isMesh) {
              const m = node as THREE.Mesh
              m.castShadow = true
              m.receiveShadow = true
              m.frustumCulled = false
            }
          })

          // Centraliza e apoia os pés exatamente no pedestal (y = 0)
          root.scale.set(1, 1, 1)
          root.position.set(0, 0, 0)
          root.updateMatrixWorld(true)
          const box = new THREE.Box3().setFromObject(root)
          const size = new THREE.Vector3()
          box.getSize(size)
          if (size.y > 0.2) {
            modelHeightRef.current = size.y
            root.position.y = -box.min.y
          }

          holder.add(root)
          currentModelRef.current = root
          currentGlbPathRef.current = glbPath
          clipsRef.current = gltf.animations || []
          mixerRef.current = new THREE.AnimationMixer(root)
          activePoseRef.current = ''
          setLoading(false)
        } catch (err) {
          console.error('Erro ao carregar modelo 3D:', err)
          if (seq === loadSeqRef.current) {
            setLoading(false)
            setWebglError(true)
          }
          return
        }
      }

      const root = currentModelRef.current
      if (!root) return

      // Iluminação do estúdio conforme Licença Pro
      const accentColor = new THREE.Color(frameObj.swatch)
      if (rimLightRef.current) rimLightRef.current.color.copy(accentColor)
      if (ringMatRef.current) ringMatRef.current.color.copy(accentColor)

      // Porte físico pela idade (20..80 anos) sem distorcer o esqueleto
      const prof = getAgeVisualProfile(age)
      root.scale.set(prof.scaleX, prof.scaleY, prof.scaleZ)

      // Alterna os 3 trajes reais embutidos no modelo (Original vs Camisa Social vs Camiseta)
      const mode = activeTop.mode
      const showOriginal = mode === 'original'
      const showShirt = mode === 'shirt'
      const showTee = mode === 'tee'

      const topHex = (TOP_COLORS[config.topColor] || TOP_COLORS[1]).hex
      const botHex = (BOTTOM_COLORS[config.bottomColor] || BOTTOM_COLORS[0]).hex
      const shoeHex = (SHOES_COLORS[config.shoesColor] || SHOES_COLORS[0]).hex
      const skinHex = (SKIN_TONES[config.skin] || SKIN_TONES[0]).hex
      const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
      const effectiveHairHex =
        prof.grayBlend > 0 ? blendHexColor(rawHairHex, 'd8dce3', prof.grayBlend) : rawHairHex

      root.traverse((node) => {
        switch (node.name) {
          case 'Outfit_original':
            node.visible = showOriginal
            break
          case 'Skin_original':
            node.visible = showOriginal
            setNodeColor(node, skinHex)
            break
          case 'Top_shirt':
            node.visible = showShirt
            setNodeColor(node, topHex, true)
            break
          case 'Skin_shirt':
            node.visible = showShirt
            setNodeColor(node, skinHex)
            break
          case 'Top_tee':
            node.visible = showTee
            setNodeColor(node, topHex, true)
            break
          case 'Skin_tee':
            node.visible = showTee
            setNodeColor(node, skinHex)
            break
          case 'Trousers':
            node.visible = !showOriginal
            setNodeColor(node, botHex)
            break
          case 'Shoes':
            node.visible = !showOriginal
            setNodeColor(node, shoeHex)
            break
          case 'Body':
            node.visible = true
            setNodeColor(node, skinHex)
            break
          case 'Hair':
            node.visible = true
            setNodeColor(node, effectiveHairHex)
            break
        }
      })

      // Toca animação de beira de campo selecionada (Idle, Confident, Clap, Think)
      if (mixerRef.current && clipsRef.current.length > 0 && activePoseRef.current !== activePose.anim) {
        const clip =
          clipsRef.current.find((c) => c.name === activePose.anim) ||
          clipsRef.current.find((c) => c.name === 'Idle') ||
          clipsRef.current[0]
        if (clip) {
          mixerRef.current.stopAllAction()
          const action = mixerRef.current.clipAction(clip)
          action.reset().fadeIn(0.25).play()
          activePoseRef.current = activePose.anim
        }
      }
    }

    applyAll()
  }, [config, age, activeModel.glbPath, activeTop.mode, activePose.anim, frameObj.swatch])

  if (webglError) {
    return (
      <div className="h-[460px] rounded-2xl border border-border bg-[#070B14] flex items-center justify-center p-6 text-center text-xs text-muted-foreground">
        Seu navegador não suporta WebGL 3D. Você pode importar sua própria foto ao lado.
      </div>
    )
  }

  return (
    <div className="relative flex flex-col rounded-2xl border-2 border-border/80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.22),_#0c1424_58%,_#070B14_100%)] overflow-hidden shadow-2xl select-none">
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#070B14]/85 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <span className="text-xs font-bold text-slate-200">
            Carregando modelo 3D fotorrealista...
          </span>
        </div>
      )}

      {/* Header do Palco 3D */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
        <div className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/10">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
            {config.gender === 'F' ? 'Treinadora' : 'Treinador'} • {ageProfile.age} anos
          </div>
          <div className="text-[10px] text-slate-300 font-medium">{ageProfile.stageLabel}</div>
        </div>

        <div className="flex items-center gap-1 pointer-events-auto">
          <button
            type="button"
            title="Corpo Inteiro"
            onClick={() => setCameraMode('full')}
            className={`p-1.5 rounded-lg border text-xs transition-all ${
              cameraMode === 'full'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-black/60 text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Zoom no Rosto"
            onClick={() => setCameraMode('face')}
            className={`p-1.5 rounded-lg border text-xs transition-all ${
              cameraMode === 'face'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-black/60 text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Girar 360° automaticamente"
            onClick={() => setAutoRotate((v) => !v)}
            className={`p-1.5 rounded-lg border text-xs transition-all ${
              autoRotate
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-black/60 text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            <RotateCw
              className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`}
              style={{ animationDuration: '6s' }}
            />
          </button>
        </div>
      </div>

      {/* Canvas 3D Full-Body */}
      <div ref={mountRef} className="w-full h-[460px] lg:h-[520px] touch-none" />

      {/* Rodapé com Nome + Dica de Rotação */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex items-end justify-between gap-2 pointer-events-none">
        <div className="px-3 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/10 max-w-[65%]">
          <div className="font-black text-sm text-white truncate">
            {managerName?.trim() || (config.gender === 'F' ? 'Nova Treinadora' : 'Novo Treinador')}
          </div>
          <div className="text-[10px] text-slate-300 truncate">{nationality || 'Brasil'}</div>
        </div>
        <span className="text-[10px] uppercase tracking-widest text-slate-400 bg-black/55 px-2.5 py-1 rounded-full border border-white/10">
          Arraste 360°
        </span>
      </div>
    </div>
  )
}
