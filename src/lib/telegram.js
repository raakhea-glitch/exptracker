
// ─── Telegram Notification ───────────────────────────────────────────────────
export const TG_KEY_TOKEN = "expt_tg_token";
export const TG_KEY_CHAT   = "expt_tg_chat";
export const TG_KEY_LASTSENT = "expt_tg_lastsent";

export function getTgConfig() {
  try {
    return {
      token: localStorage.getItem(TG_KEY_TOKEN) || "",
      chatId: localStorage.getItem(TG_KEY_CHAT) || "",
    };
  } catch { return { token:"", chatId:"" }; }
}
export function saveTgConfig(token, chatId) {
  try {
    localStorage.setItem(TG_KEY_TOKEN, token);
    localStorage.setItem(TG_KEY_CHAT, chatId);
  } catch {}
}

export async function sendTelegram(text) {
  const { token, chatId } = getTgConfig();
  if (!token || !chatId) return { ok:false, msg:"Token/Chat ID belum diset" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
    const data = await res.json();
    if (!data.ok) return { ok:false, msg: data.description || "Gagal kirim" };
    return { ok:true };
  } catch(e) {
    return { ok:false, msg: e.message };
  }
}

// Pesan Telegram dikirim dengan parse_mode HTML → teks dari user wajib di-escape.
const escHtml = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

export function buildDailySummary(items) {
  const kritis  = items.filter(i=>i.urg.level>=3 && i.days>=0);
  const md      = items.filter(i=>i.phase==="pending_md");
  const pull    = items.filter(i=>i.phase==="pull");
  const expired = items.filter(i=>i.days<0 && i.days>=-7);

  const fmtList = (arr, max=5) => arr.slice(0,max).map(i=>
    `• ${escHtml(i.name)}${i.gondola?` (${escHtml(i.section||i.gondola)})`:""} — ${i.days<0?"expired":`${i.days}h`}`
  ).join("\n") + (arr.length>max?`\n...dan ${arr.length-max} lainnya`:"");

  if (kritis.length===0 && md.length===0 && pull.length===0) {
    return `✅ <b>ExpTracker — Semua Aman</b>\n\nTidak ada barang yang perlu tindakan hari ini. 🎉`;
  }

  let msg = `📦 <b>ExpTracker — Ringkasan Harian</b>\n${new Date().toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"})}\n\n`;

  if (pull.length) msg += `🚨 <b>Siap Tarik (${pull.length})</b>\n${fmtList(pull)}\n\n`;
  if (md.length)   msg += `🏷️ <b>Perlu Markdown (${md.length})</b>\n${fmtList(md)}\n\n`;
  if (expired.length) msg += `💀 <b>Expired (${expired.length})</b>\n${fmtList(expired,3)}\n\n`;

  msg += `<i>Buka ExpTracker untuk detail & aksi.</i>`;
  return msg;
}


