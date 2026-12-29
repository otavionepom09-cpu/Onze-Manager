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

interface JointsData {
  bones: Record<string, [number, number, number]>
  morphs: Record<string, Record<string, [number, number, number]>>
}

// Cache em memória dos GLBs e joints.json para trocas instantâneas
const glbCache = new Map<string, Promise<GLTF>>()
let jointsCache: Promise<JointsData> | null = null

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

function loadJointsCached(): Promise<JointsData> {
  if (!jointsCache) {
    jointsCache = fetch('/models/base_body.joints.json').then((r) => r.json())
  }
  return jointsCache
}

/**
 * Calcula o mapa completo de morph targets (macros + corretivos `corr_A__B`)
 * garantindo proporções humanas naturais e elegantes em qualquer gênero e idade.
 */
function computeMorphWeights(isFemale: boolean, rawAge: number): Record<string, number> {
  const prof = getAgeVisualProfile(rawAge)
  const w: Record<string, number> = {
    gender_female: isFemale ? 0.85 : 0,
    gender_male: isFemale ? 0 : 0.85,
    age_old: prof.ageOldMorph * 0.82,
    muscle_max: isFemale ? prof.muscleMorph * 0.25 : prof.muscleMorph * 0.55,
    weight_max: isFemale ? prof.weightMorph * 0.45 : prof.weightMorph * 0.65,
    breast_cup_min: isFemale ? 0.22 : 0,
  }
  return w
}

function applyMorphsWithCorrectives(mesh: THREE.Mesh, baseWeights: Record<string, number>) {
  const dict = mesh.morphTargetDictionary
  const inf = mesh.morphTargetInfluences
  if (!dict || !inf) return

  // Zera todos antes de aplicar
  for (let i = 0; i < inf.length; i++) inf[i] = 0

  // Aplica macros
  for (const [name, val] of Object.entries(baseWeights)) {
    const idx = dict[name]
    if (idx !== undefined) inf[idx] = val
  }

  // Aplica morphs corretivos `corr_A__B` = inf(A) * inf(B) para eliminar qualquer distorção
  for (const [name, idx] of Object.entries(dict)) {
    if (!name.startsWith('corr_')) continue
    const pair = name.slice(5).split('__')
    if (pair.length !== 2) continue
    const a = baseWeights[pair[0]] || 0
    const b = baseWeights[pair[1]] || 0
    if (a > 0 && b > 0) {
      inf[idx] = a * b
    }
  }
}

/**
 * Ajusta a posição real de cada um dos 53 ossos do esqueleto usando `base_body.joints.json`
 * para acompanhar perfeitamente os morphs de gênero e idade (elimina corcunda e distorção!).
 */
function applySkeletonToMorphs(
  skeleton: THREE.Skeleton,
  joints: JointsData,
  weights: Record<string, number>,
  baseRoot: THREE.Object3D
) {
  const worldPos = new Map<string, THREE.Vector3>()

  for (const [boneName, rest] of Object.entries(joints.bones)) {
    let x = rest[0]
    let y = rest[1]
    let z = rest[2]

    for (const [morphName, w] of Object.entries(weights)) {
      if (!w) continue
      const deltaMap = joints.morphs[morphName]
      const d = deltaMap?.[boneName]
      if (d) {
        x += d[0] * w
        y += d[1] * w
        z += d[2] * w
      }
    }
    worldPos.set(boneName, new THREE.Vector3(x, y, z))
  }

  for (const bone of skeleton.bones) {
    const pos = worldPos.get(bone.name)
    if (!pos) continue
    const parent = bone.parent
    if (parent && (parent as THREE.Bone).isBone && worldPos.has(parent.name)) {
      const pPos = worldPos.get(parent.name)!
      bone.position.set(pos.x - pPos.x, pos.y - pPos.y, pos.z - pPos.z)
    } else {
      bone.position.copy(pos)
    }
    bone.quaternion.identity()
  }

  baseRoot.updateMatrixWorld(true)
  skeleton.calculateInverses()
}

