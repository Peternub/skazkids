import { useId } from "react";
import Image from "next/image";
import { normalizeSeriesEpisodePlan } from "@/lib/stories/series-plan";
import styles from "@/app/series/library.module.css";

export type TreeEpisode = {
  episode_number: number | null;
  id: string;
  title: string | null;
};

function getBranch(index: number, count: number) {
  const level = Math.floor(index / 2);
  const progress = level / (Math.ceil(count / 2) - 1);
  const side = index % 2 === 0 ? -1 : 1;
  const width = 34 + Math.sin(progress * Math.PI) * 8 - progress * 17;
  const tipX = 61 + side * (width + (index % 3) * 1.4);
  const tipY = 69 - progress * 56 + (index % 3) * 1.75;
  const baseX = 60 + side * (2 - progress);
  const baseY = Math.min(87, tipY + 13 + (1 - progress) * 7);
  const thickness = (3.4 - progress * 1.5) * (count > 10 ? 0.8 : 1);
  const bendX = baseX + side * 12;
  const outerX = tipX - side * 10;

  return {
    tipX,
    tipY,
    mirror: side === 1 ? 1 : -1,
    outline: `M${baseX} ${baseY} C${bendX} ${baseY - 5}, ${outerX} ${tipY + 7}, ${tipX} ${tipY} C${outerX} ${tipY + 10}, ${bendX} ${baseY - 1}, ${baseX} ${baseY + thickness} Z`,
    grain: `M${baseX} ${baseY + 0.65} C${bendX} ${baseY - 3.8}, ${outerX} ${tipY + 8}, ${tipX - side * 1.6} ${tipY + 1.4}`,
  };
}

