import { installRequestDiagnostics } from './loading-diagnostics'
installRequestDiagnostics()
const params = new URLSearchParams(location.search)
if (params.get('minimal-character') === '1') void import('./minimal-character')
else if (params.get('mode') === 'investigation') void import('./investigation/InvestigationApp')
else if (params.get('mode') === 'game') void import('./game/GameApp')
else if (params.get('mode') === 'playground' || params.has('diagnostics') || params.has('safe')) void import('./main')
else void import('./game/Menu')
