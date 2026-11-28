/* Flower engine — see README.md. Loaded by index.html (standalone) and by
   calendar.html (library mode, one import per plant). */
import * as THREE from 'three';
import anime from 'animejs';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass }     from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HandLandmarker, FilesetResolver } from
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

/* =========================================================================
   TWEAKABLE PARAMETERS — everything you'd want to touch lives here.
   ========================================================================= */
const PARAMS = {

  plant: {
    seed: 7,                  // change for a different plant shape
    generations: 4,           // how many branch levels the plant has
    trunkLength: 1.9,         // world units
    lengthDecay: 0.72,        // each child branch is this fraction of its parent
    childrenMin: 2,           // branches per split
    childrenMax: 2,
    spreadDeg: 46,            // how far child branches fan out from parent dir
    curveJitter: 0.2,         // organic wobble along each branch
    segmentsPerBranch: 10,    // line smoothness
    stemColor: 0x2f9153,      // stalk green
    stemRadius: 0.022,        // trunk thickness (children taper down)
    stemTaperPerGen: 0.8,     // each generation's stems are this much thinner
    trunkSplits: null,        // stalks leaving the trunk (null = one per flower)
    lengthJitter: 0,          // ± fraction on each child's length (staggers heights)
    stemSides: 6,             // radial segments of the stem tubes (rounder = more)
    gravity: 0,               // outer branches bend down under their weight (vines)
  },

  flowers: {
    scale: 1.55,              // overall flower-head size multiplier
    maxFlowers: 3,            // total flowers on the plant, spread apart
    floretsPerHead: 3,        // 3 florets per group, pointing away from each
                              // other (120° apart) when bloomed
    floretPedicel: 0.2,       // pedicel: pushes each floret's BASE away from
                              // the head center so the flowers are separated
    floretSpreadDeg: 58,      // pedicels stay fanned at this angle ALWAYS —
                              // the flowers open/close on top of them
    pedicelRadius: 0.0073,    // pedicel thickness — matches the final stalk
                              // width (stemRadius × taper³ ÷ flowers.scale)
    pedicelColor: 0x2c8f4e,   // pedicel green
    stemAlignUpBias: 0.8,     // head axis = stalk direction blended toward
                              // vertical (0 = exactly along the stalk)
    faceJitterDeg: 8,         // small branch-tip jitter
    // 0 = all flowers bloom together (synchronous, tracks your hand 1:1);
    // raise toward 1 for a one-at-a-time cascade
    bloomStagger: 0,
    stayBud: 0,               // this many heads stay closed buds (only swell a
                              // little) while the others open — lily stems
    floretLayout: 'ring',     // 'ring' = florets fanned in a circle (umbel);
                              // 'dome' = packed over a sphere cap (truss, mophead);
                              // 'spike' = climbing a vertical axis (hollyhock, gladiolus)
    floretDomeDeg: 75,        // dome only: how far the cap reaches from the axis
    spikeLength: 1,           // spike only: length of the flowering axis
    spikeTaper: 1,            // spike only: floret size + pedicel at the top (x)
    spikeArch: 0,             // spike only: degrees the spike bends over along
                              // its length, sideways to the camera (orchid)
    spikeBloomLag: 0,         // spike only: florets open bottom-up; the top one
                              // lags this much bloom behind the lowest (hollyhock)
    spikeOneSidedDeg: null,   // spike only: florets alternate +/- this angle on
                              // the camera side (gladiolus); null = spiral round
    budScale: 1,              // head size in the bud, swelling to 1 as it opens
    budFaceDir: null,         // [x,y,z] = bud points here, turning to faceDir as
                              // it opens (sunflower bud faces the sky)
    faceDirBlend: 0,          // mix each head's own stalk direction into faceDir,
                              // so heads face roughly the same way but not identically
    budColors: null,          // petal colour overrides for the stayBud heads
                              // (lily buds are cream-green, not flower-pink)
    faceDir: null,            // [x,y,z] = point every head this way (sunflower
                              // faces the viewer); null = follow the stalk
  },

  petals: {
    count: 6,                 // per floret — Lycoris has 6 tepals
    whorls: 1,                // rings of petals; each ring is offset half a petal
    spiral: false,            // true = golden-angle spiral (roses, dahlias, lotus)
    length: 0.52,             // long full ribbons
    maxWidth: 0.095,
    widthPeak: 0.5,           // where along the blade it is widest (0..1)
    widthExponent: 0.85,      // < 1 = fuller blade, > 1 = slimmer
    tipRound: 0,              // 0 = pointed tip, 1 = round tip
    tipStretch: 1.08,         // > 1 = the width closes a bit before the tip
    cup: 0.126,               // edges dip inward (× half width) — boat/bowl shape
    ringRadius: 0,            // petal bases sit on a ring this wide (sunflower disk)
    // spiral/multi-whorl flowers: inner petals are smaller, more upright and
    // stay curled in (depth 0 = outermost, 1 = innermost)
    innerShrink: 0,           // length lost at the innermost petal
    innerWidthShrink: 0,
    innerTiltDrop: 0,         // fraction of the open tilt the innermost petal loses
    innerCurl: null,          // innermost petals never open past this recurve (deg)
    baseOffset: 0.008,        // petals meet at the flower's throat (no gap)
    curlExponent: 2.6,        // curl concentrated toward the TIP: straight base, C-curled end
    lengthSegments: 18,
    widthSegments: 9,
    edgeRippleAmp: 0.016,     // wavy Lycoris petal edges
    edgeRippleFreq: 4.0,
    fringe: 0,                // toothed tip depth (carnation); 0 = smooth
    fringeTeeth: 6,           // teeth across the tip
    heartLobe: 0,             // > 0 = heart-shaped base: two rounded lobes reach
                              // back past the attachment, notch in the middle
    // layered colour: throat -> body -> tip, plus midrib, darker edges,
    // veins and mottle (see CLAUDE.md "Colour")
    color: 0xd8102a,          // crimson body
    throatColor: 0xf23861,    // brighter pink-red at the base
    throatLength: 0.22,       // fraction of the blade the throat colour covers
    tipColor: 0x8c0622,       // darker crimson tips
    tipAmount: 1,
    ribColor: 0xe0305a,       // soft midrib highlight
    ribStrength: 0.6,
    edgeDarken: 0.25,
    veinStrength: 0.1,
    veinCount: 3,             // lengthwise vein stripes across the blade
    mottle: 0.06,
    spotDensity: 0,           // freckles: fraction of vertices in spotRange that
    spotColor: 0x9a1840,      // take spotColor (oriental lily papillae)
    spotRange: [0.1, 0.5],    // along the blade, base -> tip
    emissive: 0x550000,
    growStart: null,          // [from, to] bloom range in which petals GROW out
                              // from nothing to full length (null = always full)
    zygo: null,               // per-petal [{ az, len, wid }] for flowers that aren't
                              // radially symmetric (orchid: sepals, wing petals, lip);
                              // az in degrees, len/wid scale that petal
    openOutsideIn: 0,         // 0..1: how much the lag follows depth (outer
                              // petals open first, the centre last — dahlia)
    openLag: 0,               // each petal opens/grows up to this much later
                              // than the first (0 = all in sync)
    roughness: 0.55,          // lower = glossier (waxy anthurium spathe)
    selfGlow: 0,              // extra emissive = the vertex colour × this, so
                              // pale petals glow in their own layered colours
  },

  leaves: null,               // optional peltate pads on their own stalks (lotus)

  stemLeaves: null,           // optional compound leaves alternating up the stems
                              // (jasmine, anemone): petiole -> 3 stalks -> 3 leaflets;
                              // leaflet shape = petal-shape overrides

  headLeaves: null,           // optional rosette of leaves right under each head
                              // (rhododendron): petal-shape overrides + count,
                              // tiltDeg (from the head axis), recurve (droop)

  bracts: null,               // optional green ring wrapping the bud (sunflower
                              // phyllaries): petal-shape overrides + budTilt,
                              // budRecurve, openTilt, openRecurve, openBy (bloom
                              // value where they're fully peeled back)

  center: null,               // flower centre: null, or { type: 'disk' } (seed
                              // disk, Fibonacci-packed) / { type: 'pod' } (lotus) /
                              // { type: 'cup' } (daffodil corona); growWithBloom
                              // = it swells open with the bloom

  stamens: {
    // the crown: one dome of filaments per flower head, radiating in ALL
    // directions around the petal pom (sideways filaments go sideways, top
    // ones up) — each drifts gently outward then hooks UP at the tip
    count: 18,                // filaments per flower head (6 per floret)
    lengthRatio: 1.3,         // filament length — just beyond the petal tips
    rootSink: 0.03,           // how deep the filament base sinks into the corolla
    rootRadius: 0,            // filaments rise from a ring this wide (lotus pod)
    polarMinDeg: 18,          // tightest cone angle off the floret's axis
    polarMaxDeg: 60,          // widest fan angle off the floret's axis
    outwardDeg: 75,           // declinate sag: bow wide/down through the middle
    hookDeg: 115,             // then the outer half sweeps back UP past the tip
    hookSharpness: 3.4,       // lower = upsweep spans the outer half, not just the tip
    lengthVariation: 0.15,    // subtle per-stamen length differences
    radius: 0.005,            // filament thickness
    color: 0xff2233,
    antherColor: 0xffb060,    // golden anthers (elongated, tangent-aligned)
    antherSize: 0.009,
  },

  /* ---- THE BLOOM CHOREOGRAPHY ----------------------------------------
     Key poses for the staged animation, matching the 18-frame reference.
     The anime.js timeline below scrubs through these as bloom goes 0 -> 1.
     Angles in degrees. floretTilt = whole floret away from vertical,
     petalTilt = petal away from the floret axis, recurve = backward curl
     of the petal spine (negative = curled inward, bud-like).           */
  /* The pedicels stay spread (flowers.floretSpreadDeg) — only the FLOWER
     opens and closes at the end of each pedicel.
     petalSpin = the corolla ROTATES as it opens.                          */
  bloomPoses: {
    bud:    { petalTilt: 3,  recurve: -8,  petalSpin: 0,  stamen: 0    }, // closed buds atop the pedicels
    lift:   { petalTilt: 14, recurve: 10,  petalSpin: 14, stamen: 0    }, // petals begin to separate
    arch:   { petalTilt: 55, recurve: 70,  petalSpin: 32, stamen: 0    }, // rotates open, petals arch
    full:   { petalTilt: 62, recurve: 112, petalSpin: 46, stamen: 1    }, // gentle down-curled tips + crown
    settle: { petalTilt: 58, recurve: 102, petalSpin: 42, stamen: 0.96 }, // relax
  },

  interaction: {
    // the pinch is measured RELATIVE TO YOUR HAND SIZE (thumb-index gap
    // divided by wrist-to-knuckle length), so it responds smoothly no
    // matter how close you are to the camera
    pinchRatioMin: 0.35,      // fingers touching
    pinchRatioMax: 1.5,       // fingers fully spread
    growFullAt: 0.75,         // grow reaches MAX at this pinch value (0..1)
    // near-direct 1:1 tracking — the plant follows your fingers linearly;
    // just enough smoothing to absorb hand-tracking jitter
    smoothingSeconds: 0.09,
    // LEFT hand pinching out = grow, RIGHT hand pinching out = bloom.
    // If your camera setup reports hands backwards, flip this:
    swapHands: false,
  },

  debug: {
    enabled: true,            // start in debug mode (press D to toggle live hands)
    growValue: 1.0,           // held fully grown
    bloomCycleSeconds: 9,     // bud -> bloom -> bud
  },

  glow: {                     // UnrealBloom
    strength: 1.1,
    radius: 0.55,
    threshold: 0.12,
  },

  camera: {
    fov: 45,
    position: [0, 1.35, 7.2],
    lookAt: [0, 1.45, 0],
  },
};

/* =========================================================================
   SPECIES — PARAMS above is the spider lily. Every other flower lists only
   what differs from it; the picked one (?flower=<key>) is merged over PARAMS
   before anything is built. Anatomy notes come from botanical references.
   ========================================================================= */