export function SeriesTree({
  compact = false,
  episodes,
  plannedEpisodes,
  title,
}: {
  compact?: boolean;
  episodes: TreeEpisode[];
  plannedEpisodes: number;
  title: string;
}) {
  const id = useId();
  const count = normalizeSeriesEpisodePlan(plannedEpisodes);
  const episodeByNumber = new Map(episodes.map((episode, index) => [episode.episode_number ?? index + 1, episode]));
  const paint = (name: string) => `url(#${id}-${name})`;
  const lanternScale = count > 10 ? 0.76 : 1;

  return (
    <div className={compact ? `${styles.art} ${styles.compactArt}` : styles.art}>
      <Image
        src="/library/night-forest.webp"
        alt=""
        fill
        unoptimized
        priority={!compact}
      />
      <svg className={styles.tree} viewBox="0 0 120 100" preserveAspectRatio="xMidYMax meet" role="group" aria-label={`Дерево сериала «${title}»`}>
        <defs>
          <linearGradient id={`${id}-bark`} x1="0" x2="1" y1="0.8" y2="0.55">
            <stop offset="0" stopColor="#30200f" />
            <stop offset=".23" stopColor="#77471e" />
            <stop offset=".41" stopColor="#d59843" />
            <stop offset=".56" stopColor="#b47736" />
            <stop offset=".72" stopColor="#6d411f" />
            <stop offset="1" stopColor="#2c1b10" />
          </linearGradient>
          <linearGradient id={`${id}-branch`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#b47e37" />
            <stop offset=".58" stopColor="#935723" />
            <stop offset="1" stopColor="#462b18" />
          </linearGradient>
          <linearGradient id={`${id}-leaf`} x1="0" x2="1" y1="1" y2="0">
            <stop offset="0" stopColor="#42401b" />
            <stop offset=".46" stopColor="#72612c" />
            <stop offset=".55" stopColor="#aa8137" />
            <stop offset="1" stopColor="#3a391c" />
          </linearGradient>
          <radialGradient id={`${id}-glow`}>
            <stop offset="0" stopColor="#ffde74" stopOpacity=".73" />
            <stop offset=".34" stopColor="#f4a935" stopOpacity=".34" />
            <stop offset="1" stopColor="#ff9f21" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-ground`}>
            <stop offset="0" stopColor="#160d05" stopOpacity=".9" />
            <stop offset="1" stopColor="#26190d" stopOpacity="0" />
          </radialGradient>
          <path id={`${id}-leaf-shape`} d="M0 0 Q.15 -2.35 2.45 -2.95 Q2.72 -.95 0 0Z" fill={paint("leaf")} />
        </defs>

        <g aria-hidden="true">
          <ellipse cx="60" cy="93" rx="33" ry="3.7" fill={paint("ground")} />
          <path
            d="M50 88 C46 91 40 90 35 94 C43 92 50 93 55 91 C54 94 52 96 48 98 C55 97 58 93 61 92 C65 93 69 96 75 97 C71 94 69 92 69 91 C74 92 78 92 82 96 C79 90 74 90 70 88 Z"
            fill={paint("bark")}
          />
          <path
            d="M45 93 C55 90 55 87 56 82 C58 72 56 64 58 55 C60 45 58 39 59 32 C60 22 58 14 60 8 C61 6 62 8 62 10 C63 19 63 23 62 32 C62 43 65 47 64 58 C63 69 65 75 65 80 C66 87 67 91 74 94 C69 93 65 92 62 89 C58 94 54 95 50 96 C54 93 55 92 55 91 Z"
            fill={paint("bark")}
          />
          <g fill="none" strokeLinecap="round">
            <path d="M49 93 Q56 91 57 86 C60 76 57 67 59 56 C62 44 59 39 61 28 L61 10 M55 94 Q61 89 61 83 C62 76 59 71 61 58" stroke="#f6b85d" strokeOpacity=".52" strokeWidth=".38" />
            <path d="M69 93 Q63 89 63 82 C64 73 61 68 63 58 C65 47 61 41 62 32 M57 89 C58 81 59 76 58 71 M60 54 Q62 45 61 38" stroke="#3b2411" strokeOpacity=".9" strokeWidth=".34" />
          </g>
        </g>

        {Array.from({ length: count }, (_, index) => {
          const number = index + 1;
          const episode = episodeByNumber.get(number);
          const branch = getBranch(index, count);
          const foliage = `translate(${branch.tipX} ${branch.tipY}) scale(${branch.mirror} 1)`;

          return (
            <g key={number} data-branch={number}>
              <g aria-hidden="true">
                <path d={branch.outline} fill={paint("branch")} />
                <path d={branch.grain} fill="none" stroke="#df9f49" strokeOpacity=".55" strokeWidth=".32" />
                <g transform={foliage}>
                  <path d="M-8 4 Q-4 .2 -4.1 -3.1 M-3.8 2.4 Q-2.1 .7 -1.6 -2.4 M-5.6 3.4 Q-4.1 3.7 -1.2 2.4" fill="none" stroke="#95642f" strokeWidth=".32" />
                  <use href={`#${id}-leaf-shape`} transform="translate(-4.2 -1.1) rotate(-53)" />
                  <use href={`#${id}-leaf-shape`} transform="translate(-3.9 -.4) rotate(26) scale(.92)" />
                  <use href={`#${id}-leaf-shape`} transform="translate(-2.2 .1) rotate(-54) scale(.82)" />
                  <use href={`#${id}-leaf-shape`} transform="translate(-.6 .1) rotate(17) scale(.75)" />
                  <use href={`#${id}-leaf-shape`} transform="translate(-4.5 3.2) rotate(63) scale(.85)" />
                </g>
              </g>
              {episode ? (
                <a
                  href={`/stories/${episode.id}`}
                  aria-label={`Серия ${number}. ${episode.title ?? "Читать"}`}
                  className={styles.lantern}
                >
                  <g transform={`translate(${branch.tipX} ${branch.tipY}) scale(${lanternScale})`} aria-hidden="true">
                    <circle className={styles.lanternGlow} cy="5.8" r="10.5" fill={paint("glow")} />
                    <circle cy="5.5" r="4.3" fill="transparent" />
                    <path d="M0 0 Q1 1 0 2 L0 3.4" fill="none" stroke="#e0a154" strokeWidth=".34" />
                    <path d="M-2.05 4.8 L-1.42 8.3 Q0 8.8 1.42 8.3 L2.05 4.8Z" fill="#ffdb75" />
                    <path d="M-1.15 4.9 L-.67 8.2 L.67 8.2 L1.15 4.9Z" fill="#fff3b2" />
                    <path d="M-2.3 4.95 Q-1.1 3.4 0 3.4 Q1.1 3.4 2.3 4.95 M-2.03 4.95 L-1.42 8.3 Q0 8.75 1.42 8.3 L2.03 4.95 M-.8 4.95 L-.56 8.38 M.8 4.95 L.56 8.38" fill="none" stroke="#b37b32" strokeWidth=".38" strokeLinecap="round" />
                  </g>
                </a>
              ) : (
                <circle cx={branch.tipX} cy={branch.tipY} r="1" fill="#a69a67" aria-hidden="true" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
