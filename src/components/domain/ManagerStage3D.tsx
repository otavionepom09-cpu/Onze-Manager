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
  GLASSES_OPTIONS,
  HAIR_COLORS,
  LICENSE_FRAMES,
  MALE_BEARDS,
  SHOES_COLORS,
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

// Cache em memória dos GLBs já carregados para trocas instantâneas (0ms)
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

function applyMorphs(
  mesh: THREE.Mesh,
  isFemale: boolean,
  ageOld: number,
  muscle: number,
  weight: number
) {
  const dict = mesh.morphTargetDictionary
  const inf = mesh.morphTargetInfluences
  if (!dict || !inf) return

  const setMorph = (name: string, val: number) => {
    const idx = dict[name]
    if (idx !== undefined) inf[idx] = val
  }

  setMorph('gender_female', isFemale ? 1 : 0)
  setMorph('gender_male', isFemale ? 0 : 1)
  setMorph('age_old', ageOld)
  setMorph('muscle_max', muscle)
  setMorph('weight_max', weight)
}

function tintMaterials(obj: THREE.Object3D, hex: string, roughness?: number, metalness?: number) {
  const col = new THREE.Color(`#${hex.replace('#', '')}`)
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh
      const mats = Array.isArray(m.material) ? m.material : [m.material]
      mats.forEach((mat) => {
        if (mat && 'color' in mat) {
          const std = mat as THREE.MeshStandardMaterial
          std.color.copy(col)
          if (roughness !== undefined) std.roughness = roughness
          if (metalness !== undefined) std.metalness = metalness
          std.needsUpdate = true
        }
      })
    }
  })
}

/**
 * Cria acessórios faciais posicionados estritamente na anatomia real do osso `head`:
 * - Óculos: exatamente na ponte nasal / linha dos olhos
 * - Barba (somente masculino): estritamente no queixo / maxilar inferior (nunca cobrindo olhos/testa)
 */
