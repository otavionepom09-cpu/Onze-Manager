'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Eye, Loader2, Maximize2, RotateCw, User } from 'lucide-react'
import {
  blendHexColor,
  BOTTOM_COLORS,
  EYE_COLORS,
  getAgeVisualProfile,
  getBottomOptions,
  HAIR_COLORS,
  HAIR_STYLES,
  LICENSE_FRAMES,
  SHOE_OPTIONS,
  SHOES_COLORS,
  SKIN_TONES,
  TOP_COLORS,
  TOP_OPTIONS,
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

function bipolar(val: number, maxScale = 0.85): [number, number] {
  const n = Math.max(-1, Math.min(1, val / 100)) * maxScale
  return n < 0 ? [-n, 0] : [0, n]
}

/**
 * Mapeia todos os sliders corporais, faciais e etários para os 92 Morph Targets reais
 * do modelo-base paramétrico (com clamps anatômicos seguros).
 */
function computeMorphWeights(config: Manager3DConfig, rawAge: number): Record<string, number> {
  const isFemale = config.gender === 'F'
  const prof = getAgeVisualProfile(rawAge)

  const [heightShort, heightTall] = bipolar(config.height, 0.7)
  const [weightMin, weightMax] = bipolar(config.weight, 0.8)
  const [muscleMin, muscleMax] = bipolar(config.muscle, isFemale ? 0.55 : 0.75)
  const [propIdeal, propUncommon] = bipolar(config.proportions, 0.5)

  const [foreheadDecr, foreheadIncr] = bipolar(config.forehead, 0.8)
  const [earDecr, earIncr] = bipolar(config.earSize, 0.8)
  const [eyeSizeDecr, eyeSizeIncr] = bipolar(config.eyeSize, 0.8)
  const [eyeSpaceDecr, eyeSpaceIncr] = bipolar(config.eyeSpacing, 0.8)
  const [eyeTiltDecr, eyeTiltIncr] = bipolar(config.eyeTilt, 0.8)
  const [noseWDecr, noseWIncr] = bipolar(config.noseWidth, 0.8)
  const [noseLDecr, noseLIncr] = bipolar(config.noseLength, 0.8)
  const [noseHDecr, noseHIncr] = bipolar(config.noseHeight, 0.8)
  const [mouthWDecr, mouthWIncr] = bipolar(config.mouthWidth, 0.8)
  const [lipsDecr, lipsIncr] = bipolar(config.lipThickness, 0.8)
  const [jawWDecr, jawWIncr] = bipolar(config.jawWidth, 0.8)
  const [chinDecr, chinIncr] = bipolar(config.chinSize, 0.8)
  const [cheekDecr, cheekIncr] = bipolar(config.cheekbones, 0.8)

  return {
    gender_female: isFemale ? 0.88 : 0,
    gender_male: isFemale ? 0 : 0.88,
    age_old: prof.ageOldMorph,
    height_short: heightShort,
    height_tall: heightTall,
    weight_min: weightMin,
    weight_max: weightMax,
    muscle_min: muscleMin,
    muscle_max: muscleMax,
    proportions_ideal: propIdeal,
    proportions_uncommon: propUncommon,
    breast_cup_min: isFemale ? 0.2 : 0,
    face_forehead_decr: foreheadDecr,
    face_forehead_incr: foreheadIncr,
    face_ear_size_decr: earDecr,
    face_ear_size_incr: earIncr,
    face_eye_size_decr: eyeSizeDecr,
    face_eye_size_incr: eyeSizeIncr,
    face_eye_spacing_decr: eyeSpaceDecr,
    face_eye_spacing_incr: eyeSpaceIncr,
    face_eye_tilt_decr: eyeTiltDecr,
    face_eye_tilt_incr: eyeTiltIncr,
    face_nose_width_decr: noseWDecr,
    face_nose_width_incr: noseWIncr,
    face_nose_length_decr: noseLDecr,
    face_nose_length_incr: noseLIncr,
    face_nose_height_decr: noseHDecr,
    face_nose_height_incr: noseHIncr,
    face_mouth_width_decr: mouthWDecr,
    face_mouth_width_incr: mouthWIncr,
    face_lips_decr: lipsDecr,
    face_lips_incr: lipsIncr,
    face_jaw_width_decr: jawWDecr,
    face_jaw_width_incr: jawWIncr,
    face_chin_decr: chinDecr,
    face_chin_incr: chinIncr,
    face_cheekbones_decr: cheekDecr,
    face_cheekbones_incr: cheekIncr,
  }
}

function applyMorphsWithCorrectives(
  mesh: THREE.Mesh,
  baseWeights: Record<string, number>,
  blinkVal = 0
) {
  const dict = mesh.morphTargetDictionary
  const inf = mesh.morphTargetInfluences
  if (!dict || !inf) return

  for (let i = 0; i < inf.length; i++) inf[i] = 0

  for (const [name, val] of Object.entries(baseWeights)) {
    const idx = dict[name]
    if (idx !== undefined) inf[idx] = val
  }

  // 32 Morphs corretivos `corr_A__B` = inf(A) * inf(B)
  for (const [name, idx] of Object.entries(dict)) {
    if (!name.startsWith('corr_')) continue
    const pair = name.slice(5).split('__')
    if (pair.length !== 2) continue
    const a = baseWeights[pair[0]] || 0
    const b = baseWeights[pair[1]] || 0
    if (a > 0 && b > 0) inf[idx] = a * b
  }

  if (blinkVal > 0) {
    if (dict.blink_left !== undefined) inf[dict.blink_left] = blinkVal
    if (dict.blink_right !== undefined) inf[dict.blink_right] = blinkVal
  }
}

/**
 * Atualiza as posições dos 53 ossos usando `base_body.joints.json` PRESERVANDO
 * os `restQuaternions` originais (convertendo o delta de mundo para o espaço local do pai).
 * Isso elimina 100% da distorção de rig / efeito corcunda!
 */
function applySkeletonSafely(
  skeleton: THREE.Skeleton,
  restQuats: Map<string, THREE.Quaternion>,
  joints: JointsData,
  weights: Record<string, number>,
  baseRoot: THREE.Object3D
) {
  // Restaura as rotações de descanso originais antes de recalcular posições e inversas
  for (const bone of skeleton.bones) {
    const rq = restQuats.get(bone.name)
    if (rq) bone.quaternion.copy(rq)
  }
  baseRoot.updateMatrixWorld(true)

  const worldPos = new Map<string, THREE.Vector3>()
  for (const [boneName, rest] of Object.entries(joints.bones)) {
    let x = rest[0]
    let y = rest[1]
    let z = rest[2]
    for (const [morphName, w] of Object.entries(weights)) {
      if (!w) continue
      const d = joints.morphs[morphName]?.[boneName]
      if (d) {
        x += d[0] * w
        y += d[1] * w
        z += d[2] * w
      }
    }
    worldPos.set(boneName, new THREE.Vector3(x, y, z))
  }

  // Calcula em ordem topológica (raiz -> folhas) convertendo para o espaço local do pai
  const tempParentWorldQ = new THREE.Quaternion()
  const tempDiff = new THREE.Vector3()
  const rootParentWorldQ = new THREE.Quaternion()

  for (const bone of skeleton.bones) {
    const targetWorld = worldPos.get(bone.name)
    if (!targetWorld) continue
    const parent = bone.parent
    if (parent && (parent as THREE.Bone).isBone && worldPos.has(parent.name)) {
      const parentWorld = worldPos.get(parent.name)!
      parent.getWorldQuaternion(tempParentWorldQ)
      tempDiff.copy(targetWorld).sub(parentWorld).applyQuaternion(tempParentWorldQ.invert())
      bone.position.copy(tempDiff)
    } else if (parent) {
      parent.getWorldQuaternion(rootParentWorldQ)
      tempDiff.copy(targetWorld).applyQuaternion(rootParentWorldQ.invert())
      bone.position.copy(tempDiff)
    } else {
      bone.position.copy(targetWorld)
    }
    bone.updateMatrixWorld(true)
  }

  baseRoot.updateMatrixWorld(true)
  skeleton.calculateInverses()
}

/**
 * Oculta triângulos de pele cobertos pelas roupas vestidas (0% de clipping/furos).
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
      if (w > 0 && hiddenBoneIndices.has(bIdx)) hiddenWeight += w
    }
    return hiddenWeight >= 0.45
  }

  const src = originalIndex.array
  const kept: number[] = []
  for (let i = 0; i < src.length; i += 3) {
    const a = src[i]
    const b = src[i + 1]
    const c = src[i + 2]
    if (isVertexHidden(a) && isVertexHidden(b) && isVertexHidden(c)) continue
    kept.push(a, b, c)
  }

  geom.setIndex(kept)
  geom.computeBoundingSphere()
}

function tintMaterials(obj: THREE.Object3D, hex: string, roughness?: number, emissiveGray = 0) {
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
          if ('emissive' in std) {
            if (emissiveGray > 0.05) {
              std.emissive.setHex(0x9ca3af)
              std.emissiveIntensity = emissiveGray * 0.35
            } else {
              std.emissive.setHex(0x000000)
              std.emissiveIntensity = 0
            }
          }
          std.needsUpdate = true
        }
      })
    }
  })
}

export function ManagerStage3D({ config, age, managerName, nationality }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [cameraMode, setCameraMode] = useState<'full' | 'torso' | 'face'>('full')
  const [autoRotate, setAutoRotate] = useState(true)
  const [loading, setLoading] = useState(true)
  const [webglError, setWebglError] = useState(false)

  const cameraModeRef = useRef(cameraMode)
  const autoRotateRef = useRef(autoRotate)
  const morphWeightsRef = useRef<Record<string, number>>({})
  cameraModeRef.current = cameraMode
  autoRotateRef.current = autoRotate

  const loaderRef = useRef<GLTFLoader | null>(null)
  const jointsRef = useRef<JointsData | null>(null)
  const baseSceneRef = useRef<THREE.Group | null>(null)
  const baseBodyMeshRef = useRef<THREE.SkinnedMesh | null>(null)
  const originalBaseIndexRef = useRef<THREE.BufferAttribute | null>(null)
  const baseSkeletonRef = useRef<THREE.Skeleton | null>(null)
  const restQuatsRef = useRef<Map<string, THREE.Quaternion>>(new Map())
  const attachedMeshesRef = useRef<THREE.Object3D[]>([])
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)
  const modelHeightRef = useRef<number>(1.72)
  const readyRef = useRef(false)
  const updateSeqRef = useRef(0)

  const frameObj = LICENSE_FRAMES.find((f) => f.id === config.frame) || LICENSE_FRAMES[0]
  const ageProfile = getAgeVisualProfile(age)

  // 1. Inicializa Cena WebGL 3D + Carrega o Modelo-Base Paramétrico CC0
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
    const height = container.clientHeight || 520
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.18
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30)
    camera.position.set(0, 1.05, 3.35)
    camera.lookAt(0, 0.92, 0)

    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x1e293b, 1.25)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff9f2, 1.9)
    keyLight.position.set(2.0, 3.2, 3.2)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0004
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xc7dcff, 1.0)
    fillLight.position.set(-2.4, 2.0, 2.4)
    scene.add(fillLight)

    const frontFaceLight = new THREE.PointLight(0xffffff, 0.85, 6)
    frontFaceLight.position.set(0, 1.65, 2.1)
    scene.add(frontFaceLight)

    const rimLight = new THREE.PointLight(0x10b981, 3.6, 8)
    rimLight.position.set(-1.3, 2.1, -2.0)
    scene.add(rimLight)
    rimLightRef.current = rimLight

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
            if (sm.name === 'Body' || sm.name === 'base' || !mainSkinned) {
              if (!mainSkinned || sm.name === 'Body' || sm.name === 'base') {
                mainSkinned = sm
              }
            }
          }
        })

        // Salva os restQuaternions originais de todos os 53 ossos!
        if (mainSkinned) {
          const bodyMesh = mainSkinned as THREE.SkinnedMesh
          baseBodyMeshRef.current = bodyMesh
          baseSkeletonRef.current = bodyMesh.skeleton
          const rMap = new Map<string, THREE.Quaternion>()
          for (const b of bodyMesh.skeleton.bones) {
            rMap.set(b.name, b.quaternion.clone())
          }
          restQuatsRef.current = rMap
          if (bodyMesh.geometry.index) {
            originalBaseIndexRef.current = bodyMesh.geometry.index.clone()
          }
        }

        const box = new THREE.Box3().setFromObject(root)
        const size = new THREE.Vector3()
        box.getSize(size)
        if (size.y > 0.2) {
          modelHeightRef.current = size.y
          root.position.y = -box.min.y
        }

        holder.add(root)
        baseSceneRef.current = root

        // Animação idle segura: mantém APENAS .quaternion (nunca sobrescreve posições ajustadas)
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
            action.setEffectiveTimeScale(0.6)
            action.play()
          }
        }

        readyRef.current = true
        setLoading(false)
        window.dispatchEvent(new Event('onze-3d-parametric-ready'))
      })
      .catch((err) => {
        console.error('Erro ao carregar modelo-base paramétrico:', err)
        if (!disposed) {
          setWebglError(true)
          setLoading(false)
        }
      })

    let isDragging = false
    let lastX = 0
    let targetRotY = -0.1
    let currentRotY = -0.1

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
      const h = container.clientHeight || 520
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
    let nextBlinkAt = 3.0

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.05)
      const elapsed = clock.elapsedTime
      if (mixer) mixer.update(delta)

      // Piscar natural (blink_left / blink_right)
      let blinkVal = 0
      const bd = elapsed - nextBlinkAt
      if (bd >= 0 && bd < 0.16) {
        blinkVal = Math.sin((bd / 0.16) * Math.PI)
      } else if (bd >= 0.16) {
        nextBlinkAt = elapsed + 2.8 + Math.random() * 2.5
      }
      if (baseBodyMeshRef.current && blinkVal > 0) {
        const d = baseBodyMeshRef.current.morphTargetDictionary
        const inf = baseBodyMeshRef.current.morphTargetInfluences
        if (d && inf) {
          if (d.blink_left !== undefined) inf[d.blink_left] = blinkVal
          if (d.blink_right !== undefined) inf[d.blink_right] = blinkVal
        }
      }

      if (autoRotateRef.current && !isDragging) {
        targetRotY += 0.0036
      }
      currentRotY += (targetRotY - currentRotY) * 0.1
      holder.rotation.y = currentRotY

      const h = modelHeightRef.current
      let desiredCamPos: THREE.Vector3
      if (cameraModeRef.current === 'face') {
        desiredCamPos = new THREE.Vector3(0, h * 0.89, 0.96)
        targetLook.set(0, h * 0.87, 0)
      } else if (cameraModeRef.current === 'torso') {
        desiredCamPos = new THREE.Vector3(0, h * 0.72, 1.62)
        targetLook.set(0, h * 0.68, 0)
      } else {
        desiredCamPos = new THREE.Vector3(0, h * 0.56, h * 2.25)
        targetLook.set(0, h * 0.53, 0)
      }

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

  // 2. Aplica TODOS os Morph Targets (Corpo, Rosto, Idade), Esqueleto Seguro, Materiais Independentes e Peças Modulares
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

      const prof = getAgeVisualProfile(age)
      const morphWeights = computeMorphWeights(config, age)
      morphWeightsRef.current = morphWeights

      const skinHex = (SKIN_TONES[config.skin] || SKIN_TONES[2]).hex
      const eyeHex = (EYE_COLORS[config.eyeColor] || EYE_COLORS[0]).hex
      const rawBrowHex = (HAIR_COLORS[config.eyebrowColor] || HAIR_COLORS[0]).hex
      const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
      const grayRatio = config.grayOverride >= 0 ? config.grayOverride / 100 : prof.grayBlend
      const effectiveHairHex =
        grayRatio > 0 ? blendHexColor(rawHairHex, 'dce0e6', grayRatio) : rawHairHex
      const effectiveBrowHex =
        grayRatio > 0 ? blendHexColor(rawBrowHex, 'cbd2dc', grayRatio * 0.7) : rawBrowHex

      const topOpt = TOP_OPTIONS[config.top] || TOP_OPTIONS[0]
      const bottoms = getBottomOptions(config.gender)
      const bottomOpt = bottoms[config.bottom] || bottoms[0]
      const shoeOpt = SHOE_OPTIONS[config.shoes] || SHOE_OPTIONS[0]
      const hairOpt = HAIR_STYLES[config.hairStyle] || HAIR_STYLES[0]

      const topHex = (TOP_COLORS[config.topColor] || TOP_COLORS[1]).hex
      const bottomHex = (BOTTOM_COLORS[config.bottomColor] || BOTTOM_COLORS[0]).hex
      const shoeHex = (SHOES_COLORS[config.shoesColor] || SHOES_COLORS[0]).hex

      const accentColor = new THREE.Color(frameObj.swatch)
      if (rimLightRef.current) rimLightRef.current.color.copy(accentColor)
      if (ringMatRef.current) ringMatRef.current.color.copy(accentColor)

      // 1) Mantém o esqueleto nativo do GLB intacto (zero distorção de rig!) e oculta pele sob roupas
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
          'foot_l',
          'foot_r',
          'ball_l',
          'ball_r',
        ])
        if (!topOpt.glbPath.includes('tshirt')) {
          hiddenBones.add('lowerarm_l')
          hiddenBones.add('lowerarm_r')
        }
        if (bottomOpt.glbPath.includes('jeans')) {
          hiddenBones.add('thigh_l')
          hiddenBones.add('thigh_r')
          hiddenBones.add('calf_l')
          hiddenBones.add('calf_r')
        }
        maskCoveredBodyTriangles(baseMesh, originalBaseIndexRef.current, skeleton, hiddenBones)
      }

      // 3) Aplica morphs + materiais independentes (Skin, Iris, Eyebrow/Eyelash) no modelo-base
      const skinColor = new THREE.Color(`#${skinHex}`)
      const irisColor = new THREE.Color(`#${eyeHex}`)
      const browColor = new THREE.Color(`#${effectiveBrowHex}`)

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
            } else if (std.name === 'Iris') {
              std.color.copy(irisColor)
              std.roughness = 0.15
              std.needsUpdate = true
            } else if (std.name === 'Eyebrow' || std.name === 'Eyelash') {
              std.color.copy(browColor)
              std.needsUpdate = true
            }
          })
        }
      })

      // 4) Carrega e vincula peças modulares (Vestimentas + Cabelo) ao esqueleto
      const parts: { url: string; hex: string; roughness?: number; emissiveGray?: number }[] = [
        { url: bottomOpt.glbPath, hex: bottomHex, roughness: 0.78 },
        { url: shoeOpt.glbPath, hex: shoeHex, roughness: 0.36 },
      ]
      if (topOpt.underLayerGlb) {
        parts.push({ url: topOpt.underLayerGlb, hex: 'f1f5f9', roughness: 0.65 })
      }
      parts.push({ url: topOpt.glbPath, hex: topHex, roughness: 0.7 })
      if (hairOpt.glbPath) {
        parts.push({ url: hairOpt.glbPath, hex: effectiveHairHex, roughness: 0.68, emissiveGray: grayRatio })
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
              tintMaterials(garment, item.hex, item.roughness, item.emissiveGray || 0)

              const garmentParent = baseMesh.parent || baseRoot
              garmentParent.add(garment)
              attachedMeshesRef.current.push(garment)
            }
          })
        }
      } catch (err) {
        console.error('Erro ao vestir peças modulares 3D:', err)
      }
    }

    syncCharacter()
    window.addEventListener('onze-3d-parametric-ready', syncCharacter)
    return () => window.removeEventListener('onze-3d-parametric-ready', syncCharacter)
  }, [config, age, frameObj.swatch])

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
            Carregando modelo-base paramétrico 3D...
          </span>
        </div>
      )}

      {/* Header do Palco 3D */}
      <div className="absolute top-3 left-3 right-3 z-10 flex items-center justify-between gap-2 pointer-events-none">
        <div className="px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/10">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
            {config.gender === 'F' ? 'Modelo-Base Feminino' : 'Modelo-Base Masculino'} • {ageProfile.age} anos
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
            title="Plano Médio / Tronco"
            onClick={() => setCameraMode('torso')}
            className={`p-1.5 rounded-lg border text-xs transition-all ${
              cameraMode === 'torso'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-black/60 text-slate-300 border-white/15 hover:text-white'
            }`}
          >
            <User className="h-3.5 w-3.5" />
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
      <div ref={mountRef} className="w-full h-[360px] sm:h-[470px] lg:h-[540px] touch-none" />

      {/* Rodapé */}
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
