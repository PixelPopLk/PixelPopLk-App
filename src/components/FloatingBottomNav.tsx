import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Home,
  Tv,
  Film,
  Sparkles,
  BadgeDollarSign,
  MessageSquarePlus,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export function FloatingBottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  const [requestMenuOpen, setRequestMenuOpen] = useState(false);
  const [freeModalOpen, setFreeModalOpen] = useState(false);

  const [requestTitle, setRequestTitle] = useState("");
  const [requestType, setRequestType] = useState<"movie" | "tv">("movie");
  const [requestNotes, setRequestNotes] = useState("");
  const [requestLoading, setRequestLoading] = useState(false);
  const [requestStatusMsg, setRequestStatusMsg] = useState("");

  const pathname = location.pathname;
  if (pathname === "/manage-admin" || pathname.startsWith("/manage-admin/")) {
    return null;
  }

  const isHome = pathname === "/";
  const isSeries = pathname.startsWith("/tv-series");
  const isMovies = pathname.startsWith("/movies");
  const isSearch = pathname === "/search" || pathname.startsWith("/search/");
  const isRequest = pathname === "/sinhala-subtitle-service" || requestMenuOpen || freeModalOpen;

  const openFreeRequest = () => {
    setRequestMenuOpen(false);
    const lastSubmit = localStorage.getItem("last_request_submit_time");
    const now = Date.now();
    if (lastSubmit && now - parseInt(lastSubmit, 10) < 15000) {
      const remaining = Math.ceil((15000 - (now - parseInt(lastSubmit, 10))) / 1000);
      setRequestStatusMsg(`Error: Please wait ${remaining}s before submitting another request.`);
    } else {
      setRequestStatusMsg("");
    }
    setFreeModalOpen(true);
  };

  const openPaidRequest = () => {
    setRequestMenuOpen(false);
    navigate({ to: "/sinhala-subtitle-service" });
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestTitle.trim()) return;

    const lastSubmit = localStorage.getItem("last_request_submit_time");
    const now = Date.now();
    if (lastSubmit && now - parseInt(lastSubmit, 10) < 15000) {
      setRequestStatusMsg("Error: Please wait 15 seconds before submitting another request.");
      return;
    }

    setRequestLoading(true);
    setRequestStatusMsg("");

    const { error } = await supabase.from("subtitle_requests").insert({
      title: requestTitle.trim(),
      type: requestType,
      notes: requestNotes.trim() || null,
    });

    setRequestLoading(false);
    if (error) {
      setRequestStatusMsg(`Error: ${error.message}`);
    } else {
      setRequestStatusMsg("Request submitted successfully! Thank you ❤");
      setRequestTitle("");
      setRequestNotes("");
      localStorage.setItem("last_request_submit_time", String(now));
      setTimeout(() => {
        setFreeModalOpen(false);
        setRequestStatusMsg("");
      }, 2000);
    }
  };

  return (
    <>
      {/* Floating Bottom Navigation Pill */}
      <nav
        aria-label="Floating Bottom Navigation"
        data-no-ad="true"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md"
      >
        <div className="grid grid-cols-5 items-center gap-0.5 sm:gap-1 rounded-full border border-border/80 bg-background/95 p-1.5 shadow-2xl backdrop-blur-md ring-1 ring-white/10">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[9px] sm:text-[10px] font-bold tracking-wide transition ${
              isHome
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <Home className="h-4 w-4" />
            <span>HOME</span>
          </Link>

          <Link
            to="/tv-series"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[9px] sm:text-[10px] font-bold tracking-wide transition ${
              isSeries
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <Tv className="h-4 w-4" />
            <span>SERIES</span>
          </Link>

          <Link
            to="/movies"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[9px] sm:text-[10px] font-bold tracking-wide transition ${
              isMovies
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <Film className="h-4 w-4" />
            <span>MOVIES</span>
          </Link>

          <Link
            to="/search"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[9px] sm:text-[10px] font-bold tracking-wide transition ${
              isSearch
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <Search className="h-4 w-4" />
            <span>SEARCH</span>
          </Link>

          <button
            type="button"
            onClick={() => setRequestMenuOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-[9px] sm:text-[10px] font-bold tracking-wide transition cursor-pointer ${
              isRequest
                ? "bg-gradient-primary text-primary-foreground shadow-glow"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            <span>REQUEST</span>
          </button>
        </div>
      </nav>

      {/* Request Options Chooser (Free Request vs Paid Request) */}
      {requestMenuOpen && (
        <div
          data-no-ad="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 backdrop-blur-md p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setRequestMenuOpen(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setRequestMenuOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                <Sparkles className="h-3.5 w-3.5" /> Subtitle Request
              </span>
              <h2 className="mt-1 text-xl font-extrabold tracking-tight">
                Choose Request Type
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Select how you would like to request a Sinhala subtitle.
              </p>
            </div>

            <div className="grid gap-3 pt-1">
              <button
                type="button"
                onClick={openFreeRequest}
                className="group flex items-center gap-4 rounded-2xl border border-border bg-muted/40 p-4 text-left hover:border-primary/50 hover:bg-muted/70 transition cursor-pointer"
              >
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                  <MessageSquarePlus className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition">
                    Free Request
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Submit a movie or TV series to our community queue for free.
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition shrink-0" />
              </button>

              <button
                type="button"
                onClick={openPaidRequest}
                className="group flex items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-left hover:border-primary hover:bg-primary/10 transition cursor-pointer"
              >
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-primary text-primary-foreground shadow-glow">
                  <BadgeDollarSign className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition">
                    Paid Request (Priority)
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Custom fast Sinhala translation (.srt / .ass) made on order.
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-primary transition shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Normal Free Request Modal */}
      {freeModalOpen && (
        <div
          data-no-ad="true"
          className="fixed inset-0 bg-background/80 backdrop-blur-md z-50 flex items-center justify-center p-4"
        >
          <div className="bg-card border border-border p-6 sm:p-8 rounded-3xl max-w-md w-full shadow-2xl relative">
            <button
              type="button"
              onClick={() => {
                setFreeModalOpen(false);
                setRequestTitle("");
                setRequestNotes("");
                setRequestStatusMsg("");
              }}
              aria-label="Close dialog"
              className="absolute top-4 right-4 min-w-11 min-h-11 text-muted-foreground hover:text-foreground transition cursor-pointer grid place-items-center"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold tracking-tight">Free Subtitle Request</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Tell us what subtitle you need, and we'll work on it when available.
            </p>

            <form onSubmit={handleRequestSubmit} className="mt-5 space-y-4 text-left">
              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Movie / Series Title *
                </span>
                <input
                  type="text"
                  required
                  value={requestTitle}
                  onChange={(e) => setRequestTitle(e.target.value)}
                  placeholder="e.g. Inception (2010)"
                  className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm transition-colors"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">Type</span>
                <select
                  value={requestType}
                  onChange={(e) => setRequestType(e.target.value as "movie" | "tv")}
                  className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm cursor-pointer"
                >
                  <option value="movie" className="bg-background text-foreground">
                    Movie
                  </option>
                  <option value="tv" className="bg-background text-foreground">
                    TV Series
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold uppercase text-muted-foreground">
                  Additional Notes (Optional)
                </span>
                <textarea
                  value={requestNotes}
                  onChange={(e) => setRequestNotes(e.target.value)}
                  placeholder="e.g. IMDb Link, specific season/episode..."
                  rows={3}
                  className="mt-2 w-full px-4 py-2.5 rounded-xl bg-muted/60 border border-border focus:border-primary focus:outline-none text-sm resize-none"
                />
              </label>

              {requestStatusMsg && (
                <p
                  className={`text-xs flex items-center gap-1.5 ${
                    requestStatusMsg.includes("Error") ? "text-destructive" : "text-primary"
                  }`}
                >
                  {requestStatusMsg.includes("Error") ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {requestStatusMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={requestLoading}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-gradient-primary text-primary-foreground font-bold text-sm shadow-glow hover:opacity-95 transition cursor-pointer disabled:opacity-60"
              >
                {requestLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Submitting...
                  </>
                ) : (
                  "Submit Free Request"
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
