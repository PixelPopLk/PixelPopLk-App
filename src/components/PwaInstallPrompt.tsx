import { useState, useEffect } from "react";
import { Download, X, Smartphone, Sparkles } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const dismissedAt = localStorage.getItem("pwa_prompt_dismissed");
    if (dismissedAt) {
      const diff = Date.now() - parseInt(dismissedAt, 10);
      if (diff < 7 * 24 * 60 * 60 * 1000) return;
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setIsVisible(true), 4000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setIsVisible(false);
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem("pwa_prompt_dismissed", String(Date.now()));
  };

  if (!isVisible || !deferredPrompt) return null;

  return (
    <div
      data-no-ad="true"
      className="fixed bottom-4 left-4 right-4 z-50 animate-in fade-in slide-in-from-bottom-5 duration-500 sm:left-auto sm:right-6 sm:max-w-md"
    >
      <div className="relative flex items-center gap-3.5 overflow-hidden rounded-2xl border border-primary/40 bg-card/95 p-4 shadow-2xl shadow-primary/20 backdrop-blur-xl">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-red-500 via-amber-500 to-primary" />
        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <span>Install PixelPopLK App</span>
            <Sparkles className="h-3 w-3 text-amber-400" />
          </div>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            Add to home screen for faster subtitle access!
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            onClick={handleInstallClick}
            className="flex cursor-pointer items-center gap-1 rounded-full bg-gradient-primary px-3.5 py-1.5 text-xs font-bold text-primary-foreground shadow-glow transition hover:opacity-95"
          >
            <Download className="h-3 w-3" />
            Install
          </button>
          <button
            onClick={handleDismiss}
            aria-label="Close"
            className="cursor-pointer rounded-lg p-1 text-muted-foreground transition hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
