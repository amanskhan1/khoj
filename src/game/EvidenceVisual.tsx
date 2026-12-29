import { useState } from 'react'
import type { EvidenceVisual as EvidenceVisualData } from '../investigation/types'

/**
 * Pure data-driven visual evidence renderer.
 * Any future case loaded from backend/admin-panel JSON gets rich interactive visuals
 * with ZERO frontend code changes.
 */
export function EvidenceVisual({ visual }: { visual: EvidenceVisualData }) {
  const [cctvIdx, setCctvIdx] = useState(0)

  if (visual.kind === 'chat') {
    return (
      <div
        style={{
          background: '#0d1418',
          border: '2px solid #2a3942',
          borderRadius: 10,
          padding: 10,
          display: 'grid',
          gap: 6,
          marginTop: 8,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '1px solid #ffffff1a',
            paddingBottom: 5,
            fontSize: 12,
          }}
        >
          <strong style={{ color: '#e9f2f6' }}>{visual.contact}</strong>
          <span style={{ color: '#64d29b', fontSize: 11 }}>{visual.subtitle || 'chat'}</span>
        </div>
        {visual.messages.map((m, i) => (
          <div
            key={i}
            style={{
              justifySelf: m.from === 'me' ? 'end' : 'start',
              maxWidth: '88%',
              background: m.from === 'me' ? '#075e54' : '#1e2c33',
              color: '#eef5f8',
              padding: '6px 9px',
              borderRadius: 8,
              fontSize: 12,
              lineHeight: 1.35,
            }}
          >
            <div>{m.text}</div>
            <div style={{ textAlign: 'right', fontSize: 10, color: '#8cc9e8', marginTop: 2 }}>
              {m.time} ✓✓
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (visual.kind === 'document') {
    return (
      <div
        style={{
          background: '#f2e8cd',
          color: '#241e18',
          border: '1px solid #bba97d',
          borderRadius: 6,
          padding: '10px 12px',
          marginTop: 8,
          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
          fontSize: 12,
        }}
      >
        <div
          style={{
            fontWeight: 800,
            letterSpacing: '0.06em',
            borderBottom: '1px dashed #8a784e',
            paddingBottom: 4,
            marginBottom: 6,
          }}
        >
          {visual.header}
        </div>
        <div style={{ display: 'grid', gap: 4 }}>
          {visual.fields.map((f, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ opacity: 0.72 }}>{f.label}</span>
              <strong
                style={
                  f.highlight
                    ? { background: '#f5d26a', padding: '0 5px', borderRadius: 3 }
                    : undefined
                }
              >
                {f.value}
              </strong>
            </div>
          ))}
        </div>
        {visual.footer && (
          <div style={{ marginTop: 6, fontSize: 11, opacity: 0.65 }}>{visual.footer}</div>
        )}
      </div>
    )
  }

  if (visual.kind === 'register') {
    return (
      <div
        style={{
          background: '#f3ebd3',
          color: '#221c16',
          border: '1px solid #b8a577',
          borderRadius: 6,
          padding: '9px 10px',
          marginTop: 8,
          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
          fontSize: 12,
        }}
      >
        <div style={{ fontWeight: 800, marginBottom: 6, borderBottom: '1px solid #9c8858', paddingBottom: 3 }}>
          {visual.header}
        </div>
        <div style={{ width: '100%', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr>
              {visual.columns.map((c, i) => (
                <th
                  key={i}
                  style={{ textAlign: 'left', padding: '2px 4px', borderBottom: '1px solid #c9ba92', opacity: 0.75 }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visual.rows.map((row, ri) => (
              <tr key={ri}>
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    style={{ padding: '3px 4px', borderBottom: '1px dotted #d4c6a3' }}
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {visual.note && <div style={{ marginTop: 5, fontSize: 11, opacity: 0.7 }}>{visual.note}</div>}
      </div>
    )
  }

  if (visual.kind === 'call_log') {
    return (
      <div
        style={{
          background: '#111b21',
          color: '#eaf2f5',
          border: '1px solid #2b3c46',
          borderRadius: 8,
          padding: 8,
          marginTop: 8,
          display: 'grid',
          gap: 4,
          fontSize: 12,
        }}
      >
        {visual.entries.map((entry, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '4px 6px',
              background: '#18262e',
              borderRadius: 5,
            }}
          >
            <div>
              <strong style={{ color: entry.kind === 'missed' ? '#ff8787' : '#e7f2f5' }}>
                {entry.kind === 'missed' ? '↙ ' : entry.kind === 'in' ? '↓ ' : '↑ '}
                {entry.name}
              </strong>
              {entry.note && <div style={{ fontSize: 11, opacity: 0.72 }}>{entry.note}</div>}
            </div>
            <span style={{ fontFamily: 'monospace', opacity: 0.85 }}>{entry.time}</span>
          </div>
        ))}
      </div>
    )
  }

  if (visual.kind === 'serial_compare') {
    const matched = visual.leftCode.trim().toUpperCase() === visual.rightCode.trim().toUpperCase()
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 6,
          marginTop: 8,
          fontFamily: 'ui-monospace, SFMono-Regular, monospace',
          fontSize: 12,
        }}
      >
        <div style={{ background: '#f2e8cd', color: '#241e18', padding: 8, borderRadius: 6, border: '1px solid #bba97d' }}>
          <div style={{ fontSize: 11, opacity: 0.7 }}>{visual.leftTitle}</div>
          <strong>{visual.leftCode}</strong>
        </div>
        <div
          style={{
            background: matched ? '#183b2e' : '#4a2121',
            color: '#f2f7f4',
            padding: 8,
            borderRadius: 6,
            border: `1px solid ${matched ? '#3ea87c' : '#c96262'}`,
          }}
        >
          <div style={{ fontSize: 11, opacity: 0.8 }}>{visual.rightTitle}</div>
          <strong>{visual.rightCode}</strong>
        </div>
      </div>
    )
  }

  if (visual.kind === 'image') {
    return (
      <figure style={{ margin: '8px 0 0', background: '#111917', borderRadius: 6, overflow: 'hidden', border: '1px solid #ffffff22' }}>
        <img
          src={visual.url}
          alt={visual.caption || 'Case evidence'}
          loading="lazy"
          style={{ width: '100%', display: 'block', aspectRatio: visual.aspect || '16/9', objectFit: 'cover' }}
        />
        {visual.caption && (
          <figcaption style={{ padding: '5px 8px', fontSize: 11, color: '#d9e3de' }}>{visual.caption}</figcaption>
        )}
      </figure>
    )
  }

  // kind === 'cctv'
  const active = visual.frames[Math.min(cctvIdx, Math.max(0, visual.frames.length - 1))]
  return (
    <div style={{ marginTop: 8, background: '#0e1715', borderRadius: 8, border: '1px solid #49665c', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 8px', fontSize: 11, fontFamily: 'monospace', color: '#cfe0d8', background: '#14221e' }}>
        <span>● REC · {visual.title}</span>
        <span>{active?.time || ''}</span>
      </div>
      {active?.imageUrl ? (
        <img src={active.imageUrl} alt={active.label} style={{ width: '100%', display: 'block', aspectRatio: '16/9', objectFit: 'cover' }} />
      ) : (
        <div style={{ padding: '18px 10px', textAlign: 'center', fontSize: 12, color: '#b7c9c2' }}>
          {active?.label || 'No frame preview'}
        </div>
      )}
      {visual.frames.length > 1 && (
        <div style={{ display: 'flex', gap: 4, padding: 6, background: '#101b18' }}>
          {visual.frames.map((f, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setCctvIdx(i)}
              style={{
                flex: 1,
                fontSize: 11,
                padding: '4px 6px',
                borderRadius: 4,
                border: '1px solid #476057',
                background: i === cctvIdx ? '#d6be7a' : '#1b2c27',
                color: i === cctvIdx ? '#16201c' : '#e6efe9',
                cursor: 'pointer',
              }}
            >
              {f.time}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
