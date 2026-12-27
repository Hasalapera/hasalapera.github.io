import type { PortfolioIllustrations } from "../../lib/content/types";
import { ThemeMediaImage } from "./MediaImage";

const paper = "var(--bg)";
const lines = (n: number) => Array.from({ length: n }, (_, i) => i);

function Laptop() {
  return <g strokeWidth="2" fill={paper}>
    <path d="M90 250 128 76Q129 70 137 70L376 84Q385 85 382 96L347 268 240 330 9 301 8 293Z"/>
    <path d="M90 250 347 268 242 321 8 293M141 83 369 96 336 253 108 237Z"/>
    <path fill="currentColor" d="M124 263 307 278 249 305 69 285Z"/>
    <path stroke={paper} d="M80 280 261 298M91 274 274 292M106 268 292 285"/>
    {lines(13).map(i=><path key={i} stroke={paper} d={`M${134+i*13} ${263+i}l-57 26`}/>)}
    <path d="M145 310 164 301 210 306 192 316M231 96h3" />
    <path strokeWidth="5" fill="none" d="M200 144 168 164 192 186M266 149 292 174 256 194M247 133 212 207"/>
    <path strokeWidth="1" d="M129 113 361 125M146 99h4m4 0h4m4 1h4M123 221 335 238"/>
  </g>;
}

function Desk() {
  return <>
    <path d="M13 320 329 161 714 243 471 437Z" fill={paper}/>
    <path d="M13 320v12l458 118 243-195v-12M472 437v13M28 321l439 111M82 291l380 95 187-142" />
    <g fill="url(#desk-tone)">
      <path d="M37 320 308 214 673 259 458 421ZM13 320v12l458 118 243-195v-12L471 437Z"/>
    </g>
    <g strokeWidth="2">
      <path d="M490 98q7-76 65-54l17 30-15 3q-37-43-50 22Z" fill={paper}/>
      <path d="M416 248Q406 49 508 66Q619 53 641 129L681 255Q663 291 522 317L426 287Z" fill={paper}/>
      <path d="M449 285Q416 46 539 78Q587 91 597 178M526 316l-4-90q-1-27 19-33l83-22q23-3 26 20l13 74M649 196l-113 32-3 78M456 282l-10-83 57 14 6 87Z"/>
      <path d="M505 69q107 10 100 107l-63 18q-27 7-21 55l4 67-93-30-10-100Q410 82 505 69Z" fill="url(#desk-tone)"/>
      <path d="M565 122l13 12-11 17-14-13Z M551 225l2 19m4-21 1 17M531 283q67-5 123-38" />
    </g>
    <g transform="translate(52 132)">
      <path d="M57 104Q-52-2 33 35L58 89Q-5-50 53-7Q81 21 66 88Q80-13 113 19Q129 49 65 94Q114 53 131 73L78 110Z" fill={paper}/>
      <path d="M31 38 59 98 46 1M65 95l38-68M61 98l56-20" />
      <path d="M24 90l85 8-15 68q-33 18-62-8Z" fill={paper}/>
      <path d="M24 90l85 8-15 68q-33 18-62-8Z" fill="url(#desk-tone)"/>
    </g>
    <g transform="translate(115 30) rotate(2)"><Laptop/></g>
    <g transform="translate(183 333) rotate(9)" strokeWidth="2">
      <path fill={paper} d="M0 39Q3-29 44-24L116-23Q154-27 166 37Q173 80 146 69L111 41H54L25 68Q-4 80 0 39Z"/>
      <path fill="url(#desk-tone)" d="M2 20Q17 53 49 32L115 31Q148 52 162 19Q180 96 145 67L110 42H54L25 68Q-10 81 2 20Z"/>
      <path d="M24 4h10V-6h9V4h10v9H43v10h-9V13H24ZM63-8h41"/>
      {[[66,23,10],[99,23,10],[129,-3,4],[140,9,4],[119,9,4],[130,20,4]].map(([x,y,r])=><circle key={x} cx={x} cy={y} r={r}/>)}
    </g>
    <circle cx="458" cy="346" r="41" fill={paper}/>
    <circle cx="458" cy="346" r="41" fill="url(#desk-tone)"/>
    <path d="M429 318q47 6 57 58M425 323q46 9 55 57" strokeWidth="2"/>
    <path strokeDasharray="2 3" d="M433 314q47 5 57 58M420 328q47 9 55 57"/>
  </>;
}

