import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  return { c, ctx }
}

function finalize(c: HTMLCanvasElement, rx = 1, ry = 1) {
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  if (rx > 1 || ry > 1) {
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.repeat.set(rx, ry)
  }
  tex.needsUpdate = true
  return tex
}

export function createTileFloorTexture(rx = 8, ry = 8) {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = '#d3cbb5'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#c3baa244' : '#e4ddc844'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 8, 8)
  }
  ctx.strokeStyle = '#a89f88'
  ctx.lineWidth = 3
  for (let p = 0; p <= 256; p += 64) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 256); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(256, p); ctx.stroke()
  }
  return finalize(c, rx, ry)
}

export function createPlasterTexture(base = '#e4ddca') {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#00000007' : '#ffffff12'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 12, 12)
  }
  return finalize(c, 2, 1)
}

export function createWoodTexture(base = '#6f4b34') {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? '#3e271828' : '#8a624622'
    ctx.fillRect(0, y, 256, 2)
  }
  return finalize(c, 1, 1)
}

export function createGrassTexture(rx = 10, ry = 10) {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = '#5f8052'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#4d6b4155' : i % 3 === 1 ? '#72946055' : '#819d6833'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 10)
  }
  return finalize(c, rx, ry)
}

export function createAsphaltTexture(rx = 6, ry = 2) {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = '#3f4547'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 1200; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b303255' : '#656c6f44'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3)
  }
  // Dashed lane mark
  ctx.fillStyle = '#dbd6bc'
  for (let x = 10; x < 256; x += 64) ctx.fillRect(x, 122, 34, 10)
  return finalize(c, rx, ry)
}

export function createConcreteTexture(rx = 4, ry = 4) {
  const { c, ctx } = makeCanvas(256, 256)
  ctx.fillStyle = '#c8c0ac'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#aba39044' : '#ded8c644'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 6)
  }
  ctx.strokeStyle = '#a49c89'
  ctx.lineWidth = 2
  ctx.strokeRect(2, 2, 252, 252)
  return finalize(c, rx, ry)
}

export function createShadowTexture() {
  const { c, ctx } = makeCanvas(128, 128)
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 58)
  g.addColorStop(0, 'rgba(10,16,14,0.48)')
  g.addColorStop(0.55, 'rgba(10,16,14,0.18)')
  g.addColorStop(1, 'rgba(10,16,14,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return finalize(c, 1, 1)
}

export function createNoticeBoardTexture() {
  const { c, ctx } = makeCanvas(512, 256)
  ctx.fillStyle = '#5c4028'
  ctx.fillRect(0, 0, 512, 256)
  ctx.fillStyle = '#7e5c3d'
  ctx.fillRect(14, 14, 484, 228)
  const papers = [
    { x: 34, y: 34, w: 120, h: 100, bg: '#f2ead3', title: 'WANTED', accent: '#b9342d' },
    { x: 174, y: 40, w: 145, h: 90, bg: '#e3edf2', title: 'DUTY ROSTER', accent: '#234a63' },
    { x: 342, y: 32, w: 132, h: 112, bg: '#f7efd2', title: 'MISSING', accent: '#b07b20' },
    { x: 56, y: 150, w: 180, h: 72, bg: '#dde7d8', title: 'EMERGENCY: 112', accent: '#29573b' },
    { x: 266, y: 156, w: 200, h: 66, bg: '#eee6d0', title: 'DEHRADUN THANA', accent: '#33423c' },
  ]
  for (const p of papers) {
    ctx.fillStyle = p.bg
    ctx.fillRect(p.x, p.y, p.w, p.h)
    ctx.fillStyle = p.accent
    ctx.fillRect(p.x, p.y, p.w, 18)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 12px sans-serif'
    ctx.fillText(p.title, p.x + 8, p.y + 13)
    ctx.fillStyle = '#555'
    for (let ly = p.y + 30; ly < p.y + p.h - 10; ly += 12) {
      ctx.fillRect(p.x + 10, ly, p.w - 22, 4)
    }
    ctx.fillStyle = '#c93832'
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + 6, 4, 0, Math.PI * 2); ctx.fill()
  }
  return finalize(c, 1, 1)
}

