import { VoxelScene } from "@/components/voxel-scene";

/* 3D voxel diorama; falls back to a flat comic burst when WebGL is unavailable. */
export function JourneyArt() {
  return <VoxelScene className="hero-voxels" fallback={<ComicBurst />} />;
}

function ComicBurst() {
  const burst = (scale: number) =>
    Array.from({ length: 24 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 24;
      const radius = (i % 2 ? 100 : 140) * scale;
      return `${(230 + Math.cos(angle) * radius * 1.5).toFixed(1)},${(150 + Math.sin(angle) * radius).toFixed(1)}`;
    }).join(" ");

  return (
    <svg className="comic-art" viewBox="0 0 460 300" aria-hidden="true" focusable="false">
      <polygon points={burst(1)} transform="translate(10 10)" fill="#12c8ec" />
      <polygon points={burst(1)} transform="translate(-6 -4)" fill="#ff2e9a" />
      <polygon points={burst(1)} fill="#ffd60a" stroke="#0d1226" strokeWidth="5" strokeLinejoin="round" />
      <polygon points={burst(0.7)} fill="#e11d3f" stroke="#0d1226" strokeWidth="4" strokeLinejoin="round" />
      <text x="150" y="170" fontSize="58" fill="#ffffff" stroke="#0d1226" strokeWidth="7" strokeLinejoin="round" paintOrder="stroke" style={{ fontFamily: "var(--font-sfx), Impact, sans-serif" }}>VROOM!</text>
    </svg>
  );
}
