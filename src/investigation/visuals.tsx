export const cctvFrames: [string, string][] = [
  ['10:24:04', 'A blue phone is visible on the window-side table.'],
  ['10:24:07', 'A player wearing jersey 17 approaches the table.'],
  ['10:24:10', 'The player in jersey 17 picks up the phone.'],
  ['10:24:13', 'The player walks away with the phone.'],
]

export function CctvArt({ frame }: { frame: number }) {
  const time = cctvFrames[frame]?.[0] || '10:24:04'
  return (
    <svg
      className="cctv-svg"
      viewBox="0 0 640 280"
      role="img"
      aria-label={`CCTV reconstruction ${time}: ${cctvFrames[frame]?.[1] || ''}`}
    >
      <defs>
        <pattern id="cctvScan" width="4" height="4" patternUnits="userSpaceOnUse">
          <rect width="4" height="1.5" fill="#000000" opacity="0.28" />
        </pattern>
        <radialGradient id="cctvVig" cx="50%" cy="50%" r="65%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#040b09" stopOpacity="0.68" />
        </radialGradient>
      </defs>
      {/* Room background */}
      <rect width="640" height="280" fill="#1b2b27" />
      <rect x="0" y="196" width="640" height="84" fill="#14211e" />
      {/* Rainy window */}
      <rect x="34" y="34" width="215" height="106" fill="#526e6b" stroke="#8aa39d" strokeWidth="4" />
      <path d="M34 87h215M142 34v106" stroke="#b3c7be" strokeWidth="4" />
      {/* Subtle rain streaks on glass */}
      <path d="M62 46l-8 24M98 44l-10 30M180 50l-12 32M218 42l-9 28M78 96l-10 26M196 98l-9 24" stroke="#d9ece7" strokeWidth="1.2" opacity="0.35" />
      {/* Window table */}
      <rect x="92" y="176" width="212" height="16" fill="#705c44" />
      <path d="M112 192v66m170-66v66" stroke="#5d4c38" strokeWidth="10" />
      {/* Blue phone on table before frame 2 */}
      {frame < 2 && (
        <g>
          <rect x="206" y="164" width="30" height="12" rx="3" fill="#4ec2ef" stroke="#dff6ff" strokeWidth="1.2" />
          <circle cx="221" cy="170" r="14" fill="none" stroke="#f5c542" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.85" />
        </g>
      )}
      {/* Player wearing jersey 17 (face obscured by angle/cap shadow) */}
      {frame > 0 && (
        <g transform={`translate(${frame === 1 ? 378 : frame === 2 ? 276 : 458},56)`}>
          {/* Shadow */}
          <ellipse cx="36" cy="196" rx="28" ry="8" fill="#08100e" opacity="0.55" />
          {/* Obscured head */}
          <circle cx="36" cy="30" r="21" fill="#8b6f58" />
          <path d="M16 26 Q36 4 56 26 L56 34 L16 34 Z" fill="#17211f" opacity="0.82" />
          {/* Jersey 17 */}
          <path d="M10 56 H62 L76 146 H-4 Z" fill="#cfc79c" />
          <path d="M10 56 H62 L66 72 H6 Z" fill="#a89e74" opacity="0.5" />
          <text x="36" y="114" fill="#1f2d2a" textAnchor="middle" fontSize="30" fontWeight="800" fontFamily="monospace">
            17
          </text>
          {/* Legs */}
          <path d="M16 146v48m40-48v48" stroke="#7d7a6f" strokeWidth="16" strokeLinecap="round" />
          {/* Arm & picked-up phone */}
          {frame >= 2 && (
            <g>
              <path d="M14 76 L-12 118" stroke="#cfc79c" strokeWidth="12" strokeLinecap="round" />
              <rect x="-32" y="112" width="28" height="14" rx="3" fill="#4ec2ef" stroke="#f5c542" strokeWidth="1.8" />
            </g>
          )}
        </g>
      )}
      {/* Scanlines & vignette */}
      <rect width="640" height="280" fill="url(#cctvScan)" />
      <rect width="640" height="280" fill="url(#cctvVig)" />
      {/* Corner frame brackets */}
      <path d="M14 34V14h20M626 34V14h-20M14 246v20h20M626 246v20h-20" fill="none" stroke="#9ec4b2" strokeWidth="2" opacity="0.65" />
      {/* OSD Header */}
      <circle cx="32" cy="28" r="5" fill="#e0433d">
        <animate attributeName="opacity" values="1;0.2;1" dur="1.2s" repeatCount="indefinite" />
      </circle>
      <text x="44" y="32" fill="#e9f3ee" fontSize="13" fontFamily="monospace" fontWeight="700">
        REC · CAM 01 — CANTEEN WINDOW
      </text>
      <text x="614" y="32" textAnchor="end" fill="#f5c542" fontSize="13" fontFamily="monospace" fontWeight="700">
        FRAME {frame + 1}/4
      </text>
      {/* OSD Footer */}
      <rect x="0" y="246" width="640" height="34" fill="#07110e" opacity="0.72" />
      <text x="20" y="268" fill="#d9e8e1" fontSize="14" fontFamily="monospace">
        {time} · {frame === 2 ? '★ PICKUP MOMENT (FACE OBSCURED)' : 'LOW-RES ARCHIVE'}
      </text>
    </svg>
  )
}

