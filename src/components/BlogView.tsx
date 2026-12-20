import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { BlogPost } from '../types';
import { LOCAL_FALLBACK_IMAGES } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import { useDialogFocus } from '../hooks/useDialogFocus';
import {
  Calendar,
  Clock,
  ArrowRight,
  X,
  Share2,
  Check,
  Feather,
} from 'lucide-react';

export const BlogView: React.FC = () => {
  const { blogs } = useStore();
  const [activeArticle, setActiveArticle] = useState<BlogPost | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useDialogFocus(Boolean(activeArticle), modalRef, () => setActiveArticle(null));

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href).catch(() => {});
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-14">
        <div className="inline-flex items-center space-x-2 text-[11px] tracking-[0.22em] uppercase font-semibold text-[#8A6123] mb-3">
          <Feather className="w-3.5 h-3.5" aria-hidden="true" />
          <span>The Mediterranean Pantry Journal</span>
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl text-[#0F354D] leading-tight font-semibold">
          Botanical Lore, Nutritional Science &amp; Pantry Rituals
        </h1>
        <p className="text-sm text-[#526372] mt-4 leading-relaxed">
          Field notes on traditional formulations, cold stone-grinding practices, and seasonal harvests from the high orchards of northern Pakistan.
        </p>
      </div>

      {/* Blog Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
        {blogs.map((post) => (
          <article
            key={post.id}
            className="group bg-white rounded-2xl border border-[#E3DBCD] overflow-hidden hover:border-[#0F354D]/45 hover:shadow-md transition-all duration-300 flex flex-col"
          >
            <button
              type="button"
              onClick={() => setActiveArticle(post)}
              className="text-left flex flex-col flex-1 cursor-pointer"
            >
              <div className="aspect-16/10 w-full overflow-hidden bg-[#F1ECE2] relative">
                <ResponsiveImage
                  src={post.imageUrl || LOCAL_FALLBACK_IMAGES.story}
                  fallbackSrc={LOCAL_FALLBACK_IMAGES.story}
                  alt={post.title}
                  width={640}
                  height={478}
                  sizes="(max-width: 768px) 100vw, 33vw"
                  pictureClassName="w-full h-full block"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <span className="absolute top-3 left-3 bg-[#0F354D] text-[#FAF7F1] text-[10px] uppercase font-semibold tracking-wider px-2.5 py-1 rounded-md">
                  {post.category}
                </span>
              </div>

              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between w-full">
                <div>
                  <div className="flex items-center space-x-3 text-[11px] text-[#526372] mb-3 tabular-nums">
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3 h-3 text-[#8A6123]" aria-hidden="true" />
                      <span>{post.date}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-[#8A6123]" aria-hidden="true" />
                      <span>{post.readTime}</span>
                    </span>
                  </div>

                  <h2 className="font-serif text-xl font-bold text-[#15222E] group-hover:text-[#0F354D] transition-colors leading-snug mb-3">
                    {post.title}
                  </h2>

                  <p className="text-xs text-[#526372] line-clamp-3 leading-relaxed mb-6">
                    {post.excerpt}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#E3DBCD]/80 flex items-center justify-between text-xs w-full">
                  <span className="text-[11px] text-[#526372]">By {post.author}</span>
                  <span className="inline-flex items-center space-x-1.5 text-[#0F354D] font-semibold group-hover:text-[#8A6123] transition-colors">
                    <span>Read Article</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" aria-hidden="true" />
                  </span>
                </div>
              </div>
            </button>
          </article>
        ))}
      </div>

      {/* Reader Modal */}
      {activeArticle && (
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="blog-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveArticle(null);
          }}
          className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/65 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6"
        >
          <div className="relative w-full max-w-3xl bg-white rounded-2xl border border-[#E3DBCD] shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#FAF7F1] border-b border-[#E3DBCD] flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-widest text-[#8A6123]">
                {activeArticle.category}
              </span>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleShare}
                  className="p-2 rounded-lg border border-[#E3DBCD] hover:bg-white text-[#15222E] transition-colors cursor-pointer"
                  aria-label="Copy article link"
                  title="Copy article link"
                >
                  {copiedLink ? (
                    <Check className="w-4 h-4 text-[#366C26]" aria-hidden="true" />
                  ) : (
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  data-autofocus="true"
                  onClick={() => setActiveArticle(null)}
                  className="p-2 rounded-lg border border-[#E3DBCD] hover:bg-white text-[#15222E] transition-colors cursor-pointer"
                  aria-label="Close article"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="overflow-y-auto flex-1 p-6 sm:p-10 space-y-6">
              <div className="aspect-16/9 overflow-hidden rounded-xl bg-[#F1ECE2] border border-[#E3DBCD]">
                <ResponsiveImage
                  src={activeArticle.imageUrl || LOCAL_FALLBACK_IMAGES.story}
                  fallbackSrc={LOCAL_FALLBACK_IMAGES.story}
                  alt={activeArticle.title}
                  width={800}
                  height={597}
                  loading="eager"
                  sizes="(max-width: 768px) 100vw, 688px"
                  pictureClassName="w-full h-full block"
                  className="w-full h-full object-cover"
                />
              </div>

              <div>
                <h2
                  id="blog-modal-title"
                  className="font-serif text-2xl sm:text-4xl font-bold text-[#0F354D] leading-tight"
                >
                  {activeArticle.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#526372] mt-3 tabular-nums">
                  <span>Author: {activeArticle.author}</span>
                  <span>•</span>
                  <span>{activeArticle.date}</span>
                  <span>•</span>
                  <span>{activeArticle.readTime}</span>
                </div>
              </div>

              <div className="text-sm text-[#15222E]/90 leading-relaxed whitespace-pre-line space-y-4 border-t border-[#E3DBCD] pt-6">
                {activeArticle.content}
              </div>

              <div className="pt-4 border-t border-[#E3DBCD] flex flex-wrap gap-2">
                {activeArticle.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-medium px-3 py-1 rounded-md bg-[#FAF7F1] text-[#526372] border border-[#E3DBCD]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
