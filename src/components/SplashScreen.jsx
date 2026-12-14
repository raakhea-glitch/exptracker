import React, { useState, useEffect } from "react";
import { C, FONT_DISPLAY, FONT_MONO } from "../theme.js";
// ─── Splash Screen ────────────────────────────────────────────────────────────
export function SplashScreen({ onDone }) {
  const [phase, setPhase] = useState(0);
  // phase 0: label masuk · phase 1: barcode tercetak · phase 2: fade out
  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 260);
    const t2 = setTimeout(() => setPhase(2), 1180);
    const t3 = setTimeout(() => onDone(), 1680);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, []);

  return (
    <div style={{
      position:"fixed", inset:0, zIndex:9999, background:C.bg,
      display:"flex", alignItems:"center", justifyContent:"center", padding:24,
      opacity: phase === 2 ? 0 : 1,
      transition: phase === 2 ? "opacity .45s ease" : "none",
    }}>
      <div style={{
        width:"100%", maxWidth:280, background:C.card, border:`1px solid ${C.lineHi}`,
        borderRadius:3, padding:"22px 20px 18px", position:"relative", overflow:"hidden",
        transform: phase === 2 ? "translateY(-6px)" : "translateY(0)",
        transition:"transform .45s ease",
      }}>
        <div style={{
          position:"absolute", top:0, left:0, height:4, width: phase>=1 ? "100%" : "0%",
          background:C.accent, transition:"width .55s cubic-bezier(.16,1,.3,1)",
        }}/>
        <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
          <div style={{
            width:34, height:34, background:C.accent, borderRadius:2, flexShrink:0,
            display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2.5,
          }}>
            <span style={{ fontFamily:FONT_MONO, fontSize:8, fontWeight:700, letterSpacing:".08em", color:C.onAccent, lineHeight:1 }}>EXP</span>
            <span style={{ display:"flex", alignItems:"flex-end", gap:1.2, height:6 }}>
              {[2,4,2,5,3,2,4,2].map((h,i)=><span key={i} style={{ width:1.3, height:h, background:C.onAccent, opacity:.9 }}/>)}
            </span>
          </div>
          <div>
            <div style={{ fontFamily:FONT_DISPLAY, fontSize:25, fontWeight:700, letterSpacing:"-.045em", lineHeight:1, color:C.text }}>ExpTracker</div>
            <div style={{ fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, letterSpacing:".12em", marginTop:5 }}>CEK KEDALUWARSA</div>
          </div>
        </div>

        <div style={{ height:22, display:"flex", alignItems:"flex-end", gap:2, overflow:"hidden", marginBottom:10 }}>
          {[5,9,3,12,6,4,10,7,3,11,5,8,4,12,6,3,9,5,7,4,10,6,3,8].map((h,i)=>(
            <span key={i} style={{
              width:i%3===0?2:1.5, height:h, background:C.text,
              transform: phase>=1 ? "scaleY(1)" : "scaleY(0)",
              transformOrigin:"bottom",
              transition:`transform .32s cubic-bezier(.16,1,.3,1) ${i*14}ms`,
            }}/>
          ))}
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", fontFamily:FONT_MONO, fontSize:8.5, color:C.sub, letterSpacing:".06em" }}>
          <span>DATA LOKAL</span>
          <span>{phase>=1 ? "SIAP" : "MEMUAT"}</span>
        </div>
      </div>
      <style>{`
        @media (prefers-reduced-motion: reduce){
          *{transition-duration:.01ms !important; animation-duration:.01ms !important}
        }
      `}</style>
    </div>
  );
}


