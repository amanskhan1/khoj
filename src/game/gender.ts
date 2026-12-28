const FEMALE_ROLE_RE = /\b(mother|wife|sister|daughter|woman|lady|girl|female|aunt|maasi|bhabhi|didi|maid|nurse|housewife|widow|actress|bride|mom)\b/i
const FEMALE_NAME_RE = /\b(sunita|priya|meera|anita|kavita|pooja|neha|rekha|geeta|sita|kamla|radha|shreya|divya|nisha|rina|tina|maya|seema|savita|anjali|aarti|laxmi|lakshmi|shanti|usha|sarita|kiran|swati|sneha|ritika|simran|sapna|rani|beena|archana|vandana|mamta|sonia|pinky|komal|deepa|bhavna|anuja)\b/i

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
  if (/mother|widow|aunt|maasi|bhabhi|housewife/.test(text)) return 'female:bun_maroon'
  if (/canteen|attendant|maid|cook|sister|student/.test(text)) return 'female:teal'
  if (/wife|doctor|teacher|manager|clerk/.test(text)) return 'female:navy'
  return 'female:maroon'
}