/**
 * Oculta os triângulos da pele do corpo base que ficam sob roupas vestidas,
 * usando o peso dominante dos ossos (`JOINTS_0` / `WEIGHTS_0`) para 0% de clipping/furos!
 */
function maskCoveredBodyTriangles(
  baseMesh: THREE.SkinnedMesh,
  originalIndex: THREE.BufferAttribute,
  skeleton: THREE.Skeleton,
  hiddenBoneNames: Set<string>
) {
  const geom = baseMesh.geometry
  const jointsAttr = geom.getAttribute('skinIndex') as THREE.BufferAttribute | undefined
  const weightsAttr = geom.getAttribute('skinWeight') as THREE.BufferAttribute | undefined
  if (!jointsAttr || !weightsAttr) return

  const hiddenBoneIndices = new Set<number>()
  skeleton.bones.forEach((b, idx) => {
    if (hiddenBoneNames.has(b.name)) hiddenBoneIndices.add(idx)
  })

  const isVertexHidden = (vIdx: number): boolean => {
    let hiddenWeight = 0
    for (let k = 0; k < 4; k++) {
      const bIdx = jointsAttr.getComponent(vIdx, k)
      const w = weightsAttr.getComponent(vIdx, k)
      if (w > 0 && hiddenBoneIndices.has(bIdx)) {
        hiddenWeight += w
      }
    }
    return hiddenWeight >= 0.45
  }

  const src = originalIndex.array
  const kept: number[] = []
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i]
    const b = src[i + 1]
    const c = src[i + 2]
    if (isVertexHidden(a) && isVertexHidden(b) && isVertexHidden(c)) {
      continue
    }
    kept.push(a, b, c)
  }

  geom.setIndex(kept)
  geom.computeBoundingSphere()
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

