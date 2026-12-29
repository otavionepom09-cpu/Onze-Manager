'use client'

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Eye, Maximize2, RotateCw } from 'lucide-react'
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

function makeMat(hex: string, roughness = 0.65, metalness = 0.08) {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(`#${hex.replace('#', '')}`),
    roughness,
    metalness,
  })
}

/**
 * Constrói o modelo 3D de corpo completo do Manager reagindo em tempo real a:
 * gênero (M/F), idade (20..80), rosto/cabelo/barba/óculos e vestimenta completa (cima/baixo/calçado).
 */
function buildManagerMesh(config: Manager3DConfig, rawAge: number): THREE.Group {
  const root = new THREE.Group()
  const isFemale = config.gender === 'F'
  const gOpts = getGenderOptions(config.gender)
  const ageProfile = getAgeVisualProfile(rawAge)

  const skinHex = (SKIN_TONES[config.skin] || SKIN_TONES[2]).hex
  const rawHairHex = (HAIR_COLORS[config.hairColor] || HAIR_COLORS[0]).hex
  const hairHex =
    ageProfile.grayBlend > 0
      ? blendHexColor(rawHairHex, 'd1d5db', ageProfile.grayBlend)
      : rawHairHex
  const topHex = (TOP_COLORS[config.topColor] || TOP_COLORS[0]).hex
  const bottomHex = (BOTTOM_COLORS[config.bottomColor] || BOTTOM_COLORS[0]).hex
  const shoeHex = (SHOES_COLORS[config.shoesColor] || SHOES_COLORS[0]).hex

  const hairOpt = gOpts.hairs[config.hair] || gOpts.hairs[0]
  const topOpt = gOpts.tops[config.top] || gOpts.tops[0]
  const bottomOpt = gOpts.bottoms[config.bottom] || gOpts.bottoms[0]
  const shoeOpt = gOpts.shoes[config.shoes] || gOpts.shoes[0]
  const beardOpt = isFemale ? MALE_BEARDS[0] : MALE_BEARDS[config.beard] || MALE_BEARDS[0]
  const glassesOpt = GLASSES_OPTIONS[config.glasses] || GLASSES_OPTIONS[0]

  const skinMat = makeMat(skinHex, 0.58, 0.04)
  const hairMat = makeMat(hairHex, 0.72, 0.06)
  const topMat = makeMat(topHex, topOpt.styleType === 'tracksuit' ? 0.42 : 0.76, 0.08)
  const bottomMat = makeMat(bottomHex, bottomOpt.styleType === 'trackpants' ? 0.48 : 0.78, 0.06)
  const shoeMat = makeMat(
    shoeHex,
    shoeOpt.styleType === 'dress' || shoeOpt.styleType === 'heel' ? 0.25 : 0.55,
    shoeOpt.styleType === 'dress' || shoeOpt.styleType === 'heel' ? 0.22 : 0.06
  )
  const whiteMat = makeMat('f3f4f6', 0.5, 0.05)
  const darkMetalMat = makeMat('1f2937', 0.25, 0.75)
  const goldMat = makeMat('d4af37', 0.22, 0.85)
  const accentMat = makeMat('10b981', 0.4, 0.2)

  // Escala global por gênero + idade
  const heightMult = (isFemale ? 0.94 : 1.0) * ageProfile.heightScale
  root.scale.set(heightMult, heightMult, heightMult)

  const hipY = 0.95
  const shoulderY = 1.46
  const headY = 1.69

  // ========================
  // 1. PERNAS & PARTE DE BAIXO
  // ========================
  const hipSpacing = isFemale ? 0.115 : 0.11
  const legRadiusTop = (isFemale ? 0.082 : 0.088) * (0.96 + (ageProfile.torsoWidth - 0.94) * 0.4)
  const legRadiusBot = isFemale ? 0.052 : 0.062

  const isSkirt = bottomOpt.styleType === 'skirt'
  const isShorts = bottomOpt.styleType === 'shorts'
  const isTrackpants = bottomOpt.styleType === 'trackpants'

  if (isSkirt) {
    // Saia lápis executiva (LatheGeometry elegante)
    const skirtPts = [
      new THREE.Vector2(0.155 * ageProfile.torsoWidth, 0.52),
      new THREE.Vector2(0.185 * ageProfile.torsoWidth, 0.72),
      new THREE.Vector2(0.195 * ageProfile.torsoWidth, 0.88),
      new THREE.Vector2(0.155 * ageProfile.torsoWidth, 1.01),
    ]
    const skirtGeo = new THREE.LatheGeometry(skirtPts, 28)
    const skirt = new THREE.Mesh(skirtGeo, bottomMat)
    skirt.scale.set(1, 1, 0.84 * ageProfile.bellyDepth)
    skirt.castShadow = true
    skirt.receiveShadow = true
    root.add(skirt)

    // Pernas expostas abaixo da saia
    for (const side of [-1, 1]) {
      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.04, 0.46, 18),
        skinMat
      )
      calf.position.set(side * 0.085, 0.31, 0)
      calf.castShadow = true
      root.add(calf)
    }
  } else {
    // Quadril / Pelvis
    const pelvis = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.175 : 0.17, 24, 18),
      bottomMat
    )
    pelvis.scale.set(
      (isFemale ? 1.06 : 1.0) * ageProfile.torsoWidth,
      0.72,
      0.78 * ageProfile.bellyDepth
    )
    pelvis.position.set(0, hipY, 0)
    pelvis.castShadow = true
    root.add(pelvis)

    for (const side of [-1, 1]) {
      const x = side * hipSpacing
      if (isShorts) {
        // Bermuda até o joelho
        const shortLeg = new THREE.Mesh(
          new THREE.CylinderGeometry(legRadiusTop, legRadiusTop * 0.88, 0.42, 18),
          bottomMat
        )
        shortLeg.position.set(x, 0.74, 0)
        shortLeg.castShadow = true
        root.add(shortLeg)

        // Panturrilha exposta
        const calf = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.044, 0.36, 18),
          skinMat
        )
        calf.position.set(x, 0.38, 0)
        calf.castShadow = true
        root.add(calf)

        // Meião esportivo
        const sock = new THREE.Mesh(
          new THREE.CylinderGeometry(0.048, 0.045, 0.16, 16),
          whiteMat
        )
        sock.position.set(x, 0.16, 0)
        root.add(sock)
      } else {
        // Calça completa (Social / Chino / Jogger)
        const thigh = new THREE.Mesh(
          new THREE.CylinderGeometry(legRadiusTop, legRadiusTop * 0.82, 0.44, 20),
          bottomMat
        )
        thigh.position.set(x, 0.72, 0)
        thigh.castShadow = true
        root.add(thigh)

        const shin = new THREE.Mesh(
          new THREE.CylinderGeometry(
            legRadiusTop * 0.82,
            isTrackpants ? legRadiusBot * 0.82 : legRadiusBot,
            0.44,
            20
          ),
          bottomMat
        )
        shin.position.set(x, 0.3, 0)
        shin.castShadow = true
        root.add(shin)

        if (isTrackpants) {
          // Faixa esportiva lateral
          const stripe = new THREE.Mesh(
            new THREE.BoxGeometry(0.014, 0.8, 0.022),
            accentMat
          )
          stripe.position.set(x + side * (legRadiusTop * 0.86), 0.52, 0)
          root.add(stripe)
        }
      }
    }
  }

  // Cinto executivo (quando calça/saia social)
  if (!isShorts && !isTrackpants) {
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(
        (isFemale ? 0.145 : 0.162) * ageProfile.torsoWidth,
        (isFemale ? 0.152 : 0.166) * ageProfile.torsoWidth,
        0.042,
        24
      ),
      makeMat('111115', 0.35, 0.2)
    )
    belt.scale.set(1, 1, 0.76 * ageProfile.bellyDepth)
    belt.position.set(0, 1.0, 0)
    root.add(belt)

    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.046, 0.025), goldMat)
    buckle.position.set(0, 1.0, 0.125 * ageProfile.bellyDepth)
    root.add(buckle)
  }

  // ========================
  // 2. CALÇADOS
  // ========================
  const shoeX = isSkirt ? 0.085 : hipSpacing
  for (const side of [-1, 1]) {
    const footGroup = new THREE.Group()
    footGroup.position.set(side * shoeX, 0.055, 0.03)

    if (shoeOpt.styleType === 'heel') {
      // Scarpin / Salto baixo elegante
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.12, 8, 14), shoeMat)
      upper.rotation.x = Math.PI / 2
      upper.scale.set(0.95, 1.05, 0.65)
      upper.position.set(0, 0.015, 0.02)
      upper.castShadow = true
      footGroup.add(upper)

      const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.065, 10), shoeMat)
      heel.position.set(0, -0.02, -0.055)
      footGroup.add(heel)
    } else if (shoeOpt.styleType === 'boot') {
      // Bota curta social
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.048, 0.15, 16), shoeMat)
      shaft.position.set(0, 0.08, -0.025)
      footGroup.add(shaft)

      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.12, 8, 14), shoeMat)
      foot.rotation.x = Math.PI / 2
      foot.scale.set(1, 1, 0.75)
      foot.position.set(0, 0.005, 0.02)
      foot.castShadow = true
      footGroup.add(foot)
    } else {
      // Sapato Social / Tênis Pro / Sapatênis / Chuteira
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.125, 8, 16), shoeMat)
      body.rotation.x = Math.PI / 2
      body.scale.set(1.02, 1.05, 0.75)
      body.position.set(0, 0.01, 0.025)
      body.castShadow = true
      footGroup.add(body)

      const soleMat =
        shoeOpt.styleType === 'sneaker'
          ? whiteMat
          : shoeOpt.styleType === 'cleat'
          ? accentMat
          : darkMetalMat
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.024, 0.22), soleMat)
      sole.position.set(0, -0.024, 0.02)
      footGroup.add(sole)
    }

    root.add(footGroup)
  }

  // ========================
  // 3. TRONCO & PARTE DE CIMA (reage a gênero + idade!)
  // ========================
  const upperBody = new THREE.Group()
  upperBody.name = 'upperBody'
  upperBody.position.set(0, 1.0, 0)
  // Postura veterana sutil acima dos 47 anos
  upperBody.rotation.x = ageProfile.postureLean
  root.add(upperBody)

  const torsoPts = isFemale
    ? [
        new THREE.Vector2(0.155 * ageProfile.torsoWidth, 0.0),
        new THREE.Vector2(0.132 * ageProfile.torsoWidth, 0.14), // cintura marcada
        new THREE.Vector2(0.172 * ageProfile.torsoWidth, 0.31), // busto
        new THREE.Vector2(0.185 * ageProfile.shoulderScale, 0.44), // ombros
        new THREE.Vector2(0.085, 0.49), // base do pescoço
      ]
    : [
        new THREE.Vector2(0.165 * ageProfile.torsoWidth, 0.0),
        new THREE.Vector2(0.172 * ageProfile.torsoWidth, 0.16),
        new THREE.Vector2(0.208 * ageProfile.shoulderScale, 0.34),
        new THREE.Vector2(0.222 * ageProfile.shoulderScale, 0.45),
        new THREE.Vector2(0.095, 0.5),
      ]

  const torsoGeo = new THREE.LatheGeometry(torsoPts, 28)
  const torso = new THREE.Mesh(torsoGeo, topMat)
  torso.scale.set(1, 1, 0.72 * ageProfile.bellyDepth)
  torso.castShadow = true
  torso.receiveShadow = true
  upperBody.add(torso)

  // Detalhes da Parte de Cima (Terno, Blazer, Agasalho, Polo, Gola Alta)
  const chestZ = (isFemale ? 0.125 : 0.15) * ageProfile.bellyDepth
  if (topOpt.styleType === 'suit' || topOpt.styleType === 'blazer') {
    // Camisa social branca em V
    const shirtV = new THREE.Mesh(
      new THREE.ConeGeometry(0.072, 0.24, 4),
      whiteMat
    )
    shirtV.rotation.z = Math.PI
    shirtV.rotation.y = Math.PI / 4
    shirtV.scale.set(1, 1, 0.35)
    shirtV.position.set(0, 0.38, chestZ)
    upperBody.add(shirtV)

    if (topOpt.styleType === 'suit' && !isFemale) {
      // Gravata executiva
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.24, 0.018), accentMat)
      tie.position.set(0, 0.31, chestZ + 0.015)
      upperBody.add(tie)
    }

    // Botão dourado / broche da Licença Pro na lapela
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 12), goldMat)
    pin.rotation.x = Math.PI / 2
    pin.position.set(0.075, 0.37, chestZ + 0.005)
    upperBody.add(pin)
  } else if (topOpt.styleType === 'tracksuit') {
    // Zíper central + faixa atlética no peito
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.44, 0.018), whiteMat)
    zip.position.set(0, 0.24, chestZ + 0.008)
    upperBody.add(zip)

    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(
        (isFemale ? 0.176 : 0.212) * ageProfile.shoulderScale,
        (isFemale ? 0.172 : 0.205) * ageProfile.shoulderScale,
        0.045,
        24
      ),
      accentMat
    )
    band.scale.set(1, 1, 0.74 * ageProfile.bellyDepth)
    band.position.set(0, 0.33, 0)
    upperBody.add(band)
  } else if (topOpt.styleType === 'turtleneck') {
    // Gola alta dobrada
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.084, 0.09, 20), topMat)
    collar.position.set(0, 0.51, 0)
    upperBody.add(collar)
  } else if (topOpt.styleType === 'polo') {
    // Gola polo dobrada
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.018, 10, 22), topMat)
    collar.rotation.x = Math.PI / 2
    collar.position.set(0, 0.475, 0.005)
    upperBody.add(collar)
  }

  // Braços (Manga longa ou curta na Polo)
  const shoulderOffsetX = (isFemale ? 0.205 : 0.245) * ageProfile.shoulderScale
  const isShortSleeve = topOpt.styleType === 'polo'
  for (const side of [-1, 1]) {
    const armGroup = new THREE.Group()
    armGroup.name = side === -1 ? 'leftArm' : 'rightArm'
    armGroup.position.set(side * shoulderOffsetX, 0.43, 0)
    armGroup.rotation.z = side * 0.09
    upperBody.add(armGroup)

    // Ombro
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.062 : 0.074, 16, 16), topMat)
    deltoid.castShadow = true
    armGroup.add(deltoid)

    // Braço superior
    const upperArm = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.048 : 0.058, isFemale ? 0.042 : 0.05, 0.26, 16),
      topMat
    )
    upperArm.position.set(0, -0.14, 0)
    upperArm.castShadow = true
    armGroup.add(upperArm)

    // Antebraço (pele se polo, manga se terno/blazer/agasalho)
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.04 : 0.048, isFemale ? 0.032 : 0.038, 0.25, 16),
      isShortSleeve ? skinMat : topMat
    )
    forearm.position.set(0, -0.37, 0.02)
    forearm.rotation.x = -0.08
    forearm.castShadow = true
    armGroup.add(forearm)

    // Mão
    const hand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.036 : 0.043, 14, 14), skinMat)
    hand.scale.set(0.85, 1.15, 0.65)
    hand.position.set(0, -0.52, 0.035)
    hand.castShadow = true
    armGroup.add(hand)
  }

  // ========================
  // 4. PESCOÇO, CABEÇA, ROSTO, CABELO, BARBA & ÓCULOS
  // ========================
  const headGroup = new THREE.Group()
  headGroup.name = 'headGroup'
  headGroup.position.set(0, headY - 1.0, 0)
  upperBody.add(headGroup)

  // Pescoço
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.048 : 0.058, isFemale ? 0.056 : 0.068, 0.13, 18),
    skinMat
  )
  neck.position.set(0, -0.15, 0)
  headGroup.add(neck)

  // Cabeça esculpida
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 28, 24), skinMat)
  head.scale.set(isFemale ? 0.91 : 0.96, 1.12, isFemale ? 0.96 : 1.0)
  head.castShadow = true
  headGroup.add(head)

  // Orelhas
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 12), skinMat)
    ear.scale.set(0.45, 1.1, 0.75)
    ear.position.set(side * (isFemale ? 0.122 : 0.128), -0.005, -0.005)
    headGroup.add(ear)
  }

  // Olhos (esclera + íris brilhante)
  const scleraMat = makeMat('f8fafc', 0.15, 0.05)
  const pupilMat = makeMat('111827', 0.1, 0.2)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.017, 14, 14), scleraMat)
    eye.position.set(side * 0.044, 0.018, 0.116)
    headGroup.add(eye)

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.01, 12, 12), pupilMat)
    iris.position.set(side * 0.044, 0.018, 0.129)
    headGroup.add(iris)

    // Sobrancelha
    const brow = new THREE.Mesh(
      new THREE.BoxGeometry(isFemale ? 0.042 : 0.048, isFemale ? 0.009 : 0.013, 0.014),
      hairMat
    )
    brow.position.set(side * 0.045, 0.048, 0.122)
    brow.rotation.z = side * (isFemale ? -0.08 : -0.05)
    headGroup.add(brow)
  }

  // Nariz
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 12), skinMat)
  nose.rotation.x = Math.PI / 4
  nose.position.set(0, -0.006, 0.132)
  headGroup.add(nose)

  // Boca / Lábios
  const mouthMat = isFemale ? makeMat('b85d68', 0.35, 0.05) : makeMat('8c5446', 0.6, 0.02)
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.036, 6, 10), mouthMat)
  mouth.rotation.z = Math.PI / 2
  mouth.position.set(0, -0.056, 0.121)
  headGroup.add(mouth)

  // Óculos (Grau ou Escuros)
  if (glassesOpt.meshType !== 'none') {
    const lensMat =
      glassesOpt.meshType === 'sunglasses'
        ? new THREE.MeshPhysicalMaterial({
            color: 0x090d16,
            roughness: 0.08,
            metalness: 0.75,
            clearcoat: 1.0,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xdbeafe,
            roughness: 0.05,
            metalness: 0.1,
            transparent: true,
            opacity: 0.32,
          })

    for (const side of [-1, 1]) {
      const frameRing = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0045, 10, 22), darkMetalMat)
      frameRing.position.set(side * 0.045, 0.018, 0.138)
      headGroup.add(frameRing)

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.027, 20), lensMat)
      lens.position.set(side * 0.045, 0.018, 0.138)
      headGroup.add(lens)

      // Haste lateral
      const temple = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.13), darkMetalMat)
      temple.position.set(side * 0.085, 0.022, 0.072)
      headGroup.add(temple)
    }

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.005, 0.006), darkMetalMat)
    bridge.position.set(0, 0.022, 0.138)
    headGroup.add(bridge)
  }

  // Barba / Bigode (EXCLUSIVO Masculino)
  if (!isFemale && beardOpt.meshType !== 'none') {
    if (beardOpt.meshType === 'full' || beardOpt.meshType === 'short') {
      const jawBeard = new THREE.Mesh(
        new THREE.SphereGeometry(0.132, 24, 18, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.45),
        hairMat
      )
      jawBeard.scale.set(0.98, beardOpt.meshType === 'full' ? 1.18 : 1.08, 1.03)
      jawBeard.position.set(0, -0.01, 0.005)
      headGroup.add(jawBeard)
    }
    if (beardOpt.meshType === 'stubble') {
      const stubble = new THREE.Mesh(
        new THREE.SphereGeometry(0.131, 20, 14, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.36),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(`#${hairHex}`),
          transparent: true,
          opacity: 0.42,
          roughness: 0.9,
        })
      )
      stubble.scale.set(0.97, 1.12, 1.01)
      headGroup.add(stubble)
    }
    if (beardOpt.meshType === 'goatee') {
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 14), hairMat)
      chin.scale.set(1.1, 1.25, 0.7)
      chin.position.set(0, -0.095, 0.095)
      headGroup.add(chin)
    }
    if (beardOpt.meshType === 'mustache' || beardOpt.meshType === 'full' || beardOpt.meshType === 'goatee') {
      const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.042, 6, 10), hairMat)
      stache.rotation.z = Math.PI / 2
      stache.position.set(0, -0.038, 0.128)
      headGroup.add(stache)
    }
  }

  // Cabelo 3D (esculpido por estilo e gênero)
  if (hairOpt.meshType !== 'bald') {
    const capArc = hairOpt.meshType === 'receding' ? Math.PI * 0.42 : Math.PI * 0.56
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.141, 26, 20, 0, Math.PI * 2, 0, capArc),
      hairMat
    )
    hairCap.scale.set(isFemale ? 0.95 : 0.99, 1.12, 1.02)
    hairCap.position.set(0, hairOpt.meshType === 'receding' ? 0.018 : 0.01, -0.008)
    hairCap.castShadow = true
    headGroup.add(hairCap)

    if (hairOpt.meshType === 'short' || hairOpt.meshType === 'slick' || hairOpt.meshType === 'pixie') {
      const topVolume = new THREE.Mesh(new THREE.SphereGeometry(0.105, 18, 14), hairMat)
      topVolume.scale.set(1.05, 0.45, 1.15)
      topVolume.position.set(0, 0.128, hairOpt.meshType === 'slick' ? -0.01 : 0.02)
      headGroup.add(topVolume)
    }

    if (hairOpt.meshType === 'curly') {
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.046, 12, 12), hairMat)
        puff.position.set(
          Math.cos(ang) * 0.095,
          0.095 + (i % 2) * 0.035,
          Math.sin(ang) * 0.09 - 0.01
        )
        headGroup.add(puff)
      }
    }

    if (hairOpt.meshType === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 16), hairMat)
      bun.position.set(0, 0.135, -0.105)
      bun.castShadow = true
      headGroup.add(bun)
    }

    if (hairOpt.meshType === 'ponytail') {
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.22, 8, 14), hairMat)
      tail.position.set(0, -0.01, -0.155)
      tail.rotation.x = 0.22
      tail.castShadow = true
      headGroup.add(tail)
    }

    if (hairOpt.meshType === 'bob' || hairOpt.meshType === 'long' || hairOpt.meshType === 'wavy' || hairOpt.meshType === 'medium') {
      const len =
        hairOpt.meshType === 'long'
          ? 0.36
          : hairOpt.meshType === 'wavy'
          ? 0.28
          : hairOpt.meshType === 'bob'
          ? 0.18
          : 0.14
      // Cortina traseira
      const backHair = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, hairOpt.meshType === 'wavy' ? 0.165 : 0.142, len, 22, 1, false, Math.PI * 0.65, Math.PI * 1.7),
        hairMat
      )
      backHair.position.set(0, 0.04 - len / 2, -0.025)
      backHair.castShadow = true
      headGroup.add(backHair)

      // Mechas laterais emoldurando o rosto
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, len * 0.72, 6, 12), hairMat)
        lock.position.set(side * 0.118, 0.01 - len * 0.32, 0.025)
        lock.castShadow = true
        headGroup.add(lock)
      }
    }
  }

  // Referência da posição do ombro para câmera
  root.userData = { shoulderY, headY }
  return root
}

