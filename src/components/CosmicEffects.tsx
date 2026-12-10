'use client';

import React, { useEffect, useState, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function CosmicEffects() {
  const pathname = usePathname();
  const [isScrolling, setIsScrolling] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [isPointerDevice, setIsPointerDevice] = useState(false);
  const [cursorMode, setCursorMode] = useState<'default' | 'hover' | 'play'>('default');
  const cursorModeRef = useRef<'default' | 'hover' | 'play'>('default');
  const [isCursorVisible, setIsCursorVisible] = useState(false);
  const customCursorRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Dedicated refs for buttery-smooth fluid liquid scrollbar movement
  const topBarRef = useRef<HTMLDivElement>(null);
  const verticalFillRef = useRef<HTMLDivElement>(null);
  const verticalPercentRef = useRef<HTMLSpanElement>(null);
  const waypointRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mouseCanvasPosRef = useRef({ x: -1000, y: -1000 });
  const isScrollingRef = useRef(false);
  const cursorSparklesRef = useRef<Array<{
    x: number;
    y: number;
    size: number;
    color: string;
    alpha: number;
    life: number;
    maxLife: number;
    vx: number;
    vy: number;
  }>>([]);

  // 1. Mouse Tracking for Interactive Ambient Spotlight Glow, Stardust Trail & Morphing Cursor
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isPointer = window.matchMedia('(pointer: fine)').matches;
    if (isPointer) {
      setIsPointerDevice(true);
    }

    let rafId: number | null = null;
    let targetX = -1000;
    let targetY = -1000;
    let currentX = -1000;
    let currentY = -1000;
    let isMoving = false;

    let lastSparkleTime = 0;
    let lastSparkleX = 0;
    let lastSparkleY = 0;

    const animateGlow = () => {
      // Smooth responsive lerp for cursor follower
      currentX += (targetX - currentX) * 0.22;
      currentY += (targetY - currentY) * 0.22;

      if (customCursorRef.current) {
        customCursorRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
      }

      if (spotlightRef.current) {
        if (currentX < 0) {
          spotlightRef.current.style.opacity = '0';
        } else {
          spotlightRef.current.style.opacity = '1';
          spotlightRef.current.style.transform = `translate3d(${currentX}px, ${currentY}px, 0) translate(-50%, -50%)`;
        }
      }

      // If close enough to target, idle RAF to conserve 100% CPU when mouse is stationary
      if (Math.abs(targetX - currentX) > 0.15 || Math.abs(targetY - currentY) > 0.15) {
        rafId = requestAnimationFrame(animateGlow);
      } else {
        isMoving = false;
        rafId = null;
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      mouseCanvasPosRef.current = { x: e.clientX, y: e.clientY };
      setIsCursorVisible(true);

      // Detect hover target for morphing cursor
      if (isPointer) {
        const targetEl = e.target as HTMLElement | null;
        let targetMode: 'default' | 'hover' | 'play' = 'default';
        if (targetEl?.closest('[data-cursor="play"], .video-card-thumb, .featured-player, .cursor-play')) {
          targetMode = 'play';
        } else if (targetEl?.closest('button, a, [role="button"], .magnetic-btn, .cursor-pointer, input, select, [data-cursor="hover"]')) {
          targetMode = 'hover';
        }

        if (cursorModeRef.current !== targetMode) {
          cursorModeRef.current = targetMode;
          setCursorMode(targetMode);
        }

        // Spawn ethereal micro-stardust particles into zero-garbage canvas particle buffer
        const now = performance.now();
        const distMoved = Math.hypot(e.clientX - lastSparkleX, e.clientY - lastSparkleY);
        if (now - lastSparkleTime > 40 && distMoved > 16) {
          lastSparkleTime = now;
          lastSparkleX = e.clientX;
          lastSparkleY = e.clientY;

          const sparkColors = ['rgba(244, 63, 94, ', 'rgba(236, 72, 153, ', 'rgba(192, 132, 252, ', 'rgba(56, 189, 248, ', 'rgba(255, 255, 255, '];
          const c = sparkColors[Math.floor(Math.random() * sparkColors.length)];

          if (cursorSparklesRef.current.length < 25) {
            cursorSparklesRef.current.push({
              x: e.clientX,
              y: e.clientY,
              size: Math.random() * 2.0 + 1.4,
              color: c,
              alpha: 1.0,
              life: 0,
              maxLife: Math.floor(Math.random() * 16 + 20),
              vx: (Math.random() - 0.5) * 0.7,
              vy: (Math.random() - 0.5) * 0.7 - 0.3
            });
          }
        }
      }

      if (!isMoving) {
        isMoving = true;
        if (!rafId) {
          rafId = requestAnimationFrame(animateGlow);
        }
      }
    };

    const handleMouseLeave = () => {
      targetX = -1000;
      targetY = -1000;
      mouseCanvasPosRef.current = { x: -1000, y: -1000 };
      setIsCursorVisible(false);
      if (!isMoving) {
        isMoving = true;
        if (!rafId) {
          rafId = requestAnimationFrame(animateGlow);
        }
      }
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // 2. Buttery-Smooth Fluid Liquid Scrollbar Engine (Physics Lerp with Zero Jitter)
  useEffect(() => {
    let targetProgress = 0;
    let currentProgress = 0;
    let isLerping = false;
    let rafId: number | null = null;
    let scrollTimeout: ReturnType<typeof setTimeout> | null = null;
    const activeWaypointsState = [false, false, false, false, false];

    const updateDOM = (p: number) => {
      const pClamped = Math.min(100, Math.max(0, p));
      const pStr = `${pClamped.toFixed(2)}%`;
      const pInt = `${Math.round(pClamped)}%`;

      if (topBarRef.current) {
        topBarRef.current.style.width = pStr;
        topBarRef.current.style.opacity = pClamped > 0.1 ? '1' : '0';
      }
      if (verticalFillRef.current) {
        verticalFillRef.current.style.height = pStr;
      }
      if (verticalPercentRef.current) {
        verticalPercentRef.current.textContent = pInt;
      }

      // Update waypoint diamond indicators only when crossing boundary
      const waypointCount = 5;
      for (let idx = 0; idx < waypointCount; idx++) {
        const nodeEl = waypointRefs.current[idx];
        if (!nodeEl) continue;
        const nodeProgress = (idx / (waypointCount - 1)) * 100;
        const isActive = Math.abs(pClamped - nodeProgress) < 14;
        if (isActive !== activeWaypointsState[idx]) {
          activeWaypointsState[idx] = isActive;
          if (isActive) {
            nodeEl.className = 'transition-all duration-300 rounded-sm w-2.5 h-2.5 bg-gradient-to-tr from-pink-400 to-cyan-300 rotate-45 shadow-[0_0_12px_#ec4899] scale-125';
          } else {
            nodeEl.className = 'transition-all duration-300 rounded-sm w-1.5 h-1.5 bg-white/40 rotate-45 group-hover:bg-purple-300 group-hover:scale-125 group-hover:shadow-[0_0_8px_#a855f7]';
          }
        }
      }
    };

    const animate = () => {
      const diff = targetProgress - currentProgress;
      if (Math.abs(diff) > 0.03) {
        currentProgress += diff * 0.15;
        updateDOM(currentProgress);
        rafId = requestAnimationFrame(animate);
      } else {
        currentProgress = targetProgress;
        updateDOM(currentProgress);
        isLerping = false;
        rafId = null;
      }
    };

    const handleScroll = () => {
      if (!isScrollingRef.current) {
        isScrollingRef.current = true;
        setIsScrolling(true);
      }
      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        isScrollingRef.current = false;
        setIsScrolling(false);
      }, 750);

      const totalScroll = document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        targetProgress = Math.min(100, Math.max(0, (window.scrollY / totalScroll) * 100));
      } else {
        targetProgress = 0;
      }

      const shouldShowBackToTop = window.scrollY > 400;
      setShowBackToTop(prev => (prev !== shouldShowBackToTop ? shouldShowBackToTop : prev));

      if (!isLerping) {
        isLerping = true;
        rafId = requestAnimationFrame(animate);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimeout) clearTimeout(scrollTimeout);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // 3. Automated IntersectionObserver Scroll Reveal Engine (Reacts instantly to Route Changes)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const revealSelectors = '.scroll-fade-up, .scroll-scale-in, .scroll-slide-left, .scroll-slide-right, .scroll-reveal';

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.01,
        rootMargin: '0px 0px 100px 0px'
      }
    );

    const observeElements = () => {
      const elements = document.querySelectorAll(revealSelectors);
      const viewportHeight = window.innerHeight || 800;
      elements.forEach((el) => {
        const rect = el.getBoundingClientRect();
        // If element is already in or near viewport, reveal immediately
        if (rect.top < viewportHeight + 150 && rect.bottom > -50) {
          el.classList.add('is-revealed');
        } else if (!el.classList.contains('is-revealed')) {
          observer.observe(el);
        }
      });
    };

    observeElements();
    const t0 = setTimeout(observeElements, 50);
    const t1 = setTimeout(observeElements, 200);
    const t2 = setTimeout(observeElements, 600);
    const t3 = setTimeout(observeElements, 1200);

    // Mutation observer for dynamically rendered client components
    let mutationObserver: MutationObserver | null = null;
    try {
      mutationObserver = new MutationObserver(() => {
        observeElements();
      });
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    } catch {
      // fallback
    }

    return () => {
      clearTimeout(t0);
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      if (mutationObserver) mutationObserver.disconnect();
      observer.disconnect();
    };
  }, [pathname]);

  // 4. Interactive 3D Perspective Tilt & Specular Glare (Pointer Devices Only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    let targetElement: HTMLElement | null = null;
    let targetRect: DOMRect | null = null;
    let pendingX = 0;
    let pendingY = 0;
    let rafId: number | null = null;

    const updateTilt = () => {
      if (!targetElement || !targetRect) return;

      const x = pendingX - targetRect.left;
      const y = pendingY - targetRect.top;
      const centerX = targetRect.width / 2;
      const centerY = targetRect.height / 2;

      const maxTilt = 6;
      const rotateX = -((y - centerY) / centerY) * maxTilt;
      const rotateY = ((x - centerX) / centerX) * maxTilt;
      const shadowX = (-rotateY * 3.5).toFixed(1);
      const shadowY = (rotateX * 3.5).toFixed(1);

      targetElement.style.setProperty('--mouse-x', `${x}px`);
      targetElement.style.setProperty('--mouse-y', `${y}px`);
      targetElement.style.setProperty('--shadow-shift-x', `${shadowX}px`);
      targetElement.style.setProperty('--shadow-shift-y', `${shadowY}px`);
      targetElement.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`;
      rafId = null;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const target = (e.target as HTMLElement)?.closest('.tilt-card, [data-tilt], .apple-glass-card') as HTMLElement | null;
      if (!target) return;

      if (target !== targetElement) {
        targetElement = target;
        targetRect = target.getBoundingClientRect();
      }

      pendingX = e.clientX;
      pendingY = e.clientY;

      if (!rafId) {
        rafId = requestAnimationFrame(updateTilt);
      }
    };

    const handlePointerLeave = (e: PointerEvent) => {
      const target = (e.target as HTMLElement)?.closest('.tilt-card, [data-tilt], .apple-glass-card') as HTMLElement | null;
      if (!target) return;

      target.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)';
      target.style.setProperty('--shadow-shift-x', '0px');
      target.style.setProperty('--shadow-shift-y', '0px');
      if (target === targetElement) {
        targetElement = null;
        targetRect = null;
      }
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerout', handlePointerLeave, { passive: true });

    return () => {
      document.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerout', handlePointerLeave);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  // 5. Interactive Magnetic Buttons Effect (Pointer Devices Only)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.matchMedia('(pointer: fine)').matches) return;

    const handleMagneticMove = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement)?.closest('.magnetic-btn, [data-magnetic]') as HTMLElement | null;
      if (!btn) return;

      const rect = btn.getBoundingClientRect();
      const x = e.clientX - (rect.left + rect.width / 2);
      const y = e.clientY - (rect.top + rect.height / 2);

      const pullX = Math.max(-6, Math.min(6, x * 0.22));
      const pullY = Math.max(-6, Math.min(6, y * 0.22));

      btn.style.transform = `translate(${pullX}px, ${pullY}px) scale(1.03)`;
    };

    const handleMagneticLeave = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement)?.closest('.magnetic-btn, [data-magnetic]') as HTMLElement | null;
      if (!btn) return;

      btn.style.transform = 'translate(0px, 0px) scale(1)';
    };

    document.addEventListener('mousemove', handleMagneticMove, { passive: true });
    document.addEventListener('mouseout', handleMagneticLeave, { passive: true });

    return () => {
      document.removeEventListener('mousemove', handleMagneticMove);
      document.removeEventListener('mouseout', handleMagneticLeave);
    };
  }, []);

  // 6. Subtle Twinkling Cosmic Micro-Stars Canvas (Visibility-Aware)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);
    let animationFrameId: number;
    let isTabVisible = !document.hidden;

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) {
        animationFrameId = requestAnimationFrame(render);
      } else {
        cancelAnimationFrame(animationFrameId);
      }
    };

    window.addEventListener('resize', handleResize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const particleCount = Math.min(45, Math.floor(window.innerWidth / 30));
    const colors = [
      'rgba(168, 85, 247, ',  // Purple
      'rgba(236, 72, 153, ',  // Pink
      'rgba(192, 132, 252, ', // Lavender
      'rgba(255, 255, 255, '  // Diamond white
    ];

    interface Particle {
      x: number;
      y: number;
      size: number;
      color: string;
      alpha: number;
      baseAlpha: number;
      twinkleSpeed: number;
      speedX: number;
      speedY: number;
    }

    const particles: Particle[] = Array.from({ length: particleCount }, () => {
      const baseAlpha = 0.15 + Math.random() * 0.45;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: 0.8 + Math.random() * 1.6,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: baseAlpha,
        baseAlpha: baseAlpha,
        twinkleSpeed: 0.015 + Math.random() * 0.03,
        speedX: (Math.random() - 0.5) * 0.25,
        speedY: -0.15 - Math.random() * 0.25
      };
    });

    // Embers and Micro-Stars
    const emberCount = 12;
    const embers = Array.from({ length: emberCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: 1.5 + Math.random() * 2,
      color: Math.random() > 0.5 ? 'rgba(236, 72, 153, ' : 'rgba(168, 85, 247, ',
      speedY: -0.4 - Math.random() * 0.6,
      swaySpeed: 0.02 + Math.random() * 0.03,
      swayRange: 0.8 + Math.random() * 1.5,
      alpha: 0.3 + Math.random() * 0.5
    }));

    let tick = 0;
    const render = () => {
      if (!isTabVisible) return;
      tick++;
      ctx.clearRect(0, 0, width, height);

      const mx = mouseCanvasPosRef.current.x;
      const my = mouseCanvasPosRef.current.y;

      // 1. Render micro-stars with hardware-native dual-concentric glow (Zero blur pass overhead)
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.speedX;
        p.y += p.speedY;

        // Gentle interactive mouse deflection
        if (mx > 0 && my > 0) {
          const dx = p.x - mx;
          const dy = p.y - my;
          const dist = Math.hypot(dx, dy);
          if (dist < 110 && dist > 0) {
            const force = (1 - dist / 110) * 1.6;
            p.x += (dx / dist) * force;
            p.y += (dy / dist) * force;
          }
        }

        if (p.y < -10) p.y = height + 10;
        if (p.x < -10) p.x = width + 10;
        if (p.x > width + 10) p.x = -10;

        p.alpha = p.baseAlpha + Math.sin(tick * p.twinkleSpeed + i) * 0.2;
        p.alpha = Math.max(0.05, Math.min(0.8, p.alpha));

        // Intense crystalline core with ethereal aura
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color}${p.alpha})`;
        ctx.fill();
      }

      // 2. Render glowing floating frost embers with gentle deflection
      for (let j = 0; j < embers.length; j++) {
        const em = embers[j];
        em.y += em.speedY;
        em.x += Math.sin(tick * em.swaySpeed + j) * em.swayRange;

        if (mx > 0 && my > 0) {
          const edx = em.x - mx;
          const edy = em.y - my;
          const edist = Math.hypot(edx, edy);
          if (edist < 130 && edist > 0) {
            const eforce = (1 - edist / 130) * 2.2;
            em.x += (edx / edist) * eforce;
            em.y += (edy / edist) * eforce;
          }
        }

        if (em.y < -20) {
          em.y = height + 20;
          em.x = Math.random() * width;
        }

        const emberAlpha = em.alpha * (0.8 + Math.sin(tick * 0.05 + j) * 0.2);

        // Glowing core
        ctx.beginPath();
        ctx.arc(em.x, em.y, em.size, 0, Math.PI * 2);
        ctx.fillStyle = `${em.color}${emberAlpha})`;
        ctx.fill();
      }

      // 3. Render Cursor Stardust & Click Sparks directly on Canvas (Zero DOM Nodes, 120 FPS)
      const sparkles = cursorSparklesRef.current;
      for (let s = sparkles.length - 1; s >= 0; s--) {
        const sp = sparkles[s];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life++;
        sp.alpha = Math.max(0, 1 - sp.life / sp.maxLife);

        if (sp.life >= sp.maxLife) {
          sparkles.splice(s, 1);
          continue;
        }

        // Brilliant Diamond core
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
        ctx.fillStyle = `${sp.color}${sp.alpha})`;
        ctx.fill();
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  // 7. Interactive Dual-Pulse Cosmic Stardust Click Burst (All Devices)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleClick = (e: MouseEvent) => {
      if (!e.clientX && !e.clientY) return;

      const x = e.clientX;
      const y = e.clientY;

      // 1. Dual Expanding Shockwave Rings (CSS GPU Accelerated)
      const shockwave1 = document.createElement('div');
      shockwave1.className = 'animate-click-shockwave';
      shockwave1.style.left = `${x}px`;
      shockwave1.style.top = `${y}px`;
      shockwave1.style.width = '36px';
      shockwave1.style.height = '36px';
      document.body.appendChild(shockwave1);

      const shockwave2 = document.createElement('div');
      shockwave2.className = 'animate-click-shockwave';
      shockwave2.style.left = `${x}px`;
      shockwave2.style.top = `${y}px`;
      shockwave2.style.width = '24px';
      shockwave2.style.height = '24px';
      shockwave2.style.animationDelay = '80ms';
      shockwave2.style.borderColor = 'rgba(56, 189, 248, 0.85)';
      document.body.appendChild(shockwave2);

      // 2. High-Performance Canvas Radial Spark Burst (Zero DOM Pollution)
      const burstCount = 10;
      const burstColors = ['rgba(244, 63, 94, ', 'rgba(236, 72, 153, ', 'rgba(168, 85, 247, ', 'rgba(56, 189, 248, ', 'rgba(255, 255, 255, '];
      for (let i = 0; i < burstCount; i++) {
        const angle = (i * Math.PI * 2) / burstCount + (Math.random() * 0.4 - 0.2);
        const speed = Math.random() * 2.5 + 2.0;
        cursorSparklesRef.current.push({
          x,
          y,
          size: Math.random() * 2.2 + 2.0,
          color: burstColors[i % burstColors.length],
          alpha: 1.0,
          life: 0,
          maxLife: Math.floor(Math.random() * 12 + 18),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed
        });
      }

      setTimeout(() => {
        shockwave1.remove();
        shockwave2.remove();
      }, 700);
    };

    window.addEventListener('click', handleClick, { passive: true });
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const waypoints = [
    { id: 'top', label: '01 / WELCOME', targetY: 0 },
    { id: 'marquee', label: '02 / ECOSYSTEM', targetId: 'marquee' },
    { id: 'about', label: '03 / CREATOR', targetId: 'about' },
    { id: 'videos', label: '04 / VIDEOS', targetId: 'videos' },
    { id: 'community', label: '05 / COMMUNITY', targetId: 'community' }
  ];

  const scrollToWaypoint = (wp: typeof waypoints[0]) => {
    if (wp.targetId) {
      const el = document.getElementById(wp.targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: wp.targetY ?? 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* 1. Ultra-Sleek Top Scroll Progress Bar with Fluid Lerp Movement & Supernova Comet Head */}
      <div className="fixed top-0 left-0 right-0 h-[3.5px] z-[9999] pointer-events-none bg-transparent">
        <div
          ref={topBarRef}
          className="h-full bg-gradient-to-r from-purple-600 via-pink-500 via-red-500 via-purple-500 to-indigo-500 animate-laser-stream shadow-[0_0_16px_rgba(236,72,153,0.95),0_0_8px_rgba(168,85,247,0.85)] relative"
          style={{ width: '0%', opacity: 0 }}
        >
          {/* Outer Shockwave Glow Ring */}
          <div className="absolute right-0 -top-[5.5px] -bottom-[5.5px] w-4 rounded-full bg-pink-500/50 animate-ping pointer-events-none" />
          {/* Core Pulsing Comet Supernova Head */}
          <div className="absolute right-0 -top-[4px] -bottom-[4px] w-3 rounded-full bg-white animate-comet-head shadow-[0_0_15px_#fff] pointer-events-none" />
        </div>
      </div>

      {/* 2. Interactive Ambient Cursor Spotlight & Morphing Pill Cursor (Desktop only) */}
      {isPointerDevice && (
        <>
          <div
            ref={spotlightRef}
            className="fixed top-0 left-0 w-[550px] h-[550px] rounded-full pointer-events-none z-10 transition-opacity duration-300 ease-out opacity-0"
            style={{
              background: 'radial-gradient(circle, rgba(168, 85, 247, 0.08) 0%, rgba(236, 72, 153, 0.03) 40%, transparent 70%)',
              willChange: 'transform',
              transform: 'translate3d(-1000px, -1000px, 0) translate(-50%, -50%)'
            }}
          />

          {/* Morphing Dynamic Custom Cursor Follower */}
          <div
            ref={customCursorRef}
            className={`fixed pointer-events-none z-[999999] select-none flex items-center justify-center transition-[width,height,background-color,border-color,box-shadow,opacity] duration-200 ease-out ${
              !isCursorVisible ? 'opacity-0 scale-50' : 'opacity-100 scale-100'
            } ${
              cursorMode === 'play'
                ? 'w-24 h-9 rounded-full bg-red-600/90 border border-white/90 shadow-[0_0_30px_rgba(239,68,68,0.95)] backdrop-blur-md'
                : cursorMode === 'hover'
                ? 'w-12 h-12 rounded-full border-2 border-cyan-400 bg-cyan-400/15 shadow-[0_0_20px_rgba(34,211,238,0.65)] backdrop-blur-xs'
                : 'w-7 h-7 rounded-full border border-purple-400/50 bg-purple-500/10 shadow-[0_0_12px_rgba(168,85,247,0.35)]'
            }`}
            style={{
              left: 0,
              top: 0,
              transform: 'translate3d(-1000px, -1000px, 0) translate(-50%, -50%)',
              willChange: 'transform'
            }}
          >
            {cursorMode === 'play' ? (
              <span className="text-[11px] font-mono font-black text-white tracking-widest flex items-center gap-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
                <span>PLAY</span>
                <span className="text-xs">▶</span>
              </span>
            ) : cursorMode === 'default' ? (
              <div className="w-1.5 h-1.5 rounded-full bg-pink-400 shadow-[0_0_8px_#ec4899]" />
            ) : null}
          </div>
        </>
      )}

      {/* 3. Apple VisionOS Liquid Glass Ambient Refraction Blobs & Cosmic Aurora */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none">
        {/* Apple Liquid Glass Morphing Blobs */}
        <div 
          className="absolute -top-[15%] left-[10%] w-[48vw] h-[48vw] min-w-[320px] min-h-[320px] rounded-full bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.32)_0%,rgba(147,51,234,0.14)_45%,transparent_70%)] blur-[95px] animate-apple-liquid-1 will-change-transform" 
        />
        <div 
          className="absolute top-[35%] -right-[10%] w-[44vw] h-[44vw] min-w-[300px] min-h-[300px] rounded-full bg-[radial-gradient(circle_at_center,rgba(236,72,153,0.26)_0%,rgba(219,39,119,0.12)_45%,transparent_70%)] blur-[100px] animate-apple-liquid-2 will-change-transform" 
        />
        <div 
          className="absolute bottom-[-10%] left-[20%] w-[42vw] h-[42vw] min-w-[280px] min-h-[280px] rounded-full bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.22)_0%,rgba(56,189,248,0.09)_45%,transparent_70%)] blur-[90px] animate-apple-liquid-3 will-change-transform" 
        />

        {/* Ambient Aurora Drift */}
        <div className="absolute -top-[20%] -left-[10%] w-[55vw] h-[55vw] rounded-full bg-[radial-gradient(circle,rgba(147,51,234,0.15)_0%,rgba(236,72,153,0.06)_45%,transparent_70%)] animate-aurora-drift opacity-40" />
        <div className="absolute top-[40%] -right-[15%] w-[50vw] h-[50vw] rounded-full bg-[radial-gradient(circle,rgba(99,102,241,0.12)_0%,rgba(168,85,247,0.08)_45%,transparent_70%)] animate-aurora-drift opacity-40" style={{ animationDirection: 'reverse', animationDuration: '38s' }} />
      </div>

      {/* 4. Subtle Twinkling Cosmic Micro-Stars Canvas */}
      <canvas
        ref={canvasRef}
        className="fixed inset-0 pointer-events-none z-0 opacity-75"
        style={{ mixBlendMode: 'screen' }}
      />

      {/* 5. Floating Back to Top Apple Glass Pill Button (Desktop / Tablet) */}
      {showBackToTop && (
        <button
          onClick={scrollToTop}
          aria-label="Back to Top"
          title="Back to Top"
          className="!fixed bottom-6 right-6 z-50 hidden md:flex p-3 sm:p-3.5 rounded-full apple-glass-pill text-white shadow-[0_15px_35px_rgba(0,0,0,0.7),0_0_25px_rgba(168,85,247,0.35)] backdrop-blur-2xl hover:scale-110 active:scale-95 transition-all duration-300 group cursor-pointer animate-portal-fade items-center justify-center magnetic-btn"
        >
          <div className="relative flex items-center justify-center">
            <span className="absolute -inset-1 rounded-full bg-gradient-to-r from-purple-500/40 to-pink-500/40 opacity-50 blur-sm group-hover:opacity-100 transition-opacity" />
            
            <svg
              className="w-5 h-5 relative z-10 fill-none stroke-current stroke-[2.5] text-white/90 group-hover:text-white group-hover:-translate-y-0.5 transition-transform"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
            </svg>
          </div>
        </button>
      )}

      {/* 6. Interactive Floating Apple Glass Vertical Scroll Navigator (Desktop / Tablet) */}
      <div 
        aria-label="Page Scroll Navigator"
        className={`!fixed right-3.5 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-center gap-2 p-1.5 rounded-full apple-glass shadow-[0_15px_40px_rgba(0,0,0,0.85),inset_0_1px_1px_rgba(255,255,255,0.4)] transition-all duration-500 ${
          isScrolling ? 'scale-105 border-white/40 shadow-[0_20px_50px_rgba(236,72,153,0.35)]' : 'scale-100 opacity-80 hover:opacity-100'
        }`}
      >
        {/* Glow ambient background aura */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-b from-purple-600/10 via-pink-600/10 to-cyan-500/10 blur-sm pointer-events-none" />

        {/* Rail Vertical Track with Live Fill */}
        <div className="relative w-1.5 h-32 rounded-full bg-white/10 overflow-hidden my-1">
          <div 
            ref={verticalFillRef}
            className="w-full bg-gradient-to-b from-pink-500 via-purple-500 to-cyan-400 rounded-full shadow-[0_0_8px_#ec4899]"
            style={{ height: '0%' }}
          />
        </div>

        {/* Waypoint Diamond Nodes */}
        <div className="flex flex-col items-center gap-2.5 py-1 relative z-10">
          {waypoints.map((wp, idx) => (
            <button
              key={wp.id}
              onClick={() => scrollToWaypoint(wp)}
              aria-label={wp.label}
              title={wp.label}
              className="group relative flex items-center justify-center p-1 focus:outline-none cursor-pointer"
            >
              {/* Node Diamond / Dot */}
              <div 
                ref={(el) => { waypointRefs.current[idx] = el; }}
                className="transition-all duration-300 rounded-sm w-1.5 h-1.5 bg-white/40 rotate-45 group-hover:bg-purple-300 group-hover:scale-125 group-hover:shadow-[0_0_8px_#a855f7]"
              />

              {/* Cyberpunk Flying Tooltip on Left */}
              <div className="absolute right-7 px-3 py-1 rounded-lg bg-[#0d071d]/95 border border-purple-500/40 text-[10px] font-mono font-bold tracking-wider text-pink-300 uppercase whitespace-nowrap shadow-[0_4px_20px_rgba(0,0,0,0.8),0_0_12px_rgba(168,85,247,0.3)] backdrop-blur-md opacity-0 pointer-events-none group-hover:opacity-100 group-hover:-translate-x-1 transition-all duration-200 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                <span>{wp.label}</span>
              </div>
            </button>
          ))}
        </div>

        {/* Mini Percentage HUD at Bottom of Rail */}
        <span ref={verticalPercentRef} className="text-[9px] font-mono font-bold text-zinc-400 tracking-tighter pt-0.5">
          0%
        </span>
      </div>
    </>
  );
}