const SPECIES = {
  spiderlily: { label: 'Spider lily', params: {} },

  // Nelumbo nucifera: solitary flowers high on long stalks, 20–30 spirally
  // arranged bowl-shaped petals (white base, pink tips), 200–300 yellow
  // stamens ringing a flat-topped, upside-down-cone receptacle with carpels
  lotus: { label: 'Sacred lotus', params: {
    plant: { seed: 11, generations: 2, trunkLength: 0.35, lengthDecay: 7.5,
             lengthJitter: 0.16,            // heads stand at clearly different heights
             spreadDeg: 30, curveJitter: 0.04, stemColor: 0x5f8f4a,
             stemRadius: 0.03, stemTaperPerGen: 0.85 },
    flowers: { scale: 1.9, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, stemAlignUpBias: 3 },
    petals: { count: 26, spiral: true, length: 0.42, maxWidth: 0.2,
              widthPeak: 0.6, widthExponent: 0.75, tipRound: 0.5, tipStretch: 1,
              cup: 0.7, curlExponent: 1.6, edgeRippleAmp: 0.004, edgeRippleFreq: 2,
              ringRadius: 0.07, innerShrink: 0.28, innerWidthShrink: 0.18,
              innerTiltDrop: 0.42, innerCurl: 4,
              // white-cream base -> blush body -> magenta tips, with the fine
              // parallel veins that run the length of a lotus petal
              color: 0xf4a6c4, throatColor: 0xfff4e2, throatLength: 0.5,
              tipColor: 0xd61f6e, tipAmount: 1, ribColor: 0xffd9e6, ribStrength: 0.35,
              edgeDarken: 0.12, veinStrength: 0.16, veinCount: 11, mottle: 0.04,
              emissive: 0x2a0618, selfGlow: 0.24 },
    // flat-topped receptacle: seeds sunk in the top, each with a yellow stigma
    center: { type: 'pod', radiusTop: 0.08, radiusBottom: 0.042, height: 0.075,
              color: 0xc9d23a, emissive: 0x2c3008, seedCount: 21,
              seedColor: 0x6f8a22, stigmaColor: 0xfff07a },
    // 200+ in life: a dense golden fringe circling the pod, curling up
    stamens: { count: 180, lengthRatio: 0.32, rootRadius: 0.07, rootSink: 0.005,
               polarMinDeg: 30, polarMaxDeg: 72, outwardDeg: 12, hookDeg: 45,
               hookSharpness: 2.2, lengthVariation: 0.3, radius: 0.0018,
               color: 0xffc02e, antherColor: 0xfff6c8, antherSize: 0.0065 },
    // round peltate leaves held above the water on their own stalks:
    // shallow funnel, wavy rim, pale veins radiating from the centre
    leaves: { count: 3, radius: 0.55, distance: 0.95, heightMin: 1.0, heightMax: 2.1,
              tiltDeg: 12, funnel: 0.22, rimWave: 0.05, rimWaves: 9, veinCount: 22,
              stalkRadius: 0.018, color: 0x2f6e34, centerColor: 0xb8c95a,
              rimColor: 0x1d4a26, veinColor: 0x7fb85a, emissive: 0x04140a },
    bloomPoses: {
      bud:    { petalTilt: 4,  recurve: -18, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 14, recurve: -14, petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 42, recurve: -10, petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 66, recurve: -16, petalSpin: 10, stamen: 1 },
      settle: { petalTilt: 63, recurve: -14, petalSpin: 10, stamen: 0.96 },
    },
    glow: { strength: 0.85, radius: 0.55, threshold: 0.28 },
    // looking down into the bowls, so the pod and stamen ring read
    camera: { position: [0, 4.3, 5.4], lookAt: [0, 0.9, 0] },
  } },

  // white hybrid tea rose: very double (34–60 petals) in a tight spiral;
  // cupped, the outer petal edges roll back as it opens, the centre stays
  // a closed bud-like spiral; stamens hidden
  rose: { label: 'White rose', params: {
    plant: { seed: 6, generations: 3, trunkLength: 1.5, lengthDecay: 0.75,
             lengthJitter: 0.18,            // stagger the three heads in height
             spreadDeg: 38, curveJitter: 0.12, stemColor: 0x3d6b35, stemRadius: 0.02 },
    flowers: { scale: 3.0, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, stemAlignUpBias: 1.5 },
    petals: { count: 52, spiral: true, length: 0.2, maxWidth: 0.22,
              widthPeak: 0.68, widthExponent: 0.7, tipRound: 0.85, tipStretch: 1,
              cup: 0.9, curlExponent: 2.2, edgeRippleAmp: 0.004, edgeRippleFreq: 1.5,
              ringRadius: 0.02, innerShrink: 0.45, innerWidthShrink: 0.35,
              innerTiltDrop: 0.9, innerCurl: -45,
              // ivory with a cool green-cream heart and a faint champagne blush
              // on the rolled edges — darker edges separate the layered petals
              color: 0xfff6ea, throatColor: 0xeef3c4, throatLength: 0.35,
              tipColor: 0xf6d2c4, tipAmount: 0.55, ribColor: 0xffffff, ribStrength: 0.2,
              edgeDarken: 0.28, veinStrength: 0.06, veinCount: 7, mottle: 0.04,
              emissive: 0x1c1712, selfGlow: 0.2 },
    stamens: { count: 0 },
    bloomPoses: {
      bud:    { petalTilt: 6,  recurve: -35, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 14, recurve: -25, petalSpin: 8,  stamen: 0 },
      arch:   { petalTilt: 32, recurve: -5,  petalSpin: 15, stamen: 0 },
      full:   { petalTilt: 58, recurve: 35,  petalSpin: 20, stamen: 0 },
      settle: { petalTilt: 55, recurve: 30,  petalSpin: 18, stamen: 0 },
    },
    glow: { strength: 0.4, radius: 0.5, threshold: 0.42 },
    camera: { position: [0, 3.2, 5.6], lookAt: [0, 1.1, 0] },
  } },

  // Helianthus annuus: one huge head facing the viewer; sterile yellow ray
  // florets around a disk of tubular florets packed at the golden angle
  // (137.5°, 34/55 spirals), pollen-yellow on the outer ring
  sunflower: { label: 'Sunflower', params: {
    plant: { seed: 3, generations: 1, trunkLength: 2.8, curveJitter: 0.06,
             stemColor: 0x4e7d2e, stemRadius: 0.04 },
    flowers: { scale: 1.7, maxFlowers: 1, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.35, 1],
               budScale: 0.5,                   // small green bud swells to full head
               budFaceDir: [0, 1, 0.12] },      // bud faces the sky, nods to the viewer
    petals: { count: 34, whorls: 2, length: 0.34, maxWidth: 0.085,
              widthPeak: 0.42, widthExponent: 0.85, tipRound: 0.15, tipStretch: 1.02,
              cup: 0.35, curlExponent: 2, edgeRippleAmp: 0.006, edgeRippleFreq: 2,
              ringRadius: 0.3, innerShrink: 0.12, innerTiltDrop: 0.06, innerCurl: -10,
              color: 0xf7b815, throatColor: 0xe08a00, throatLength: 0.25,
              tipColor: 0xffd23f, tipAmount: 0.6, ribColor: 0xffc933, ribStrength: 0.25,
              edgeDarken: 0.12, veinStrength: 0.18, mottle: 0.05, emissive: 0x2a1600,
              // rays push out from between the bracts and lengthen, each on its
              // own clock, so they unfurl one by one instead of all at once
              growStart: [0.12, 0.62], openLag: 0.28, selfGlow: 0.12 },
    // phyllaries: pointed green bracts that wrap the bud and peel back
    bracts: { count: 28, length: 0.22, maxWidth: 0.095, widthPeak: 0.3,
              widthExponent: 0.9, tipRound: 0, tipStretch: 1, cup: 0.4,
              curlExponent: 1.8, edgeRippleAmp: 0.002, ringRadius: 0.31,
              color: 0x3e7a2c, throatColor: 0x2b5a20, throatLength: 0.3,
              tipColor: 0x6f9e3c, tipAmount: 0.7, ribColor: 0x5b9440, ribStrength: 0.4,
              edgeDarken: 0.2, veinStrength: 0.08, veinCount: 3, mottle: 0.06,
              emissive: 0x071405,
              budTilt: -12, budRecurve: -110, openTilt: 104, openRecurve: 20, openBy: 0.42 },
    center: { type: 'disk', radius: 0.3, count: 1100, dome: 0.035,
              innerColor: 0x5a3d12, color: 0x2b1a0b, outerColor: 0xc98510,
              outerFraction: 0.14 },
    stamens: { count: 0 },
    bloomPoses: {
      bud:    { petalTilt: -15, recurve: -60, petalSpin: 0, stamen: 0 }, // folded over the disk
      lift:   { petalTilt: 10, recurve: -40, petalSpin: 2,  stamen: 0 }, // rays stand up
      arch:   { petalTilt: 58, recurve: -12, petalSpin: 4,  stamen: 0 }, // fall outward
      full:   { petalTilt: 86, recurve: 10,  petalSpin: 5,  stamen: 0 },
      settle: { petalTilt: 83, recurve: 6,   petalSpin: 5,  stamen: 0 },
    },
    glow: { strength: 0.8, threshold: 0.3 },
  } },

  // Hippeastrum: an umbel of 2–6 big funnel flowers on one hollow scape;
  // 6 tepals in two rings of 3, green throat star, stamens curve down then up
  amaryllis: { label: 'Amaryllis', params: {
    plant: { seed: 9, generations: 1, trunkLength: 2.4, curveJitter: 0.03,
             stemColor: 0x4f8a3c, stemRadius: 0.035 },
    flowers: { scale: 1.7, maxFlowers: 1, floretsPerHead: 4, floretPedicel: 0.16,
               floretSpreadDeg: 78, pedicelRadius: 0.008, stemAlignUpBias: 4 },
    petals: { count: 6, whorls: 2, length: 0.44, maxWidth: 0.2,
              widthPeak: 0.5, widthExponent: 0.8, tipRound: 0.2, tipStretch: 1,
              cup: 0.35, curlExponent: 2.4, edgeRippleAmp: 0.006, edgeRippleFreq: 1.5,
              innerShrink: 0.05, innerWidthShrink: 0.12, innerTiltDrop: 0.08,
              color: 0xc8102e, throatColor: 0x4f7a2a, throatLength: 0.16,
              tipColor: 0xa80c24, tipAmount: 0.5, ribColor: 0xf2f2f2, ribStrength: 0.15,
              edgeDarken: 0.25, veinStrength: 0.12, mottle: 0.05, emissive: 0x3a0006 },
    stamens: { count: 24, lengthRatio: 0.95, polarMinDeg: 6, polarMaxDeg: 18,
               outwardDeg: 40, hookDeg: 70, hookSharpness: 2.6, radius: 0.0045,
               color: 0xf1d3cf, antherColor: 0xf3e3a6, antherSize: 0.01 },
    bloomPoses: {
      bud:    { petalTilt: 3,  recurve: -6, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 10, recurve: 0,  petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 30, recurve: 12, petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 40, recurve: 26, petalSpin: 10, stamen: 1 },
      settle: { petalTilt: 38, recurve: 23, petalSpin: 10, stamen: 0.96 },
    },
  } },

  // ball dahlia: ~120 uniform ray florets in a spiral, involute (edges
  // rolled up into tubes), the outer ones reflexing back toward the stem
  dahlia: { label: 'Dahlia', params: {
    plant: { seed: 22, generations: 3, trunkLength: 1.6, lengthDecay: 0.72,
             lengthJitter: 0.2, spreadDeg: 44, stemColor: 0x3f6e33, stemRadius: 0.022 },
    flowers: { scale: 2.2, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, stemAlignUpBias: 0.6,
               budScale: 0.5 },                 // round green bud swells open
    // decorative dahlia: ~150 cupped, quill-like ray florets in a tight
    // spiral; outer ones open first and reflex, the centre stays a closed bud
    petals: { count: 150, spiral: true, length: 0.2, maxWidth: 0.09,
              widthPeak: 0.62, widthExponent: 0.8, tipRound: 0.7, tipStretch: 1,
              cup: 1.6, curlExponent: 1.5, edgeRippleAmp: 0, ringRadius: 0.03,
              innerShrink: 0.6, innerWidthShrink: 0.4, innerTiltDrop: 1, innerCurl: -40,
              lengthSegments: 12, widthSegments: 7,
              // deep magenta heart, lighter rose-pink tips, pale glowing throat
              color: 0xc8146a, throatColor: 0xffe2b0, throatLength: 0.22,
              tipColor: 0xff6fae, tipAmount: 0.75, ribColor: 0xff4f93, ribStrength: 0.3,
              edgeDarken: 0.3, veinStrength: 0.08, veinCount: 4, mottle: 0.05,
              emissive: 0x3a0420, selfGlow: 0.3,
              growStart: [0.08, 0.6], openLag: 0.35, openOutsideIn: 0.8 },
    // involucre: green bracts cupping the bud, reflexing down onto the stalk
    bracts: { count: 10, length: 0.085, maxWidth: 0.075, widthPeak: 0.45,
              widthExponent: 0.8, tipRound: 0.6, tipStretch: 1, cup: 0.6,
              curlExponent: 1.6, edgeRippleAmp: 0, ringRadius: 0.035,
              color: 0x3f7a2e, throatColor: 0x2c5a20, throatLength: 0.3,
              tipColor: 0x5f9440, tipAmount: 0.6, ribColor: 0x5b9440, ribStrength: 0.3,
              edgeDarken: 0.2, veinStrength: 0.06, veinCount: 3, mottle: 0.06,
              emissive: 0x061204,
              budTilt: 4, budRecurve: -120, openTilt: 150, openRecurve: 10, openBy: 0.4 },
    center: { type: 'disk', radius: 0.025, count: 30, dome: 0.01,
              innerColor: 0xd9b23a, color: 0xc9961c, outerColor: 0xc9961c,
              outerFraction: 0 },
    stamens: { count: 0 },
    bloomPoses: {
      bud:    { petalTilt: 2,   recurve: -40, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 22,  recurve: -18, petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 68,  recurve: 0,   petalSpin: 12, stamen: 0 },
      full:   { petalTilt: 104, recurve: 18,  petalSpin: 18, stamen: 0 },
      settle: { petalTilt: 100, recurve: 15,  petalSpin: 17, stamen: 0 },
    },
    glow: { strength: 0.95, radius: 0.55, threshold: 0.22 },
    // from above, so the domes read as layered spirals, not umbrellas
    camera: { position: [0, 3.4, 5.8], lookAt: [0, 1.2, 0] },
  } },

  // rhododendron: a domed truss of ~12 funnel flowers, each with 5 fused
  // lobes and 10 long upcurving stamens with dark anthers; woody stems
  rhododendron: { label: 'Rhododendron', params: {
    // woody shrub: a thick, gnarled dark-bark trunk that forks low into
    // several crooked limbs, each tipped by a truss in a leaf rosette
    plant: { seed: 4, generations: 4, trunkLength: 1.3, lengthDecay: 0.78,
             childrenMin: 2, childrenMax: 3, trunkSplits: 3, lengthJitter: 0.22,
             spreadDeg: 34, curveJitter: 0.32, stemColor: 0x5e4a38, stemRadius: 0.06,
             stemTaperPerGen: 0.74, stemSides: 10, segmentsPerBranch: 14 },
    flowers: { scale: 1.7, maxFlowers: 3, floretsPerHead: 12, floretLayout: 'dome',
               floretDomeDeg: 75, floretPedicel: 0.2, pedicelRadius: 0.006,
               pedicelColor: 0x6c8a3a, stemAlignUpBias: 2 },
    petals: { count: 5, length: 0.2, maxWidth: 0.16,
              widthPeak: 0.68, widthExponent: 0.75, tipRound: 0.8, tipStretch: 1,
              cup: 0.25, curlExponent: 2, edgeRippleAmp: 0.008, edgeRippleFreq: 1.5,
              lengthSegments: 12, widthSegments: 7,
              color: 0xd14f9e, throatColor: 0xf6d5e6, throatLength: 0.35,
              tipColor: 0xc23d8f, tipAmount: 0.3, ribColor: 0xe27ab8, ribStrength: 0.15,
              edgeDarken: 0.1, veinStrength: 0.06, mottle: 0.05, emissive: 0x2a0a1e },
    // leathery evergreen leaves: long ellipses in a drooping rosette under
    // each truss, dark glossy green with a pale midrib
    headLeaves: { count: 9, tiltDeg: 96, recurve: 24, length: 0.4, maxWidth: 0.12,
                  widthPeak: 0.55, widthExponent: 0.7, tipRound: 0.35, tipStretch: 1,
                  cup: 0.3, curlExponent: 1.4, edgeRippleAmp: 0.003, edgeRippleFreq: 1,
                  color: 0x2f7a3a, throatColor: 0x4a8a3a, throatLength: 0.15,
                  tipColor: 0x225c2c, tipAmount: 0.5, ribColor: 0xb5d68a, ribStrength: 0.7,
                  edgeDarken: 0.25, veinStrength: 0.1, veinCount: 5, mottle: 0.05,
                  emissive: 0x0a2010, selfGlow: 0 },
    stamens: { count: 120, lengthRatio: 1.15, polarMinDeg: 4, polarMaxDeg: 22,
               outwardDeg: 25, hookDeg: 55, hookSharpness: 2.5, radius: 0.0025,
               color: 0xf0a8d0, antherColor: 0x5a2c1e, antherSize: 0.006 },
    bloomPoses: {
      bud:    { petalTilt: 4,  recurve: -10, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 16, recurve: 0,   petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 44, recurve: 14,  petalSpin: 10, stamen: 0 },
      full:   { petalTilt: 58, recurve: 30,  petalSpin: 12, stamen: 1 },
      settle: { petalTilt: 56, recurve: 27,  petalSpin: 12, stamen: 0.96 },
    },
    glow: { strength: 0.8, threshold: 0.25 },
  } },

  // Hydrangea macrophylla mophead: a near-spherical ball of sterile florets,
  // each 4 roundish petal-like sepals (~16 mm), blue-lilac with a pale centre
  hydrangea: { label: 'Hydrangea', params: {
    plant: { seed: 8, generations: 3, trunkLength: 1.3, lengthDecay: 0.75,
             spreadDeg: 34, stemColor: 0x4c7a3a, stemRadius: 0.025 },
    flowers: { scale: 1.5, maxFlowers: 3, floretsPerHead: 60, floretLayout: 'dome',
               floretDomeDeg: 110, floretPedicel: 0.3, pedicelRadius: 0.004,
               stemAlignUpBias: 2 },
    petals: { count: 4, length: 0.07, maxWidth: 0.065,
              widthPeak: 0.55, widthExponent: 0.7, tipRound: 0.6, tipStretch: 1,
              cup: 0.15, curlExponent: 2, edgeRippleAmp: 0.002, edgeRippleFreq: 1,
              lengthSegments: 8, widthSegments: 6,
              color: 0x7f93e0, throatColor: 0xd8e6c6, throatLength: 0.25,
              tipColor: 0x9a86d6, tipAmount: 0.5, ribColor: 0xa9b7ee, ribStrength: 0.2,
              edgeDarken: 0.1, veinStrength: 0.08, mottle: 0.06, emissive: 0x0c1030 },
    stamens: { count: 0 },
    bloomPoses: {
      bud:    { petalTilt: 5,  recurve: -20, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 25, recurve: -5,  petalSpin: 8,  stamen: 0 },
      arch:   { petalTilt: 62, recurve: 4,   petalSpin: 14, stamen: 0 },
      full:   { petalTilt: 84, recurve: 10,  petalSpin: 18, stamen: 0 },
      settle: { petalTilt: 80, recurve: 8,   petalSpin: 18, stamen: 0 },
    },
    glow: { strength: 0.7, threshold: 0.3 },
  } },

  // Gypsophila paniculata (baby's breath): a cloud of tiny 3–6 mm white
  // flowers, 5 spreading petals, on a very finely branched airy panicle
  gypsophila: { label: 'Gypsophila', params: {
    plant: { seed: 2, generations: 6, trunkLength: 1.0, lengthDecay: 0.72,
             trunkSplits: 3, childrenMin: 2, childrenMax: 3, spreadDeg: 42,
             curveJitter: 0.18, segmentsPerBranch: 8, stemColor: 0x86a88c,
             stemRadius: 0.016, stemTaperPerGen: 0.72 },
    flowers: { scale: 1.8, maxFlowers: 80, floretsPerHead: 4, floretPedicel: 0.04,
               floretSpreadDeg: 50, pedicelRadius: 0.0018, pedicelColor: 0x86a88c,
               stemAlignUpBias: 0.8 },
    petals: { count: 5, length: 0.035, maxWidth: 0.028,
              widthPeak: 0.6, widthExponent: 0.7, tipRound: 0.7, tipStretch: 1,
              cup: 0.25, curlExponent: 2, edgeRippleAmp: 0,
              lengthSegments: 6, widthSegments: 4,
              color: 0xfbfbf6, throatColor: 0xdfe8d2, throatLength: 0.3,
              tipColor: 0xffffff, tipAmount: 0.3, ribColor: 0xffffff, ribStrength: 0,
              edgeDarken: 0.04, veinStrength: 0, mottle: 0.03, emissive: 0x444442 },
    stamens: { count: 0 },   // 10 per flower in life — too small to read here
    bloomPoses: {
      bud:    { petalTilt: 5,  recurve: -25, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 25, recurve: -5,  petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 60, recurve: 5,   petalSpin: 10, stamen: 0 },
      full:   { petalTilt: 76, recurve: 12,  petalSpin: 12, stamen: 0 },
      settle: { petalTilt: 74, recurve: 10,  petalSpin: 12, stamen: 0 },
    },
    glow: { strength: 0.5, radius: 0.5, threshold: 0.5 },
  } },

  // Gerbera jamesonii: one daisy head per bare green scape, rising from a
  // basal rosette. Three rings of long ray florets (the inner ones shorter),
  // a buttery-yellow halo at the ray bases, a near-black eye ringed by a
  // golden fringe of tiny trans florets
  gerbera: { label: 'Gerbera', params: {
    plant: { seed: 12, generations: 2, trunkLength: 0.3, lengthDecay: 8.5,
             lengthJitter: 0.22, spreadDeg: 30, curveJitter: 0.05,
             stemColor: 0x4f8a3a, stemRadius: 0.024, stemTaperPerGen: 0.85 },
    flowers: { scale: 1.55, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, budScale: 0.45,
               budFaceDir: [0, 1, 0.1],         // buds point up, then the heads
               faceDir: [0, 0.45, 1] },         // turn to face the light/viewer
    petals: { count: 60, whorls: 3, length: 0.34, maxWidth: 0.1,
              widthPeak: 0.62, widthExponent: 0.7, tipRound: 0.85, tipStretch: 1,
              cup: 0.3, curlExponent: 2.2, edgeRippleAmp: 0.004, edgeRippleFreq: 1.5,
              ringRadius: 0.12, innerShrink: 0.4, innerWidthShrink: 0.25,
              innerTiltDrop: 0.18, innerCurl: null,
              // saturated orange, lighter at the tips, a yellow halo at the base
              color: 0xf26b12, throatColor: 0xffc02a, throatLength: 0.22,
              tipColor: 0xff9a3c, tipAmount: 0.55, ribColor: 0xff8a2a, ribStrength: 0.25,
              edgeDarken: 0.22, veinStrength: 0.14, veinCount: 4, mottle: 0.05,
              emissive: 0x3a1000, selfGlow: 0.15,
              growStart: [0.1, 0.6], openLag: 0.3, openOutsideIn: 0.6 },
    bracts: { count: 22, length: 0.11, maxWidth: 0.05, widthPeak: 0.35,
              widthExponent: 0.9, tipRound: 0, tipStretch: 1, cup: 0.3,
              curlExponent: 1.8, edgeRippleAmp: 0, ringRadius: 0.125,
              color: 0x4a8a34, throatColor: 0x35662a, throatLength: 0.3,
              tipColor: 0x6a9e40, tipAmount: 0.6, ribColor: 0x5b9440, ribStrength: 0.3,
              edgeDarken: 0.2, veinStrength: 0.06, veinCount: 2, mottle: 0.06,
              emissive: 0x071405,
              budTilt: -10, budRecurve: -110, openTilt: 112, openRecurve: 20, openBy: 0.4 },
    center: { type: 'disk', radius: 0.12, count: 420, dome: 0.03,
              innerColor: 0x030201, color: 0x0e0603, outerColor: 0xf0a020,
              outerFraction: 0.18 },
    stamens: { count: 0 },
    bloomPoses: {
      bud:    { petalTilt: -10, recurve: -50, petalSpin: 0, stamen: 0 },
      lift:   { petalTilt: 14,  recurve: -30, petalSpin: 3, stamen: 0 },
      arch:   { petalTilt: 60,  recurve: -6,  petalSpin: 6, stamen: 0 },
      full:   { petalTilt: 88,  recurve: 16,  petalSpin: 8, stamen: 0 },  // tips droop a little
      settle: { petalTilt: 85,  recurve: 12,  petalSpin: 8, stamen: 0 },
    },
    glow: { strength: 0.7, radius: 0.5, threshold: 0.3 },
    camera: { position: [0, 2.6, 5.6], lookAt: [0, 1.0, 0] },
  } },

  // Strelitzia reginae (bird of paradise): stiff grey-green stalks rise from
  // a fan of big paddle leaves. Each stalk bends through a reddish neck into
  // a horizontal, boat-shaped beak — blue-violet keel, green flanks, magenta
  // upper edges, an orange rim. Florets rise one after another from its top
  // slit: three broad, keeled orange sepals fanned into a crest (pale yellow
  // at the base), a royal-blue arrow tongue with a white style needle
  // pointing forward, and a pale pink base. Built by createStrelitziaHead.
  strelitzia: { label: 'Bird of paradise', params: {
    plant: { seed: 83, generations: 2, trunkLength: 0.15, lengthDecay: 12,
             lengthJitter: 0.2, spreadDeg: 14, curveJitter: 0.03,
             stemColor: 0x5a7a5a, stemRadius: 0.022, stemTaperPerGen: 0.9,
             stemSides: 8, segmentsPerBranch: 12 },
    flowers: { scale: 2.0, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, stemAlignUpBias: 6 },
    petals: { count: 0 },
    stamens: { count: 0 },
    center: { type: 'strelitzia',
              azimuths: [-15, 195, 150],         // each beak points its own way
              budPitch: 0.9,                    // young beak points up (rad)
              neckRise: 0.07, neckReach: 0.05, neckRadius: 0.012, neckColor: 0xa04a48,
              beakLength: 0.56, beakWidth: 0.05, beakDepth: 1.1, beakUpturn: 0.22,
              beakKeel: 0x4a3ab8, beakFlank: 0x4a9a52, beakUpper: 0xd04a8a,
              beakRim: 0xff6a20, beakBase: 0xb04a50, beakGlow: 0.18,
              sepalLength: 0.3, sepalWidth: 0.032, sepalGlow: 0.32,
              sepalBase: 0xfff0c8, sepalColor: 0xff8a18, sepalTip: 0xff6008,
              tongueLength: 0.28, tongueWidth: 0.025, tongueGlow: 0.45,
              tongueBase: 0x101a80, tongueColor: 0x2a48f0, tongueEdge: 0x18208a,
              styleLength: 0.05, styleColor: 0xf4f4ff, sheathColor: 0xf8dce0,
              // florets emerge in turn; leanDeg tips a sepal toward the beak
              // tip, spreadDeg fans it sideways, len scales it
              florets: [
                { at: 0.12, size: 1, delay: 0.12, tongueLeanDeg: 52, tongueSpreadDeg: 4,
                  sepals: [ { leanDeg: -6, spreadDeg: -8, len: 1 },
                            { leanDeg: 14, spreadDeg: 6,  len: 0.95 },
                            { leanDeg: 34, spreadDeg: -3, len: 0.9 } ] },
                { at: 0.2, size: 0.92, delay: 0.3, tongueLeanDeg: 58, tongueSpreadDeg: -6,
                  sepals: [ { leanDeg: 4,  spreadDeg: 10, len: 1 },
                            { leanDeg: 24, spreadDeg: -6, len: 0.95 },
                            { leanDeg: 44, spreadDeg: 4,  len: 0.88 } ] },
                { at: 0.28, size: 0.8, delay: 0.48, tongueLeanDeg: 62, tongueSpreadDeg: 3,
                  sepals: [ { leanDeg: 12, spreadDeg: -5, len: 1 },
                            { leanDeg: 32, spreadDeg: 7,  len: 0.92 },
                            { leanDeg: 52, spreadDeg: -2, len: 0.85 } ] } ] },
    // big blue-green paddle leaves on long upright petioles
    stemLeaves: { simple: true, perBranch: [7, 0], startAt: 0.05, endAt: 0.9,
                  petioleTiltDeg: 20, petioleLength: 0.9, petioleRadius: 0.012,
                  petioleColor: 0x5a7a5a, recurve: 14,
                  length: 0.7, maxWidth: 0.26, widthPeak: 0.5, widthExponent: 0.6,
                  tipRound: 0.5, tipStretch: 1, cup: 0.35, curlExponent: 1.4,
                  edgeRippleAmp: 0.006, edgeRippleFreq: 2.5,
                  lengthSegments: 16, widthSegments: 8,
                  color: 0x467a5a, throatColor: 0x4a7a58, throatLength: 0.1,
                  tipColor: 0x3e6e50, tipAmount: 0.4, ribColor: 0xa8c8a0, ribStrength: 0.6,
                  edgeDarken: 0.2, veinStrength: 0.1, veinCount: 8, mottle: 0.04,
                  emissive: 0x081a10, selfGlow: 0 },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.28 },
    camera: { position: [0, 1.1, 5.6], lookAt: [0, 0.35, 0] },
  } },

  // Narcissus: 6 tepals in 2 whorls of 3 around a trumpet corona about as
  // long as the tepals; flowers held facing outward
  daffodil: { label: 'Daffodil', params: {
    plant: { seed: 19, generations: 2, trunkLength: 0.6, lengthDecay: 3.2,
             spreadDeg: 18, curveJitter: 0.05, stemColor: 0x5a8a3a, stemRadius: 0.022 },
    flowers: { scale: 2.2, maxFlowers: 3, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.15, 1] },
    petals: { count: 6, whorls: 2, length: 0.2, maxWidth: 0.12,
              widthPeak: 0.45, widthExponent: 0.8, tipRound: 0.35, tipStretch: 1,
              cup: 0.2, curlExponent: 2, edgeRippleAmp: 0.003, edgeRippleFreq: 2,
              innerShrink: 0.04, innerWidthShrink: 0.1, innerTiltDrop: 0.05,
              color: 0xf9d71c, throatColor: 0xf2c200, throatLength: 0.2,
              tipColor: 0xfbe46a, tipAmount: 0.4, ribColor: 0xfff0a0, ribStrength: 0.15,
              edgeDarken: 0.08, veinStrength: 0.08, mottle: 0.04, emissive: 0x2a2000 },
    center: { type: 'cup', radiusBase: 0.025, radiusRim: 0.07, height: 0.18,
              ruffle: 0.012, ruffleFreq: 12, color: 0xf2a900, rimColor: 0xf7c21a,
              growWithBloom: true },
    stamens: { count: 6, lengthRatio: 0.6, polarMinDeg: 3, polarMaxDeg: 8,
               outwardDeg: 5, hookDeg: 10, radius: 0.003, color: 0xf3e3a0,
               antherColor: 0xffe066, antherSize: 0.007 },
    bloomPoses: {
      bud:    { petalTilt: 3,  recurve: -10, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 20, recurve: 0,   petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 65, recurve: 5,   petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 88, recurve: 8,   petalSpin: 10, stamen: 1 },
      settle: { petalTilt: 85, recurve: 6,   petalSpin: 10, stamen: 0.96 },
    },
    glow: { strength: 0.7, threshold: 0.35 },
  } },

  // double oriental lily (Lilium 'Roselily' type): tall green stems, each
  // flower on its own stalk, some still closed torpedo buds. Pollen-free
  // double flowers: three rings of pointed, ruffled tepals that curl back at
  // the tips — pink, whitening at the edges, a pale green midrib and
  // crimson freckles toward the throat. Long single lance leaves droop
  // from the stems with parallel veins.
  roselily: { label: 'Double lily', params: {
    plant: { seed: 33, generations: 2, trunkLength: 0.3, lengthDecay: 8,
             lengthJitter: 0.28, spreadDeg: 24, curveJitter: 0.07,
             stemColor: 0x86b462, stemRadius: 0.028, stemTaperPerGen: 0.85,
             stemSides: 8, segmentsPerBranch: 12 },
    // flowers face SIDEWAYS, each at its own angle; buds stay cream-green
    flowers: { scale: 1.8, maxFlowers: 5, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, -0.8, 0], faceDirBlend: 1,   // outward along each stalk
               stayBud: 2,
               budColors: { color: 0xdfe6b0, throatColor: 0x9fbf6a, throatLength: 0.35,
                            tipColor: 0xf2d2da, tipAmount: 0.7, ribColor: 0x8fb060,
                            ribStrength: 0.8, edgeDarken: 0.1, spotDensity: 0 } },
    // a TRUMPET: broad petals rise from a narrow base as a funnel, flare, and
    // only the tips curl back; inner rings stay upright in a rose-like heart
    petals: { count: 18, whorls: 3, length: 0.46, maxWidth: 0.22,
              widthPeak: 0.5, widthExponent: 0.7, tipRound: 0.1, tipStretch: 1.04,
              cup: 0.35, curlExponent: 3.2, edgeRippleAmp: 0.014, edgeRippleFreq: 3.5,
              lengthSegments: 26, widthSegments: 12,
              innerShrink: 0.2, innerWidthShrink: 0.12, innerTiltDrop: 0.55,
              // pink flush down the middle, white edges and tips, green-cream
              // throat and midrib, crimson freckles near the base
              color: 0xf09ab8, throatColor: 0xe6eeb8, throatLength: 0.18,
              tipColor: 0xfff2f6, tipAmount: 0.85, ribColor: 0xf6f8de, ribStrength: 0.45,
              edgeDarken: -0.3, veinStrength: 0.06, veinCount: 5, mottle: 0.04,
              spotDensity: 0.09, spotColor: 0xc0285a, spotRange: [0.14, 0.45],
              emissive: 0x200810, selfGlow: 0.12 },
    stamens: { count: 0 },                      // double lilies carry no pollen
    // broad, glossy lance leaves arching off the stem
    stemLeaves: { simple: true, perBranch: [0, 4], startAt: 0.15, endAt: 0.75,
                  petioleTiltDeg: 40, petioleLength: 0.01, petioleRadius: 0.004,
                  petioleColor: 0x86b462, recurve: 55,
                  length: 0.48, maxWidth: 0.18, widthPeak: 0.42, widthExponent: 0.75,
                  tipRound: 0, tipStretch: 1.04, cup: 0.45, curlExponent: 1.5,
                  edgeRippleAmp: 0.003, edgeRippleFreq: 1, lengthSegments: 14,
                  widthSegments: 7, spotDensity: 0,
                  color: 0x5a9a48, throatColor: 0x7aaa58, throatLength: 0.12,
                  tipColor: 0x4a8a3a, tipAmount: 0.5, ribColor: 0x9ac478, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.14, veinCount: 6, mottle: 0.04,
                  emissive: 0x0c200c },
    bloomPoses: {
      bud:    { petalTilt: -2, recurve: -24, petalSpin: 0,  stamen: 0 },  // long torpedo bud
      lift:   { petalTilt: 8,  recurve: 10,  petalSpin: 5,  stamen: 0 },
      arch:   { petalTilt: 24, recurve: 60,  petalSpin: 12, stamen: 0 },  // funnel flares
      full:   { petalTilt: 36, recurve: 105, petalSpin: 16, stamen: 0 },  // tips roll back
      settle: { petalTilt: 34, recurve: 96,  petalSpin: 15, stamen: 0 },
    },
    glow: { strength: 0.7, radius: 0.5, threshold: 0.55 },
    camera: { position: [0, 1.7, 6.0], lookAt: [0, 1.0, 0] },
  } },

  // Alcea rosea: a clump of tall spikes that open from the BOTTOM UP —
  // wide saucers low down, half-open cups midway, tight green buds at the
  // top, all at once. Five broad, silky, crinkle-edged petals around a
  // darker eye and the mallow family's creamy staminal column. Big rounded,
  // lobed leaves at the base, shrinking up the stem.
  hollyhock: { label: 'Hollyhock', params: {
    plant: { seed: 29, generations: 2, trunkLength: 0.2, lengthDecay: 9,
             trunkSplits: 3, lengthJitter: 0.22, spreadDeg: 10, curveJitter: 0.04,
             stemColor: 0x5e8a40, stemRadius: 0.03, stemTaperPerGen: 0.85,
             stemSides: 8, segmentsPerBranch: 12 },
    // big flowers crowd the spike into a thick column, facing out all round
    flowers: { scale: 1.1, maxFlowers: 3, floretsPerHead: 24, floretLayout: 'spike',
               spikeLength: 1.55, spikeTaper: 0.5, floretPedicel: 0.02,
               floretSpreadDeg: 82, pedicelRadius: 0.006, pedicelColor: 0x5e8a40,
               stemAlignUpBias: 6, budScale: 0.35,
               spikeBloomLag: 0.6 },            // only the tip stays in bud
    petals: { count: 5, length: 0.2, maxWidth: 0.25,
              widthPeak: 0.72, widthExponent: 0.55, tipRound: 1, tipStretch: 1,
              cup: 0.35, curlExponent: 1.8, edgeRippleAmp: 0.016, edgeRippleFreq: 4,
              fringe: 0.004, fringeTeeth: 2, lengthSegments: 14, widthSegments: 10,
              // pale sky blue, near-white ruffled edges, a large deep-indigo
              // eye with veins radiating out of it
              color: 0x84c0f2, throatColor: 0x14206e, throatLength: 0.5,
              tipColor: 0xbcdcf8, tipAmount: 0.65, ribColor: 0x3a52a8, ribStrength: 0.25,
              edgeDarken: 0.06, veinStrength: 0.2, veinCount: 8, mottle: 0.04,
              emissive: 0x06102a, selfGlow: 0.16, openLag: 0.08 },
    // epicalyx: green sepals cupping each bud, folding back as it opens
    bracts: { count: 6, length: 0.1, maxWidth: 0.065, widthPeak: 0.4,
              widthExponent: 0.8, tipRound: 0.2, tipStretch: 1, cup: 0.4,
              curlExponent: 1.6, edgeRippleAmp: 0, ringRadius: 0.012, fringe: 0,
              color: 0x4f8a36, throatColor: 0x3e7028, throatLength: 0.3,
              tipColor: 0x6a9e44, tipAmount: 0.5, ribColor: 0x5b9440, ribStrength: 0.2,
              edgeDarken: 0.15, veinStrength: 0.05, veinCount: 2, mottle: 0.05,
              emissive: 0x081404,
              budTilt: -6, budRecurve: -80, openTilt: 95, openRecurve: 10, openBy: 0.5 },
    // the staminal column: a short creamy brush standing in the eye
    stamens: { count: 16 * 14, lengthRatio: 0.32, rootSink: 0.004,
               polarMinDeg: 0, polarMaxDeg: 16, outwardDeg: 10, hookDeg: 12,
               hookSharpness: 2, lengthVariation: 0.2, radius: 0.0022,
               color: 0xfff6dc, antherColor: 0xffe680, antherSize: 0.004 },
    // rounded, shallowly lobed leaves at the base (wavy rim = the lobes)...
    leaves: { count: 7, radius: 0.38, distance: 0.5, heightMin: 0.2, heightMax: 0.85,
              tiltDeg: 28, funnel: -0.08, rimWave: 0.12, rimWaves: 7, veinCount: 7,
              stalkRadius: 0.012, color: 0x5e9a48, centerColor: 0x8ab860,
              rimColor: 0x467e38, veinColor: 0xa4cc80, emissive: 0x0c200a },
    // ...and smaller rounded ones up the stems
    stemLeaves: { simple: true, perBranch: [0, 3], startAt: 0.1, endAt: 0.38,
                  petioleTiltDeg: 55, petioleLength: 0.08, petioleRadius: 0.005,
                  petioleColor: 0x5e8a40, recurve: 30,
                  length: 0.24, maxWidth: 0.24, widthPeak: 0.5, widthExponent: 0.6,
                  tipRound: 0.6, tipStretch: 1, cup: 0.4, curlExponent: 1.5,
                  edgeRippleAmp: 0.014, edgeRippleFreq: 3, fringe: 0,
                  lengthSegments: 12, widthSegments: 10,
                  color: 0x467f38, throatColor: 0x5a8a44, throatLength: 0.1,
                  tipColor: 0x3a6e30, tipAmount: 0.4, ribColor: 0x8ab868, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.15, veinCount: 4, mottle: 0.05,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 2,  recurve: -40, petalSpin: 0,  stamen: 0 },  // tight twisted bud
      lift:   { petalTilt: 16, recurve: -20, petalSpin: 10, stamen: 0 },
      arch:   { petalTilt: 48, recurve: -4,  petalSpin: 22, stamen: 0 },  // cup
      full:   { petalTilt: 74, recurve: 8,   petalSpin: 30, stamen: 1 },  // wide saucer
      settle: { petalTilt: 72, recurve: 6,   petalSpin: 30, stamen: 0.96 },
    },
    glow: { strength: 0.75, radius: 0.5, threshold: 0.48 },
    camera: { position: [0, 1.3, 7.0], lookAt: [0, 0.4, 0] },
  } },

  // formal double Camellia japonica: an evergreen shrub thick with glossy,
  // dark, finely toothed oval leaves; the flowers sit among the leaves as
  // near-geometric rosettes — round, slightly cupped petals in precise
  // overlapping spiral rows around a small closed cone. Round buds wrapped
  // in olive scales open from the outside in.
  camellia: { label: 'Camellia', params: {
    plant: { seed: 31, generations: 3, trunkLength: 1.2, lengthDecay: 0.88,
             trunkSplits: 3, childrenMin: 2, childrenMax: 2, lengthJitter: 0.2,
             spreadDeg: 48, curveJitter: 0.18, stemColor: 0x6a5644, stemRadius: 0.04,
             stemTaperPerGen: 0.72, stemSides: 8, segmentsPerBranch: 12 },
    flowers: { scale: 1.45, maxFlowers: 6, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.4, 1], faceDirBlend: 0.8,
               budScale: 0.45 },
    petals: { count: 84, spiral: true, length: 0.18, maxWidth: 0.19,
              widthPeak: 0.66, widthExponent: 0.6, tipRound: 1, tipStretch: 1,
              cup: 0.6, curlExponent: 2, edgeRippleAmp: 0.002, edgeRippleFreq: 1,
              ringRadius: 0.02, innerShrink: 0.62, innerWidthShrink: 0.4,
              innerTiltDrop: 0.8, innerCurl: -35,
              // glowing rose-red, a lighter heart, deeper crimson rims
              color: 0xe02848, throatColor: 0xff7a8c, throatLength: 0.3,
              tipColor: 0xb80c2c, tipAmount: 0.45, ribColor: 0xf04a64, ribStrength: 0.2,
              edgeDarken: 0.22, veinStrength: 0.08, veinCount: 6, mottle: 0.04,
              emissive: 0x3a0010, selfGlow: 0.32,
              openLag: 0.32, openOutsideIn: 0.85 },
    stamens: { count: 0 },
    // round bud wrapped in olive-green scales
    bracts: { count: 7, length: 0.09, maxWidth: 0.09, widthPeak: 0.5,
              widthExponent: 0.6, tipRound: 0.9, tipStretch: 1, cup: 0.8,
              curlExponent: 1.6, edgeRippleAmp: 0, ringRadius: 0.02,
              color: 0x6a7a3a, throatColor: 0x4a5a2a, throatLength: 0.3,
              tipColor: 0x8a6a40, tipAmount: 0.5, ribColor: 0x7a8a48, ribStrength: 0.2,
              edgeDarken: 0.2, veinStrength: 0.04, veinCount: 2, mottle: 0.06,
              emissive: 0x080c02,
              budTilt: 4, budRecurve: -120, openTilt: 120, openRecurve: 20, openBy: 0.35 },
    // glossy evergreen leaves: dark oval blades with fine teeth, all along
    // the branches...
    stemLeaves: { simple: true, perBranch: [2, 5, 6], startAt: 0.15, endAt: 0.92,
                  petioleTiltDeg: 52, petioleLength: 0.03, petioleRadius: 0.005,
                  petioleColor: 0x4a6a30, recurve: 22,
                  length: 0.4, maxWidth: 0.18, widthPeak: 0.48, widthExponent: 0.7,
                  tipRound: 0.25, tipStretch: 1.03, cup: 0.35, curlExponent: 1.5,
                  edgeRippleAmp: 0.004, edgeRippleFreq: 9, fringe: 0,
                  lengthSegments: 14, widthSegments: 8, openLag: 0,
                  color: 0x1f5a2a, throatColor: 0x2e6a30, throatLength: 0.1,
                  tipColor: 0x184a22, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.5,
                  edgeDarken: 0.25, veinStrength: 0.08, veinCount: 4, mottle: 0.04,
                  emissive: 0x041208, selfGlow: 0 },
    // ...and a few cradling each flower
    headLeaves: { count: 4, tiltDeg: 104, recurve: 18, length: 0.15, maxWidth: 0.07,
                  widthPeak: 0.48, widthExponent: 0.7, tipRound: 0.25, tipStretch: 1.03,
                  cup: 0.35, curlExponent: 1.5, edgeRippleAmp: 0.002, edgeRippleFreq: 9,
                  ringRadius: 0, openLag: 0,
                  color: 0x1f5a2a, throatColor: 0x2e6a30, throatLength: 0.1,
                  tipColor: 0x184a22, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.5,
                  edgeDarken: 0.25, veinStrength: 0.08, veinCount: 4, mottle: 0.04,
                  emissive: 0x041208, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 2,  recurve: -40, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 16, recurve: -20, petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 46, recurve: -6,  petalSpin: 12, stamen: 0 },
      full:   { petalTilt: 74, recurve: 6,   petalSpin: 16, stamen: 0 },
      settle: { petalTilt: 72, recurve: 5,   petalSpin: 16, stamen: 0 },
    },
    glow: { strength: 0.95, radius: 0.55, threshold: 0.25 },
    camera: { position: [0, 2.0, 6.6], lookAt: [0, 0.8, 0] },
  } },

  // Phalaenopsis (moth orchid): a rosette of broad, glossy strap leaves at
  // the base; one thin dark spike rises and ARCHES over, the flowers hanging
  // along the arch all facing the viewer, opening from the base outward with
  // green-cream buds at the tip. Not radially symmetric: a narrow dorsal
  // sepal, two very broad round "wing" petals, two narrow lateral sepals,
  // and a small yellow-orange lip in the middle.
  orchid: { label: 'Orchid', params: {
    plant: { seed: 37, generations: 1, trunkLength: 1.5, curveJitter: 0.03,
             stemColor: 0x3e3a26, stemRadius: 0.011, stemTaperPerGen: 1,
             stemSides: 6, segmentsPerBranch: 12 },
    flowers: { scale: 1.9, maxFlowers: 1, floretsPerHead: 9, floretLayout: 'spike',
               spikeLength: 1.3, spikeArch: 100, spikeTaper: 0.6,
               spikeOneSidedDeg: 12, floretPedicel: 0.05, floretSpreadDeg: 90,
               pedicelRadius: 0.004, pedicelColor: 0x5a6a3a, stemAlignUpBias: 8,
               budScale: 0.4, spikeBloomLag: 0.8 },   // tip stays in bud
    petals: { count: 5, length: 0.15, maxWidth: 0.1,
              zygo: [ { az: 180, len: 1.0,  wid: 0.85 },    // dorsal sepal (up)
                      { az: 95,  len: 0.95, wid: 1.75 },    // wing petal
                      { az: -95, len: 0.95, wid: 1.75 },    // wing petal
                      { az: 35,  len: 0.95, wid: 0.85 },    // lateral sepal
                      { az: -35, len: 0.95, wid: 0.85 } ],  // lateral sepal
              widthPeak: 0.6, widthExponent: 0.55, tipRound: 1, tipStretch: 1,
              cup: 0.2, curlExponent: 2, edgeRippleAmp: 0.003, edgeRippleFreq: 1,
              lengthSegments: 14, widthSegments: 10,
              // pure white, the faintest cream at the base, a soft pink blush
              color: 0xfbf8f4, throatColor: 0xfff0d8, throatLength: 0.18,
              tipColor: 0xffffff, tipAmount: 0.5, ribColor: 0xf6e4ea, ribStrength: 0.25,
              edgeDarken: 0.05, veinStrength: 0.05, veinCount: 6, mottle: 0.03,
              emissive: 0x1a1816, selfGlow: 0.14, openLag: 0.1 },
    // the lip + column: a small yellow cup flushing orange-red at the rim
    center: { type: 'cup', radiusBase: 0.006, radiusRim: 0.032, height: 0.03,
              ruffle: 0.006, ruffleFreq: 3, color: 0xf6d040, rimColor: 0xe0582a },
    // the closed bud's sepals: cream-green, folding back behind the flower
    bracts: { count: 3, length: 0.13, maxWidth: 0.11, widthPeak: 0.55,
              widthExponent: 0.6, tipRound: 1, tipStretch: 1, cup: 0.8,
              curlExponent: 1.6, edgeRippleAmp: 0, ringRadius: 0.004, zygo: null,
              color: 0xd8e4a8, throatColor: 0xa8c070, throatLength: 0.3,
              tipColor: 0xe8ecc0, tipAmount: 0.4, ribColor: 0xb8cc80, ribStrength: 0.3,
              edgeDarken: 0.1, veinStrength: 0.04, veinCount: 2, mottle: 0.04,
              emissive: 0x101408, selfGlow: 0,
              budTilt: 0, budRecurve: -110, openTilt: 165, openRecurve: 10, openBy: 0.4 },
    stamens: { count: 0 },
    // broad, thick, glossy strap leaves in a low rosette, arching outward
    stemLeaves: { simple: true, perBranch: [5], startAt: 0.0, endAt: 0.06,
                  petioleTiltDeg: 74, petioleLength: 0.01, petioleRadius: 0.004,
                  petioleColor: 0x3e6a2a, recurve: 38, zygo: null,
                  length: 0.62, maxWidth: 0.22, widthPeak: 0.6, widthExponent: 0.5,
                  tipRound: 0.8, tipStretch: 1, cup: 0.5, curlExponent: 1.4,
                  edgeRippleAmp: 0.004, edgeRippleFreq: 1.2,
                  lengthSegments: 14, widthSegments: 8,
                  color: 0x356f2e, throatColor: 0x2a5a26, throatLength: 0.12,
                  tipColor: 0x3e7a34, tipAmount: 0.4, ribColor: 0x5a8a44, ribStrength: 0.45,
                  edgeDarken: 0.2, veinStrength: 0.05, veinCount: 4, mottle: 0.04,
                  emissive: 0x061406, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 2,  recurve: -40, petalSpin: 0, stamen: 0 },   // round bud
      lift:   { petalTilt: 20, recurve: -20, petalSpin: 0, stamen: 0 },
      arch:   { petalTilt: 62, recurve: -6,  petalSpin: 0, stamen: 0 },
      full:   { petalTilt: 86, recurve: 6,   petalSpin: 0, stamen: 0 },   // flat moth
      settle: { petalTilt: 84, recurve: 5,   petalSpin: 0, stamen: 0 },
    },
    glow: { strength: 0.7, radius: 0.5, threshold: 0.6 },
    camera: { position: [0, 1.0, 6.4], lookAt: [0.35, 0.35, 0] },
  } },

  // Jasminum polyanthum: a twining climber — long slender vines arch out
  // and droop under their own weight, dark glossy pinnate leaves along them,
  // loose clusters of white five-pointed stars on long slim tubes mixed with
  // pink-blushed buds that open one after another
  jasmine: { label: 'Jasmine', params: {
    plant: { seed: 41, generations: 5, trunkLength: 1.3, lengthDecay: 0.8,
             trunkSplits: 3, childrenMin: 2, childrenMax: 2, spreadDeg: 52,
             lengthJitter: 0.2, curveJitter: 0.35, gravity: 0.11,
             stemColor: 0x4a7a36, stemRadius: 0.014, stemTaperPerGen: 0.8,
             stemSides: 6, segmentsPerBranch: 14 },
    flowers: { scale: 1.7, maxFlowers: 14, floretsPerHead: 6, floretLayout: 'dome',
               floretDomeDeg: 95, floretPedicel: 0.13, pedicelRadius: 0.0045,
               pedicelColor: 0xc89aaa, stemAlignUpBias: 0.6,
               spikeBloomLag: 0.95 },            // florets open one after another
    // five narrow, pointed lobes spread flat into a star
    petals: { count: 5, length: 0.06, maxWidth: 0.026,
              widthPeak: 0.55, widthExponent: 0.8, tipRound: 0.35, tipStretch: 1.03,
              cup: 0.15, curlExponent: 2, edgeRippleAmp: 0,
              lengthSegments: 8, widthSegments: 4,
              // white star, a creamy eye, pink-blushed tips (pinkest in bud)
              color: 0xfffdfa, throatColor: 0xf6ecd0, throatLength: 0.25,
              tipColor: 0xf0a0bc, tipAmount: 0.55, ribColor: 0xffffff, ribStrength: 0,
              edgeDarken: 0.05, veinStrength: 0.03, veinCount: 2, mottle: 0.03,
              emissive: 0x1c1a1a, selfGlow: 0.14 },
    stamens: { count: 0 },
    // pinnate leaves: a petiole with paired pointed leaflets
    stemLeaves: { perBranch: [0, 1, 2, 2, 1], startAt: 0.25, endAt: 0.85,
                  petioleTiltDeg: 60, petioleLength: 0.05, subLength: 0.05,
                  splitDeg: 22, leafletSplitDeg: 48, petioleRadius: 0.003,
                  petioleColor: 0x4a7a36, recurve: 20,
                  length: 0.1, maxWidth: 0.04, widthPeak: 0.4, widthExponent: 0.8,
                  tipRound: 0.1, tipStretch: 1.04, cup: 0.3, curlExponent: 1.5,
                  edgeRippleAmp: 0, lengthSegments: 8, widthSegments: 4,
                  color: 0x2a6a2e, throatColor: 0x3a7a34, throatLength: 0.1,
                  tipColor: 0x225a28, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.4,
                  edgeDarken: 0.2, veinStrength: 0.04, veinCount: 2, mottle: 0.04,
                  emissive: 0x061406, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 2,  recurve: -40, petalSpin: 0,  stamen: 0 },  // slim pink bud
      lift:   { petalTilt: 22, recurve: -15, petalSpin: 8,  stamen: 0 },
      arch:   { petalTilt: 66, recurve: 0,   petalSpin: 16, stamen: 0 },
      full:   { petalTilt: 92, recurve: 10,  petalSpin: 22, stamen: 0 },  // flat star
      settle: { petalTilt: 90, recurve: 8,   petalSpin: 22, stamen: 0 },
    },
    glow: { strength: 0.7, radius: 0.5, threshold: 0.5 },
    camera: { position: [0, 1.7, 7.6], lookAt: [0, 0.8, 0] },
  } },

  // Anthurium andraeanum: a dense, bushy clump. Many flowers on stalks of
  // very different heights poke out among lots of big glossy arrow-shaped
  // leaves. Each spathe is a true HEART — two rounded lobes with a notch
  // where the spadix sits, a pointed tip, a waxy quilted shine — and the
  // yellow spadix stands up from the notch.
  anthurium: { label: 'Red anthurium', params: {
    plant: { seed: 47, generations: 2, trunkLength: 0.15, lengthDecay: 11,
             lengthJitter: 0.38, spreadDeg: 34, curveJitter: 0.08,
             stemColor: 0x3f6a30, stemRadius: 0.014, stemTaperPerGen: 0.9,
             stemSides: 6, segmentsPerBranch: 12 },
    flowers: { scale: 1.15, maxFlowers: 10, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.7, 1], faceDirBlend: 1.1 },
    petals: { count: 1, length: 0.4, maxWidth: 0.36,
              heartLobe: 0.07,                  // two lobes + notch at the base
              widthPeak: 0.3, widthExponent: 0.6, tipRound: 0, tipStretch: 1.02,
              cup: 0.15, curlExponent: 1.6, edgeRippleAmp: 0.005, edgeRippleFreq: 2,
              baseOffset: 0, lengthSegments: 20, widthSegments: 16,
              roughness: 0.18,                  // lacquered, waxy shine
              color: 0xe0142c, throatColor: 0xc00c24, throatLength: 0.12,
              tipColor: 0xcc0c26, tipAmount: 0.5, ribColor: 0xff4a5c, ribStrength: 0.3,
              edgeDarken: 0.12, veinStrength: 0.07, veinCount: 5, mottle: 0.05,
              emissive: 0x3a0006, selfGlow: 0.25 },
    // the spadix: a thick glowing yellow rod standing up from the notch
    stamens: { count: 1, lengthRatio: 0.72, rootSink: 0.004,
               polarMinDeg: 34, polarMaxDeg: 34, outwardDeg: 0, hookDeg: 8,
               hookSharpness: 2, lengthVariation: 0, radius: 0.017,
               color: 0xf8d43a, antherColor: 0xfff0a0, antherSize: 0.009 },
    // big glossy arrow-heart leaves: a crowd from the base, one more on
    // each flower stalk so foliage fills the clump at every height
    stemLeaves: { simple: true, perBranch: [9, 1], startAt: 0.05, endAt: 0.55,
                  petioleTiltDeg: 30, petioleLength: 0.6, petioleRadius: 0.008,
                  petioleColor: 0x3f6a30, recurve: 45,
                  length: 0.6, maxWidth: 0.34, heartLobe: 0.05,
                  widthPeak: 0.28, widthExponent: 0.6,
                  tipRound: 0, tipStretch: 1.02, cup: 0.3, curlExponent: 1.4,
                  edgeRippleAmp: 0.004, edgeRippleFreq: 1, baseOffset: 0,
                  lengthSegments: 16, widthSegments: 10,
                  color: 0x2f7a36, throatColor: 0x3a8238, throatLength: 0.1,
                  tipColor: 0x286a2e, tipAmount: 0.4, ribColor: 0x8ab868, ribStrength: 0.5,
                  edgeDarken: 0.2, veinStrength: 0.12, veinCount: 5, mottle: 0.04,
                  emissive: 0x0c240e, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 0,  recurve: -70, petalSpin: 0, stamen: 0 },   // spathe rolled round the spadix
      lift:   { petalTilt: 14, recurve: -40, petalSpin: 0, stamen: 0.3 },
      arch:   { petalTilt: 50, recurve: -10, petalSpin: 0, stamen: 0.7 },
      full:   { petalTilt: 84, recurve: 14,  petalSpin: 0, stamen: 1 },   // heart laid open
      settle: { petalTilt: 82, recurve: 12,  petalSpin: 0, stamen: 1 },
    },
    glow: { strength: 0.85, radius: 0.5, threshold: 0.3 },
    camera: { position: [0, 1.6, 5.4], lookAt: [0, 0.2, 0] },
  } },

  // New England aster: a bushy, leafy clump crowned with dozens of small
  // daisy heads in loose clusters — many thin violet rays, slightly
  // reflexed, around a domed yellow disc that warms to orange at the rim;
  // narrow lance leaves all the way up the stems. Each head opens from a
  // green-bracted bud, the rays growing out one by one.
  aster: { label: 'Aster', params: {
    plant: { seed: 47, generations: 5, trunkLength: 0.8, lengthDecay: 0.78,
             trunkSplits: 4, childrenMin: 2, childrenMax: 2, spreadDeg: 30,
             lengthJitter: 0.2, curveJitter: 0.16, stemColor: 0x52733d,
             stemRadius: 0.018, stemTaperPerGen: 0.78, stemSides: 6,
             segmentsPerBranch: 10 },
    flowers: { scale: 0.78, maxFlowers: 26, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.9, 1], faceDirBlend: 1,
               budScale: 0.5 },
    petals: { count: 64, whorls: 2, length: 0.15, maxWidth: 0.022,
              widthPeak: 0.5, widthExponent: 0.9, tipRound: 0.4, tipStretch: 1.02,
              cup: 0.3, curlExponent: 2, edgeRippleAmp: 0.003, edgeRippleFreq: 2,
              ringRadius: 0.065, innerShrink: 0.12, innerTiltDrop: 0.05,
              lengthSegments: 8, widthSegments: 3,
              // vivid glowing violet, lighter tips, a deeper base
              color: 0x8a4fe0, throatColor: 0x5a2aa8, throatLength: 0.22,
              tipColor: 0xb48cf5, tipAmount: 0.6, ribColor: 0xa070f0, ribStrength: 0.2,
              edgeDarken: 0.08, veinStrength: 0.05, veinCount: 1, mottle: 0.06,
              emissive: 0x1e0a40, selfGlow: 0.3,
              growStart: [0.1, 0.6], openLag: 0.3 },
    bracts: { count: 14, length: 0.06, maxWidth: 0.03, widthPeak: 0.4,
              widthExponent: 0.9, tipRound: 0, tipStretch: 1, cup: 0.3,
              curlExponent: 1.8, edgeRippleAmp: 0, ringRadius: 0.06,
              color: 0x4a7a32, throatColor: 0x3a6428, throatLength: 0.3,
              tipColor: 0x6a9a40, tipAmount: 0.5, ribColor: 0x5b9440, ribStrength: 0.2,
              edgeDarken: 0.15, veinStrength: 0.04, veinCount: 1, mottle: 0.05,
              emissive: 0x081404, selfGlow: 0,
              budTilt: -15, budRecurve: -100, openTilt: 110, openRecurve: 15, openBy: 0.4 },
    center: { type: 'disk', radius: 0.065, count: 140, dome: 0.03,
              innerColor: 0xf0b020, color: 0xf8cc3a, outerColor: 0xe0801c,
              outerFraction: 0.25 },
    stamens: { count: 0 },
    // narrow lance leaves clasping the stems all the way up
    stemLeaves: { simple: true, perBranch: [3, 3, 2, 2, 1], startAt: 0.15, endAt: 0.85,
                  petioleTiltDeg: 48, petioleLength: 0.01, petioleRadius: 0.004,
                  petioleColor: 0x52733d, recurve: 25,
                  length: 0.2, maxWidth: 0.045, widthPeak: 0.4, widthExponent: 0.8,
                  tipRound: 0.1, tipStretch: 1.03, cup: 0.3, curlExponent: 1.5,
                  edgeRippleAmp: 0.002, edgeRippleFreq: 1, growStart: null, openLag: 0,
                  lengthSegments: 8, widthSegments: 4,
                  color: 0x3e7434, throatColor: 0x4a7a38, throatLength: 0.1,
                  tipColor: 0x346a2e, tipAmount: 0.4, ribColor: 0x7aa860, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.05, veinCount: 2, mottle: 0.05,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: -10, recurve: -50, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 20,  recurve: -25, petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 68,  recurve: -5,  petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 94,  recurve: 14,  petalSpin: 10, stamen: 0 },  // rays reflex a little
      settle: { petalTilt: 92,  recurve: 12,  petalSpin: 10, stamen: 0 },
    },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.25 },
    camera: { position: [0, 2.0, 6.0], lookAt: [0, 0.8, 0] },
  } },

  // Allium giganteum: one tall bare stalk topped by a tight sphere of up to
  // ~100 star-shaped violet florets, stamens longer than the tepals
  allium: { label: 'Allium', params: {
    plant: { seed: 53, generations: 1, trunkLength: 3.0, curveJitter: 0.03,
             stemColor: 0x5c8a4a, stemRadius: 0.03 },
    flowers: { scale: 1.5, maxFlowers: 1, floretsPerHead: 90, floretLayout: 'dome',
               floretDomeDeg: 178, floretPedicel: 0.3, pedicelRadius: 0.003,
               pedicelColor: 0x6f7d5a, stemAlignUpBias: 6 },
    petals: { count: 6, length: 0.085, maxWidth: 0.027,     // bigger star florets
              widthPeak: 0.45, widthExponent: 0.9, tipRound: 0.1, tipStretch: 1,
              cup: 0.25, curlExponent: 2, edgeRippleAmp: 0,
              lengthSegments: 6, widthSegments: 3,
              color: 0x8a4fc4, throatColor: 0x5c2f8f, throatLength: 0.3,
              tipColor: 0xa070d8, tipAmount: 0.3, ribColor: 0xb08ae0, ribStrength: 0.2,
              edgeDarken: 0.1, veinStrength: 0, mottle: 0.05, emissive: 0x180a2a },
    stamens: { count: 180, lengthRatio: 1.2, polarMinDeg: 5, polarMaxDeg: 15,
               outwardDeg: 5, hookDeg: 5, radius: 0.0015, color: 0xb48ae0,
               antherColor: 0xe8d070, antherSize: 0.003 },
    bloomPoses: {
      bud:    { petalTilt: 3,  recurve: -30, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 20, recurve: -10, petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 50, recurve: 0,   petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 68, recurve: 10,  petalSpin: 10, stamen: 1 },
      settle: { petalTilt: 66, recurve: 8,   petalSpin: 10, stamen: 0.96 },
    },
    glow: { strength: 0.8, threshold: 0.25 },
  } },

  // Hibiscus rosa-sinensis: a glossy-leaved shrub with big flowers facing
  // outward — five broad, overlapping, wavy petals in glowing red around a
  // dark crimson eye, and the signature long red staminal column thrusting
  // out of the centre, dotted with yellow pollen. The rolled bud untwists
  // as it opens, shedding its thin green bracteoles.
  hibiscus: { label: 'Red hibiscus', params: {
    plant: { seed: 19, generations: 3, trunkLength: 1.1, lengthDecay: 0.85,
             trunkSplits: 3, childrenMin: 2, childrenMax: 2, spreadDeg: 44,
             lengthJitter: 0.2, curveJitter: 0.16, stemColor: 0x5a4a36, stemRadius: 0.035,
             stemTaperPerGen: 0.72, stemSides: 8, segmentsPerBranch: 12 },
    flowers: { scale: 1.5, maxFlowers: 5, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.3, 1], faceDirBlend: 1,
               budScale: 0.45 },
    petals: { count: 5, length: 0.3, maxWidth: 0.3,
              widthPeak: 0.7, widthExponent: 0.5, tipRound: 1, tipStretch: 1,
              cup: 0.3, curlExponent: 2, edgeRippleAmp: 0.011, edgeRippleFreq: 3,
              lengthSegments: 18, widthSegments: 14,
              // glowing red, a dark crimson eye, fine radiating veins
              color: 0xe0102a, throatColor: 0x4a0010, throatLength: 0.34,
              tipColor: 0xf22a3c, tipAmount: 0.5, ribColor: 0xff4050, ribStrength: 0.15,
              edgeDarken: 0.12, veinStrength: 0.16, veinCount: 9, mottle: 0.04,
              emissive: 0x3a0008, selfGlow: 0.26, openLag: 0.1 },
    // thin green bracteoles + calyx wrapping the rolled bud
    bracts: { count: 7, length: 0.09, maxWidth: 0.025, widthPeak: 0.4,
              widthExponent: 0.9, tipRound: 0, tipStretch: 1, cup: 0.3,
              curlExponent: 1.8, edgeRippleAmp: 0, ringRadius: 0.012, openLag: 0,
              color: 0x4a7a32, throatColor: 0x3a6428, throatLength: 0.3,
              tipColor: 0x6a9a40, tipAmount: 0.5, ribColor: 0x5b9440, ribStrength: 0.2,
              edgeDarken: 0.15, veinStrength: 0.04, veinCount: 1, mottle: 0.05,
              emissive: 0x081404, selfGlow: 0,
              budTilt: -4, budRecurve: -60, openTilt: 150, openRecurve: 10, openBy: 0.4 },
    // the staminal column: a bundle of red filaments of staggered length,
    // each tipped with yellow pollen, standing far out of the throat
    stamens: { count: 26, lengthRatio: 1.05, rootSink: 0.004,
               polarMinDeg: 0, polarMaxDeg: 5, outwardDeg: 4, hookDeg: 6,
               hookSharpness: 2, lengthVariation: 0.55, radius: 0.0035,
               color: 0xe0182e, antherColor: 0xffc21e, antherSize: 0.006 },
    // glossy, dark, toothed oval leaves along the branches
    stemLeaves: { simple: true, perBranch: [2, 4, 5], startAt: 0.15, endAt: 0.9,
                  petioleTiltDeg: 50, petioleLength: 0.05, petioleRadius: 0.004,
                  petioleColor: 0x4a6a30, recurve: 20, openLag: 0,
                  length: 0.34, maxWidth: 0.2, widthPeak: 0.42, widthExponent: 0.6,
                  tipRound: 0.15, tipStretch: 1.03, cup: 0.3, curlExponent: 1.4,
                  edgeRippleAmp: 0.004, edgeRippleFreq: 10,
                  lengthSegments: 14, widthSegments: 8,
                  color: 0x22602a, throatColor: 0x2e6a2e, throatLength: 0.1,
                  tipColor: 0x1c5224, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.5,
                  edgeDarken: 0.22, veinStrength: 0.1, veinCount: 4, mottle: 0.04,
                  emissive: 0x061608, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 0,  recurve: -40, petalSpin: 0,  stamen: 0 },   // rolled, twisted bud
      lift:   { petalTilt: 12, recurve: -25, petalSpin: 18, stamen: 0 },   // untwisting
      arch:   { petalTilt: 46, recurve: -5,  petalSpin: 30, stamen: 0.4 },
      full:   { petalTilt: 76, recurve: 18,  petalSpin: 36, stamen: 1 },   // flared trumpet
      settle: { petalTilt: 74, recurve: 15,  petalSpin: 36, stamen: 1 },
    },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.28 },
    camera: { position: [0, 1.8, 6.4], lookAt: [0, 0.6, 0] },
  } },

  // Gladiolus: a fan of tall sword leaves; spikes of big ruffled funnel
  // florets all turned to one side and alternating left/right, opening from
  // the bottom up while the tapering tip stays a row of green-sheathed buds.
  // Glowing orange with a creamy-yellow throat and red-orange rims.
  gladiolus: { label: 'Gladiolus', params: {
    plant: { seed: 61, generations: 2, trunkLength: 0.3, lengthDecay: 5,
             trunkSplits: 2, lengthJitter: 0.18, spreadDeg: 18, curveJitter: 0.03,
             stemColor: 0x4f8a42, stemRadius: 0.024, stemTaperPerGen: 0.9,
             stemSides: 8, segmentsPerBranch: 10 },
    flowers: { scale: 1.55, maxFlowers: 2, floretsPerHead: 14, floretLayout: 'spike',
               spikeLength: 1.3, spikeTaper: 0.42, spikeOneSidedDeg: 30, spikeArch: 12,
               floretPedicel: 0.03, floretSpreadDeg: 72, pedicelRadius: 0.006,
               pedicelColor: 0x5a8a42, stemAlignUpBias: 8, budScale: 0.4,
               spikeBloomLag: 0.62 },           // tip stays in bud
    petals: { count: 6, whorls: 2, length: 0.24, maxWidth: 0.16,
              widthPeak: 0.58, widthExponent: 0.7, tipRound: 0.6, tipStretch: 1,
              cup: 0.3, curlExponent: 2.2, edgeRippleAmp: 0.018, edgeRippleFreq: 3,
              innerShrink: 0.08, innerWidthShrink: 0.1, innerTiltDrop: 0.15,
              lengthSegments: 16, widthSegments: 10,
              // glowing orange, creamy-yellow throat, red-orange ruffled rims
              color: 0xff6a12, throatColor: 0xffd25a, throatLength: 0.3,
              tipColor: 0xff8a2a, tipAmount: 0.4, ribColor: 0xffb040, ribStrength: 0.25,
              edgeDarken: 0.25, veinStrength: 0.1, veinCount: 5, mottle: 0.05,
              emissive: 0x3a1000, selfGlow: 0.26, openLag: 0.08 },
    // the two green spathes sheathing each bud
    bracts: { count: 2, length: 0.17, maxWidth: 0.06, widthPeak: 0.4,
              widthExponent: 0.8, tipRound: 0, tipStretch: 1, cup: 0.6,
              curlExponent: 1.6, edgeRippleAmp: 0, ringRadius: 0.006, openLag: 0,
              color: 0x4f8a3a, throatColor: 0x3e7030, throatLength: 0.3,
              tipColor: 0x6a9a44, tipAmount: 0.5, ribColor: 0x5b9440, ribStrength: 0.3,
              edgeDarken: 0.15, veinStrength: 0.06, veinCount: 2, mottle: 0.05,
              emissive: 0x081404, selfGlow: 0,
              budTilt: 0, budRecurve: -25, openTilt: 130, openRecurve: 0, openBy: 0.5 },
    stamens: { count: 42, lengthRatio: 0.7, polarMinDeg: 3, polarMaxDeg: 10,
               outwardDeg: 25, hookDeg: 40, radius: 0.003, color: 0xffe0b0,
               antherColor: 0x7a3a8a, antherSize: 0.008 },
    // a fan of tall, upright sword leaves at the base
    stemLeaves: { simple: true, perBranch: [7, 1], startAt: 0.02, endAt: 0.3,
                  petioleTiltDeg: 14, petioleLength: 0.01, petioleRadius: 0.004,
                  petioleColor: 0x4f8a42, recurve: 12, openLag: 0,
                  length: 1.0, maxWidth: 0.07, widthPeak: 0.4, widthExponent: 0.9,
                  tipRound: 0, tipStretch: 1.04, cup: 0.35, curlExponent: 1.6,
                  edgeRippleAmp: 0, lengthSegments: 14, widthSegments: 4,
                  color: 0x3f8040, throatColor: 0x4a8a44, throatLength: 0.1,
                  tipColor: 0x387238, tipAmount: 0.4, ribColor: 0x7ab868, ribStrength: 0.5,
                  edgeDarken: 0.15, veinStrength: 0.08, veinCount: 3, mottle: 0.04,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 3,  recurve: -8, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 12, recurve: 0,  petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 32, recurve: 10, petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 46, recurve: 22, petalSpin: 10, stamen: 1 },   // ruffled funnel
      settle: { petalTilt: 44, recurve: 20, petalSpin: 10, stamen: 0.96 },
    },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.28 },
    camera: { position: [0, 1.2, 6.6], lookAt: [0, 0.5, 0] },
  } },

  // Anemone coronaria: each slender stem carries one silky scarlet bowl of
  // 6 broad petals with a white ring around a velvety black dome, haloed
  // by dark navy stamens. The
  // signature: a frilly ruff of finely cut green leaves on the stem just
  // below each flower; feathery parsley-like leaves at the base.
  anemone: { label: 'Anemone', params: {
    plant: { seed: 67, generations: 2, trunkLength: 0.2, lengthDecay: 8,
             lengthJitter: 0.25, spreadDeg: 24, curveJitter: 0.08, stemColor: 0x557a3e,
             stemRadius: 0.015, stemTaperPerGen: 0.9, stemSides: 6 },
    flowers: { scale: 2.0, maxFlowers: 4, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.9, 1], faceDirBlend: 0.8 },
    petals: { count: 6, whorls: 2, length: 0.21, maxWidth: 0.18,
              widthPeak: 0.62, widthExponent: 0.6, tipRound: 0.95, tipStretch: 1,
              cup: 0.35, curlExponent: 2, edgeRippleAmp: 0.005, edgeRippleFreq: 2,
              innerShrink: 0.06, innerWidthShrink: 0.06, innerTiltDrop: 0.1,
              lengthSegments: 14, widthSegments: 10,
              color: 0xe0142e, throatColor: 0xfdfbf6, throatLength: 0.2,  // white ring
              tipColor: 0xd01028, tipAmount: 0.3, ribColor: 0xff4a5a, ribStrength: 0.15,
              edgeDarken: 0.12, veinStrength: 0.12, veinCount: 6, mottle: 0.04,
              emissive: 0x200410, selfGlow: 0.28, openLag: 0.1 },
    // velvety black dome of pistils...
    center: { type: 'disk', radius: 0.05, count: 110, dome: 0.045,
              innerColor: 0x08080f, color: 0x10101c, outerColor: 0x181830,
              outerFraction: 0 },
    // ...haloed by dark navy stamens with blue-black anthers
    stamens: { count: 90, lengthRatio: 0.24, rootRadius: 0.05, rootSink: 0.004,
               polarMinDeg: 30, polarMaxDeg: 66, outwardDeg: 10, hookDeg: 10,
               hookSharpness: 2, radius: 0.002, color: 0x1a1a3a,
               antherColor: 0x30307a, antherSize: 0.005 },
    // the ruff: a frilly collar of narrow cut leaves below the flower
    headLeaves: { count: 14, drop: 0.14, tiltDeg: 66, recurve: 35, length: 0.13,
                  maxWidth: 0.018, widthPeak: 0.4, widthExponent: 0.9, tipRound: 0,
                  tipStretch: 1.04, cup: 0.3, curlExponent: 1.6, edgeRippleAmp: 0.002,
                  edgeRippleFreq: 3, openLag: 0, lengthSegments: 8, widthSegments: 3,
                  color: 0x3f7a34, throatColor: 0x4a8038, throatLength: 0.1,
                  tipColor: 0x5a9a44, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.3,
                  edgeDarken: 0.1, veinStrength: 0, veinCount: 1, mottle: 0.05,
                  emissive: 0x081a08, selfGlow: 0 },
    // feathery, finely divided leaves at the base
    stemLeaves: { perBranch: [5, 0], startAt: 0.05, endAt: 0.6,
                  petioleTiltDeg: 58, petioleLength: 0.16, subLength: 0.09,
                  splitDeg: 40, leafletSplitDeg: 34, petioleRadius: 0.004,
                  petioleColor: 0x557a3e, recurve: 25,
                  length: 0.13, maxWidth: 0.035, widthPeak: 0.4, widthExponent: 0.8,
                  tipRound: 0.1, tipStretch: 1.04, cup: 0.3, curlExponent: 1.5,
                  edgeRippleAmp: 0.003, edgeRippleFreq: 4, openLag: 0,
                  lengthSegments: 8, widthSegments: 4,
                  color: 0x3a7432, throatColor: 0x4a7a38, throatLength: 0.1,
                  tipColor: 0x346a2e, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.3,
                  edgeDarken: 0.15, veinStrength: 0.04, veinCount: 2, mottle: 0.05,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 4,  recurve: -25, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 18, recurve: -10, petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 46, recurve: 0,   petalSpin: 8,  stamen: 0.3 },
      full:   { petalTilt: 70, recurve: 6,   petalSpin: 10, stamen: 1 },   // open bowl
      settle: { petalTilt: 68, recurve: 5,   petalSpin: 10, stamen: 0.96 },
    },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.3 },
    camera: { position: [0, 2.3, 4.8], lookAt: [0, 0.75, 0] },
  } },

  // Rudbeckia hirta: a cheerful leafy clump of many heads facing out —
  // glowing golden rays with notched tips, flushed orange-red at the base
  // and drooping a little, around a tall chocolate-black cone. Rough lance
  // leaves up the stems; each head opens from a green-bracted bud, the rays
  // growing out one by one.
  blackeyedsusan: { label: 'Black-eyed Susan', params: {
    plant: { seed: 71, generations: 3, trunkLength: 1.0, lengthDecay: 0.8,
             trunkSplits: 4, childrenMin: 2, childrenMax: 2, spreadDeg: 42,
             lengthJitter: 0.22, curveJitter: 0.12, stemColor: 0x4f6e33,
             stemRadius: 0.018, stemTaperPerGen: 0.8, stemSides: 6 },
    flowers: { scale: 1.45, maxFlowers: 9, floretsPerHead: 1, floretSpreadDeg: 0,
               floretPedicel: 0, faceDir: [0, 0.8, 1], faceDirBlend: 0.9,
               budScale: 0.5 },
    petals: { count: 16, length: 0.18, maxWidth: 0.055,
              widthPeak: 0.55, widthExponent: 0.8, tipRound: 0.6, tipStretch: 1,
              cup: 0.25, curlExponent: 1.8, edgeRippleAmp: 0.004, edgeRippleFreq: 2,
              fringe: 0.006, fringeTeeth: 2, ringRadius: 0.065,
              lengthSegments: 12, widthSegments: 6,
              // glowing gold, an orange-red flush at the base
              color: 0xffb400, throatColor: 0xd0400a, throatLength: 0.24,
              tipColor: 0xffcc2a, tipAmount: 0.4, ribColor: 0xffd040, ribStrength: 0.15,
              edgeDarken: 0.1, veinStrength: 0.15, veinCount: 4, mottle: 0.04,
              emissive: 0x2e1600, selfGlow: 0.28,
              growStart: [0.1, 0.6], openLag: 0.28 },
    bracts: { count: 12, length: 0.07, maxWidth: 0.03, widthPeak: 0.4,
              widthExponent: 0.9, tipRound: 0, tipStretch: 1, cup: 0.3,
              curlExponent: 1.8, edgeRippleAmp: 0, ringRadius: 0.06, fringe: 0,
              color: 0x4a7a32, throatColor: 0x3a6428, throatLength: 0.3,
              tipColor: 0x6a9a40, tipAmount: 0.5, ribColor: 0x5b9440, ribStrength: 0.2,
              edgeDarken: 0.15, veinStrength: 0.04, veinCount: 1, mottle: 0.05,
              emissive: 0x081404, selfGlow: 0,
              budTilt: -15, budRecurve: -100, openTilt: 120, openRecurve: 15, openBy: 0.4 },
    // the "black eye": a tall chocolate-black cone
    center: { type: 'disk', radius: 0.065, count: 240, dome: 0.085,
              innerColor: 0x060302, color: 0x0c0603, outerColor: 0x241006,
              outerFraction: 0.18 },
    stamens: { count: 0 },
    stemLeaves: { simple: true, perBranch: [3, 2, 1], startAt: 0.12, endAt: 0.7,
                  petioleTiltDeg: 48, petioleLength: 0.02, petioleRadius: 0.004,
                  petioleColor: 0x4f6e33, recurve: 25, fringe: 0,
                  growStart: null, openLag: 0,
                  length: 0.26, maxWidth: 0.075, widthPeak: 0.42, widthExponent: 0.75,
                  tipRound: 0.1, tipStretch: 1.03, cup: 0.3, curlExponent: 1.5,
                  edgeRippleAmp: 0.003, edgeRippleFreq: 3,
                  lengthSegments: 10, widthSegments: 5,
                  color: 0x3e6e30, throatColor: 0x4a7a38, throatLength: 0.1,
                  tipColor: 0x36642c, tipAmount: 0.4, ribColor: 0x7aa860, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.06, veinCount: 3, mottle: 0.06,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: -10, recurve: -50, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 20,  recurve: -25, petalSpin: 4,  stamen: 0 },
      arch:   { petalTilt: 72,  recurve: -5,  petalSpin: 8,  stamen: 0 },
      full:   { petalTilt: 104, recurve: 12,  petalSpin: 10, stamen: 0 },  // rays droop a little
      settle: { petalTilt: 102, recurve: 10,  petalSpin: 10, stamen: 0 },
    },
    glow: { strength: 0.5, radius: 0.5, threshold: 0.28 },
    camera: { position: [0, 2.0, 5.8], lookAt: [0, 0.7, 0] },
  } },

  // Delphinium elatum: towering dense spikes that open from the bottom up
  // and taper to a point of tight buds. Each flower: 5 broad petal-like
  // sepals (the upper one longer — the spur) in glowing cobalt with a mauve
  // flush, around a dark velvety "bee". Deeply cut hand-shaped leaves on the
  // lower stems.
  delphinium: { label: 'Delphinium', params: {
    plant: { seed: 73, generations: 2, trunkLength: 0.3, lengthDecay: 4,
             trunkSplits: 3, lengthJitter: 0.2, spreadDeg: 13, curveJitter: 0.04,
             stemColor: 0x4d7a3e, stemRadius: 0.022, stemTaperPerGen: 0.9, stemSides: 8 },
    flowers: { scale: 1.3, maxFlowers: 3, floretsPerHead: 40, floretLayout: 'spike',
               spikeLength: 1.8, spikeTaper: 0.35, floretPedicel: 0.06,
               floretSpreadDeg: 74, pedicelRadius: 0.004, pedicelColor: 0x4d7a3e,
               stemAlignUpBias: 8, budScale: 0.4,
               spikeBloomLag: 0.6 },            // tip stays a point of buds
    petals: { count: 5, length: 0.09, maxWidth: 0.07,
              zygo: [ { az: 180, len: 1.18, wid: 0.95 },   // upper sepal (spur side)
                      { az: 108, len: 1, wid: 1 }, { az: -108, len: 1, wid: 1 },
                      { az: 36,  len: 1, wid: 1 }, { az: -36,  len: 1, wid: 1 } ],
              widthPeak: 0.58, widthExponent: 0.65, tipRound: 0.75, tipStretch: 1,
              cup: 0.2, curlExponent: 2, edgeRippleAmp: 0.003, edgeRippleFreq: 1.5,
              lengthSegments: 10, widthSegments: 6,
              // glowing cobalt, lighter sky-blue tips, a mauve flush at the base
              color: 0x2a5af0, throatColor: 0x6a3ab0, throatLength: 0.3,
              tipColor: 0x6a9cff, tipAmount: 0.55, ribColor: 0x8ab0ff, ribStrength: 0.25,
              edgeDarken: 0.1, veinStrength: 0.1, veinCount: 4, mottle: 0.04,
              emissive: 0x08143a, selfGlow: 0.3, openLag: 0.08 },
    // the dark velvety "bee" in the middle
    center: { type: 'disk', radius: 0.024, count: 24, dome: 0.024,
              innerColor: 0x120c08, color: 0x1e140c, outerColor: 0x2a1e12,
              outerFraction: 0 },
    stamens: { count: 0 },
    // deeply cut, hand-shaped leaves on the lower stems
    stemLeaves: { perBranch: [2, 3], startAt: 0.05, endAt: 0.35, zygo: null,
                  petioleTiltDeg: 52, petioleLength: 0.18, subLength: 0.02,
                  splitDeg: 46, leafletSplitDeg: 20, petioleRadius: 0.005,
                  petioleColor: 0x4d7a3e, recurve: 25, openLag: 0,
                  length: 0.2, maxWidth: 0.05, widthPeak: 0.5, widthExponent: 0.8,
                  tipRound: 0.1, tipStretch: 1.03, cup: 0.3, curlExponent: 1.5,
                  edgeRippleAmp: 0.004, edgeRippleFreq: 3, lengthSegments: 8, widthSegments: 4,
                  color: 0x3a7432, throatColor: 0x4a7a38, throatLength: 0.1,
                  tipColor: 0x346a2e, tipAmount: 0.4, ribColor: 0x6a9a50, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.04, veinCount: 2, mottle: 0.05,
                  emissive: 0x081a08, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 4,  recurve: -30, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 20, recurve: -10, petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 60, recurve: 0,   petalSpin: 10, stamen: 0 },
      full:   { petalTilt: 82, recurve: 6,   petalSpin: 12, stamen: 0 },
      settle: { petalTilt: 80, recurve: 5,   petalSpin: 12, stamen: 0 },
    },
    glow: { strength: 0.9, radius: 0.5, threshold: 0.28 },
    camera: { position: [0, 1.4, 7.0], lookAt: [0, 0.7, 0] },
  } },

  // common lilac (Syringa vulgaris): a woody shrub thick with smooth
  // heart-shaped leaves; plump, fluffy cone-shaped panicles that nod
  // slightly outward, packed with small four-lobed lavender flowers that
  // open from the bottom up, the tips still in bud; a pair of leaves right
  // under each panicle
  lilac: { label: 'Lilac', params: {
    plant: { seed: 79, generations: 3, trunkLength: 1.1, lengthDecay: 0.82,
             trunkSplits: 3, childrenMin: 2, childrenMax: 2, spreadDeg: 40,
             lengthJitter: 0.2, curveJitter: 0.16, stemColor: 0x6a5a48, stemRadius: 0.032,
             stemTaperPerGen: 0.74, stemSides: 8, segmentsPerBranch: 12 },
    flowers: { scale: 1.35, maxFlowers: 6, floretsPerHead: 110, floretLayout: 'spike',
               spikeLength: 0.62, spikeTaper: 0.2, spikeArch: 18, floretPedicel: 0.15,
               floretSpreadDeg: 62, pedicelRadius: 0.003, pedicelColor: 0x8a72b0,
               stemAlignUpBias: 2.2, budScale: 0.5,
               spikeBloomLag: 0.5 },            // the tip stays in bud
    petals: { count: 4, length: 0.058, maxWidth: 0.052,
              widthPeak: 0.6, widthExponent: 0.65, tipRound: 0.85, tipStretch: 1,
              cup: 0.35, curlExponent: 2, edgeRippleAmp: 0,
              lengthSegments: 5, widthSegments: 4,
              // glowing lavender, a deeper violet heart, paler tips
              color: 0xb48ae6, throatColor: 0x7a4ac0, throatLength: 0.3,
              tipColor: 0xd4b8f4, tipAmount: 0.5, ribColor: 0xc8a8f0, ribStrength: 0.15,
              edgeDarken: 0.06, veinStrength: 0, mottle: 0.06,
              emissive: 0x1e0e36, selfGlow: 0.3 },
    stamens: { count: 0 },
    // smooth heart-shaped leaves in pairs along the branches...
    stemLeaves: { simple: true, perBranch: [2, 3, 3], startAt: 0.15, endAt: 0.85,
                  petioleTiltDeg: 52, petioleLength: 0.06, petioleRadius: 0.004,
                  petioleColor: 0x4a6a30, recurve: 22,
                  length: 0.26, maxWidth: 0.22, heartLobe: 0.03,
                  widthPeak: 0.32, widthExponent: 0.6, tipRound: 0, tipStretch: 1.02,
                  cup: 0.3, curlExponent: 1.4, edgeRippleAmp: 0.002, edgeRippleFreq: 1,
                  lengthSegments: 12, widthSegments: 8,
                  color: 0x3a7a36, throatColor: 0x447e3a, throatLength: 0.1,
                  tipColor: 0x326c2e, tipAmount: 0.4, ribColor: 0x7aa860, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.08, veinCount: 3, mottle: 0.04,
                  emissive: 0x0a200a, selfGlow: 0 },
    // ...and one pair right under each panicle
    headLeaves: { count: 2, drop: 0.02, tiltDeg: 100, recurve: 20,
                  length: 0.2, maxWidth: 0.17, heartLobe: 0.025,
                  widthPeak: 0.32, widthExponent: 0.6, tipRound: 0, tipStretch: 1.02,
                  cup: 0.3, curlExponent: 1.4, edgeRippleAmp: 0.002, edgeRippleFreq: 1,
                  lengthSegments: 12, widthSegments: 8,
                  color: 0x3a7a36, throatColor: 0x447e3a, throatLength: 0.1,
                  tipColor: 0x326c2e, tipAmount: 0.4, ribColor: 0x7aa860, ribStrength: 0.4,
                  edgeDarken: 0.15, veinStrength: 0.08, veinCount: 3, mottle: 0.04,
                  emissive: 0x0a200a, selfGlow: 0 },
    bloomPoses: {
      bud:    { petalTilt: 4,  recurve: -30, petalSpin: 0,  stamen: 0 },
      lift:   { petalTilt: 25, recurve: -10, petalSpin: 6,  stamen: 0 },
      arch:   { petalTilt: 65, recurve: 0,   petalSpin: 10, stamen: 0 },
      full:   { petalTilt: 86, recurve: 8,   petalSpin: 12, stamen: 0 },
      settle: { petalTilt: 84, recurve: 6,   petalSpin: 12, stamen: 0 },
    },
    glow: { strength: 0.85, radius: 0.5, threshold: 0.3 },
    camera: { position: [0, 1.8, 6.4], lookAt: [0, 0.7, 0] },
  } },
};

