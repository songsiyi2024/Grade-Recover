// A small night view of Boya Pagoda, drawn entirely in the page.
export function Lake() {
  const roofs = Array.from({length: 13}, (_, i) => {
    const y = 37 + i * 7 + i * i * .13;
    const w = 11 + i * 1.02;
    return <g key={i} transform={"translate(418 " + y + ")"}>
      <rect x={-w*.61} width={w*1.22} height={i === 12 ? 27 : 12} fill="#563e4b" />
      <rect x={-w*.55} width={w*.64} height={i === 12 ? 27 : 12} fill="#ac6f5e" />
      <path d={"M-" + w + " 0 Q-8 0 0 " + (i ? -5 : -9) + " Q9 0 " + w + " 0 L" + (w-4) + " 3 H-" + (w-4) + "Z"} fill="#28263d" />
      <path d={"M-" + w + " 0 Q-9 0 0 " + (i ? -5 : -9)} fill="none" stroke="#ffc384" strokeWidth=".9" />
      <path d="M-3 4v3m6-3v3" stroke={i % 3 ? "#ffd78a" : "#512f3b"} strokeWidth="2.2" />
    </g>;
  });
  return <svg className="lake" aria-hidden="true" viewBox="0 0 560 198" fill="none">
    <defs>
      <linearGradient id="sky" x1="0" x2=".16" y2="1">
        <stop stopColor="#2c355d"/><stop offset=".48" stopColor="#716994"/><stop offset=".8" stopColor="#dc8990"/><stop offset="1" stopColor="#ffbd80"/>
      </linearGradient>
      <linearGradient id="reflection" x1="0" x2="0" y2="1">
        <stop stopColor="#b88791"/><stop offset=".3" stopColor="#705e80"/><stop offset="1" stopColor="#354467"/>
      </linearGradient>
      <linearGradient id="dusk"><stop stopColor="#252440" stopOpacity=".78"/><stop offset=".78" stopColor="#252440" stopOpacity="0"/></linearGradient>
    </defs>
    <path fill="url(#sky)" d="M0 0H560V198H0z" />
    {Array.from({ length: 48 }, (_, i) => <circle key={i} cx={(i*127.7)%557} cy={(i*i*67)%82} r={i%5 ? .6 : 1.1} fill="#ffeed9" opacity=".75" />)}
    <circle cx="327" cy="90" r="34" fill="#ffdaad" opacity=".12"/>
    <circle cx="327" cy="90" r="26" fill="#ffebba"/>
    <path fill="#ffc4b0" opacity=".68" d="m188 89 88-3 23 2 38 1-38 1zm89 10 67-2 43 3zm145-40 101-4-28 4-70 1z"/>
    <path d="m240 80q4-1 7 3 1-3 6-4m19-11q3 0 5 3 1-3 4-3m-25 28q4-2 7 2 1-4 5-5" stroke="#292844" strokeWidth="1.5"/>
    <path d="M0 102Q32 79 87 91T140 99Q210 110 240 118L304 132 399 110 450 118 560 70V169H0" fill="#a47788"/>
    <path d="M0 127Q61 100 135 122T267 142L370 131Q402 113 435 122L560 86V161H0Z" fill="#6f5a78"/>
    <path d="M418 21v13" stroke="#28263d" strokeWidth="2"/><circle cx="418" cy="23" r="2.4" fill="#28263d"/>
    {roofs}
    {["#584968","#34304d","#25283f"].map((color,j) =>
      <g key={j} fill={color}>{Array.from({length: 70},(_,i) => {
        const x = i * 8.4;
        const y = 144 + j*7 - (i*13%17) - 40*Math.pow(Math.abs((x-296)/296),2) - (x>466?18:0);
        return <path key={i} transform={"translate("+x+" "+y+")"} d="M-14 55v-39Q-20 9-11 7Q-12 0-6 1Q-2-8 4-3Q12-6 11 6Q19 9 13 17V55Z" />;
      })}</g>)}
    <path d="M0 155H560V198H0Z" fill="url(#reflection)"/>
    <path d="M0 154H560l-75 7 9 2-68 3-14-2-41 1-42-7-115 4-26 7-74-2-114 9Z" fill="#29283e"/>
    {Array.from({length: 54},(_,i) =>
      <path key={i} d={"M"+((i*39.5)%573-20)+" "+(160+(i*i*13)%37)+"h"+(5+i*23%62)} stroke={i%3 ? "#b68c99" : "#1e2b4b"} opacity=".55" />)}
    <path d="M308 159h38m-28 3h16m-22 2h30m-12 3h13m-21 3h14m-28 5h22m-6 3h20m-31 4h12m-2 6h20" stroke="#ffd6a2" strokeWidth="1.5" />
    <path fill="url(#dusk)" d="M0 0H560V198H0Z" />
  </svg>;
}
