export type FreeTextQuestion = { id: string; label: string; isFollowUp?: boolean }
export type FreeTextRecord = { id: string; label: string; location: string }
export type FreeTextCommand = { kind: 'bring' | 'inspect'; target: string; label: string }

export type FreeTextTour = { id: string; guide: string; scene: string; label: string; triggerKeywords: string[] }

export type NpcFreeTextMatch =
  | { kind: 'ask'; questionId: string }
  | { kind: 'dismiss' }
  | { kind: 'follow' }
  | { kind: 'stop_follow' }
  | { kind: 'start_tour'; tourId: string }
  | { kind: 'reply'; text: string; needsAi?: boolean }

export type ConstableFreeTextMatch =
  | { kind: 'info'; text: string }
  | { kind: 'bill' }
  | { kind: 'send_complainant' }
  | { kind: 'prep_details' }
  | { kind: 'recall_complainant' }
  | { kind: 'stay_reception' }
  | { kind: 'follow' }
  | { kind: 'stop_follow' }
  | { kind: 'command'; command: 'request' | 'bring' | 'inspect'; target: string }
  | { kind: 'reply'; text: string; needsAi?: boolean }

const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'am', 'be', 'do', 'does', 'did',
  'to', 'of', 'in', 'on', 'at', 'for', 'from', 'with', 'about', 'by', 'as', 'it',
  'this', 'that', 'you', 'your', 'me', 'my', 'i', 'we', 'our', 'please', 'pls',
  'sir', 'ji', 'bhai', 'bro', 'yaar', 'arre', 'are', 'sun', 'suno', 'bata', 'batao',
  'bataye', 'batayein', 'bolo', 'boliye', 'kaho', 'pooch', 'poocho', 'puch',
  'hai', 'hain', 'ho', 'hota', 'hoti', 'tha', 'thi', 'the', 'hua', 'hui', 'hue',
  'ko', 'ke', 'ka', 'ki', 'me', 'mein', 'se', 'par', 'pe', 'ne', 'hi', 'bhi',
  'to', 'toh', 'or', 'aur', 'ya', 'ek', 'koi', 'kuch', 'apna', 'apni', 'apne',
  'unka', 'unki', 'unke', 'uska', 'uski', 'uske', 'iska', 'iski', 'iske',
  'aap', 'tum', 'woh', 'wo', 'ye', 'yeh', 'ab', 'kar', 'karo', 'karen', 'karein',
  'kr', 'kro', 'rha', 'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'gaye', 'mera', 'meri',
  'mere', 'haan', 'han', 'nahi', 'nhi', 'na', 'sakte', 'sakti', 'sakta', 'kya',
  'tell', 'show', 'give', 'check', 'can', 'could', 'would', 'will', 'have', 'has',
])

const GENERIC_INTENT_GROUPS = new Set<number>()
const SYNONYM_GROUPS: { words: string[]; generic?: boolean }[] = [
  { words: ['invoice', 'bill', 'receipt', 'rasid', 'purchase', 'gst', 'slip', 'kagaz'] },
  { words: ['message', 'msg', 'chat', 'whatsapp', 'sms', 'text', 'dhamki', 'threat'] },
  { words: ['disagreement', 'argument', 'behas', 'jhagda', 'ladai', 'fight', 'conflict', 'laadai', 'naraz', 'panga', 'dushmani'] },
  { words: ['photo', 'photograph', 'pic', 'picture', 'tasveer', 'tasvir', 'tasveerein', 'image', 'snapshot', 'selfie'] },
  { words: ['cctv', 'camera', 'footage', 'cam', 'dvr', 'feed'] },
  { words: ['video', 'clip', 'recording', 'record', 'reel'] },
  { words: ['jersey', 'shirt', 'tshirt', 'uniform', 'dress'] },
  { words: ['chai', 'tea', 'spill', 'spilled', 'daag', 'stain'] },
  { words: ['bag', 'kitbag', 'thela', 'pouch', 'sack', 'basta'] },
  { words: ['phone', 'mobile', 'device', 'smartphone', 'handset', 'cell'], generic: true },
  { words: ['color', 'colour', 'rang', 'blue', 'neela', 'nila'] },
  { words: ['serial', 'imei', 'sticker'] },
  { words: ['table', 'window', 'khidki', 'rakha'] },
  { words: ['location', 'place', 'kahan', 'where', 'jagah', 'spot'], generic: true },
  { words: ['time', 'kab', 'when', 'baje', 'waqt', 'samay', 'der', 'subah', 'morning'], generic: true },
  { words: ['alibi', 'nikle', 'nikla', 'left', 'depart', 'wapas'] },
  { words: ['permission', 'ijazat', 'allow', 'allowed', 'consent', 'maanga'] },
  { words: ['face', 'chehra', 'shakal', 'peeche', 'behind', 'pehchana', 'identify'] },
  { words: ['attendance', 'haziri', 'roster', 'nets'] },
  { words: ['register', 'allotment', 'assigned'] },
  { words: ['weather', 'mausam', 'rain', 'rainy', 'baarish', 'barish'] },
  { words: ['witness', 'gawah', 'observed', 'saw', 'seen', 'notice', 'noticed', 'dekha', 'dekhi', 'dekh', 'uthate', 'uthaya', 'utha'] },
  { words: ['incident', 'happened', 'chori', 'theft', 'stolen', 'missing', 'gayab', 'lost', 'maamla'] },
  { words: ['confession', 'sach', 'truth', 'admit', 'guilty', 'chhupa'] },
  { words: ['team', 'relation', 'dost', 'khiladi', 'player', 'players'] },
  { words: ['contents', 'data', 'stored'] },
  { words: ['direction', 'taraf', 'angle', 'kidhar'], generic: true },
  { words: ['sequence', 'frames', 'series'] },
]