function mergeInto(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (value && typeof value === 'object' && !Array.isArray(value) &&
        target[key] && typeof target[key] === 'object') {
      mergeInto(target[key], value);
    } else {
      target[key] = value;
    }
  }
}

// Two ways to run this file:
//  - standalone (index.html): full page with renderer, webcam, HUD
//  - library: import('./flower-engine.js?lib=1&flower=rose&slot=x') only
//    BUILDS the plant and exports it; the importer owns renderer, camera and
//    hands. Every distinct URL is a fresh module instance = one more plant.
const engineParams = new URL(import.meta.url).searchParams;
const LIB = engineParams.has('lib');
const urlParams = LIB ? engineParams : new URLSearchParams(location.search);

const requestedFlower = urlParams.get('flower');
const flowerKey = SPECIES[requestedFlower] ? requestedFlower : 'spiderlily';
mergeInto(PARAMS, SPECIES[flowerKey].params);

const flowerPicker = document.getElementById('flowerPicker');
if (!LIB) {
  for (const [key, species] of Object.entries(SPECIES)) {
    flowerPicker.add(new Option(species.label, key, false, key === flowerKey));
  }
  flowerPicker.addEventListener('change', () => {
    location.search = '?flower=' + flowerPicker.value;   // rebuild for the new species
  });
}

