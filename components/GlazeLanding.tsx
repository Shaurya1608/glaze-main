'use client';

import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261109_065027_c89c0a52-25ea-47a9-9e65-f17ff3ea5daf.mp4';

const WORDMARKS = [
  { cls: 'w-solstiq', label: 'VERDANT' },
  { cls: 'w-mavero', label: 'AURALIS' },
  { cls: 'w-kilnworks', label: 'MONOLITH' },
  { cls: 'w-forgely', label: 'CINEVEX' },
  { cls: 'w-velda', label: 'NORDIC' },
  { cls: 'w-novakin', label: 'Fable&Co' },
  { cls: 'w-terravo', label: 'STRATA' },
  { cls: 'w-orbelle', label: 'LUMEN' },
] as const;

const CLIPS = [
  { lane: 'v1', left: '9.5%', cls: 't0' },
  { lane: 'v2', left: '22.9%', cls: 't1' },
  { lane: 'v1', left: '34.1%', cls: 't2' },
  { lane: 'v2', left: '50.6%', cls: 't3' },
  { lane: 'v1', left: '66.2%', cls: 't4' },
] as const;

export default function GlazeLanding() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let destroyed = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.registerPlugin(ScrollTrigger);

    const cleanups: Array<() => void> = [];
    const timeouts: number[] = [];
    const safeTimeout = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timeouts.push(id);
      return id;
    };

    // 1. Squircle clip-path (superellipse n = 4.2, 160 points)
    {
      const N = 160;
      const n = 4.2;
      const exp = 2 / n;
      let d = '';
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = 0.5 + 0.5 * Math.sign(c) * Math.pow(Math.abs(c), exp);
        const y = 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), exp);
        d += (i === 0 ? 'M' : 'L') + x.toFixed(5) + ' ' + y.toFixed(5);
      }
      d += 'Z';
      const pathEl = root.querySelector('#squirclePath');
      if (pathEl) pathEl.setAttribute('d', d);
    }

    // 2. Header compact on scroll > 40
    const hdr = root.querySelector('#hdr') as HTMLElement;
    const updateHdr = () => hdr.classList.toggle('compact', window.scrollY > 40);
    window.addEventListener('scroll', updateHdr, { passive: true });
    cleanups.push(() => window.removeEventListener('scroll', updateHdr));
    updateHdr();

    // 3. Loader & Hero entrance coordination
    const loader = root.querySelector('#loader') as HTMLElement | null;
    const loaderLine = root.querySelector('#loaderLine') as HTMLElement | null;
    const h1Inner = root.querySelector('#h1Inner') as HTMLElement;
    const heroSub = root.querySelector('#heroSub') as HTMLElement;
    const heroBtn = root.querySelector('#heroBtn') as HTMLElement;
    const pills = hdr.querySelectorAll('.pill');

    let ready3D = false;
    let time14Done = false;
    let exited = false;
    let startPhysicsEntrance = () => {};

    function playPageEntrance() {
      if (reduced || destroyed) return;
      gsap.from(h1Inner, { yPercent: 105, duration: 1.2, delay: 0.35, ease: 'expo.out' });
      gsap.from([heroSub, heroBtn], { y: 24, opacity: 0, duration: 1.0, delay: 0.55, stagger: 0.1, ease: 'expo.out' });
      gsap.from(pills, { y: -20, opacity: 0, duration: 0.9, delay: 0.4, stagger: 0.08, ease: 'expo.out' });
      startPhysicsEntrance();
    }

    function tryExitLoader() {
      if (exited || reduced || destroyed) return;
      if (!ready3D || !time14Done) return;
      exited = true;
      const tl = gsap.timeline({
        onComplete: () => {
          if (loader) loader.style.display = 'none';
        },
      });
      if (loaderLine) {
        tl.to(loaderLine, { yPercent: -110, duration: 0.55, ease: 'expo.in' });
      }
      tl.add(() => playPageEntrance(), '-=0.15');
      if (loader) {
        tl.to(loader, { clipPath: 'inset(0 0 100% 0)', duration: 0.8, ease: 'expo.inOut' }, '<');
      }
    }

    if (!reduced && loader && loaderLine) {
      gsap.to(loaderLine, { yPercent: 0, duration: 0.7, delay: 0.15, ease: 'expo.out' });
      safeTimeout(() => {
        time14Done = true;
        tryExitLoader();
      }, 1400);
      safeTimeout(() => {
        ready3D = true;
        time14Done = true;
        tryExitLoader();
      }, 6000);
    } else if (loader) {
      loader.style.display = 'none';
    }

    // 4. Logo ticker (rAF, only while visible)
    {
      const tickerSec = root.querySelector('#tickerSec') as HTMLElement;
      const mTrack = root.querySelector('#mTrack') as HTMLElement;
      const mList = root.querySelector('#mList') as HTMLElement;
      let tx = 0;
      let boost = 0;
      let lastSY = window.scrollY;
      let tickerVis = false;
      let lastNow = performance.now();
      let rafId = 0;

      if (!reduced) {
        const onScrollTicker = () => {
          const sy = window.scrollY;
          boost += Math.abs(sy - lastSY) * 2.2;
          lastSY = sy;
        };
        window.addEventListener('scroll', onScrollTicker, { passive: true });
        cleanups.push(() => window.removeEventListener('scroll', onScrollTicker));

        const io = new IntersectionObserver(
          (entries) => {
            tickerVis = entries[0].isIntersecting;
            if (tickerVis) lastNow = performance.now();
          },
          { rootMargin: '100px' }
        );
        io.observe(tickerSec);
        cleanups.push(() => io.disconnect());

        const tickMarquee = (now: number) => {
          if (destroyed) return;
          const dt = Math.min(0.1, (now - lastNow) / 1000);
          lastNow = now;
          if (tickerVis) {
            const lw = mList.getBoundingClientRect().width;
            if (lw > 0) {
              const phoneMult = window.innerWidth <= 820 ? 2.4 : 1;
              tx -= (70 + boost) * dt * (window.innerWidth / 1536) * phoneMult;
              while (tx <= -lw) tx += lw;
              mTrack.style.transform = `translate3d(${tx.toFixed(2)}px,0,0)`;
            }
            boost *= Math.pow(0.04, dt);
          }
          rafId = requestAnimationFrame(tickMarquee);
        };
        rafId = requestAnimationFrame(tickMarquee);
        cleanups.push(() => cancelAnimationFrame(rafId));
      }
    }

    // 5. Section 3 — Timeline, Playhead, Tile Video & FLIP Flight
    {
      const storyEl = root.querySelector('#story') as HTMLElement;
      const tlWrap = root.querySelector('#tlWrap') as HTMLElement;
      const tlSlots = Array.from(root.querySelectorAll('.tl-slot')) as HTMLElement[];
      const blocks = tlSlots.map((s) => s.querySelector('.clip-block') as HTMLElement);
      const firstInner = blocks[0].querySelector('.clip-inner') as HTMLElement;
      const tiles = Array.from(root.querySelectorAll('.tile')) as HTMLElement[];
      const tileCanvases = tiles.map((t) => t.querySelector('canvas') as HTMLCanvasElement);
      const tileCtxs = tileCanvases.map((c) => c.getContext('2d')!);
      const sSlots = Array.from(root.querySelectorAll('.s-slot')) as HTMLElement[];
      const stmtWrap = root.querySelector('#stmtWrap') as HTMLElement;
      const playhead = root.querySelector('#playhead') as HTMLElement;
      const tcEl = root.querySelector('#tc') as HTMLElement;
      const pauseBtn = root.querySelector('#tlPause') as HTMLButtonElement;
      const iconPause = root.querySelector('#iconPause') as SVGElement;
      const iconPlay = root.querySelector('#iconPlay') as SVGElement;
      const tileVid = root.querySelector('#tileVid') as HTMLVideoElement;

      const K = 1280 / 2418;
      const S_W = 572 * K;
      const Y_TOP = (65.5 * 720) / 1360;
      const Y_BOT = (709.5 * 720) / 1360;
      const CROPS: ReadonlyArray<readonly [number, number]> = [
        [262 * K, Y_TOP],
        [922.5 * K, Y_TOP],
        [1585 * K, Y_TOP],
        [262 * K, Y_BOT],
        [922.5 * K, Y_BOT],
      ];

      let storyVis = false;
      let playing = !reduced;
      let tlTime = 2.4;
      let lastPlayNow = performance.now();
      let videoReady = false;
      let tlRaf = 0;

      function sizeTiles() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        tiles.forEach((tile, i) => {
          const w = tile.getBoundingClientRect().width || 120;
          tile.style.setProperty('--tglow', (w * 0.15).toFixed(1) + 'px');
          const px = Math.max(64, Math.round(w * dpr));
          if (tileCanvases[i].width !== px) {
            tileCanvases[i].width = px;
            tileCanvases[i].height = px;
          }
        });
      }

      if (!reduced) {
        const onLoaded = () => {
          if (destroyed) return;
          videoReady = true;
          tileCanvases.forEach((c) => c.classList.add('on'));
        };
        tileVid.addEventListener('loadeddata', onLoaded);
        cleanups.push(() => {
          tileVid.removeEventListener('loadeddata', onLoaded);
          tileVid.pause();
        });
        tileVid.src = VIDEO_URL;
        tileVid.play().catch(() => {});
      }

      function setPlayhead(t: number) {
        const pct = 8 + (89.6 * t) / 6;
        playhead.style.left = pct.toFixed(3) + '%';
        const ss = Math.floor(t);
        const cc = Math.floor((t - ss) * 100);
        tcEl.textContent = `00:${String(ss).padStart(2, '0')}.${String(cc).padStart(2, '0')}`;
      }
      setPlayhead(tlTime);

      const onPauseClick = () => {
        playing = !playing;
        iconPause.style.display = playing ? 'block' : 'none';
        iconPlay.style.display = playing ? 'none' : 'block';
        pauseBtn.setAttribute('aria-label', playing ? 'Pause timeline' : 'Play timeline');
        if (!reduced) {
          if (playing) tileVid.play().catch(() => {});
          else tileVid.pause();
        }
        lastPlayNow = performance.now();
      };
      pauseBtn.addEventListener('click', onPauseClick);
      cleanups.push(() => pauseBtn.removeEventListener('click', onPauseClick));

      let mode: 'tracks' | 'sentence' = 'tracks';
      let flightTL: gsap.core.Timeline | null = null;
      let firstRevealed = false;

      function computeTarget(i: number) {
        const sr = sSlots[i].getBoundingClientRect();
        const tr = tlSlots[i].getBoundingClientRect();
        const scale = sr.width / Math.max(1, tr.width);
        const x = sr.left - tr.left + (sr.width - tr.width) / 2;
        const y = sr.top - tr.top + (sr.height - tr.height) / 2;
        return { x, y, scale };
      }

      function snapMode() {
        if (flightTL) {
          flightTL.kill();
          flightTL = null;
        }
        blocks.forEach((b, i) => {
          if (mode === 'sentence') {
            const t = computeTarget(i);
            gsap.set(b, { x: t.x, y: t.y, scale: t.scale, rotation: 0 });
          } else {
            gsap.set(b, { x: 0, y: 0, scale: 1, rotation: 0 });
          }
        });
      }

      function flyTo(nextMode: 'tracks' | 'sentence') {
        if (mode === nextMode) return;
        mode = nextMode;
        if (reduced) {
          snapMode();
          return;
        }
        if (flightTL) flightTL.kill();
        const tl = gsap.timeline();
        flightTL = tl;
        const stag = nextMode === 'sentence' ? 0.1 : 0.05;
        blocks.forEach((b, i) => {
          const start = i * stag;
          const dest = nextMode === 'sentence' ? computeTarget(i) : { x: 0, y: 0, scale: 1 };
          const randRot = Math.random() * 30 - 15;
          tl.to(b, { x: dest.x, y: dest.y, scale: dest.scale, duration: 1.5, ease: 'power2.inOut' }, start);
          tl.to(b, { rotation: randRot, duration: 0.75, ease: 'power2.in' }, start);
          tl.to(b, { rotation: 0, duration: 0.75, ease: 'power2.out' }, start + 0.75);
        });
      }

      let lastW = window.innerWidth;
      const onResizeTiles = () => {
        sizeTiles();
        if (window.innerWidth !== lastW) {
          lastW = window.innerWidth;
          snapMode();
        }
      };
      window.addEventListener('resize', onResizeTiles);
      cleanups.push(() => {
        window.removeEventListener('resize', onResizeTiles);
        flightTL?.kill();
      });
      sizeTiles();
      snapMode();
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          if (destroyed) return;
          sizeTiles();
          snapMode();
        });
      }

      let prevSY = window.scrollY;
      const onScrollStory = () => {
        const sy = window.scrollY;
        const dy = sy - prevSY;
        prevSY = sy;

        if (!firstRevealed && !reduced && mode === 'tracks') {
          const tr = tlWrap.getBoundingClientRect();
          if (tr.top < window.innerHeight + 300) {
            firstRevealed = true;
            gsap.from(firstInner, { y: -300, rotation: 15, duration: 2.0, ease: 'power1.out' });
          }
        }

        if (!storyVis || Math.abs(dy) < 0.5) return;
        const sr = stmtWrap.getBoundingClientRect();
        const onScreen = sr.top < window.innerHeight && sr.bottom > 0;
        if (onScreen) {
          if (dy > 0) flyTo('sentence');
          else flyTo('tracks');
        }
      };
      window.addEventListener('scroll', onScrollStory, { passive: true });
      cleanups.push(() => window.removeEventListener('scroll', onScrollStory));

      const storyIO = new IntersectionObserver(
        (entries) => {
          storyVis = entries[0].isIntersecting;
          if (storyVis) {
            lastPlayNow = performance.now();
            if (playing && !reduced) tileVid.play().catch(() => {});
          }
        },
        { rootMargin: '200px' }
      );
      storyIO.observe(storyEl);
      cleanups.push(() => storyIO.disconnect());

      const tickTimeline = (now: number) => {
        if (destroyed) return;
        const dt = Math.min(0.1, (now - lastPlayNow) / 1000);
        lastPlayNow = now;
        if (storyVis) {
          if (playing && !reduced) {
            tlTime = (tlTime + dt) % 6;
            setPlayhead(tlTime);
          }
          if (videoReady && tileVid.readyState >= 2 && !reduced) {
            for (let i = 0; i < 5; i++) {
              const cv = tileCanvases[i];
              tileCtxs[i].drawImage(tileVid, CROPS[i][0], CROPS[i][1], S_W, S_W, 0, 0, cv.width, cv.height);
            }
          }
        }
        tlRaf = requestAnimationFrame(tickTimeline);
      };
      tlRaf = requestAnimationFrame(tickTimeline);
      cleanups.push(() => cancelAnimationFrame(tlRaf));
    }

    // 6. Section 1 — Live 3D Keychain (Three.js 0.169 + Rapier 3D 0.14.0)
    (async function initKeychain() {
      try {
        const RAPIER = (await import('@dimforge/rapier3d-compat')).default;
        await RAPIER.init();
        if (destroyed) return;

        const heroEl = root.querySelector('#hero') as HTMLElement;
        const canvas = root.querySelector('#heroCv') as HTMLCanvasElement;

        const renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          preserveDrawingBuffer: true,
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x11141e, 0);

        const scene = new THREE.Scene();
        const pmrem = new THREE.PMREMGenerator(renderer);
        const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        scene.environmentIntensity = 1.05;

        const rim = new THREE.DirectionalLight(0xffffff, 1.6);
        rim.position.set(-29, -14.8, -35);
        rim.target.position.set(0, 2.2, 0);
        scene.add(rim, rim.target);

        const key = new THREE.DirectionalLight(0xffffff, 1.1);
        key.position.set(6, 10, 12);
        scene.add(key);

        const rig = new THREE.Group();
        rig.position.set(0, reduced ? 0 : -4, 10);
        scene.add(rig);

        const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
        rig.add(camera);

        function sizeHero() {
          const w = heroEl.clientWidth || window.innerWidth;
          const h = heroEl.clientHeight || window.innerHeight;
          renderer.setSize(w, h, false);
          const asp = w / Math.max(1, h);
          camera.aspect = asp;
          if (asp >= 0.9) camera.position.set(0, 1.06, -4.4);
          else camera.position.set(0, -0.9, 2.2);
          camera.updateProjectionMatrix();
        }
        sizeHero();
        window.addEventListener('resize', sizeHero);

        const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
        let worldFreed = false;
        let animRaf = 0;

        cleanups.push(() => {
          cancelAnimationFrame(animRaf);
          window.removeEventListener('resize', sizeHero);
          envRT.dispose();
          pmrem.dispose();
          renderer.dispose();
          if (!worldFreed) {
            worldFreed = true;
            try {
              world.free();
            } catch (_) {}
          }
        });

        const GRP_NONE = 1 << 0;
        const GRP_TAGS = 1 << 1;
        const GRP_CHAIN = 1 << 2;
        const makeGroups = (mem: number, fil: number) => ((mem & 0xffff) << 16) | (fil & 0xffff);
        const TAG_GROUPS = makeGroups(GRP_TAGS, GRP_TAGS);
        const LINK_GROUPS = makeGroups(GRP_CHAIN, GRP_NONE);
        const RING_GROUPS = makeGroups(GRP_CHAIN, GRP_TAGS | GRP_CHAIN);

        const RING_CENTER = new THREE.Vector3(0, 3.2, 0);
        const RING_R = 0.5;

        const steelMat = new THREE.MeshStandardMaterial({ color: 0xa9afba, metalness: 1, roughness: 0.2 });
        const loopMat = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 1, roughness: 0.18 });
        const beadMat = new THREE.MeshPhysicalMaterial({
          color: 0xf4b942,
          metalness: 0.25,
          roughness: 0.08,
          transmission: 0.45,
          thickness: 0.25,
          ior: 1.6,
          iridescence: 0.8,
          clearcoat: 1,
          clearcoatRoughness: 0.04,
        });

        const mainRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 24, 64), steelMat);
        mainRing.position.copy(RING_CENTER);
        scene.add(mainRing);

        function makeLoop(r = 0.075, tube = 0.0225) {
          const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 16, 32), loopMat);
          m.rotation.y = Math.PI / 2;
          return m;
        }

        function buildClapperboard() {
          const g = new THREE.Group();
          const slateMat = new THREE.MeshPhysicalMaterial({
            color: 0x181d26,
            metalness: 0.15,
            roughness: 0.28,
            clearcoat: 0.85,
            clearcoatRoughness: 0.12,
          });
          const body = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.72, 0.12, 4, 0.045), slateMat);
          body.position.set(0, -0.1, 0);
          g.add(body);

          // Frosted slate info lines via canvas texture
          const c = document.createElement('canvas');
          c.width = 256;
          c.height = 192;
          const ctx = c.getContext('2d')!;
          ctx.fillStyle = '#181d26';
          ctx.fillRect(0, 0, 256, 192);
          ctx.strokeStyle = 'rgba(235,242,255,0.75)';
          ctx.lineWidth = 5;
          ctx.strokeRect(18, 22, 220, 148);
          ctx.beginPath();
          ctx.moveTo(18, 76);
          ctx.lineTo(238, 76);
          ctx.moveTo(18, 126);
          ctx.lineTo(238, 126);
          ctx.moveTo(128, 76);
          ctx.lineTo(128, 170);
          ctx.stroke();
          ctx.fillStyle = '#38d9a9';
          ctx.fillRect(32, 38, 84, 22);
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.fillRect(32, 92, 72, 16);
          ctx.fillRect(144, 92, 72, 16);
          const slateTex = new THREE.CanvasTexture(c);
          slateTex.colorSpace = THREE.SRGBColorSpace;
          const faceMat = new THREE.MeshPhysicalMaterial({
            map: slateTex,
            roughness: 0.22,
            clearcoat: 1,
          });
          const face = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.62, 0.132, 3, 0.02), faceMat);
          face.position.set(0, -0.1, 0);
          g.add(face);

          // Diagonal striped clapper top bar (slightly angled open)
          const sc = document.createElement('canvas');
          sc.width = 256;
          sc.height = 64;
          const sctx = sc.getContext('2d')!;
          sctx.fillStyle = '#f4f6fa';
          sctx.fillRect(0, 0, 256, 64);
          sctx.fillStyle = '#16191f';
          for (let x = -64; x < 320; x += 56) {
            sctx.beginPath();
            sctx.moveTo(x, 0);
            sctx.lineTo(x + 28, 0);
            sctx.lineTo(x + 6, 64);
            sctx.lineTo(x - 22, 64);
            sctx.closePath();
            sctx.fill();
          }
          const stripeTex = new THREE.CanvasTexture(sc);
          stripeTex.colorSpace = THREE.SRGBColorSpace;
          const barMat = new THREE.MeshPhysicalMaterial({
            map: stripeTex,
            roughness: 0.2,
            clearcoat: 0.9,
          });
          const bar = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.17, 0.13, 3, 0.03), barMat);
          bar.position.set(0.03, 0.36, 0);
          bar.rotation.z = 0.14;
          g.add(bar);

          const lp = makeLoop();
          lp.position.set(0, 0.54, 0);
          g.add(lp);
          return g;
        }

        function buildCrystalEnd() {
          const g = new THREE.Group();
          const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.115, 0), beadMat);
          crystal.scale.set(0.9, 1.25, 0.9);
          g.add(crystal);
          return g;
        }

        function buildCameraLens() {
          const g = new THREE.Group();
          const barrelMat = new THREE.MeshPhysicalMaterial({
            color: 0xdce1ea,
            metalness: 0.92,
            roughness: 0.18,
            clearcoat: 0.6,
          });
          const darkRingMat = new THREE.MeshPhysicalMaterial({
            color: 0x1a1f2b,
            metalness: 0.4,
            roughness: 0.3,
            clearcoat: 0.8,
          });
          const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 48), barrelMat);
          outer.rotation.x = Math.PI / 2;
          g.add(outer);

          const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 24, 48), darkRingMat);
          bezel.position.z = 0.095;
          g.add(bezel);
          const bezelBack = bezel.clone();
          bezelBack.position.z = -0.095;
          g.add(bezelBack);

          // Recessed sapphire multi-coated optical glass dome
          const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x2246ff,
            metalness: 0.15,
            roughness: 0.04,
            transmission: 0.55,
            ior: 1.65,
            iridescence: 1,
            iridescenceIOR: 1.85,
            iridescenceThicknessRange: [220, 760],
            clearcoat: 1,
            clearcoatRoughness: 0.02,
          });
          const glass = new THREE.Mesh(new THREE.SphereGeometry(0.32, 36, 24), glassMat);
          glass.scale.set(1, 1, 0.42);
          g.add(glass);

          // Tiny glowing red REC indicator dot
          const recMat = new THREE.MeshStandardMaterial({
            color: 0xff2d46,
            emissive: 0xff2d46,
            emissiveIntensity: 0.6,
            roughness: 0.2,
          });
          const rec = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 16), recMat);
          rec.position.set(0.28, 0.24, 0.12);
          g.add(rec);

          const lp = makeLoop();
          lp.position.set(0, 0.49, 0);
          g.add(lp);
          return g;
        }

        function buildPlayBadge() {
          const g = new THREE.Group();
          const coralMat = new THREE.MeshPhysicalMaterial({
            color: 0xff3b5c,
            roughness: 0.16,
            metalness: 0.05,
            iridescence: 0.35,
            clearcoat: 1,
            clearcoatRoughness: 0.05,
          });
          const base = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.72, 0.2, 6, 0.16), coralMat);
          g.add(base);

          // Extruded rounded white 3D Play triangle
          const tri = new THREE.Shape();
          tri.moveTo(-0.14, 0.2);
          tri.lineTo(0.22, 0);
          tri.lineTo(-0.14, -0.2);
          tri.closePath();
          const triGeo = new THREE.ExtrudeGeometry(tri, {
            depth: 0.24,
            bevelEnabled: true,
            bevelThickness: 0.028,
            bevelSize: 0.026,
            bevelSegments: 5,
          });
          triGeo.translate(0, 0, -0.12);
          const whiteMat = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            roughness: 0.14,
            clearcoat: 1,
          });
          g.add(new THREE.Mesh(triGeo, whiteMat));

          const lp = makeLoop();
          lp.position.set(0, 0.46, 0);
          g.add(lp);
          return g;
        }

        function buildShuttleTag() {
          const g = new THREE.Group();
          const obsMat = new THREE.MeshPhysicalMaterial({
            color: 0x1b2029,
            metalness: 0.72,
            roughness: 0.24,
            clearcoat: 0.7,
          });
          const goldMat = new THREE.MeshPhysicalMaterial({
            color: 0xe6be7a,
            metalness: 0.96,
            roughness: 0.18,
            clearcoat: 0.5,
          });
          const plate = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.92, 0.09, 5, 0.08), obsMat);
          g.add(plate);

          const dialRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 20, 40), goldMat);
          dialRing.position.set(0, -0.12, 0.045);
          g.add(dialRing);
          const dialBack = dialRing.clone();
          dialBack.position.z = -0.045;
          g.add(dialBack);

          const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.13, 28), goldMat);
          knob.rotation.x = Math.PI / 2;
          knob.position.set(0, -0.12, 0);
          g.add(knob);

          const accentBar = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.055, 0.105, 3, 0.02), goldMat);
          accentBar.position.set(0, 0.2, 0);
          g.add(accentBar);

          const lp = makeLoop(0.07, 0.021);
          lp.position.set(0, 0.53, 0);
          g.add(lp);
          return g;
        }

        type CharmCollider =
          | { type: 'cuboid'; hx: number; hy: number; hz: number }
          | { type: 'ball'; r: number };

        const CHARM_SPECS: Array<{
          theta: number;
          phi: number;
          z: number;
          col: CharmCollider;
          density: number;
          offset: number;
          links: number;
          ropeL: number;
          beads: boolean;
          build: () => THREE.Group;
        }> = [
          {
            theta: -50,
            phi: -64,
            z: -0.2,
            col: { type: 'cuboid', hx: 0.42, hy: 0.52, hz: 0.15 },
            density: 1.4,
            offset: 0.64,
            links: 8,
            ropeL: 0.06,
            beads: false,
            build: buildClapperboard,
          },
          {
            theta: -18,
            phi: -16,
            z: 0.4,
            col: { type: 'ball', r: 0.12 },
            density: 30,
            offset: 0.22,
            links: 9,
            ropeL: 0.135,
            beads: true,
            build: buildCrystalEnd,
          },
          {
            theta: 14,
            phi: 10,
            z: 0.8,
            col: { type: 'cuboid', hx: 0.45, hy: 0.45, hz: 0.15 },
            density: 1.4,
            offset: 0.56,
            links: 9,
            ropeL: 0.06,
            beads: false,
            build: buildCameraLens,
          },
          {
            theta: 40,
            phi: 46,
            z: 0.15,
            col: { type: 'cuboid', hx: 0.44, hy: 0.38, hz: 0.14 },
            density: 1.4,
            offset: 0.52,
            links: 10,
            ropeL: 0.06,
            beads: false,
            build: buildPlayBadge,
          },
          {
            theta: 84,
            phi: 88,
            z: -0.25,
            col: { type: 'cuboid', hx: 0.24, hy: 0.48, hz: 0.08 },
            density: 4,
            offset: 0.6,
            links: 9,
            ropeL: 0.06,
            beads: false,
            build: buildShuttleTag,
          },
        ];

        const metalLinkGeo = new THREE.TorusGeometry(0.062, 0.02, 12, 24);
        metalLinkGeo.scale(1, 1.5, 1);
        const beadLinkGeo = new THREE.OctahedronGeometry(0.072, 0);
        const startRingGeo = new THREE.TorusGeometry(0.12, 0.0144, 14, 28);
        startRingGeo.rotateY(Math.PI / 2);
        const endRingGeo = new THREE.TorusGeometry(0.08, 0.0096, 14, 28);
        endRingGeo.rotateY(Math.PI / 2);

        type RigidBody = InstanceType<typeof RAPIER.RigidBody>;
        const allBodies: RigidBody[] = [];
        const charmBodies: RigidBody[] = [];
        const chains: Array<{
          spec: (typeof CHARM_SPECS)[number];
          startRing: RigidBody;
          startMesh: THREE.Mesh;
          linkBodies: RigidBody[];
          linkDirs: THREE.Vector3[];
          endRing: RigidBody;
          endMesh: THREE.Mesh;
          charmBody: RigidBody;
          charmMesh: THREE.Group;
          inst: THREE.InstancedMesh;
        }> = [];

        const deg2rad = (d: number) => (d * Math.PI) / 180;

        for (const sp of CHARM_SPECS) {
          const thRad = deg2rad(sp.theta - 90);
          const bx = RING_CENTER.x + RING_R * Math.cos(thRad);
          const by = RING_CENTER.y + RING_R * Math.sin(thRad);

          const anchor = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(bx, by, 0));

          const startRing = world.createRigidBody(
            RAPIER.RigidBodyDesc.dynamic()
              .setTranslation(bx, by, 0)
              .setLinearDamping(2.3)
              .setAngularDamping(2.9)
              .setCanSleep(true)
          );
          world.createCollider(
            RAPIER.ColliderDesc.cuboid(0.12 * 0.12, 0.12, 0.12)
              .setDensity(5)
              .setCollisionGroups(RING_GROUPS),
            startRing
          );
          world.createImpulseJoint(
            RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
            anchor,
            startRing,
            true
          );
          const startMesh = new THREE.Mesh(startRingGeo, steelMat);
          scene.add(startMesh);
          allBodies.push(startRing);

          const linkBodies: RigidBody[] = [];
          const linkDirs: THREE.Vector3[] = [];
          for (let i = 0; i < sp.links; i++) {
            const lb = world.createRigidBody(
              RAPIER.RigidBodyDesc.dynamic()
                .setTranslation(bx + 0.5, by, 0)
                .setLinearDamping(2.3)
                .setAngularDamping(2.9)
                .setCanSleep(true)
            );
            world.createCollider(
              RAPIER.ColliderDesc.ball(0.1).setDensity(1).setCollisionGroups(LINK_GROUPS),
              lb
            );
            if (i === 0) {
              world.createImpulseJoint(
                RAPIER.JointData.spherical({ x: 0, y: -0.12, z: 0 }, { x: 0, y: 0, z: 0 }),
                startRing,
                lb,
                true
              );
            } else {
              world.createImpulseJoint(
                RAPIER.JointData.rope(sp.ropeL, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }),
                linkBodies[i - 1],
                lb,
                true
              );
            }
            linkBodies.push(lb);
            linkDirs.push(new THREE.Vector3(0, -1, 0));
            allBodies.push(lb);
          }

          const endRing = world.createRigidBody(
            RAPIER.RigidBodyDesc.dynamic()
              .setTranslation(bx, by, 0)
              .setLinearDamping(2.3)
              .setAngularDamping(2.9)
              .setCanSleep(true)
          );
          world.createCollider(
            RAPIER.ColliderDesc.cuboid(0.08 * 0.12, 0.08, 0.08)
              .setDensity(5)
              .setCollisionGroups(RING_GROUPS),
            endRing
          );
          world.createImpulseJoint(
            RAPIER.JointData.spherical({ x: 0, y: -0.08, z: 0 }, { x: 0, y: 0, z: 0 }),
            linkBodies[linkBodies.length - 1],
            endRing,
            true
          );
          const endMesh = new THREE.Mesh(endRingGeo, steelMat);
          scene.add(endMesh);
          allBodies.push(endRing);

          const charmBody = world.createRigidBody(
            RAPIER.RigidBodyDesc.dynamic()
              .setTranslation(bx, by, sp.z)
              .setLinearDamping(2.3)
              .setAngularDamping(2.9)
              .setCanSleep(true)
          );
          const cDesc =
            sp.col.type === 'ball'
              ? RAPIER.ColliderDesc.ball(sp.col.r)
              : RAPIER.ColliderDesc.cuboid(sp.col.hx, sp.col.hy, sp.col.hz);
          world.createCollider(cDesc.setDensity(sp.density).setCollisionGroups(TAG_GROUPS), charmBody);

          world.createImpulseJoint(
            RAPIER.JointData.fixed(
              { x: 0, y: 0, z: 0 },
              { x: 0, y: 0, z: 0, w: 1 },
              { x: 0, y: sp.offset, z: 0 },
              { x: 0, y: 0, z: 0, w: 1 }
            ),
            endRing,
            charmBody,
            true
          );

          const phiRad = deg2rad(sp.phi - 90);
          charmBody.addForce({ x: 0.7 * Math.cos(phiRad), y: 0.7 * Math.sin(phiRad), z: sp.z }, true);

          const charmMesh = sp.build();
          scene.add(charmMesh);
          allBodies.push(charmBody);
          charmBodies.push(charmBody);

          const inst = new THREE.InstancedMesh(
            sp.beads ? beadLinkGeo : metalLinkGeo,
            sp.beads ? beadMat : steelMat,
            sp.links
          );
          scene.add(inst);

          chains.push({
            spec: sp,
            startRing,
            startMesh,
            linkBodies,
            linkDirs,
            endRing,
            endMesh,
            charmBody,
            charmMesh,
            inst,
          });
        }

        const qTmp = new THREE.Quaternion();
        const qYawFix = new THREE.Quaternion();
        const qId = new THREE.Quaternion();
        const vZ = new THREE.Vector3();
        const vUp = new THREE.Vector3(0, 1, 0);
        const vPos = new THREE.Vector3();
        const vNext = new THREE.Vector3();
        const vDir = new THREE.Vector3();
        const qAlign = new THREE.Quaternion();
        const qTwist = new THREE.Quaternion();
        const m4 = new THREE.Matrix4();
        const vScale = new THREE.Vector3(1, 1, 1);

        function clampYaw(body: RigidBody, maxRad: number) {
          const r = body.rotation();
          qTmp.set(r.x, r.y, r.z, r.w);
          vZ.set(0, 0, 1).applyQuaternion(qTmp);
          const yaw = Math.atan2(vZ.x, vZ.z);
          if (Math.abs(yaw) > maxRad) {
            const diff = Math.sign(yaw) * maxRad - yaw;
            qYawFix.setFromAxisAngle(vUp, diff);
            qTmp.premultiply(qYawFix);
            body.setRotation({ x: qTmp.x, y: qTmp.y, z: qTmp.z, w: qTmp.w }, false);
            const av = body.angvel();
            body.setAngvel({ x: av.x, y: 0, z: av.z }, false);
          }
        }

        function syncVisuals(dt: number) {
          const limStart = deg2rad(15);
          const limEnd = deg2rad(12);
          for (const ch of chains) {
            if (!reduced) {
              clampYaw(ch.startRing, limStart);
              clampYaw(ch.endRing, limEnd);
              clampYaw(ch.charmBody, limEnd);
              if (!ch.charmBody.isSleeping()) {
                const r = ch.charmBody.rotation();
                qTmp.set(r.x, r.y, r.z, r.w).slerp(qId, 0.001);
                ch.charmBody.setRotation({ x: qTmp.x, y: qTmp.y, z: qTmp.z, w: qTmp.w }, false);
              }
            }

            const sr = ch.startRing.translation();
            const srq = ch.startRing.rotation();
            ch.startMesh.position.set(sr.x, sr.y, sr.z);
            ch.startMesh.quaternion.set(srq.x, srq.y, srq.z, srq.w);

            const er = ch.endRing.translation();
            const erq = ch.endRing.rotation();
            ch.endMesh.position.set(er.x, er.y, er.z);
            ch.endMesh.quaternion.set(erq.x, erq.y, erq.z, erq.w);

            const cr = ch.charmBody.translation();
            const crq = ch.charmBody.rotation();
            ch.charmMesh.position.set(cr.x, cr.y, cr.z);
            ch.charmMesh.quaternion.set(crq.x, crq.y, crq.z, crq.w);

            const n = ch.linkBodies.length;
            const lf = Math.min(1, 10 * dt);
            for (let i = 0; i < n; i++) {
              const p = ch.linkBodies[i].translation();
              vPos.set(p.x, p.y, p.z);
              if (i < n - 1) {
                const np = ch.linkBodies[i + 1].translation();
                vNext.set(np.x, np.y, np.z);
                vDir.subVectors(vNext, vPos);
              } else {
                const pp = ch.linkBodies[i - 1].translation();
                vNext.set(pp.x, pp.y, pp.z);
                vDir.subVectors(vPos, vNext);
              }
              if (vDir.lengthSq() > 1e-6) {
                vDir.normalize();
                ch.linkDirs[i].lerp(vDir, lf).normalize();
              }
              qAlign.setFromUnitVectors(vUp, ch.linkDirs[i]);
              if (!ch.spec.beads) {
                const tw = deg2rad(i * 16 + (i % 2) * 90);
                qTwist.setFromAxisAngle(vUp, tw);
                qAlign.multiply(qTwist);
              }
              m4.compose(vPos, qAlign, vScale);
              ch.inst.setMatrixAt(i, m4);
            }
            ch.inst.instanceMatrix.needsUpdate = true;
          }
        }

        startPhysicsEntrance = () => {
          if (reduced || destroyed || worldFreed) return;
          const proxy = { p: 0 };
          const tl = gsap.timeline({
            defaults: { duration: 1.5, delay: 0.5, ease: 'elastic.out(1, 1)' },
          });
          tl.to(rig.position, { y: 0 }, 0);
          tl.to(
            proxy,
            {
              p: 1,
              onUpdate: () => {
                if (destroyed || worldFreed) return;
                const gs = proxy.p >= 1 ? 1 : -0.25;
                for (let i = 0; i < allBodies.length; i++) {
                  allBodies[i].setGravityScale(gs, true);
                }
              },
              onComplete: () => {
                if (destroyed || worldFreed) return;
                for (let i = 0; i < allBodies.length; i++) {
                  allBodies[i].setGravityScale(1, true);
                }
              },
            },
            0
          );
          cleanups.push(() => tl.kill());
        };

        let ptrInside = false;
        const ptrNDC = new THREE.Vector2();
        const raycaster = new THREE.Raycaster();
        const zPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
        const hitP = new THREE.Vector3();

        if (!reduced) {
          const onPointerMove = (e: PointerEvent) => {
            const r = canvas.getBoundingClientRect();
            ptrInside = e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right;
            if (ptrInside) {
              ptrNDC.x = ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1;
              ptrNDC.y = -((e.clientY - r.top) / Math.max(1, r.height)) * 2 + 1;
            }
          };
          window.addEventListener('pointermove', onPointerMove, { passive: true });
          cleanups.push(() => window.removeEventListener('pointermove', onPointerMove));
        }

        function applyMousePush(dt: number) {
          if (!ptrInside || dt > 0.1) return;
          raycaster.setFromCamera(ptrNDC, camera);
          if (!raycaster.ray.intersectPlane(zPlane, hitP)) return;
          for (const cb of charmBodies) {
            const t = cb.translation();
            const dx = t.x - hitP.x;
            const dy = t.y - hitP.y;
            const dz = t.z - hitP.z;
            const d = Math.hypot(dx, dy, dz);
            if (d > 0.0001 && d < 2) {
              const mag = (4.4 * Math.pow(1 - d / 2, 2) * dt) / d;
              cb.applyImpulse({ x: dx * mag, y: dy * mag, z: dz * mag }, true);
            }
          }
        }

        if (reduced) {
          for (let i = 0; i < 240; i++) world.step();
          syncVisuals(1 / 60);
          renderer.render(scene, camera);
          ready3D = true;
          return;
        }

        for (let i = 0; i < 30; i++) world.step();
        syncVisuals(1 / 60);
        renderer.render(scene, camera);
        ready3D = true;
        tryExitLoader();

        let heroVis = true;
        const heroIO = new IntersectionObserver((entries) => {
          heroVis = entries[0].isIntersecting;
        });
        heroIO.observe(heroEl);
        cleanups.push(() => heroIO.disconnect());

        let acc = 0;
        let lastT = performance.now();
        const STEP = 1 / 60;

        const animate = (now: number) => {
          if (destroyed || worldFreed) return;
          const dt = Math.min(0.1, (now - lastT) / 1000);
          lastT = now;
          if (heroVis) {
            acc += dt;
            while (acc >= STEP) {
              applyMousePush(STEP);
              world.step();
              acc -= STEP;
            }
            syncVisuals(dt);
            renderer.render(scene, camera);
          }
          animRaf = requestAnimationFrame(animate);
        };
        animRaf = requestAnimationFrame(animate);
      } catch (err) {
        console.error('3D Keychain init error:', err);
        ready3D = true;
        tryExitLoader();
      }
    })();

    return () => {
      destroyed = true;
      timeouts.forEach((id) => clearTimeout(id));
      cleanups.forEach((fn) => {
        try {
          fn();
        } catch (_) {}
      });
    };
  }, []);

  return (
    <div ref={rootRef}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <clipPath id="squircleClip" clipPathUnits="objectBoundingBox">
            <path id="squirclePath" d="" />
          </clipPath>
        </defs>
      </svg>

      <div id="loader" aria-hidden="true">
        <p>
          <span id="loaderLine">Cue the next frame.</span>
        </p>
      </div>

      <header className="hdr" id="hdr">
        <div className="pill pill-l">
          <a href="#" className="logo" aria-label="Kinetra home">
            Kinetra
            <i />
          </a>
          <nav className="nav" aria-label="Primary">
            <a href="#studio">Studio</a>
            <a href="#engine">Engine</a>
            <a href="#shaders">Shaders</a>
            <a href="#presets">Presets</a>
            <a href="#pricing">Pricing</a>
            <a href="#journal">Journal</a>
          </nav>
          <button type="button" className="more" aria-label="More">
            <svg viewBox="0 0 4 16" fill="currentColor" aria-hidden="true">
              <circle cx="2" cy="2" r="2" />
              <circle cx="2" cy="14" r="2" />
            </svg>
          </button>
        </div>
        <div className="pill pill-r">
          <a href="#login" className="login">
            Sign in
          </a>
          <a href="#try" className="try">
            Start free
          </a>
        </div>
      </header>

      <main>
        <section className="hero" id="hero">
          <canvas id="heroCv" aria-hidden="true" />
          <div className="hero-ui">
            <h1>
              <span className="h1-mask">
                <span className="h1-inner" id="h1Inner">
                  Direct the
                  <br />
                  Frame
                </span>
              </span>
            </h1>
            <div className="hero-r">
              <p className="hero-sub" id="heroSub">
                Kinetra, the programmable cinema
                <br />
                studio built for teams.
              </p>
              <a href="#story" className="hero-btn" id="heroBtn">
                Launch Studio
              </a>
            </div>
          </div>
        </section>

        <section className="ticker-sec" id="tickerSec">
          <p className="ticker-cap">Directors and motion labs worldwide cut with Kinetra</p>
          <div className="marquee" id="marquee">
            <div className="m-track" id="mTrack">
              <div className="m-list" id="mList">
                {WORDMARKS.map((w) => (
                  <span key={w.label} className={`m-item ${w.cls}`}>
                    {w.label}
                  </span>
                ))}
              </div>
              <div className="m-list" aria-hidden="true">
                {WORDMARKS.map((w) => (
                  <span key={w.label} className={`m-item ${w.cls}`}>
                    {w.label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="story" id="story">
          <div className="tl-wrap" id="tlWrap">
            <div className="tl-box" id="tlBox">
              <div className="tl-panel" />

              <button type="button" className="tl-pause" id="tlPause" aria-label="Pause timeline">
                <svg id="iconPause" viewBox="0 0 11 12" fill="#fff">
                  <rect x="1" y="0.5" width="3" height="11" rx="0.8" />
                  <rect x="7" y="0.5" width="3" height="11" rx="0.8" />
                </svg>
                <svg id="iconPlay" viewBox="0 0 11 12" fill="#fff" style={{ display: 'none' }}>
                  <path d="M2 1l8 5-8 5V1z" />
                </svg>
              </button>

              <div className="tl-ruler" aria-hidden="true">
                <span className="sec">0s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">1s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">2s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">3s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">4s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">5s</span>
                <i className="tick" />
                <i className="tick odd" />
                <span className="sec">6s</span>
              </div>

              <div className="tl-lane v1" />
              <div className="tl-lane v2" />
              <span className="tl-vlab v1">V1</span>
              <span className="tl-vlab v2">V2</span>

              {CLIPS.map((c, idx) => (
                <div className={`tl-slot ${c.lane}`} style={{ left: c.left }} data-i={idx} key={idx}>
                  <div className="clip-block">
                    <div className="clip-inner">
                      <div className={`tile ${c.cls}`}>
                        <canvas />
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <div className="playhead" id="playhead">
                <div className="tc" id="tc">
                  00:02.40
                </div>
              </div>
            </div>
          </div>

          <div className="stmt-wrap" id="stmtWrap">
            <h2 id="stmt">
              Kinetra
              <span className="s-slot" data-i="0" />
              is the programmable
              <span className="s-slot" data-i="1" />
              studio where directors can
              <span className="s-slot" data-i="2" />
              script and remix
              <span className="s-slot" data-i="3" />
              live motion systems
              <span className="s-slot" data-i="4" />
              directly on timeline.
            </h2>
          </div>

          <div className="end-spacer" />

          <video
            id="tileVid"
            muted
            loop
            playsInline
            crossOrigin="anonymous"
            preload="auto"
            style={{ display: 'none' }}
          />
        </section>
      </main>
    </div>
  );
}