const TOKEN_TO_GROUP = new Map<string, number>()
SYNONYM_GROUPS.forEach((group, idx) => {
  if (group.generic) GENERIC_INTENT_GROUPS.add(idx)
  for (const w of group.words) TOKEN_TO_GROUP.set(w, idx)
})

const GENERIC_TOKENS = new Set([
  'kahan', 'where', 'kab', 'when', 'kaise', 'how', 'kyun', 'kyu', 'why', 'kaun', 'who',
  'kaisa', 'kaisi', 'kitna', 'kitne', 'phone', 'mobile', 'device', 'table', 'jagah',
  'place', 'time', 'waqt', 'samay', 'rakha', 'the', 'tb', 'tab', 'mene', 'maine',
  'pucha', 'poocha', 'poochha', 'sawaal', 'sawal', 'jawab', 'bataya', 'bata',
  'number', 'no', 'num', 'dikha', 'dikhao', 'dikhana',
  'diya', 'diye', 'gaya', 'gayi', 'aaya', 'aayi', 'liya', 'liye', 'kar', 'kiya',
  'wale', 'wali', 'wala', 'jab', 'cash', 'counter', 'kisi', 'kisiko',
])

const CLARIFY_OR_META_RE =
  /\b(mene\s+puch|maine\s+puch|i\s+asked|samjh|galat\s+jawab|ye\s+nahi|yeh\s+nahi|dubara|dobara|repeat|tum\s+kahan\s+the|aap\s+kahan\s+the|tu\s+kahan\s+tha|where\s+were\s+you)\b/i

