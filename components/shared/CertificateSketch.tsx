const paper = "var(--bg)";
const shade = "url(#cert-pencil)";
const frame = "M175 83 652 49 570 427 90 392Z";
const border = "M213 109 582 86Q576 118 604 121L554 350Q527 346 516 387L161 366Q167 337 137 333L184 147Q208 140 213 109Z";

function Laurel() {
  return <g fill={paper}>
    <path d="M161 364Q36 164 201 38" fill="none" strokeWidth="3"/>
    {[[113,303,-145],[102,264,-115],[97,214,-77],[107,155,-42],[135,103,-17],[163,69,54],
      [115,294,39],[97,226,48],[99,185,43],[115,138,59]].map(([x,y,angle], i) =>
      <g key={i} transform={`translate(${x} ${y}) rotate(${angle})`}>
        <path d="M0 0Q-34-36 7-86 28-36 0 0Z"/>
        <path d="M0 0Q-34-36 7-86 28-36 0 0Z" fill={shade}/>
        <path d="M0 0Q-4-49 7-86M-1-22l-11-21m12 9 11-23M0-45l-7-14" fill="none" strokeWidth="1.1"/>
      </g>)}
  </g>;
}

function Seal() {
  return <g transform="translate(448 297) rotate(9)">
    <path d="M-32 30-53 118-26 101-10 122 4 50 24 118 38 96 63 104 29 22Z" fill={paper}/>
    <path d="M-32 30-53 118-26 101-10 122 4 50 24 118 38 96 63 104 29 22Z" fill={shade}/>
    <path d="M-26 42-42 105M-5 48-12 105M14 50l17 49m-4-57 25 53"/>
    {Array.from({length: 18}, (_,i) => <path key={i} transform={`rotate(${20*i})`}
      d="M-10-47Q0-69 10-47L7-36H-7Z" fill={paper}/>)}
    <circle r="49" fill={paper}/>
    <circle r="45" fill={shade} strokeWidth="1"/>
    <circle r="38" fill={paper} strokeWidth="3"/>
    <circle r="32" strokeDasharray="1 5" fill="none"/>
    <path d="M-19 1-5 15 20-14" strokeWidth="6" fill="none"/>
  </g>;
}

export function CertificateSketch() {
  return <svg viewBox="0 0 730 480" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <defs>
      <pattern id="cert-pencil" patternUnits="userSpaceOnUse" width="14" height="16" patternTransform="rotate(34)">
        <path d="M1 0v16M5-2l1 16m3-12v16m3-19v17" strokeWidth="1.3" opacity=".7"/>
      </pattern>
    </defs>
    <ellipse cx="381" cy="398" rx="334" ry="49" fill={shade} stroke="none" opacity=".38"/>
    <Laurel/>
    <path d="M652 49 705 379 570 427 476 271Z" fill={shade}/>
    <path d="M652 49 705 379 570 427Z" fill="currentColor" opacity=".15"/>
    <path d={frame} fill={paper} strokeWidth="3"/>
    <path d={frame} fill={shade} opacity=".25"/>
    <path d={frame} transform="translate(2 3)" opacity=".6"/>
    <path d={border} strokeWidth="3" fill={paper}/>
    <path d={border} transform="translate(13 9) scale(.965)" strokeWidth="1.2"/>
    <g transform="matrix(1 -.026 -.21 1 210 127)">
      <path d="M65 26h219v19H65Z" fill={shade}/>
      <path d="M104 67h140" strokeWidth="5"/>
      <path d="M13 102h317M14 116h280M13 130h210M13 144h178M13 158h114" strokeWidth="3"/>
      <path d="M9 201q66-56 34-14t29-6q-10 18 13 9t68-1" strokeWidth="3"/>
    </g>
    <Seal/>
  </svg>;
}
