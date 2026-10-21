"use client";

import { useEffect, useRef, useState } from "react";

type LandingImageProps = {
  src: string;
  fallbackSrc: string;
  alt: string;
  width: number;
  height: number;
};

export function LandingImage({ src, fallbackSrc, alt, width, height }: LandingImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const attempt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  function retry() {
    // После первой ошибки пробуем JPEG, затем повторяем запросы с задержкой.
    if (timer.current !== null) return;
    if (attempt.current >= 3) {
      setFailed(true);
      return;
    }
    const nextAttempt = ++attempt.current;
    timer.current = setTimeout(() => {
      timer.current = null;
      const nextSrc = nextAttempt === 2 ? src : fallbackSrc;
      setCurrentSrc(`${nextSrc}?retry=${nextAttempt}`);
    }, [0, 250, 1500, 3000][nextAttempt]);
  }

  function retryManually() {
    attempt.current = 0;
    setFailed(false);
    setCurrentSrc(`${src}?retry=${Date.now()}`);
  }

  return (
    <>
      <img
        src={currentSrc}
        alt={alt}
        width={width}
        height={height}
        loading="eager"
        decoding="async"
        onError={retry}
        onLoad={() => {
          if (timer.current !== null) clearTimeout(timer.current);
          timer.current = null;
          setFailed(false);
        }}
      />
      {failed ? (
        <button type="button" className="landing-image-retry" onClick={retryManually}>
          Повторить загрузку изображения
        </button>
      ) : null}
    </>
  );
}
