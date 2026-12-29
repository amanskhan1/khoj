const FEMALE_ROLE_RE = /\b(mother|wife|sister|daughter|woman|lady|girl|female|aunt|maasi|bhabhi|didi|maid|nurse|housewife|widow|actress|bride|mom|matriarch|heiress|attendant|cook|cleaner|vendor)\b/i
const FEMALE_NAME_RE = /\b(sunita|priya|meera|anita|kavita|pooja|neha|rekha|geeta|sita|kamla|radha|shreya|divya|nisha|rina|tina|maya|seema|savita|anjali|aarti|laxmi|lakshmi|shanti|usha|sarita|kiran|swati|sneha|ritika|simran|sapna|rani|beena|archana|vandana|mamta|sonia|pinky|komal|deepa|bhavna|anuja)\b/i

export type FemaleWalkStyle = 'rich' | 'girl' | 'traditional' | 'working'

export function isFemalePerson(id?: string, name?: string, role?: string): boolean {
  const roleText = role || ''
  const identityText = `${id || ''} ${name || ''}`
  if (/\b(father|brother|husband|son|man|male|uncle|watchman|driver|constable)\b/i.test(roleText)) return false
  if (FEMALE_ROLE_RE.test(roleText)) return true
  if (FEMALE_NAME_RE.test(identityText)) return true
  return false
}

export function pickFemalePreset(id?: string, role?: string): string {
  const text = `${id || ''} ${role || ''}`.toLowerCase()
  if (/maid|cleaner|labour|worker|vendor|peon|helper|sweeper/.test(text)) return 'female:working_cotton'
  if (/canteen|attendant|cook/.test(text)) return 'female:teal'
  if (/student|girl|daughter|sister|college|teen|bride/.test(text)) return 'female:girl_pink'
  if (/mother|widow|aunt|maasi|bhabhi|housewife|matriarch|rich|elite|business|heiress|society/.test(text)) return 'female:bun_maroon'
  if (/wife|doctor|teacher|manager|clerk|officer/.test(text)) return 'female:navy'
  return 'female:maroon'
}
