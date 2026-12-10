import { ImageResponse } from "next/og";

export const alt = "Mixlat — Iraq's Entrepreneurship & Innovation Ecosystem";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Share card in the site's style: cream ground, ink wordmark, orange dot and circle.
 * English on both locales: the image renderer (Satori) cannot apply Arabic letter-joining
 * (GSUB lookup type 5), so Arabic text would render as disconnected letters. See README deviation 7.
 */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#f4f2e7", position: "relative" }}>
        <div style={{ position: "absolute", right: -120, top: -80, width: 460, height: 460, borderRadius: 9999, background: "#ff5a1f", display: "flex" }} />
        <div style={{ position: "absolute", right: 360, bottom: 70, width: 90, height: 90, borderRadius: 9999, background: "#f7b596", display: "flex" }} />
        <div style={{ display: "flex", alignItems: "baseline", fontSize: 190, fontWeight: 700, letterSpacing: -8, color: "#131313", lineHeight: 1 }}>
          <span>Mixlat</span>
          <span style={{ color: "#ff5a1f", marginLeft: -16 }}>.</span>
        </div>
        <div style={{ display: "flex", marginTop: 28, fontSize: 44, color: "#131313" }}>Iraq’s Entrepreneurship &amp; Innovation Ecosystem</div>
        <div style={{ display: "flex", marginTop: 12, fontSize: 32, color: "#474744" }}>Ideas Meet Opportunity.</div>
      </div>
    ),
    size,
  );
}