export function ManagerStage3D({ config, age, managerName, nationality }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null)
  const [cameraMode, setCameraMode] = useState<'full' | 'face'>('full')
  const [autoRotate, setAutoRotate] = useState(true)
  const [webglError, setWebglError] = useState(false)

  const cameraModeRef = useRef(cameraMode)
  const autoRotateRef = useRef(autoRotate)
  cameraModeRef.current = cameraMode
  autoRotateRef.current = autoRotate

  // Refs do Three.js para atualizar o modelo sem recriar o WebGLRenderer
  const sceneRef = useRef<THREE.Scene | null>(null)
  const characterHolderRef = useRef<THREE.Group | null>(null)
  const rimLightRef = useRef<THREE.PointLight | null>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null)

  const frameObj = LICENSE_FRAMES.find((f) => f.id === config.frame) || LICENSE_FRAMES[0]
  const ageProfile = getAgeVisualProfile(age)

  // Inicialização única do WebGLRenderer + Cena + Loop 60fps
  useEffect(() => {
    const container = mountRef.current
    if (!container) return

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
    } catch {
      setWebglError(true)
      return
    }

    const width = container.clientWidth || 320
    const height = container.clientHeight || 460
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30)
    camera.position.set(0, 1.12, 3.55)
    camera.lookAt(0, 0.94, 0)

    // Iluminação 3-Point de Estúdio
    const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 0.95)
    scene.add(hemi)

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.85)
    keyLight.position.set(2.4, 3.8, 2.8)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.bias = -0.0005
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75)
    fillLight.position.set(-2.6, 2.0, 1.8)
    scene.add(fillLight)

    const rimLight = new THREE.PointLight(0x10b981, 3.2, 8)
    rimLight.position.set(-1.3, 2.1, -2.0)
    scene.add(rimLight)
    rimLightRef.current = rimLight

    // Pedestal Giratório de Estúdio
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.76, 0.08, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c1322, roughness: 0.35, metalness: 0.7 })
    )
    pedestal.position.y = -0.04
    pedestal.receiveShadow = true
    scene.add(pedestal)

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x10b981 })
    ringMatRef.current = ringMat
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.012, 12, 64), ringMat)
    glowRing.rotation.x = Math.PI / 2
    glowRing.position.y = 0.002
    scene.add(glowRing)

    const holder = new THREE.Group()
    scene.add(holder)
    characterHolderRef.current = holder

    // Controle de Rotação 360° (Mouse + Touch com inércia suave)
    let isDragging = false
    let lastX = 0
    let targetRotY = -0.18
    let currentRotY = -0.18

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
      const w = container.clientWidth || 320
      const h = container.clientHeight || 460
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
    }
    const ro = new ResizeObserver(handleResize)
    ro.observe(container)

    let rafId = 0
    const clock = new THREE.Clock()
    const targetLook = new THREE.Vector3(0, 0.94, 0)
    const currentLook = new THREE.Vector3(0, 0.94, 0)

    const animate = () => {
      rafId = requestAnimationFrame(animate)
      const t = clock.getElapsedTime()

      if (autoRotateRef.current && !isDragging) {
        targetRotY += 0.0045
      }
      currentRotY += (targetRotY - currentRotY) * 0.1
      holder.rotation.y = currentRotY

      // Animação idle viva (respiração + leve movimento da cabeça)
      const upper = holder.getObjectByName('upperBody')
      if (upper) {
        upper.position.y = 1.0 + Math.sin(t * 2.1) * 0.006
      }
      const head = holder.getObjectByName('headGroup')
      if (head) {
        head.rotation.y = Math.sin(t * 0.9) * 0.06
      }

      // Transição suave entre Corpo Inteiro e Zoom no Rosto
      const desiredCamPos =
        cameraModeRef.current === 'face'
          ? new THREE.Vector3(0, 1.56, 1.38)
          : new THREE.Vector3(0, 1.12, 3.55)
      targetLook.set(0, cameraModeRef.current === 'face' ? 1.52 : 0.94, 0)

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

  // Reconstrói o personagem 3D instantaneamente ao mudar gênero, idade, rosto ou vestimenta
  useEffect(() => {
    const holder = characterHolderRef.current
    if (!holder) return
    while (holder.children.length > 0) {
      holder.remove(holder.children[0])
    }
    const mesh = buildManagerMesh(config, age)
    holder.add(mesh)

    const accentColor = new THREE.Color(frameObj.swatch)
    if (rimLightRef.current) rimLightRef.current.color.copy(accentColor)
    if (ringMatRef.current) ringMatRef.current.color.copy(accentColor)
  }, [config, age, frameObj.swatch])

  if (webglError) {
    return (
      <div className="h-[460px] rounded-2xl border border-border bg-[#070B14] flex items-center justify-center p-6 text-center text-xs text-muted-foreground">
        Seu navegador não suporta WebGL 3D. Você pode continuar criando ou importar sua própria foto.
      </div>
    )
  }

  return (
    <div className="relative flex flex-col rounded-2xl border-2 border-border/80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.16),_#070B14_65%)] overflow-hidden shadow-2xl select-none">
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
            <RotateCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '6s' }} />
          </button>
        </div>
      </div>

      {/* Canvas 3D Full-Body */}
      <div ref={mountRef} className="w-full h-[450px] lg:h-[510px] touch-none" />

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