function buildHeadAccessories(
  glassesType: 'none' | 'reading' | 'sunglasses',
  beardType: 'none' | 'short' | 'full' | 'goatee' | 'mustache',
  hairHex: string,
  isFemale: boolean
): THREE.Group {
  const group = new THREE.Group()
  group.name = 'headAccessories'

  // Óculos sobre a ponte nasal real da malha MPFB
  if (glassesType !== 'none') {
    const glassesGroup = new THREE.Group()
    glassesGroup.position.set(0, 0.088, 0.095)
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.25,
      metalness: 0.8,
    })
    const lensMat =
      glassesType === 'sunglasses'
        ? new THREE.MeshPhysicalMaterial({
            color: 0x090d16,
            roughness: 0.06,
            metalness: 0.78,
            clearcoat: 1,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xdbeafe,
            roughness: 0.05,
            metalness: 0.1,
            transparent: true,
            opacity: 0.28,
          })

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0028, 10, 24), frameMat)
      ring.position.set(side * 0.032, 0, 0.015)
      glassesGroup.add(ring)

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0205, 22), lensMat)
      lens.position.set(side * 0.032, 0, 0.015)
      glassesGroup.add(lens)

      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.0035, 0.115), frameMat)
      temple.position.set(side * 0.058, 0.003, -0.042)
      glassesGroup.add(temple)
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.003, 0.004), frameMat)
    bridge.position.set(0, 0.004, 0.016)
    glassesGroup.add(bridge)
    group.add(glassesGroup)
  }

  // Barba anatômica EXCLUSIVAMENTE no maxilar inferior e lábio superior (somente Masculino)
  if (!isFemale && beardType !== 'none') {
    const beardMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(`#${hairHex}`),
      roughness: 0.88,
      metalness: 0.02,
    })
    const beardGroup = new THREE.Group()

    if (beardType === 'mustache' || beardType === 'full' || beardType === 'short' || beardType === 'goatee') {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.032, 6, 12), beardMat)
      stache.rotation.z = Math.PI / 2
      stache.scale.set(1, 1, 0.65)
      stache.position.set(0, 0.026, 0.102)
      beardGroup.add(stache)
    }

    if (beardType === 'goatee') {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 14), beardMat)
      chin.scale.set(1.05, 1.15, 0.65)
      chin.position.set(0, -0.005, 0.09)
      beardGroup.add(chin)
    }

    if (beardType === 'short' || beardType === 'full') {
      const thickness = beardType === 'full' ? 1.0 : 0.72
      const chinBeard = new THREE.Mesh(new THREE.SphereGeometry(0.036, 18, 16), beardMat)
      chinBeard.scale.set(1.22, 1.1 * thickness, 0.78 * thickness)
      chinBeard.position.set(0, -0.008, 0.082)
      beardGroup.add(chinBeard)

      // Laterais do maxilar (estritamente abaixo das bochechas)
      for (const side of [-1, 1]) {
        const jaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.016 * thickness, 0.055, 8, 12), beardMat)
        jaw.position.set(side * 0.048, 0.016, 0.048)
        jaw.rotation.z = side * 0.35
        jaw.rotation.x = 0.55
        beardGroup.add(jaw)
      }
    }

    group.add(beardGroup)
  }

  return group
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

  // Refs do Three.js
  const loaderRef = useRef<GLTFLoader | null>(null)
  const baseSceneRef = useRef<THREE.Group | null>(null)
  const baseSkeletonRef = useRef<THREE.Skeleton | null>(null)
  const baseBindMatrixRef = useRef<THREE.Matrix4 | null>(null)
  const attachedMeshesRef = useRef<THREE.Object3D[]>([])
  const headBoneRef = useRef<THREE.Object3D | null>(null)
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const modelHeightRef = useRef<number>(1.72)
  const readyRef = useRef(false)
  const updateSeqRef = useRef(0)

  const frameObj = LICENSE_FRAMES.find((f) => f.id === config.frame) || LICENSE_FRAMES[0]
  const ageProfile = getAgeVisualProfile(age)

  // 1. Inicializa WebGLRenderer + Cena + Carrega o corpo humano real CC0 (`base_body_anim.glb`)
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
    renderer.toneMappingExposure = 1.12
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30)
    camera.position.set(0, 1.05, 3.35)
    camera.lookAt(0, 0.92, 0)

    // Iluminação 3-Point de Estúdio Cinematográfico
    const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x0f172a, 1.05)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff8f0, 1.75)
    keyLight.position.set(2.2, 3.6, 2.8)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xbcd7ff, 0.75)
    fillLight.position.set(-2.5, 2.0, 2.0)
    scene.add(fillLight)

    const rimLight = new THREE.PointLight(0x10b981, 3.4, 8)
    rimLight.position.set(-1.2, 2.1, -2.0)
    scene.add(rimLight)
    rimLightRef.current = rimLight

    // Pedestal Metálico Giratório
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.7, 0.07, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c1322, roughness: 0.35, metalness: 0.7 })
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

    const loader = new GLTFLoader()
    loaderRef.current = loader

    let mixer: THREE.AnimationMixer | null = null
    let disposed = false

    loadGlbCached(loader, '/models/base_body_anim.glb')
      .then((gltf) => {
        if (disposed) return
        const root = gltf.scene

        let mainSkinned: THREE.SkinnedMesh | null = null
        root.traverse((node) => {
          if ((node as THREE.SkinnedMesh).isSkinnedMesh) {
            const sm = node as THREE.SkinnedMesh
            sm.castShadow = true
            sm.receiveShadow = true
            sm.frustumCulled = false
            if (!mainSkinned || sm.name === 'base') {
              mainSkinned = sm
            }
          }
          if (node.name === 'head') {
            headBoneRef.current = node
          }
        })

        // Mede altura real e pousa os pés exatamente no pedestal (y = 0)
        const box = new THREE.Box3().setFromObject(root)
        const size = new THREE.Vector3()
        box.getSize(size)
        if (size.y > 0.2) {
          modelHeightRef.current = size.y
          root.position.y = -box.min.y
        }

        holder.add(root)
        baseSceneRef.current = root
        if (mainSkinned) {
          baseSkeletonRef.current = (mainSkinned as THREE.SkinnedMesh).skeleton
          baseBindMatrixRef.current = (mainSkinned as THREE.SkinnedMesh).bindMatrix.clone()
        }

        // Toca animação idle natural embutida no GLB
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(root)
          const clip =
            gltf.animations.find((a) => a.name === 'idle_breathe') ||
            gltf.animations.find((a) => a.name === 'idle') ||
            gltf.animations[0]
          if (clip) {
            const action = mixer.clipAction(clip)
            action.setEffectiveTimeScale(0.75)
            action.play()
          }
        }

        readyRef.current = true
        setLoading(false)
        // Dispara re-sync de roupas/morphs via evento customizado
        window.dispatchEvent(new Event('onze-3d-base-ready'))
      })
      .catch((err) => {
        console.error('Erro ao carregar base_body_anim.glb:', err)
        if (!disposed) {
          setWebglError(true)
          setLoading(false)
        }
      })

    // Controle de Rotação 360° (Mouse + Touch com inércia suave)
    let isDragging = false
    let lastX = 0
    let targetRotY = -0.15
    let currentRotY = -0.15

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
      if (mixer) mixer.update(delta)

      if (autoRotateRef.current && !isDragging) {
        targetRotY += 0.004
      }
      currentRotY += (targetRotY - currentRotY) * 0.1
      holder.rotation.y = currentRotY

      const h = modelHeightRef.current
      const desiredCamPos =
        cameraModeRef.current === 'face'
          ? new THREE.Vector3(0, h * 0.88, 0.82)
          : new THREE.Vector3(0, h * 0.56, h * 1.95)
      targetLook.set(0, cameraModeRef.current === 'face' ? h * 0.86 : h * 0.51, 0)

      camera.position.lerp(desiredCamPos, 0.09)
      currentLook.lerp(targetLook, 0.09)
      camera.lookAt(currentLook)

      renderer.render(scene, camera)
    }
    animate()

    return () => {
      disposed = true
      readyRef.current = false
      cancelAnimationFrame(rafId)
      ro.disconnect()
      dom.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      renderer.dispose()
    }
  }, [])

  // 2. Sincroniza Gênero, Idade, Pele, Cabelo, Barba, Óculos e Vestimenta 3D em tempo real
  useEffect(() => {
    const syncCharacter = async () => {
      if (!readyRef.current || !baseSceneRef.current || !loaderRef.current) return
      const seq = ++updateSeqRef.current

      const baseRoot = baseSceneRef.current
      const skeleton = baseSkeletonRef.current
      const bindMatrix = baseBindMatrixRef.current
      const loader = loaderRef.current

      const isFemale = config.gender === 'F'
      const gOpts = getGenderOptions(config.gender)
      const prof = getAgeVisualProfile(age)

      const skinHex = (SKIN_TONES[config.skin] || SKIN_TONES[2]).hex
      const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
      const effectiveHairHex =
        prof.grayBlend > 0 ? blendHexColor(rawHairHex, 'd1d5db', prof.grayBlend) : rawHairHex
      const topHex = (TOP_COLORS[config.topColor] || TOP_COLORS[0]).hex
      const bottomHex = (BOTTOM_COLORS[config.bottomColor] || BOTTOM_COLORS[0]).hex
      const shoeHex = (SHOES_COLORS[config.shoesColor] || SHOES_COLORS[0]).hex

      const hairOpt = gOpts.hairs[config.hair] || gOpts.hairs[0]
      const topOpt = gOpts.tops[config.top] || gOpts.tops[0]
      const bottomOpt = gOpts.bottoms[config.bottom] || gOpts.bottoms[0]
      const shoeOpt = gOpts.shoes[config.shoes] || gOpts.shoes[0]
      const beardOpt = isFemale ? MALE_BEARDS[0] : MALE_BEARDS[config.beard] || MALE_BEARDS[0]
      const glassesOpt = GLASSES_OPTIONS[config.glasses] || GLASSES_OPTIONS[0]

      // Atualiza cor de iluminação do estúdio conforme Licença Pro
      const accentColor = new THREE.Color(frameObj.swatch)
      if (rimLightRef.current) rimLightRef.current.color.copy(accentColor)
      if (ringMatRef.current) ringMatRef.current.color.copy(accentColor)

      // Aplica morphs de gênero + idade + cor de pele/sobrancelha no corpo base
      const skinColor = new THREE.Color(`#${skinHex}`)
      const hairColor = new THREE.Color(`#${effectiveHairHex}`)

      baseRoot.traverse((node) => {
        if ((node as THREE.Mesh).isMesh && !attachedMeshesRef.current.includes(node)) {
          const mesh = node as THREE.Mesh
          applyMorphs(mesh, isFemale, prof.ageOldMorph, prof.muscleMorph, prof.weightMorph)
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
          mats.forEach((mat) => {
            if (!mat || !('color' in mat)) return
            const std = mat as THREE.MeshStandardMaterial
            if (std.name === 'Skin') {
              std.color.copy(skinColor)
              std.roughness = 0.62
              std.needsUpdate = true
            } else if (std.name === 'Eyebrow' || std.name === 'Eyelash') {
              std.color.copy(hairColor)
              std.needsUpdate = true
            }
          })
        }
      })

      // Lista de peças GLB modulares a vestir no corpo
      const parts: { url: string; hex: string; roughness?: number }[] = [
        { url: bottomOpt.glbPath, hex: bottomHex, roughness: 0.78 },
        { url: shoeOpt.glbPath, hex: shoeHex, roughness: 0.38 },
      ]
      if (topOpt.underLayerGlb) {
        parts.push({ url: topOpt.underLayerGlb, hex: 'f3f4f6', roughness: 0.65 })
      }
      parts.push({ url: topOpt.glbPath, hex: topHex, roughness: 0.72 })
      if (hairOpt.glbPath) {
        parts.push({ url: hairOpt.glbPath, hex: effectiveHairHex, roughness: 0.7 })
      }

      try {
        const loaded = await Promise.all(
          parts.map(async (p) => ({
            ...p,
            gltf: await loadGlbCached(loader, p.url),
          }))
        )
        if (seq !== updateSeqRef.current) return

        // Remove peças anteriores com segurança
        for (const old of attachedMeshesRef.current) {
          old.parent?.remove(old)
        }
        attachedMeshesRef.current = []

        // Anexa cada peça nova vinculada ao mesmo Skeleton de 53 ossos!
        for (const item of loaded) {
          item.gltf.scene.traverse((child) => {
            if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
              const src = child as THREE.SkinnedMesh
              const clonedMat = Array.isArray(src.material)
                ? src.material.map((m) => m.clone())
                : src.material.clone()
              const garment = new THREE.SkinnedMesh(src.geometry, clonedMat)
              garment.name = src.name
              garment.castShadow = true
              garment.receiveShadow = true
              garment.frustumCulled = false
              garment.morphTargetDictionary = src.morphTargetDictionary
              garment.morphTargetInfluences = src.morphTargetInfluences
                ? [...src.morphTargetInfluences]
                : undefined

              if (skeleton && bindMatrix) {
                garment.bind(skeleton, bindMatrix)
              }

              applyMorphs(garment, isFemale, prof.ageOldMorph, prof.muscleMorph, prof.weightMorph)
              tintMaterials(garment, item.hex, item.roughness)

              baseRoot.add(garment)
              attachedMeshesRef.current.push(garment)
            }
          })
        }

        // Acessórios faciais (Óculos + Barba anatômica estritamente no maxilar inferior)
        if (headBoneRef.current) {
          const prevAcc = headBoneRef.current.getObjectByName('headAccessories')
          if (prevAcc) headBoneRef.current.remove(prevAcc)
          const acc = buildHeadAccessories(
            glassesOpt.meshType,
            beardOpt.meshType,
            effectiveHairHex,
            isFemale
          )
          headBoneRef.current.add(acc)
        }
      } catch (err) {
        console.error('Erro ao vestir peças 3D:', err)
      }
    }

    syncCharacter()
    window.addEventListener('onze-3d-base-ready', syncCharacter)
    return () => window.removeEventListener('onze-3d-base-ready', syncCharacter)
  }, [config, age, frameObj.swatch])

  if (webglError) {
    return (
      <div className="h-[460px] rounded-2xl border border-border bg-[#070B14] flex items-center justify-center p-6 text-center text-xs text-muted-foreground">
        Seu navegador não suporta WebGL 3D. Você pode continuar criando ou importar sua própria foto.
      </div>
    )
  }

  return (
    <div className="relative flex flex-col rounded-2xl border-2 border-border/80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.16),_#070B14_68%)] overflow-hidden shadow-2xl select-none">
      {/* Loading suave enquanto o GLB realista é preparado */}
      {loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#070B14]/85 backdrop-blur-sm">
          <Loader2 className="h-8 w-8 text-primary animate-spin" />
          <span className="text-xs font-bold text-slate-200">
            Carregando modelo 3D realista...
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
