// Oral-B Live • standalone Lovelace card. No build step or external resources.
// Use the HA theme directly, including on WebViews without CSS light-dark().
const cardStyle = dark => `
:host {display:block}
ha-card {
  --surface:var(--ha-card-background,var(--card-background-color,${dark ? "#1c1e22" : "#fff"}));
  --ink:var(--primary-text-color,${dark ? "#f4f7fb" : "#17242d"});
  --quiet:var(--secondary-text-color,${dark ? "#b0bfce" : "#516570"});
  --rail:${dark ? "#373e47" : "#e3ecf2"};
  --sky:${dark ? "#74d0ff" : "#008dcc"};--glow:${dark ? "#43bfff" : "#62caff"};
  --blue:${dark ? "#82d5ff" : "#006fad"};--pass:${dark ? "#53dda5" : "#11805b"};
  color:var(--ink);background:var(--surface);display:block;overflow:hidden;margin-inline:auto;
  width:min(100%,464px);width:min(100%,464px,calc((100vh - 74px) * 464 / 408));
  width:min(100%,464px,calc((100dvh - 74px) * 464 / 408));
  border-radius:var(--ha-card-border-radius,14px);
  font:400 15px/1.3 Roboto,"Segoe UI",system-ui,sans-serif;font-variant-numeric:tabular-nums;
}
* {box-sizing:border-box}
/* Reserve the HA toolbar and card margins on a square wall display. */
.stage {container-type:inline-size;position:relative;aspect-ratio:464/408;width:100%}
.bb-screen {position:absolute;inset:0;text-align:center;display:flex;flex-direction:column;
  align-items:center;justify-content:center;overflow:hidden}
.message {color:var(--quiet);padding:6cqw;font-size:4.7cqw}
.history-error {position:absolute;top:57cqw;left:0;right:0;text-align:center;color:var(--quiet);font-size:3cqw}
.bb-big {font-weight:650;font-size:calc(18.103cqw * var(--bb-scale,1));line-height:1.08;letter-spacing:-.022em}
.bb-clock {display:flex;align-items:center;justify-content:center;height:1.02em;position:relative}
.bb-clock svg {display:block;height:.76em;flex:none;fill:currentColor}
.bb-clock-value {position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.bb-title {font-weight:550;letter-spacing:-0.166cqw;font-size:5.897cqw;line-height:1.2}
.bb-label {color:var(--quiet);font-size:3.983cqw;line-height:1.3;font-weight:500;letter-spacing:0.016cqw}
.bb-inline {display:inline-flex;gap:1.552cqw;align-items:center;justify-content:center}
.bb-inline svg {width:1em;height:1em}
.bb-mouth {position:absolute;width:82.138cqw;height:82.759cqw;left:50%;top:0.828cqw;transform:translateX(-50%);overflow:visible}
.bb-center {position:absolute;top:42.207cqw;left:50%;transform:translate(-50%,-50%);display:flex;
  flex-direction:column;align-items:center;white-space:nowrap;gap:1.5cqw}
.bb-center .bb-title {font-size:5.069cqw}
.bb-center .bb-pause {color:var(--blue)}
.bb-connection {position:absolute;z-index:1;top:3.414cqw;right:3.8cqw;width:10cqw;
  color:${dark ? "#ffca66" : "#a65a00"}}
.bb-connection svg {display:block;width:100%}
.bb-press {position:absolute;display:flex;flex-direction:column;align-items:center;gap:1.19cqw;
  top:3.414cqw;left:2.69cqw;width:15cqw;color:var(--quiet);font-size:clamp(8px,2.483cqw,12px);
  font-weight:550;letter-spacing:.055em;line-height:1.1}
.bb-bars {display:flex;gap:0.952cqw;height:8.069cqw;align-items:flex-end}
.bb-bars i {width:2.431cqw;background:${dark ? "#52555a" : "#d5d7da"};border-radius:0.724cqw;height:100%}
.bb-bars i:first-child {height:37%}
.bb-bars i:nth-child(2) {height:68%}
.bb-press[data-pressure="low"] i:first-child,.bb-press[data-pressure="high"] i:last-child {background:${dark ? "#ff818b" : "#f65f6d"}}
.bb-press[data-pressure="normal"] i:nth-child(2) {background:${dark ? "#a6fa7c" : "#76d866"}}
.bb-fill {position:absolute;bottom:0;left:0;right:0;height:2.69cqw;background:var(--rail);display:flex}
.bb-fill span {flex:1;display:block;position:relative}
.bb-fill i {display:block;background:var(--sky);height:100%}
.bb-gap {stroke:var(--surface);stroke-width:108}
.bb-lit {stroke:${dark ? "#99e3ff" : "#24afff"};stroke-width:198;
  filter:drop-shadow(0 0 50px var(--glow));animation:bb-breathe .84s ease-in-out infinite}
@keyframes bb-breathe {0%,100% {opacity:.52} 50% {opacity:1}}
@keyframes bb-blink {0%,100%{opacity:1}50%{opacity:.35}}
@keyframes bb-cell {0%,100%{opacity:.28}55%{opacity:1}}
.bb-paused .bb-big {animation:bb-blink 1.35s ease-in-out infinite}
.bb-charge .bb-battery {width:66.207cqw;display:block;margin:4.138cqw 0 5.172cqw}
.bb-charge .bb-big {font-size:14.483cqw;letter-spacing:-.025em}
.bb-charge small {font-size:.64em;letter-spacing:-0.155cqw;margin-left:0.828cqw;font-weight:500}
.bb-charge .bb-pulsing {animation:bb-cell 1.5s ease-in-out infinite}
.bb-unavailable .bb-battery {margin-top:0}
.bb-unavailable .bb-title svg {color:var(--quiet)}
.bb-wake {margin-top:2.6cqw;width:90%;color:var(--quiet);font-size:3.64cqw;line-height:1.4;text-wrap:balance}
.bb-ready .bb-art {width:46.552cqw;height:39.828cqw;margin:2.483cqw 0 3.103cqw;display:block;
  --line:${dark ? "#354e65" : "#35536c"};--skin:${dark ? "#cde3ed" : "#e4f2f7"};
  --shade:${dark ? "#99c3d6" : "#bbdce9"};--hair:${dark ? "#71abc4" : "#5897b1"};
  --tee:${dark ? "#8ebfd4" : "#abd4e4"};--handle:${dark ? "#effaff" : "#f5fbff"};--detail:${dark ? "#294961" : "#33526d"}}
.bb-ready .bb-big {font-size:14.069cqw}
.bb-ready .bb-label {font-size:4.034cqw}
.bb-inline .bb-check {color:var(--pass);stroke-width:3.25;width:1.1em;height:1.1em}
.bb-reason {margin-top:1.759cqw;font-size:3.724cqw;font-weight:500;color:var(--quiet)}
.bb-dial {position:relative;width:46.552cqw;aspect-ratio:1;display:flex;align-items:center;justify-content:center;flex-flow:column;gap:1.034cqw;margin:3.931cqw 0}
.bb-dial svg {position:absolute;inset:0;width:100%;height:100%}
.bb-dial strong {font-size:calc(1cqw * var(--score-size));line-height:1.1;font-weight:650;letter-spacing:-.02em;color:var(--score-ink)}
.bb-total {display:flex;align-items:center;gap:3.103cqw}
.bb-total strong {font-size:9.517cqw;font-weight:600;line-height:1;letter-spacing:-.02em}
.bb-with-tip .bb-dial {width:40cqw;margin:2.5cqw 0}
.bb-tip {max-width:92%;gap:1.15cqw;margin-top:3cqw;font-size:3.7cqw;line-height:1.35;color:var(--quiet);text-wrap:balance}
.bb-tip svg {flex:none;width:1.25em;height:1.25em;color:var(--blue)}
.bb-confetti {position:absolute;inset:0;width:100%;height:100%;pointer-events:none;
  mask-image:radial-gradient(ellipse 29% 42% at center,transparent 58%,#000 89%),
    linear-gradient(to right,#000 15%,transparent 24% 76%,#000 85%),
    linear-gradient(to bottom,#000 2%,transparent 7% 18%,#000 24% 76%,transparent 84% 98%,#000);
  mask-composite:intersect,add}
@media (prefers-reduced-motion:reduce) {
  .bb-lit,.bb-pulsing,.bb-paused .bb-big {animation:none}
}
`;

