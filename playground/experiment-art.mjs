// The experiment's three fixed objects. No request values enter the SVG.
// The stage sets the phase and the preference from the local fixture.
import { google, lock, check } from './art.mjs';

const materials = `
  <defs>
    <linearGradient id="alloy" x2=".28" y2="1">
      <stop stop-color="#42483e"/><stop offset=".46" stop-color="#292e26"/><stop offset="1" stop-color="#181c17"/>
    </linearGradient>
    <linearGradient id="edge" x2=".35" y2="1">
      <stop stop-color="#9ca792"/><stop offset=".17" stop-color="#606b55"/><stop offset=".8" stop-color="#31392b"/><stop offset="1" stop-color="#4f5b44"/>
    </linearGradient>
    <linearGradient id="enamel" x2=".18" y2="1">
      <stop stop-color="#eff6e2"/><stop offset=".46" stop-color="#d0dfbd"/><stop offset="1" stop-color="#9eaf8a"/>
    </linearGradient>
    <linearGradient id="paper" x2=".04" y2="1">
      <stop stop-color="#7f8674"/><stop offset=".05" stop-color="#d9e0ca"/><stop offset=".24" stop-color="#f0f3e7"/>
      <stop offset=".7" stop-color="#e4e9d8"/><stop offset=".96" stop-color="#cfd7bf"/><stop offset="1" stop-color="#e1e9d5"/>
    </linearGradient>
    <linearGradient id="slot" x2="0" y2="1">
      <stop stop-color="#090b08"/><stop offset="1" stop-color="#22271f"/>
    </linearGradient>
    <pattern id="ribs" width="5" height="6" patternUnits="userSpaceOnUse">
      <path d="M1 0v6" stroke="#11150e" stroke-width="2"/><path d="M3 0v6" stroke="#515b49"/>
    </pattern>
    <pattern id="foil" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <path d="M0 0v5" stroke="#f4fae7" stroke-width="2"/>
    </pattern>
  </defs>`;

const card = `
  <rect x="-28" y="-18" width="56" height="36" rx="6" fill="url(#enamel)" stroke="#eff9e1"/>
  <path d="M-28-7h56" stroke="#54644a" stroke-width="6" stroke-linecap="butt"/>
  <rect x="-21" y="2" width="11" height="9" rx="2" fill="#728462"/>
  <path d="M6 8h4m4 0h6" stroke="#455538" stroke-width="2"/>`;
const sliders = `
  <path d="M-19-13h38M-19 0h38M-19 13h38" stroke="#cfddbe" stroke-width="2.5"/>
  <g fill="#cfe4b7" stroke="#20251b" stroke-width="2">
    <circle cx="-8" cy="-13" r="6"/><circle cx="10" r="6"/><circle cx="-3" cy="13" r="6"/>
  </g>`;

const invoice = `
  <rect x="248" y="48" width="290" height="145" rx="28" fill="#121610" stroke="#383f30"/>
  <rect x="248" y="40" width="290" height="145" rx="28" fill="url(#alloy)" stroke="url(#edge)" stroke-width="1.5"/>
  <path d="M251 101h284" stroke="#181d15"/><path d="M251 102h284" stroke="#474d3e"/>
  <rect x="272" y="63" width="70" height="15" rx="3" fill="url(#ribs)"/>
  <circle cx="506" cy="71" r="8" fill="#141810" stroke="#535d49"/>
  <circle class="lamp" cx="506" cy="71" r="4"/>
  <rect x="272" y="123" width="242" height="17" rx="8" fill="#0b0e09" stroke="#5c6453"/>
  <g class="slip">
    <path d="M290 131h206v231${'l-6.4375-5-6.4375 5'.repeat(16)}Z" fill="url(#paper)"/>
    <g fill="#293224" text-anchor="middle">
      <text x="393" y="175" font-size="21" font-weight="600" letter-spacing="-.8">Demo studio</text>
      <text x="393" y="198" class="microprint">INVOICE · demo001</text>
      <path d="M312 214h162m-162 99h162" stroke="#88917e" stroke-dasharray="3 4"/>
      <text x="393" y="260" font-size="43" letter-spacing="-2.5" font-weight="500">€24.00</text>
      <g class="before-mark">
        <circle cx="355" cy="288" r="3.5" fill="#596250"/>
        <text x="400" y="293" class="imprint">UNPAID</text>
      </g>
      <g class="after-mark">
        <rect x="345" y="273" width="96" height="30" rx="15" fill="#364b2b"/>
        ${check(366,288,.85)}
        <text x="406" y="293" fill="#e1f7cc" class="imprint">PAID</text>
      </g>
    </g>
    <path d="M322 333h142" stroke="#424c3b" stroke-width="17" stroke-linecap="butt"
      stroke-dasharray="2 2 4 2 1 4 1 2 3 2 1 2 1 2 2 5 1 2 3 2 1 1 3 4 1 2 3 1 2 4 2 3 1 3"/>
  </g>`;

