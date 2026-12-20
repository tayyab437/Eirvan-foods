import React, { useState, useEffect } from 'react';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from '../utils/imageFallback';
import { resolveResponsiveImage } from '../utils/responsiveImage';

export interface ResponsiveImageProps {
  src?: string | null;
  fallbackSrc?: string;
  alt: string;
  width: number;
  height: number;
  sizes?: string;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
  className?: string;
  pictureClassName?: string;
  style?: React.CSSProperties;
}

export const ResponsiveImage: React.FC<ResponsiveImageProps> = ({
  src,
  fallbackSrc = LOCAL_FALLBACK_IMAGES.mixed,
  alt,
  width,
  height,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority,
  className = 'w-full h-full object-cover',
  pictureClassName = 'block w-full h-full',
  style,
}) => {
  const [didError, setDidError] = useState(false);

  useEffect(() => {
    setDidError(false);
  }, [src, fallbackSrc]);

  const resolved = resolveResponsiveImage(src, fallbackSrc);
  const currentImgSrc = didError ? fallbackSrc : resolved.imgSrc;

  return (
    <picture className={pictureClassName}>
      {!didError && resolved.webpSrcSet && (
        <source type="image/webp" srcSet={resolved.webpSrcSet} sizes={sizes} />
      )}
      <img
        src={currentImgSrc}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        fetchPriority={fetchPriority}
        onError={(e) => {
          if (!didError && resolved.imgSrc !== fallbackSrc) {
            setDidError(true);
            return;
          }
          handleImageError(e, fallbackSrc);
        }}
        className={className}
        style={style}
      />
    </picture>
  );
};
