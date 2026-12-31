"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";

interface NewYearCardProps {
  senderName: string;
  customMessage?: string | null;
  initialTheme?: string;
  showMakeYours?: boolean;
}

const SOUND_ON_SVG =
  '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
const SOUND_OFF_SVG =
  '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>';
const MOON_SVG =
  '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
const SUN_SVG =
  '<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/>';

export default function NewYearCard({
  senderName,
  customMessage,
  initialTheme = "ivory",
  showMakeYours = true,
}: NewYearCardProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = document.getElementById("scene") as HTMLCanvasElement | null;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const envScreen = document.getElementById("envelope-screen")!;
    const envWrap = document.getElementById("envelope-wrap")!;
    const blossomTL = document.getElementById("blossom-tl")!;
    const blossomBL = document.getElementById("blossom-bl")!;
    const invitationEl = document.getElementById("invitation")!;
    const msgParagraphs = Array.from(document.querySelectorAll("#msg-body p"));
    const msgDividers = Array.from(
      document.querySelectorAll("#msg-body .msg-star-divider")
    );

    const replayBtn = document.getElementById("replay-btn")!;
    const soundBtn = document.getElementById("sound-btn")!;
    const soundIcon = document.getElementById("sound-icon")!;
    const soundLabel = document.getElementById("sound-label")!;
    const frontSoundBtn = document.getElementById("front-sound-btn")!;
    const frontSoundIcon = document.getElementById("front-sound-icon")!;
    const frontSoundLabel = document.getElementById("front-sound-label")!;
    const themeBtn = document.getElementById("theme-btn")!;
    const themeIcon = document.getElementById("theme-icon")!;
    const themeLabel = document.getElementById("theme-label")!;
    const frontThemeBtn = document.getElementById("front-theme-btn")!;
    const frontThemeIcon = document.getElementById("front-theme-icon")!;
    const frontThemeLabel = document.getElementById("front-theme-label")!;

    let W = 0;
    let H = 0;
    let DPR = 1;
    let horizonY = 0;
    let isNight = initialTheme === "night";
    let isOpen = false;
    let time = 0;
    let lastTs = 0;
    let autoTimer = 0.25;
    let timers: ReturnType<typeof setTimeout>[] = [];
    let rafId = 0;

    document.body.classList.toggle("theme-night", isNight);
    const initThemeSvg = isNight ? SUN_SVG : MOON_SVG;
    const initThemeLabel = isNight ? "Ivory" : "Dark";
    themeIcon.innerHTML = initThemeSvg;
    frontThemeIcon.innerHTML = initThemeSvg;
    themeLabel.textContent = initThemeLabel;
    frontThemeLabel.textContent = initThemeLabel;

    interface Star {
      x: number;
      y: number;
      r: number;
      base: number;
      phase: number;
      speed: number;
      tint: string;
    }
    interface Petal {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vrot: number;
      rx: number;
      ry: number;
      alpha: number;
      phase: number;
    }
    interface Building {
      x: number;
      w: number;
      h: number;
      spire: number;
      windows: { rx: number; ry: number; color: string }[];
    }
    interface Rocket {
      x: number;
      y: number;
      vx: number;
      vy: number;
      ty: number;
      trail: { x: number; y: number }[];
      palette: string[];
      stopLaunch: (() => void) | null;
    }
    interface Particle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      decay: number;
      gravity: number;
      drag: number;
      size: number;
      color: string;
      twinkle: boolean;
      trail: { x: number; y: number }[];
    }
    interface Ring {
      x: number;
      y: number;
      radius: number;
      maxRadius: number;
      alpha: number;
      color: string;
    }
    interface Flash {
      x: number;
      y: number;
      radius: number;
      alpha: number;
      color: string;
    }

    let stars: Star[] = [];
    let petals: Petal[] = [];
    let buildings: Building[] = [];
    let rockets: Rocket[] = [];
    let particles: Particle[] = [];
    let rings: Ring[] = [];
    let flashes: Flash[] = [];

    function schedule(fn: () => void, ms: number) {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    }

    function clearTimers() {
      timers.forEach(clearTimeout);
      timers = [];
    }

    const AudioEngine = (() => {
      let actx: AudioContext | null = null;
      let master: GainNode | null = null;
      let noiseBuffer: AudioBuffer | null = null;
      let flatNoiseBuffer: AudioBuffer | null = null;
      let muted = false;
      let activeLaunches = 0;

      function init() {
        if (actx) return;
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctx) return;
        actx = new Ctx();
        master = actx.createGain();
        master.gain.value = muted ? 0 : 0.78;
        master.connect(actx.destination);

        const len = actx.sampleRate * 2;
        noiseBuffer = actx.createBuffer(1, len, actx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        flatNoiseBuffer = actx.createBuffer(1, len, actx.sampleRate);
        const flat = flatNoiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          data[i] = w * Math.exp(-i / (actx.sampleRate * 0.56));
          flat[i] = w;
        }
      }

      function resume() {
        init();
        if (actx && actx.state === "suspended") actx.resume();
      }

      function toggleMute() {
        muted = !muted;
        if (master && actx) {
          master.gain.setTargetAtTime(
            muted ? 0 : 0.78,
            actx.currentTime,
            0.04
          );
        }
        return muted;
      }

      function playTone(freq: number, dur: number, vol: number, delay = 0) {
        if (!actx || !master || muted || actx.state !== "running") return;
        const t = actx.currentTime + delay;
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      }

      function playOpenChime() {
        resume();
        [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((n, i) => {
          playTone(n, 1.05, 0.1, i * 0.055);
        });
      }

      function playLaunch(duration = 0.45, xRatio = 0.5) {
        if (
          !actx ||
          !master ||
          !flatNoiseBuffer ||
          muted ||
          actx.state !== "running"
        )
          return null;
        const t = actx.currentTime;
        const dur = Math.max(0.28, Math.min(0.8, duration));
        const overlapScale =
          activeLaunches >= 2 ? 0.52 : activeLaunches === 1 ? 0.74 : 1;
        activeLaunches++;

        const bus = actx.createGain();
        bus.gain.setValueAtTime(overlapScale, t);

        if (actx.createStereoPanner) {
          const panner = actx.createStereoPanner();
          panner.pan.setValueAtTime(
            Math.max(-0.65, Math.min(0.65, (xRatio - 0.5) * 1.3)),
            t
          );
          bus.connect(panner);
          panner.connect(master);
        } else {
          bus.connect(master);
        }

        const thump = actx.createOscillator();
        const tg = actx.createGain();
        thump.type = "sine";
        thump.frequency.setValueAtTime(155 + Math.random() * 25, t);
        thump.frequency.exponentialRampToValueAtTime(46, t + 0.13);
        tg.gain.setValueAtTime(0.0001, t);
        tg.gain.linearRampToValueAtTime(0.13, t + 0.01);
        tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
        thump.connect(tg);
        tg.connect(bus);
        thump.start(t);
        thump.stop(t + 0.17);

        const whoosh = actx.createBufferSource();
        whoosh.buffer = flatNoiseBuffer;
        const bp = actx.createBiquadFilter();
        bp.type = "bandpass";
        bp.Q.setValueAtTime(1.7, t);
        bp.frequency.setValueAtTime(620 + Math.random() * 140, t);
        bp.frequency.exponentialRampToValueAtTime(
          2150 + Math.random() * 350,
          t + dur
        );
        const wg = actx.createGain();
        wg.gain.setValueAtTime(0.0001, t);
        wg.gain.linearRampToValueAtTime(0.095, t + 0.04);
        wg.gain.linearRampToValueAtTime(0.06, t + dur * 0.78);
        wg.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.02);
        whoosh.connect(bp);
        bp.connect(wg);
        wg.connect(bus);
        whoosh.start(t, Math.random() * 0.9);
        whoosh.stop(t + dur + 0.04);

        let stopped = false;
        const cleanupTimer = setTimeout(() => {
          if (!stopped) {
            stopped = true;
            activeLaunches = Math.max(0, activeLaunches - 1);
          }
        }, Math.ceil((dur + 0.06) * 1000));

        return () => {
          if (stopped || !actx) return;
          stopped = true;
          clearTimeout(cleanupTimer);
          activeLaunches = Math.max(0, activeLaunches - 1);
          const now = actx.currentTime;
          bus.gain.cancelScheduledValues(now);
          bus.gain.setTargetAtTime(0.0001, now, 0.018);
          setTimeout(() => {
            try {
              whoosh.stop();
            } catch {
              // ignore
            }
          }, 90);
        };
      }

      function playBoom(intensity = 1) {
        if (!actx || !master || !noiseBuffer || muted || actx.state !== "running")
          return;
        const t = actx.currentTime;

        const osc = actx.createOscillator();
        const og = actx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(118 * intensity, t);
        osc.frequency.exponentialRampToValueAtTime(28, t + 0.34);
        og.gain.setValueAtTime(0.24 * intensity, t);
        og.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        osc.connect(og);
        og.connect(master);
        osc.start(t);
        osc.stop(t + 0.44);

        const src = actx.createBufferSource();
        src.buffer = noiseBuffer;
        const lp = actx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(1900, t);
        lp.frequency.exponentialRampToValueAtTime(250, t + 0.92);
        const ng = actx.createGain();
        ng.gain.setValueAtTime(0.26 * intensity, t);
        ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.98);
        src.connect(lp);
        lp.connect(ng);
        ng.connect(master);
        src.start(t);
        src.stop(t + 1.02);
      }

      return { resume, toggleMute, playOpenChime, playLaunch, playBoom };
    })();

    function syncSoundUI(muted: boolean) {
      const svg = muted ? SOUND_OFF_SVG : SOUND_ON_SVG;
      const label = muted ? "Muted" : "Sound";
      soundIcon.innerHTML = svg;
      frontSoundIcon.innerHTML = svg;
      soundLabel.textContent = label;
      frontSoundLabel.textContent = label;
    }

    function handleSoundToggle(e: Event) {
      e.stopPropagation();
      AudioEngine.resume();
      syncSoundUI(AudioEngine.toggleMute());
    }

    function handleThemeToggle(e: Event) {
      e.stopPropagation();
      isNight = !isNight;
      document.body.classList.toggle("theme-night", isNight);
      const svg = isNight ? SUN_SVG : MOON_SVG;
      const label = isNight ? "Ivory" : "Dark";
      themeIcon.innerHTML = svg;
      frontThemeIcon.innerHTML = svg;
      themeLabel.textContent = label;
      frontThemeLabel.textContent = label;
    }

    soundBtn.addEventListener("click", handleSoundToggle);
    frontSoundBtn.addEventListener("click", handleSoundToggle);
    themeBtn.addEventListener("click", handleThemeToggle);
    frontThemeBtn.addEventListener("click", handleThemeToggle);

    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas!.width = Math.floor(W * DPR);
      canvas!.height = Math.floor(H * DPR);
      canvas!.style.width = W + "px";
      canvas!.style.height = H + "px";
      ctx!.setTransform(DPR, 0, 0, DPR, 0, 0);
      horizonY = Math.round(H * 0.9);
      initStars();
      initPetals();
      initSkyline();
    }

    window.addEventListener("resize", resize);

    function initPetals() {
      const count = Math.min(20, Math.floor(W / 24));
      petals = [];
      for (let i = 0; i < count; i++) {
        petals.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.3) * 18,
          vy: 14 + Math.random() * 20,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 1.4,
          rx: 3.5 + Math.random() * 3,
          ry: 2 + Math.random() * 1.8,
          alpha: 0.45 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function initStars() {
      const count = Math.min(110, Math.floor((W * H) / 4800));
      stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * (horizonY * 0.92),
          r: Math.random() * 1.5 + 0.35,
          base: Math.random() * 0.55 + 0.2,
          phase: Math.random() * Math.PI * 2,
          speed: Math.random() * 1.8 + 0.7,
          tint: Math.random() > 0.45 ? "#ffedc2" : "#ffc9d6",
        });
      }
    }

    function initSkyline() {
      buildings = [];
      let x = -6;
      while (x < W + 16) {
        const bw = 18 + Math.random() * 28;
        const isTower = Math.random() > 0.65;
        const bh = isTower
          ? H * (0.085 + Math.random() * 0.075)
          : H * (0.032 + Math.random() * 0.045);
        const windows: { rx: number; ry: number; color: string }[] = [];
        const cols = Math.max(2, Math.floor(bw / 7));
        const rows = Math.max(2, Math.floor(bh / 9));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (Math.random() > 0.48) {
              windows.push({
                rx: 3 + c * ((bw - 6) / cols),
                ry: 5 + r * ((bh - 8) / rows),
                color:
                  Math.random() > 0.3
                    ? "rgba(255, 224, 152, 0.82)"
                    : "rgba(255, 186, 128, 0.68)",
              });
            }
          }
        }
        buildings.push({
          x,
          w: bw,
          h: bh,
          spire: isTower && Math.random() > 0.4 ? 10 + Math.random() * 14 : 0,
          windows,
        });
        x += bw - 1;
      }
    }

    const PALETTES = [
      ["#fffdf5", "#ffe08c", "#e09d32"],
      ["#fff0f4", "#ff7ea3", "#c92c54"],
      ["#fff8e6", "#ffd37a", "#f296ad"],
      ["#ffffff", "#ffebc0", "#ff9e7d"],
    ];

    function spawnBurstAt(x: number, y: number, scale = 1, silent = false) {
      const pal = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const isWillow = Math.random() > 0.62;
      const count = Math.round((isWillow ? 86 : 96) * scale);
      if (particles.length > 1050) particles.splice(0, count);

      flashes.push({
        x,
        y,
        radius: Math.max(W, H) * (0.2 * scale),
        alpha: 0.44,
        color: pal[1],
      });

      rings.push({
        x,
        y,
        radius: 3,
        maxRadius: 112 * scale,
        alpha: 0.62,
        color: pal[1],
      });

      const baseSpeed = (isWillow ? 2.5 : 3.4) * scale;
      for (let i = 0; i < count; i++) {
        const angle =
          (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const speed =
          baseSpeed * (0.26 + Math.pow(Math.random(), 0.45) * 0.96);
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: (isWillow ? 0.0085 : 0.0115) + Math.random() * 0.009,
          gravity: isWillow ? 0.04 : 0.025,
          drag: 0.966,
          size: (1.7 + Math.random() * 1.5) * Math.max(0.8, scale),
          color: pal[i % pal.length],
          twinkle: Math.random() > 0.4,
          trail: [],
        });
      }

      if (!silent) {
        AudioEngine.playBoom(0.75 + Math.random() * 0.35);
      }
    }

    function launchRocket(tx?: number, ty?: number) {
      const sx =
        tx !== undefined
          ? tx + (Math.random() - 0.5) * 44
          : W * (0.08 + Math.random() * 0.84);
      const targetX = tx !== undefined ? tx : sx + (Math.random() - 0.5) * 52;
      const targetY =
        ty !== undefined
          ? Math.max(H * 0.05, Math.min(H * 0.48, ty))
          : H * (0.07 + Math.random() * 0.34);

      const flight = 0.38 + Math.random() * 0.16;
      const vx = (targetX - sx) / (flight * 60);
      const vy =
        (targetY - horizonY) / (flight * 60) - 0.5 * 0.085 * (flight * 60);
      const stopLaunch = AudioEngine.playLaunch(flight, sx / (W || 1));

      rockets.push({
        x: sx,
        y: horizonY,
        vx,
        vy,
        ty: targetY,
        trail: [],
        palette: PALETTES[Math.floor(Math.random() * PALETTES.length)],
        stopLaunch,
      });
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (!isOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("button") || target?.closest("a")) return;
      AudioEngine.resume();
      launchRocket(e.clientX, Math.min(H * 0.52, e.clientY));
    };
    document.addEventListener("pointerdown", handlePointerDown);

    function openInvitation() {
      if (isOpen) return;
      isOpen = true;
      AudioEngine.playOpenChime();
      envWrap.classList.add("opening");

      schedule(() => {
        envScreen.classList.add("hidden");
        invitationEl.classList.add("visible");
        blossomTL.classList.add("visible");
        blossomBL.classList.add("visible");

        launchRocket(W * 0.2, H * 0.14);
        schedule(() => launchRocket(W * 0.8, H * 0.16), 140);
        schedule(() => launchRocket(W * 0.5, H * 0.1), 300);
        schedule(() => launchRocket(W * 0.14, H * 0.32), 520);
        schedule(() => launchRocket(W * 0.86, H * 0.3), 720);

        msgParagraphs.forEach((p, i) => {
          schedule(() => {
            p.classList.add("show");
            if (msgDividers[i]) msgDividers[i].classList.add("show");
          }, 160 + i * 180);
        });
      }, 520);
    }

    function replay() {
      clearTimers();
      isOpen = false;
      rockets.forEach((r) => {
        if (r.stopLaunch) r.stopLaunch();
      });
      rockets = [];
      particles = [];
      rings = [];
      flashes = [];
      msgParagraphs.forEach((p) => p.classList.remove("show"));
      msgDividers.forEach((d) => d.classList.remove("show"));
      invitationEl.classList.remove("visible");
      blossomTL.classList.remove("visible");
      blossomBL.classList.remove("visible");
      envWrap.classList.remove("opening");
      envScreen.classList.remove("hidden");
    }

    const handleEnvKeydown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("button") || target?.closest("a")) return;
      if (e.key === "Enter" || e.key === " ") openInvitation();
    };
    const handleReplayClick = (e: MouseEvent) => {
      e.stopPropagation();
      replay();
    };

    envScreen.addEventListener("click", openInvitation);
    envScreen.addEventListener("keydown", handleEnvKeydown);
    replayBtn.addEventListener("click", handleReplayClick);

    function drawSkyAndWater() {
      const sky = ctx!.createLinearGradient(0, 0, 0, horizonY);
      if (isNight) {
        sky.addColorStop(0, "#090205");
        sky.addColorStop(0.5, "#1c050d");
        sky.addColorStop(0.82, "#310917");
        sky.addColorStop(1, "#5c1a2c");
      } else {
        sky.addColorStop(0, "#140308");
        sky.addColorStop(0.46, "#3b0b18");
        sky.addColorStop(0.8, "#5d1427");
        sky.addColorStop(1, "#9a3b42");
      }
      ctx!.fillStyle = sky;
      ctx!.fillRect(0, 0, W, horizonY);

      const hg = ctx!.createRadialGradient(
        W * 0.5,
        horizonY,
        0,
        W * 0.5,
        horizonY,
        W * 0.68
      );
      hg.addColorStop(0, "rgba(255, 224, 152, 0.58)");
      hg.addColorStop(0.32, "rgba(235, 134, 104, 0.25)");
      hg.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx!.fillStyle = hg;
      ctx!.fillRect(0, 0, W, horizonY);

      for (const s of stars) {
        const a = s.base + Math.sin(time * s.speed + s.phase) * 0.25;
        ctx!.globalAlpha = Math.max(0.08, Math.min(1, a));
        ctx!.fillStyle = s.tint;
        ctx!.beginPath();
        ctx!.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.globalAlpha = 1;

      const water = ctx!.createLinearGradient(0, horizonY, 0, H);
      water.addColorStop(0, "#5e222a");
      water.addColorStop(0.45, "#2b0913");
      water.addColorStop(1, "#120308");
      ctx!.fillStyle = water;
      ctx!.fillRect(0, horizonY, W, H - horizonY);

      const refl = ctx!.createLinearGradient(
        W * 0.22,
        horizonY,
        W * 0.78,
        horizonY
      );
      refl.addColorStop(0, "rgba(255, 220, 148, 0)");
      refl.addColorStop(0.5, "rgba(255, 234, 178, 0.42)");
      refl.addColorStop(1, "rgba(255, 220, 148, 0)");
      ctx!.fillStyle = refl;
      ctx!.fillRect(W * 0.2, horizonY, W * 0.6, H - horizonY);

      ctx!.strokeStyle = "rgba(255, 236, 185, 0.2)";
      ctx!.lineWidth = 1;
      for (let y = horizonY + 4; y < H; y += 6) {
        const wave = Math.sin(time * 2.2 + y * 0.35) * 14;
        ctx!.beginPath();
        ctx!.moveTo(W * 0.22 + wave, y);
        ctx!.lineTo(W * 0.78 - wave, y);
        ctx!.stroke();
      }
    }

    function drawSkyline() {
      for (const b of buildings) {
        const by = horizonY - b.h;
        ctx!.fillStyle = isNight ? "#120308" : "#22050d";
        ctx!.fillRect(b.x, by, b.w, b.h + 2);
        if (b.spire) {
          ctx!.fillRect(b.x + b.w / 2 - 0.8, by - b.spire, 1.6, b.spire);
          ctx!.fillStyle = "rgba(255, 220, 148, 0.85)";
          ctx!.beginPath();
          ctx!.arc(b.x + b.w / 2, by - b.spire, 1.6, 0, Math.PI * 2);
          ctx!.fill();
        }
        for (const w of b.windows) {
          ctx!.fillStyle = w.color;
          ctx!.fillRect(b.x + w.rx, by + w.ry, 2.2, 2.8);
        }
      }
    }

    function loop(ts: number) {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      time += dt;

      drawSkyAndWater();

      if (isOpen) {
        autoTimer -= dt;
        if (autoTimer <= 0) {
          launchRocket();
          autoTimer = 0.78 + Math.random() * 0.55;
        }
      }

      ctx!.save();
      ctx!.globalCompositeOperation = "lighter";

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        const fg = ctx!.createRadialGradient(
          f.x,
          f.y,
          0,
          f.x,
          f.y,
          f.radius
        );
        fg.addColorStop(0, f.color);
        fg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx!.globalAlpha = f.alpha;
        ctx!.fillStyle = fg;
        ctx!.fillRect(
          f.x - f.radius,
          f.y - f.radius,
          f.radius * 2,
          f.radius * 2
        );
        f.alpha *= 0.89;
        if (f.alpha < 0.01) flashes.splice(i, 1);
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.radius += (rg.maxRadius - rg.radius) * 0.14;
        rg.alpha *= 0.88;
        if (rg.alpha < 0.015) {
          rings.splice(i, 1);
          continue;
        }
        ctx!.globalAlpha = rg.alpha;
        ctx!.strokeStyle = rg.color;
        ctx!.lineWidth = 1.6;
        ctx!.beginPath();
        ctx!.arc(rg.x, rg.y, rg.radius, 0, Math.PI * 2);
        ctx!.stroke();
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 14) r.trail.shift();
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.085;

        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          const ratio = t / r.trail.length;
          ctx!.globalAlpha = ratio * 0.9;
          ctx!.fillStyle = r.palette[1];
          ctx!.beginPath();
          ctx!.arc(pt.x, pt.y, 2.1 * ratio + 0.4, 0, Math.PI * 2);
          ctx!.fill();
        }

        ctx!.globalAlpha = 1;
        ctx!.fillStyle = "#fffdf5";
        ctx!.beginPath();
        ctx!.arc(r.x, r.y, 2.7, 0, Math.PI * 2);
        ctx!.fill();

        if (r.vy >= 0 || r.y <= r.ty) {
          if (r.stopLaunch) r.stopLaunch();
          spawnBurstAt(r.x, r.y, 1, false);
          rockets.splice(i, 1);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 10) p.trail.shift();
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += p.gravity;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }

        const twinkle = p.twinkle
          ? 0.62 + 0.38 * Math.sin(time * 28 + p.x * 1.4)
          : 1;
        const a = Math.max(0, p.life * twinkle);

        if (p.trail.length > 1) {
          ctx!.globalAlpha = a * 0.62;
          ctx!.strokeStyle = p.color;
          ctx!.lineWidth = p.size * 0.85;
          ctx!.lineCap = "round";
          ctx!.beginPath();
          ctx!.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t++) {
            ctx!.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx!.stroke();
        }

        ctx!.globalAlpha = a * 0.34;
        ctx!.fillStyle = p.color;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * (1.2 + 0.8 * p.life), 0, Math.PI * 2);
        ctx!.fill();

        ctx!.globalAlpha = a;
        ctx!.fillStyle = p.life > 0.65 ? "#fffdf5" : p.color;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size * (0.42 + 0.52 * p.life), 0, Math.PI * 2);
        ctx!.fill();
      }
      ctx!.restore();

      drawSkyline();

      if (isOpen) {
        for (const pt of petals) {
          pt.x += (pt.vx + Math.sin(time * 1.1 + pt.phase) * 14) * dt;
          pt.y += pt.vy * dt;
          pt.rot += pt.vrot * dt;
          if (pt.y > H + 14) {
            pt.y = -12;
            pt.x = Math.random() * W;
          }
          if (pt.x > W + 14) pt.x = -12;
          if (pt.x < -14) pt.x = W + 12;

          ctx!.save();
          ctx!.translate(pt.x, pt.y);
          ctx!.rotate(pt.rot);
          ctx!.globalAlpha = pt.alpha;
          const pg = ctx!.createRadialGradient(-1, -1, 0, 0, 0, pt.rx);
          pg.addColorStop(0, "#fff0f4");
          pg.addColorStop(0.65, "#f7a8bc");
          pg.addColorStop(1, "#d96a88");
          ctx!.fillStyle = pg;
          ctx!.beginPath();
          ctx!.ellipse(0, 0, pt.rx, pt.ry, 0, 0, Math.PI * 2);
          ctx!.fill();
          ctx!.restore();
        }
      }

      rafId = requestAnimationFrame(loop);
    }

    resize();
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimers();
      window.removeEventListener("resize", resize);
      document.removeEventListener("pointerdown", handlePointerDown);
      soundBtn.removeEventListener("click", handleSoundToggle);
      frontSoundBtn.removeEventListener("click", handleSoundToggle);
      themeBtn.removeEventListener("click", handleThemeToggle);
      frontThemeBtn.removeEventListener("click", handleThemeToggle);
      envScreen.removeEventListener("click", openInvitation);
      envScreen.removeEventListener("keydown", handleEnvKeydown);
      replayBtn.removeEventListener("click", handleReplayClick);
      document.body.classList.remove("theme-night");
    };
  }, [initialTheme]);

  return (
    <div ref={rootRef}>
      <canvas id="scene" />
      <div className="grain" aria-hidden="true" />

      {showMakeYours && (
        <Link href="/" className="make-yours-pill">
          <span>✦ Make Yours</span>
        </Link>
      )}

      <svg
        className="bottom-drape"
        id="bottom-drape"
        viewBox="0 0 430 90"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="drapeL" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#8c1830" />
            <stop offset="50%" stopColor="#4e0919" />
            <stop offset="100%" stopColor="#22030a" />
          </linearGradient>
          <linearGradient id="drapeR" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9e1e38" />
            <stop offset="55%" stopColor="#4a0817" />
            <stop offset="100%" stopColor="#1c0208" />
          </linearGradient>
        </defs>
        <path
          d="M0 90 L0 36 C78 18, 152 72, 232 90 Z"
          fill="url(#drapeL)"
        />
        <path
          d="M0 36 C78 18, 152 72, 232 90"
          fill="none"
          stroke="rgba(242,207,132,0.45)"
          strokeWidth="1.2"
        />
        <path
          d="M430 90 L430 28 C345 14, 275 68, 195 90 Z"
          fill="url(#drapeR)"
        />
        <path
          d="M430 28 C345 14, 275 68, 195 90"
          fill="none"
          stroke="rgba(242,207,132,0.45)"
          strokeWidth="1.2"
        />
      </svg>

      {/* 1. Opening Envelope Screen */}
      <div
        id="envelope-screen"
        role="button"
        tabIndex={0}
        aria-label="Tap the envelope to open"
      >
        <div className="arch-shell">
          <svg
            className="ribbon-curl left"
            viewBox="0 0 120 240"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ribGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#a8213e" />
                <stop offset="45%" stopColor="#610c20" />
                <stop offset="100%" stopColor="#2c040d" />
              </linearGradient>
            </defs>
            <path
              d="M8 22 C44 12, 82 48, 62 96 C46 134, 8 118, 22 162 C36 204, 84 218, 114 234"
              stroke="url(#ribGrad)"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M8 22 C44 12, 82 48, 62 96 C46 134, 8 118, 22 162 C36 204, 84 218, 114 234"
              stroke="rgba(242,207,132,0.42)"
              strokeWidth="1.2"
              fill="none"
            />
          </svg>
          <svg
            className="ribbon-curl right"
            viewBox="0 0 120 240"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 22 C44 12, 82 48, 62 96 C46 134, 8 118, 22 162 C36 204, 84 218, 114 234"
              stroke="url(#ribGrad)"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M8 22 C44 12, 82 48, 62 96 C46 134, 8 118, 22 162 C36 204, 84 218, 114 234"
              stroke="rgba(242,207,132,0.42)"
              strokeWidth="1.2"
              fill="none"
            />
          </svg>

          <div className="front-arch">
            <div className="arch-glint" aria-hidden="true" />

            <svg
              className="arch-sprig top-left"
              viewBox="0 0 120 120"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M8 106 C18 64, 48 30, 102 12" />
              <path
                d="M22 78 C12 68, 10 56, 18 48 C24 58, 28 68, 22 78 Z"
                fill="currentColor"
                opacity="0.3"
              />
              <path
                d="M36 58 C48 62, 58 58, 64 50 C52 46, 42 50, 36 58 Z"
                fill="currentColor"
                opacity="0.3"
              />
              <path
                d="M48 44 C38 32, 40 22, 48 16 C54 26, 56 36, 48 44 Z"
                fill="currentColor"
                opacity="0.3"
              />
              <path
                d="M68 28 C78 34, 88 32, 94 24 C84 20, 74 22, 68 28 Z"
                fill="currentColor"
                opacity="0.3"
              />
              <path
                d="M82 18 C78 10, 82 4, 90 4 C92 12, 88 18, 82 18 Z"
                fill="currentColor"
                opacity="0.3"
              />
            </svg>

            <svg
              className="arch-sprig bottom-right"
              viewBox="0 0 100 120"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 114 C32 82, 54 48, 82 10" />
              <path
                d="M26 92 C14 82, 12 70, 20 62 C28 72, 30 82, 26 92 Z"
                fill="currentColor"
                opacity="0.28"
              />
              <path
                d="M40 72 C52 74, 62 70, 68 62 C56 58, 46 62, 40 72 Z"
                fill="currentColor"
                opacity="0.28"
              />
              <path
                d="M54 52 C44 40, 44 30, 52 24 C58 34, 60 44, 54 52 Z"
                fill="currentColor"
                opacity="0.28"
              />
              <path
                d="M68 32 C78 34, 86 30, 90 22 C80 20, 72 24, 68 32 Z"
                fill="currentColor"
                opacity="0.28"
              />
            </svg>

            <svg
              className="arch-sprig bottom-left"
              viewBox="0 0 100 120"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 114 C32 82, 54 48, 82 10" />
              <path
                d="M26 92 C14 82, 12 70, 20 62 C28 72, 30 82, 26 92 Z"
                fill="currentColor"
                opacity="0.28"
              />
              <path
                d="M40 72 C52 74, 62 70, 68 62 C56 58, 46 62, 40 72 Z"
                fill="currentColor"
                opacity="0.28"
              />
            </svg>

            <div className="front-header">
              <div className="front-edition">New Year Edition</div>
              <div className="front-year-wrap">
                <div className="front-year">2027</div>
                <svg
                  className="year-swoosh"
                  viewBox="0 0 220 18"
                  fill="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id="swooshGrad"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="0%"
                    >
                      <stop offset="0%" stopColor="#b8842e" stopOpacity="0.1" />
                      <stop offset="35%" stopColor="#d4a24a" />
                      <stop offset="68%" stopColor="#f2cf84" />
                      <stop
                        offset="100%"
                        stopColor="#b8842e"
                        stopOpacity="0.1"
                      />
                    </linearGradient>
                  </defs>
                  <path
                    d="M8 10 C60 2, 120 18, 174 8 C194 4, 206 5, 214 3"
                    stroke="url(#swooshGrad)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="env-heading">A Little Wish For You</div>
              <div className="front-from">With love from {senderName}</div>
              <div className="star-divider" aria-hidden="true">
                ✦
              </div>
            </div>

            <div className="envelope-stage">
              <div className="envelope-wrap" id="envelope-wrap">
                <div className="envelope-shadow" aria-hidden="true" />
                <div className="envelope">
                  <div className="env-liner" aria-hidden="true" />
                  <div className="env-card">
                    <div className="env-card-label">Happy New Year</div>
                    <div className="env-card-title">Warm Wishes</div>
                    <div className="env-card-year">2027</div>
                  </div>
                  <div className="env-front" />

                  <svg
                    className="env-foil-lines"
                    viewBox="0 0 300 198"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 198 L150 89 L300 198"
                      fill="none"
                      stroke="rgba(196,150,68,0.68)"
                      strokeWidth="1.3"
                    />
                  </svg>

                  <div className="env-flap">
                    <svg
                      className="env-flap-trim"
                      viewBox="0 0 300 116"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M0 0 L150 116 L300 0"
                        fill="none"
                        stroke="rgba(196,150,68,0.75)"
                        strokeWidth="1.6"
                      />
                    </svg>
                  </div>

                  <div className="env-seal" aria-hidden="true">
                    <svg viewBox="0 0 100 100">
                      <defs>
                        <radialGradient id="sealWax" cx="32%" cy="28%" r="74%">
                          <stop offset="0%" stopColor="#c93250" />
                          <stop offset="48%" stopColor="#87142b" />
                          <stop offset="86%" stopColor="#4d0817" />
                          <stop offset="100%" stopColor="#380410" />
                        </radialGradient>
                      </defs>
                      <path
                        d="M50 3 C62 2 70 9 79 13 C88 18 96 28 94 39 C92 50 97 59 93 70 C88 81 80 90 69 92 C58 94 50 98 39 94 C28 90 17 87 11 77 C5 67 3 56 6 44 C9 33 7 21 17 13 C27 5 39 4 50 3 Z"
                        fill="url(#sealWax)"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="35"
                        fill="none"
                        stroke="rgba(249,225,168,0.52)"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="30"
                        fill="none"
                        stroke="rgba(56,4,16,0.45)"
                        strokeWidth="1.2"
                      />
                    </svg>
                    <div className="env-seal-inner">
                      <span className="env-seal-star">✦</span>
                      <span className="env-seal-text">2027</span>
                      <span className="env-seal-star">✦</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="front-footer">
              <div className="cta-pill">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M4 7l8 6 8-6" />
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                </svg>
                <span>Tap the envelope to open</span>
              </div>
              <div
                className="star-divider"
                style={{ marginTop: "2px", width: "64%" }}
                aria-hidden="true"
              >
                ✦
              </div>
              <div className="front-meta">
                <span className="front-meta-item">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                  </svg>
                  <span>With Warmth</span>
                </span>
                <span>•</span>
                <span className="front-meta-item">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                  <span>Sound Recommended</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="controls front-controls">
          <button
            className="btn"
            id="front-sound-btn"
            type="button"
            aria-label="Toggle sound"
          >
            <svg
              id="front-sound-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
            <span id="front-sound-label">Sound</span>
          </button>
          <button
            className="btn"
            id="front-theme-btn"
            type="button"
            aria-label="Toggle night theme"
          >
            <svg
              id="front-theme-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
            <span id="front-theme-label">Dark</span>
          </button>
        </div>
      </div>

      {/* Main Screen Corner Cherry Blossom Branches */}
      <svg
        className="blossom-branch sky-tl"
        id="blossom-tl"
        viewBox="0 0 180 180"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="petalGrad" cx="40%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#fff0f4" />
            <stop offset="60%" stopColor="#f7a8bc" />
            <stop offset="100%" stopColor="#d45e7e" />
          </radialGradient>
          <g id="blossom">
            <ellipse cx="0" cy="-10" rx="5.5" ry="9" fill="url(#petalGrad)" />
            <ellipse
              cx="0"
              cy="-10"
              rx="5.5"
              ry="9"
              fill="url(#petalGrad)"
              transform="rotate(72)"
            />
            <ellipse
              cx="0"
              cy="-10"
              rx="5.5"
              ry="9"
              fill="url(#petalGrad)"
              transform="rotate(144)"
            />
            <ellipse
              cx="0"
              cy="-10"
              rx="5.5"
              ry="9"
              fill="url(#petalGrad)"
              transform="rotate(216)"
            />
            <ellipse
              cx="0"
              cy="-10"
              rx="5.5"
              ry="9"
              fill="url(#petalGrad)"
              transform="rotate(288)"
            />
            <circle cx="0" cy="0" r="3.2" fill="#f7d378" />
            <circle cx="-2.2" cy="-1.4" r="1" fill="#8f1832" />
            <circle cx="2" cy="-1.8" r="1" fill="#8f1832" />
            <circle cx="0.6" cy="2.2" r="1" fill="#8f1832" />
          </g>
        </defs>
        <path
          d="M-4 -4 C36 22, 68 38, 128 18"
          stroke="#4f1622"
          strokeWidth="4.2"
          strokeLinecap="round"
        />
        <path
          d="M36 22 C44 56, 26 88, 12 126"
          stroke="#4f1622"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <use href="#blossom" transform="translate(30,22) scale(1.15)" />
        <use href="#blossom" transform="translate(66,28) scale(1.05)" />
        <use href="#blossom" transform="translate(96,24) scale(0.88)" />
        <use href="#blossom" transform="translate(38,56) scale(0.95)" />
        <use href="#blossom" transform="translate(22,92) scale(0.82)" />
        <use href="#blossom" transform="translate(122,18) scale(0.65)" />
      </svg>

      <svg
        className="blossom-branch sky-bl"
        id="blossom-bl"
        viewBox="0 0 120 140"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M-6 138 C24 98, 22 58, 38 18"
          stroke="#4f1622"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <use href="#blossom" transform="translate(18,98) scale(1.05)" />
        <use href="#blossom" transform="translate(26,64) scale(0.9)" />
        <use href="#blossom" transform="translate(38,34) scale(0.75)" />
      </svg>

      {/* 2. Main Invitation Screen */}
      <main id="invitation" aria-live="polite">
        <div className="inv-inner">
          <header className="hero-header">
            <div className="hero-ornament">New Year Greeting</div>
            <div className="hero-line-top">HAPPY NEW YEAR</div>
            <div className="hero-year-wrap">
              <div className="hero-year">2027</div>
              <svg
                className="hero-swoosh"
                viewBox="0 0 240 16"
                fill="none"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient
                    id="heroSwooshGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#e6be72" stopOpacity="0" />
                    <stop offset="32%" stopColor="#f2cf84" />
                    <stop offset="52%" stopColor="#fff8de" />
                    <stop offset="72%" stopColor="#e6be72" />
                    <stop offset="100%" stopColor="#e6be72" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path
                  d="M10 10 C68 2, 138 14, 230 5"
                  stroke="url(#heroSwooshGrad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <p className="hero-subtitle">
              Here&apos;s to new beginnings, beautiful memories and
              unforgettable moments!
            </p>
          </header>

          <div className="message-card-wrap">
            <div className="card-top-star" aria-hidden="true">
              ✦
            </div>
            <section className="message-card">
              <svg
                className="card-blossom tl"
                viewBox="0 0 130 110"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 102 C18 68, 42 36, 98 22"
                  stroke="#5c1b29"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <use href="#blossom" transform="translate(26,64) scale(0.95)" />
                <use href="#blossom" transform="translate(46,42) scale(1.12)" />
                <use href="#blossom" transform="translate(76,30) scale(0.88)" />
                <use href="#blossom" transform="translate(18,86) scale(0.7)" />
              </svg>
              <svg
                className="card-blossom br"
                viewBox="0 0 140 110"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M128 8 C110 42, 86 72, 22 92"
                  stroke="#5c1b29"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                />
                <use href="#blossom" transform="translate(106,36) scale(0.95)" />
                <use href="#blossom" transform="translate(84,60) scale(1.15)" />
                <use href="#blossom" transform="translate(56,78) scale(0.88)" />
                <use href="#blossom" transform="translate(114,16) scale(0.7)" />
              </svg>

              <span className="card-corner tl" />
              <span className="card-corner tr" />
              <span className="card-corner bl" />
              <span className="card-corner br" />

              <div className="msg-body" id="msg-body">
                {customMessage ? (
                  <>
                    <p>{customMessage}</p>
                    <div className="msg-star-divider" aria-hidden="true">
                      ✦
                    </div>
                    <p className="msg-highlight">
                      Wishing you a joyful, bright, and blessed 2027!
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      May 2027 bring you beautiful opportunities, peaceful
                      mornings and unforgettable memories.
                    </p>
                    <div className="msg-star-divider" aria-hidden="true">
                      ✦
                    </div>
                    <p>
                      May your days be filled with laughter, your dreams find
                      their way forward, and every new chapter bring something
                      wonderful.
                    </p>
                    <div className="msg-star-divider" aria-hidden="true">
                      ✦
                    </div>
                    <p>
                      Here&apos;s to more adventures, meaningful friendships and
                      countless moments worth remembering.
                    </p>
                    <div className="msg-star-divider" aria-hidden="true">
                      ✦
                    </div>
                    <p className="msg-highlight">
                      Wishing you all a wonderful New Year!
                    </p>
                  </>
                )}
                <p className="msg-sign">
                  — With love and warm wishes,
                  <br />
                  {senderName} ❤️
                </p>
              </div>
            </section>
          </div>

          <div className="controls-wrap">
            <div className="tap-sky-hint">
              Tap anywhere in the sky for fireworks
            </div>
            <div className="controls">
              <button className="btn" id="replay-btn" type="button">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                  <path d="M3 3v5h5" />
                </svg>
                <span>Replay</span>
              </button>
              <button className="btn" id="sound-btn" type="button">
                <svg
                  id="sound-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
                <span id="sound-label">Sound</span>
              </button>
              <button className="btn" id="theme-btn" type="button">
                <svg
                  id="theme-icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
                <span id="theme-label">Dark</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
