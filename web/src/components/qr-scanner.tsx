"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff } from "lucide-react";

type Labels = { start: string; stop: string; hint: string; unsupported: string; denied: string };
type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
const KEY = "mixlat-scan-on";

/**
 * Camera check-in for door staff. Uses the browser's BarcodeDetector where it exists (Android Chrome)
 * and falls back to jsQR (iPhone Safari, desktop). A recognised ticket fills the code field and
 * submits the surrounding form; scanning resumes after the page reloads with the result.
 */
export function QrScanner({ labels }: { labels: Labels }) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const [state, setState] = useState<"idle" | "on" | "denied" | "unsupported">("idle");

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setState("unsupported");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
    } catch {
      sessionStorage.removeItem(KEY);
      return setState("denied");
    }
    const v = video.current;
    if (!v) return stream.getTracks().forEach((t) => t.stop());
    v.srcObject = stream;
    await v.play().catch(() => {});
    sessionStorage.setItem(KEY, "1");
    setState("on");

    let detect: () => Promise<string | null>;
    const Native = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (Native) {
      const d = new Native({ formats: ["qr_code"] });
      detect = async () => (await d.detect(v))[0]?.rawValue ?? null;
    } else {
      const jsQR = (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      detect = async () => {
        const w = v.videoWidth, h = v.videoHeight;
        if (!w || !ctx) return null;
        canvas.width = w;
        canvas.height = h;
        ctx.drawImage(v, 0, 0, w, h);
        return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" })?.data ?? null;
      };
    }

    let stopped = false, raf = 0, last = 0;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream.getTracks().forEach((t) => t.stop());
    };
    stopRef.current = stop;
    const loop = async (now: number) => {
      if (stopped) return;
      if (now - last > 150) { // ~6 scans a second is plenty and spares phone batteries
        last = now;
        const raw = await detect().catch(() => null);
        const m = raw?.match(/^MIXLAT-TICKET:([A-F0-9]{6,32})$/i);
        const form = wrap.current?.closest("form");
        const input = form?.querySelector<HTMLInputElement>('input[name="code"]');
        if (m && form && input) {
          input.value = m[1].toUpperCase();
          stop();
          navigator.vibrate?.(80);
          form.requestSubmit();
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  useEffect(() => {
    // Keep scanning between tickets: restart automatically if staff had the camera on.
    const id = sessionStorage.getItem(KEY) ? window.setTimeout(() => void start(), 0) : 0;
    return () => {
      window.clearTimeout(id);
      stopRef.current();
    };
  }, []);

  const off = () => {
    stopRef.current();
    sessionStorage.removeItem(KEY);
    setState("idle");
  };

  return (
    <div ref={wrap} className="flex flex-col gap-sm">
      <div className={state === "on" ? "relative overflow-hidden rounded-lg bg-deep-teal" : "hidden"}>
        <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" />
        <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-lg border-2 border-cream/80" />
      </div>
      {state === "on" && <p className="text-label-md text-on-surface-muted" role="status">{labels.hint}</p>}
      {state === "unsupported" && <p className="text-label-md text-error" role="status">{labels.unsupported}</p>}
      {state === "denied" && <p className="text-label-md text-error" role="status">{labels.denied}</p>}
      <button type="button" onClick={state === "on" ? off : () => void start()} className="btn-ghost self-start">
        {state === "on" ? <CameraOff className="size-4" aria-hidden /> : <Camera className="size-4" aria-hidden />}
        {state === "on" ? labels.stop : labels.start}
      </button>
    </div>
  );
}
