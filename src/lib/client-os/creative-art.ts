export const formats = {
  post: { label: "Post", width: 1080, height: 1350 },
  banner: { label: "Banner", width: 1200, height: 628 },
  carousel: { label: "Carrossel", width: 1080, height: 1080 },
};
export type Format = keyof typeof formats;
export type Slide = { title: string; text: string; photo?: HTMLImageElement };
export type Artwork = {
  format: Format; brand: string; button: string; color: string; page: number; count: number; slide: Slide;
};

// Wrap unbroken names too. A piece that doesn't fit must be revised before export.
function wrap(ctx: CanvasRenderingContext2D, value: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of value.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (ctx.measureText(next).width <= width) { line = next; continue; }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (ctx.measureText(line + char).width > width) { lines.push(line); line = ""; }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function drawArt(canvas: HTMLCanvasElement, art: Artwork) {
  const {width:w,height:h} = formats[art.format];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Seu navegador não conseguiu desenhar esta peça.");
  const wide = art.format === "banner";
  const {photo,title,text} = art.slide;
  const pad = wide ? 60 : 72;
  const top = wide ? 150 : h * .45;
  const base = ctx.createLinearGradient(0,0,w,h);
  base.addColorStop(0,art.color);
  base.addColorStop(1,"#08132b");
  ctx.fillStyle = base;
  ctx.fillRect(0,0,w,h);
  if (photo) {
    const k = Math.max(w/photo.naturalWidth,h/photo.naturalHeight);
    ctx.drawImage(photo,(w-photo.naturalWidth*k)/2,(h-photo.naturalHeight*k)/2,photo.naturalWidth*k,photo.naturalHeight*k);
    const shade = ctx.createLinearGradient(0,0,wide?w:0,wide?0:h);
    shade.addColorStop(0,wide?"#030d21f7":"#030d2199");
    shade.addColorStop(.24,wide?"#030d21df":"#030d2111");
    shade.addColorStop(.54,wide?"#030d21bd":"#030d21ba");
    shade.addColorStop(1,wide?"#030d2100":"#030d21ff");
    ctx.fillStyle=shade;
    ctx.fillRect(0,0,w,h);
  } else {
    ctx.save();
    ctx.translate(w*.85,h*.13);
    ctx.rotate(-.45);
    for (let i=0;i<14;i++) {
      ctx.beginPath();
      ctx.ellipse(0,0,135+i*29,210+i*41,0,0,Math.PI*2);
      ctx.strokeStyle="rgba(255,255,255,"+(.38-i*.024)+")";
      ctx.lineWidth=3;
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle="#ffffff30";
    ctx.beginPath();ctx.arc(w*.85,h*.13,114,0,Math.PI*2);ctx.fill();
  }
  ctx.fillStyle="#ffffff";
  ctx.font="bold 30px Arial";
  ctx.fillText(art.brand.trim().toUpperCase(),pad,pad+17,w*.69);
  if (art.count>1) {
    ctx.textAlign="right";
    ctx.fillText(String(art.page+1).padStart(2,"0")+" / "+String(art.count).padStart(2,"0"),w-pad,pad+17);
    ctx.textAlign="left";
  }
  const width=wide?660:w-2*pad;
  const end=h-(wide?142:190);
  const lower=wide?24:32;
  let size=wide?72:100;
  let headline: string[] = [],body: string[] = [],total=0;
  for (;size>=lower;size-=2) {
    ctx.font="bold "+size+"px Arial";
    headline=wrap(ctx,title,width);
    ctx.font=(wide?26:36)+"px Arial";
    body=wrap(ctx,text,width);
    total=headline.length*size*1.04+body.length*(wide?32:44)+22;
    if (total<=end-top) break;
  }
  if (!headline.length || total>end-top) return false;
  let y=end-total;
  ctx.textBaseline="top";
  ctx.font="bold "+size+"px Arial";
  for (const line of headline) {ctx.fillText(line,pad,y);y+=size*1.04;}
  y+=22;
  ctx.font=(wide?26:36)+"px Arial";
  for (const line of body) {ctx.fillText(line,pad,y);y+=wide?32:44;}
  if (art.button.trim()) {
    const cy=h-pad-38;
    ctx.font="bold 28px Arial";
    ctx.beginPath();ctx.roundRect(pad,cy-38,Math.min(width,ctx.measureText(art.button).width+64),76,38);ctx.fill();
    ctx.fillStyle=art.color;
    ctx.textBaseline="middle";ctx.fillText(art.button,pad+32,cy+1,width-64);
  }
  return true;
}
