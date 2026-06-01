import React, { useEffect, useState } from 'react';

interface Heart {
  id: string;
  x: number; // Percent width (0-100)
  size: number; // Size in px
  delay: number; // Animation delay in seconds
  duration: number; // Duration in seconds
}

interface Sparkle {
  id: string;
  x: number;
  y: number;
  color: string;
  size: number;
  vx: number;
  vy: number;
}

export function CelebrationEffects({ active = true, type = 'full' }: { active?: boolean; type?: 'hearts' | 'full' }) {
  const [hearts, setHearts] = useState<Heart[]>([]);
  const [sparkles, setSparkles] = useState<Sparkle[]>([]);

  // Generate romantic floating hearts
  useEffect(() => {
    if (!active) return;
    
    const initialHearts: Heart[] = Array.from({ length: 28 }).map((_, i) => ({
      id: `init_heart_${i}_${Math.random().toString(36).substr(2, 9)}`,
      x: Math.random() * 90 + 5, // Avoid extreme edges
      size: Math.random() * 20 + 12,
      delay: Math.random() * 5,
      duration: Math.random() * 4 + 4, // 4-8s float
    }));
    
    setHearts(initialHearts);

    // Keep adding hearts periodically to create a continuous cute stream
    const interval = setInterval(() => {
      setHearts((prev) => {
        // Recycle old hearts
        const newHeart: Heart = {
          id: `added_heart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          x: Math.random() * 90 + 5,
          size: Math.random() * 20 + 12,
          delay: 0,
          duration: Math.random() * 4 + 4,
        };
        // Cap the count to prevent CPU lag
        const filtered = prev.slice(-30);
        return [...filtered, newHeart];
      });
    }, 1200);

    return () => clearInterval(interval);
  }, [active]);

  // Generate magical sparkles/fireworks for the "full" celebration
  useEffect(() => {
    if (!active || type !== 'full') return;

    let particleCount = 0;
    const createFireworkBurst = () => {
      const centerX = Math.random() * 80 + 10; // 10% - 90% view width
      const centerY = Math.random() * 40 + 20; // 20% - 60% view height
      const colors = ['#f472b6', '#db2777', '#fbcfe8', '#fca5a5', '#fb7185', '#fef08a'];

      const newParticles = Array.from({ length: 30 }).map(() => {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 6 + 3;
        particleCount += 1;
        const generatedId = `sparkle_${Date.now()}_${particleCount}_${Math.random().toString(36).substr(2, 9)}`;
        return {
          id: generatedId,
          x: centerX,
          y: centerY,
          color: colors[Math.floor(Math.random() * colors.length)],
          size: Math.random() * 5 + 3,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1, // slight upward force
        };
      });

      setSparkles((prev) => [...prev.slice(-100), ...newParticles]);
    };

    // Trigger initial burst
    createFireworkBurst();
    createFireworkBurst();

    // Loop bursts
    const interval = setInterval(() => {
      createFireworkBurst();
    }, 1800);

    // Update positions via frame loop
    let animationFrameId: number;
    const updateParticles = () => {
      setSparkles((prev) => {
        return prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx * 0.15, // speed factor
            y: p.y + p.vy * 0.15 + 0.1, // add light gravity
            vy: p.vy + 0.05, // gravity effect
            size: Math.max(0, p.size - 0.06), // fade size out
          }))
          .filter((p) => p.size > 0.5 && p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100);
      });
      animationFrameId = requestAnimationFrame(updateParticles);
    };

    animationFrameId = requestAnimationFrame(updateParticles);

    return () => {
      clearInterval(interval);
      cancelAnimationFrame(animationFrameId);
    };
  }, [active, type]);

  if (!active) return null;

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-50">
      {/* Floating Hearts Layer */}
      {hearts.map((heart) => (
        <div
          key={heart.id}
          className="absolute text-pink-400 opacity-0 animate-float"
          style={{
            left: `${heart.x}%`,
            bottom: `-20px`,
            fontSize: `${heart.size}px`,
            animationDelay: `${heart.delay}s`,
            animationDuration: `${heart.duration}s`,
          }}
        >
          ❤️
        </div>
      ))}

      {/* Sparkles / Fireworks Layer */}
      {type === 'full' && sparkles.map((sparkle) => (
        <div
          key={sparkle.id}
          className="absolute rounded-full transform -translate-x-1/2 -translate-y-1/2 shadow-xs transition-opacity"
          style={{
            left: `${sparkle.x}%`,
            top: `${sparkle.y}%`,
            width: `${sparkle.size}px`,
            height: `${sparkle.size}px`,
            backgroundColor: sparkle.color,
            boxShadow: `0 0 10px ${sparkle.color}`,
          }}
        />
      ))}

      {/* Embedded Floating and Shimmering Animations */}
      <style>{`
        @keyframes customFloat {
          0% {
            transform: translateY(0) translateX(0) scale(0.6);
            opacity: 0;
          }
          10% {
            opacity: 0.8;
            transform: translateY(-10vh) translateX(5px) scale(1);
          }
          50% {
            transform: translateY(-50vh) translateX(-15px) scale(0.9);
          }
          100% {
            transform: translateY(-105vh) translateX(10px) scale(0.4);
            opacity: 0;
          }
        }
        .animate-float {
          animation-name: customFloat;
          animation-timing-function: ease-in;
          animation-iteration-count: infinite;
        }
      `}</style>
    </div>
  );
}