/* =========================================================================
   BLOOM TIMELINE (anime.js) — the heart of the choreography.
   bloomState holds the live pose; the timeline keyframes it through the
   reference's 18 frames over a virtual 1800ms. Hand input (or the debug
   cycle) SCRUBS this timeline via .seek(), so the stages always play in
   order, forward or backward, at whatever speed you move.
   ========================================================================= */
const BLOOM_TIMELINE_MS = 1800;             // 100 "ms" per reference frame
const poses = PARAMS.bloomPoses;
const bloomState = { ...poses.bud };

const bloomTimeline = anime.timeline({ autoplay: false, easing: 'easeInOutQuad' });
bloomTimeline
  // frames 02-04: the petals begin to separate atop their pedicels
  .add({ targets: bloomState,
         petalTilt: poses.lift.petalTilt, recurve: poses.lift.recurve,
         petalSpin: poses.lift.petalSpin,
         duration: 350, easing: 'easeInOutCubic' }, 150)
  // frames 05-06: the corolla ROTATES open while petals arch and curl back
  .add({ targets: bloomState,
         petalTilt: poses.arch.petalTilt, recurve: poses.arch.recurve,
         petalSpin: poses.arch.petalSpin,
         duration: 300, easing: 'easeInOutQuad' }, 500)
  // frames 07-11: petals reach full recurve...
  .add({ targets: bloomState,
         petalTilt: poses.full.petalTilt, recurve: poses.full.recurve,
         petalSpin: poses.full.petalSpin,
         duration: 400, easing: 'easeOutCubic' }, 800)
  // ...the stamens grow WITH the bloom: emerging from bloom ≈ 0.24 and
  // already substantial by ≈ 0.38, lengthening all the way to the settle.
  // bloomState.stamen is the MASTER progress; each stamen also has its
  // own growDelay, so they lengthen individually
  .add({ targets: bloomState, stamen: poses.full.stamen,
         duration: 920, easing: 'easeOutCubic' }, 430)
  // frames 12-16: everything settles / relaxes slightly
  .add({ targets: bloomState,
         petalTilt: poses.settle.petalTilt, recurve: poses.settle.recurve,
         petalSpin: poses.settle.petalSpin, stamen: poses.settle.stamen,
         duration: 350, easing: 'easeInOutSine' }, 1350)
  // frames 17-18: hold (dead time to the end of the timeline)
  .add({ targets: bloomState, stamen: poses.settle.stamen, duration: 100 }, 1700);

