import React, { useState } from 'react';
import { ZoomIn } from 'lucide-react';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';

interface ImageMagnifierProps {
  src: string;
  alt: string;
  className?: string;
  zoomLevel?: number;
  fallbackSrc?: string;
}

export const ImageMagnifier: React.FC<ImageMagnifierProps> = ({
  src,
  alt,
  className = '',
  zoomLevel = 2.4,
  fallbackSrc = LOCAL_FALLBACK_IMAGES.mixed,
}) => {
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setZoomPos({ x, y });
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onMouseMove={handleMouseMove}
      className={`relative overflow-hidden cursor-crosshair select-none ${className}`}
    >
      <ResponsiveImage
        src={src || fallbackSrc}
        fallbackSrc={fallbackSrc}
        alt={alt}
        width={1200}
        height={896}
        loading="eager"
        fetchPriority="high"
        sizes="(max-width: 1024px) 100vw, 58vw"
        className="w-full h-full object-cover transition-transform duration-100 ease-out"
        style={
          isHovered
            ? {
                transform: `scale(${zoomLevel})`,
                transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
              }
            : { transform: 'scale(1)', transformOrigin: 'center center' }
        }
      />

      <div
        className={`hidden sm:flex absolute bottom-3 right-3 bg-[#0F354D]/90 backdrop-blur-md text-[#FAF7F1] text-[10px] font-mono px-2.5 py-1 rounded-lg pointer-events-none transition-all items-center space-x-1 shadow-xs ${
          isHovered ? 'opacity-100' : 'opacity-80'
        }`}
      >
        <ZoomIn className="w-3 h-3 text-[#D9AA62]" aria-hidden="true" />
        <span>{isHovered ? `${zoomLevel}x Zoom` : 'Hover to Zoom'}</span>
      </div>
    </div>
  );
};
