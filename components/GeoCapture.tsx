"use client";

import { useEffect, useRef, useState } from "react";

export type Capture = { photo_b64: string; preview: string; gps: { lat: number; lng: number; acc: number } | null };

const MAX_W = 1280;

function getFix(): Promise<{ lat: number; lng: number; acc: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

/** Burns the evidence strip (GPS, IST time, branch, BD) onto the bottom of the image. */
function watermark(ctx: CanvasRenderingContext2D, w: number, h: number, lines: string[]) {
  const size = Math.max(12, Math.round(w / 60));
  const strip = size * 1.45 * lines.length + size;
  ctx.fillStyle = "rgba(0,0,0,0.72)";
  ctx.fillRect(0, h - strip, w, strip);
  ctx.fillStyle = "#f2f5fa";
  ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`;
  lines.forEach((l, i) => ctx.fillText(l, size * 0.7, h - strip + size * 1.3 + i * size * 1.45));
}

function toJpeg(src: CanvasImageSource, sw: number, sh: number, lines: string[]): string {
  const scale = Math.min(1, MAX_W / sw);
  const w = Math.round(sw * scale), h = Math.round(sh * scale);
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d")!;
  ctx.drawImage(src, 0, 0, w, h);
  watermark(ctx, w, h, lines);
  return cv.toDataURL("image/jpeg", 0.82);
}

const stamp = () => new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) + " IST";

/** Physical meeting: live camera + GPS only (no gallery uploads, so the photo
 *  is taken now, at the branch). Online meeting: a screenshot of the call. */
export function GeoCapture({ mode, branchText, bdName, value, onChange }: {
  mode: "physical" | "online"; branchText: string; bdName: string; value: Capture | null; onChange: (c: Capture | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [camOn, setCamOn] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState<string | null>(null);

  const stop = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCamOn(false); };
  useEffect(() => stop, []);
  useEffect(() => { stop(); onChange(null); setError(null); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const startCamera = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCamOn(true);
      requestAnimationFrame(() => { if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play(); } });
    } catch {
      setError("Camera blocked. Allow camera access for this site and try again.");
    }
  };

  const snap = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setBusy("Getting your location…"); setError(null);
    const fix = await getFix();
    if (!fix) { setBusy(""); setError("Couldn't get your location. Turn on location for this site and try again."); return; }
    const lines = [`GPS ${fix.lat.toFixed(5)}, ${fix.lng.toFixed(5)} ±${Math.round(fix.acc)}m`, stamp(), branchText, `BD: ${bdName}`];
    const data = toJpeg(v, v.videoWidth, v.videoHeight, lines);
    stop(); setBusy("");
    onChange({ photo_b64: data, preview: data, gps: fix });
  };

  const pickScreenshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) { setError("Pick an image (a screenshot of the call)."); return; }
    setBusy("Preparing…"); setError(null);
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const data = toJpeg(img, img.naturalWidth, img.naturalHeight, ["Online meeting · screenshot", stamp(), branchText, `BD: ${bdName}`]);
      URL.revokeObjectURL(url); setBusy("");
      onChange({ photo_b64: data, preview: data, gps: null });
    };
    img.onerror = () => { setBusy(""); setError("That image couldn't be read."); };
    img.src = url;
  };

  return (
    <div className="card" style={{ background: "#f7f9fd", marginTop: 12 }}>
      <div className="panel-title">{mode === "physical" ? "Proof: photo at the branch" : "Proof: screenshot of the call"}</div>
      {value ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- local data URL preview */}
          <img src={value.preview} alt="Proof" style={{ width: "100%", maxWidth: 520, borderRadius: 8, display: "block" }} />
          {value.gps && <p className="muted">Location captured (±{Math.round(value.gps.acc)} m). It's checked against the branch when you save.</p>}
          <div className="actions"><button type="button" className="btn secondary" onClick={() => onChange(null)}>Retake</button></div>
        </>
      ) : mode === "physical" ? (
        <>
          {camOn && <video ref={videoRef} playsInline muted style={{ width: "100%", maxWidth: 520, borderRadius: 8, background: "#000", display: "block" }} />}
          <p className="muted">Take the photo now, at the branch. Location must be on. The photo is stamped with GPS, time, branch and your name.</p>
          <div className="actions">
            {!camOn && <button type="button" className="btn" onClick={startCamera}>Open camera</button>}
            {camOn && <button type="button" className="btn" onClick={snap} disabled={!!busy}>{busy || "Take photo"}</button>}
            {camOn && <button type="button" className="btn secondary" onClick={stop}>Cancel</button>}
          </div>
        </>
      ) : (
        <>
          <p className="muted">Upload a screenshot of the video call with the branch manager.</p>
          <input type="file" accept="image/*" onChange={pickScreenshot} />
          {busy && <p className="muted">{busy}</p>}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