const badge = `
  <rect x="273" y="57" width="230" height="312" rx="23" fill="#11150e" stroke="#48503f"/>
  <rect x="273" y="52" width="230" height="312" rx="23" fill="url(#alloy)" stroke="url(#edge)" stroke-width="1.5"/>
  <rect x="282" y="61" width="212" height="294" rx="16" stroke="#697462" fill="url(#enamel)"/>
  <rect x="282" y="61" width="212" height="294" rx="16" fill="url(#foil)" opacity=".32"/>
  <path d="M282 236q105 39 212-26v129q0 16-16 16H298q-16 0-16-16Z" fill="#e1e9d4"/>
  <rect x="347" y="79" width="82" height="15" rx="7.5" fill="#11150e" stroke="#fafdf5"/>
  <rect x="363" y="14" width="50" height="75" rx="8" fill="url(#alloy)" stroke="url(#edge)"/>
  <path d="M366 68h44" stroke="#10150e" stroke-width="3"/>
  <circle cx="388" cy="43" r="10" fill="url(#slot)" stroke="#79836c"/>
  <circle class="lamp" cx="388" cy="43" r="5"/>
  <circle cx="388" cy="175" r="56" fill="#e9f1dd" stroke="#a3b097"/>
  <g class="portrait" fill="url(#alloy)">
    <circle cx="388" cy="160" r="22"/>
    <path d="M348 207a42 42 0 0 1 80 0q-40 38-80 0Z"/>
  </g>
  <g text-anchor="middle" fill="#252e20">
    <text x="388" y="270" font-size="24" letter-spacing="-1" font-weight="600">Demo account</text>
    <text class="before-mark imprint" x="388" y="301">SIGNED OUT</text>
    <g class="after-mark">
      <rect x="318" y="281" width="140" height="30" rx="15" fill="#364b2b"/>
      ${check(338,296,.8)}<text class="imprint" x="400" y="301" fill="#ecfadd">SIGNED IN</text>
    </g>
  </g>
  <rect x="357" y="326" width="62" height="9" rx="3" fill="#879379"/>
  <rect x="357" y="326" width="62" height="9" rx="3" fill="url(#foil)"/>`;

const preference = `
  <rect x="254" y="77" width="276" height="286" rx="36" fill="#121610" stroke="#343c2c"/>
  <rect x="254" y="65" width="276" height="286" rx="36" fill="url(#alloy)" stroke="url(#edge)" stroke-width="1.5"/>
  <g transform="translate(392 141)">
    <rect x="-41" y="-27" width="82" height="56" rx="8" fill="url(#enamel)" stroke="#eaf3db"/>
    <path d="m-38 25 29-27h18l29 27" stroke="#838f76"/>
    <path d="m-39-21 34 27q5 4 10 0l34-27" stroke="#69795c" stroke-width="3"/>
  </g>
  <text x="392" y="205" font-size="21" letter-spacing="-.6" text-anchor="middle" fill="#eff3e8">Marketing emails</text>
  <rect x="317" y="229" width="150" height="78" rx="39" fill="url(#slot)" stroke="#58634d"/>
  <rect class="switch-bed" x="322" y="234" width="140" height="68" rx="34"/>
  <text x="359" y="273" text-anchor="middle" class="switch-on imprint" fill="#27331e">ON</text>
  <text x="425" y="273" text-anchor="middle" class="switch-off imprint" fill="#d9dfd4">OFF</text>
  <g class="switch-thumb">
    <circle cx="428" cy="269" r="31" fill="#0004"/>
    <circle cx="428" cy="267" r="30" fill="url(#paper)" stroke="#f5ffeb"/>
    <circle cx="428" cy="267" r="23" stroke="#b7c1aa"/>
  </g>`;

export function scene(id) {
  const request = id === 'signin' ? google(0,0,1.22) : id === 'payment' ? card : sliders;
  const object = id === 'signin' ? badge : id === 'payment' ? invoice : preference;
  const gate = id === 'settings'
    ? '<path d="M-10-2a11 11 0 1 1 2 9M-10-10v8h8" stroke="#d3dfc5" stroke-width="2"/>'
    : lock(0,-1);
  return `<svg viewBox="0 0 560 400" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    ${materials}
    <path class="route-base" d="M74 210H300"/>
    <path class="route-progress" d="M74 210H300" pathLength="1"/>
    <g transform="translate(64 210)">
      <circle r="58" stroke="#535e47" stroke-dasharray="1 6"/>
      <circle r="51" fill="#11150e" stroke="#424b38"/>
      <circle r="46" fill="url(#alloy)" stroke="url(#edge)" stroke-width="1.5"/>
      ${request}
    </g>
    <g class="route-gate" transform="translate(188 210)">
      <circle class="gate-rim" r="23"/>
      <g class="gate-symbol">${gate}</g>
      <path class="gate-cross" d="m-7-7 14 14m0-14-14 14"/>
      <g class="gate-pass">${check(0,0,1.2)}</g>
    </g>
    <g class="result-art">${object}</g>
  </svg>`;
}
