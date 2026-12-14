import React, { useState, useEffect, useRef } from "react";
import { C } from "../theme.js";
import { Ic } from "./icons.jsx";
// ─── Barcode Scanner ───────────────────────────────────────────────────────────
export function BarcodeScanner({ onResult, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => { startCamera(); return () => stopCamera(); }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode:"environment", width:{ideal:1280}, height:{ideal:720} }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setScanning(true);
        scanFrame();
      }
    } catch(e) {
      setError("Tidak bisa akses kamera. Izinkan akses kamera di browser.");
    }
  };
  const stopCamera = () => { if (streamRef.current) streamRef.current.getTracks().forEach(t=>t.stop()); };

  const scanFrame = () => {
    if (!videoRef.current) return;
    if (!("BarcodeDetector" in window)) {
      stopCamera();
      setError("Browser tidak mendukung scan otomatis. Ketik manual atau gunakan Chrome di Android.");
      return;
    }
    const detector = new window.BarcodeDetector({ formats:["ean_13","ean_8","code_128","code_39","qr_code","upc_a","upc_e"] });
    const detect = async () => {
      if (!videoRef.current) return; // komponen sudah ditutup → hentikan loop
      if (videoRef.current.readyState !== 4) { requestAnimationFrame(detect); return; }
      try {
        const codes = await detector.detect(videoRef.current);
        if (codes.length > 0) { if(navigator.vibrate) navigator.vibrate(80); stopCamera(); onResult(codes[0].rawValue); return; }
      } catch(e) {}
      requestAnimationFrame(detect);
    };
    // Langsung mulai loop: jangan tunggu event "playing" yang bisa saja sudah lewat.
    detect();
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:500,background:"#000",display:"flex",flexDirection:"column" }}>
      <div style={{ padding:"16px",display:"flex",alignItems:"center",justifyContent:"space-between",background:"rgba(8,9,13,.7)",backdropFilter:"blur(8px)" }}>
        <span style={{ fontWeight:700,fontSize:15,color:"#fff",display:"flex",alignItems:"center",gap:8 }}>{Ic.camera} Pindai Barcode</span>
        <button onClick={()=>{stopCamera();onClose();}} style={{ background:"rgba(255,255,255,.12)",border:"none",color:"#fff",width:32,height:32,borderRadius:16,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
      </div>

      <div style={{ flex:1,position:"relative",overflow:"hidden" }}>
        <video ref={videoRef} style={{ width:"100%",height:"100%",objectFit:"cover" }} playsInline muted/>
        {scanning && !error && (
          <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center" }}>
            <div style={{ position:"absolute",inset:0,background:"rgba(0,0,0,.45)" }}/>
            <div style={{ position:"relative",width:"74%",maxWidth:300,aspectRatio:"3/2",zIndex:10,boxShadow:"0 0 0 2000px rgba(0,0,0,.45)",borderRadius:3 }}>
              {[0,1,2,3].map(i=>(
                <div key={i} style={{ position:"absolute",width:22,height:22,
                  top:i<2?-2:undefined, bottom:i>=2?-2:undefined,
                  left:i%2===0?-2:undefined, right:i%2===1?-2:undefined,
                  borderTop:i<2?`3px solid ${C.accent}`:undefined,
                  borderBottom:i>=2?`3px solid ${C.accent}`:undefined,
                  borderLeft:i%2===0?`3px solid ${C.accent}`:undefined,
                  borderRight:i%2===1?`3px solid ${C.accent}`:undefined,
                  borderRadius:2,
                }}/>
              ))}
              <div style={{ position:"absolute",left:0,right:0,height:2,background:C.accent,boxShadow:`0 0 10px ${C.accent}`,animation:"scanline 1.6s ease-in-out infinite" }}/>
            </div>
          </div>
        )}
        {error && (
          <div style={{ position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:14,padding:28,textAlign:"center" }}>
            <div style={{ width:48,height:48,borderRadius:24,background:C.roseDim,display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.alert}</div>
            <div style={{ color:C.rose,fontWeight:600,fontSize:13.5,lineHeight:1.5 }}>{error}</div>
            <button onClick={()=>{stopCamera();onClose();}} style={{ background:C.accent,border:"none",color:C.onAccent,padding:"10px 22px",borderRadius:2,fontWeight:700,cursor:"pointer",fontSize:13 }}>Ketik Manual</button>
          </div>
        )}
      </div>

      {scanning && !error && (
        <div style={{ padding:"16px",textAlign:"center",background:"rgba(8,9,13,.7)",backdropFilter:"blur(8px)" }}>
          <div style={{ color:C.sub,fontSize:12.5 }}>Arahkan kamera ke barcode produk</div>
        </div>
      )}
      <style>{`@keyframes scanline{0%{top:0%}50%{top:calc(100% - 2px)}100%{top:0%}}`}</style>
    </div>
  );
}

