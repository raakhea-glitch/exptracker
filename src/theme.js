// ─── Design tokens — label rak / stockroom ledger ───────────────────────────
export const FONT_DISPLAY = `"Bricolage Grotesque","Gantari",system-ui,sans-serif`;
export const FONT_UI      = `"Gantari",system-ui,-apple-system,"Segoe UI",sans-serif`;
export const FONT_MONO    = `"JetBrains Mono",ui-monospace,"Consolas",monospace`;

export const DARK = {
  bg:"#151611", bgSoft:"#1B1D17", card:"#20221B", cardHi:"#292C24",
  line:"rgba(244,240,228,.10)", lineHi:"rgba(244,240,228,.17)",
  text:"#F1EEE3", sub:"#B0B1A2", faint:"#85877A", onAccent:"#151611",
  accent:"#E36B4B", accentDim:"rgba(227,107,75,.14)", accentBorder:"rgba(227,107,75,.36)",
  purple:"#8EB0C4", purpleDim:"rgba(142,176,196,.13)", purpleBorder:"rgba(142,176,196,.34)",
  green:"#86C7A3",  greenDim:"rgba(134,199,163,.13)",  greenBorder:"rgba(134,199,163,.34)",
  amber:"#E3B45A",  amberDim:"rgba(227,180,90,.14)",   amberBorder:"rgba(227,180,90,.36)",
  orange:"#E08A57", orangeDim:"rgba(224,138,87,.14)",  orangeBorder:"rgba(224,138,87,.34)",
  rose:"#F08C7E",   roseDim:"rgba(240,140,126,.14)",   roseBorder:"rgba(240,140,126,.36)",
  blue:"#9ABACB",   blueDim:"rgba(154,186,203,.13)",   blueBorder:"rgba(154,186,203,.34)",
  slate:"#A1A392",  slateDim:"rgba(161,163,146,.12)",  slateBorder:"rgba(161,163,146,.28)",
};
export const LIGHT = {
  bg:"#E9E6D9", bgSoft:"#E1DDCE", card:"#F7F4E9", cardHi:"#EFEBDD",
  line:"#D2CCBB", lineHi:"#BEB7A5",
  text:"#1A1B16", sub:"#5D5E53", faint:"#6F7064", onAccent:"#F7F4E9",
  accent:"#C23A1D", accentDim:"rgba(194,58,29,.10)", accentBorder:"rgba(194,58,29,.30)",
  purple:"#36546B", purpleDim:"rgba(54,84,107,.10)", purpleBorder:"rgba(54,84,107,.30)",
  green:"#2C6A4A",  greenDim:"rgba(44,106,74,.10)",   greenBorder:"rgba(44,106,74,.28)",
  amber:"#946200",  amberDim:"rgba(148,98,0,.12)",    amberBorder:"rgba(148,98,0,.30)",
  orange:"#A94E16", orangeDim:"rgba(169,78,22,.11)",  orangeBorder:"rgba(169,78,22,.30)",
  rose:"#B3261E",   roseDim:"rgba(179,38,30,.10)",    roseBorder:"rgba(179,38,30,.30)",
  blue:"#2E5A77",   blueDim:"rgba(46,90,119,.10)",    blueBorder:"rgba(46,90,119,.30)",
  slate:"#6B6C60",  slateDim:"rgba(107,108,96,.10)",  slateBorder:"rgba(107,108,96,.28)",
};

// C is set at runtime based on theme (default dark)
export let C = DARK;
export const setTheme = (isDark) => { C = isDark ? DARK : LIGHT; };
export const getMDC = () => ({
  md30:{ t:C.amber,  d:C.amberDim,  b:C.amberBorder },
  md50:{ t:C.orange, d:C.orangeDim, b:C.orangeBorder },
  md70:{ t:C.rose,   d:C.roseDim,   b:C.roseBorder },
});

