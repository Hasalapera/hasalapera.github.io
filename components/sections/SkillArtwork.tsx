// Match the topic, never the shelf's position or a specific portfolio record.
const topics = [
  ["cloud", /\b(cloud|dev ops|devops|infrastructure|deployment|ci cd|containers?)\b/],
  ["mobile", /\b(mobile|android|ios|flutter|react native)\b/],
  ["design", /\b(design|ui ux|ux ui|figma|graphics)\b/],
  ["database", /\b(data bases?|databases?|storage|sql|mysql|postgresql|mongodb|nosql|dbms)\b/],
  ["backend", /\b(back ?end|servers?|server side|apis?|spring boot|node js|django)\b/],
  ["frontend", /\b(front ?end|client side|web|ui|react|angular|vue|html|css)\b/],
  ["tools", /\b(tools?|tooling|utilities|version control|git|linux|github)\b/],
  ["code", /\b(programming|coding|languages?|full ?stack|python|java|typescript|javascript)\b/],
] as const;

function matchTopic(text: string) {
  const words = text.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ");
  return topics.find(([, pattern]) => pattern.test(words))?.[0];
}

const paper = "var(--bg)";
const hatch = "url(#skill-hatch)";

function Drawing({ kind }: { kind: NonNullable<ReturnType<typeof matchTopic>> }) {
  switch (kind) {
    case "frontend":
      return <g transform="matrix(.97 .065 -.43 .88 65 2)">
        <rect x="10" y="12" width="286" height="165" rx="14" fill={hatch}/>
        <rect x="8" y="4" width="286" height="165" rx="14"/>
        <path d="M9 35H294M162 36v132M69 77 41 99l28 20m12 9 26-60m13 11 24 20-28 22" fill="none"/>
        <path d="M181 60h88m-88 21h72m-72 22h89m-89 21h65m-65 22h80"/>
        {[32,51,70].map(x => <circle key={x} cx={x} cy="20" r="4" fill="currentColor"/>)}
      </g>;
    case "backend":
      return <>
        {[77,10].map(y => <g key={y} transform={`translate(16 ${y})`}>
          <path d="M5 46 52 8h143v51l-43 36H5Z" fill={hatch}/>
          <path d="M5 46 52 8h143l-43 38Z"/>
          <rect x="4" y="46" width="149" height="50" rx="8"/>
          <path d="M24 72h3m12 0h27m39 0h2m12 0h2m11 0h2" strokeWidth="7"/>
        </g>)}
        <path d="M245 133C193 99 223 71 259 61Q304 43 305 25C331 81 323 144 245 133Z"/>
        <path d="M231 154Q252 97 298 70Q268 89 245 97" fill={hatch}/>
      </>;
    case "database":
      return <>
        {[98,54,10].map(y => <g key={y} transform={`translate(16 ${y})`}>
          <path d="M15 23v37c1 34 126 32 126 0V23"/>
          <path d="M15 23v37c1 34 126 32 126 0V23" fill={hatch}/>
          <ellipse cx="78" cy="23" rx="63" ry="22"/>
          <path d="M21 49v14m8-12v18" stroke={paper} strokeWidth="3"/>
        </g>)}
        <path d="M188 73h38v46h-38zm82-40h60v43h-60zm0 82h60v43h-60z"/>
        <path d="M226 96h22m22-42h-22v82h22m12-90h29m-29 14h19m-19 68h28m-28 14h18" fill="none"/>
      </>;
    case "tools":
      return <>
        <path d="M94 10 178 94 94 178 10 94Z"/>
        <path d="M70 34l53 53M94 58v63" strokeWidth="7"/>
        <g fill={hatch}><circle cx="94" cy="58" r="10"/><circle cx="94" cy="121" r="10"/><circle cx="123" cy="87" r="10"/></g>
        <path d="M262 84Q244 23 300 23L278 50 305 73 331 47Q333 97 284 104L223 167Q193 176 196 146Z"/>
        <path d="M220 143l54-53" strokeWidth="9" opacity=".45"/>
        <circle cx="213" cy="152" r="4"/>
      </>;
    case "cloud":
      return <>
        <path d="M95 145C5 140 33 43 100 63 137-19 242 12 246 72 330 54 332 148 263 145Z"/>
        <path d="M147 177v-71h-29l57-51 57 51h-30v71Z" fill={hatch}/>
      </>;
    case "mobile":
      return <>
        <rect x="112" y="5" width="126" height="180" rx="20"/>
        <path d="M154 19h42m-84 132h126M93 56q-36 33 0 68m161-68q36 33 0 68M151 89l18 18 34-43" fill="none"/>
        <circle cx="175" cy="168" r="6"/>
      </>;
    case "design":
      return <>
        <rect x="48" y="20" width="215" height="151" rx="8"/>
        <path d="M49 52h214M114 52v119"/>
        <path d="M172 147l16-40 95-97 28 27-96 96Z"/>
        <path d="M188 107l27 26m44-98 28 26M172 147l8-19 12 12Z"/>
      </>;
    case "code":
      return <g fill="none" strokeWidth="10">
        <path d="M125 37 44 96l81 58m107-117 77 59-77 58M199 17l-49 156"/>
      </g>;
  }
}

export function SkillArtwork({ title, names }: { title: string; names: string[] }) {
  const kind = matchTopic(title) ?? matchTopic(names.join(" ")) ?? "code";
  return <svg viewBox="0 0 350 190" data-sketch={kind} fill={paper} stroke="currentColor"
    strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <Drawing kind={kind}/>
  </svg>;
}
