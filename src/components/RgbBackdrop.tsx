import type { CSSProperties } from 'react';

interface SparkConfig {
  left: string;
  bottom: string;
  size: number;
  color: string;
  glow: string;
  dur: string;
  delay: string;
  dx: string;
}

const SPARKS: SparkConfig[] = [
  { left: '6%', bottom: '12%', size: 4, color: '#facc15', glow: 'rgba(250,204,21,0.9)', dur: '8.5s', delay: '0s', dx: '22px' },
  { left: '16%', bottom: '28%', size: 3, color: '#d946ef', glow: 'rgba(217,70,239,0.9)', dur: '10.5s', delay: '1.1s', dx: '-18px' },
  { left: '28%', bottom: '16%', size: 4, color: '#a855f7', glow: 'rgba(168,85,247,0.9)', dur: '9.6s', delay: '2.2s', dx: '18px' },
  { left: '46%', bottom: '10%', size: 3, color: '#fbbf24', glow: 'rgba(251,191,36,0.9)', dur: '9.2s', delay: '0.7s', dx: '-20px' },
  { left: '66%', bottom: '18%', size: 4, color: '#c026d3', glow: 'rgba(192,38,211,0.9)', dur: '11s', delay: '1.8s', dx: '20px' },
  { left: '81%', bottom: '24%', size: 3, color: '#facc15', glow: 'rgba(250,204,21,0.9)', dur: '9.8s', delay: '2.6s', dx: '-22px' },
  { left: '92%', bottom: '14%', size: 4, color: '#a855f7', glow: 'rgba(168,85,247,0.9)', dur: '10.4s', delay: '0.4s', dx: '-16px' },
];

export function RgbBackdrop() {
  return (
    <div
      className="rgb-ambient-layer fixed inset-0 z-0 pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Electric Violet & Gold Plasma Orbs */}
      <div
        className="rgb-orb-a absolute -top-24 -left-24 w-[36rem] h-[36rem] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(168,85,247,0.34) 0%, rgba(192,38,211,0.12) 48%, transparent 72%)',
        }}
      />
      <div
        className="rgb-orb-b absolute top-[18%] -right-28 w-[34rem] h-[34rem] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(245,158,11,0.26) 0%, rgba(147,51,234,0.14) 50%, transparent 72%)',
        }}
      />
      <div
        className="rgb-orb-a absolute bottom-[-10%] left-[25%] w-[36rem] h-[30rem] rounded-full"
        style={{
          background: 'radial-gradient(circle, rgba(147,51,234,0.26) 0%, rgba(217,70,239,0.08) 50%, transparent 72%)',
        }}
      />

      {/* Floating Gold & Violet Energy Embers */}
      {SPARKS.map((spark, idx) => {
        const style = {
          left: spark.left,
          bottom: spark.bottom,
          width: `${spark.size}px`,
          height: `${spark.size}px`,
          backgroundColor: spark.color,
          boxShadow: `0 0 10px 2px ${spark.glow}`,
          '--spark-dur': spark.dur,
          '--spark-delay': spark.delay,
          '--spark-dx': spark.dx,
        } as CSSProperties;

        return <span key={idx} className="rgb-spark absolute rounded-full opacity-0" style={style} />;
      })}
    </div>
  );
}
