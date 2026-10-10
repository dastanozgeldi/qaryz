import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "qaryz: who owes whom in your friend group";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const [unbounded, onest] = await Promise.all([
  readFile(join(process.cwd(), "assets/Unbounded-Bold.ttf")),
  readFile(join(process.cwd(), "assets/Onest-Medium.ttf")),
]);

const PAPER = "#f6f8fb";
const GRID = "rgba(37, 71, 196, 0.08)";
const MARGIN = "rgba(224, 71, 76, 0.55)";
const INK = "#1b2235";
const BLUE = "#2547c4";
const RED = "#d9363e";
const MUTED = "#5e6782";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: PAPER,
          backgroundImage: `linear-gradient(${GRID} 1.5px, transparent 1.5px), linear-gradient(90deg, ${GRID} 1.5px, transparent 1.5px)`,
          backgroundSize: "36px 36px",
          fontFamily: "Onest",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 96,
            width: 2,
            backgroundColor: MARGIN,
          }}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            paddingLeft: 150,
            paddingRight: 80,
            width: "100%",
          }}
        >
          <div
            style={{
              fontFamily: "Unbounded",
              fontSize: 210,
              lineHeight: 1,
              letterSpacing: "-0.045em",
              color: INK,
            }}
          >
            qaryz
          </div>
          <div style={{ marginTop: 28, fontSize: 46, color: MUTED }}>
            Who owes whom in your friend group
          </div>
          <div style={{ display: "flex", gap: 40, marginTop: 56, fontSize: 34 }}>
            <div style={{ display: "flex", gap: 14, color: INK }}>
              Aibek owes you
              <span style={{ fontFamily: "Unbounded", color: BLUE }}>3 000</span>
            </div>
            <div style={{ display: "flex", gap: 14, color: INK }}>
              You owe Dana
              <span style={{ fontFamily: "Unbounded", color: RED }}>1 500</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Unbounded", data: unbounded, style: "normal", weight: 700 },
        { name: "Onest", data: onest, style: "normal", weight: 500 },
      ],
    },
  );
}