function bloomStageName(bloomAmount) {
  const virtualTime = bloomAmount * BLOOM_TIMELINE_MS;
  if (virtualTime < 150)  return 'tight bud';
  if (virtualTime < 500)  return 'petals lift & separate';
  if (virtualTime < 800)  return 'petals arch & curl';
  if (virtualTime < 1350) return 'stamens extend';
  if (virtualTime < 1700) return 'bloom settles';
  return 'full bloom hold';
}

/* =========================================================================
   SEEDED RANDOM — deterministic plant shape (same every reload)
   ========================================================================= */
function makeSeededRandom(seed) {
  let state = seed >>> 0;
  return function seededRandom() {
    state |= 0; state = state + 0x6D2B79F5 | 0;
    let temp = Math.imul(state ^ state >>> 15, 1 | state);
    temp = temp + Math.imul(temp ^ temp >>> 7, 61 | temp) ^ temp;
    return ((temp ^ temp >>> 14) >>> 0) / 4294967296;
  };
}

/* =========================================================================
   RENDERER / SCENE
   ========================================================================= */
// corner layout: flowers use the full window (set a fraction here + CSS
// heights to carve out a bottom camera band instead)
const CAMERA_BAND_FRACTION = 0;
const flowerViewHeight = () =>
  Math.round(window.innerHeight * (1 - CAMERA_BAND_FRACTION));

const scene = new THREE.Scene();          // library mode: built but never rendered
scene.background = new THREE.Color(0x000000);
let flowerCanvas, renderer, camera, orbitControls, composer, bloomPass;
if (!LIB) {
  flowerCanvas = document.getElementById('flowerCanvas');
  renderer = new THREE.WebGLRenderer({ canvas: flowerCanvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, flowerViewHeight());


  camera = new THREE.PerspectiveCamera(
    PARAMS.camera.fov, window.innerWidth / flowerViewHeight(), 0.1, 100);
  camera.position.set(...PARAMS.camera.position);
  camera.lookAt(new THREE.Vector3(...PARAMS.camera.lookAt));

  // drag to orbit, scroll to zoom, right-drag to pan
  orbitControls = new OrbitControls(camera, flowerCanvas);
  orbitControls.target.set(...PARAMS.camera.lookAt);
  orbitControls.enableDamping = true;
  orbitControls.dampingFactor = 0.08;
  // slow turntable — pauses while you drag, resumes after
  orbitControls.autoRotate = true;
  orbitControls.autoRotateSpeed = 0.5;   // 2.0 = one full turn per 30s

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, flowerViewHeight()),
    PARAMS.glow.strength, PARAMS.glow.radius, PARAMS.glow.threshold);
  composer.addPass(bloomPass);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / flowerViewHeight();
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, flowerViewHeight());
    composer.setSize(window.innerWidth, flowerViewHeight());
  });
}

/* =========================================================================
   PLANT — recursive branching skeleton. Dashed green lines; umbel flower
   heads sit on the final tips.
   ========================================================================= */
const plantGroup = new THREE.Group();
scene.add(plantGroup);

const stemMaterial = new THREE.MeshStandardMaterial({
  color: PARAMS.plant.stemColor,
  roughness: 0.75,
  metalness: 0,
});

const branches = [];      // { line, generation, pointCount }
const flowerAnchors = []; // { position, quaternion, generation }

(function buildPlant() {
  const randomFn = makeSeededRandom(PARAMS.plant.seed);
  const conf = PARAMS.plant;

  function growBranch(startPoint, direction, length, generation, parentIndex,
                      subtreeIndex) {
    const points = [];
    const currentPoint = startPoint.clone();
    const currentDir = direction.clone().normalize();
    const stepLength = length / conf.segmentsPerBranch;
    points.push(currentPoint.clone());
    for (let stepIndex = 0; stepIndex < conf.segmentsPerBranch; stepIndex++) {
      const jitter = new THREE.Vector3(
        (randomFn() - 0.5), (randomFn() - 0.5) * 0.4, (randomFn() - 0.5))
        .multiplyScalar(conf.curveJitter * stepLength);
      currentDir.add(jitter.multiplyScalar(0.6)).normalize();
      currentDir.y += 0.06 * (1 - generation / conf.generations);
      currentDir.y -= conf.gravity * (generation / conf.generations);
      currentDir.normalize();
      currentPoint.addScaledVector(currentDir, stepLength);
      points.push(currentPoint.clone());
    }

    // solid green stalk: a tapered tube along the branch curve
    const branchCurve = new THREE.CatmullRomCurve3(points);
    const branchRadius = PARAMS.plant.stemRadius *
      Math.pow(PARAMS.plant.stemTaperPerGen, generation);
    const geometry = new THREE.TubeGeometry(
      branchCurve, conf.segmentsPerBranch * 2, branchRadius, conf.stemSides, false);
    const stemMesh = new THREE.Mesh(geometry, stemMaterial);
    plantGroup.add(stemMesh);
    const branchIndex = branches.length;
    branches.push({ stemMesh, generation, indexCount: geometry.index.count, points,
                    parentIndex });

    const endPoint = points[points.length - 1];
    const endDir = currentDir.clone();

    if (generation < conf.generations - 1) {
      // the TRUNK splits into one subtree per flower, spread EVENLY around
      // the circle (120° apart for 3) — so the flower groups form a
      // TRIANGLE in plan view instead of lining up in a plane
      const childCount = generation === 0 ?
        (conf.trunkSplits ?? PARAMS.flowers.maxFlowers) :
        conf.childrenMin +
        Math.floor(randomFn() * (conf.childrenMax - conf.childrenMin + 1));
      const ringPhase = randomFn() * Math.PI * 2;
      for (let childIndex = 0; childIndex < childCount; childIndex++) {
        const azimuth = ringPhase +
          (childIndex / childCount) * Math.PI * 2 + (randomFn() - 0.5) * 0.3;
        const spread = THREE.MathUtils.degToRad(conf.spreadDeg * (0.6 + randomFn() * 0.8));
        const perpAxis = new THREE.Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
          .cross(endDir).normalize();
        const childDir = endDir.clone().applyAxisAngle(perpAxis, spread);
        // jitter only draws a random number when enabled, so species
        // without it keep their exact seeded shape
        const lengthJitter = conf.lengthJitter ?
          1 + (randomFn() - 0.5) * 2 * conf.lengthJitter : 1;
        growBranch(endPoint, childDir, length * conf.lengthDecay * lengthJitter,
                   generation + 1,
                   branchIndex,
                   generation === 0 ? childIndex : subtreeIndex);
      }
    } else {
      const faceQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0), endDir);
      const jitterQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(
        THREE.MathUtils.degToRad((randomFn() - 0.5) * 2 * PARAMS.flowers.faceJitterDeg),
        randomFn() * Math.PI * 2,
        THREE.MathUtils.degToRad((randomFn() - 0.5) * 2 * PARAMS.flowers.faceJitterDeg)));
      faceQuat.multiply(jitterQuat);
      flowerAnchors.push({ position: endPoint.clone(), quaternion: faceQuat,
                           generation, tipBranchIndex: branchIndex,
                           subtreeIndex });
    }
  }

  growBranch(new THREE.Vector3(0, -1.6, 0), new THREE.Vector3(0, 1, 0),
             conf.trunkLength, 0, -1, -1);
})();

/* =========================================================================
   PETAL GEOMETRY — one geometry PER FLOWER HEAD (heads bloom individually),
   rebuilt each frame from that head's recurve value. Narrow blade whose
   spine progressively curls; negative recurve curls INWARD (the tight bud),
   positive curls BACK.
   ========================================================================= */
function createPetalGeometry(conf = PARAMS.petals) {
  const geometry = new THREE.BufferGeometry();
  const vertexCount = (conf.lengthSegments + 1) * (conf.widthSegments + 1);
  geometry.setAttribute('position',
    new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3));
  // layered vertex colours: throat colour at the base -> body -> tip
  // colour, a soft midrib, darker edges, faint lengthwise veins and a
  // touch of mottle
  const shadeColors = new Float32Array(vertexCount * 3);
  const bodyColor = new THREE.Color(conf.color);
  const throatColor = new THREE.Color(conf.throatColor);
  const tipColor = new THREE.Color(conf.tipColor);
  const ribColor = new THREE.Color(conf.ribColor);
  const spotColor = new THREE.Color(conf.spotColor);
  const shade = new THREE.Color();
  let colorIndex = 0;
  for (let row = 0; row <= conf.lengthSegments; row++) {
    const lengthT = row / conf.lengthSegments;
    for (let col = 0; col <= conf.widthSegments; col++) {
      const widthT = col / conf.widthSegments - 0.5;
      const edgeness = Math.abs(widthT) * 2;
      const throat = Math.pow(Math.max(0, 1 - lengthT / conf.throatLength), 1.6);
      const rib = Math.exp(-Math.pow(widthT / 0.13, 2));
      const veins = 1 + conf.veinStrength * Math.sin(widthT * Math.PI * 2 * conf.veinCount)
        * Math.sin(Math.min(1, lengthT * 1.2) * Math.PI);
      const mottle = 1 + (((Math.sin(lengthT * 91.7 + widthT * 47.3)
        * 43758.5453) % 1 + 1) % 1 - 0.5) * 2 * conf.mottle;
      shade.copy(bodyColor)
        .lerp(throatColor, throat)
        .lerp(tipColor, conf.tipAmount * Math.pow(lengthT, 2.2))
        .lerp(ribColor, conf.ribStrength * rib * (1 - lengthT))
        .multiplyScalar((1 - conf.edgeDarken * edgeness) * veins * mottle);
      if (conf.spotDensity > 0 && lengthT > conf.spotRange[0] &&
          lengthT < conf.spotRange[1] && edgeness < 0.8) {
        const spotHash = ((Math.sin(row * 12.9898 + col * 78.233) * 43758.5453) % 1 + 1) % 1;
        if (spotHash > 1 - conf.spotDensity) shade.copy(spotColor);
      }
      shadeColors[colorIndex++] = shade.r;
      shadeColors[colorIndex++] = shade.g;
      shadeColors[colorIndex++] = shade.b;
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(shadeColors, 3));
  const indices = [];
  for (let row = 0; row < conf.lengthSegments; row++) {
    for (let col = 0; col < conf.widthSegments; col++) {
      const cornerA =  row      * (conf.widthSegments + 1) + col;
      const cornerB = (row + 1) * (conf.widthSegments + 1) + col;
      indices.push(cornerA, cornerB, cornerA + 1, cornerB, cornerB + 1, cornerA + 1);
    }
  }
  geometry.setIndex(indices);
  return geometry;
}