export function createMonitorTexture(caseId = 'KHOJ-001') {
  const { c, ctx } = makeCanvas(256, 160)
  ctx.fillStyle = '#0f201d'
  ctx.fillRect(0, 0, 256, 160)
  ctx.fillStyle = '#1b3630'
  ctx.fillRect(8, 8, 240, 24)
  ctx.fillStyle = '#e5c874'
  ctx.font = 'bold 13px monospace'
  ctx.fillText(`KHOJ · CASE ${caseId}`, 16, 25)
  ctx.fillStyle = '#335b4e'
  ctx.fillRect(12, 42, 110, 56)
  ctx.fillStyle = '#2c4c43'
  ctx.fillRect(132, 42, 112, 106)
  ctx.fillStyle = '#8cc9a8'
  for (let y = 58; y < 140; y += 16) ctx.fillRect(142, y, 86, 6)
  ctx.fillStyle = '#5bbce6'
  ctx.fillRect(22, 54, 90, 32)
  ctx.fillStyle = '#f5c542'
  ctx.fillRect(12, 110, 110, 18)
  return finalize(c, 1, 1)
}

export function createChalkboardTexture() {
  const { c, ctx } = makeCanvas(512, 256)
  ctx.fillStyle = '#1e2c26'
  ctx.fillRect(0, 0, 512, 256)
  ctx.strokeStyle = '#735035'
  ctx.lineWidth = 16
  ctx.strokeRect(8, 8, 496, 240)
  ctx.fillStyle = '#f0ebd8'
  ctx.font = 'bold 34px Georgia, serif'
  ctx.textAlign = 'center'
  ctx.fillText('CANTEEN MENU', 256, 66)
  ctx.strokeStyle = '#f0ebd866'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(86, 82); ctx.lineTo(426, 82); ctx.stroke()
  ctx.font = 'bold 26px monospace'
  ctx.fillStyle = '#e8d79b'
  ctx.fillText('CHAI ............. ₹10', 256, 126)
  ctx.fillText('SAMOSA ........... ₹15', 256, 168)
  ctx.fillText('MAGGI ............ ₹30', 256, 210)
  return finalize(c, 1, 1)
}

export function createCctvMonitorTexture() {
  const { c, ctx } = makeCanvas(512, 320)
  // Dark security monitor base
  ctx.fillStyle = '#0c1816'
  ctx.fillRect(0, 0, 512, 320)
  // Subtle green-tinted canteen feed silhouette
  ctx.fillStyle = '#192b27'
  ctx.fillRect(14, 14, 484, 292)
  // Floor tile grid lines in feed
  ctx.strokeStyle = '#2d474066'
  ctx.lineWidth = 1
  for (let x = 14; x < 498; x += 36) {
    ctx.beginPath(); ctx.moveTo(x, 120); ctx.lineTo(x, 306); ctx.stroke()
  }
  for (let y = 120; y < 306; y += 30) {
    ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(498, y); ctx.stroke()
  }
  // Window & table silhouette
  ctx.fillStyle = '#365852'
  ctx.fillRect(150, 42, 160, 74)
  ctx.strokeStyle = '#537e76'
  ctx.lineWidth = 3
  ctx.strokeRect(150, 42, 160, 74)
  ctx.fillStyle = '#263a35'
  ctx.fillRect(165, 168, 130, 56)
  // Blue phone highlight dot on table
  ctx.fillStyle = '#47bdec'
  ctx.fillRect(245, 180, 20, 10)
  // Blurred player silhouette reaching table
  ctx.fillStyle = '#485d57'
  ctx.beginPath(); ctx.arc(215, 136, 16, 0, Math.PI * 2); ctx.fill()
  ctx.fillRect(197, 152, 36, 52)
  ctx.fillStyle = '#d7e3db'
  ctx.font = 'bold 14px monospace'
  ctx.fillText('17', 206, 178)
  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  for (let y = 14; y < 306; y += 4) ctx.fillRect(14, y, 484, 1)
  // HUD overlays
  ctx.fillStyle = '#e04138'
  ctx.beginPath(); ctx.arc(34, 34, 7, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#e8f0e8'
  ctx.font = 'bold 17px monospace'
  ctx.fillText('REC  CAM-01 · CANTEEN', 50, 40)
  ctx.fillStyle = '#e5cf8e'
  ctx.font = 'bold 16px monospace'
  ctx.fillText('10:24:10  DVR LIVE', 310, 290)
  ctx.strokeStyle = '#6ea09388'
  ctx.lineWidth = 2
  ctx.strokeRect(14, 14, 484, 292)
  return finalize(c, 1, 1)
}
