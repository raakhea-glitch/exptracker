import React from "react";
import { C } from "../theme.js";
import { GONDOLAS, SECTIONS } from "../lib/sections.js";
// ─── Gondola Picker (in form) ───────────────────────────────────────────────────
export function GondolaPicker({ gondola, section, onChange }) {
  return (
    <div>
      <div style={{ fontSize:10.5,color:C.sub,fontWeight:600,marginBottom:8,letterSpacing:".3px" }}>LOKASI GONDOLA</div>
      <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:8 }}>
        {Object.entries(GONDOLAS).map(([key,g])=>(
          <div key={key} onClick={()=>onChange(key, SECTIONS[key][0])} style={{ padding:"9px 4px",borderRadius:2,border:`1.5px solid ${gondola===key?g.color:C.line}`,background:gondola===key?g.dim:"transparent",cursor:"pointer",textAlign:"center",transition:"all .15s" }}>
            <div style={{ fontSize:13,fontWeight:800,color:gondola===key?g.color:C.sub }}>{key}</div>
          </div>
        ))}
      </div>
      {gondola && (
        <div>
          <div style={{ fontSize:10,color:C.faint,marginBottom:6 }}>Sub-bagian {gondola}</div>
          <div style={{ display:"flex",gap:6,flexWrap:"wrap" }}>
            {SECTIONS[gondola].map(s=>{
              const g = GONDOLAS[gondola];
              return (
                <div key={s} onClick={()=>onChange(gondola,s)} style={{ padding:"6px 13px",borderRadius:2,border:`1px solid ${section===s?g.color:C.line}`,background:section===s?g.dim:"transparent",cursor:"pointer",fontSize:12,fontWeight:600,color:section===s?g.color:C.sub }}>
                  {s}
                </div>
              );
            })}
            <div onClick={()=>onChange(gondola,null)} style={{ padding:"6px 13px",borderRadius:2,border:`1px solid ${!section?C.lineHi:C.line}`,cursor:"pointer",fontSize:12,color:C.faint }}>
              Semua {gondola}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