function updatePetalGeometry(petalGeometry, recurveDeg, conf = PARAMS.petals) {
  const positions = petalGeometry.attributes.position.array;
  const recurveRad = THREE.MathUtils.degToRad(recurveDeg);

  let writeIndex = 0;
  let spineY = 0, spineZ = 0, spineAngle = 0;
  const stepLen = conf.length / conf.lengthSegments;

  for (let row = 0; row <= conf.lengthSegments; row++) {
    const lengthT = row / conf.lengthSegments;
    // outline: sine rise to the widest point, then a pointed (cosine) or
    // round (ellipse) close toward the tip
    const along = Math.min(1, lengthT * conf.tipStretch);
    let outline;
    if (along < conf.widthPeak) {
      outline = Math.sin(Math.PI / 2 * along / conf.widthPeak);
      if (conf.heartLobe) outline = 0.55 + 0.45 * outline;   // wide heart base
    } else {
      const pastPeak = (along - conf.widthPeak) / (1 - conf.widthPeak);
      outline = THREE.MathUtils.lerp(Math.cos(Math.PI / 2 * pastPeak),
        Math.sqrt(Math.max(0, 1 - pastPeak * pastPeak)), conf.tipRound);
    }
    const widthProfile = Math.max(0, outline) ** conf.widthExponent;
    const halfWidth = conf.maxWidth * widthProfile * 0.5;

    for (let col = 0; col <= conf.widthSegments; col++) {
      const widthT = col / conf.widthSegments - 0.5;
      const edgeness = Math.abs(widthT) * 2;
      const ripple = conf.edgeRippleAmp * edgeness *
        Math.sin(lengthT * conf.edgeRippleFreq * Math.PI * 2);
      // fringed tip: teeth pull some columns back along the spine
      const notch = conf.fringe * Math.max(0, (lengthT - 0.75) / 0.25) *
        (1 - Math.abs(Math.cos(widthT * Math.PI * conf.fringeTeeth)));
      // heart lobes: the base's edges swing back past the attachment point
      const lobe = notch + conf.heartLobe * edgeness ** 1.5 * (1 - lengthT) ** 3;
      positions[writeIndex++] = widthT * 2 * halfWidth;
      positions[writeIndex++] = spineY - lobe * Math.cos(spineAngle);
      positions[writeIndex++] = spineZ + ripple - lobe * Math.sin(spineAngle) -
        conf.cup * edgeness * edgeness * halfWidth;
    }
    // curl concentrated toward the tip: base stays straight, end curls into a
    // C — positive recurve curls the tip DOWN/outward (away from the stamens)
    spineAngle = recurveRad * Math.pow(lengthT, conf.curlExponent);
    spineY += Math.cos(spineAngle) * stepLen;
    spineZ += Math.sin(spineAngle) * stepLen;
  }
  petalGeometry.attributes.position.needsUpdate = true;
  petalGeometry.computeVertexNormals();
}

const petalMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,      // the colour lives in the vertex colours
  emissive: PARAMS.petals.emissive,
  side: THREE.DoubleSide,
  roughness: PARAMS.petals.roughness,
  metalness: 0.0,
  vertexColors: true,
});
addSelfGlow(petalMaterial, PARAMS.petals.selfGlow);

// the material glows in its own (vertex) colours: throat, tip, veins...
function addSelfGlow(material, amount) {
  if (amount > 0 && material.vertexColors) {
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' +
        `totalEmissiveRadiance += vColor.rgb * ${amount.toFixed(3)};`);
    };
  }
  return material;
}

/* =========================================================================
   FLOWER CENTRE — optional: a Fibonacci-packed seed disk (sunflower,
   dahlia) or the lotus's flat-topped receptacle with sunken seeds.
   ========================================================================= */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));   // 137.5°
const centerMaterial = new THREE.MeshStandardMaterial({ roughness: 0.9 });

// `count` dots spread over a disk at the golden angle (sunflower packing)
function dotField(count, radius, dotRadius, heightAt, colorAt, squash = 1,
                  material = centerMaterial) {
  const dots = new THREE.InstancedMesh(
    new THREE.SphereGeometry(dotRadius, 6, 4), material, count);
  const matrix = new THREE.Matrix4();
  for (let dotIndex = 0; dotIndex < count; dotIndex++) {
    const radial = Math.sqrt((dotIndex + 0.5) / count);
    const angle = dotIndex * GOLDEN_ANGLE;
    matrix.makeScale(1, squash, 1).setPosition(
      radius * radial * Math.cos(angle), heightAt(radial),
      radius * radial * Math.sin(angle));
    dots.setMatrixAt(dotIndex, matrix);
    dots.setColorAt(dotIndex, colorAt(radial));
  }
  return dots;
}

function createCenter() {
  const conf = PARAMS.center;
  if (conf.type === 'strelitzia') return createStrelitziaHead(conf);
  const centerGroup = new THREE.Group();
  if (conf.type === 'disk') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(conf.radius, conf.radius * 0.9, 0.02, 32),
      new THREE.MeshStandardMaterial({ color: conf.color, roughness: 0.9 }));
    base.position.y = -0.01;
    centerGroup.add(base);
    const innerColor = new THREE.Color(conf.innerColor);
    const bodyColor = new THREE.Color(conf.color);
    const outerColor = new THREE.Color(conf.outerColor);
    const ringStart = 1 - conf.outerFraction;
    centerGroup.add(dotField(conf.count, conf.radius,
      0.9 * conf.radius / Math.sqrt(conf.count),
      (radial) => conf.dome * (1 - radial * radial),
      (radial) => radial > ringStart ? outerColor :
        innerColor.clone().lerp(bodyColor, radial / ringStart)));
  } else if (conf.type === 'pod') {
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(conf.radiusTop, conf.radiusBottom, conf.height, 28),
      new THREE.MeshStandardMaterial({ color: conf.color, roughness: 0.8,
        emissive: conf.emissive ?? 0x000000 }));
    pod.position.y = conf.height / 2;
    centerGroup.add(pod);
    const seedColor = new THREE.Color(conf.seedColor);
    centerGroup.add(dotField(conf.seedCount, conf.radiusTop * 0.72,
      conf.radiusTop * 0.11, () => conf.height + 0.002, () => seedColor, 0.45));
    if (conf.stigmaColor) {
      // a small unlit stigma crowning each seed, so they glow like the stamens
      const stigmaColor = new THREE.Color(conf.stigmaColor);
      centerGroup.add(dotField(conf.seedCount, conf.radiusTop * 0.72,
        conf.radiusTop * 0.045, () => conf.height + 0.006, () => stigmaColor, 0.8,
        new THREE.MeshBasicMaterial()));
    }
  } else if (conf.type === 'cup') {
    // open trumpet flaring from base to a ruffled rim, coloured base -> rim
    const cupGeometry = new THREE.CylinderGeometry(
      conf.radiusRim, conf.radiusBase, conf.height, 48, 6, true);
    const positions = cupGeometry.attributes.position;
    const cupColors = new Float32Array(positions.count * 3);
    const baseColor = new THREE.Color(conf.color);
    const rimColor = new THREE.Color(conf.rimColor);
    const tint = new THREE.Color();
    for (let vertexIndex = 0; vertexIndex < positions.count; vertexIndex++) {
      const rimT = positions.getY(vertexIndex) / conf.height + 0.5;
      const angle = Math.atan2(positions.getZ(vertexIndex), positions.getX(vertexIndex));
      const flare = 1 + conf.ruffle / conf.radiusRim *
        Math.sin(angle * conf.ruffleFreq) * rimT ** 3;
      positions.setX(vertexIndex, positions.getX(vertexIndex) * flare);
      positions.setZ(vertexIndex, positions.getZ(vertexIndex) * flare);
      tint.copy(baseColor).lerp(rimColor, rimT ** 2).toArray(cupColors, vertexIndex * 3);
    }
    cupGeometry.setAttribute('color', new THREE.BufferAttribute(cupColors, 3));
    cupGeometry.computeVertexNormals();
    const cup = new THREE.Mesh(cupGeometry, new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: 0.5,
      emissive: PARAMS.petals.emissive }));
    cup.position.y = conf.height / 2;
    centerGroup.add(cup);
  }
  return centerGroup;
}

/* =========================================================================
   BIRD OF PARADISE HEAD — Strelitzia's head is too unlike a radial flower
   for the petal engine, so it has its own builder (center type
   'strelitzia'). The stalk bends through a short neck into a horizontal,
   boat-shaped spathe (the beak). Florets rise one after another out of its
   top slit: each has 3 orange sepals fanned into a crest, a blue
   arrow-shaped tongue with a white style needle pointing forward, and a
   pale pink base. update(bloom) runs the opening every frame.
   ========================================================================= */
let strelitziaHeadCount = 0;

// a lofted blade along +Y: half-width widthAt(t), a V fold across the width
// (fold > 0 raises the centre line along the normal), the spine curling
// toward +Z by bend·t². colorAt(t, u) paints it (u = -1..1 across).
function makeBlade({ length, widthAt, fold = 0, bend = 0, rows = 22, cols = 12, colorAt }) {
  const positions = [];
  const colors = [];
  const indices = [];
  let spineY = 0;
  let spineZ = 0;
  const step = length / rows;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const angle = bend * t * t;
    const halfWidth = widthAt(t);
    for (let col = 0; col <= cols; col++) {
      const u = col / cols * 2 - 1;
      const lift = fold * halfWidth * (1 - Math.abs(u));
      positions.push(u * halfWidth, spineY - Math.sin(angle) * lift,
                     spineZ + Math.cos(angle) * lift);
      const shade = colorAt(t, u);
      colors.push(shade.r, shade.g, shade.b);
    }
    spineY += Math.cos(angle) * step;
    spineZ += Math.sin(angle) * step;
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const a = row * (cols + 1) + col;
      const b = a + cols + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createStrelitziaHead(conf) {
  // local helpers: the shared ones are defined later in the file
  const clamp01 = (value) => THREE.MathUtils.clamp(value, 0, 1);
  const smooth01 = (value) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
  const hex = (value) => new THREE.Color(value);
  const mix = (colorA, colorB, amount) => colorA.clone().lerp(colorB, clamp01(amount));
  const headGroup = new THREE.Group();
  const beakGroup = new THREE.Group();   // neck + beak + florets; pitches down as it matures
  beakGroup.rotation.order = 'YZX';
  beakGroup.rotation.y = THREE.MathUtils.degToRad(
    conf.azimuths[strelitziaHeadCount++ % conf.azimuths.length]);
  headGroup.add(beakGroup);

  // neck: the stalk curving over into the beak, flushing red at the bend
  const neckEnd = new THREE.Vector3(conf.neckReach, conf.neckRise, 0);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, conf.neckRise * 0.6, 0),
    new THREE.Vector3(conf.neckReach * 0.4, conf.neckRise, 0), neckEnd]),
    16, conf.neckRadius, 8, false),
    addSelfGlow(new THREE.MeshStandardMaterial({ color: conf.neckColor, roughness: 0.5 }), 0));
  beakGroup.add(neck);

  // beak: long boat (keel down, pointed tip turned slightly up), iridescent
  // across its width — blue-violet keel, green flanks, magenta upper edges,
  // a thin orange rim — and reddish where it leaves the neck
  const keel = hex(conf.beakKeel);
  const flank = hex(conf.beakFlank);
  const upper = hex(conf.beakUpper);
  const rim = hex(conf.beakRim);
  const base = hex(conf.beakBase);
  const beakGeometry = makeBlade({
    length: conf.beakLength, fold: -conf.beakDepth, bend: conf.beakUpturn, rows: 28, cols: 16,
    widthAt: (t) => conf.beakWidth * Math.pow(Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.78)), 0.75),
    colorAt: (t, u) => {
      const side = Math.abs(u);
      let shade = side < 0.4 ? mix(keel, flank, side / 0.4) :
        side < 0.78 ? mix(flank, upper, (side - 0.4) / 0.38) : mix(upper, rim, (side - 0.78) / 0.16);
      shade = mix(shade, base, (1 - t / 0.14) * 0.8);
      return shade.multiplyScalar(1 - 0.25 * t * t);
    } });
  // blade +Y -> beak direction +X, blade normal +Z -> up (+Y)
  beakGeometry.applyMatrix4(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  const beak = new THREE.Mesh(beakGeometry, addSelfGlow(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.35 }), conf.beakGlow));
  beak.position.copy(neckEnd);
  beakGroup.add(beak);

  // shared floret parts
  const sepalPale = hex(conf.sepalBase);
  const sepalBody = hex(conf.sepalColor);
  const sepalTip = hex(conf.sepalTip);
  const sepalGeometry = makeBlade({
    length: conf.sepalLength, fold: 0.6, bend: -0.12, rows: 22, cols: 8,
    widthAt: (t) => conf.sepalWidth * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.02)), 0.9) *
      (1 - 0.25 * t),
    colorAt: (t, u) => mix(mix(sepalPale, sepalBody, t / 0.3), sepalTip, (t - 0.45) / 0.55)
      .multiplyScalar(1 - 0.12 * Math.abs(u) + 0.08 * (1 - Math.abs(u))) });
  const tongueDeep = hex(conf.tongueBase);
  const tongueBody = hex(conf.tongueColor);
  const tongueEdge = hex(conf.tongueEdge);
  const tongueGeometry = makeBlade({
    length: conf.tongueLength, fold: 0.8, bend: 0.1, rows: 20, cols: 8,
    // an arrowhead: widest just past the middle, then a sharp point
    widthAt: (t) => conf.tongueWidth * (t < 0.58 ?
      Math.pow(Math.sin(Math.PI / 2 * t / 0.58), 0.7) : Math.pow(1 - (t - 0.58) / 0.42, 1.3)),
    colorAt: (t, u) => mix(mix(tongueDeep, tongueBody, t / 0.4), tongueEdge, Math.abs(u) - 0.4) });
  const sepalMaterial = addSelfGlow(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.45 }), conf.sepalGlow);
  const tongueMaterial = addSelfGlow(new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.3 }), conf.tongueGlow);
  const styleGeometry = new THREE.CylinderGeometry(0.0012, 0.0028, conf.styleLength, 5)
    .translate(0, conf.styleLength / 2, 0);
  const styleMaterial = new THREE.MeshBasicMaterial({ color: conf.styleColor });
  // a short flared pink-white cup the floret's sepals grow out of
  const sheathGeometry = new THREE.CylinderGeometry(0.017, 0.008, 0.026, 12, 1, true)
    .translate(0, 0.013, 0);
  const sheathMaterial = addSelfGlow(new THREE.MeshStandardMaterial({
    color: conf.sheathColor, side: THREE.DoubleSide, roughness: 0.5 }), 0.25);

  // a part on a pivot: the blade points along the pivot's +Y; the pivot's
  // z rotation leans it forward (toward the beak tip), x spreads it sideways
  const addPart = (parent, geometry, material) => {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'XZY';
    pivot.add(new THREE.Mesh(geometry, material));
    parent.add(pivot);
    return pivot;
  };

  const florets = conf.florets.map((floret, floretIndex) => {
    const floretGroup = new THREE.Group();
    floretGroup.position.set(neckEnd.x + conf.beakLength * floret.at, neckEnd.y + 0.004, 0);
    floretGroup.scale.setScalar(floret.size);
    beakGroup.add(floretGroup);
    const sheath = addPart(floretGroup, sheathGeometry, sheathMaterial);
    const sepals = floret.sepals.map((sepal) => {
      const pivot = addPart(floretGroup, sepalGeometry, sepalMaterial);
      pivot.position.y = 0.02;
      pivot.rotation.x = THREE.MathUtils.degToRad(sepal.spreadDeg);
      pivot.children[0].scale.set(1, sepal.len, sepal.len);
      return { pivot, leanRad: THREE.MathUtils.degToRad(sepal.leanDeg) };
    });
    const tongue = addPart(floretGroup, tongueGeometry, tongueMaterial);
    tongue.position.y = 0.018;
    tongue.rotation.x = THREE.MathUtils.degToRad(floret.tongueSpreadDeg);
    const style = new THREE.Mesh(styleGeometry, styleMaterial);
    style.position.y = conf.tongueLength * 0.97;
    tongue.add(style);
    return { floret, floretIndex, sheath, sepals, tongue };
  });

  headGroup.userData.update = (bloom) => {
    // the young beak points up, then lowers to horizontal
    beakGroup.rotation.z = THREE.MathUtils.lerp(conf.budPitch, 0, smooth01(bloom / 0.45));
    for (const { floret, sheath, sepals, tongue } of florets) {
      // sepals rise out of the slit, swinging up from lying along the beak
      const riseT = smooth01((bloom - floret.delay) / 0.5);
      const tongueT = smooth01((bloom - floret.delay - 0.1) / 0.45);
      sheath.scale.setScalar(Math.max(0.0001, Math.min(1, riseT * 1.5)));
      for (const { pivot, leanRad } of sepals) {
        pivot.rotation.z = -THREE.MathUtils.lerp(1.5, leanRad, Math.pow(riseT, 0.8));
        pivot.scale.setScalar(Math.max(0.0001, riseT));
      }
      tongue.rotation.z = -THREE.MathUtils.lerp(1.52, THREE.MathUtils.degToRad(floret.tongueLeanDeg),
        Math.pow(tongueT, 0.8));
      tongue.scale.setScalar(Math.max(0.0001, tongueT));
    }
  };
  headGroup.userData.update(0);
  return headGroup;
}

/* =========================================================================
   STAMEN GEOMETRY — built per STAMEN each frame (each filament has its own
   length/curvature so the fan looks organic). The filament dips slightly,
   then arcs progressively upward; the anther aligns with the tip tangent.
   ========================================================================= */
const stamenMaterial = new THREE.MeshBasicMaterial({ color: PARAMS.stamens.color });
const antherMaterial = new THREE.MeshBasicMaterial({ color: PARAMS.stamens.antherColor });
const antherGeometry = new THREE.SphereGeometry(PARAMS.stamens.antherSize, 6, 5);

function buildStamenGeometry(extendT) {
  const conf = PARAMS.stamens;
  const filamentLength = PARAMS.petals.length * conf.lengthRatio * extendT;

  if (filamentLength < 0.01) {
    return { geometry: new THREE.BufferGeometry(),
             tipPosition: new THREE.Vector3(), tipAngle: 0 };
  }

  // integrate the filament path: it runs along the pivot's +Y (its dome
  // direction), drifts gently outward (+Z = away from the head's axis),
  // then HOOKS back up (-Z side) right at the tip
  const stepCount = 16;
  const stepLength = filamentLength / stepCount;
  const outwardRad = THREE.MathUtils.degToRad(conf.outwardDeg);
  const hookRad = THREE.MathUtils.degToRad(conf.hookDeg);
  const pathPoints = [new THREE.Vector3(0, 0, 0)];
  const walker = new THREE.Vector3(0, 0, 0);
  let pathAngle = 0;
  for (let stepIndex = 1; stepIndex <= stepCount; stepIndex++) {
    const pathT = stepIndex / stepCount;
    pathAngle = outwardRad * pathT -
      hookRad * Math.pow(pathT, conf.hookSharpness);
    walker.y += Math.cos(pathAngle) * stepLength;
    walker.z += Math.sin(pathAngle) * stepLength;
    pathPoints.push(walker.clone());
  }
  const curve = new THREE.CatmullRomCurve3(pathPoints);
  const tipPosition = pathPoints[pathPoints.length - 1];
  const beforeTip = pathPoints[pathPoints.length - 2];
  const tipTangent = tipPosition.clone().sub(beforeTip);
  return {
    geometry: new THREE.TubeGeometry(curve, 24, conf.radius, 5, false),
    tipPosition: tipPosition.clone(),
    tipAngle: Math.atan2(tipTangent.z, tipTangent.y),   // aligns the anther
  };
}

// the filament shape is fixed — growth is animated per stamen via mesh
// scale, so ONE geometry serves every stamen on every flower (fast)
const stamenFullBuild = buildStamenGeometry(1);

/* =========================================================================
   FLOWER HEADS — each head is an UMBEL: several florets radiating from the
   head center (like the reference). Each floret carries petals + stamens.
   In the bud pose all florets stand together vertically; the timeline's
   floretTilt fans them out into the umbrella shape.
   ========================================================================= */
const flowerHeads = []; // one entry per head; each head blooms individually
const headRandom = makeSeededRandom(PARAMS.plant.seed + 99);

// little green stalk connecting each floret to the head center (shared)
const pedicelMaterial = new THREE.MeshBasicMaterial({
  color: PARAMS.flowers.pedicelColor });
const pedicelGeometry = new THREE.CylinderGeometry(
  PARAMS.flowers.pedicelRadius, PARAMS.flowers.pedicelRadius * 1.5,
  PARAMS.flowers.floretPedicel, 5);

// pick the flowers by MAXIMIZING their true 3D separation (direction AND
// height count) — a triangle in plan view with one flower sitting lower,
// never a line and never two clumped together
const selectedAnchors = [];
{
  const flowerTotal = Math.min(PARAMS.flowers.maxFlowers, flowerAnchors.length);
  // height differences matter extra so the groups stagger vertically
  const heightWeight = 2.0;
  const anchorSeparation = (anchorA, anchorB) => {
    const dx = anchorA.position.x - anchorB.position.x;
    const dz = anchorA.position.z - anchorB.position.z;
    const dy = (anchorA.position.y - anchorB.position.y) * heightWeight;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };
  // start with the tip farthest out from the trunk axis
  let firstAnchor = flowerAnchors[0];
  let bestRadius = -1;
  for (const anchor of flowerAnchors) {
    const radius = Math.hypot(anchor.position.x, anchor.position.z);
    if (radius > bestRadius) { bestRadius = radius; firstAnchor = anchor; }
  }
  selectedAnchors.push(firstAnchor);
  // greedily add the anchor farthest (3D) from all chosen ones
  while (selectedAnchors.length < flowerTotal) {
    let bestAnchor = null;
    let bestSeparation = -1;
    for (const anchor of flowerAnchors) {
      if (selectedAnchors.includes(anchor)) continue;
      let minSeparation = Infinity;
      for (const chosenAnchor of selectedAnchors) {
        minSeparation = Math.min(minSeparation,
          anchorSeparation(anchor, chosenAnchor));
      }
      if (minSeparation > bestSeparation) {
        bestSeparation = minSeparation;
        bestAnchor = anchor;
      }
    }
    selectedAnchors.push(bestAnchor);
  }
}

// prune every stalk that doesn't lead to a flower: keep only the branches
// on the path from the trunk to each chosen flower's tip
{
  const keptBranchIndices = new Set();
  for (const anchor of selectedAnchors) {
    let walkIndex = anchor.tipBranchIndex;
    while (walkIndex >= 0) {
      keptBranchIndices.add(walkIndex);
      walkIndex = branches[walkIndex].parentIndex;
    }
  }
  for (let branchIndex = branches.length - 1; branchIndex >= 0; branchIndex--) {
    if (!keptBranchIndices.has(branchIndex)) {
      plantGroup.remove(branches[branchIndex].stemMesh);
      branches[branchIndex].stemMesh.geometry.dispose();
      branches.splice(branchIndex, 1);
    }
  }
}

// petals that share a recurve share a geometry: one per whorl, or four
// depth bands for spiral flowers
const petalConf = PARAMS.petals;
const petalBandCount = petalConf.spiral ? 4 : petalConf.whorls;
const petalsPerWhorl = Math.ceil(petalConf.count / petalConf.whorls);
function bandDepth(band) {
  if (petalConf.spiral) return (band + 0.5) / petalBandCount;
  return petalBandCount > 1 ? band / (petalBandCount - 1) : 0;
}
// where petal N sits: azimuth around the floret, depth 0 = outermost,
// 1 = innermost, and which geometry band it uses
function petalLayout(petalIndex) {
  if (petalConf.spiral) {
    const depth = petalConf.count > 1 ? petalIndex / (petalConf.count - 1) : 0;
    return { azimuth: petalIndex * GOLDEN_ANGLE, depth,
             band: Math.min(petalBandCount - 1, Math.floor(depth * petalBandCount)) };
  }
  const whorl = Math.floor(petalIndex / petalsPerWhorl);
  return { azimuth: ((petalIndex % petalsPerWhorl) + whorl * 0.5) /
             petalsPerWhorl * Math.PI * 2,
           depth: bandDepth(whorl), band: whorl };
}