function Bridge() {
  return <>
    <path opacity=".46" d="M36 345 5 280 63 317 29 224 91 296 99 228 123 329M618 323 671 200 657 298 710 247 681 325"/>
    <g transform="translate(413 45) scale(.69)"><Laptop/></g>
    {lines(4).map(i=><g key={i} transform={`translate(${42+i%2*14} ${254-i*34}) rotate(${i%2?3:-3})`} fill={paper}>
      <path d="M14 0 105-30 211-13 129 22 129 47 9 27Q-3 7 14 0Z"/>
      <path d="M129 47 211 10V-13L129 22ZM14 0 129 22M23 4q-8 12 0 25M112 20v23" fill="url(#bridge-tone)"/>
      <path d="M136 27l70-32m-70 39 71-32" strokeWidth=".7"/>
    </g>)}
    <path d="M20 305Q351 118 703 309L694 371 557 358C512 206 206 209 163 366L35 379Z" fill={paper} strokeWidth="2.4"/>
    <path d="M23 318Q351 131 702 322M28 328Q351 141 698 332M126 367C191 174 505 158 592 360M52 343l75 4M592 336l89 9"/>
    <path fill="url(#bridge-tone)" d="M27 325Q351 142 697 330L694 371 557 358C512 206 206 209 163 366L35 379Z"/>
    {lines(21).map(i=>{
      const angle=Math.PI*(i+1)/22;
      return <path key={i} d={`M${360+193*Math.cos(angle)} ${365-113*Math.sin(angle)}l${35*Math.cos(angle)} ${-33*Math.sin(angle)}`}/>;
    })}
    <path strokeDasharray="6 7" d="M129 112Q337-66 566 105"/>
    {lines(15).map(i=><path key={i} opacity=".55" d={`M${109+(i*103)%339} ${372+i*5}q60 -4 ${114-i*4} 0`}/>)}
  </>;
}

function Envelope() {
  return <g strokeWidth="2" transform="rotate(-9 360 230)">
    <path d="M121 180 304 40 518 180V390H121Z" fill="url(#envelope-tone)"/>
    <path d="M160 216V112H473V260L325 340Z" fill={paper}/>
    <path d="M203 153h210m-210 23h164m-164 24h191m-163 23h93" strokeWidth="4"/>
    <path fill={paper} d="M121 180 321 307 518 180V390H121Z"/>
    <path d="M121 390 270 275M518 390 371 275M130 381H504" />
    <path fill="url(#envelope-tone)" d="M121 180 270 275 121 390ZM518 180 371 275 518 390Z"/>
    <path strokeDasharray="7 8" d="M359 320C607 426 615 169 494 263S562 393 604 145"/>
    <g data-plane="">
      <path fill={paper} d="M510 87 697 25 620 166 591 116 561 140 569 100Z"/>
      <path d="M569 100 697 25 591 116 561 140Z" fill="url(#envelope-tone)"/>
    </g>
  </g>;
}

export function Sketch({ kind, asset }: { kind: keyof PortfolioIllustrations; asset?: PortfolioIllustrations["desk"] }) {
  if (asset) return <ThemeMediaImage asset={asset} />;
  return (
    <svg viewBox="0 0 730 480" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <pattern id={kind+"-tone"} width="5" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
          <path d="M1 0v8M4 1v5" strokeWidth=".9" opacity=".52"/>
        </pattern>
      </defs>
      <g id={kind+"-drawing"}>
        {kind === "desk" ? <Desk/> : kind === "bridge" ? <Bridge/> : <Envelope/>}
      </g>
      <use href={"#"+kind+"-drawing"} opacity=".2" transform="translate(1.2 .9)"/>
    </svg>
  );
}
