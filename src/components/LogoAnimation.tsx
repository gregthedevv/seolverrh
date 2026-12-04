import React, { useEffect, useRef, useState } from 'react';

interface LogoAnimationProps {
  variant: 'hero' | 'commerce';
}

const SOLV_LOGO_PATH =
  'M 128.005 191.173 C 128.448 156.208 156.93 128 192 128 L 192 64 L 128 64 C 128 99.346 99.346 128 64 128 L 64 192 L 128 192 Z M 192 256 L 64 256 C 28.654 256 0 227.346 0 192 L 0 64 L 64 64 L 64 0 L 192 0 C 227.346 0 256 28.654 256 64 L 256 192 L 192 192 Z';

const COIN_EDGE_SLICES = [-14, -12, -10, -8, -6, -4, -2, 0, 2, 4, 6, 8, 10, 12];

interface Coin3DProps {
  idPrefix: string;
  sizeClass: string;
  theme: 'platinum' | 'obsidian';
  animationClass: string;
}

function Coin3D({ idPrefix, sizeClass, theme, animationClass }: Coin3DProps) {
  const isPlatinum = theme === 'platinum';

  const edgeGradient = isPlatinum
    ? 'linear-gradient(135deg, #D8D3C8 0%, #9E988C 48%, #ECE9E2 75%, #8D877C 100%)'
    : 'linear-gradient(135deg, #3D365E 0%, #171426 50%, #4E4678 78%, #100E1B 100%)';

  const faceBg = isPlatinum
    ? 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #F2EFE9 38%, #DFDAD0 74%, #C9C3B6 100%)'
    : 'radial-gradient(circle at 32% 28%, #47406E 0%, #2B2644 45%, #1B172C 82%, #110E1D 100%)';

  const innerWellBg = isPlatinum
    ? 'radial-gradient(circle at 65% 70%, #F8F6F2 0%, #EAE5DC 55%, #D6D0C4 100%)'
    : 'radial-gradient(circle at 65% 70%, #312B4E 0%, #231E39 60%, #151224 100%)';

  return (
    <div
      className={`${animationClass} ${sizeClass} relative`}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {/* Back face of the coin */}
      <div
        className="absolute inset-0 rounded-full"
        style={{
          transform: 'translateZ(-15px) rotateY(180deg)',
          background: faceBg,
          boxShadow: isPlatinum
            ? 'inset 0 0 0 2px rgba(255,255,255,0.65)'
            : 'inset 0 0 0 2px rgba(255,255,255,0.18)',
        }}
      >
        <div
          className="absolute inset-[10%] rounded-full flex items-center justify-center"
          style={{
            background: innerWellBg,
            boxShadow: isPlatinum
              ? 'inset 0 3px 10px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.8)'
              : 'inset 0 3px 12px rgba(0,0,0,0.45), 0 1px 0 rgba(255,255,255,0.12)',
          }}
        >
          <svg viewBox="0 0 256 256" className="w-[46%] h-[46%]">
            <path
              d={SOLV_LOGO_PATH}
              fill={isPlatinum ? '#2B2644' : '#EAE6F2'}
              opacity={0.9}
            />
          </svg>
        </div>
      </div>

      {/* Stacked 3D metallic coin thickness */}
      {COIN_EDGE_SLICES.map((z, idx) => (
        <div
          key={z}
          className="absolute inset-0 rounded-full"
          style={{
            transform: `translateZ(${z}px)`,
            background: edgeGradient,
            opacity: idx % 2 === 0 ? 0.96 : 0.85,
          }}
        />
      ))}

      {/* Front minted coin face */}
      <div
        className="absolute inset-0 rounded-full overflow-hidden"
        style={{
          transform: 'translateZ(14px)',
          background: faceBg,
          boxShadow: isPlatinum
            ? '0 24px 50px rgba(24, 21, 38, 0.22), inset 0 2px 3px rgba(255,255,255,0.95), inset 0 -4px 8px rgba(0,0,0,0.12)'
            : '0 26px 54px rgba(17, 14, 29, 0.34), inset 0 2px 3px rgba(255,255,255,0.28), inset 0 -4px 10px rgba(0,0,0,0.45)',
        }}
      >
        <div
          className="absolute inset-[5.5%] rounded-full border"
          style={{
            borderColor: isPlatinum
              ? 'rgba(43, 38, 68, 0.14)'
              : 'rgba(255, 255, 255, 0.16)',
            borderStyle: 'dashed',
            borderWidth: '1.5px',
          }}
        />

        <div
          className="absolute inset-[10.5%] rounded-full flex items-center justify-center"
          style={{
            background: innerWellBg,
            boxShadow: isPlatinum
              ? 'inset 0 4px 12px rgba(43,38,68,0.14), inset 0 -2px 6px rgba(255,255,255,0.85), 0 1px 0 rgba(255,255,255,0.9)'
              : 'inset 0 4px 14px rgba(0,0,0,0.55), inset 0 -2px 6px rgba(255,255,255,0.1), 0 1px 0 rgba(255,255,255,0.15)',
          }}
        >
          <div
            className="absolute inset-[7%] rounded-full border"
            style={{
              borderColor: isPlatinum
                ? 'rgba(43, 38, 68, 0.09)'
                : 'rgba(255, 255, 255, 0.1)',
            }}
          />

          <svg
            viewBox="0 0 256 256"
            className="relative w-[48%] h-[48%]"
            style={{
              filter: isPlatinum
                ? 'drop-shadow(0 2px 3px rgba(43,38,68,0.28)) drop-shadow(0 -1px 0 rgba(255,255,255,0.85))'
                : 'drop-shadow(0 3px 5px rgba(0,0,0,0.55)) drop-shadow(0 -1px 0 rgba(255,255,255,0.3))',
            }}
          >
            <defs>
              <linearGradient
                id={`${idPrefix}-logo-grad`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                {isPlatinum ? (
                  <>
                    <stop offset="0%" stopColor="#141122" />
                    <stop offset="50%" stopColor="#2B2644" />
                    <stop offset="100%" stopColor="#0E0C17" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="50%" stopColor="#E6E2EE" />
                    <stop offset="100%" stopColor="#BFB8D1" />
                  </>
                )}
              </linearGradient>
            </defs>
            <path
              d={SOLV_LOGO_PATH}
              fill={`url(#${idPrefix}-logo-grad)`}
              stroke={
                isPlatinum
                  ? 'rgba(255,255,255,0.28)'
                  : 'rgba(255,255,255,0.45)'
              }
              strokeWidth="2"
            />
          </svg>
        </div>

        <div
          className="solv-coin-sheen absolute -inset-y-12 w-24 pointer-events-none"
          style={{
            background: isPlatinum
              ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)'
              : 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)',
          }}
        />
      </div>
    </div>
  );
}