const BRUSH = `
  <svg class="bb-art" viewBox="-9 0 247 206" aria-hidden="true"
       fill="none" stroke="var(--line)" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round">
    <path d="M25 201L33 174Q38 156 56 152L106 139H154L201 152Q219 157 224 174L232 201Z" stroke="none" fill="var(--tee)"/>
    <path d="M33 174Q38 156 56 152L106 139H154L201 152Q219 157 224 174L232 201M188 201V177M70 201V177"/>
    <path d="M106 113V126Q106 135 100 141C110 166 149 166 160 141Q154 135 154 126V113" fill="var(--skin)"/>
    <path d="M108 119H152V129Q130 148 105 137Q109 131 108 119Z" fill="var(--shade)" stroke="none"/>
    <path d="M86 89C68 92 64 58 76 58Q81 58 86 63M174 89C192 92 196 58 184 58Q179 58 174 63" fill="var(--shade)"/>
    <path d="M83 47Q83 14 130 14Q177 14 177 47V80C177 105 154 127 130 127S83 105 83 80Z" fill="var(--skin)"/>
    <path d="M83 65L77 58C69 23 92 5 129 5C167 5 190 24 183 58L177 65V52
             Q176 41 166 33C141 43 118 26 97 36Q83 42 83 54Z" fill="var(--hair)"/>
    <path d="M101 57Q108 52 117 56M143 56Q152 52 159 57" stroke-width="3.9"/>
    <g fill="var(--line)" stroke="none">
      <circle cx="110" cy="68.5" r="5.6"/><circle cx="150" cy="68.5" r="5.6"/>
    </g>
    <path d="M125 85Q130 88 135 85" stroke-width="3.5"/>
    <path d="M113 97Q130 101 147 97C144 111 120 113 113 97Z" fill="var(--handle)" stroke-width="3.5"/>
    <path d="M6 201L20 151C11 135 13 117 28 116L57 112L66 118Q69 123 61 131L52 140Q48 145 43 148L39 201" fill="var(--skin)"/>
    <g transform="translate(116 102) rotate(-9)">
      <path d="M-50 -4L-8 -3V3L-50 4Z" fill="var(--handle)" stroke-width="3.8"/>
      <rect x="-119" y="-10" width="81" height="20" rx="9" fill="var(--handle)"/>
      <path d="M-57 -3.2A5.2 5.2 0 1 0 -49 -3.2M-53 -6.2V-.7" stroke="var(--detail)" stroke-width="2.6"/>
      <circle r="12" fill="var(--handle)" stroke-width="3.9"/>
      <circle r="6.1" stroke="var(--detail)" stroke-width="3.4" stroke-dasharray=".1 4.69"/>
      <g fill="var(--skin)" stroke-width="3.6" transform="translate(-9 0)">
        <rect x="-99" y="-13" width="10.2" height="23.5" rx="5.1"/>
        <rect x="-88.8" y="-15" width="10.2" height="26" rx="5.1"/>
        <rect x="-78.6" y="-14" width="10.2" height="24.8" rx="5.1"/>
        <rect x="-68.4" y="-12.5" width="10.2" height="22" rx="5.1"/>
      </g>
    </g>
  </svg>
`;

const time = seconds => Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
// Rounded numerals with fixed advances keep the timer steady as digits change.
const numerals = [
  "M18 0C6 0 0 10 0 26S6 52 18 52S36 42 36 26S30 0 18 0ZM18 8C24 8 27.3 14 27.3 26S24 44 18 44S8.7 38 8.7 26S12 8 18 8Z",
  "M20.4 .6C24.1 -.8 27 1.3 27 5V47.6A4.4 4.4 0 0 1 18.2 47.6V10L13 12C8 13.9 5 6.3 10.1 4.3Z",
  "M3 9C10 -2 26 -3 32 6C38 14 34 23 25 31L12 43H31A4.1 4.1 0 0 1 31 51.2H5C.4 51.2 -1.6 46.5 2.4 42.5L19 26C26 19.5 28 15.1 25 11.1C22 6.7 14.4 6.5 9.5 13.4C6.5 17.5 .2 13.4 3 9Z",
  "M4 6.3C12 -2 28 -2.6 33 8C36 15 33 21 27 24.7C34 27 37 33 35 40.3C31 54 11 55.8 2.3 45C-1 40.7 5.1 35.7 8.6 39.5C14.3 46 25.2 45.7 26.6 38.2C27.7 32.2 23.2 29 15.5 29C9.8 29 9.8 21.3 15.5 21.3C23.6 21.3 27 16 24.4 11.3C21.5 6.1 13.3 7 9.6 11.6C6.3 15.4 .5 10 4 6.3Z",
  "M20.6 3.2C24.4 -2.2 31.7 -.4 31.7 5.5V32.4H34.9A4.05 4.05 0 0 1 34.9 40.5H31.7V47.7A4.3 4.3 0 0 1 23.1 47.7V40.5H3C-1.6 40.5 -4 36.3 -1.4 32.7ZM8.1 32.4H23.1V11.4Z",
  "M4 5.3Q4.2 .8 8.6 .8H29A4 4 0 0 1 29 8.8H12L11 19C22 15.3 36 20.6 36 34.5C36 52 14 57.6 2 46C-2 42 3 36 7.7 39.6C15 45.9 27.1 45.4 27.1 34.9C27.1 26.6 18.5 24 9.4 27.9C5.4 29.5 1.9 27.6 2.3 23.6Z",
  "M9.1 22C20 12.6 36 19.2 36 34.6C36 44.6 29 52 18.5 52C6 52 0 43.1 0 27.9C0 10.8 7.8 0 20.2 0C25 0 29.8 1.1 32.5 4C36.1 7.8 31.7 13.4 27.3 10.7C16 3.1 10.1 12.7 9.1 22ZM18.3 25.3C6.2 25.3 6.2 44 18.3 44C30.4 44 30.4 25.3 18.3 25.3Z",
  "M4.6 .8H31C35 .8 36.9 4.3 35 8L14.2 49.5C11.6 54.8 3.6 51.1 6.2 45.7L25 9H4.6A4.1 4.1 0 0 1 4.6 .8Z",
  "M18 0C34.5 0 40 17.2 28 24.4C42 31.2 37.2 52 18 52S-6 31.2 8 24.4C-4 17.2 1.5 0 18 0ZM18 7.5C7.6 7.5 7.6 21.4 18 21.4S28.4 7.5 18 7.5ZM18 28.7C5.6 28.7 5.6 44.4 18 44.4S30.4 28.7 18 28.7Z"
];
function roundedTime(seconds) {
  const label=time(seconds);
  let advance=0, marks="";
  for (const ch of label) {
    if (ch===":") {
      marks+='<circle cx="'+(advance+5)+'" cy="18.2" r="5.45"/><circle cx="'+(advance+5)+'" cy="46.4" r="5.45"/>';
      advance+=19;
    } else {
      marks+='<path transform="translate('+advance+' 0)'+(ch==="9"?' rotate(180 18 26)':'')+'" d="'+numerals[ch==="9"?6:Number(ch)]+'"/>';
      advance+=44;
    }
  }
  const start=label[0]==="1"?6:-3, end=advance-(label.endsWith("1")?16:5);
  const w=end-start;
  return '<span class="bb-clock-value">'+label+'</span><svg aria-hidden="true" fill-rule="evenodd" viewBox="'+start+' -1 '+w+' 54" style="width:'+(w*.76/54)+'em">'+marks+'</svg>';
}
const glyph = (d,props="") => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" '+props+'><path d="'+d+'"/></svg>';
const bolt = glyph("M13.5 2 4.7 14H11L10.3 22 19.7 9.5H13Z",'style="color:var(--pass);fill:currentColor;stroke-width:1.2"');
const paused = glyph("M8 5v14 M16 5v14",'style="stroke-width:5"');
const hue = pct => pct < 50 ? pct*.8 : 40+(Math.min(100,pct)-50)*2.1;

