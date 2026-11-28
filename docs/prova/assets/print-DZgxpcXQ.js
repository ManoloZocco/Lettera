const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-BeohEZwv.js","./vendor-react-Hz_8Ol3n.js","./vendor-tiptap-Bxnt08tR.js","./index-XBwVfPNy.css","./export-docx-CPOwqgm7.js","./export-document-BRPcXvfT.js","./export-odt-Bwgp_6XZ.js","./jszip.min-BRH_WIY7.js"])))=>i.map(i=>d[i]);
import{aV as M,_ as s,aW as I,u as g,Q as O,aX as D}from"./index-BeohEZwv.js";const Y={png:"image/png",jpg:"image/jpeg",gif:"image/gif",bmp:"image/bmp"};function h(t,n){var e;if(t.type==="image"){const r=(e=t.attrs)==null?void 0:e.src;typeof r=="string"&&r&&n.add(r)}for(const r of t.content??[])h(r,n)}async function y(t){const n=new Set;h(t,n);const e=new Map;return await Promise.all([...n].map(async r=>{e.set(r,await C(r).catch(()=>null))})),e}async function C(t){const n=await H(t);if(!n)return null;const e=z(n);return e?{data:n,...e}:R(n)}async function H(t){if(t.startsWith("data:"))return f(t);const n=M(t);if(n){const{readImageBase64:e}=await s(async()=>{const{readImageBase64:r}=await import("./index-BeohEZwv.js").then(o=>o.ed);return{readImageBase64:r}},__vite__mapDeps([0,1,2,3]),import.meta.url);return f(await e(n))}if(/^https?:\/\//i.test(t)){const e=await fetch(t);return e.ok?new Uint8Array(await e.arrayBuffer()):null}return null}function f(t){const n=t.indexOf(",");if(n===-1)return null;const e=t.slice(0,n),r=t.slice(n+1);if(e.endsWith(";base64")){const o=atob(r),a=new Uint8Array(o.length);for(let i=0;i<o.length;i++)a[i]=o.charCodeAt(i);return a}return new TextEncoder().encode(decodeURIComponent(r))}function z(t){const n=a=>t[a]<<8|t[a+1],e=a=>t[a]|t[a+1]<<8,r=a=>(t[a]<<24>>>0)+(t[a+1]<<16)+(t[a+2]<<8)+t[a+3],o=a=>t[a]|t[a+1]<<8|t[a+2]<<16|t[a+3]<<24;if(t.length>=24&&t[0]===137&&t[1]===80&&t[2]===78&&t[3]===71)return{type:"png",width:r(16),height:r(20)};if(t.length>=10&&t[0]===71&&t[1]===73&&t[2]===70)return{type:"gif",width:e(6),height:e(8)};if(t.length>=26&&t[0]===66&&t[1]===77)return{type:"bmp",width:Math.abs(o(18)),height:Math.abs(o(22))};if(t.length>=4&&t[0]===255&&t[1]===216){let a=2;for(;a+9<t.length;){if(t[a]!==255)return null;const i=t[a+1];if(i===216||i===1||i>=208&&i<=215){a+=2;continue}if(i>=192&&i<=207&&i!==196&&i!==200&&i!==204)return{type:"jpg",width:n(a+7),height:n(a+5)};a+=2+n(a+2)}return null}return null}async function R(t){if(typeof document>"u"||typeof URL.createObjectURL!="function")return null;const n=/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(new TextDecoder().decode(t.subarray(0,512))),e=new Blob([t],n?{type:"image/svg+xml"}:{}),r=URL.createObjectURL(e);try{const o=await new Promise(c=>{const d=new Image,m=setTimeout(()=>c(null),5e3);d.onload=()=>{clearTimeout(m),c(d)},d.onerror=()=>{clearTimeout(m),c(null)},d.src=r});if(!o||!o.naturalWidth||!o.naturalHeight)return null;const a=document.createElement("canvas");a.width=o.naturalWidth,a.height=o.naturalHeight;const i=a.getContext("2d");if(!i)return null;i.drawImage(o,0,0);const l=await new Promise(c=>a.toBlob(c,"image/png"));return l?{data:new Uint8Array(await l.arrayBuffer()),type:"png",width:o.naturalWidth,height:o.naturalHeight}:null}finally{URL.revokeObjectURL(r)}}function F(t){switch(t){case"narrow":return"0.7in";case"wide":return"1.3in";case"normal":default:return"1in"}}function U(t){switch(t){case"single":return 1;case"double":return 2;case"onePointFive":default:return 1.5}}function b(t=""){const n=t?`${t} `:"";return`
    ${n}h1 { font-size: 2rem; font-weight: 700; margin-top: 2.5rem; }
    ${n}h2 { font-size: 1.5rem; font-weight: 600; margin-top: 2rem; }
    ${n}h3 { font-size: 1.25rem; font-weight: 600; margin-top: 1.5rem; }
    ${n}blockquote { border-left: 3px solid #e5e7eb; padding-left: 1rem; color: #6b7280; font-style: italic; }
    ${n}code { background: #f5f5f5; padding: 0.15em 0.35em; border-radius: 4px; font-family: 'JetBrains Mono', monospace; font-size: 0.85em; }
    ${n}pre { background: #f5f5f5; padding: 1rem; border-radius: 8px; overflow-x: auto; }
    ${n}pre code { background: none; padding: 0; }
    ${n}table { border-collapse: collapse; width: 100%; margin: 1.5rem 0; }
    ${n}td, ${n}th {
      border: var(--table-border-width, 1px) solid var(--table-border-color, #e5e7eb);
      padding: var(--table-padding, 0.5rem);
      text-align: var(--table-align, left);
      vertical-align: var(--table-valign, top);
    }
    ${n}th { background: #f5f5f5; font-weight: 600; }
    ${n}td > *, ${n}th > * { margin: 0; line-height: var(--table-line-height, 1.4); }
    ${n}table[data-border-style="horizontal"] td, ${n}table[data-border-style="horizontal"] th { border-left: none; border-right: none; }
    ${n}table[data-border-style="none"] td, ${n}table[data-border-style="none"] th { border: none; }
    ${n}img { max-width: 100%; height: auto; border-radius: 6px; }
    ${n}mark { background-color: rgba(255, 213, 79, 0.4); border-radius: 2px; padding: 0.05em 0.1em; }
    ${n}hr { border: none; border-top: 1px solid #e5e7eb; margin: 2rem 0; }
    ${n}a { color: #3b82f6; }
  `}function J(t,n){const e=t.getHTML();return`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${I(n)}</title>
  <style>
    body {
      font-family: 'Literata', Georgia, serif;
      max-width: 65ch;
      margin: 2rem auto;
      padding: 0 1rem;
      line-height: 1.7;
      color: #1a1a1a;
    }
    ${b()}
  </style>
</head>
<body>
${e}
</body>
</html>`}function w(t,n){var r,o;const e=g.getState();return{title:t,style:n,language:e.settings.spellcheckLanguage,variables:((o=(r=e.projectManifest)==null?void 0:r.compileConfig)==null?void 0:o.variables)??{}}}async function G(t,n,e="classic"){const r=t.getJSON(),{buildDocx:o}=await s(async()=>{const{buildDocx:i}=await import("./export-docx-CPOwqgm7.js");return{buildDocx:i}},__vite__mapDeps([4,5]),import.meta.url),a=await y(r);return o(r,{...w(n,e),images:a})}async function Q(t,n,e="classic"){const r=t.getJSON(),{buildOdt:o}=await s(async()=>{const{buildOdt:i}=await import("./export-odt-Bwgp_6XZ.js");return{buildOdt:i}},__vite__mapDeps([6,7,1,5,0,2,3]),import.meta.url),a=await y(r);return o(r,{...w(n,e),images:a})}const $="lettera-print-root",q="lettera-print-style",u="lettera-print-fit";function x(t){const n=/^(\d*\.?\d+)(in|cm|mm|pt|px)$/.exec(t.trim());if(!n)return 0;const e={in:72,cm:72/2.54,mm:72/25.4,pt:1,px:.75};return Number(n[1])*e[n[2]]}function v(t){return{margin:F(t.margins),fontFamily:"'Literata', Georgia, serif",fontSizePt:t.fontSizePt,lineHeight:U(t.lineSpacing)}}function _(t,n=!0){const e=`#${$}`;return`
    ${e} {
      position: fixed;
      top: 0;
      left: -10000px;
      /* The width of the text on an A4 page, so the copy wraps on screen as on paper. */
      width: calc(8.27in - 2 * ${t.margin});
      visibility: hidden;
      pointer-events: none;
      font-family: ${t.fontFamily};
      font-size: ${t.fontSizePt}pt;
      line-height: ${t.lineHeight};
      color: #1a1a1a;
      background: #fff;
    }
    ${e} { overflow-wrap: break-word; }
    ${e} p { margin: 0 0 0.8em; }
    ${e} ul { list-style: disc; padding-left: 1.5em; margin: 0 0 0.8em; }
    ${e} ol { list-style: decimal; padding-left: 1.5em; margin: 0 0 0.8em; }
    ${e} li > p { margin: 0; }
    ${e} ul[data-type="taskList"] { list-style: none; padding-left: 0; }
    ${e} ul[data-type="taskList"] li { display: flex; gap: 0.5em; align-items: baseline; }
    ${e} ul[data-type="taskList"] li > div { flex: 1; }
    ${e} .lettera-callout {
      margin: 0 0 0.8em;
      padding: 0.5em 0.9em;
      border-left: 3px solid #9ca3af;
      border-radius: 4px;
      background: #f6f6f6;
    }
    ${e} .lettera-callout > :last-child { margin-bottom: 0; }
    ${e} .lettera-callout[data-callout-type="info"] { border-left-color: #3b82f6; }
    ${e} .lettera-callout[data-callout-type="tip"],
    ${e} .lettera-callout[data-callout-type="success"] { border-left-color: #22c55e; }
    ${e} .lettera-callout[data-callout-type="warning"],
    ${e} .lettera-callout[data-callout-type="caution"] { border-left-color: #f59e0b; }
    ${e} .lettera-callout[data-callout-type="error"] { border-left-color: #ef4444; }
    ${e} .lettera-callout[data-callout-type="important"] { border-left-color: #8b5cf6; }
    ${e} .lettera-math-block,
    ${e} .lettera-mermaid-diagram { display: block; margin: 1em 0; text-align: center; }
    ${e} .lettera-mermaid-diagram svg { max-width: 100%; height: auto; }
    ${e} :not(.lettera-footnote-content) + .lettera-footnote-content {
      margin-top: 1.5em;
      padding-top: 0.6em;
      border-top: 1px solid #e5e7eb;
    }
    ${e} .lettera-footnote-content { font-size: 0.85em; }
    ${b(e)}
    ${e} > :first-child { margin-top: 0; }
    ${e} pre { white-space: pre-wrap; overflow: visible; }
    ${e} table { width: 100%; table-layout: auto; }
    ${e} col { width: auto !important; }
    ${e} table.${u} { table-layout: fixed; }
    ${e} table.${u} :is(td, th) { overflow-wrap: anywhere; }
    ${k(e)}
    @media print {
      @page { margin: ${n?t.margin:"0"}; }
      html, body {
        height: auto !important;
        min-height: 0 !important;
        overflow: visible !important;
        background: #fff !important;
      }
      body > *:not(${e}) { display: none !important; }
      ${e} { position: static; width: auto; visibility: visible; }
    }
  `}function p(t,n,e){const r=document.getElementById(n);if(r)return r;const o=document.createElement(t);return o.id=n,e.appendChild(o),o}const j=/^(localfile:|asset:|https?:|data:image\/)/i;function B(t,n){const e=document.createElement("template");e.innerHTML=n;const r=e.content.querySelectorAll("img");t.querySelectorAll("img").forEach((a,i)=>{var c;const l=(c=r[i])==null?void 0:c.getAttribute("src");l&&j.test(l)&&a.setAttribute("src",l)});const o=e.content.querySelectorAll("ol");t.querySelectorAll("ol").forEach((a,i)=>{var c;const l=(c=o[i])==null?void 0:c.getAttribute("start");l&&Number.isInteger(Number(l))&&(a.start=Number(l))})}async function T(t){const n=[...t.querySelectorAll('[data-type="math-inline"], [data-type="math-block"]')];if(n.length===0)return;const e=(await s(async()=>{const{default:r}=await import("./katex-f0vruDP5.js");return{default:r}},[],import.meta.url)).default;for(const r of n){const o=r.textContent??"";if(o.trim())try{r.innerHTML=e.renderToString(o,{displayMode:r.dataset.type==="math-block",throwOnError:!0,strict:!1})}catch{}}}async function S(t){const n=[...t.querySelectorAll('[data-type="mermaid-diagram"]')];if(n.length===0)return;const{renderMermaidForPrint:e}=await s(async()=>{const{renderMermaidForPrint:r}=await import("./index-BeohEZwv.js").then(o=>o.ek);return{renderMermaidForPrint:r}},__vite__mapDeps([0,1,2,3]),import.meta.url);for(const r of n){const o=r.textContent??"";if(o.trim())try{r.innerHTML=await e(o)}catch{}}}function W(t){t.querySelectorAll("table").forEach(n=>{n.scrollWidth>t.clientWidth+1&&n.classList.add(u)})}const L="--lettera-math-width";async function P(t){var o;const n=t.flatMap(a=>[...a.querySelectorAll('[data-type="math-block"]')]).filter(a=>a.querySelector(":scope > .katex-display"));if(n.length===0)return;const e=document.createElement("div");e.setAttribute("aria-hidden","true"),e.style.cssText="position: absolute; left: -10000px; top: 0; visibility: hidden; font-size: 100px;";for(const a of n){const i=e.appendChild(document.createElement("div"));i.style.width="max-content",i.innerHTML=a.innerHTML}document.body.append(e),e.offsetWidth,await((o=document.fonts)==null?void 0:o.ready);const r=[...e.children].map(a=>a.getBoundingClientRect().width/100);e.remove(),n.forEach((a,i)=>{r[i]>0&&a.style.setProperty(L,(Math.ceil(r[i]*1005)/1e3).toFixed(3))})}function k(t=""){return`
    ${t} div[data-type="math-block"] { container-type: inline-size; }
    ${t} div[data-type="math-block"] > .katex-display { font-size: min(1em, 100cqi / var(${L})); }
  `}async function E(t,n,e={}){var i;const r=await O()==="macos";p("style",q,document.head).textContent=_(n,!r);const o=p("div",$,document.body);o.setAttribute("aria-hidden","true"),o.innerHTML=D(t),B(o,t),await T(o),await S(o),await P([o]),await Promise.all([(i=document.fonts)==null?void 0:i.ready,...[...o.querySelectorAll("img")].map(l=>Promise.resolve().then(()=>l.decode()).catch(()=>{}))]),W(o);const{invoke:a}=await s(async()=>{const{invoke:l}=await import("./index-BeohEZwv.js").then(c=>c.eb);return{invoke:l}},__vite__mapDeps([0,1,2,3]),import.meta.url);await a("print_page",{title:e.title??document.title,marginPt:r?x(n.margin):0})}function A(t,n,e){return E(t.getHTML(),v(n),{title:e})}function N(t){const{settings:n,documentTitle:e}=g.getState();return A(t,{margins:n.exportPdfMargins,fontSizePt:n.exportPdfFontSizePt,lineSpacing:n.exportPdfLineSpacing},e)}const X=Object.freeze(Object.defineProperty({__proto__:null,cssLengthToPt:x,documentPrintLayout:v,drawDiagrams:S,drawFormulas:T,fitFormulasCss:k,measureFormulas:P,printCss:_,printCurrentDocument:N,printDocument:A,printHtml:E},Symbol.toStringTag,{value:"Module"}));export{Y as M,E as a,Q as b,G as c,X as d,J as e,y as l,N as p};
