import React, { useState } from "react";
import { C, FONT_DISPLAY, FONT_MONO } from "../theme.js";
import { Ic } from "./icons.jsx";
import { getTgConfig, saveTgConfig, sendTelegram } from "../lib/telegram.js";
// ─── Telegram Setup Modal ─────────────────────────────────────────────────────
export function TelegramSetupModal({ onClose, onSaved }) {
  const cfg = getTgConfig();
  const [token, setToken]   = useState(cfg.token);
  const [chatId, setChatId] = useState(cfg.chatId);
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState(null);

  const save = () => {
    saveTgConfig(token.trim(), chatId.trim());
    onSaved?.();
    onClose();
  };

  const testSend = async () => {
    saveTgConfig(token.trim(), chatId.trim());
    setTesting(true);
    setTestMsg(null);
    const res = await sendTelegram("✅ <b>ExpTracker terhubung!</b>\n\nNotifikasi harian akan dikirim ke sini setiap kali kamu buka aplikasi.");
    setTesting(false);
    setTestMsg(res.ok ? { ok:true, txt:"Berhasil! Cek Telegram kamu." } : { ok:false, txt:res.msg||"Gagal kirim" });
  };

  return (
    <div style={{ position:"fixed",inset:0,zIndex:400,background:"rgba(20,21,15,.55)",display:"flex",alignItems:"flex-end" }}>
      <div style={{ width:"100%",maxHeight:"90vh",overflowY:"auto",background:C.bgSoft,borderRadius:"3px 3px 0 0",padding:"14px 12px 32px",borderTop:`1px solid ${C.lineHi}` }}>
        <div style={{ width:36,height:3,background:C.lineHi,borderRadius:1,margin:"0 auto 14px" }}/>
        <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16,padding:"0 2px" }}>
          <span style={{ fontFamily:FONT_DISPLAY,fontWeight:700,fontSize:21,letterSpacing:"-.035em",color:C.text }}>Notifikasi Telegram</span>
          <button onClick={onClose} aria-label="Tutup" style={{ background:"transparent",border:`1px solid ${C.lineHi}`,color:C.sub,width:36,height:36,borderRadius:2,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center" }}>{Ic.close}</button>
        </div>

        <div style={{ background:C.accentDim, border:`1px solid ${C.accentBorder}`, borderRadius:2, padding:"12px 13px", marginBottom:16, fontSize:12, color:C.sub, lineHeight:1.6 }}>
          Ringkasan barang yang perlu tindakan akan otomatis dikirim ke Telegram <b style={{color:C.accent}}>sekali sehari</b> saat kamu buka aplikasi ini.
        </div>

        <div style={{ display:"grid", gap:12, marginBottom:16 }}>
          <div>
            <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Bot Token</div>
            <input value={token} onChange={e=>setToken(e.target.value)} placeholder="123456789:AAH..." style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
          </div>
          <div>
            <div style={{ fontSize:10.5,color:C.sub,marginBottom:5,fontWeight:600 }}>Chat ID</div>
            <input value={chatId} onChange={e=>setChatId(e.target.value)} placeholder="987654321" style={{ width:"100%",background:C.bg,border:`1px solid ${C.line}`,borderRadius:2,padding:"10px 11px",color:C.text,fontSize:12.5,fontFamily:FONT_MONO }}/>
          </div>
        </div>

        {testMsg && (
          <div style={{ background:testMsg.ok?C.greenDim:C.roseDim, border:`1px solid ${testMsg.ok?C.greenBorder:C.roseBorder}`, borderRadius:2, padding:"9px 12px", marginBottom:14, fontSize:12, color:testMsg.ok?C.green:C.rose, fontWeight:600 }}>
            {testMsg.txt}
          </div>
        )}

        <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:8 }}>
          <button onClick={testSend} disabled={!token||!chatId||testing} style={{ background:"transparent",border:`1px solid ${C.accentBorder}`,color:C.accent,padding:12,borderRadius:2,fontWeight:700,fontSize:13,cursor:token&&chatId?"pointer":"not-allowed",opacity:token&&chatId?1:.5 }}>
            {testing?"Mengirim...":"Test Kirim"}
          </button>
          <button onClick={save} disabled={!token||!chatId} style={{ background:C.accent,border:"none",color:C.onAccent,padding:12,borderRadius:2,fontWeight:700,fontSize:13,cursor:token&&chatId?"pointer":"not-allowed",opacity:token&&chatId?1:.5 }}>
            Simpan
          </button>
        </div>

        <div style={{ marginTop:16, fontSize:11, color:C.faint, lineHeight:1.7 }}>
          <b style={{color:C.sub}}>Belum punya bot?</b><br/>
          1. Chat <b>@BotFather</b> di Telegram, ketik /newbot<br/>
          2. Salin Token yang diberikan<br/>
          3. Chat bot kamu, buka <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>api.telegram.org/bot[TOKEN]/getUpdates</code><br/>
          4. Cari tulisan <code style={{background:C.cardHi,padding:"1px 5px",borderRadius:4}}>chat id</code> di hasilnya — itu Chat ID kamu
        </div>
      </div>
    </div>
  );
}


