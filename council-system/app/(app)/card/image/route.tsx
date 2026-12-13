import { ImageResponse } from "next/og";
import { redirect } from "next/navigation";
import { loadCard } from "@/lib/card";
import { brandPalette, mix } from "@/lib/brand";

// "Save card image": the same card as /card as a PNG, so it opens from the phone's gallery without signal.
export async function GET() {
  const { org, card } = await loadCard();
  if (!card) redirect("/card");
  const p = brandPalette(org.brand_color);
  const qr = `data:image/svg+xml;base64,${Buffer.from(card.qr).toString("base64")}`;

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", padding: 48, background: "#eef0f4" }}>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", borderRadius: 48, overflow: "hidden", background: "#fff", color: "#111318" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              padding: "40px 48px",
              color: p.ink,
              backgroundImage: `linear-gradient(135deg, ${mix(p.brand, "#ffffff", 0.22)}, ${p.brand} 58%, ${p.deep})`,
            }}
          >
            <div style={{ fontSize: 24, letterSpacing: 3, opacity: 0.8 }}>{`MEMBER CARD · ${org.short_name}`.toUpperCase()}</div>
            <div style={{ fontSize: 40, lineHeight: 1.2, marginTop: 8 }}>{org.name}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, padding: "40px 48px 48px", textAlign: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={qr} width={600} height={600} />
            <div style={{ fontSize: 52, marginTop: 28 }}>{card.full_name}</div>
            <div style={{ fontSize: 30, color: "#5b6070", marginTop: 6 }}>{card.details}</div>
            {card.position && (
              <div style={{ fontSize: 26, marginTop: 16, padding: "8px 24px", borderRadius: 999, background: p.soft, color: p.strong }}>{card.position}</div>
            )}
            <div style={{ fontSize: 36, letterSpacing: 2, marginTop: 20 }}>{card.id_number}</div>
          </div>
        </div>
      </div>
    ),
    {
      width: 900,
      height: 1280,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="member-card-${card.id_number.replace(/[^\w-]/g, "")}.png"`,
      },
    },
  );
}