export function TeamArt() {
  const players = [
    { name: 'Kabir', jersey: '07', shirt: '#2f536e', skin: '#b47c58', hair: '#181615' },
    { name: 'Amit', jersey: '17', shirt: '#b8a978', skin: '#c6906a', hair: '#211c19' },
    { name: 'Mohan', jersey: '21', shirt: '#3a6650', skin: '#c89772', hair: '#241e19' },
  ]
  return (
    <div className="team-art-frame" aria-label="Team photograph: Kabir 07, Amit 17 and Mohan 21">
      <svg viewBox="0 0 420 190" role="img" aria-label="10:21 AM team photo showing Kabir wearing 07, Amit wearing 17, and Mohan wearing 21">
        <rect width="420" height="190" fill="#a8bcb3" />
        <rect x="0" y="132" width="420" height="58" fill="#6f8076" />
        {/* Window backdrop */}
        <rect x="20" y="18" width="120" height="72" fill="#d5e5de" stroke="#7c8f87" strokeWidth="3" />
        <path d="M80 18v72M20 54h120" stroke="#7c8f87" strokeWidth="2.5" />
        {players.map((p, idx) => {
          const cx = 86 + idx * 124
          return (
            <g key={p.name}>
              <ellipse cx={cx} cy="162" rx="34" ry="8" fill="#2c3832" opacity="0.32" />
              {/* Shoulders & jersey */}
              <path d={`M${cx - 38} 162 Q${cx - 36} 96 ${cx} 96 Q${cx + 36} 96 ${cx + 38} 162 Z`} fill={p.shirt} />
              <text x={cx} y="142" textAnchor="middle" fill="#17231e" fontSize="26" fontWeight="900" fontFamily="monospace">
                {p.jersey}
              </text>
              {/* Head */}
              <rect x={cx - 8} y="82" width="16" height="16" rx="4" fill={p.skin} />
              <ellipse cx={cx} cy="62" rx="20" ry="23" fill={p.skin} />
              <path d={`M${cx - 20} 58 Q${cx - 16} 34 ${cx} 34 Q${cx + 16} 34 ${cx + 20} 58 Q${cx + 8} 44 ${cx} 44 Q${cx - 8} 44 ${cx - 20} 58 Z`} fill={p.hair} />
              <circle cx={cx - 7} cy="62" r="2.2" fill="#181512" />
              <circle cx={cx + 7} cy="62" r="2.2" fill="#181512" />
              <path d={`M${cx - 6} 73 Q${cx} 77 ${cx + 6} 73`} fill="none" stroke="#6e4633" strokeWidth="1.8" strokeLinecap="round" />
              {/* Name tag */}
              <rect x={cx - 34} y="165" width="68" height="18" rx="2" fill="#182622" />
              <text x={cx} y="178" textAnchor="middle" fill="#f3ebd2" fontSize="11" fontWeight="700">
                {p.name}
              </text>
            </g>
          )
        })}
        <text x="404" y="24" textAnchor="end" fill="#23332d" fontSize="11" fontFamily="monospace" fontWeight="700">
          10:21 AM · CANTEEN
        </text>
      </svg>
    </div>
  )
}

export function PhotoSequence() {
  const shots = [
    { label: 'Approaches the table', time: '10:24:05', x: 146, hasPhoneOnTable: true, carrying: false },
    { label: 'Picks up the phone', time: '10:24:10', x: 96, hasPhoneOnTable: false, carrying: true },
    { label: 'Leaves with the phone', time: '10:24:14', x: 158, hasPhoneOnTable: false, carrying: true },
  ]
  return (
    <div
      className="photo-sequence"
      aria-label="Academy photograph sequence: the identifiable player approaches the window table, picks up the blue phone and walks away"
    >
      {shots.map(shot => (
        <figure key={shot.label}>
          <svg viewBox="0 0 220 142" role="img" aria-label={`${shot.time} ${shot.label}`}>
            <rect width="220" height="142" fill="#b7c6bc" />
            <rect x="0" y="102" width="220" height="40" fill="#7c8b82" />
            <rect x="10" y="12" width="76" height="54" fill="#e1ece6" stroke="#85978d" strokeWidth="2.5" />
            <path d="M10 39h76M48 12v54" stroke="#90a399" strokeWidth="2" />
            <rect x="16" y="96" width="90" height="8" fill="#7d674f" />
            {shot.hasPhoneOnTable && (
              <rect x="64" y="88" width="18" height="8" rx="2" fill="#46b8e6" stroke="#e9f9ff" strokeWidth="1" />
            )}
            <g transform={`translate(${shot.x}, 28)`}>
              {/* Identifiable face of Amit */}
              <circle cx="20" cy="18" r="14" fill="#c6906a" />
              <path d="M7 16 Q20 -2 33 16 L33 20 L7 20 Z" fill="#211c19" />
              <circle cx="15" cy="19" r="1.5" fill="#171412" />
              <circle cx="25" cy="19" r="1.5" fill="#171412" />
              <path d="M15 25 Q20 28 25 25" fill="none" stroke="#6f4632" strokeWidth="1.2" />
              {/* Jersey 17 */}
              <path d="M4 37 H36 L44 92 H-4 Z" fill="#d9cb9e" />
              <text x="20" y="68" textAnchor="middle" fontSize="16" fontWeight="800" fill="#223029" fontFamily="monospace">
                17
              </text>
              {shot.carrying && (
                <rect x="-12" y="66" width="17" height="9" rx="2" fill="#46b8e6" stroke="#f5c542" strokeWidth="1.4" />
              )}
            </g>
            <text x="210" y="134" textAnchor="end" fill="#1b2923" fontSize="10" fontFamily="monospace" fontWeight="700">
              {shot.time}
            </text>
          </svg>
          <figcaption>
            <b>{shot.time}</b> · {shot.label}
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