const petalLagRandom = makeSeededRandom(PARAMS.plant.seed + 313);
const headLeafConf = PARAMS.headLeaves ? { ...PARAMS.petals, ...PARAMS.headLeaves } : null;
const headLeafMaterial = headLeafConf ? new THREE.MeshStandardMaterial({
  color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: 0.35,
  emissive: headLeafConf.emissive }) : null;
const bractConf = PARAMS.bracts ? { ...PARAMS.petals, ...PARAMS.bracts,
  innerShrink: 0, ringRadius: PARAMS.bracts.ringRadius ?? 0 } : null;
const bractMaterial = bractConf ? new THREE.MeshStandardMaterial({
  color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, roughness: 0.7,
  emissive: bractConf.emissive }) : null;

for (const anchor of selectedAnchors) {
  const headGroup = new THREE.Group();
  headGroup.position.copy(anchor.position);
  // align the head with its STALK's arriving direction (blended toward
  // vertical) so the pedicel triangle fans symmetrically around the stem
  // tip — the stalk visually continues into the center of the triangle
  const branchDir = new THREE.Vector3(0, 1, 0).applyQuaternion(anchor.quaternion);
  const faceDir = PARAMS.flowers.faceDir ?
    new THREE.Vector3(...PARAMS.flowers.faceDir).normalize()
      .addScaledVector(branchDir, PARAMS.flowers.faceDirBlend).normalize() :
    branchDir.add(new THREE.Vector3(0, PARAMS.flowers.stemAlignUpBias, 0))
      .normalize();
  headGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), faceDir);
  const openQuat = headGroup.quaternion.clone();
  const budQuat = PARAMS.flowers.budFaceDir ? new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(...PARAMS.flowers.budFaceDir).normalize()) : openQuat;
  headGroup.scale.setScalar(0.0001);
  plantGroup.add(headGroup);

  // this head's own petal geometries so it can bloom on its own schedule
  const petalGeometries = Array.from({ length: petalBandCount }, () => createPetalGeometry());
  const bractGeometry = bractConf ? createPetalGeometry(bractConf) : null;
  const bractPivots = [];

  const floretPivots = [];   // permanently fanned pedicel pivots
  const petalPivots = [];    // rotation.x is animated = petalTilt
  const stamenEntries = [];  // { filamentMesh, antherMesh }
  const floretGroups = [];   // groups sitting AT each throat (stamen parents)
  const centerGroups = [];   // flower centres (scaled by the bloom if they grow)

  const floretCount = PARAMS.flowers.floretsPerHead;
  // a spike axis that may arch over sideways (perpendicular to the camera)
  const spikeArchRad = THREE.MathUtils.degToRad(PARAMS.flowers.spikeArch);
  const spikeBendDir = new THREE.Vector3(1, 0, 0);
  const spikePointAt = (heightT) => {
    const arcLength = heightT * PARAMS.flowers.spikeLength;
    if (!spikeArchRad) return new THREE.Vector3(0, arcLength, 0);
    const radius = PARAMS.flowers.spikeLength / spikeArchRad;
    const angle = arcLength / radius;
    return new THREE.Vector3(0, radius * Math.sin(angle), 0)
      .addScaledVector(spikeBendDir, radius * (1 - Math.cos(angle)));
  };
  // orient each head's circle of pedicels as a clean TRIANGLE from the
  // camera: one pedicel toward the viewer, two flanking behind — the three
  // flowers project as ▲ instead of a line
  const localCameraDir = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(headGroup.quaternion.clone().invert());
  const floretPhase = Math.atan2(localCameraDir.x, localCameraDir.z);
  spikeBendDir.set(localCameraDir.z, 0, -localCameraDir.x);
  if (spikeBendDir.lengthSq() < 1e-6) spikeBendDir.set(1, 0, 0);
  spikeBendDir.normalize();
  for (let floretIndex = 0; floretIndex < floretCount; floretIndex++) {
    const floretPivot = new THREE.Group();
    floretPivot.rotation.order = 'YXZ';
    const azimuthJitter = (headRandom() - 0.5) * 0.06;
    // per-floret jitter so the umbel isn't perfectly regular
    const tiltJitter = 0.92 + headRandom() * 0.16;
    floretPivot.userData.tiltScale = tiltJitter;
    let floretSize = 1;
    if (PARAMS.flowers.floretLayout === 'spike') {
      // florets climb the axis; lower ones larger, on longer pedicels
      const heightT = floretCount > 1 ? floretIndex / (floretCount - 1) : 0;
      floretSize = THREE.MathUtils.lerp(1, PARAMS.flowers.spikeTaper, heightT);
      floretPivot.position.copy(spikePointAt(heightT));
      floretPivot.userData.heightT = heightT;
      const sideDeg = PARAMS.flowers.spikeOneSidedDeg;
      floretPivot.rotation.y = azimuthJitter + floretPhase + (sideDeg === null ?
        floretIndex * GOLDEN_ANGLE :
        THREE.MathUtils.degToRad(sideDeg) * (floretIndex % 2 ? 1 : -1));
      floretPivot.rotation.x =
        THREE.MathUtils.degToRad(PARAMS.flowers.floretSpreadDeg) * tiltJitter;
    } else if (PARAMS.flowers.floretLayout === 'dome') {
      // florets packed evenly over a sphere cap (golden-angle spiral)
      const capCos = Math.cos(THREE.MathUtils.degToRad(PARAMS.flowers.floretDomeDeg));
      floretPivot.rotation.y = floretPhase + floretIndex * GOLDEN_ANGLE + azimuthJitter;
      floretPivot.rotation.x = Math.acos(
        1 - (floretIndex + 0.5) / floretCount * (1 - capCos)) * tiltJitter;
      // with spikeBloomLag, dome florets open in a scattered order instead
      if (PARAMS.flowers.spikeBloomLag) floretPivot.userData.heightT = headRandom();
    } else {
      // exact 120° symmetry (near-zero jitter) so the triangle stays crisp
      floretPivot.rotation.y = floretCount === 1 ? 0 : floretPhase +
        (floretIndex / floretCount) * Math.PI * 2 + azimuthJitter;
      // pedicels are PERMANENTLY fanned out; the flower blooms on top
      floretPivot.rotation.x =
        THREE.MathUtils.degToRad(PARAMS.flowers.floretSpreadDeg) * tiltJitter;
    }
    headGroup.add(floretPivot);
    floretPivots.push(floretPivot);

    const floretGroup = new THREE.Group();
    floretGroup.position.y = PARAMS.flowers.floretPedicel * floretSize;
    floretGroup.scale.setScalar(floretSize);
    floretGroup.userData.baseScale = floretSize;
    floretPivot.add(floretGroup);
    floretGroups.push(floretGroup);

    // the visible pedicel stem from head center up to this floret's base
    if (PARAMS.flowers.floretPedicel > 0) {
      const pedicelMesh = new THREE.Mesh(pedicelGeometry, pedicelMaterial);
      pedicelMesh.position.y = PARAMS.flowers.floretPedicel * floretSize / 2;
      pedicelMesh.scale.y = floretSize;
      floretPivot.add(pedicelMesh);
    }

    if (PARAMS.center) {
      const centerGroup = createCenter();
      floretGroup.add(centerGroup);
      centerGroups.push(centerGroup);
    }

    for (let petalIndex = 0; petalIndex < petalConf.count; petalIndex++) {
      let { azimuth, depth, band } = petalLayout(petalIndex);
      const zygo = petalConf.zygo?.[petalIndex];
      if (zygo) azimuth = THREE.MathUtils.degToRad(zygo.az);
      const petalPivot = new THREE.Group();
      petalPivot.rotation.order = 'YXZ';
      petalPivot.userData.baseAzimuth = azimuth;
      petalPivot.userData.depth = depth;
      petalPivot.rotation.y = azimuth;
      const petalMesh = new THREE.Mesh(petalGeometries[band], petalMaterial);
      petalMesh.position.y = petalConf.baseOffset;  // open throat at the center
      // inner petals are smaller
      const lengthScale = 1 - petalConf.innerShrink * depth;
      petalMesh.scale.set((1 - petalConf.innerWidthShrink * depth) * (zygo?.wid ?? 1),
                          lengthScale * (zygo?.len ?? 1), lengthScale * (zygo?.len ?? 1));
      petalPivot.userData.mesh = petalMesh;
      petalPivot.userData.baseScale = petalMesh.scale.clone();
      // own seeded stream, so species without openLag keep their exact shape
      petalPivot.userData.lag = petalConf.openLag ? petalConf.openLag *
        THREE.MathUtils.lerp(petalLagRandom(), depth, petalConf.openOutsideIn) : 0;
      petalPivot.add(petalMesh);
      floretGroup.add(petalPivot);
      petalPivots.push(petalPivot);
    }

    // the green bract ring outside the petals: wraps the bud, peels back first
    if (bractConf) {
      for (let bractIndex = 0; bractIndex < bractConf.count; bractIndex++) {
        const bractPivot = new THREE.Group();
        bractPivot.rotation.order = 'YXZ';
        bractPivot.rotation.y = (bractIndex + (bractIndex % 2) * 0.5) /
          bractConf.count * Math.PI * 2;
        bractPivot.position.set(Math.sin(bractPivot.rotation.y) * bractConf.ringRadius,
          -0.012, Math.cos(bractPivot.rotation.y) * bractConf.ringRadius);
        bractPivot.userData.lag = petalLagRandom() * 0.12;
        bractPivot.add(new THREE.Mesh(bractGeometry, bractMaterial));
        floretGroup.add(bractPivot);
        bractPivots.push(bractPivot);
      }
    }
  }

  // stamens are organized PER FLORET like the real flower: each floret gets
  // its own ring of ~6 filaments rooted at its throat, fanning in a cone
  // around the floret's OWN axis — they arch out of the flower face and
  // curl upward at the tips, never sideways off the head
  const stamensPerFloret = Math.max(1,
    Math.floor(PARAMS.stamens.count / floretCount));
  for (let stamenIndex = 0; stamenIndex < PARAMS.stamens.count; stamenIndex++) {
    const floretIdx = stamenIndex % floretCount;
    const withinIndex = Math.floor(stamenIndex / floretCount);
    const stamenPivot = new THREE.Group();
    stamenPivot.rotation.order = 'YXZ';
    stamenPivot.rotation.y = (withinIndex / stamensPerFloret) * Math.PI * 2 +
      headRandom() * 0.9;
    const tiltT = Math.min(1, withinIndex / Math.max(1, stamensPerFloret - 1));
    // FINAL cone angle off the floret axis — but the stamen STARTS nearly
    // along the axis (tucked in the bud) and FALLS OUTWARD as it grows
    const finalTiltRad = THREE.MathUtils.degToRad(
      PARAMS.stamens.polarMinDeg +
      (PARAMS.stamens.polarMaxDeg - PARAMS.stamens.polarMinDeg) * tiltT +
      (headRandom() - 0.5) * 8);
    stamenPivot.rotation.x = finalTiltRad * 0.15;   // bud pose: bundled up
    const filamentMesh = new THREE.Mesh(stamenFullBuild.geometry, stamenMaterial);
    const antherMesh = new THREE.Mesh(antherGeometry, antherMaterial);
    stamenPivot.add(filamentMesh);
    stamenPivot.add(antherMesh);
    floretGroups[floretIdx].add(stamenPivot);
    // each stamen grows INDIVIDUALLY: its own final length and its own
    // start delay within the extension window (frames 07-11)
    const lengthScale = 1 - PARAMS.stamens.lengthVariation / 2 +
      headRandom() * PARAMS.stamens.lengthVariation;
    const growDelay = headRandom() * 0.3;
    // root: the throat itself — the ORIGIN of the floret group it lives in —
    // or a ring around it (lotus stamens circle the seed pod)
    const rootAzimuth = stamenPivot.rotation.y;
    stamenEntries.push({ pivot: stamenPivot, filamentMesh, antherMesh,
                         lengthScale, growDelay, finalTiltRad,
                         rootStart: new THREE.Vector3(Math.sin(rootAzimuth), 0,
                           Math.cos(rootAzimuth)).multiplyScalar(PARAMS.stamens.rootRadius) });
  }

  // the spike's own axis (rachis) the florets sit on
  if (PARAMS.flowers.floretLayout === 'spike') {
    const rachis = spikeArchRad ? new THREE.Mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, pointIndex) =>
        spikePointAt(pointIndex / 16))), 32, PARAMS.flowers.pedicelRadius * 1.4, 6, false),
      stemMaterial) : new THREE.Mesh(new THREE.CylinderGeometry(
      PARAMS.flowers.pedicelRadius, PARAMS.flowers.pedicelRadius * 1.8,
      PARAMS.flowers.spikeLength, 6), stemMaterial);
    if (!spikeArchRad) rachis.position.y = PARAMS.flowers.spikeLength / 2;
    headGroup.add(rachis);
  }

  // leaf rosette just under the head; scales in with the head as it grows
  if (headLeafConf) {
    const leafGeometry = createPetalGeometry(headLeafConf);
    updatePetalGeometry(leafGeometry, headLeafConf.recurve, headLeafConf);
    for (let leafIndex = 0; leafIndex < headLeafConf.count; leafIndex++) {
      const leafPivot = new THREE.Group();
      leafPivot.rotation.order = 'YXZ';
      leafPivot.rotation.y = leafIndex * GOLDEN_ANGLE + headRandom() * 0.3;
      leafPivot.rotation.x = THREE.MathUtils.degToRad(
        headLeafConf.tiltDeg + (headRandom() - 0.5) * 20);
      leafPivot.position.y = -(headLeafConf.drop ?? 0.03) - leafIndex * 0.006;   // a short spiral, not one ring
      const leafMesh = new THREE.Mesh(leafGeometry, headLeafMaterial);
      leafMesh.scale.setScalar(0.85 + headRandom() * 0.3);
      leafPivot.add(leafMesh);
      headGroup.add(leafPivot);
    }
  }

  flowerHeads.push({ headGroup, floretPivots, petalPivots, stamenEntries, anchor,
                     floretGroups, bractPivots, bractGeometry, budQuat, openQuat,
                     petalGeometries, centerGroups, orderIndex: 0 });
}

// deterministic shuffle -> the order the flowers take their turn blooming
{
  const shuffledIndices = flowerHeads.map((head, headIndex) => headIndex);
  for (let shuffleIndex = shuffledIndices.length - 1; shuffleIndex > 0; shuffleIndex--) {
    const swapIndex = Math.floor(headRandom() * (shuffleIndex + 1));
    [shuffledIndices[shuffleIndex], shuffledIndices[swapIndex]] =
      [shuffledIndices[swapIndex], shuffledIndices[shuffleIndex]];
  }
  shuffledIndices.forEach((headIndex, orderPosition) => {
    flowerHeads[headIndex].orderIndex = orderPosition;
  });
}
// heads that stay buds get their own (bud) colouring
if (PARAMS.flowers.stayBud && PARAMS.flowers.budColors) {
  const budColorAttribute = createPetalGeometry(
    { ...PARAMS.petals, ...PARAMS.flowers.budColors }).attributes.color;
  for (const head of flowerHeads) {
    if (head.orderIndex < flowerHeads.length - PARAMS.flowers.stayBud) continue;
    for (const petalGeometry of head.petalGeometries) {
      petalGeometry.setAttribute('color', budColorAttribute.clone());
    }
    // narrower petals so the closed bud is a slim torpedo
    for (const petalPivot of head.petalPivots) petalPivot.userData.mesh.scale.x *= 0.5;
  }
}

// lighting for the petals' standard material
scene.add(new THREE.AmbientLight(0xffffff, 0.55));
const keyLight = new THREE.DirectionalLight(0xffe0d0, 1.4);
keyLight.position.set(2, 4, 5);
scene.add(keyLight);

/* =========================================================================
   LEAVES — optional peltate pads (lotus): round, the stalk joins the
   centre, a shallow funnel with a wavy rim and pale veins radiating out.
   Built once; each leaf scales in from the plant base as the plant grows.
   ========================================================================= */
/* STEM LEAVES — compound (biternate) leaves alternating up each stalk:
   a petiole forks into 3 stalks, each carrying 3 leaflets, all fanned in
   one plane. Each leaf unfolds as the stem reveals past its node. */
const stemLeafEntries = [];
if (PARAMS.stemLeaves) {
  const conf = { ...PARAMS.petals, ...PARAMS.stemLeaves };
  const leafletGeometry = createPetalGeometry(conf);
  updatePetalGeometry(leafletGeometry, conf.recurve, conf);
  const leafletMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff,
    vertexColors: true, side: THREE.DoubleSide, roughness: 0.4, emissive: conf.emissive });
  const petioleMaterial = new THREE.MeshStandardMaterial({
    color: conf.petioleColor, roughness: 0.6 });
  // unit-length stalk with its base at the origin, scaled to length in y
  const stalkGeometry = new THREE.CylinderGeometry(
    conf.petioleRadius * 0.6, conf.petioleRadius, 1, 6).translate(0, 0.5, 0);
  const leafRandom = makeSeededRandom(PARAMS.plant.seed + 41);
  const upAxis = new THREE.Vector3(0, 1, 0);
  const fanSides = [-1, 0, 1];
  const addStalk = (parent, length, angleDeg) => {
    const pivot = new THREE.Group();
    pivot.rotation.z = THREE.MathUtils.degToRad(angleDeg);
    const stalk = new THREE.Mesh(stalkGeometry, petioleMaterial);
    stalk.scale.set(1, length, 1);
    pivot.add(stalk);
    const tip = new THREE.Group();
    tip.position.y = length;
    pivot.add(tip);
    parent.add(pivot);
    return tip;
  };

  for (const branch of branches) {
    const count = conf.perBranch[Math.min(branch.generation, conf.perBranch.length - 1)];
    if (!count) continue;
    const curve = new THREE.CatmullRomCurve3(branch.points);
    for (let leafIndex = 0; leafIndex < count; leafIndex++) {
      const at = conf.startAt + (conf.endAt - conf.startAt) * (leafIndex + 0.5) / count;
      const node = new THREE.Group();
      node.position.copy(curve.getPointAt(at));
      node.quaternion.setFromUnitVectors(upAxis, curve.getTangentAt(at));
      // alternate phyllotaxis: each leaf ~2/5 of a turn round the stem
      node.rotateY(leafIndex * Math.PI * 0.8 + leafRandom() * 0.6);
      const petiole = new THREE.Group();
      petiole.rotation.x = THREE.MathUtils.degToRad(
        conf.petioleTiltDeg + (leafRandom() - 0.5) * 16);
      node.add(petiole);
      const fork = addStalk(petiole, conf.petioleLength * (0.85 + leafRandom() * 0.3), 0);
      if (conf.simple) {
        // one blade straight off the (short) petiole — lily, tulip leaves
        const blade = new THREE.Mesh(leafletGeometry, leafletMaterial);
        blade.scale.setScalar(0.85 + leafRandom() * 0.3);
        fork.add(blade);
      }
      for (const side of (conf.simple ? [] : fanSides)) {
        // the middle division reaches further; the side ones fan out
        const division = addStalk(fork, conf.subLength * (side ? 0.7 : 1.1),
          side * conf.splitDeg + (leafRandom() - 0.5) * 10);
        for (const leafSide of fanSides) {
          const leafletPivot = new THREE.Group();
          leafletPivot.rotation.z = THREE.MathUtils.degToRad(
            leafSide * conf.leafletSplitDeg + (leafRandom() - 0.5) * 12);
          const leaflet = new THREE.Mesh(leafletGeometry, leafletMaterial);
          leaflet.scale.setScalar((leafSide ? 0.78 : 1) * (0.88 + leafRandom() * 0.24));
          leafletPivot.add(leaflet);
          division.add(leafletPivot);
        }
      }
      node.scale.setScalar(0.0001);
      plantGroup.add(node);
      stemLeafEntries.push({ node, generation: branch.generation, at });
    }
  }
}

const leafGroups = [];
if (PARAMS.leaves) {
  const conf = PARAMS.leaves;
  const leafRandom = makeSeededRandom(PARAMS.plant.seed + 7);
  const ringCount = 14, spokeCount = 72;
  const leafMaterial = new THREE.MeshStandardMaterial({ vertexColors: true,
    side: THREE.DoubleSide, roughness: 0.65, emissive: conf.emissive });
  const baseColor = new THREE.Color(conf.color);
  const centerColor = new THREE.Color(conf.centerColor);
  const rimColor = new THREE.Color(conf.rimColor);
  const veinColor = new THREE.Color(conf.veinColor);
  const shade = new THREE.Color();
  const basePoint = new THREE.Vector3(0, -1.6, 0);   // where the trunk starts

  for (let leafIndex = 0; leafIndex < conf.count; leafIndex++) {
    const radius = conf.radius * (0.8 + leafRandom() * 0.4);
    const wavePhase = leafRandom() * Math.PI * 2;
    // pad: centre vertex + rings of spokes (polar grid)
    const positions = [0, -conf.funnel * radius, 0];
    const colors = [...centerColor.toArray()];
    for (let ring = 1; ring <= ringCount; ring++) {
      const radialT = ring / ringCount;
      for (let spoke = 0; spoke < spokeCount; spoke++) {
        const angle = spoke / spokeCount * Math.PI * 2;
        const rimWave = conf.rimWave * radius * radialT ** 4 *
          Math.sin(angle * conf.rimWaves + wavePhase);
        positions.push(Math.cos(angle) * radialT * radius,
          conf.funnel * radius * (radialT ** 1.5 - 1) + rimWave,
          Math.sin(angle) * radialT * radius);
        const vein = Math.abs(Math.cos(angle * conf.veinCount / 2)) ** 30 *
          (1 - 0.6 * radialT);
        const mottle = 1 + (((Math.sin(angle * 53.1 + radialT * 31.7)
          * 43758.5453) % 1 + 1) % 1 - 0.5) * 0.1;
        shade.copy(baseColor)
          .lerp(centerColor, (1 - radialT) ** 6)
          .lerp(rimColor, radialT ** 5)
          .lerp(veinColor, vein * 0.7)
          .multiplyScalar(mottle);
        colors.push(shade.r, shade.g, shade.b);
      }
    }
    const indices = [];
    const vertexAt = (ring, spoke) => 1 + (ring - 1) * spokeCount + spoke % spokeCount;
    for (let spoke = 0; spoke < spokeCount; spoke++) {
      indices.push(0, vertexAt(1, spoke + 1), vertexAt(1, spoke));
      for (let ring = 1; ring < ringCount; ring++) {
        indices.push(vertexAt(ring, spoke), vertexAt(ring, spoke + 1),
                     vertexAt(ring + 1, spoke),
                     vertexAt(ring, spoke + 1), vertexAt(ring + 1, spoke + 1),
                     vertexAt(ring + 1, spoke));
      }
    }
    const padGeometry = new THREE.BufferGeometry();
    padGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    padGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    padGeometry.setIndex(indices);
    padGeometry.computeVertexNormals();

    // spread evenly around the plant, heights staggered, small tilt
    const azimuth = (leafIndex + 0.5) / conf.count * Math.PI * 2 + (leafRandom() - 0.5) * 0.5;
    const height = THREE.MathUtils.lerp(conf.heightMin, conf.heightMax,
      conf.count > 1 ? leafIndex / (conf.count - 1) : 0.5);
    const distance = conf.distance * (0.8 + leafRandom() * 0.4);
    const padCenter = new THREE.Vector3(Math.cos(azimuth) * distance, height,
                                        Math.sin(azimuth) * distance);

    const leafGroup = new THREE.Group();
    leafGroup.position.copy(basePoint);
    // stalk: rises near the trunk, then leans out to the pad centre
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      padCenter.clone().multiply(new THREE.Vector3(0.25, 0.5, 0.25)),
      padCenter.clone().multiply(new THREE.Vector3(0.8, 0.88, 0.8)),
      padCenter.clone().add(new THREE.Vector3(0, -conf.funnel * radius, 0)),
    ]);
    leafGroup.add(new THREE.Mesh(
      new THREE.TubeGeometry(stalkCurve, 24, conf.stalkRadius, 6, false), stemMaterial));
    const padMesh = new THREE.Mesh(padGeometry, leafMaterial);
    padMesh.position.copy(padCenter);
    const tiltRad = THREE.MathUtils.degToRad(conf.tiltDeg * (0.5 + leafRandom()));
    padMesh.rotation.set(Math.sin(azimuth) * tiltRad, leafRandom() * Math.PI,
                         -Math.cos(azimuth) * tiltRad);
    leafGroup.add(padMesh);
    leafGroup.scale.setScalar(0.0001);
    plantGroup.add(leafGroup);
    leafGroups.push(leafGroup);
  }
}

