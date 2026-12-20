import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { UnboxingReview } from '../types';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { Star, CheckCircle, PackageCheck, Camera, X } from 'lucide-react';
import { ResponsiveImage } from './ResponsiveImage';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const UnboxingGallery: React.FC = () => {
  const { unboxingReviews } = useStore();
  const [selectedPhoto, setSelectedPhoto] = useState<UnboxingReview | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogFocus(Boolean(selectedPhoto), dialogRef, () => setSelectedPhoto(null));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 pb-4 border-b border-[#E3DBCD] gap-4">
        <div>
          <div className="flex items-center space-x-2 mb-1.5">
            <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[#8A6123] flex items-center space-x-1.5">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Real Customer Photos · Verified Purchases</span>
            </span>
          </div>
          <h2 className="font-serif text-3xl sm:text-4xl text-[#0F354D] font-semibold">
            Customer Unboxing &amp; Packaging Gallery
          </h2>
        </div>
        <p className="text-xs text-[#526372] max-w-sm leading-relaxed">
          Authentic photos shared by buyers across Lahore, Karachi, Islamabad, and nationwide upon receiving their vacuum-sealed tins and Shahi chests.
        </p>
      </div>

      {/* Grid of Unboxing Photo Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {unboxingReviews.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedPhoto(item)}
            className="text-left bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between cursor-pointer group"
          >
            <div className="w-full">
              {/* Unboxing Photo Container */}
              <div className="aspect-4/3 relative overflow-hidden bg-[#F1ECE2]">
                <ResponsiveImage
                  src={item.unboxingPhoto || LOCAL_FALLBACK_IMAGES.mixed}
                  fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                  alt={item.productName}
                  width={480}
                  height={358}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {/* Verified Buyer Badge Overlay */}
                <div className="absolute top-3 left-3 bg-[#0F354D]/90 text-white text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center space-x-1 shadow-xs">
                  <CheckCircle className="w-3 h-3 text-[#78C860]" aria-hidden="true" />
                  <span>Verified Buyer</span>
                </div>

                {item.boxStyle && (
                  <div className="absolute bottom-3 right-3 bg-[#15222E]/80 text-[#FAF7F1] text-[10px] font-medium px-2 py-0.5 rounded">
                    {item.boxStyle}
                  </div>
                )}
              </div>

              {/* Review Content */}
              <div className="p-5 space-y-2">
                <div role="img" className="flex text-[#8A6123]" aria-label={`Rated ${item.rating} out of 5`}>
                  {[...Array(item.rating)].map((_, i) => (
                    <Star key={i} aria-hidden="true" className="w-3.5 h-3.5 fill-current" />
                  ))}
                </div>

                <h3 className="font-serif text-base font-bold text-[#15222E] line-clamp-1">
                  {item.productName}
                </h3>

                <p className="text-xs text-[#526372] line-clamp-3 leading-relaxed italic font-serif">
                  &quot;{item.comment}&quot;
                </p>
              </div>
            </div>

            {/* Author Footer */}
            <div className="px-5 py-3.5 border-t border-[#E3DBCD]/60 mt-1 flex items-center justify-between text-xs text-[#526372] w-full">
              <div>
                <span className="font-bold text-[#15222E] block truncate max-w-[140px]">
                  {item.customerName}
                </span>
                <span className="text-[10px] text-[#366C26] font-semibold">{item.city}</span>
              </div>
              <span className="text-[10px] text-[#526372] tabular-nums">{item.date}</span>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Photo Modal */}
      {selectedPhoto && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="unboxing-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPhoto(null);
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-[#E3DBCD] overflow-hidden my-auto flex flex-col md:flex-row">
            <button
              type="button"
              data-autofocus="true"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Close unboxing photo"
              className="absolute top-4 right-4 z-20 p-2 rounded-lg bg-[#0A2536]/80 text-white hover:bg-[#0A2536] transition-all cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Image Left */}
            <div className="w-full md:w-1/2 aspect-square md:aspect-auto bg-[#F1ECE2] relative">
              <ResponsiveImage
                src={selectedPhoto.unboxingPhoto || LOCAL_FALLBACK_IMAGES.mixed}
                fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                alt={selectedPhoto.productName}
                width={800}
                height={597}
                loading="eager"
                sizes="(max-width: 768px) 100vw, 336px"
                className="w-full h-full object-cover"
              />
            </div>

            {/* Details Right */}
            <div className="w-full md:w-1/2 p-6 flex flex-col justify-between space-y-4">
              <div>
                <div className="flex items-center space-x-2 text-[#366C26] text-xs font-bold mb-2">
                  <PackageCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Verified Order Unboxing</span>
                </div>

                <h2
                  id="unboxing-modal-title"
                  className="font-serif text-xl font-bold text-[#15222E] mb-1"
                >
                  {selectedPhoto.productName}
                </h2>

                <div role="img" className="flex text-[#8A6123] mb-3" aria-label={`Rated ${selectedPhoto.rating} out of 5`}>
                  {[...Array(selectedPhoto.rating)].map((_, i) => (
                    <Star key={i} aria-hidden="true" className="w-4 h-4 fill-current" />
                  ))}
                </div>

                <p className="text-xs text-[#526372] leading-relaxed italic font-serif bg-[#FAF7F1] p-4 rounded-xl border border-[#E3DBCD]">
                  &quot;{selectedPhoto.comment}&quot;
                </p>
              </div>

              <div className="pt-4 border-t border-[#E3DBCD] flex items-center justify-between text-xs">
                <div>
                  <span className="font-bold text-[#15222E] block">
                    {selectedPhoto.customerName}
                  </span>
                  <span className="text-[#526372]">{selectedPhoto.city}</span>
                </div>
                <span className="text-[11px] text-[#526372] tabular-nums">{selectedPhoto.date}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
