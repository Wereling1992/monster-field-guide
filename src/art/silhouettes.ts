/**
 * Six bespoke cyanotype silhouettes, drawn by hand as inline SVG.
 * They are the offline-first skin: every creature is fully playable with
 * these plates before any Pollinations connection exists. Inline markup lets
 * CSS animate the float and glow; ids are prefixed per creature so several
 * plates can live on one page.
 */

const PUDDLE_WISP = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="pw-bg" cx="58%" cy="38%" r="78%">
      <stop offset="0" stop-color="#155483"/><stop offset=".55" stop-color="#0a2e52"/><stop offset="1" stop-color="#041425"/>
    </radialGradient>
    <linearGradient id="pw-body" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4feff"/><stop offset="1" stop-color="#9bdcf5"/>
    </linearGradient>
    <radialGradient id="pw-lure" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#f2ffff"/><stop offset=".4" stop-color="#59e0ff"/><stop offset="1" stop-color="#59e0ff" stop-opacity="0"/>
    </radialGradient>
    <filter id="pw-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#pw-bg)"/>
  <g stroke="#bfefff" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <circle cx="100" cy="98" r="74" fill="none" stroke="#bfefff" stroke-opacity=".2" stroke-dasharray="2 7"/>
  <circle cx="100" cy="98" r="60" fill="none" stroke="#bfefff" stroke-opacity=".1"/>
  <ellipse cx="100" cy="178" rx="58" ry="6" fill="none" stroke="#8fe8ff" stroke-opacity=".35" stroke-width="1.5"/>
  <ellipse cx="100" cy="178" rx="34" ry="3.5" fill="none" stroke="#8fe8ff" stroke-opacity=".22" stroke-width="1.5"/>
  <g class="sil-bob">
    <path d="M96,100 C80,116 76,140 46,150 C42,162 68,172 92,160 C118,146 130,124 130,104 Z" fill="url(#pw-body)" stroke="#0b2f52" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M84,148 C70,156 58,156 48,151" fill="none" stroke="#2f7fb0" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <path d="M102,128 C96,142 86,152 72,158" fill="none" stroke="#2f7fb0" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
    <path d="M86,76 C60,64 54,94 76,102 Z" fill="#9fdcf3" opacity=".5" stroke="#0b2f52" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="126" cy="82" r="34" fill="url(#pw-body)" stroke="#0b2f52" stroke-width="2.5"/>
    <path d="M100,96 C108,112 134,114 152,98" fill="none" stroke="#2f7fb0" stroke-width="2" stroke-linecap="round" opacity=".65"/>
    <path d="M140,102 C148,106 154,104 158,98 M142,112 C150,114 156,112 160,106" fill="none" stroke="#2f7fb0" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
    <circle cx="136" cy="78" r="12" fill="#06213c"/>
    <circle cx="139" cy="74" r="3.6" fill="#eafcff"/>
    <circle cx="136" cy="78" r="16" fill="none" stroke="#59e0ff" stroke-opacity=".7" stroke-width="1.5" stroke-dasharray="3 3"/>
    <path d="M116,50 C110,28 88,22 76,36" fill="none" stroke="#dff8ff" stroke-width="3" stroke-linecap="round"/>
    <circle cx="73" cy="38" r="17" fill="url(#pw-lure)" class="sil-glow"/>
    <circle cx="73" cy="38" r="5" fill="#f4feff"/>
    <path d="M100,108 C106,104 114,104 120,108" fill="none" stroke="#0b2f52" stroke-width="2" stroke-linecap="round" opacity=".55"/>
  </g>
  <g fill="#8fe8ff">
    <circle cx="42" cy="72" r="2.4" opacity=".8"/><circle cx="30" cy="98" r="1.6" opacity=".55"/>
    <circle cx="166" cy="48" r="2" opacity=".7"/><circle cx="176" cy="70" r="1.4" opacity=".5"/>
    <circle cx="54" cy="112" r="1.5" opacity=".5"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#bfefff" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const DRAIN_KOI = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="dk-bg" cx="42%" cy="40%" r="80%">
      <stop offset="0" stop-color="#12507e"/><stop offset=".55" stop-color="#0a2b4e"/><stop offset="1" stop-color="#041322"/>
    </radialGradient>
    <linearGradient id="dk-body" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4feff"/><stop offset="1" stop-color="#93d7f2"/>
    </linearGradient>
    <filter id="dk-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#dk-bg)"/>
  <g stroke="#bfefff" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <g fill="none" stroke="#9fe6ff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round">
    <path d="M28,64 A72,72 0 0 1 74,26"/>
    <path d="M172,136 A72,72 0 0 1 126,174"/>
    <path d="M16,84 A86,86 0 0 1 50,22" stroke-opacity=".2"/>
    <path d="M184,116 A86,86 0 0 1 150,178" stroke-opacity=".2"/>
  </g>
  <g class="sil-bob">
    <path d="M160,92 C180,74 194,80 186,100 C198,108 188,132 164,116 C168,108 166,100 160,92 Z" fill="#bfeeff" opacity=".62" stroke="#0b2f52" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M106,76 C118,54 142,58 148,80 Z" fill="#bfeeff" opacity=".6" stroke="#0b2f52" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M66,100 C82,72 128,64 158,82 C172,90 176,104 168,114 C148,132 108,132 80,120 C68,115 62,108 66,100 Z" fill="url(#dk-body)" stroke="#0b2f52" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M92,112 C84,128 98,140 116,124 Z" fill="#bfeeff" opacity=".7" stroke="#0b2f52" stroke-width="2.5" stroke-linejoin="round"/>
    <g fill="none" stroke="#1f6b9b" stroke-width="2" stroke-linecap="round" opacity=".7">
      <path d="M108,88 q8,8 0,16"/><path d="M122,84 q8,10 0,20"/><path d="M136,88 q7,8 0,16"/><path d="M148,92 q6,7 0,13"/>
    </g>
    <g fill="#1f6b9b" opacity=".55">
      <circle cx="116" cy="96" r="2.2"/><circle cx="130" cy="97" r="2.2"/><circle cx="143" cy="99" r="2"/>
      <circle cx="122" cy="108" r="1.8"/><circle cx="135" cy="108" r="1.8"/>
    </g>
    <path d="M78,102 C66,108 60,120 64,130 M76,110 C68,118 66,126 70,134" fill="none" stroke="#dff8ff" stroke-width="2.6" stroke-linecap="round"/>
    <circle cx="92" cy="94" r="6.5" fill="#06213c"/>
    <circle cx="94" cy="92" r="2.2" fill="#f4feff"/>
    <circle cx="92" cy="94" r="10" fill="none" stroke="#59e0ff" stroke-opacity=".65" stroke-width="1.4" stroke-dasharray="2.5 3"/>
    <path d="M70,102 C78,98 84,98 90,102" fill="none" stroke="#0b2f52" stroke-width="2" stroke-linecap="round" opacity=".6"/>
  </g>
  <g fill="#8fe8ff">
    <circle cx="38" cy="90" r="4" fill-opacity=".25" stroke="#8fe8ff" stroke-width="1.5"/>
    <circle cx="54" cy="146" r="6" fill-opacity=".2" stroke="#8fe8ff" stroke-width="1.5"/>
    <circle cx="164" cy="58" r="3" fill-opacity=".5" class="sil-glow"/>
    <circle cx="176" cy="148" r="2.4" fill-opacity=".5"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#bfefff" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const CREVICE_MITE = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="cm-bg" cx="50%" cy="36%" r="82%">
      <stop offset="0" stop-color="#3f3a5e"/><stop offset=".5" stop-color="#1b2544"/><stop offset="1" stop-color="#08101f"/>
    </radialGradient>
    <linearGradient id="cm-shell" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff4e2"/><stop offset="1" stop-color="#f0b877"/>
    </linearGradient>
    <filter id="cm-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#cm-bg)"/>
  <g stroke="#ffe7c4" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <ellipse cx="100" cy="172" rx="56" ry="7" fill="#000" opacity=".35"/>
  <g class="sil-bob">
    <g fill="none" stroke="#ffe7c4" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".85">
      <path d="M58,100 L38,108 L32,120"/><path d="M54,118 L34,128 L30,140"/><path d="M60,136 L44,148 L42,160"/>
      <path d="M142,100 L162,108 L168,120"/><path d="M146,118 L166,128 L170,140"/><path d="M140,136 L156,148 L158,160"/>
    </g>
    <path d="M86,62 C72,46 58,42 46,48 M114,62 C128,46 142,42 154,48" fill="none" stroke="#ffe7c4" stroke-width="3" stroke-linecap="round"/>
    <circle cx="46" cy="48" r="4.5" fill="#ffb454" class="sil-glow"/><circle cx="154" cy="48" r="4.5" fill="#ffb454" class="sil-glow"/>
    <path d="M100,50 C134,50 154,74 154,106 C154,140 128,158 100,158 C72,158 46,140 46,106 C46,74 66,50 100,50 Z" fill="url(#cm-shell)" stroke="#3d2412" stroke-width="2.8"/>
    <path d="M50,96 C70,86 130,86 150,96 M48,116 C70,108 130,108 152,116 M54,134 C74,128 126,128 146,134 M68,148 C82,144 118,144 132,148" fill="none" stroke="#7a4a20" stroke-width="2.6" stroke-linecap="round" opacity=".75"/>
    <path d="M62,86 C80,74 120,74 138,86" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
    <path d="M78,60 L86,42 L94,60 Z" fill="#ffb454" stroke="#3d2412" stroke-width="2" stroke-linejoin="round"/>
    <path d="M98,56 L106,34 L114,56 Z" fill="#ffd08a" stroke="#3d2412" stroke-width="2" stroke-linejoin="round"/>
    <path d="M116,62 L124,46 L130,64 Z" fill="#ffb454" stroke="#3d2412" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="84" cy="68" r="3.6" fill="#2a1608"/><circle cx="116" cy="68" r="3.6" fill="#2a1608"/>
    <circle cx="85" cy="67" r="1.2" fill="#fff4e2"/><circle cx="117" cy="67" r="1.2" fill="#fff4e2"/>
    <path d="M94,74 q6,5 12,0" fill="none" stroke="#3d2412" stroke-width="2" stroke-linecap="round"/>
  </g>
  <g fill="#ffcf8a">
    <circle cx="36" cy="66" r="2" opacity=".6"/><circle cx="166" cy="76" r="1.6" opacity=".55"/>
    <circle cx="28" cy="92" r="1.4" opacity=".45"/><circle cx="174" cy="56" r="2.2" opacity=".5"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#ffe7c4" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const KERB_GOLEM = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="kg-bg" cx="50%" cy="34%" r="84%">
      <stop offset="0" stop-color="#4a3a58"/><stop offset=".52" stop-color="#1d2240"/><stop offset="1" stop-color="#080f1c"/>
    </radialGradient>
    <linearGradient id="kg-stone" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6ead9"/><stop offset="1" stop-color="#c99363"/>
    </linearGradient>
    <linearGradient id="kg-stone-dark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#d8b592"/><stop offset="1" stop-color="#9c6a42"/>
    </linearGradient>
    <radialGradient id="kg-core" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#fff3d6"/><stop offset=".5" stop-color="#ffb454"/><stop offset="1" stop-color="#ffb454" stop-opacity="0"/>
    </radialGradient>
    <filter id="kg-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#kg-bg)"/>
  <g stroke="#ffe7c4" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <ellipse cx="100" cy="177" rx="66" ry="7" fill="#000" opacity=".38"/>
  <g class="sil-bob">
    <rect x="58" y="146" width="30" height="28" rx="6" fill="url(#kg-stone-dark)" stroke="#2e1c10" stroke-width="2.6"/>
    <rect x="112" y="146" width="30" height="28" rx="6" fill="url(#kg-stone-dark)" stroke="#2e1c10" stroke-width="2.6"/>
    <path d="M40,94 L64,84 L74,112 L66,148 L42,144 L36,116 Z" fill="url(#kg-stone-dark)" stroke="#2e1c10" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M160,94 L136,84 L126,112 L134,148 L158,144 L164,116 Z" fill="url(#kg-stone-dark)" stroke="#2e1c10" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M64,82 L136,82 L146,106 L136,152 L64,152 L54,106 Z" fill="url(#kg-stone)" stroke="#2e1c10" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M84,102 H116 V130 H84 Z" fill="url(#kg-core)" class="sil-glow"/>
    <path d="M78,84 L96,74 L108,86 L128,80" fill="none" stroke="#2e1c10" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>
    <path d="M68,122 L84,116 M118,126 L132,120 M74,142 L90,136 M112,142 L126,138" fill="none" stroke="#2e1c10" stroke-width="2" stroke-linecap="round" opacity=".55"/>
    <rect x="82" y="40" width="48" height="42" rx="8" fill="url(#kg-stone)" stroke="#2e1c10" stroke-width="2.8"/>
    <rect x="88" y="56" width="36" height="9" rx="4.5" fill="#2e1c10"/>
    <circle cx="99" cy="60.5" r="4.6" fill="#ffb454" class="sil-glow"/><circle cx="113" cy="60.5" r="4.6" fill="#ffb454" class="sil-glow"/>
    <path d="M88,40 L94,26 L102,36 L110,22 L116,36 L124,28 L126,42 Z" fill="#ffd08a" stroke="#2e1c10" stroke-width="2.4" stroke-linejoin="round"/>
  </g>
  <g fill="#ffcf8a">
    <circle cx="34" cy="70" r="2.2" opacity=".55"/><circle cx="172" cy="62" r="1.8" opacity=".5"/>
    <circle cx="26" cy="104" r="1.4" opacity=".4"/><circle cx="178" cy="126" r="2" opacity=".45"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#ffe7c4" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const MOSS_MOTH = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="mm-bg" cx="50%" cy="42%" r="82%">
      <stop offset="0" stop-color="#1c5a55"/><stop offset=".52" stop-color="#0b2d3d"/><stop offset="1" stop-color="#05141f"/>
    </radialGradient>
    <linearGradient id="mm-wing" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6ffe6"/><stop offset="1" stop-color="#b9ef8a"/>
    </linearGradient>
    <linearGradient id="mm-body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6ffe6"/><stop offset="1" stop-color="#cfe9a6"/>
    </linearGradient>
    <radialGradient id="mm-spore" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#f6ffe6"/><stop offset=".4" stop-color="#b8ff6e"/><stop offset="1" stop-color="#b8ff6e" stop-opacity="0"/>
    </radialGradient>
    <filter id="mm-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#mm-bg)"/>
  <g stroke="#e6ffd0" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <circle cx="100" cy="100" r="74" fill="none" stroke="#e6ffd0" stroke-opacity=".16" stroke-dasharray="1 8"/>
  <g class="sil-bob">
    <path d="M94,92 C72,56 40,34 18,44 C14,68 30,96 62,106 C76,110 88,104 94,96 Z" fill="url(#mm-wing)" stroke="#0c2c2a" stroke-width="2.6" stroke-linejoin="round" opacity=".96"/>
    <path d="M106,92 C128,56 160,34 182,44 C186,68 170,96 138,106 C124,110 112,104 106,96 Z" fill="url(#mm-wing)" stroke="#0c2c2a" stroke-width="2.6" stroke-linejoin="round" opacity=".96"/>
    <path d="M90,108 C70,118 48,138 44,158 C66,164 90,148 98,122 Z" fill="url(#mm-wing)" stroke="#0c2c2a" stroke-width="2.6" stroke-linejoin="round" opacity=".9"/>
    <path d="M110,108 C130,118 152,138 156,158 C134,164 110,148 102,122 Z" fill="url(#mm-wing)" stroke="#0c2c2a" stroke-width="2.6" stroke-linejoin="round" opacity=".9"/>
    <g fill="none" stroke="#2f6b4f" stroke-width="2" opacity=".65">
      <path d="M88,88 C70,70 48,56 30,54"/><path d="M84,96 C64,88 44,78 28,72"/><path d="M78,102 C60,100 42,96 28,86"/>
      <path d="M112,88 C130,70 152,56 170,54"/><path d="M116,96 C136,88 156,78 172,72"/><path d="M122,102 C140,100 158,96 172,86"/>
      <path d="M90,124 C74,134 62,146 56,156"/><path d="M110,124 C126,134 138,146 144,156"/>
    </g>
    <circle cx="52" cy="78" r="10" fill="#0c2c2a" opacity=".85"/><circle cx="52" cy="78" r="4.5" fill="#b8ff6e" class="sil-glow"/>
    <circle cx="148" cy="78" r="10" fill="#0c2c2a" opacity=".85"/><circle cx="148" cy="78" r="4.5" fill="#b8ff6e" class="sil-glow"/>
    <path d="M92,86 C96,70 104,70 108,86 C112,104 106,126 100,136 C94,126 88,104 92,86 Z" fill="url(#mm-body)" stroke="#0c2c2a" stroke-width="2.6"/>
    <path d="M92,100 H108 M91,110 H109 M93,120 H107" stroke="#2f6b4f" stroke-width="1.8" opacity=".7"/>
    <circle cx="100" cy="78" r="11" fill="url(#mm-body)" stroke="#0c2c2a" stroke-width="2.6"/>
    <circle cx="96" cy="76" r="2.4" fill="#0c2c2a"/><circle cx="104" cy="76" r="2.4" fill="#0c2c2a"/>
    <path d="M96,68 C88,52 76,44 66,40 M104,68 C112,52 124,44 134,40" fill="none" stroke="#e6ffd0" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M66,40 l-6,-6 M70,44 l-8,-1 M134,40 l6,-6 M130,44 l8,-1" stroke="#e6ffd0" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="60" cy="34" r="10" fill="url(#mm-spore)" class="sil-glow"/>
    <circle cx="140" cy="34" r="10" fill="url(#mm-spore)" class="sil-glow"/>
  </g>
  <g fill="#b8ff6e">
    <circle cx="34" cy="120" r="2.4" opacity=".75" class="sil-glow"/><circle cx="24" cy="146" r="1.6" opacity=".55"/>
    <circle cx="168" cy="122" r="2" opacity=".7" class="sil-glow"/><circle cx="176" cy="150" r="1.6" opacity=".5"/>
    <circle cx="114" cy="164" r="1.8" opacity=".6"/><circle cx="86" cy="172" r="1.4" opacity=".5"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#e6ffd0" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const FOG_CAP = `
<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="fc-bg" cx="50%" cy="40%" r="82%">
      <stop offset="0" stop-color="#1d5c52"/><stop offset=".52" stop-color="#0b2c3c"/><stop offset="1" stop-color="#05131e"/>
    </radialGradient>
    <linearGradient id="fc-cap" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f6ffe8"/><stop offset="1" stop-color="#a9e87e"/>
    </linearGradient>
    <linearGradient id="fc-stem" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f2ffe2"/><stop offset="1" stop-color="#c6dfa0"/>
    </linearGradient>
    <radialGradient id="fc-spore" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#f6ffe8"/><stop offset=".4" stop-color="#b8ff6e"/><stop offset="1" stop-color="#b8ff6e" stop-opacity="0"/>
    </radialGradient>
    <filter id="fc-glow" x="-80%" y="-80%" width="260%" height="260%">
      <feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="200" height="200" fill="url(#fc-bg)"/>
  <g stroke="#e6ffd0" stroke-opacity=".08" stroke-width="1">
    <path d="M0,40 H200 M0,80 H200 M0,120 H200 M0,160 H200 M40,0 V200 M80,0 V200 M120,0 V200 M160,0 V200"/>
  </g>
  <g fill="none" stroke="#d8ffe0" stroke-opacity=".22" stroke-width="2" stroke-linecap="round">
    <path d="M22,120 q18,-12 36,0 t36,0" stroke-dasharray="6 7"/>
    <path d="M108,152 q18,-12 36,0 t36,0" stroke-dasharray="6 7"/>
  </g>
  <g class="sil-bob">
    <g fill="none" stroke="#e6ffd0" stroke-width="3.4" stroke-linecap="round" opacity=".9">
      <path d="M78,146 C72,158 74,168 64,174"/><path d="M90,150 C86,164 92,170 84,180"/>
      <path d="M110,150 C114,164 108,170 116,180"/><path d="M122,146 C128,158 126,168 136,174"/>
    </g>
    <path d="M80,98 C80,124 84,144 100,146 C116,144 120,124 120,98 Z" fill="url(#fc-stem)" stroke="#0c2c2a" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M46,100 C46,58 70,36 100,36 C130,36 154,58 154,100 C136,112 118,104 100,106 C82,104 64,112 46,100 Z" fill="url(#fc-cap)" stroke="#0c2c2a" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M60,88 C74,54 126,54 140,88" fill="none" stroke="#2f6b4f" stroke-width="2" opacity=".55" stroke-linecap="round"/>
    <g fill="#1c4a3a" opacity=".8">
      <ellipse cx="72" cy="68" rx="8" ry="5.5" transform="rotate(-18 72 68)"/>
      <ellipse cx="104" cy="52" rx="9" ry="6" transform="rotate(6 104 52)"/>
      <ellipse cx="132" cy="72" rx="7" ry="5" transform="rotate(22 132 72)"/>
    </g>
    <circle cx="70" cy="67" r="2.2" fill="#d8ffb0"/><circle cx="102" cy="51" r="2.4" fill="#d8ffb0"/><circle cx="130" cy="71" r="2" fill="#d8ffb0"/>
    <path d="M46,100 C64,112 82,104 100,106 C118,104 136,112 154,100" fill="none" stroke="#0c2c2a" stroke-width="3" stroke-linecap="round"/>
    <g fill="#0c2c2a">
      <ellipse cx="90" cy="118" rx="5.2" ry="6.6"/><ellipse cx="110" cy="118" rx="5.2" ry="6.6"/>
    </g>
    <circle cx="91.6" cy="116" r="1.8" fill="#f6ffe8"/><circle cx="111.6" cy="116" r="1.8" fill="#f6ffe8"/>
    <path d="M95,131 q5,4 10,0" fill="none" stroke="#0c2c2a" stroke-width="2.2" stroke-linecap="round"/>
    <ellipse cx="86" cy="128" rx="4" ry="2.2" fill="#8fd16a" opacity=".6"/><ellipse cx="114" cy="128" rx="4" ry="2.2" fill="#8fd16a" opacity=".6"/>
  </g>
  <g>
    <circle cx="48" cy="54" r="12" fill="url(#fc-spore)" class="sil-glow"/>
    <circle cx="160" cy="48" r="9" fill="url(#fc-spore)" class="sil-glow"/>
    <circle cx="172" cy="106" r="4" fill="#b8ff6e" opacity=".7"/>
    <circle cx="30" cy="102" r="2.6" fill="#b8ff6e" opacity=".6"/>
    <circle cx="154" cy="136" r="2.2" fill="#b8ff6e" opacity=".55"/>
    <circle cx="44" cy="150" r="2" fill="#b8ff6e" opacity=".5"/>
  </g>
  <path d="M10,10 h12 M10,10 v12 M190,10 h-12 M190,10 v12 M10,190 h12 M10,190 v-12 M190,190 h-12 M190,190 v-12" fill="none" stroke="#e6ffd0" stroke-opacity=".55" stroke-width="1.5"/>
</svg>`;

const PLATES: Record<string, string> = {
  "puddle-wisp": PUDDLE_WISP,
  "drain-koi": DRAIN_KOI,
  "crevice-mite": CREVICE_MITE,
  "kerb-golem": KERB_GOLEM,
  "moss-moth": MOSS_MOTH,
  "fog-cap": FOG_CAP,
};

/** Inline SVG markup for a specimen plate. Unknown ids get a neutral plate. */
export function silhouetteSvg(id: string): string {
  return (
    PLATES[id] ??
    `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect width="200" height="200" fill="#0a2e52"/><circle cx="100" cy="100" r="46" fill="none" stroke="#eafcff" stroke-width="3" stroke-dasharray="6 8"/></svg>`
  );
}

/** Inline SVG markup as a data URI (for preloads, og fallbacks, etc.). */
export function silhouetteDataUri(id: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(silhouetteSvg(id).trim())}`;
}

export const SILHOUETTE_IDS: readonly string[] = Object.keys(PLATES);
