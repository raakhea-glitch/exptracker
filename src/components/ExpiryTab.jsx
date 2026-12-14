import React from "react";
import { C, FONT_MONO } from "../theme.js";
// ─── Signature element: label tanggal ─────────────────────────────────────────
// A shelf-label date tab. The day count is the thing you read from the aisle.
export function ExpiryTab({ days, color, dim, border, size=56 }) {
  const expired = days < 0;
  const late = days < -1;
  return (
    <div style={{
      width:size, minHeight:size, flexShrink:0, display:"flex", flexDirection:"column",
      alignItems:"center", justifyContent:"center", background:dim,
      border:`1px solid ${border}`, borderRadius:3, textAlign:"center",
    }}>
      <div style={{
        fontFamily:FONT_MONO, fontSize:expired?11:(days>99?14:19), fontWeight:700,
        color, lineHeight:1, letterSpacing:"-.06em", fontVariantNumeric:"tabular-nums",
      }}>
        {expired ? "EXP" : days>99 ? "99+" : `H-${days}`}
      </div>
      <div style={{
        fontFamily:FONT_MONO, fontSize:7.5, color:C.sub, letterSpacing:".06em",
        marginTop:4, textTransform:"uppercase",
      }}>
        {expired ? (late ? "lewat" : "hari ini") : "hari"}
      </div>
    </div>
  );
}

