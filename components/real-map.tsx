"use client";

export function RealMap({
  location,
  height = 400,
  zoom = 12,
}: {
  location: string;
  height?: number | string;
  zoom?: number;
}) {
  const q = encodeURIComponent(location);
  const src = `https://maps.google.com/maps?q=${q}&z=${zoom}&ie=UTF8&iwloc=&output=embed`;
  const h = typeof height === "number" ? `${height}px` : height;
  return (
    <div
      style={{
        width: "100%",
        height: h,
        borderRadius: 16,
        overflow: "hidden",
        background: "#0a0a0a",
        border: "1px solid #2f3336",
      }}
    >
      <iframe
        title={`Map of ${location}`}
        src={src}
        style={{ width: "100%", height: "100%", border: 0 }}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
}