function buildGlasses(glassesType: 'none' | 'reading' | 'sunglasses'): THREE.Group | null {
  if (glassesType === 'none') return null
  const glassesGroup = new THREE.Group()
  glassesGroup.name = 'headGlasses'
  glassesGroup.position.set(0, 0.088, 0.095)

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.22,
    metalness: 0.82,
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
          opacity: 0.25,
        })

  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0026, 10, 24), frameMat)
    ring.position.set(side * 0.031, 0, 0.014)
    glassesGroup.add(ring)

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.0195, 22), lensMat)
    lens.position.set(side * 0.031, 0, 0.014)
    glassesGroup.add(lens)

    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.0028, 0.0032, 0.11), frameMat)
    temple.position.set(side * 0.055, 0.003, -0.04)
    glassesGroup.add(temple)
  }

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.0028, 0.004), frameMat)
  bridge.position.set(0, 0.004, 0.015)
  glassesGroup.add(bridge)
  return glassesGroup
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
  const jointsRef = useRef<JointsData | null>(null)
  const baseSceneRef = useRef<THREE.Group | null>(null)
  const baseBodyMeshRef = useRef<THREE.SkinnedMesh | null>(null)
  const originalBaseIndexRef = useRef<THREE.BufferAttribute | null>(null)
  const baseSkeletonRef = useRef<THREE.Skeleton | null>(null)
  const attachedMeshesRef = useRef<THREE.Object3D[]>([])
  const headBoneRef = useRef<THREE.Object3D | null>(null)
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const modelHeightRef = useRef<number>(1.72)
  const readyRef = useRef(false)
  const updateSeqRef = useRef(0)

  const frameObj = LICENSE_FRAMES.find((f) => f.id === config.frame) || LICENSE_FRAMES[0]
  const ageProfile = getAgeVisualProfile(age)

  // 1. Inicializa WebGLRenderer + Cena + Carrega `base_body_anim.glb` + `base_body.joints.json`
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
    renderer.toneMappingExposure = 1.22
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30)
    camera.position.set(0, 1.05, 3.35)
    camera.lookAt(0, 0.92, 0)

    // Iluminação de Estúdio Fotográfico (rosto + dobras da roupa sempre bem visíveis)
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.25)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff9f2, 1.95)
    keyLight.position.set(2.0, 3.2, 3.2)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xc7dcff, 1.05)
    fillLight.position.set(-2.4, 2.0, 2.4)
    scene.add(fillLight)

    const frontFaceLight = new THREE.PointLight(0xffffff, 0.9, 6)
    frontFaceLight.position.set(0, 1.65, 2.0)
    scene.add(frontFaceLight)

    const rimLight = new THREE.PointLight(0x10b981, 3.8, 8)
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

    const loader = new GLTFLoader()
    loaderRef.current = loader

    let mixer: THREE.AnimationMixer | null = null
    let disposed = false

    Promise.all([
      loadGlbCached(loader, '/models/base_body_anim.glb'),
      loadJointsCached(),
    ])
      .then(([gltf, joints]) => {
        if (disposed) return
        jointsRef.current = joints
        const root = gltf.scene

        let mainSkinned: THREE.SkinnedMesh | null = null
        root.traverse((node) => {
          if ((node as THREE.SkinnedMesh).isSkinnedMesh) {
            const sm = node as THREE.SkinnedMesh
            sm.castShadow = true
            sm.receiveShadow = true
            sm.frustumCulled = false
            if (sm.name === 'base') {
              mainSkinned = sm
            }
          }
          if (node.name === 'head') {
            headBoneRef.current = node
          }
        })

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
          const bodyMesh = mainSkinned as THREE.SkinnedMesh
          baseBodyMeshRef.current = bodyMesh
          baseSkeletonRef.current = bodyMesh.skeleton
          if (bodyMesh.geometry.index) {
            originalBaseIndexRef.current = bodyMesh.geometry.index.clone()
          }
        }

        // Animação idle: mantém APENAS rotações (.quaternion) para nunca distorcer o esqueleto ajustado!
        if (gltf.animations && gltf.animations.length > 0) {
          const rawClip =
            gltf.animations.find((a) => a.name === 'idle_breathe') ||
            gltf.animations.find((a) => a.name === 'idle') ||
            gltf.animations[0]
          if (rawClip) {
            const rotTracks = rawClip.tracks.filter((t) => t.name.endsWith('.quaternion'))
            const safeClip = new THREE.AnimationClip('safe_idle', rawClip.duration, rotTracks)
            mixer = new THREE.AnimationMixer(root)
            const action = mixer.clipAction(safeClip)
            action.setEffectiveTimeScale(0.65)
            action.play()
          }
        }

        readyRef.current = true
        setLoading(false)
        window.dispatchEvent(new Event('onze-3d-base-ready'))
      })
      .catch((err) => {
        console.error('Erro ao carregar modelo 3D:', err)
        if (!disposed) {
          setWebglError(true)
          setLoading(false)
        }
      })

    // Rotação 360° no mouse e toque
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
          ? new THREE.Vector3(0, h * 0.88, 0.78)
          : new THREE.Vector3(0, h * 0.56, h * 1.92)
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

  // 2. Sincroniza Gênero, Idade, Esqueleto, Ocultação de Pele sob Roupas, Cabelo e Vestimenta
  useEffect(() => {
    const syncCharacter = async () => {
      if (
        !readyRef.current ||
        !baseSceneRef.current ||
        !baseBodyMeshRef.current ||
        !baseSkeletonRef.current ||
        !jointsRef.current ||
        !loaderRef.current
      ) {
        return
      }
      const seq = ++updateSeqRef.current

      const baseRoot = baseSceneRef.current
      const baseMesh = baseBodyMeshRef.current
      const skeleton = baseSkeletonRef.current
      const joints = jointsRef.current
      const loader = loaderRef.current

      const isFemale = config.gender === 'F'
      const gOpts = getGenderOptions(config.gender)
      const prof = getAgeVisualProfile(age)
      const morphWeights = computeMorphWeights(isFemale, age)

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
      const glassesOpt = GLASSES_OPTIONS[config.glasses] || GLASSES_OPTIONS[0]

      // Cor do estúdio conforme Licença Pro
      const accentColor = new THREE.Color(frameObj.swatch)
      if (rimLightRef.current) rimLightRef.current.color.copy(accentColor)
      if (ringMatRef.current) ringMatRef.current.color.copy(accentColor)

      // 1) Atualiza esqueleto real para acompanhar gênero + idade (ZERO deformação!)
      applySkeletonToMorphs(skeleton, joints, morphWeights, baseRoot)

      // 2) Oculta pele sob as roupas vestidas (ZERO furos/rasgos nas pernas, tronco ou braços!)
      if (originalBaseIndexRef.current) {
        const hiddenBones = new Set<string>([
          'pelvis',
          'spine_01',
          'spine_02',
          'spine_03',
          'clavicle_l',
          'clavicle_r',
          'upperarm_l',
          'upperarm_r',
          'thigh_l',
          'thigh_r',
          'foot_l',
          'foot_r',
          'ball_l',
          'ball_r',
        ])
        // Manga longa (tudo exceto camiseta/blusa esportiva) oculta antebraços
        if (!topOpt.glbPath.includes('tshirt')) {
          hiddenBones.add('lowerarm_l')
          hiddenBones.add('lowerarm_r')
        }
        // Calça completa ou bota oculta panturrilhas
        if (bottomOpt.glbPath.includes('jeans')) {
          hiddenBones.add('calf_l')
          hiddenBones.add('calf_r')
        }
        maskCoveredBodyTriangles(baseMesh, originalBaseIndexRef.current, skeleton, hiddenBones)
      }

      // 3) Aplica morphs + corretivos + tint de pele/sobrancelhas no corpo base
      const skinColor = new THREE.Color(`#${skinHex}`)
      const hairColor = new THREE.Color(`#${effectiveHairHex}`)

      baseRoot.traverse((node) => {
        if ((node as THREE.Mesh).isMesh && !attachedMeshesRef.current.includes(node)) {
          const mesh = node as THREE.Mesh
          applyMorphsWithCorrectives(mesh, morphWeights)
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

      // 4) Carrega e veste roupas + cabelo modulares vinculados ao skeleton atualizado
      const parts: { url: string; hex: string; roughness?: number }[] = [
        { url: bottomOpt.glbPath, hex: bottomHex, roughness: 0.78 },
        { url: shoeOpt.glbPath, hex: shoeHex, roughness: 0.36 },
      ]
      if (topOpt.underLayerGlb) {
        parts.push({ url: topOpt.underLayerGlb, hex: 'f3f4f6', roughness: 0.65 })
      }
      parts.push({ url: topOpt.glbPath, hex: topHex, roughness: 0.7 })
      if (hairOpt.glbPath) {
        parts.push({ url: hairOpt.glbPath, hex: effectiveHairHex, roughness: 0.68 })
      }

      try {
        const loaded = await Promise.all(
          parts.map(async (p) => ({
            ...p,
            gltf: await loadGlbCached(loader, p.url),
          }))
        )
        if (seq !== updateSeqRef.current) return

        for (const old of attachedMeshesRef.current) {
          old.parent?.remove(old)
        }
        attachedMeshesRef.current = []

        const bindMat = baseMesh.bindMatrix.clone()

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

              garment.bind(skeleton, bindMat)
              applyMorphsWithCorrectives(garment, morphWeights)
              tintMaterials(garment, item.hex, item.roughness)

              baseRoot.add(garment)
              attachedMeshesRef.current.push(garment)
            }
          })
        }

        // Óculos no osso head
        if (headBoneRef.current) {
          const prevGlasses = headBoneRef.current.getObjectByName('headGlasses')
          if (prevGlasses) headBoneRef.current.remove(prevGlasses)
          const glasses = buildGlasses(glassesOpt.meshType)
          if (glasses) headBoneRef.current.add(glasses)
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
    <div className="relative flex flex-col rounded-2xl border-2 border-border/80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.22),_#0c1424_58%,_#070B14_100%)] overflow-hidden shadow-2xl select-none">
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
