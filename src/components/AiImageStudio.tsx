import React, { useState, useRef } from 'react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../services/apiClient';
import { LOCAL_FALLBACK_IMAGES, handleImageError } from '../utils/imageFallback';
import { ResponsiveImage } from './ResponsiveImage';
import { useDialogFocus } from '../hooks/useDialogFocus';
import {
  X,
  Sparkles,
  Download,
  Layers,
  Wand2,
  AlertCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

export const AiImageStudio: React.FC = () => {
  const { isAiStudioOpen, setIsAiStudioOpen, isAdminUser, signInWithGoogle } = useStore();

  const [prompt, setPrompt] = useState(
    'Artisanal handcrafted olive wood dry fruit tray, overflowing with sun-cured Kashmiri Mamra almonds, jumbo cashews, green pistachios, and fresh Ajwa dates, bathed in warm Mediterranean morning sunlight'
  );
  const [imageSize, setImageSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:3' | '16:9'>('1:1');
  const [loading, setLoading] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogFocus(isAiStudioOpen, dialogRef, () => setIsAiStudioOpen(false));

  if (!isAiStudioOpen) return null;

  const samplePrompts = [
    'Artisanal handcrafted olive wood dry fruit tray, overflowing with sun-cured Kashmiri Mamra almonds, jumbo cashews, and Ajwa dates dressed in linen cloth',
    'Deep olive green six-compartment keepsake box with brass hardware, filled with roasted Balochistan chilgoza, snow-white walnuts, and golden raisins',
    'Modern gourmet pantry amber glass canisters with stone-ground Shahi Panjiri powder and blanched almond flour in warm natural raking sunlight',
    'Festive Eid dry fruit banquet table on antique engraved brass tray with ceramic tea vessels and sliced fresh dates',
  ];

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!prompt.trim()) return;
    if (!isAdminUser) {
      setErrorMsg('Administrator sign-in is required to generate AI images.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const data = await apiRequest<{ imageUrl: string }>('/api/ai/generate-image', {
        method: 'POST',
        requireAuth: true,
        body: {
          prompt,
          imageSize,
          aspectRatio,
        },
      });

      setGeneratedImage(data.imageUrl);
    } catch (err: unknown) {
      console.error(err);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Image generation failed. Please try again or adjust your prompt.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (!generatedImage) return;
    const a = document.createElement('a');
    a.href = generatedImage;
    a.download = `eirvan_pantry_visualizer_${imageSize.toLowerCase()}_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-studio-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsAiStudioOpen(false);
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0A2536]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 md:p-6"
    >
      <div className="relative w-full max-w-4xl bg-white border border-[#E3DBCD] rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0F354D] text-[#FAF7F1] flex items-center justify-between border-b border-[#0A2536]">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-lg bg-white/10 border border-white/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="ai-studio-title"
                className="font-serif text-lg font-bold tracking-wide text-white"
              >
                Eirvan Studio Visualizer
              </h2>
              <p className="text-xs text-[#FAF7F1]/85">
                Botanical rendering &amp; hamper styling in 1K, 2K, or 4K resolution
              </p>
            </div>
          </div>
          <button
            type="button"
            data-autofocus="true"
            onClick={() => setIsAiStudioOpen(false)}
            className="p-1.5 hover:bg-white/10 text-white/80 hover:text-white transition-colors cursor-pointer rounded-lg"
            aria-label="Close Studio Visualizer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="overflow-y-auto flex-1 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-8 bg-white">
          {/* Controls Form */}
          <div className="space-y-5">
            <div>
              <label
                htmlFor="studio-prompt-input"
                className="text-xs font-bold uppercase tracking-wider text-[#526372] block mb-1.5"
              >
                Visual Concept Prompt:
              </label>
              <textarea
                id="studio-prompt-input"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe your desired botanical arrangement, wooden keepsake hamper, lighting..."
                className="w-full text-xs p-3.5 border border-[#E3DBCD] rounded-xl bg-[#FAF7F1] text-[#15222E] focus:border-[#0F354D] leading-relaxed"
              />
            </div>

            {/* Quick Inspiration Presets */}
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#526372] block mb-2">
                Curated Concept Presets:
              </span>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {samplePrompts.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPrompt(p)}
                    className="w-full text-left text-[11px] p-2.5 bg-[#FAF7F1] hover:bg-[#F1ECE2] rounded-xl text-[#15222E] transition-colors line-clamp-2 cursor-pointer border border-[#E3DBCD]"
                  >
                    &quot;{p}&quot;
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution Selector */}
            <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-serif text-[#0F354D] flex items-center space-x-1.5 font-bold">
                  <Layers className="w-3.5 h-3.5 text-[#8A6123]" aria-hidden="true" />
                  <span>Output Resolution:</span>
                </span>
                <span className="text-[10px] text-[#526372]">Gemini 2.5 Flash Image</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['1K', '2K', '4K'] as const).map((size) => {
                  const isSel = imageSize === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setImageSize(size)}
                      className={`py-2 px-3 border rounded-xl text-center transition-all cursor-pointer ${
                        isSel
                          ? 'border-[#0F354D] bg-[#0F354D] text-white shadow-xs'
                          : 'border-[#E3DBCD] bg-white text-[#15222E] hover:border-[#0F354D]'
                      }`}
                    >
                      <div className="text-sm font-bold">{size}</div>
                      <div
                        className={`text-[10px] tabular-nums ${
                          isSel ? 'text-[#FAF7F1]/80' : 'text-[#526372]'
                        }`}
                      >
                        {size === '1K' ? '1024 px' : size === '2K' ? '2048 px' : '4096 px'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Aspect Ratio */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#526372] block mb-1.5">
                Aspect Ratio:
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['1:1', '4:3', '16:9'] as const).map((ratio) => {
                  const isSel = aspectRatio === ratio;
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setAspectRatio(ratio)}
                      className={`py-2 px-3 border rounded-xl text-xs text-center transition-all cursor-pointer ${
                        isSel
                          ? 'border-[#0F354D] bg-[#0F354D] text-white shadow-xs font-bold'
                          : 'border-[#E3DBCD] bg-white text-[#15222E] hover:border-[#0F354D]'
                      }`}
                    >
                      {ratio === '1:1'
                        ? 'Square (1:1)'
                        : ratio === '4:3'
                        ? 'Classic (4:3)'
                        : 'Wide (16:9)'}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submit button / Admin Guard */}
            {!isAdminUser ? (
              <div className="p-4 bg-[#FAF7F1] border border-[#E3DBCD] rounded-xl space-y-3 text-xs text-[#15222E]">
                <div className="flex items-start space-x-2">
                  <ShieldCheck className="w-4 h-4 text-[#0F354D] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[#0F354D]">Staff Administrator Required</p>
                    <p className="text-[11px] text-[#526372] mt-0.5 leading-relaxed">
                      Custom AI rendering is restricted to verified store administrators. You may preview or download curated studio scenes on the right at any time.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="w-full py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Admin Sign-In with Google
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={loading || !prompt.trim()}
                onClick={() => handleGenerate()}
                className="w-full py-3.5 bg-[#0F354D] hover:bg-[#0A2536] text-white rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center space-x-2 transition-all cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#78C860]" aria-hidden="true" />
                    <span>Synthesizing {imageSize} Dry Fruit Asset...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-4 h-4 text-[#D9AA62]" aria-hidden="true" />
                    <span>Generate {imageSize} Visual</span>
                  </>
                )}
              </button>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3 bg-amber-50 border border-amber-300 text-amber-900 rounded-xl text-xs space-y-1.5"
              >
                <div className="flex items-start space-x-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span className="leading-snug">{errorMsg}</span>
                </div>
                <p className="text-[11px] text-amber-800">
                  Studio fallback active: select any curated studio photography preset on the right to preview or download immediately.
                </p>
              </div>
            )}
          </div>

          {/* Image Result Display */}
          <div className="flex flex-col items-center justify-center bg-[#FAF7F1] border border-[#E3DBCD] rounded-2xl p-5 relative overflow-hidden min-h-[340px]">
            {loading ? (
              <div className="text-center p-6 space-y-3">
                <div className="w-12 h-12 border-2 border-[#0F354D] border-t-[#366C26] rounded-full animate-spin mx-auto" />
                <h3 className="font-serif text-lg text-[#0F354D] font-bold">
                  Rendering {imageSize} Botanical Composition
                </h3>
                <p className="text-xs text-[#526372] max-w-xs leading-relaxed">
                  Synthesizing natural textures, warm wood grain, and Mediterranean light...
                </p>
              </div>
            ) : generatedImage ? (
              <div className="w-full h-full flex flex-col items-center justify-between space-y-3">
                <div className="w-full flex-1 overflow-hidden bg-white border border-[#E3DBCD] rounded-xl relative">
                  <img
                    src={generatedImage}
                    alt="Generated dry fruits hamper"
                    onError={(e) => handleImageError(e, LOCAL_FALLBACK_IMAGES.mixed)}
                    className="w-full h-full object-contain max-h-[380px]"
                  />
                  <div className="absolute top-2 right-2 bg-[#0F354D]/90 text-white text-[10px] px-2 py-0.5 rounded">
                    {imageSize} • {aspectRatio}
                  </div>
                </div>

                <div className="w-full flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex-1 py-2.5 bg-[#0F354D] hover:bg-[#0A2536] text-white rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-[#78C860]" aria-hidden="true" />
                    <span>Download {imageSize} File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerate()}
                    className="p-2.5 bg-white border border-[#E3DBCD] rounded-xl hover:bg-[#F1ECE2] text-[#0F354D] transition-colors cursor-pointer"
                    aria-label="Regenerate visual"
                    title="Regenerate"
                  >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="w-full text-center space-y-4">
                <div className="p-4 bg-white rounded-xl border border-[#E3DBCD] space-y-2">
                  <Sparkles className="w-8 h-8 mx-auto text-[#8A6123]" aria-hidden="true" />
                  <p className="text-xs font-bold uppercase tracking-wider text-[#0F354D]">
                    Eirvan Studio Presets
                  </p>
                  <p className="text-[11px] max-w-xs mx-auto leading-relaxed text-[#526372]">
                    Select a studio scene below or generate custom compositions using Gemini AI.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-left">
                  <button
                    type="button"
                    onClick={() => setGeneratedImage(LOCAL_FALLBACK_IMAGES['gift-boxes'])}
                    className="p-2 bg-white rounded-xl border border-[#E3DBCD] hover:border-[#0F354D] cursor-pointer transition-colors group text-left"
                  >
                    <div className="aspect-4/3 rounded-lg overflow-hidden mb-1.5 bg-[#F1ECE2]">
                      <ResponsiveImage
                        src={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                        fallbackSrc={LOCAL_FALLBACK_IMAGES['gift-boxes']}
                        alt="Artisan Olive Gift Chest"
                        width={480}
                        height={358}
                        sizes="(max-width: 768px) 45vw, 200px"
                        pictureClassName="w-full h-full block"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#0F354D] block truncate">
                      Olive Keepsake Chest
                    </span>
                    <span className="text-[10px] text-[#366C26] font-medium">Studio Capture</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGeneratedImage(LOCAL_FALLBACK_IMAGES.mixed)}
                    className="p-2 bg-white rounded-xl border border-[#E3DBCD] hover:border-[#0F354D] cursor-pointer transition-colors group text-left"
                  >
                    <div className="aspect-4/3 rounded-lg overflow-hidden mb-1.5 bg-[#F1ECE2]">
                      <ResponsiveImage
                        src={LOCAL_FALLBACK_IMAGES.mixed}
                        fallbackSrc={LOCAL_FALLBACK_IMAGES.mixed}
                        alt="Mediterranean Pantry Table"
                        width={480}
                        height={358}
                        sizes="(max-width: 768px) 45vw, 200px"
                        pictureClassName="w-full h-full block"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#0F354D] block truncate">
                      Mediterranean Table
                    </span>
                    <span className="text-[10px] text-[#366C26] font-medium">Studio Capture</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
