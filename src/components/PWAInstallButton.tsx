import React, { useState, useRef } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, X } from 'lucide-react';
import { useDialogFocus } from '../hooks/useDialogFocus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useDialogFocus(showIOSGuide, dialogRef, () => setShowIOSGuide(false));

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center space-x-2 bg-[#366C26] hover:bg-[#2B571E] text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer group"
      >
        <Download className="w-3.5 h-3.5 group-hover:translate-y-0.5 transition-transform" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center space-x-2 border border-[#366C26] text-[#366C26] hover:bg-[#366C26]/5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add to Home Screen</span>
        </button>

        {showIOSGuide && (
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-ios-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A2536]/65 backdrop-blur-xs p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#FAF7F1] p-6 shadow-2xl border border-[#E3DBCD] relative">
              <button
                type="button"
                data-autofocus="true"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close installation guide"
                className="absolute top-4 right-4 text-[#526372] hover:text-[#15222E] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="flex flex-col items-center text-center space-y-4 pt-2">
                <div className="w-16 h-16 rounded-2xl bg-white p-2 shadow-sm border border-[#E3DBCD] mb-1">
                  <img
                    src="/pwa-192x192.png"
                    alt="Eirvan Foods"
                    width={64}
                    height={64}
                    decoding="async"
                    className="w-full h-full object-contain rounded-lg"
                  />
                </div>

                <h2
                  id="pwa-ios-title"
                  className="text-lg font-serif font-bold text-[#0F354D]"
                >
                  Install on iPhone / iPad
                </h2>
                <p className="text-sm text-[#526372] leading-relaxed">
                  To install Eirvan Foods as an app for quick access to your pantry harvests:
                </p>

                <div className="w-full space-y-3 text-left">
                  <div className="flex items-start space-x-3 bg-white p-3 rounded-xl border border-[#E3DBCD]">
                    <span className="shrink-0 w-6 h-6 rounded-md bg-[#0F354D] text-white flex items-center justify-center text-xs font-bold">
                      1
                    </span>
                    <p className="text-xs text-[#15222E]">
                      Tap the <strong className="font-bold">Share</strong> button in the bottom Safari toolbar.
                    </p>
                  </div>
                  <div className="flex items-start space-x-3 bg-white p-3 rounded-xl border border-[#E3DBCD]">
                    <span className="shrink-0 w-6 h-6 rounded-md bg-[#0F354D] text-white flex items-center justify-center text-xs font-bold">
                      2
                    </span>
                    <p className="text-xs text-[#15222E]">
                      Scroll down and tap <strong className="font-bold">Add to Home Screen</strong>.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="mt-4 w-full rounded-xl bg-[#0F354D] py-3 text-sm font-bold text-white shadow-sm hover:bg-[#0A2536] transition-all cursor-pointer"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