function normalizeTokens(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/['’"`]/g, '')
    .replace(/[^a-z0-9\s:]/g, ' ')
    .trim()
  if (!cleaned) return []
  return cleaned
    .split(/\s+/)
    .filter(t => t.length >= 2 && !STOPWORDS.has(t))
}

function expandGroups(tokens: string[]): Set<number> {
  const groups = new Set<number>()
  for (const t of tokens) {
    const g = TOKEN_TO_GROUP.get(t)
    if (g !== undefined) groups.add(g)
  }
  return groups
}

function scoreOverlap(
  queryTokens: string[],
  queryGroups: Set<number>,
  candidateText: string,
): { score: number; specificHits: number } {
  const candTokens = normalizeTokens(candidateText)
  if (candTokens.length === 0) return { score: 0, specificHits: 0 }
  const candGroups = expandGroups(candTokens)
  let score = 0
  let specificHits = 0

  for (const qt of queryTokens) {
    const isGeneric = GENERIC_TOKENS.has(qt)
    if (candTokens.includes(qt)) {
      score += isGeneric ? 0.9 : 3.4
      if (!isGeneric) specificHits++
    } else if (
      !isGeneric &&
      qt.length >= 4 &&
      candTokens.some(ct => ct.length >= 4 && (ct.startsWith(qt.slice(0, 4)) || qt.startsWith(ct.slice(0, 4))))
    ) {
      score += 1.8
      specificHits++
    }
  }

  for (const qg of queryGroups) {
    if (candGroups.has(qg)) {
      const isGeneric = GENERIC_INTENT_GROUPS.has(qg)
      score += isGeneric ? 0.8 : 3.2
      if (!isGeneric) specificHits++
    }
  }

  return { score, specificHits }
}

function isGreeting(raw: string): boolean {
  // Only match actual standalone greetings (never Hinglish emphatic "hi" as in "baad hi" / "pehle hi" / "tum hi"!).
  return /^(hi+|hello+|hey+|namaste|namaskar|salaam|salam|good\s+(?:morning|afternoon|evening)|kaise\s+ho)(?:\s+(?:sir|ji|bhai|bro|inspector|[a-z]+))?[\s!.,?]*$/i.test(raw.trim())
}

const CASUAL_OUT_OF_CONTEXT_RE =
  /\b(pasand|favou?rite|khana|khaya|nashta|breakfast|lunch|dinner|movie|film|gaana|song|shaadi|girlfriend|bf|gf|family|papa|mummy|school|college|padhai|neend|thak|bhook|mood|joke|masti|cricketer|kohli|dhoni|rohit|ipl|match\s+ka)\b/i

const CASE_CONTEXT_RE =
  /\b(chori|theft|stolen|gayab|missing|invoice|bill|cctv|footage|photo|serial|daag|spill|badli|exchange|swap|recording|video|dhamki|message|bag)\b/i

function isCasualOutOfContext(raw: string): boolean {
  return CASUAL_OUT_OF_CONTEXT_RE.test(raw) && !CASE_CONTEXT_RE.test(raw)
}

function isSelfIdentityQuestion(raw: string): boolean {
  return /\b(who are you|what(?:'s| is)? your name|your name|tum kaun|aap kaun|apna naam|tumhara naam|aapka naam|tera naam|naam\s+(?:kya\s+hai\s+)?(?:tumhara|aapka|tera))\b/i.test(raw)
}

function isIdentityQuestion(raw: string): boolean {
  if (/\b(papa|mummy|father|mother|bhai|behen|dost|friend|movie|film|song|gaana|khana|dish|cricketer|player|team|school|college|city|shehar|company|shop|dukan|academy)\s+ka\s+naam\b/i.test(raw)) {
    return false
  }
  return /\b(who are you|what(?:'s| is)? your name|your name|tum kaun|tum kon|aap kaun|aap kon|kon ho|kaun ho|apna naam|tumhara naam|aapka naam|tera naam|naam bata|naam batao|kya naam hai|naam kya hai|naam kya)\b/i.test(raw)
}

type FreeTextPersona = {
  age?: number
  hometown?: string
  residence?: string
  tenure?: string
  background?: string
  routine?: string
  tone?: string
  relationships?: string[]
  knowsNothingAbout?: string[]
}

/** Answers direct personal/backstory questions from the character's JSON persona (works for ALL cases offline). */
function answerFromPersona(
  raw: string,
  person: { name: string; role: string; persona?: FreeTextPersona },
): string | null {
  const lower = raw.toLowerCase()
  const p = person.persona
  if (!p) return null
  // Don't hijack unrelated casual trivia about parents/favorites.
  if (/\b(papa|mummy|father|mother|favorite|favourite|pasand|khana|movie|film|song|gaana|cricketer)\b/i.test(lower)) {
    return null
  }
  // Tenure: "yahan kab se ho", "kitne saal se kaam/practice kar rahe ho"
  if (/\b(kab\s*se|kitne\s+saal\s+se|kitne\s+din\s+se|since\s+when|how\s+long)\b/i.test(lower)) {
    return p.tenure ? `Sir, ${p.tenure.replace(/^[a-z]/, c => c.toLowerCase())}` : null
  }
  // Residence / hometown: "kahan rehte ho", "ghar kahan hai", "kahan se ho"
  if (/\b(kahan\s+rehte|kaha\s+rehte|kahan\s+rehti|kaha\s+rehti|address|ghar\s+kahan|ghar\s+kaha|kahan\s+se\s+ho|where\s+do\s+you\s+live|hometown)\b/i.test(lower)) {
    if (p.residence && p.hometown && !p.residence.toLowerCase().includes(p.hometown.toLowerCase())) {
      return `Sir, main ${p.residence} mein rehta hoon (mool roop se ${p.hometown} se).`
    }
    if (p.residence) return `Sir, mera address ${p.residence} hai.`
    if (p.hometown) return `Sir, main ${p.hometown} se hoon.`
    return null
  }
  // Age: "umar kya hai", "kitne saal ke ho", "age"
  if (/\b(umar|age|kitne\s+saal\s+ke|kitni\s+umar)\b/i.test(lower)) {
    return typeof p.age === 'number' ? `Sir, meri umar ${p.age} saal hai.` : null
  }
  // Occupation / what do you do: "acha kya karte ho", "kya kaam karte ho", "padhai", "what do you do"
  if (/\b(kya\s+karte|kya\s+karti|kya\s+kaam|kaam\s+kya|what\s+do\s+you\s+do|profession|occupation|job|padhai|study|student|kya\s+kar\s+rahe|kya\s+kar\s+rahi)\b/i.test(lower)) {
    if (p.background) return `Sir, ${p.background}`
    if (p.tenure) return `Sir, ${p.tenure}`
    return `Sir, main ${person.role} hoon.`
  }
  // Routine: "roz kya karte ho", "routine", "timing"
  if (/\b(routine|roz\s+kya|daily|schedule|timing)\b/i.test(lower)) {
    return p.routine ? `Sir, ${p.routine}` : null
  }
  return null
}

function isDismissIntent(raw: string): boolean {
  return /\b(ghar\s*(ja|jao|jaao|jaye|jayen|chale)|go\s*home|leave|chale\s*jao|ab\s*ja\s*sakte|ja\s*sakte\s*ho|dismiss)\b/i.test(raw)
}

function isFollowIntent(raw: string): boolean {
  const lower = raw.toLowerCase()
  if (/\b(mat|nahi|nhi|stop|don'?t|ruko|yahi|yahin|stay)\b/i.test(lower)) return false
  return /\b(saath\s*(chal|chalo|aao|aa|mein|me)|mere\s+saath|come\s+with\s+me|follow\s+me|chalo\s+.*(canteen|academy|gaadi|jeep|bahar|pata|check|dekh)|chal\s+(canteen|academy|bahar|gaadi|jeep)|chaliye|uth\s*jao|utho\s+chal|gaadi\s+me\s+baith|jeep\s+me\s+baith|let'?s\s+go)\b/i.test(lower)
}

function isInspectorPresentingIntent(raw: string): boolean {
  const lower = raw.toLowerCase()
  return (
    /\b(mujhe|mujhko|main|mein|hum)\s+(?:abhi\s+)?(tmhe|tumhe|tumhein|tumko|tujhe|tujhko|aapko|apko|aapse|tumse)\b.*\b(dikhana|dikhaana|dikhane|dikhata|dikhati|dekhao|batana|batani|dekh|proof|saboot|evidence)\b/i.test(lower) ||
    /\b(i\s+want\s+to\s+show\s+you|let\s+me\s+show\s+you|i'?ll\s+show\s+you|i\s+have\s+(?:proof|evidence)\s+(?:for|to\s+show))\b/i.test(lower) ||
    /\b(proof|saboot|evidence)\s+(dikhana|dikhaana|dikhane|dikhata|dikhati)\b/i.test(lower) ||
    /^(ye|yeh)\s+dekho\b/i.test(lower.trim())
  )
}

function isStopFollowIntent(raw: string): boolean {
  return /\b(yahi\s+ruko|yahin\s+ruko|yahan\s+ruko|stay\s+here|stop\s+following|ab\s+mat\s+aao|ruk\s+jao|wapas\s+station\s+jao)\b/i.test(raw)
}

/**
 * Matches a player's free-text question against an NPC's currently unlocked questions.
 * Locked/hidden questions are never passed in, preventing any premature spoilers.
 */
export function matchNpcFreeText(
  input: string,
  person: { id: string; name: string; role: string; questions: FreeTextQuestion[]; persona?: FreeTextPersona },
  options?: { allowDismiss?: boolean; tours?: FreeTextTour[]; allPersonNames?: string[]; knownPeople?: string[]; mode?: 'ai_first' | 'hybrid' },
): NpcFreeTextMatch {
  const raw = input.trim()
  if (!raw) return { kind: 'reply', text: 'Ji sir, boliye — kya poochna chahte hain?' }
  const aiFirst = options?.mode === 'ai_first'

  if (options?.allowDismiss && isDismissIntent(raw)) {
    return { kind: 'dismiss' }
  }
  if (isStopFollowIntent(raw)) {
    return { kind: 'stop_follow' }
  }

  // Player says THEY want to show the NPC something / proof (opposite of asking NPC for a walkthrough!).
  if (isInspectorPresentingIntent(raw)) {
    return {
      kind: 'reply',
      text: 'Ji sir, dikhaiye — kya dikhana chahte hain? Neeche "Show Proof" button se proof dikha sakte hain.',
    }
  }

  // Dynamic guided walkthrough trigger (works for ANY character & ANY case!).
  if (options?.tours?.length) {
    const lower = raw.toLowerCase()
    const wantsShowMatch = /\b(dikhao|dikha\s*do|dikhaye|show|le\s*chalo|take\s+me|walk\s+me|lead|chal\s*kar\s*dikh|chal\s*dikha|spot\s*dikha|table\s*dikha|kahan\s+baith|kahan\s+hai|kaha\s+hai|kidhar\s+hai|kahan\s+laga|kahan\s+milega|wahan\s+chalo|waha\s+chalo|walkthrough)\b/i.exec(lower)
    if (wantsShowMatch) {
      const intentPos = wantsShowMatch.index
      let bestTour = ''
      let bestScore = 0
      for (const t of options.tours) {
        let score = 0
        for (const kw of t.triggerKeywords) {
          const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          const match = new RegExp(`\\b${escaped}\\b`, 'i').exec(lower)
          if (!match) continue
          score += 1
          // Strong bonus when the subject noun is directly next to the show/where phrase
          // (e.g. "han cctv me dikhra hai... kabir kahan hai" -> kabir tour wins cleanly!).
          if (Math.abs(match.index - intentPos) <= 28) score += 2
        }
        if (score > bestScore) {
          bestScore = score
          bestTour = t.id
        }
      }
      if (bestTour && bestScore >= 1) {
        return { kind: 'start_tour', tourId: bestTour }
      }
    }
  }

  if (isFollowIntent(raw)) {
    return { kind: 'follow' }
  }

  if (!aiFirst && !isCasualOutOfContext(raw) && isIdentityQuestion(raw)) {
    return { kind: 'reply', text: `Sir, mera naam ${person.name} hai (${person.role}).` }
  }

  // In offline/hybrid fallback, answer direct personal/backstory questions from the character's JSON persona
  // BEFORE fuzzy question matching so "academy me kab se ho" never hijacks onto "Academy mein kisko jaante ho?".
  if (!aiFirst) {
    const personaReply = answerFromPersona(raw, person)
    if (personaReply) {
      return { kind: 'reply', needsAi: true, text: personaReply }
    }
  }

  const queryTokens = normalizeTokens(raw)
  const queryGroups = expandGroups(queryTokens)

  // In ai_first mode (live gameplay), all real questions go straight to Layer 2 AI
  // so suspects answer ONLY what was asked using their dossier & conversation memory!
  const isComplexConfrontation =
    queryTokens.length >= 8 &&
    /\b(cctv|footage|recording|photo|photograph|tasveer|tasvir|proof|saboot|evidence|pakde|jhoot|lie|lying|dikh\s+rahi|dikhra)\b/i.test(raw)
  const bypassLocalQuestionMatch = aiFirst || CLARIFY_OR_META_RE.test(raw) || isComplexConfrontation || isCasualOutOfContext(raw)

  // Score only currently visible/unlocked questions with strict high-precision gating.
  if (!bypassLocalQuestionMatch) {
    const asksEyewitness = /\b(kisi\s*ko|kisiko|anyone|someone|anybody|kaun\s+tha|dekha|dekhi|saw|seen|notice|noticed|uthate|uthaya)\b/i.test(raw)
    const asksTime = /\b(time|kab|when|baje|waqt|samay|kitne\s+baje|kis\s+time)\b/i.test(raw)
    const asksWho = /\b(kisne|who\s+took|who\s+stole|kaun\s+le|shaque|shak|suspect)\b/i.test(raw)
    const asksTookOrAccuse = /\b(liya|lia|liye|uthaya|uthayi|chori|churaya|stole|stolen|took|taken|paas\s+hai|rakha\s+hai|le\s+gaya|lekar\s+gaya)\b/i.test(raw)
    const asksKnowsPerson = /\b(jaante|jante|know|pechan|pehchan|relation|rishta|dost|friend)\b/i.test(raw)
    const asksSwap = /\b(badli|badla|badle|exchange|swap|change|interchange)\b/i.test(raw)
    const asksConfrontation = /\b(cctv|footage|recording|photo|photograph|tasveer|tasvir|proof|saboot|evidence|pakde|jhoot|lie|lying|dikh\s+rahi|dikhra)\b/i.test(raw)
    let bestId = ''
    let bestScore = 0
    let bestSpecific = 0
    for (const q of person.questions) {
      const candText = `${q.id} ${q.label}`
      const isIncidentLike = /\b(incident|kya\s+hua|happened)\b/i.test(candText)
      const isTimeLike = /\b(time|kab|when|baje|waqt|samay)\b/i.test(candText)
      const isKnowsLike = /\b(jaante|jante|know)\b/i.test(candText)
      const isPhoneLike = q.id === 'phone' || /\b(phone\s+ke\s+baare|phone\s+lene\s+wale|did\s+you\s+take)\b/i.test(candText)
      const isAssignedLike = /\b(assigned|register\s+mein)\b/i.test(candText)
      const isRelationLike = q.id === 'team' || /\b(relation|rishta|baaki\s+khiladiyon)\b/i.test(candText)
      // Architectural rule: when the player explicitly asks for TIME ("kab / kis time / when"),
      // never hijack onto a non-time canned answer — either match a real time question or hand off to Layer 2 AI!
      if (asksTime && !isTimeLike) continue
      if (asksWho && isIncidentLike) continue
      if (asksTookOrAccuse && !asksKnowsPerson && isKnowsLike && !isPhoneLike) continue
      // Never let a confrontation mentioning CCTV/photo/proof hijack onto plain "assigned jersey number?" or "team relation?"!
      if (asksConfrontation && (isAssignedLike || isRelationLike)) continue
      let { score, specificHits } = scoreOverlap(queryTokens, queryGroups, candText)
      // When player asks "did you see anyone...?", prioritize eyewitness questions over passive setting nouns (table/window/phone).
      if (asksEyewitness && /\b(saw|witness|dekha|dekhi|seen|observe|uthate)\b/i.test(candText)) {
        score += 4.5
        specificHits = Math.max(specificHits, 1)
      }
      // When player explicitly asks "what time / kab?", strongly match time questions even with generic "time/kab" tokens.
      if (asksTime && isTimeLike) {
        score += 4.5
        specificHits = Math.max(specificHits, 1)
      }
      // When player accuses someone of taking the phone, prioritize phone questions over passive name overlap.
      if (asksTookOrAccuse && isPhoneLike && /\b(phone|mobile|device)\b/i.test(raw)) {
        score += 4.5
        specificHits = Math.max(specificHits, 1)
      }
      // When player asks about swapping/exchanging jerseys, prefer the swap question over assigned number.
      if (asksSwap && /\b(swap|badli|badla|exchange)\b/i.test(candText)) {
        score += 4.5
        specificHits = Math.max(specificHits, 1)
      }
      if (score > bestScore) {
        bestScore = score
        bestId = q.id
        bestSpecific = specificHits
      }
    }
    if (bestId && bestSpecific >= 1 && bestScore >= 3.2) {
      return { kind: 'ask', questionId: bestId }
    }
  }

  if (isGreeting(raw)) {
    return { kind: 'reply', text: `Namaste sir, ji boliye — kya jaanna chahte hain?` }
  }

  // Natural honest fallback — never dictate menu topics to the player!
  return {
    kind: 'reply',
    needsAi: true,
    text: 'Sir, mujhe is baare me nahi pata.',
  }
}

/**
 * Matches a player's free-text order or question for Constable Ramesh
 * strictly against live state and currently unlocked records/commands.
 */
export function matchConstableFreeText(
  input: string,
  ctx: {
    rameshLocation: 'cabin' | 'reception'
    rahulState: 'reception' | 'walking_to_cabin' | 'cabin' | 'leaving' | 'home'
    records: FreeTextRecord[]
    commands: FreeTextCommand[]
    complaintSummary: string
    hasInvoice: boolean
    complainantTalked?: boolean
    complainantName?: string
  },
): ConstableFreeTextMatch {
  const raw = input.trim()
  if (!raw) return { kind: 'reply', text: 'Ji sir, boliye — kya kaam hai?' }

  const lower = raw.toLowerCase()
  const tokens = normalizeTokens(raw)
  const groups = expandGroups(tokens)

  // Casual/out-of-context chat goes directly to Layer 2 AI so Ramesh answers that exact topic naturally.
  if (isCasualOutOfContext(raw)) {
    return {
      kind: 'reply',
      needsAi: true,
      text: 'Ji sir, abhi thoda busy hoon duty mein — par aap pooch sakte hain.',
    }
  }

  // Direct question about Ramesh's own name/identity must answer about Ramesh, not the complainant.
  if (isSelfIdentityQuestion(raw)) {
    return { kind: 'reply', text: 'Sir, main Constable Ramesh Kumar hoon — aapka order follow karne ke liye ready hoon.' }
  }

  // 1. Live complainant movement orders
  if (
    ctx.rahulState === 'home' &&
    /\b(wapas|dobara|phir|fir|recall|call back|bulao|bula)\b/i.test(lower) &&
    /\b(rahul|complainant|ladka|usse|use|bula|recall|wapas)\b/i.test(lower)
  ) {
    return { kind: 'recall_complainant' }
  }

  if (
    ctx.rahulState === 'reception' &&
    /\b(bill|invoice|id|details|ready|taiyar|paper|document|kagaz)\b/i.test(lower) &&
    /\b(ready|taiyar|karwa|bolo|bol|rakho|rakhne|pehle|check)\b/i.test(lower)
  ) {
    return { kind: 'prep_details' }
  }

  if (isStopFollowIntent(raw)) {
    return { kind: 'stop_follow' }
  }
  if (
    isFollowIntent(raw) &&
    !/\b(rahul|complainant|ladka|usse|use)\s+ko\s+(andar|cabin|bhej)/i.test(lower)
  ) {
    return { kind: 'follow' }
  }

  if (
    ctx.rahulState === 'reception' &&
    /\b(andar|inside|cabin|bhej|bhejo|send|bula|bulao|call)\b/i.test(lower) &&
    !/\b(reception|bahar|wapas|home|ghar)\b/i.test(lower)
  ) {
    return { kind: 'send_complainant' }
  }

  if (
    ctx.rameshLocation === 'cabin' &&
    /\b(reception|bahar|outside|ruko|wait|wapas jao|niklo|chale jao|theek hai|thik hai|bas|ok)\b/i.test(lower) &&
    !/\b(andar|cabin me bhej|rahul ko bhej)\b/i.test(lower)
  ) {
    return { kind: 'stay_reception' }
  }

  // 2. Match unlocked constable commands (bring / inspect) — dynamic across all cases!
  const inspectIntent = /\b(bag|kitbag|check|search|inspect|talashi|dekho|khulwa)\b/i.test(lower)
  const bringIntent = /\b(bula|bulao|lao|laao|bring|station|pakad|summon|utha|interrogate|pooch)\b/i.test(lower)

  let bestCmd: FreeTextCommand | null = null
  let bestCmdScore = 0
  for (const cmd of ctx.commands) {
    let { score } = scoreOverlap(tokens, groups, `${cmd.target} ${cmd.label}`)
    if (cmd.kind === 'inspect' && inspectIntent) score += 2.2
    if (cmd.kind === 'bring' && bringIntent) score += 2.2
    if (cmd.kind === 'inspect' && !inspectIntent && bringIntent) score -= 2
    if (score > bestCmdScore) {
      bestCmdScore = score
      bestCmd = cmd
    }
  }
  if (bestCmd && bestCmdScore >= 3.2) {
    return { kind: 'command', command: bestCmd.kind, target: bestCmd.target }
  }

  // 3. Match unlocked record requests (CCTV, register, photos, attendance, etc.)
  let bestRec: FreeTextRecord | null = null
  let bestRecScore = 0
  let bestRecSpecific = 0
  for (const r of ctx.records) {
    const { score, specificHits } = scoreOverlap(tokens, groups, `${r.id} ${r.label} ${r.location}`)
    if (score > bestRecScore) {
      bestRecScore = score
      bestRec = r
      bestRecSpecific = specificHits
    }
  }
  if (bestRec && bestRecSpecific >= 1 && bestRecScore >= 3.0) {
    return { kind: 'command', command: 'request', target: bestRec.id }
  }

  // 4. Complainant bill / ID / strictly what Ramesh ACTUALLY heard (only short focused questions!)
  const isShortSimpleQuestion = raw.length <= 42 && !/\b(number\s*lo|location|trace|track|cdr|imei|tower|cyber|telecom|nikal|nikalo|kitna\s+time)\b/i.test(lower)
  if (isShortSimpleQuestion && /\b(bill|invoice|rasid|receipt|id|identity|aadhar|card|document|proof)\b/i.test(lower)) {
    return { kind: 'bill' }
  }
  if (
    isShortSimpleQuestion &&
    /\b(naam|name|kaun|who)\b/i.test(lower) &&
    !/\b(kya hua|what happened|chori|complaint|report|story|matter)\b/i.test(lower)
  ) {
    if (ctx.complainantTalked && ctx.complainantName) {
      return { kind: 'info', text: `Naam ${ctx.complainantName} hai sir.` }
    }
    return {
      kind: 'info',
      text: ctx.rahulState === 'reception'
        ? 'Naam abhi poocha nahi sir — woh ghabraya hua tha, maine bas paani pilake reception me baitha diya. Bolo toh pooch ke aaun ya usse andar bhej doon?'
        : 'Naam maine pehle poocha nahi tha sir — aap khud usse baat kar sakte hain.',
    }
  }
  if (isShortSimpleQuestion && /\b(kya hua|what happened|complaint|report)\b/i.test(lower)) {
    const brief = (ctx.complaintSummary || '').trim()
    const isCase1AcademyPhone = /cricket academy.*phone|neela phone/i.test(brief)
    if (isCase1AcademyPhone) {
      return {
        kind: 'info',
        text: ctx.rahulState === 'reception'
          ? 'Sir, usne bas itna bataya hai ki cricket academy canteen se uska phone chori ho gaya hai. Baaki details maine abhi nahi poochi — bolo toh andar bhej doon?'
          : 'Sir, mujhe bas itna hi pata tha ki cricket academy canteen se uska phone chori hua hai. Baaki aap usse khud pooch lein.',
      }
    }
    const shortBrief = brief.length > 130 ? `${brief.slice(0, 130).replace(/\s+\S*$/, '')}…` : brief
    return {
      kind: 'info',
      text: ctx.rahulState === 'reception'
        ? `Sir, complaint me itna bataya gaya hai: "${shortBrief || 'ek zaroori maamla hai.'}" Baaki aap khud pooch sakte hain.`
        : `Sir, mujhe bas itna hi pata hai: "${shortBrief || 'ek zaroori maamla hai.'}" Baaki details complainant se ya spot par confirm kar lein.`,
    }
  }

  if (isIdentityQuestion(raw)) {
    return { kind: 'reply', text: 'Sir, main Constable Ramesh Kumar hoon — aapka order follow karne ke liye ready hoon.' }
  }
  if (isGreeting(raw)) {
    return { kind: 'reply', text: 'Jai Hind sir! Boliye kya hukm hai?' }
  }

  // Safe, zero-spoiler fallback when player asks about something not yet discovered.
  if (/\b(bag|cctv|camera|register|photo|attendance|footage|record|suspect|culprit)\b/i.test(lower)) {
    return {
      kind: 'reply',
      text: 'Sir, abhi is baare me mere paas koi pakki jaankari ya record lead nahi hai. Pehle complainant ya scene se confirm kar lein?',
    }
  }

  return {
    kind: 'reply',
    needsAi: true,
    text: ctx.rahulState === 'reception'
      ? 'Sir, samajh nahi aaya — bolo toh Rahul ko andar cabin me bhej doon, usse bill ready karwaun, ya aap kuch aur poochna chahte hain?'
      : 'Ji sir, thoda clearly batayein — record mangwana hai, kisi ko station bulana hai, ya kuch aur poochna hai?',
  }
}