/* =========================================================================
   GROW REVEAL — branches appear generation by generation
   ========================================================================= */
function applyGrow(growAmount) {
  const totalGenerations = PARAMS.plant.generations;
  const visibleGenerations = growAmount * totalGenerations;

  for (const branch of branches) {
    const localT = THREE.MathUtils.clamp(visibleGenerations - branch.generation, 0, 1);
    branch.stemMesh.visible = localT > 0.001;
    // reveal the tube along its length (aligned to whole quads)
    const quadCount = branch.indexCount / 6;
    branch.stemMesh.geometry.setDrawRange(0, Math.ceil(localT * quadCount) * 6);
  }

  for (const head of flowerHeads) {
    // flower scales in during the last 40% of its tip branch's growth
    const tipProgress = visibleGenerations - (head.anchor.generation + 0.6);
    const localT = THREE.MathUtils.clamp(tipProgress / 0.4, 0, 1);
    const headScale = Math.max(0.0001, localT * PARAMS.flowers.scale);
    head.headGroup.scale.setScalar(headScale);
  }

  // leaves unfurl one after another during the first ~80% of the growth
  // compound stem leaves unfold once the stalk has grown past their node
  for (const entry of stemLeafEntries) {
    const branchT = THREE.MathUtils.clamp(visibleGenerations - entry.generation, 0, 1);
    const unfoldT = smooth01((branchT - entry.at) / 0.3);
    entry.node.scale.setScalar(Math.max(0.0001, unfoldT));
  }

  leafGroups.forEach((leafGroup, leafIndex) => {
    const leafT = THREE.MathUtils.clamp(growAmount * 1.4 - leafIndex * 0.12, 0, 1);
    leafGroup.scale.setScalar(Math.max(0.0001, leafT * leafT * (3 - 2 * leafT)));
  });
}

/* =========================================================================
   BLOOM — each head gets its own slice of the bloom range so the flowers
   take turns: head N only starts once head N-1 is mostly open. For every
   head we scrub the shared anime.js timeline to ITS local bloom and push
   the resulting pose into that head's geometry and pivots.
   ========================================================================= */
function staggeredLocalBloom(globalBloom, orderIndex, headCount) {
  const stagger = PARAMS.flowers.bloomStagger;      // 1 = one at a time
  const spread = 1 + stagger * (headCount - 1);
  return THREE.MathUtils.clamp(
    globalBloom * spread - stagger * orderIndex, 0, 1);
}

const stamenRootScratch = new THREE.Vector3();
const clamp01 = (value) => THREE.MathUtils.clamp(value, 0, 1);
const smooth01 = (value) => { const t = clamp01(value); return t * t * (3 - 2 * t); };

// petal tilt over the bloom, sampled once — lets each petal follow the
// choreography on its own lagged clock (petals.openLag)
const TILT_SAMPLES = 64;
const petalTiltCurve = Array.from({ length: TILT_SAMPLES + 1 }, (_, sampleIndex) => {
  bloomTimeline.seek(sampleIndex / TILT_SAMPLES * BLOOM_TIMELINE_MS);
  return bloomState.petalTilt;
});
function petalTiltAt(bloom) {
  const position = clamp01(bloom) * TILT_SAMPLES;
  const index = Math.floor(position);
  return THREE.MathUtils.lerp(petalTiltCurve[index],
    petalTiltCurve[Math.min(index + 1, TILT_SAMPLES)], position - index);
}

function applyBloom(globalBloom) {
  const headCount = flowerHeads.length;

  for (const head of flowerHeads) {
    let localBloom = staggeredLocalBloom(globalBloom, head.orderIndex, headCount);
    // the last few heads in the shuffled order stay buds, only swelling a bit
    if (head.orderIndex >= headCount - PARAMS.flowers.stayBud) localBloom *= 0.1;
    bloomTimeline.seek(localBloom * BLOOM_TIMELINE_MS);   // fills bloomState

    for (const centerGroup of head.centerGroups) centerGroup.userData.update?.(localBloom);
    if (PARAMS.center?.growWithBloom) {
      const openT = localBloom * localBloom * (3 - 2 * localBloom);
      for (const centerGroup of head.centerGroups) {
        centerGroup.scale.setScalar(0.2 + 0.8 * openT);
      }
    }

    // inner bands never open past innerCurl (the rose's closed centre)
    head.petalGeometries.forEach((petalGeometry, band) => {
      const recurve = petalConf.innerCurl === null ? bloomState.recurve :
        THREE.MathUtils.lerp(bloomState.recurve,
          Math.min(bloomState.recurve, petalConf.innerCurl), bandDepth(band));
      updatePetalGeometry(petalGeometry, recurve);
    });

    const petalTiltRad = THREE.MathUtils.degToRad(bloomState.petalTilt);
    const petalSpinRad = THREE.MathUtils.degToRad(bloomState.petalSpin);

    // spikes open bottom-up: each floret gets its own bloom from its height
    const spikeLag = PARAMS.flowers.spikeBloomLag;
    if (spikeLag) {
      for (const floretGroup of head.floretGroups) {
        floretGroup.userData.bloom = clamp01(
          localBloom - spikeLag * floretGroup.parent.userData.heightT);
      }
    }
    const floretBloomOf = (object) => object.parent.userData.bloom ?? localBloom;

    // the head swells out of its bud and turns from the sky to its face direction
    if (PARAMS.flowers.budScale !== 1) {
      const swell = THREE.MathUtils.lerp(PARAMS.flowers.budScale, 1,
        smooth01(localBloom / 0.6));
      for (const floretGroup of head.floretGroups) {
        const floretSwell = spikeLag ? THREE.MathUtils.lerp(PARAMS.flowers.budScale, 1,
          smooth01(floretGroup.userData.bloom / 0.6)) : swell;
        floretGroup.scale.setScalar(floretGroup.userData.baseScale * floretSwell);
      }
    }
    if (PARAMS.flowers.budFaceDir) {
      head.headGroup.quaternion.slerpQuaternions(head.budQuat, head.openQuat,
        smooth01(localBloom / 0.7));
    }

    // bracts peel back from around the bud first
    if (head.bractGeometry) {
      const bracts = PARAMS.bracts;
      updatePetalGeometry(head.bractGeometry, THREE.MathUtils.lerp(
        bracts.budRecurve, bracts.openRecurve, smooth01(localBloom / bracts.openBy)),
        bractConf);
      for (const bractPivot of head.bractPivots) {
        bractPivot.rotation.x = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(
          bracts.budTilt, bracts.openTilt,
          smooth01((floretBloomOf(bractPivot) - bractPivot.userData.lag) / bracts.openBy)));
      }
    }

    for (const petalPivot of head.petalPivots) {
      const { baseAzimuth, depth, lag, mesh, baseScale } = petalPivot.userData;
      // each petal runs the choreography on its own, slightly later clock
      const baseBloom = floretBloomOf(petalPivot);
      const petalBloom = lag ? clamp01((baseBloom - lag) / (1 - lag)) : baseBloom;
      const tiltRad = (lag || spikeLag) ?
        THREE.MathUtils.degToRad(petalTiltAt(petalBloom)) : petalTiltRad;
      // petals GROW out of the bud (length first, width catches up)
      if (petalConf.growStart) {
        const [growFrom, growTo] = petalConf.growStart;
        const growT = smooth01((petalBloom - growFrom) / (growTo - growFrom));
        mesh.scale.set(baseScale.x * Math.sqrt(growT) + 0.0001,
          baseScale.y * growT + 0.0001, baseScale.z * growT + 0.0001);
        mesh.visible = growT > 0.01;
      }
      // inner petals stay more upright
      petalPivot.rotation.x = tiltRad * (1 - petalConf.innerTiltDrop * depth);
      // the corolla rotates open as the flower blooms
      petalPivot.rotation.y = baseAzimuth + petalSpinRad;
      if (petalConf.ringRadius > 0) {
        // bases sit on a ring (sunflower rays around the disk)
        // (spiral inner petals step in toward the centre; whorls keep the ring)
        const ringRadius = petalConf.ringRadius * (petalConf.spiral ? 1 - depth : 1);
        petalPivot.position.set(Math.sin(petalPivot.rotation.y) * ringRadius, 0,
                                Math.cos(petalPivot.rotation.y) * ringRadius);
      }
    }
    // each stamen GROWS individually: master progress minus its own delay,
    // smooth-stepped, then applied as mesh scale (filament lengthens out of
    // the flower; the anther rides its tip and swells in)
    for (const stamenEntry of head.stamenEntries) {
      // on a spike, a floret's stamens push out once that floret is half open
      const stamenMaster = spikeLag ?
        smooth01((floretBloomOf(stamenEntry.pivot) - 0.4) / 0.45) : bloomState.stamen;
      const delayedT = (stamenMaster - stamenEntry.growDelay) /
        (1 - stamenEntry.growDelay);
      const growT = THREE.MathUtils.clamp(delayedT, 0, 1);
      const easedT = growT * growT * (3 - 2 * growT);   // smoothstep
      const scaleNow = Math.max(stamenEntry.lengthScale * easedT, 0.0001);

      // the stamen rises out of the bud first, then FALLS OUTWARD into its
      // final dome position as it lengthens
      const fallT = Math.pow(easedT, 1.25);
      stamenEntry.pivot.rotation.x =
        stamenEntry.finalTiltRad * (0.15 + 0.85 * fallT);
      // root stays ANCHORED at its floret's throat (sunk slightly into the
      // corolla along the filament's own direction) — only the tilt falls
      // outward, so full-bloom filaments emerge from the flower instead of
      // floating in mid-air on the old dome-base radius
      stamenRootScratch.set(0, 1, 0)
        .applyEuler(stamenEntry.pivot.rotation)
        .multiplyScalar(-PARAMS.stamens.rootSink);
      stamenEntry.pivot.position.copy(stamenEntry.rootStart)
        .add(stamenRootScratch);

      stamenEntry.filamentMesh.scale.setScalar(scaleNow);
      stamenEntry.filamentMesh.visible = easedT > 0.02;
      stamenEntry.antherMesh.visible = easedT > 0.08;
      stamenEntry.antherMesh.position.copy(stamenFullBuild.tipPosition)
        .multiplyScalar(scaleNow);
      stamenEntry.antherMesh.rotation.x = stamenFullBuild.tipAngle;
      const antherGrow = Math.min(1, easedT * 1.6);
      stamenEntry.antherMesh.scale.set(
        0.7 * antherGrow, 2.4 * antherGrow, 0.7 * antherGrow);
    }
  }
}

/* =========================================================================
   HAND TRACKING (MediaPipe) — pinch distance -> grow / bloom
   Leftmost hand on screen = grow, rightmost = bloom.
   ========================================================================= */
const webcamVideo = document.getElementById('webcamVideo');
let handLandmarker = null;
let trackerStatus = 'loading…';   // shown in the HUD so failures are visible
let handsDetected = 0;
let leftHandSeen = false;    // user's physical left hand (grow)
let rightHandSeen = false;   // user's physical right hand (bloom)
const rawControl = { grow: 0, bloom: 0 };
const smoothControl = { grow: 0, bloom: 0 };

async function initWebcamAndHands() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 } });
    webcamVideo.srcObject = stream;
    await webcamVideo.play().catch(() => {});   // some browsers need an explicit play
  } catch (mediaError) {
    trackerStatus = 'no camera (' + (mediaError?.name || 'error') + ')';
    console.warn('webcam unavailable — staying in debug mode', mediaError);
    return;
  }
  try {
    const filesetResolver = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    const trackerOptions = {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU',
      },
      numHands: 2,
      runningMode: 'VIDEO',
    };
    try {
      handLandmarker = await HandLandmarker.createFromOptions(filesetResolver, trackerOptions);
    } catch (gpuError) {
      // GPU delegate fails on some machines/browsers — retry on CPU
      console.warn('GPU delegate failed, retrying with CPU', gpuError);
      trackerOptions.baseOptions.delegate = 'CPU';
      handLandmarker = await HandLandmarker.createFromOptions(filesetResolver, trackerOptions);
    }
    trackerStatus = 'ready (' + trackerOptions.baseOptions.delegate + ')';
  } catch (handError) {
    trackerStatus = 'FAILED: ' + (handError?.message || handError).toString().slice(0, 60);
    console.error('hand tracker failed to load — staying in debug mode', handError);
  }
}
if (!LIB) initWebcamAndHands();

// pinch openness 0..1, normalized by hand size so camera distance doesn't
// matter: ratio = (thumb tip <-> index tip) / (wrist <-> middle knuckle)
function computePinchValue(landmarks) {
  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const wrist = landmarks[0];
  const middleKnuckle = landmarks[9];
  const pinchGap = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
  const handScale = Math.hypot(
    wrist.x - middleKnuckle.x, wrist.y - middleKnuckle.y);
  if (handScale < 1e-5) return 0;
  const pinchRatio = pinchGap / handScale;
  const { pinchRatioMin, pinchRatioMax } = PARAMS.interaction;
  return THREE.MathUtils.clamp(
    (pinchRatio - pinchRatioMin) / (pinchRatioMax - pinchRatioMin), 0, 1);
}

/* ---- hand-tracking overlay: skeleton + pinch drawn over the camera ---- */
const overlayCanvas = document.getElementById('handOverlay');
const overlayContext = overlayCanvas?.getContext('2d');
const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],        // thumb
  [0,5],[5,6],[6,7],[7,8],        // index
  [5,9],[9,10],[10,11],[11,12],   // middle
  [9,13],[13,14],[14,15],[15,16], // ring
  [13,17],[17,18],[18,19],[19,20],// pinky
  [0,17],                         // palm edge
];

function drawHandOverlay(handsFound, handednessList) {
  if (webcamVideo.videoWidth === 0) return;
  const overlayWidth = 640;
  const overlayHeight = Math.round(
    overlayWidth * webcamVideo.videoHeight / webcamVideo.videoWidth);
  if (overlayCanvas.width !== overlayWidth ||
      overlayCanvas.height !== overlayHeight) {
    overlayCanvas.width = overlayWidth;
    overlayCanvas.height = overlayHeight;
  }
  overlayContext.clearRect(0, 0, overlayWidth, overlayHeight);

  // corner layout: the video isn't cropped, so the mapping is direct
  const drawnWidth = overlayWidth;
  const drawnHeight = overlayHeight;
  const cropOffsetX = 0;
  const cropOffsetY = 0;

  for (let handIndex = 0; handIndex < handsFound.length; handIndex++) {
    const landmarks = handsFound[handIndex];
    const reportedLabel = handednessList[handIndex]?.[0]?.categoryName || '';
    let isPhysicalLeft = reportedLabel === 'Right';
    if (PARAMS.interaction.swapHands) isPhysicalLeft = !isPhysicalLeft;
    const handColor = isPhysicalLeft ? '#43e97b' : '#ff4d6d';
    // the video is mirrored on screen, so mirror x to match what you see
    const toScreenX = (landmark) =>
      cropOffsetX + (1 - landmark.x) * drawnWidth;
    const toScreenY = (landmark) =>
      cropOffsetY + landmark.y * drawnHeight;

    // skeleton
    overlayContext.globalAlpha = 0.75;
    overlayContext.strokeStyle = handColor;
    overlayContext.lineWidth = 2;
    overlayContext.beginPath();
    for (const [fromIdx, toIdx] of HAND_CONNECTIONS) {
      overlayContext.moveTo(toScreenX(landmarks[fromIdx]), toScreenY(landmarks[fromIdx]));
      overlayContext.lineTo(toScreenX(landmarks[toIdx]), toScreenY(landmarks[toIdx]));
    }
    overlayContext.stroke();

    // joints
    overlayContext.fillStyle = handColor;
    for (const landmark of landmarks) {
      overlayContext.beginPath();
      overlayContext.arc(toScreenX(landmark), toScreenY(landmark), 3, 0, Math.PI * 2);
      overlayContext.fill();
    }

    // the PINCH: thumb tip <-> index tip, gold, with the live value
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const pinchValue = computePinchValue(landmarks);
    overlayContext.globalAlpha = 1;
    overlayContext.strokeStyle = '#ffcf5e';
    overlayContext.lineWidth = 4;
    overlayContext.beginPath();
    overlayContext.moveTo(toScreenX(thumbTip), toScreenY(thumbTip));
    overlayContext.lineTo(toScreenX(indexTip), toScreenY(indexTip));
    overlayContext.stroke();
    for (const tipLandmark of [thumbTip, indexTip]) {
      overlayContext.fillStyle = '#ffcf5e';
      overlayContext.beginPath();
      overlayContext.arc(toScreenX(tipLandmark), toScreenY(tipLandmark), 6, 0, Math.PI * 2);
      overlayContext.fill();
    }
    const midX = (toScreenX(thumbTip) + toScreenX(indexTip)) / 2;
    const midY = (toScreenY(thumbTip) + toScreenY(indexTip)) / 2 - 12;
    const pinchLabel = `${isPhysicalLeft ? 'grow' : 'bloom'} ${pinchValue.toFixed(2)}`;
    overlayContext.font = 'bold 18px monospace';
    overlayContext.textAlign = 'center';
    overlayContext.fillStyle = '#fff';
    overlayContext.fillText(pinchLabel, midX, midY);
  }
}

function readHands() {
  if (!handLandmarker || webcamVideo.readyState < 2) {
    handsDetected = 0; leftHandSeen = false; rightHandSeen = false; return;
  }
  let result;
  try {
    result = handLandmarker.detectForVideo(webcamVideo, performance.now());
  } catch (detectError) {
    // never let a detection hiccup kill the render loop
    trackerStatus = 'detect error: ' + (detectError?.message || '').slice(0, 40);
    handsDetected = 0; leftHandSeen = false; rightHandSeen = false; return;
  }
  const handsFound = result.landmarks || [];
  const handednessList = result.handedness || result.handednesses || [];
  handsDetected = handsFound.length;
  leftHandSeen = false;
  rightHandSeen = false;
  drawHandOverlay(handsFound, handednessList);
  if (handsFound.length === 0) return;

  for (let handIndex = 0; handIndex < handsFound.length; handIndex++) {
    const landmarks = handsFound[handIndex];
    const pinchValue = computePinchValue(landmarks);

    // MediaPipe labels handedness assuming a MIRRORED (selfie) image.
    // We feed it the raw (unmirrored) webcam, so the label is flipped:
    // reported "Right" = the user's physical LEFT hand, and vice versa.
    const reportedLabel = handednessList[handIndex]?.[0]?.categoryName || '';
    let isPhysicalLeft = reportedLabel === 'Right';
    if (PARAMS.interaction.swapHands) isPhysicalLeft = !isPhysicalLeft;

    if (isPhysicalLeft) {
      rawControl.grow = pinchValue;    // LEFT hand -> grow
      leftHandSeen = true;
    } else {
      rawControl.bloom = pinchValue;   // RIGHT hand -> bloom
      rightHandSeen = true;
    }
  }
}

/* =========================================================================
   MAIN LOOP
   ========================================================================= */
const hud = document.getElementById('hud');
let debugEnabled = PARAMS.debug.enabled;
let hudVisible = true;
// null = auto-cycle; 0..1 = held at that value (?bloom=0.5 pins it on load)
const bloomFromUrl = new URLSearchParams(location.search).get('bloom');
let pinnedBloom = bloomFromUrl === null ? null : THREE.MathUtils.clamp(Number(bloomFromUrl) || 0, 0, 1);

if (!LIB) {
  window.PARAMS = PARAMS;         // tweak live from the browser console!
  window.bloomState = bloomState; // watch the pose live
  window.scenery = { scene, camera, plantGroup, flowerHeads };  // console debugging
}

if (!LIB) window.addEventListener('keydown', (keyEvent) => {
  if (keyEvent.key === 'd' || keyEvent.key === 'D') debugEnabled = !debugEnabled;
  if (keyEvent.key === 'h' || keyEvent.key === 'H') {
    hudVisible = !hudVisible;
    hud.style.display = hudVisible ? 'block' : 'none';
  }
  // pin the debug bloom at a phase for tweaking: 1=bud 2=arch 3=full 0=cycle
  if (keyEvent.key === '1') pinnedBloom = 0;
  if (keyEvent.key === '2') pinnedBloom = 0.42;
  if (keyEvent.key === '3') pinnedBloom = 1;
  if (keyEvent.key === '0') pinnedBloom = null;
});

const clock = new THREE.Clock();
let lastHandRead = 0;


function animate() {
  requestAnimationFrame(animate);
  const deltaSeconds = Math.min(clock.getDelta(), 0.5);
  const elapsedSeconds = clock.getElapsedTime();

  // track hands even in debug mode so the overlay always shows what
  // MediaPipe sees (control values only apply in live mode)
  if (elapsedSeconds - lastHandRead > 1 / 30) {
    readHands();
    lastHandRead = elapsedSeconds;
  }

  let targetGrow, targetBloom;
  if (debugEnabled) {
    targetGrow = PARAMS.debug.growValue;
    targetBloom = pinnedBloom !== null ? pinnedBloom :
      0.5 - 0.5 * Math.cos(
        (elapsedSeconds / PARAMS.debug.bloomCycleSeconds) * Math.PI * 2);
  } else {
    // grow hits max at growFullAt (e.g. 0.75) so you don't need a full spread
    targetGrow = THREE.MathUtils.clamp(
      rawControl.grow / PARAMS.interaction.growFullAt, 0, 1);
    targetBloom = rawControl.bloom;
  }

  // lag filter — time-based, so any framerate feels the same
  const alpha = 1 - Math.exp(-deltaSeconds / PARAMS.interaction.smoothingSeconds);
  smoothControl.grow += (targetGrow - smoothControl.grow) * alpha;
  smoothControl.bloom += (targetBloom - smoothControl.bloom) * alpha;

  applyGrow(smoothControl.grow);
  applyBloom(smoothControl.bloom);

  plantGroup.rotation.z = Math.sin(elapsedSeconds * 0.3) * 0.02;

  orbitControls.update();
  composer.render();

  if (hudVisible) {
    hud.textContent =
      `flower: ${SPECIES[flowerKey].label}\n` +
      `mode:  ${debugEnabled ? (pinnedBloom !== null ? 'DEBUG (pinned)' : 'DEBUG (auto-cycle)') : 'LIVE HANDS'}` +
      `   [D] toggle  [H] hide  [1/2/3] pin  [0] cycle  drag=orbit\n` +
      `grow:  ${smoothControl.grow.toFixed(2)}  (left hand)\n` +
      `bloom: ${smoothControl.bloom.toFixed(2)}  (right hand — ${bloomStageName(smoothControl.bloom)})\n` +
      `hands: L${leftHandSeen ? '✓' : '·'} R${rightHandSeen ? '✓' : '·'}  tracker: ${trackerStatus}`;
  }
}
if (!LIB) animate();

// library mode: the importer adds plantGroup to its own scene and drives it
export { plantGroup, applyGrow, applyBloom, PARAMS, SPECIES };
