import React from "react";
import { C, FONT_MONO } from "../theme.js";
import { GONDOLAS } from "../lib/sections.js";
// ─── Micro components ─────────────────────────────────────────────────────────
export function Pill({ ch, color, dim, bdr, solid }) {
  return (
    <span style={{
      background: solid ? color : dim, color: solid ? C.onAccent : color,
      border: solid ? "none" : `1px solid ${bdr}`,
      borderRadius:2, padding:"3px 7px", fontSize:10, fontWeight:700,
      display:"inline-flex", alignItems:"center", gap:4, whiteSpace:"nowrap", flexShrink:0,
      letterSpacing:".1px",
    }}>{ch}</span>
  );
}

export function LocBadge({ gondola, section }) {
  if (!gondola) return null;
  const g = GONDOLAS[gondola];
  return (
    <span style={{ background:g.dim,color:g.color,border:`1px solid ${g.border}`,borderRadius:2,padding:"2px 6px",fontFamily:FONT_MONO,fontSize:9.5,fontWeight:600,display:"inline-flex",alignItems:"center",gap:4,flexShrink:0 }}>
      {section||gondola}
    </span>
  );
}

export function Toggle({ on, onChange, disabled, color=C.purple }) {
  return (
    <div onClick={()=>!disabled&&onChange(!on)} style={{ width:38,height:22,borderRadius:2,position:"relative",cursor:disabled?"default":"pointer",background:on?color:C.cardHi,border:`1px solid ${on?color:C.lineHi}`,transition:"background .2s",opacity:disabled?.4:1,flexShrink:0 }}>
      <div style={{ width:14,height:14,borderRadius:1,background:on?C.onAccent:C.sub,position:"absolute",top:3,left:on?19:3,transition:"left .18s" }}/>
    </div>
  );
}

export function QtyPicker({ qty, onChange, accent=C.accent }) {
  const q = parseInt(qty)||0;
  const btn = (label,fn) => (
    <button onClick={fn} aria-label={label==="–"?"Kurangi qty":"Tambah qty"} style={{ width:28,height:28,borderRadius:2,background:C.cardHi,border:`1px solid ${C.lineHi}`,color:C.text,fontSize:15,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:500,lineHeight:1 }}>{label}</button>
  );
  return (
    <div style={{ display:"flex",alignItems:"center",gap:1 }}>
      {btn("–",()=>onChange(Math.max(0,q-1)))}
      <div style={{ minWidth:32,textAlign:"center",fontFamily:FONT_MONO,fontSize:12.5,fontWeight:600,color:q===0?C.rose:C.text,fontVariantNumeric:"tabular-nums" }}>{q}</div>
      {btn("+",()=>onChange(q+1))}
    </div>
  );
}