export function LogoAnimation({ variant }: LogoAnimationProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const parent = rootRef.current?.parentElement;
    if (!parent) return;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = parent.getBoundingClientRect();
      const normX = (e.clientX - rect.left) / rect.width - 0.5;
      const normY = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({
        x: -normY * 14,
        y: normX * 16,
      });
    };

    const handleMouseLeave = () => {
      setTilt({ x: 0, y: 0 });
    };

    parent.addEventListener('mousemove', handleMouseMove);
    parent.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      parent.removeEventListener('mousemove', handleMouseMove);
      parent.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  if (variant === 'commerce') {
    return (
      <div
        ref={rootRef}
        className="absolute inset-0 overflow-hidden bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <style>{`
          @keyframes solvCommerceCoin {
            0%, 100% {
              transform: translate3d(0, 0px, 24px) rotateX(14deg) rotateY(-20deg) rotateZ(-4deg);
            }
            50% {
              transform: translate3d(0, -14px, 24px) rotateX(18deg) rotateY(16deg) rotateZ(4deg);
            }
          }
          @keyframes solvCoinSheen {
            0%, 100% {
              transform: translateX(-180%) rotate(28deg);
              opacity: 0;
            }
            35% {
              opacity: 1;
            }
            65% {
              transform: translateX(260%) rotate(28deg);
              opacity: 0;
            }
          }
          @keyframes solvCoinShadowPulse {
            0%, 100% {
              transform: scale(1);
              opacity: 0.24;
            }
            50% {
              transform: scale(0.88);
              opacity: 0.14;
            }
          }
          .solv-commerce-coin {
            animation: solvCommerceCoin 10s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          }
          .solv-coin-sheen {
            animation: solvCoinSheen 6.5s ease-in-out infinite;
          }
          .solv-coin-shadow {
            animation: solvCoinShadowPulse 10s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          }
          @media (prefers-reduced-motion: reduce) {
            .solv-commerce-coin,
            .solv-coin-sheen,
            .solv-coin-shadow {
              animation: none !important;
            }
          }
        `}</style>

        <div className="absolute inset-x-0 bottom-12 top-56 flex items-center justify-center pointer-events-none">
          {/* Soft diffuser blending seamlessly into the Commerce video background */}
          <div
            className="absolute w-[380px] h-[380px] rounded-full blur-xl pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(236,233,242,0.88) 0%, rgba(226,222,235,0.55) 45%, transparent 72%)',
            }}
          />

          <div
            className="relative flex items-center justify-center transition-transform duration-300 ease-out"
            style={{
              perspective: '1200px',
              transformStyle: 'preserve-3d',
              transform: `rotateX(${tilt.x * 0.6}deg) rotateY(${tilt.y * 0.6}deg)`,
            }}
          >
            <Coin3D
              idPrefix="commerce-main"
              sizeClass="w-56 h-56 sm:w-64 sm:h-64"
              theme="platinum"
              animationClass="solv-commerce-coin"
            />

            <div
              className="solv-coin-shadow absolute -bottom-16 w-56 h-9 rounded-full blur-md"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(43,38,68,0.34) 0%, transparent 72%)',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className="absolute inset-0 overflow-hidden bg-transparent pointer-events-none"
      aria-hidden="true"
    >
      <style>{`
        @keyframes solvHeroCoinA {
          0%, 100% {
            transform: translate3d(0, 0px, 24px) rotateX(10deg) rotateY(-58deg) rotateZ(-18deg);
          }
          50% {
            transform: translate3d(-6px, -18px, 24px) rotateX(16deg) rotateY(-38deg) rotateZ(-10deg);
          }
        }
        @keyframes solvHeroCoinB {
          0%, 100% {
            transform: translate3d(0, 0px, 24px) rotateX(34deg) rotateY(18deg) rotateZ(14deg);
          }
          50% {
            transform: translate3d(5px, -14px, 24px) rotateX(22deg) rotateY(32deg) rotateZ(6deg);
          }
        }
        @keyframes solvCoinSheen {
          0%, 100% {
            transform: translateX(-180%) rotate(28deg);
            opacity: 0;
          }
          35% {
            opacity: 1;
          }
          65% {
            transform: translateX(260%) rotate(28deg);
            opacity: 0;
          }
        }
        @keyframes solvHeroShadowPulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.28;
          }
          50% {
            transform: scale(0.84);
            opacity: 0.15;
          }
        }
        .solv-hero-coin-a {
          animation: solvHeroCoinA 9s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        .solv-hero-coin-b {
          animation: solvHeroCoinB 11s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        .solv-coin-sheen {
          animation: solvCoinSheen 6.5s ease-in-out infinite;
        }
        .solv-hero-shadow-a {
          animation: solvHeroShadowPulse 9s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        .solv-hero-shadow-b {
          animation: solvHeroShadowPulse 11s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .solv-hero-coin-a,
          .solv-hero-coin-b,
          .solv-coin-sheen,
          .solv-hero-shadow-a,
          .solv-hero-shadow-b {
            animation: none !important;
          }
        }
      `}</style>

      {/* Coin A — upper right, tilted steeply like the original falling coin */}
      <div className="absolute left-[70%] top-[74%] md:left-[76%] md:top-[34%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div
          className="relative flex items-center justify-center transition-transform duration-300 ease-out"
          style={{
            perspective: '1200px',
            transformStyle: 'preserve-3d',
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          <Coin3D
            idPrefix="hero-a"
            sizeClass="w-32 h-32 sm:w-40 sm:h-40 lg:w-56 lg:h-56"
            theme="platinum"
            animationClass="solv-hero-coin-a"
          />
          <div
            className="solv-hero-shadow-a absolute -bottom-12 lg:-bottom-16 w-24 lg:w-40 h-6 lg:h-8 rounded-full blur-lg"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(43,38,68,0.4) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>

      {/* Coin B — lower, facing the viewer at an angle */}
      <div className="absolute left-[32%] top-[88%] md:left-[64%] md:top-[72%] -translate-x-1/2 -translate-y-1/2 pointer-events-none">
        <div
          className="relative flex items-center justify-center transition-transform duration-300 ease-out"
          style={{
            perspective: '1200px',
            transformStyle: 'preserve-3d',
            transform: `rotateX(${tilt.x * 0.7}deg) rotateY(${tilt.y * 0.7}deg)`,
          }}
        >
          <Coin3D
            idPrefix="hero-b"
            sizeClass="w-28 h-28 sm:w-36 sm:h-36 lg:w-48 lg:h-48"
            theme="platinum"
            animationClass="solv-hero-coin-b"
          />
          <div
            className="solv-hero-shadow-b absolute -bottom-10 lg:-bottom-14 w-20 lg:w-36 h-5 lg:h-7 rounded-full blur-lg"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(43,38,68,0.4) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
