import React, { useEffect, useState } from "react";
import type { Exhibit } from "@nexus/contracts";
import { photos } from "@nexus/contracts/media";

export function HeroFloating3D() {
  const [mouse, setMouse] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onMove = (e: PointerEvent) => {
      setMouse({
        x: (e.clientX / window.innerWidth - 0.5) * 2,
        y: (e.clientY / window.innerHeight - 0.5) * 2,
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  return (
    <div className="heroFloatLayer" aria-hidden="true">
      <div
        className="floatObj objTopLeft"
        style={{
          transform: `translate3d(${mouse.x * -14}px, ${mouse.y * -10}px, 0) rotate(-12deg)`,
        }}
      >
        <img src="/gradia/triangle.png" alt="" />
        <img className="avatar" src="/gradia/blueface.png" alt="" />
      </div>

      <div
        className="floatObj objTopRight"
        style={{
          transform: `translate3d(${mouse.x * 16}px, ${mouse.y * -12}px, 0) rotate(10deg)`,
        }}
      >
        <img src="/gradia/square.png" alt="" />
        <img className="avatar" src="/gradia/redface.png" alt="" />
      </div>

      <div
        className="floatObj objBottomLeft"
        style={{
          transform: `translate3d(${mouse.x * -18}px, ${mouse.y * 14}px, 0) rotate(8deg)`,
        }}
      >
        <img src="/gradia/yellow.png" alt="" />
        <img className="avatar" src="/gradia/goldface.png" alt="" />
      </div>

      <div
        className="floatObj objBottomRight"
        style={{
          transform: `translate3d(${mouse.x * 14}px, ${mouse.y * 12}px, 0) rotate(-9deg)`,
        }}
      >
        <img src="/gradia/diamond.png" alt="" />
        <img className="avatar" src="/gradia/mintface.png" alt="" />
      </div>
      {["aqua", "gold", "lilac"].map((color) => (
        <img
          key={color}
          className={"spark spark-" + color}
          src={"/gradia/" + color + ".png"}
          alt=""
        />
      ))}
    </div>
  );
}

const FALLBACK_SLIDES = [
  {
    id: "IN-DEMO-1",
    title: "Autonomous Campus Rover",
    category: "Robotics & AI",
    year: 2026,
    summary:
      "LiDAR-guided navigation prototype for campus delivery and mapping.",
    technology: "ROS 2 · Edge AI",
    image: "",
    grad: "linear-gradient(145deg, #fff5d6 0%, #fde68a 100%)",
  },
  {
    id: "IN-DEMO-2",
    title: "Smart Grid Telemetry",
    category: "IoT & Embedded",
    year: 2026,
    summary:
      "Real-time power quality monitoring and anomaly alerts across labs.",
    technology: "ESP32 · MQTT",
    image: "",
    grad: "linear-gradient(145deg, #e0f2fe 0%, #bae6fd 100%)",
  },
  {
    id: "IN-DEMO-3",
    title: "Neural Sign Translator",
    category: "Computer Vision",
    year: 2026,
    summary: "Low-latency gesture recognition running directly in the browser.",
    technology: "WebGPU · MediaPipe",
    image: "",
    grad: "linear-gradient(145deg, #f3e8ff 0%, #e9d5ff 100%)",
  },
  {
    id: "IN-DEMO-4",
    title: "Zero-Trust Campus Vault",
    category: "Cybersecurity",
    year: 2026,
    summary: "Short-lived cryptographic credentials for departmental services.",
    technology: "Workers · WebCrypto",
    image: "",
    grad: "linear-gradient(145deg, #dcfce7 0%, #bbf7d0 100%)",
  },
];

export function Coverflow3D({ projects }: { projects: Exhibit[] }) {
  const slides =
    projects.length > 0
      ? projects.slice(0, 7).map((p, idx) => {
          const gallery = photos(p);
          const grads = [
            "linear-gradient(145deg, #fff5d6 0%, #fde68a 100%)",
            "linear-gradient(145deg, #e0f2fe 0%, #bae6fd 100%)",
            "linear-gradient(145deg, #f3e8ff 0%, #e9d5ff 100%)",
            "linear-gradient(145deg, #dcfce7 0%, #bbf7d0 100%)",
          ];
          return {
            id: p.id,
            title: p.title,
            category: p.category,
            year: p.year,
            summary: p.summary,
            technology: p.technology,
            image: gallery[0] ? "/api/images/" + gallery[0].key : "",
            grad: grads[idx % grads.length],
            isLive: true,
          };
        })
      : FALLBACK_SLIDES.map((s) => ({ ...s, isLive: false }));

  const [active, setActive] = useState(0);
  const count = slides.length;
  const safeActive = active % count;

  const step = (delta: number) => {
    setActive((prev) => (prev + delta + count) % count);
  };

  return (
    <div className="coverflowWrap">
      <div
        className="coverflowStage"
        role="region"
        aria-label="3D Project Carousel"
      >
        {slides.map((slide, i) => {
          let offset = i - safeActive;
          if (offset > count / 2) offset -= count;
          if (offset < -count / 2) offset += count;
          const abs = Math.abs(offset);
          if (abs > 2 && count > 4) return null;

          const tx = offset * 210;
          const tz = -abs * 140;
          const ry = offset * -24;
          const scale = Math.max(0.72, 1 - abs * 0.14);
          const opacity = abs === 0 ? 1 : abs === 1 ? 0.72 : 0.35;

          return (
            <div
              key={slide.id}
              className={`coverflowCard ${offset === 0 ? "isCenter" : ""}`}
              style={{
                transform: `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`,
                opacity,
                zIndex: 10 - abs,
                filter: abs > 0 ? `blur(${abs * 1.2}px)` : "none",
                background: slide.grad,
              }}
              onClick={() => {
                if (offset !== 0) setActive(i);
              }}
            >
              {slide.image ? (
                <img
                  src={slide.image}
                  alt={slide.title}
                  className="coverflowImg"
                  loading="lazy"
                />
              ) : (
                <div className="coverflowArt">
                  <span className="coverflowOrb" />
                  <span className="coverflowBadge">{slide.category}</span>
                </div>
              )}
              <div className="coverflowInfo">
                <div className="coverflowMeta">
                  <span>{slide.category}</span>
                  <span>{slide.year}</span>
                </div>
                <h3>{slide.title}</h3>
                <p>{slide.summary}</p>
                {slide.isLive && offset === 0 && (
                  <a className="coverflowLink" href={"/p/" + slide.id}>
                    Open project ↗
                  </a>
                )}
              </div>
            </div>
          );
        })}

        <button
          type="button"
          className="cfArrow prev"
          aria-label="Previous project"
          onClick={() => step(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          className="cfArrow next"
          aria-label="Next project"
          onClick={() => step(1)}
        >
          ›
        </button>
      </div>
    </div>
  );
}

export function TiltCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  return (
    <div
      className={`tiltCard ${className}`}
      style={
        {
          "--rx": `${tilt.rx}deg`,
          "--ry": `${tilt.ry}deg`,
          "--gx": `${tilt.gx}%`,
          "--gy": `${tilt.gy}%`,
        } as React.CSSProperties
      }
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        setTilt({
          rx: (0.5 - py) * 9,
          ry: (px - 0.5) * 9,
          gx: Math.round(px * 100),
          gy: Math.round(py * 100),
        });
      }}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
    >
      {children}
    </div>
  );
}
