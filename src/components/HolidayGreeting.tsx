"use client";

import { Nanum_Brush_Script, Nanum_Myeongjo } from "next/font/google";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const brushFont = Nanum_Brush_Script({ weight: "400", preload: false });
const serifFont = Nanum_Myeongjo({ weight: "700", preload: false });

const STARTS_AT = Date.parse("2026-12-26T00:00:00+09:00");
const ENDS_AT = Date.parse("2027-01-08T00:00:00+09:00");
const STORAGE_KEY = "sidedock_newyear_2027_seen";
const ARTWORK = "/holiday-newyear-2027.webp";
const TITLE = "새해 복 많이 받으세요";

const FIREWORK_COLORS = ["#fde047", "#fb7185", "#fbbf24", "#f87171", "#fef3c7", "#fdba74"];

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };

function Fireworks() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);

    let particles: Particle[] = [];
    let frame = 0;
    let last = performance.now();
    let untilBurst = 0;
    let bursts = 0;

    const burst = () => {
      // 좌우를 번갈아 터뜨려 가운데 카드를 덜 가리게 합니다
      const x = width * ((bursts % 2 ? 0.6 : 0.05) + Math.random() * 0.35);
      const y = height * (0.1 + Math.random() * 0.4);
      const color = FIREWORK_COLORS[bursts % FIREWORK_COLORS.length];
      for (let i = 0; i < 60; i++) {
        const angle = (Math.PI * 2 * i) / 60;
        const speed = 1.5 + Math.random() * 3.5;
        particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1, color });
      }
      bursts++;
    };

    const draw = (now: number) => {
      const step = Math.min((now - last) / 16.67, 3);
      last = now;
      untilBurst -= step;
      if (untilBurst <= 0 && bursts < 10) {
        burst();
        untilBurst = 24;
      }

      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= 0.97 ** step;
        p.vy = p.vy * 0.97 ** step + 0.05 * step;
        p.life -= 0.014 * step;
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3);
        ctx.stroke();
      }
      particles = particles.filter((p) => p.life > 0);
      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}

function HolidayCard() {
  return (
    <div className="@container relative aspect-[2/3] w-[min(100%,27rem,60dvh)] animate-holiday-card overflow-hidden rounded-md bg-[#eee2cb] text-center text-stone-800 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.65)]">
      <Image
        src={ARTWORK}
        alt="한지에 그린 민화풍 그림. 붉은 해 아래 매화와 소나무 사이에 붉은 어미 양과 새끼 양이 앉아 있다"
        fill
        unoptimized
        loading="eager"
        className="object-cover"
      />

      <div className="absolute inset-x-0 top-[8.5%] px-4">
        <p className={`${serifFont.className} text-[3.8cqw] tracking-[0.2em] text-stone-600`}>2027 정미년(丁未年)</p>
        <p className={`${brushFont.className} mt-[2.5cqw] text-[16cqw] leading-[0.95]`}>
          새해 복
          <br />
          많이 받으세요
        </p>
        <p className={`${serifFont.className} mt-[2.5cqw] text-[3.5cqw] leading-relaxed text-stone-700`}>
          붉은 양의 해,
          <br />
          건강과 행복이 가득하시길 바랍니다
        </p>
        {/* 낙관(도장) */}
        <span
          aria-hidden
          className={`${serifFont.className} mx-auto mt-[2cqw] flex w-[7cqw] rotate-[-3deg] flex-col rounded-[2px] bg-[#b23a27] py-[1cqw] text-[3.6cqw] leading-[1.15] text-[#f6ead3]`}
        >
          <span>丁</span>
          <span>未</span>
        </span>
      </div>

      <button
        type="button"
        aria-label="닫기"
        className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full text-sm text-stone-500 transition hover:bg-stone-800/10 hover:text-stone-800"
      >
        ✕
      </button>
    </div>
  );
}

export default function HolidayGreeting() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const now = Date.now();
    if (now < STARTS_AT || now >= ENDS_AT) return;

    const artwork = new window.Image();
    let cancelled = false;
    const show = () => {
      // 백그라운드 탭에서는 보지 못한 채 1회가 소진되므로, 화면에 보일 때까지 기다립니다
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", show);
      try {
        if (localStorage.getItem(STORAGE_KEY)) return;
      } catch {
        return;
      }
      // 빈 카드나 글꼴이 바뀌는 모습이 보이지 않도록 그림과 제목 글꼴을 다 받은 뒤에 띄웁니다
      artwork.onload = async () => {
        await document.fonts.load(`400 1em ${brushFont.style.fontFamily}`, TITLE).catch(() => {});
        if (cancelled) return;
        try {
          localStorage.setItem(STORAGE_KEY, "1");
        } catch {
          return;
        }
        setVisible(true);
      };
      artwork.src = ARTWORK;
    };

    document.addEventListener("visibilitychange", show);
    show();
    return () => {
      document.removeEventListener("visibilitychange", show);
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label={TITLE}
      onClick={() => setVisible(false)}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
      className="fixed inset-0 z-[100] flex animate-holiday-overlay items-center justify-center bg-stone-950/75 p-4 backdrop-blur-sm"
    >
      <HolidayCard />
      <Fireworks />
    </div>
  );
}
