"use client";

import { Great_Vibes } from "next/font/google";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const scriptFont = Great_Vibes({ weight: "400", subsets: ["latin"], preload: false });

const STARTS_AT = Date.parse("2026-12-25T00:00:00+09:00");
const ENDS_AT = Date.parse("2027-01-01T00:00:00+09:00");
const STORAGE_KEY = "sidedock_holiday_2026_seen";
const ARTWORK = "/holiday-christmas.webp";

const FIREWORK_COLORS = ["#fde047", "#fb7185", "#4ade80", "#60a5fa", "#f0abfc", "#fdba74"];
const SNOWFLAKES = Array.from({ length: 40 }, (_, i) => ({
  x: (i * 97) % 400,
  r: 0.8 + (i % 4) * 0.5,
  opacity: 0.35 + (i % 3) * 0.2,
  duration: 8 + (i % 6),
  delay: -((i * 37) % 80) / 10,
}));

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
    <div className="@container relative aspect-[2/3] w-[min(100%,27rem,56dvh)] animate-holiday-card overflow-hidden rounded-[1.75rem] bg-navy-950 text-center shadow-[0_30px_80px_-10px_rgba(0,0,0,0.7),0_0_60px_rgba(251,191,36,0.25)]">
      <Image
        src={ARTWORK}
        alt="눈 내리는 밤, 크리스마스 트리와 따뜻한 불빛이 켜진 눈 덮인 마을"
        fill
        unoptimized
        className="object-cover motion-safe:animate-holiday-zoom"
      />

      <svg viewBox="0 0 400 600" aria-hidden className="pointer-events-none absolute inset-0 h-full w-full motion-reduce:hidden">
        {SNOWFLAKES.map((flake, i) => (
          <circle
            key={i}
            cx={flake.x}
            cy="-5"
            r={flake.r}
            fill="#fff"
            opacity={flake.opacity}
            className="animate-holiday-snow"
            style={{ animationDuration: `${flake.duration}s`, animationDelay: `${flake.delay}s` }}
          />
        ))}
      </svg>

      <div className="pointer-events-none absolute inset-3 rounded-[1.25rem] border border-amber-200/45" />

      <div className="absolute inset-x-0 top-[8.5%] px-4 [text-shadow:0_2px_12px_rgba(3,7,30,0.8)]">
        <p className="text-[2.8cqw] font-medium tracking-[0.45em] text-amber-200/90">SEASON&apos;S GREETINGS</p>
        <p className={`${scriptFont.className} mt-[2cqw] whitespace-nowrap text-[12.8cqw] leading-tight text-amber-50`}>
          Merry Christmas!
        </p>
        <div className="mx-auto my-[2cqw] flex items-center justify-center gap-2 text-[3cqw] text-amber-300">
          <span className="h-px w-[14cqw] bg-gradient-to-r from-transparent to-amber-300/80" />
          ✦
          <span className="h-px w-[14cqw] bg-gradient-to-l from-transparent to-amber-300/80" />
        </div>
        <p className="text-[4cqw] font-medium tracking-wide text-white/90">따뜻하고 행복한 연말 보내세요</p>
      </div>

      <button
        type="button"
        aria-label="닫기"
        className="absolute right-4 top-4 flex h-6 w-6 items-center justify-center rounded-full text-sm text-white/60 transition hover:bg-white/15 hover:text-white"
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
    const show = () => {
      // 백그라운드 탭에서는 보지 못한 채 1회가 소진되므로, 화면에 보일 때까지 기다립니다
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", show);
      try {
        if (localStorage.getItem(STORAGE_KEY)) return;
      } catch {
        return;
      }
      // 빈 카드가 보이지 않도록 그림을 다 받은 뒤에 띄웁니다
      artwork.onload = () => {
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
      artwork.onload = null;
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
      aria-label="Merry Christmas"
      onClick={() => setVisible(false)}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setVisible(false);
      }}
      className="fixed inset-0 z-[100] flex animate-holiday-overlay items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm"
    >
      <HolidayCard />
      <Fireworks />
    </div>
  );
}