/*
Tooth contours adapted from https://github.com/mtheli/toothbrush-card/blob/main/src/toothbrush-svg.js
Only the path coordinates are used.

MIT License

Copyright (c) 2026 mtheli

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const contours = {
  ur:[
    "m 3816,2201 c 10,-49 -10,-185 -31,-217 -16,-25 -19,-26 -90,-19 -63,6 -79,4 -114,-14 -53,-27 -120,-28 -154,-1 -37,30 -87,122 -90,167 l -2,38 75,5 c 63,4 84,10 126,37 47,30 53,32 119,27 64,-5 72,-3 100,20 27,23 31,23 42,9 7,-9 16,-32 19,-52",
    "m 3767,2512 c 13,-33 18,-72 17,-131 -1,-84 -1,-84 -38,-118 -37,-34 -38,-34 -106,-27 -66,6 -70,5 -113,-26 -37,-26 -58,-33 -110,-37 -61,-5 -67,-4 -90,21 -30,32 -50,100 -50,171 0,59 14,85 45,85 10,0 57,16 104,35 55,23 100,35 132,35 59,0 114,15 144,39 29,24 41,15 65,-47",
    "m 3664,2829 c 33,-60 59,-163 52,-204 -11,-56 -42,-75 -152,-89 -59,-8 -116,-22 -141,-34 -22,-12 -60,-26 -83,-31 -38,-8 -45,-7 -65,14 -30,29 -55,113 -55,182 v 53 h 45 c 40,0 47,4 77,41 l 33,40 57,-6 c 86,-10 106,8 145,135 5,19 50,-33 87,-101",
    "m 3460,3210 c 74,-38 105,-110 98,-234 -5,-89 -33,-160 -67,-171 -11,-3 -37,-1 -58,4 -53,15 -50,16 -99,-34 -47,-49 -65,-53 -122,-29 -49,20 -90,60 -113,109 -25,55 -24,62 16,80 19,9 39,23 46,31 7,9 31,14 66,14 59,0 101,18 123,53 18,30 40,115 40,160 0,44 12,47 70,17",
    "m 3239,3470 c 113,-57 166,-229 117,-377 -25,-74 -52,-95 -134,-102 -48,-5 -76,-13 -96,-29 -51,-39 -97,-24 -127,41 -26,59 -24,68 25,119 59,62 87,138 93,253 2,50 6,96 8,103 6,19 71,14 114,-8"
  ],
  uf:[
    "m 2956,3694 c 68,-45 96,-77 127,-144 28,-62 29,-69 23,-153 -9,-121 -38,-207 -85,-257 -53,-56 -79,-54 -143,12 -27,28 -61,68 -74,88 -24,36 -25,39 -14,126 11,81 7,262 -6,306 -7,23 40,47 92,48 28,0 53,-8 80,-26",
    "m 2672,3794 c 23,-16 55,-46 72,-67 l 31,-39 v -183 c 0,-134 -3,-187 -13,-197 -17,-17 -182,21 -268,61 -96,45 -97,48 -84,248 7,92 13,168 13,169 89,40 106,44 155,41 38,-3 64,-12 94,-33",
    "m 2262,3918 c 21,-6 63,-34 93,-62 l 55,-51 -14,-193 c -8,-116 -19,-198 -26,-207 -10,-12 -38,-14 -164,-9 -167,6 -203,15 -217,53 -6,14 -13,93 -16,176 -5,132 -4,155 12,188 42,89 170,137 277,105",
    "m 1104,3717 29,-13 v -221 c 0,-186 -2,-225 -16,-246 -31,-48 -115,-126 -143,-133 -24,-6 -33,-1 -69,38 -55,61 -76,128 -82,259 -5,99 -4,109 21,161 30,63 88,121 150,149 48,22 70,23 110,6",
    "m 1447,3812 c 61,-20 59,-12 69,-230 8,-163 7,-165 -78,-208 -67,-34 -245,-76 -268,-64 -25,14 -35,134 -23,276 8,99 13,116 37,149 49,64 139,110 191,98 11,-3 43,-12 72,-21",
    "m 1815,3919 c 25,-7 58,-29 89,-60 l 48,-48 -4,-173 c -2,-110 -8,-181 -16,-195 -18,-32 -67,-41 -230,-45 -111,-2 -145,0 -151,11 -9,13 -16,94 -27,291 l -7,115 47,43 c 26,24 61,50 79,57 39,17 118,19 172,4"
  ],
  ul:[
    "m 177,2244 c 35,-24 44,-25 104,-20 57,6 69,4 92,-14 43,-34 93,-50 157,-50 h 60 v -32 c -1,-46 -58,-148 -99,-175 -42,-29 -78,-29 -142,-2 -40,18 -62,21 -115,16 -77,-6 -100,8 -114,68 -18,77 -8,235 14,235 3,0 22,-12 43,-26",
    "m 235,2556 c 27,-19 55,-26 120,-31 62,-5 101,-15 145,-36 33,-15 76,-31 96,-35 45,-8 58,-38 51,-117 -7,-83 -43,-149 -86,-160 -48,-12 -125,8 -177,45 -43,31 -45,31 -95,20 -45,-11 -57,-10 -88,5 -20,10 -41,29 -48,43 -16,32 -17,166 -1,211 11,33 37,79 44,79 2,0 19,-11 39,-24",
    "m 360,2893 c 5,-22 23,-55 39,-72 29,-31 31,-32 93,-25 l 63,6 33,-41 c 28,-35 38,-41 71,-41 33,0 40,-4 45,-26 12,-48 -26,-186 -59,-214 -20,-17 -71,-8 -143,25 -35,16 -82,28 -122,31 -85,7 -144,28 -160,59 -21,39 -8,143 27,213 31,62 96,150 100,135",
    "m 570,3050 c 25,-49 64,-70 131,-70 40,0 58,-5 81,-25 16,-14 38,-25 49,-25 16,0 19,-4 13,-22 -30,-99 -103,-167 -181,-170 -31,-1 -41,5 -69,38 -33,39 -34,39 -106,39 h -73 l -25,50 c -34,69 -36,208 -2,272 23,44 59,74 107,90 l 30,10 12,-74 c 7,-41 22,-91 33,-113",
    "m 800,3436 c 0,-134 34,-239 101,-311 38,-41 41,-49 36,-82 -8,-46 -36,-85 -70,-97 -20,-7 -34,-4 -71,21 -25,17 -43,33 -40,36 -29,-9 -45,-8 -81,6 -56,21 -81,69 -94,173 -7,61 -5,81 12,135 25,77 45,109 89,142 35,27 99,46 130,38 13,-3 17,-15 17,-56"
  ],
  ll:[
    "m 1053,715 c 18,-9 40,-27 51,-41 18,-25 18,-26 -2,-47 -36,-39 -62,-112 -71,-207 -6,-50 -16,-99 -23,-107 -21,-26 -90,-53 -135,-53 -33,0 -48,6 -71,30 -42,42 -66,119 -58,185 9,78 43,180 72,214 23,27 29,29 72,24 26,-3 63,0 82,5 48,14 48,14 83,-3",
    "m 761,934 c 28,-10 60,-13 87,-10 53,7 80,-9 122,-72 57,-86 34,-127 -70,-124 -30,0 -63,-1 -73,-4 -32,-10 -83,-134 -102,-248 -6,-38 -7,-38 -42,-33 -47,8 -61,22 -95,92 -23,49 -28,73 -28,134 0,111 18,197 48,233 42,50 81,58 153,32",
    "m 555,1201 c 114,-8 133,-16 171,-69 15,-20 49,-59 75,-87 80,-86 70,-132 -23,-99 -54,19 -128,18 -156,-2 -38,-26 -62,-88 -74,-194 L 536,650 h -29 c -62,0 -137,68 -200,181 -48,86 -60,141 -43,205 33,123 97,193 166,178 14,-3 70,-9 125,-13",
    "m 280,1454 c 33,-14 45,-14 70,-4 20,8 49,10 87,5 48,-6 63,-13 89,-41 34,-35 62,-105 66,-164 3,-35 3,-35 -37,-34 -22,1 -72,5 -111,9 l -71,8 -40,-36 c -37,-33 -56,-67 -83,-140 -9,-27 -10,-27 -39,-13 -64,34 -109,133 -118,261 -5,73 -3,83 17,109 25,31 72,55 107,56 13,0 41,-7 63,-16",
    "m 337,1759 c 72,-13 123,-47 123,-83 0,-12 6,-30 14,-41 20,-31 28,-73 20,-122 l -7,-45 -54,7 c -35,4 -65,2 -84,-5 -23,-10 -36,-10 -60,0 -66,28 -170,3 -198,-48 -7,-13 -15,-4 -36,43 -15,33 -29,76 -32,96 -14,98 63,176 197,199 25,4 47,8 49,9 2,0 33,-4 68,-10"
  ],
  lf:[
    "m 1795,439 c 60,-6 120,-15 133,-20 l 25,-10 -6,-107 C 1937,128 1904,51 1831,29 1757,7 1679,73 1649,184 c -16,59 -8,244 11,256 19,12 6,12 135,-1",
    "m 1476,495 c 43,-8 93,-25 113,-38 l 35,-24 2,-144 c 2,-129 0,-146 -18,-171 -23,-34 -67,-58 -103,-58 -64,0 -139,76 -162,163 -13,53 -18,268 -6,280 10,11 55,8 139,-8",
    "m 1237,611 c 77,-56 83,-70 76,-179 -3,-53 -1,-128 5,-166 13,-80 9,-89 -53,-117 -91,-42 -161,-10 -205,93 -20,47 -22,63 -16,144 8,115 27,180 65,222 38,41 74,42 128,3",
    "m 2256,446 c 17,-13 19,-27 19,-133 0,-116 -1,-119 -35,-182 -45,-82 -90,-110 -150,-92 -78,23 -110,95 -117,267 l -6,122 41,7 c 48,8 166,22 203,24 14,0 34,-5 45,-13",
    "m 2581,498 c 17,-31 6,-242 -14,-290 C 2517,90 2431,42 2353,90 c -62,37 -68,58 -64,209 2,104 6,140 18,153 20,23 88,48 154,58 93,13 107,12 120,-12",
    "m 2803,623 c 39,-42 56,-92 67,-200 13,-122 -2,-183 -59,-243 -32,-34 -44,-40 -80,-40 -43,0 -107,27 -130,53 -9,12 -10,33 -1,98 7,47 8,118 5,168 l -7,87 57,52 c 68,62 105,69 148,25"
  ],
  lr:[
    "m 3014,724 c 58,-1 73,-5 87,-23 26,-32 57,-121 70,-199 10,-60 9,-73 -11,-124 -36,-96 -93,-126 -181,-96 -76,25 -85,39 -92,130 -7,96 -28,169 -64,216 -24,31 -24,34 -8,58 21,33 73,56 105,47 14,-4 56,-8 94,-9",
    "m 3277,940 c 40,-24 58,-58 72,-141 18,-107 14,-171 -15,-245 -29,-71 -68,-107 -113,-102 -22,3 -26,11 -38,73 -15,73 -53,167 -80,197 -12,13 -30,17 -77,16 -90,-2 -106,5 -106,51 0,26 9,51 29,78 44,60 66,73 120,67 28,-4 61,0 86,10 55,20 84,19 122,-4",
    "m 3570,1201 c 40,-29 81,-120 87,-192 5,-60 2,-70 -36,-145 -65,-130 -143,-204 -215,-204 -27,0 -29,5 -41,124 -7,79 -40,153 -76,171 -37,19 -107,19 -154,0 -20,-9 -45,-13 -56,-10 -37,12 -20,56 50,126 25,25 57,61 70,79 32,43 75,60 158,61 37,1 82,5 98,9 40,11 85,4 115,-19",
    "m 3750,1758 c 63,-19 117,-64 135,-113 20,-52 16,-82 -22,-167 l -26,-59 -32,31 c -44,43 -100,55 -160,34 -36,-12 -53,-13 -80,-4 -19,6 -54,8 -83,4 -46,-6 -50,-5 -55,17 -12,42 -7,105 8,125 8,10 15,27 15,37 1,92 152,140 300,95",
    "m 3756,1464 c 57,-27 73,-59 69,-136 -7,-123 -52,-234 -108,-268 -40,-25 -47,-25 -47,-2 0,32 -50,120 -87,153 -36,31 -38,31 -107,24 -39,-4 -89,-8 -111,-9 l -40,-1 2,44 c 3,53 48,148 83,173 34,24 112,34 158,19 31,-10 43,-10 72,3 45,20 74,20 116,0"
  ],
};
function pastel(percent, dark) {
  const stops=[[255,134,182],[255,168,122],[255,201,101],[255,235,102],[217,245,110],[166,250,124]];
  const position=percent*(stops.length-1)/100;
  const index=Math.min(stops.length-2,Math.floor(position));
  const rgb=stops[index].map((v,i)=>Math.round(v+(stops[index+1][i]-v)*(position-index)));
  return dark ? rgb : rgb.map((v,i)=>Math.round(v*.95+[160,114,73][i]*.05));
}

// The entity registry uses stable, untranslated keys even when the owner renames a sensor.
const DOMAIN = "oralb_live";
const DEFAULTS = {num_sectors:4, confetti_threshold:80, rssi_threshold:-80};
const RSSI_MAX_AGE_MS = 30000;
// Match AWAKE_STATES in the integration. A freshly advertising docked brush
// is also a candidate for a direct connection.
const AWAKE_STATES = new Set([
  "initializing", "idle", "running", "charging", "setup", "selection_menu",
  "session_summary", "post_brushing_summary",
]);
const LAYOUTS = {
  4: ["lower_left", "lower_right", "upper_left", "upper_right"],
  6: ["lower_left", "lower_front", "lower_right", "upper_right", "upper_front", "upper_left"],
};
const EN = {
  device: "Brush device", choose: "Select an Oral-B Live toothbrush", missing: "Toothbrush unavailable",
  sectors: "Sectors", order: "Sector order", up: "Move up", down: "Move down",
  follows: "The brush’s sector count takes priority when available.",
  threshold: "Confetti above", confirmed: "Confirmed scores only",
  invalid: "Choose 4 or 6 sectors, use each sector once and set a threshold from 0 to 100.",
  charging: "Charging", target: "Target time", start: "Start brushing", paused: "Paused",
  unavailable: "Unavailable", wake: "The brush may be asleep. Press the on/off button to wake it.",
  disconnected: "Direct Bluetooth connection lost. Waiting for live data.",
  stalled: "Bluetooth is connected, but live pressure readings have stopped.",
  estimated: "Estimated",
  broadcast: "No direct connection. Only Bluetooth broadcasts are available.",
  weakSignal: rssi => `Weak signal on the last Bluetooth broadcast (${rssi} dBm). Direct connection active.`,
  signalThreshold: "Weak signal at or below", signalHint: "Uses Bluetooth broadcasts from the last 30 seconds.",
  invalidSignal: "Choose a whole number from −127 to −1 dBm for the signal threshold.",
  pressure: "PRESSURE", low: "Pressure too low", normal: "Pressure just right", high: "Pressure too high",
  unknown: "Pressure unknown", elapsed: "Brushing time", prompt: "Pacer prompt",
  upper_left: "Upper left", upper_front: "Upper front", upper_right: "Upper right",
  lower_left: "Lower left", lower_front: "Lower front", lower_right: "Lower right",
  complete: "Session complete", score: "Score", pending: "Waiting for score…", provisional: "Provisional",
  longer: t => `Brush ${t} longer next time.`,
  ease: t => `Ease off a little. Pressure was high for ${t}.`,
  firmer: t => `Press a little more. Pressure was low for ${t}.`,
  noLive: "No live data", partial: "Insufficient live data", noScore: "Score unavailable",
  noHistory: "Session history unavailable",
};
const NL = {
  device: "Tandenborstel", choose: "Kies een Oral-B Live-tandenborstel", missing: "Tandenborstel niet beschikbaar",
  sectors: "Sectoren", order: "Volgorde van de sectoren", up: "Omhoog", down: "Omlaag",
  follows: "Het aantal sectoren van de borstel heeft voorrang als het bekend is.",
  threshold: "Confetti bij een score boven", confirmed: "Alleen bij een bevestigde score",
  invalid: "Kies 4 of 6 sectoren, gebruik elke sector één keer en kies een drempel van 0 tot 100.",
  charging: "Opladen", target: "Poetsdoel", start: "Begin met poetsen", paused: "Gepauzeerd",
  unavailable: "Niet beschikbaar", wake: "De borstel staat mogelijk in de slaapstand. Druk op de aan-uitknop om hem te activeren.",
  disconnected: "Directe Bluetooth-verbinding verbroken. Wachten op livegegevens.",
  stalled: "Bluetooth is verbonden, maar er komen geen drukmetingen meer binnen.",
  estimated: "Geschat",
  broadcast: "Geen directe verbinding. Alleen Bluetooth-uitzendingen beschikbaar.",
  weakSignal: rssi => `Zwak signaal bij de laatste Bluetooth-uitzending (${rssi} dBm). Directe verbinding actief.`,
  signalThreshold: "Zwak signaal bij of onder", signalHint: "Gebruikt Bluetooth-uitzendingen van de laatste 30 seconden.",
  invalidSignal: "Kies voor de signaaldrempel een geheel getal van −127 tot −1 dBm.",
  pressure: "DRUK", low: "Te weinig druk", normal: "Goede druk", high: "Te veel druk",
  unknown: "Druk onbekend", elapsed: "Poetstijd", prompt: "Poetssector",
  upper_left: "Linksboven", upper_front: "Voortanden boven", upper_right: "Rechtsboven",
  lower_left: "Linksonder", lower_front: "Voortanden onder", lower_right: "Rechtsonder",
  complete: "Poetsbeurt voltooid", score: "Score", pending: "Wachten op score…", provisional: "Voorlopig",
  longer: t => `Poets de volgende keer ${t} langer.`,
  ease: t => `Druk iets minder hard. De druk was ${t} te hoog.`,
  firmer: t => `Druk iets harder. De druk was ${t} te laag.`,
  noLive: "Geen livegegevens", partial: "Onvoldoende livegegevens", noScore: "Score niet beschikbaar",
  noHistory: "Poetsgeschiedenis niet beschikbaar",
};
function language(hass) {
  return /^nl(?:[-_]|$)/i.test(hass?.language || hass?.locale?.language || navigator.language) ? NL : EN;
}

function orderFor(config, n) {
  return (config.num_sectors === n ? config.sector_order : config["sector_order_" + n]) ?? LAYOUTS[n];
}

function normalize(config, tr) {
  const result = {...DEFAULTS, ...config};
  const valid = [4, 6].every(n => {
    const order = orderFor(result, n);
    return Array.isArray(order) && order.length === n && LAYOUTS[n].every(key => order.includes(key));
  });
  const threshold = result.confetti_threshold;
  if (!valid || ![4, 6].includes(result.num_sectors) || !Number.isInteger(threshold) ||
      threshold < 0 || threshold > 100) throw new Error(tr.invalid);
  if (!Number.isInteger(result.rssi_threshold) || result.rssi_threshold < -127 ||
      result.rssi_threshold > -1) throw new Error(tr.invalidSignal);
  return result;
}

function registry(hass, device) {
  const ids = {};
  for (const [id, entry] of Object.entries(hass.entities || {})) {
    if (entry.device_id !== device || !id.startsWith("sensor.") ||
        (entry.platform && entry.platform !== DOMAIN)) continue;
    if (entry.translation_key) ids[entry.translation_key] = id;
  }
  return ids;
}

const numeric = value => value !== "" && value != null && Number.isFinite(Number(value)) ? Number(value) : null;
function seconds(sensor) {
  const value = numeric(sensor?.state);
  const factor = {ms: .001, s: 1, min: 60, h: 3600}[sensor?.attributes?.unit_of_measurement] ?? 1;
  return value !== null && value >= 0 ? Math.round(value * factor) : null;
}

function readings(hass, ids) {
  const entity = key => hass.states[ids[key]];
  const brush = entity("toothbrush_state");
  const target = entity("routine_length") || entity("target_duration");
  const count = entity("number_of_sectors");
  const times = target?.attributes?.sector_times_seconds ?? count?.attributes?.sector_times_seconds;
  const schedule = Array.isArray(times) && times.length && times.every(t => Number.isInteger(t) && t > 0)
    ? times : null;
  const goal = numeric(target?.attributes?.target_duration_seconds) || seconds(target) ||
    numeric(count?.attributes?.target_duration_seconds) || schedule?.reduce((a,b) => a+b, 0);
  const sector = entity("sector");
  const pressure = entity("pressure");
  let level = pressure?.state;
  // A clear advertisement flag cannot distinguish insufficient from correct pressure.
  if (!["low","normal","high"].includes(level) || pressure?.attributes?.assumed_state ||
      (pressure?.attributes?.source === "advertisement" && level !== "high")) level = "unknown";
  const last = entity("last_session");
  const state = brush?.state;
  const attrs = brush?.attributes || {};
  const assumed = !!attrs.assumed_state;
  const expectLive = !assumed && AWAKE_STATES.has(state) && attrs.connection_mode === "live";
  const direct = expectLive && attrs.live_connection === true && attrs.data_source === "direct_brush";
  return {
    state, assumed,
    directMode: attrs.connection_mode === "live",
    disconnected: expectLive && attrs.live_connection === false,
    broadcastOnly: attrs.data_source === "advertisement",
    stalled: direct && state === "running" && attrs.live_pressure_stale === true,
    rssi: direct ? numeric(attrs.rssi) : null,
    rssiReadAt: direct && typeof attrs.rssi_read_at === "string" ? Date.parse(attrs.rssi_read_at) : null,
    time: seconds(entity("brushing_time") || entity("time")),
    pressure: level, battery: numeric(entity("battery")?.state),
    goal: Number.isInteger(goal) && goal > 0 ? goal : null,
    count: numeric(count?.state) || schedule?.length, schedule,
    sector: Number(/^sector_([1-6])$/.exec(sector?.state)?.[1]) || null,
    sectorTime: numeric(sector?.attributes?.sector_timer_seconds) ?? seconds(entity("sector_timer")),
    revision: entity("history_revision")?.state,
    last: Date.parse(last?.state) || null, duration: numeric(last?.attributes?.duration_seconds),
  };
}

// A sector indicates a timed prompt only. Personal ordering maps it to a drawing.
function pacer(data, config) {
  const n = [4,6].includes(data.count) ? data.count : config.num_sectors;
  const order = orderFor(config, n);
  const t = data.time;
  if (!data.goal || t == null) return {order, index:-1, fractions:order.map(() => null)};
  const schedule = data.schedule?.length === n && data.schedule.reduce((a,b) => a+b, 0) === data.goal
    ? data.schedule : Array(n).fill(data.goal / n);
  let index = 0, offset = t;
  if (data.sector && data.sector <= n && (!data.count || data.count === n)) {
    index = data.sector - 1;
    offset = data.sectorTime ?? t - schedule.slice(0,index).reduce((a,b) => a+b, 0);
  } else {
    while (index < n-1 && offset >= schedule[index]) offset -= schedule[index++];
  }
  const fraction = Math.max(0, Math.min(1, offset / schedule[index]));
  return {order, index, fractions: order.map((_,i) => i < index ? 1 : i === index ? fraction : 0)};
}

const PARTS = {
  ...contours, ufL:contours.uf.slice(3), ufR:contours.uf.slice(0,3),
  lfL:contours.lf.slice(0,3), lfR:contours.lf.slice(3),
};
const GROUPS = {
  4: {upper_left:["ul","ufL"], upper_right:["ur","ufR"], lower_left:["ll","lfL"], lower_right:["lr","lfR"]},
  6: {upper_left:["ul"], upper_front:["uf"], upper_right:["ur"], lower_left:["ll"], lower_front:["lf"], lower_right:["lr"]},
};

function teeth({order, index}, tr) {
  const groups = GROUPS[order.length];
  const defs = order.map((zone, i) => {
    const paths = groups[zone].flatMap(k => PARTS[k]).map(d => `<path d="${d}Z"/>`).join("");
    return `<g id="sector-${i}">${paths}</g>`;
  }).join("");
  const segments = order.map((zone, i) => `<g data-zone="${i}">
    <use href="#sector-${i}" stroke="var(--rim)" stroke-width="33"/>
    <use href="#sector-${i}" fill="currentColor" stroke="var(--edge)" stroke-width="16" paint-order="stroke"/>
  </g>`);
  const marker = index < 0 ? "" : `<g fill="none">
    <use class="bb-lit" href="#sector-${index}"/><use class="bb-gap" href="#sector-${index}"/>
  </g>${segments.splice(index,1)[0]}`;
  const label = index < 0 ? 'aria-hidden="true"' : `role="img" aria-label="${tr.prompt} · ${tr[order[index]]}"`;
  return `<svg class="bb-mouth" viewBox="-11 -11 414 417" ${label}>
    <defs>${defs}</defs><g transform="translate(0 395) scale(.1 -.1)" stroke-linejoin="round">
      ${segments.join("")}${marker}
    </g></svg>`;
}

function liveLayout(prompt, stopped, tr) {
  const sector = tr[prompt.order[prompt.index]] || "";
  const status = stopped ? `<span class="bb-inline bb-pause">${paused}${tr.paused}</span>` : sector;
  return `<div class="bb-screen bb-live ${stopped ? "bb-paused" : ""}">
    ${stopped ? "" : `<div class="bb-press" role="img">
      <div class="bb-bars"><i></i><i></i><i></i></div>${tr.pressure}</div>`}
    ${teeth(prompt,tr)}
    <div class="bb-center">
      <div class="bb-big bb-clock" role="timer"></div>
      ${status ? `<div class="bb-title">${status}</div>` : ""}
    </div>
    ${prompt.index < 0 ? "" : `<div class="bb-fill" role="progressbar" aria-label="${tr.elapsed}">
      <span><i></i></span></div>`}
  </div>`;
}

// Keep the pulsing outline in place across timer and pressure updates.
function updateLive(stage, data, prompt, tr, dark) {
  const clock = stage.querySelector(".bb-clock");
  const t = data.time;
  const label = t == null ? "—" : time(t);
  if (clock.dataset.value !== label) {
    clock.dataset.value = label;
    clock.innerHTML = t == null ? label : roundedTime(t);
    clock.style.setProperty("--bb-scale", t >= 6000 ? .7 : t >= 600 ? .84 : 1);
    clock.setAttribute("aria-label", tr.elapsed+" "+label);
  }
  const pressure = stage.querySelector(".bb-press");
  if (pressure && pressure.dataset.pressure !== data.pressure) {
    pressure.dataset.pressure = data.pressure;
    pressure.setAttribute("aria-label", tr[data.pressure]);
  }
  for (const zone of stage.querySelectorAll("[data-zone]")) {
    const fraction = prompt.fractions[zone.dataset.zone];
    if (zone.dataset.fraction === String(fraction)) continue;
    zone.dataset.fraction = String(fraction);
    const rgb = fraction == null ? null : pastel(fraction * 100, dark);
    const tint = weight => rgb ? "rgb("+rgb.map(v => Math.round(v*weight+255*(1-weight))).join(",")+")" : "var(--rail)";
    zone.style.color = tint(1);
    zone.style.setProperty("--rim", tint(.73));
    zone.style.setProperty("--edge", tint(.46));
  }
  const progress = stage.querySelector(".bb-fill");
  if (progress) {
    const value = Math.min(t, data.goal);
    progress.setAttribute("aria-valuemax", data.goal);
    progress.setAttribute("aria-valuenow", value);
    progress.querySelector("i").style.width = (100 * value / data.goal) + "%";
  }
}

function connectionWarning(message, broadcast) {
  const icon = broadcast ? "M2 8l16 16-8 7V2l8 7L2 25" :
    "M12 12v17M7 7a7 7 0 0 0 0 10M17 7a7 7 0 0 1 0 10M4 3a12 12 0 0 0 0 18M20 3a12 12 0 0 1 3 10";
  return `<span class="bb-connection ${broadcast ? "bb-broadcast" : "bb-weak-signal"}" role="img"
      aria-label="${message}" title="${message}">
    <svg viewBox="0 0 38 34" aria-hidden="true">
      ${broadcast ? "" : '<circle cx="12" cy="12" r="3" fill="currentColor"/>'}
      <path d="${icon}" stroke="currentColor" fill="none"
        stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M25 14a2 2 0 0 1 3.5 0l9 15.5a2 2 0 0 1-1.75 3H17.8a2 2 0 0 1-1.75-3Z"
        fill="currentColor" stroke="var(--surface)" stroke-width="3" paint-order="stroke"/>
      <path d="M26.75 20v5m0 4h.01" stroke="var(--surface)" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  </span>`;
}

function batteryScreen(value, tr, dark, unavailable = false) {
  const pct = !unavailable && value != null && value >= 0 && value <= 100 ? Math.round(value) : null;
  const filled = pct == null ? 0 : Math.max(1, Math.ceil(pct / 10));
  const h = hue(pct);
  const color = dark ? `hsl(${h} 77% 59%)` : `hsl(${h} 76% 43%)`;
  let bars = "";
  for (let i=0; i<10; i++) {
    bars += `<rect x="${19+i*25}" y="18" rx="4" width="20" height="90"
      fill="${i < filled ? color : "var(--rail)"}" class="${pct < 100 && i === filled-1 ? "bb-pulsing" : ""}"/>`;
  }
  const offline = glyph("M3 3l18 18M12 8V2l5 5-2.5 2.5M6 18l6-6v10l5-5");
  return `<div class="bb-screen bb-charge${unavailable ? " bb-unavailable" : ""}">
    ${unavailable ? "" : `<div class="bb-big">${pct == null ? "—" : pct+"<small>%</small>"}</div>`}
    <svg class="bb-battery" viewBox="0 0 302 126" aria-hidden="true">
      <rect x="6" y="5" width="271" height="116" rx="18" stroke="var(--quiet)" fill="none" stroke-width="6"/>
      <path d="M288 43 Q299 43 299 55 V71 Q299 83 288 83Z" fill="var(--quiet)"/>${bars}
    </svg>
    ${pct === 100 ? "" : `<div class="bb-title bb-inline">${unavailable ? offline + tr.unavailable : bolt + tr.charging}</div>`}
    ${unavailable ? `<div class="bb-wake">${tr.wake}</div>` : ""}
  </div>`;
}

function ready(goal, tr) {
  return `<div class="bb-screen bb-ready">
    ${goal ? `<div class="bb-label">${tr.target}</div><div class="bb-big bb-clock">${roundedTime(goal)}</div>` : ""}
    ${BRUSH}<div class="bb-title">${tr.start}</div>
  </div>`;
}

function improvement(row, tr) {
  // Use the same pressure summary that produced the score, including FF29 corrections.
  const {pressure, score} = row;
  const format = seconds => {
    if (!Number.isFinite(seconds) || seconds <= 0) return "";
    return seconds.toLocaleString(tr === NL ? "nl" : "en",
      {maximumFractionDigits:seconds < .1 ? 3 : 1}) + " s";
  };
  let t;
  switch (score.main_loss) {
    case "duration":
      t = format(row.target_duration_seconds - row.duration_seconds);
      return t && tr.longer(t);
    case "high_pressure":
      t = format(pressure?.high_seconds);
      return t && tr.ease(t);
    case "low_pressure":
      t = format(pressure?.low_seconds);
      return t && tr.firmer(t);
    default: return "";
  }
}

function scoreInfo(row, tr, threshold) {
  const {lower, upper, provisional, reason} = row.score || {};
  const value = row.score?.value ?? (lower === upper ? lower : null);
  if (Number.isInteger(value) && value >= 0 && value <= 100 && !reason) {
    return {
      value, label:String(value), confirmed:provisional === false,
      note:provisional ? tr.provisional : row.score.estimated ? tr.estimated : "",
      tip:value < threshold ? improvement(row, tr) : "",
    };
  }
  const observed = row.live_pressure ?? row.pressure;
  const source = observed?.source ?? row.source;
  const quality = row.capture_quality;
  const captured = quality?.motion?.unique_samples > 0 || quality?.pressure?.unique_samples > 0;
  const noLive = !captured && (observed?.direct_issue || ["advertisement","retained_session"].includes(source));
  const partial = ["incomplete_pressure","sparse_pressure","no_three_state_pressure"].includes(reason);
  return {value:null, label:"—", note:noLive ? tr.noLive : partial ? tr.partial : tr.noScore};
}

function complete(seconds, score, tr, dark) {
  const {value, label, note, tip} = score;
  const h = hue(value);
  const ink = value == null ? "var(--quiet)" :
    dark ? `hsl(${h} 86% 74%)` : `hsl(${h} 84% ${value < 40 ? 33 : 23}%)`;
  const ring = dark ? ink : `hsl(${h} 76% 40%)`;
  const check = glyph("M4.5 12.5 10 18 20 6",'class="bb-check"');
  const bulb = glyph("M9 17c0-3-4-4-4-9a7 7 0 0 1 14 0c0 5-4 6-4 9H9Zm0 3h6m-5 3h4");
  return `<div class="bb-screen bb-recap${tip ? " bb-with-tip" : ""}" style="--score-ink:${ink}">
    <div class="bb-title bb-inline">${tr.complete}${check}</div>
    <div class="bb-dial">
      <svg aria-hidden="true" viewBox="0 0 200 200"><g fill="none" stroke-width="10">
        <circle r="93" cx="100" cy="100" stroke="var(--rail)"/>
        ${value > 0 ? `<circle r="93" cx="100" cy="100" stroke="${ring}"
          stroke-linecap="round" transform="rotate(-90 100 100)" pathLength="100" stroke-dasharray="${value} 100"/>` : ""}
      </g></svg>
      <strong style="--score-size:${Math.min(15.52, 52/label.length)}">${label}</strong>
      <div class="bb-label">${tr.score}${value == null ? "" : " / 100"}</div>
    </div>
    <div class="bb-total"><span class="bb-label">${tr.elapsed}</span><strong class="bb-clock">${roundedTime(seconds)}</strong></div>
    ${tip ? `<div class="bb-tip bb-inline">${bulb}<span>${tip}</span></div>` : ""}
    ${note ? `<div class="bb-reason">${note}</div>` : ""}
  </div>`;
}

function confetti(recap, dark) {
  const canvas = document.createElement("canvas");
  canvas.className = "bb-confetti";
  canvas.setAttribute("aria-hidden", "true");
  canvas.width = 928;
  canvas.height = 816;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  recap.prepend(canvas);
  const palette={dark:["#79dcff","#a3f697","#ff89ba","#ffcf6a","#b69afa","#45d9be"],
    light:["#198cdc","#68bc58","#fa6896","#ffaf24","#9571e8","#18bc9f"]};
  const rand=(min,max)=>min+Math.random()*(max-min);
  const makeBurst=()=>Array.from({length:94},(_,i)=>({
    right:i%2===0,delay:rand(0,.14),vx:rand(33,500),vy:rand(500,807),
    size:rand(5,9),turn:rand(-10,10),phase:rand(0,6.28),color:Math.floor(i/2)%palette.dark.length,
    dot:i%6===0
  }));
  const duration=1.72;
  let start, cycle = -1, bits, frame;
  function tick(now) {
    if (!canvas.isConnected) return;
    start??=now;
    const elapsed=(now-start)/1000, iteration=Math.floor(elapsed/duration);
    if(iteration!==cycle){cycle=iteration;bits=makeBurst()}
    const time=elapsed-cycle*duration;
    const colors=dark ? palette.dark:palette.light;
    ctx.setTransform(2,0,0,2,0,0);
    ctx.clearRect(0,0,464,408);
    for (const p of bits) {
      const t=time-p.delay;
      if(t<0)continue;
      const progress=(1-Math.exp(-1.6*t))/1.6;
      const dx=-3+p.vx*progress+Math.sin(7*t+p.phase)*8*t;
      const x=p.right?464-dx:dx;
      const y=319-p.vy*t+452*t*t;
      if(y>420 || y< -12)continue;
      ctx.save();
      ctx.globalAlpha=Math.min(1,(duration-time)*4.3);
      ctx.translate(x,y);
      ctx.rotate(p.phase+p.turn*t);
      ctx.fillStyle=colors[p.color];
      const w=p.size;
      if(p.dot) {
        ctx.beginPath();ctx.arc(0,0,w*.45,0,Math.PI*2);ctx.fill();
      } else {
        ctx.scale(.2+.8*Math.abs(Math.cos(t*10+p.phase)),1);
        ctx.fillRect(-w*.39,-w*.82,w*.78,w*1.64);
      }
      ctx.restore();
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}

// Only a motor stop can skip the pause window. A clock stall just freezes
// the display. Only a matching history record can supply the score.
const STALL_MS = 4000;
const HISTORY_CHECK_MS = 21000;
const RECAP_MS = 30000;

class OralBLiveCard extends HTMLElement {
  static getConfigElement() { return document.createElement("oralb-live-card-editor"); }
  static getStubConfig() { return {...DEFAULTS}; }
  getCardSize() { return Math.ceil((this.stage.clientHeight || 408) / 50); }
  getGridOptions() { return {columns:12, rows:"auto"}; }

  constructor() {
    super();
    this.attachShadow({mode:"open"}).innerHTML =
      '<style></style><ha-card><div class="stage"></div></ha-card>';
    this.stage = this.shadowRoot.querySelector(".stage");
    if (!CSS.supports("width","1cqw")) {
      this.resize = new ResizeObserver(([entry]) => {
        this.style.setProperty("--unit", entry.contentRect.width/100 + "px");
      });
    }
    this.request = 0;
    this.motion = matchMedia("(prefers-reduced-motion: reduce)");
    this.refresh = () => this.update(true);
    this.repaint = () => { this.layout = null; this.render(); };
  }

  setConfig(config) {
    const next = normalize(config, language(this._hass));
    if (this.config?.device_id !== next.device_id) this.reset();
    this.config = next;
    this.layout = null;
    this.update();
  }

  set hass(value) {
    const changed = this._hass?.connection !== value.connection;
    this._hass = value;
    if (changed && this.isConnected) this.listen(value.connection);
    this.update(changed);
  }

  listen(connection) {
    this.connection?.removeEventListener("ready", this.refresh);
    this.connection = connection;
    connection?.addEventListener("ready", this.refresh);
  }

  connectedCallback() {
    this.resize?.observe(this.stage);
    this.motion.addEventListener("change", this.repaint);
    this.listen(this._hass?.connection);
    this.update(true);
  }

  disconnectedCallback() {
    this.resize?.disconnect();
    this.motion.removeEventListener("change", this.repaint);
    this.listen(null);
    this.reset();
  }

  reset() {
    this.request++;
    clearTimeout(this.signalExpiry);
    clearTimeout(this.stall);
    clearTimeout(this.checkHistory);
    clearTimeout(this.expire);
    this.stopAnimation?.();
    this.stopAnimation = null;
    this.data = this.run = this.recap = this.layout = this.registry = this.ids = null;
    this.lastShown = null;
  }

  update(force = false) {
    const hass = this._hass;
    if (!this.isConnected || !hass || !this.config) return;
    if (force || !this.ids || this.registry !== hass.entities) {
      this.registry = hass.entities;
      this.ids = registry(hass, this.config.device_id);
    }
    const tr = language(hass);
    const dark = hass.themes?.darkMode ?? matchMedia("(prefers-color-scheme: dark)").matches;
    if (this.tr !== tr || this.dark !== dark) {
      this.tr = tr;
      this.dark = dark;
      this.style.colorScheme = dark ? "dark" : "light";
      const style = cardStyle(dark);
      this.shadowRoot.querySelector("style").textContent = this.resize
        ? style.replace(/(-?[\d.]+)cqw/g, "calc($1 * var(--unit))") : style;
      this.layout = null;
    }
    const old = this.data;
    const data = readings(hass, this.ids);
    if (!force && this.layout && JSON.stringify(old) === JSON.stringify(data)) return;
    const wasAtTarget = this.run?.stopped && this.stoppedAtTarget();
    this.data = data;
    const historyChanged = old && (data.last !== old.last || data.duration !== old.duration ||
      data.revision !== old.revision);
    const motor = data.state === "running" && !data.assumed;
    const menu = data.state === "selection_menu" && !data.assumed;
    const advance = data.time != null && old?.time != null && data.time > old.time;
    const started = motor && (old?.state !== "running" || old.assumed);
    // At docking the timer can reset just before the state leaves "running".
    const tick = motor && data.time > 0 && data.time !== old?.time;
    const wasStopped = this.run?.stopped;
    // In direct mode the motor state and timer arrive independently. A late
    // timer in the menu can finish the stopped run, but cannot restart it.
    const menuTick = menu && old?.state === "selection_menu" && advance &&
      !(data.directMode && (wasStopped || this.recap));
    if (started || tick || menuTick) {
      if (!this.run || (wasStopped && data.time != null && data.time < this.run.live.time)) {
        this.run = {baseline:data.last, duration:data.duration,
          since:Date.now(), live:null};
      }
      // The preceding stop may be published after the motor has started again.
      // A timer that is still advancing cannot belong to that finished record.
      if (data.last && data.last !== this.run.baseline) {
        this.run.baseline = data.last;
        this.run.duration = data.duration;
        this.run.publishedDuringRun = true;
      }
      this.resume(data, started && !wasStopped && old?.time === data.time && data.time > 0);
    } else if (this.run) {
      if (wasStopped || (!motor && !(menu && old?.state === "selection_menu"))) {
        // A final notification can carry the last second after the state
        // sensor reports a stop. A dock's zero timer must not erase the run.
        if (data.time > this.run.live.time) {
          this.run.live = {...this.run.live, time:data.time, sector:null, sectorTime:null};
        }
        if (data.goal && !this.run.live.goal) this.run.live = {...this.run.live, goal:data.goal};
        if (!wasStopped) this.pause();
      } else {
        this.run.live = {...data, time:this.run.live.time};
      }
    }
    if ((this.run?.stopped && wasStopped) || this.recap) {
      if (force || historyChanged || (!wasAtTarget && this.stoppedAtTarget())) this.fetchHistory();
    }
    this.render();
  }

  resume(data, retained) {
    this.request++;
    clearTimeout(this.checkHistory);
    clearTimeout(this.expire);
    clearTimeout(this.stall);
    this.recap = null;
    this.run.stopped = false;
    this.run.historyError = false;
    this.run.live = retained ? {...data, time:0, sector:null, sectorTime:null} : data;
    this.stall = setTimeout(() => {
      this.pause();
      this.render();
    }, STALL_MS);
  }

  stoppedAtTarget() {
    const {state, assumed} = this.data;
    const live = this.run?.live;
    return this.run?.stopped && live.goal > 0 && live.time >= live.goal &&
      !assumed && (["idle","charging","session_summary","post_brushing_summary","charge_forbidden"].includes(state) ||
        (state === "selection_menu" && live.state === "running"));
  }

  pause() {
    if (!this.run || this.run.stopped) return;
    clearTimeout(this.stall);
    this.run.stopped = true;
    if (this.stoppedAtTarget() || (this.data.last && (this.data.last !== this.run.baseline ||
        this.data.duration > this.run.duration))) this.fetchHistory();
    // Also recover when a revision event was missed or the sensor is disabled.
    this.checkHistory = setTimeout(() => this.fetchHistory(), HISTORY_CHECK_MS);
    this.expire = setTimeout(() => {
      this.request++;
      this.run = null;
      this.render();
    }, HISTORY_CHECK_MS + 15000);
  }

  async fetchHistory() {
    const request = ++this.request;
    try {
      const result = await this._hass.callWS({
        type:"call_service", domain:DOMAIN, service:"get_sessions",
        service_data:{device_id:this.config.device_id, limit:1}, return_response:true,
      });
      if (request !== this.request) return;
      const response = result?.response;
      if (response?.schema_version !== 1 || !Array.isArray(response.sessions)) throw new Error();
      const row = response.sessions[0];
      if (!row || typeof row.id !== "string" || !Number.isInteger(row.duration_seconds) ||
          row.duration_seconds <= 0 || !Number.isFinite(Date.parse(row.start))) return;
      if (this.recap) {
        // A later correction may update this row. It must not extend the recap.
        if (row.id === this.recap.id) this.recap = row;
      } else if (this.run?.stopped && this.matches(row)) {
        clearTimeout(this.checkHistory);
        clearTimeout(this.expire);
        this.run = null;
        this.recap = row;
        this.lastShown = {id:row.id, at:Date.now()};
        this.expire = setTimeout(() => {
          this.request++;
          this.recap = null;
          this.render();
        }, RECAP_MS);
      }
    } catch {
      if (request !== this.request || !this.run) return;
      this.run.historyError = true;
    }
    this.render();
  }

  matches(row) {
    const start = Date.parse(row.start);
    const {baseline, duration, since, live} = this.run;
    // Last session and history expose the same UTC start. Late continuations
    // can keep that start and the row ID while extending the duration.
    // HA can omit fractional seconds from the timestamp sensor.
    const second = ms => Math.floor(ms / 1000);
    if (this.data.last && second(start) !== second(this.data.last)) return false;
    if (baseline && second(start) <= second(baseline)) {
      const recent = row.id === this.lastShown?.id && since - this.lastShown.at <= 120000;
      // The panel may have loaded after the first recap. A matching update
      // to Last session and a recorded pause also identify an extended row.
      const extended = row.pauses > 0 && this.data.duration === row.duration_seconds;
      return second(start) === second(baseline) && (recent || extended || this.run.publishedDuringRun) &&
        row.duration_seconds > duration && live.time > duration && row.duration_seconds >= live.time;
    }
    if (!this.data.last) {
      const end = start + 1000 * row.duration_seconds;
      if (end < since - 5000 || start > Date.now() + 5000) return false;
    }
    return true;
  }

  updateConnectionWarning() {
    // Use current connectivity even on a frozen pause or a historical recap.
    // Updating the overlay alone preserves the timer, pulse and confetti.
    clearTimeout(this.signalExpiry);
    const {disconnected, broadcastOnly, stalled, rssi, rssiReadAt} = this.data;
    const age = Date.now() - rssiReadAt;
    const weak = Number.isInteger(rssi) && rssi >= -127 && rssi <= this.config.rssi_threshold &&
      Number.isFinite(rssiReadAt) && age >= 0 && age < RSSI_MAX_AGE_MS;
    const message = disconnected ? (broadcastOnly ? this.tr.broadcast : this.tr.disconnected)
      : stalled ? this.tr.stalled : weak ? this.tr.weakSignal(rssi) : null;
    const warning = this.stage.querySelector(".bb-connection");
    if (!message || !this.config.device_id) {
      warning?.remove();
      return;
    }
    if (warning?.title !== message) {
      warning?.remove();
      this.stage.insertAdjacentHTML("beforeend", connectionWarning(message, disconnected || stalled));
    }
    if (weak) {
      // Other HA updates and screen changes must never extend the reading's lifetime.
      this.signalExpiry = setTimeout(() => this.updateConnectionWarning(), RSSI_MAX_AGE_MS - age);
    }
  }

  render() {
    if (!this.isConnected || !this.data || !this.config) return;
    const tr = this.tr, data = this.data;
    let key, markup, prompt, celebrate = false;
    if (!this.config.device_id) {
      key = "device";
      markup = () => `<div class="bb-screen message">${tr.choose}</div>`;
    } else if (this.recap) {
      const score = scoreInfo(this.recap, tr, this.config.confetti_threshold);
      const duration = this.recap.duration_seconds;
      key = "done" + JSON.stringify([duration,score]);
      markup = () => complete(duration, score, tr, this.dark);
      celebrate = score.confirmed && score.value > this.config.confetti_threshold && !this.motion.matches;
    } else if (!data.state || data.assumed || ["unknown","unavailable","sleeping","transport"].includes(data.state)) {
      // The integration can retain an assumed "charging" state after losing contact.
      key = "unavailable";
      markup = () => batteryScreen(null, tr, this.dark, true);
    } else if (this.stoppedAtTarget()) {
      // Avoid flashing Paused while the confirmed result travels through HA.
      const {live, historyError} = this.run;
      const score = {value:null, label:historyError ? "—" : "…", note:historyError ? tr.noHistory : tr.pending};
      key = "stopped" + live.time + historyError;
      markup = () => complete(live.time, score, tr, this.dark);
    } else if (this.run) {
      const {live, stopped, historyError} = this.run;
      prompt = pacer(live, this.config);
      key = [stopped, prompt.index, prompt.order.join(), historyError].join("/");
      markup = () => liveLayout(prompt, stopped, tr) +
        (stopped && historyError ? `<div class="history-error" role="status">${tr.noHistory}</div>` : "");
    } else if (data.state === "charging") {
      key = "charge" + data.battery;
      markup = () => batteryScreen(data.battery, tr, this.dark);
    } else {
      key = "ready" + data.goal;
      markup = () => ready(data.goal, tr);
    }
    if (this.layout !== key) {
      this.stopAnimation?.();
      this.stopAnimation = null;
      this.layout = key;
      this.stage.innerHTML = markup();
      if (celebrate) this.stopAnimation = confetti(this.stage.querySelector(".bb-recap"), this.dark);
    }
    this.updateConnectionWarning();
    if (prompt) updateLive(this.stage, this.run.live, prompt, tr, this.dark);
  }
}

const EDITOR_STYLE = `
:host {display:block;color:var(--primary-text-color);font:400 15px/1.3 Roboto,"Segoe UI",sans-serif}
* {box-sizing:border-box}
.editor {display:grid;grid-template-columns:minmax(0,1fr);gap:16px}
.device {display:grid;gap:4px;padding:8px 12px;border-radius:5px 5px 0 0;
  background:var(--secondary-background-color);border-bottom:1px solid var(--secondary-text-color);
  color:var(--secondary-text-color);font-size:13px}
select {font:inherit;font-size:16px;min-height:34px;max-width:100%;border:0;
  color:var(--primary-text-color);background:var(--secondary-background-color)}
.flex,li {display:flex;align-items:center;justify-content:space-between;gap:6px}
button {display:grid;place-items:center;min-width:44px;min-height:44px;
  font:inherit;color:var(--primary-color);border:none;background:none;border-radius:8px;cursor:pointer}
button:disabled {opacity:.25;cursor:default}
button:hover:enabled {background:var(--secondary-background-color)}
button[data-n] {width:54px;font:inherit;color:var(--secondary-text-color);background:var(--secondary-background-color)}
button[aria-pressed=true] {color:var(--primary-color);background:color-mix(in srgb,var(--primary-color) 16%,transparent);
  box-shadow:inset 0 0 0 1px var(--primary-color)}
h3,.flex {margin:0;font:500 16px/1.25 Roboto,"Segoe UI",sans-serif}
small {font-size:13px;color:var(--secondary-text-color)}
ol {margin:-8px 0 0;padding:0;list-style:none}
li {gap:3px;padding-block:2px;border-top:1px solid var(--divider-color)}
li:first-child {border-top:none}
li span {flex:auto}
li b {color:var(--secondary-text-color);font-weight:500;min-width:18px}
svg {width:20px;height:20px;flex-shrink:0}
li>svg {margin-right:3px;color:var(--secondary-text-color);cursor:grab}
label.cutoff {display:grid;gap:4px;padding-top:14px;border-top:1px solid var(--divider-color)}
output {color:var(--primary-color);font-variant-numeric:tabular-nums;font-weight:650}
input {width:100%;margin:0;min-height:44px;accent-color:var(--primary-color)}
`;

class OralBLiveEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:"open"});
  }

  setConfig(config) {
    this.config = normalize(config, language(this._hass));
    this.render();
  }

  set hass(hass) {
    const changed = this._hass?.entities !== hass.entities || this._hass?.devices !== hass.devices ||
      this._hass?.language !== hass.language || !this._hass;
    this._hass = hass;
    if (changed) this.render();
  }

  change(patch) {
    const config = {...this.config,...patch};
    this.setConfig(config);
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail:{config}, bubbles:true, composed:true,
    }));
  }

  move(from, to) {
    const order = [...orderFor(this.config, this.config.num_sectors)];
    if (!order[from] || !order[to] || from === to) return;
    order.splice(to, 0, order.splice(from,1)[0]);
    this.change({sector_order:order});
    const row = this.shadowRoot.querySelectorAll("li")[to];
    const button = row.querySelector(from < to ? ".down" : ".up");
    (button.disabled ? row.querySelector("button:enabled") : button).focus({preventScroll:true});
  }

  render() {
    if (!this.config || !this._hass) return;
    const root = this.shadowRoot;
    const tr = language(this._hass);
    const hass = this._hass;
    const {device_id, num_sectors:n, confetti_threshold:threshold, rssi_threshold:rssi} = this.config;
    const order = orderFor(this.config, n);
    const grip = glyph("M9 5h.02M15 5h.02M9 12h.02M15 12h.02M9 19h.02M15 19h.02",'style="stroke-width:3.5"');
    root.innerHTML = `<style>${EDITOR_STYLE}</style>
      <div class="editor">
        <label class="device">${tr.device}<select required></select></label>
        <div>
          <div class="flex">${tr.sectors}
            <div class="flex" role="group" aria-label="${tr.sectors}">
              ${[4,6].map(k => `<button type="button" data-n="${k}" aria-pressed="${n===k}">${k}</button>`).join("")}
            </div>
          </div>
          <small>${tr.follows}</small>
        </div>
        <h3>${tr.order}</h3>
        <ol aria-label="${tr.order}">
          ${order.map((zone,i) => `<li draggable="true">${grip}<b>${i+1}</b><span>${tr[zone]}</span>
            <button type="button" class="up" aria-label="${tr.up} · ${tr[zone]}" ${i===0?"disabled":""}>
              ${glyph("M6 14l6-6 6 6")}</button>
            <button type="button" class="down" aria-label="${tr.down} · ${tr[zone]}" ${i===n-1?"disabled":""}>
              ${glyph("M6 10l6 6 6-6")}</button>
          </li>`).join("")}
        </ol>
        <label class="cutoff" for="threshold">
          <span class="flex">${tr.threshold}<output for="threshold">${threshold}</output></span>
          <input type="range" min="0" max="100" step="1" value="${threshold}" id="threshold">
          <small>${tr.confirmed}</small>
        </label>
        <label class="cutoff" for="rssi">
          <span class="flex">${tr.signalThreshold}<output for="rssi">${rssi} dBm</output></span>
          <input type="range" min="-127" max="-1" step="1" value="${rssi}" id="rssi"
            aria-valuetext="${rssi} dBm">
          <small>${tr.signalHint}</small>
        </label>
      </div>`;
    const select = root.querySelector("select");
    select.add(new Option(tr.choose,""));
    const handles = new Set();
    for (const entry of Object.values(hass.entities || {})) {
      if (entry.device_id && entry.translation_key === "toothbrush_state" &&
          (!entry.platform || entry.platform === DOMAIN)) handles.add(entry.device_id);
    }
    for (const id of handles) {
      const device = hass.devices?.[id];
      select.add(new Option(device?.name_by_user || device?.name || id,id));
    }
    if (device_id && !handles.has(device_id)) select.add(new Option(tr.missing, device_id));
    select.value = device_id || "";
    select.onchange = () => this.change({device_id:select.value});
    for (const button of root.querySelectorAll("[data-n]")) {
      button.onclick = () => {
        const next = Number(button.dataset.n);
        if (next === n) return;
        this.change({num_sectors:next, sector_order:[...orderFor(this.config, next)], ["sector_order_"+n]:[...order]});
      };
    }
    let from = null;
    root.querySelectorAll("li").forEach((row,i) => {
      row.querySelector(".up").onclick = () => this.move(i,i-1);
      row.querySelector(".down").onclick = () => this.move(i,i+1);
      row.ondragstart = event => {
        from = i;
        event.dataTransfer.setData("text/plain", String(i));
      };
      row.ondragover = event => { if (from != null) event.preventDefault(); };
      row.ondragend = () => { from = null; };
      row.ondrop = event => {
        event.preventDefault();
        if (from != null) this.move(from,i);
        from = null;
      };
    });
    for (const [id, key, unit] of [["threshold","confetti_threshold",""], ["rssi","rssi_threshold"," dBm"]]) {
      const slider = root.getElementById(id);
      const output = root.querySelector(`output[for="${id}"]`);
      slider.oninput = () => {
        output.value = slider.value + unit;
        slider.setAttribute("aria-valuetext", output.value);
      };
      slider.onchange = () => this.change({[key]:slider.valueAsNumber});
    }
  }
}

if (!customElements.get("oralb-live-card")) {
  customElements.define("oralb-live-card-editor", OralBLiveEditor);
  customElements.define("oralb-live-card", OralBLiveCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type:"oralb-live-card", name:"Oral-B Live",
    description:language() === NL ? "Poetstijd, druk, sectoren en score." : "Live timer, pressure, sectors and session score.",
  });
}
