// Each M starts a new pen-down gesture. Coordinates are in a 10 × 10 writing box.
const shapes: Record<string, string> = {
  ㄱ:'M1 1 Q5 1.3 9 1 Q9 5 8.4 9', ㄴ:'M1 1 Q.8 6 1.3 9 Q5 9.3 9 8.8',
  ㄷ:'M1 1 Q5 1.2 9 1 M1 1 Q.7 5 1.2 9 Q6 9.2 9 8.6',
  ㄹ:'M1 1 Q5 1.4 9 1 L8.7 4.8 M1.4 5 Q5 5.2 8.7 4.8 M1.4 5 L1.2 9 Q5 9.2 9 8.8',
  ㅁ:'M1 1 Q.8 5 1.2 9 M1 1 Q5 1 9 .8 L8.8 8.7 M1.2 9 L8.8 8.7',
  ㅂ:'M1 1 L1.2 9 M8.8 .8 L8.6 9 M1.2 5 L8.7 4.7 M1.2 9 L8.6 8.8',
  ㅅ:'M5.8 1 Q5 5 1 9 M5 4 Q6.5 7 9.4 8.8',
  ㅇ:'M5 .9 C-.4 .9 -.7 9.5 5 9.2 C10.9 9 10.6 1 5 .9',
  ㅈ:'M1 1.5 Q5 1.7 9 1.2 M6 1.5 Q5.8 5.8 .8 9 M5 5 Q7 7.5 9.2 8.8',
  ㅊ:'M4 .5 L6.3 1.7 M1 3.3 Q5.3 3.5 9 3 M5.8 3.3 Q5 6.6 1 9.5 M4.9 6 Q7 8.1 9.4 9.3',
  ㅋ:'M1 1 Q5 1.4 9 1 L8.5 9 M1.6 5.2 L8.8 4.8',
  ㅌ:'M1 1 L9 1 M1.1 4.9 L8.4 4.7 M1 1 L1.2 9 Q6 9 9 8.7',
  ㅍ:'M.7 1.5 Q5 1.8 9.3 1 M3 1.6 L3.4 8.6 M7.2 1.4 L6.8 8.5 M.7 9 Q5.5 9 9.4 8.5',
  ㅎ:'M4 .2 L6 1.2 M1 2.7 Q5 3.1 9 2.4 M5 4.1 C.4 4 .4 9.5 5 9.4 C9.7 9.3 9.5 4.2 5 4.1',
  ㅏ:'M3 .5 Q3.2 5 2.9 9.7 M3.2 4.7 L9 4.3', ㅑ:'M3 .4 L2.9 9.7 M3 3.3 L8.7 3 M3 6.3 L8.9 6',
  ㅓ:'M1 4.8 L7 4.4 M7 .5 Q7.4 5 7 9.6', ㅕ:'M1 3.3 L7 3 M1 6.3 L7 6 M7 .4 L7 9.6',
  ㅗ:'M5 1.4 L5 7.2 M.4 7.6 Q5 7.7 9.6 7', ㅛ:'M3 1.4 L3.1 7.1 M7 1.3 L6.9 7 M.4 7.5 Q5 7.6 9.6 7',
  ㅜ:'M.4 2.5 Q5 2.7 9.6 2.1 M5.4 2.5 Q5.4 6 5 9', ㅠ:'M.4 2.4 L9.6 2 M3.2 2.4 L3 9 M7.4 2.3 L7 8.8',
  ㅡ:'M.4 5.5 Q5.3 5.5 9.7 4.8', ㅣ:'M5 .4 Q5.4 5 5 9.6',
}
const paired: Record<string, string> = {
  ㄲ:'ㄱㄱ', ㄸ:'ㄷㄷ', ㅃ:'ㅂㅂ', ㅆ:'ㅅㅅ', ㅉ:'ㅈㅈ',
  ㄳ:'ㄱㅅ', ㄵ:'ㄴㅈ', ㄶ:'ㄴㅎ', ㄺ:'ㄹㄱ', ㄻ:'ㄹㅁ', ㄼ:'ㄹㅂ', ㄽ:'ㄹㅅ', ㄾ:'ㄹㅌ', ㄿ:'ㄹㅍ', ㅀ:'ㄹㅎ', ㅄ:'ㅂㅅ',
  ㅐ:'ㅏㅣ', ㅒ:'ㅑㅣ', ㅔ:'ㅓㅣ', ㅖ:'ㅕㅣ',
}
const mixed: Record<string, string> = { ㅘ:'ㅗㅏ', ㅙ:'ㅗㅐ', ㅚ:'ㅗㅣ', ㅝ:'ㅜㅓ', ㅞ:'ㅜㅔ', ㅟ:'ㅜㅣ', ㅢ:'ㅡㅣ' }
const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const vowels = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const finals = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'

export interface InkStroke { path: string; x: number; y: number; width: number; height: number }

export function hangulStrokes(letter: string): InkStroke[] {
  const result: InkStroke[] = []
  function place(jamo: string, x: number, y: number, w: number, h: number) {
    const pair = paired[jamo]
    if (pair) {
      place(pair[0], x, y, w * .49, h)
      place(pair[1], x + w * .52, y, w * .48, h)
      return
    }
    for (const path of shapes[jamo]?.match(/M[^M]+/g) ?? []) result.push({ path, x, y, width: w, height: h })
  }
  const index = letter.codePointAt(0)! - 0xac00
  if (index < 0 || index > 11171) {
    if (mixed[letter]) {
      place(mixed[letter][0], .02, .49, .63, .4)
      place(mixed[letter][1], .63, .03, .32, .85)
    } else place(letter, .08, .11, .84, .78)
    return result
  }
  const first = initials[Math.floor(index / 588)]
  const vowel = vowels[Math.floor(index / 28) % 21]
  const last = finals[index % 28]
  const h = last === ' ' ? .92 : .60
  if (mixed[vowel]) {
    place(first, .05, .04, .49, h * .62)
    place(mixed[vowel][0], .02, h * .62, .66, h * .39)
    place(mixed[vowel][1], .62, .015, .33, h)
  } else if ('ㅗㅛㅜㅠㅡ'.includes(vowel)) {
    place(first, .16, .015, .68, h * .6)
    place(vowel, .02, h * .61, .95, h * .4)
  } else {
    place(first, .02, h * .15, .51, h * .73)
    place(vowel, .55, .025, .43, h)
  }
  if (last !== ' ') place(last, .16, .65, .68, .32)
  return result
}

// Single-line pen outlines for the Latin alphabet, numbers and common punctuation.
const latin: Record<string,string> = {
  a:'M8 4 C2 1 -1 10 4 9 Q7 9 8 4 L8.5 9', b:'M2 0 L1.6 9 Q2 4 5 3.5 C11 2 9 11 2 9',
  c:'M8 4 C3 1 -1 8 3 9 Q6 10 8 8', d:'M8 4 C2 1 -1 9 4 9 Q8 9 8.5 0 L8 9',
  e:'M1.5 6.4 Q9 6.3 7 3.9 C4 1.8 .2 5 1.8 8 Q4 11 8 8.5',
  f:'M7 .6 Q3-1 3.3 4 L2.8 10 M.8 4.4 L7.4 4', g:'M8 4 C2 1 -1 9 4 9 Q7 9 8 4 L7.6 10 Q7 14 2 12',
  h:'M2 0 L1.6 9 Q4 2 6.6 3.7 Q8 4 7.6 9', i:'M4 4 L3.5 9 M4.2 1 L4.3 1.2',
  j:'M6 4 L5.6 10 Q5 13 2 12 M6.3 1 L6.4 1.2', k:'M2 0 L1.7 9 M8 3.5 L2.5 6.4 L8.4 9.3',
  l:'M4 0 Q3 6 3.5 9 L5 9', m:'M1 3.7 L.8 9 Q2 3.4 4.4 4 L4.5 9 Q6 3 8.5 4 L9 9',
  n:'M2 3.5 L1.7 9 Q4 2.8 6.7 3.8 Q8 4.3 7.8 9', o:'M5.7 3.4 C.3 2.8 -.2 9.4 4.6 9.4 C9.6 10 10 3.8 5.7 3.4',
  p:'M2.1 3.9 L1.4 12 M2.1 5 C7 .5 11 5.2 7.4 8 Q4 10.2 2 8', q:'M8 4 C1.5 1 .2 9.5 4.8 9 Q7 8.9 8 4 L7.8 12',
  r:'M2 3.6 L1.8 9 Q3.8 2.4 8 4', s:'M8 4 Q4.4 2 2.6 4.2 Q1.4 5.7 5.5 6.5 Q10 8.4 6 9.4 Q3 10 1 8.8',
  t:'M4 1 L3.3 7.5 Q3.1 10.3 7.2 8.8 M.9 4 L7.7 3.6', u:'M2 3.6 Q-.1 11 4.6 9 Q7.5 7.7 8 3.6 L7.8 9',
  v:'M1 3.5 L4.6 9.4 L9 3.4', w:'M.5 3.6 L2.5 9 L5 5 L7 9.2 L9.7 3.5',
  x:'M1.5 3.5 L8.5 9 M8 3.6 L1.4 9', y:'M1 3.6 L5 8.8 M9 3.4 L4 11 Q3 13 1 12',
  z:'M1.7 4 L8.2 3.6 L1.7 9 L8.7 8.8',
  A:'M.5 9.5 L5 .3 L9 9.5 M2.2 6 L7.4 5.8', B:'M1.8 9.5 L2 .5 C10-1 10 4.9 2.2 4.8 C11 3.9 11 10 1.8 9.5',
  C:'M9 1.5 C1-3 -2 11 6 9.4 Q8 9.2 9 8', D:'M2 .5 L1.8 9.5 Q10 10 9 4.6 Q8 .2 2 .5',
  E:'M8.8 .5 L2 .8 L1.8 9.3 L9 9 M2 4.9 L7.5 4.7', F:'M2 9.5 L2 .6 L9 .4 M2 4.9 L7.4 4.8',
  G:'M9 1.6 C1-3 -2 11 6 9.4 Q8 9.2 9 8 L9 5.5 L5.6 5.6', H:'M1.6 .5 L1.5 9.5 M8.8 .4 L8.4 9.4 M1.8 5 L8.4 4.7',
  I:'M2 .7 L8 .5 M5 .7 L4.7 9 M2 9.3 L7.8 9.1', J:'M8 .5 L7.6 7 Q7 11 2 8.5',
  K:'M2 .5 L1.8 9.4 M8.7 .4 L2.3 5 L9 9.5', L:'M2 .4 L1.8 9.4 L9 9',
  M:'M1 9.4 L1.8 .6 L5 6 L8.9 .4 L9.1 9.4', N:'M1.6 9.4 L2 .5 L8.5 9.4 L9 .5',
  O:'M5.5 .5 C-.6-.3 -.6 9.5 4.7 9.6 C11 10.4 11 .5 5.5 .5', P:'M1.8 9.5 L2 .6 C11-1 11 6.2 2.1 5.2',
  Q:'M5.5 .5 C-.6-.3 -.6 9.5 4.7 9.6 C11 10.4 11 .5 5.5 .5 M6 7 L10 11',
  R:'M1.8 9.4 L2 .6 C11-1 11 6 2.1 5.2 M4.9 5.3 L9.1 9.4', S:'M9 1.4 C3-2 -1 3.6 4.3 5 C12 6.6 8.7 12 1 8.3',
  T:'M.5 .8 L9.6 .4 M5.1 .7 L4.8 9.5', U:'M1.6 .5 L1.5 6.7 C1.6 11 8.2 11 8.5 6.5 L8.8 .5',
  V:'M.7 .6 L4.6 9.6 L9.4 .4', W:'M.3 .5 L2.4 9.4 L5.1 3.8 L7.1 9.5 L9.7 .5',
  X:'M1 .5 L9 9.5 M9 .5 L1 9.5', Y:'M.6 .5 L4.9 5.3 L9.4 .4 M4.9 5.3 L4.7 9.5', Z:'M1 .8 L9 .5 L1.1 9.4 L9.3 9',
  '0':'M5 .5 C-.2 .4 .1 9.6 4.8 9.5 C10 9.4 10 .7 5 .5','1':'M2.1 3 L5.4 .7 L5.1 9.3','2':'M1.5 2.5 Q5-1.4 8 1.5 Q10 4 1.5 9.3 L8.8 9',
  '3':'M1.8 1.5 Q10-1.2 7.4 3.4 L4.6 4.8 Q10.7 4.6 8 8 Q5.7 10.8 1.2 8.5','4':'M7.6 .5 L1 6.4 L9 6 M7 .8 L6.8 9.6','5':'M8.6 .6 L2.5 .8 L2.2 4.5 Q8.2 2.9 8.4 6.5 Q8.2 11 1.5 8.7',
  '6':'M7.5 .4 Q1.1 2.8 1.6 7.2 Q2 10.8 6.7 9.1 C11 6 6.6 2 2 6','7':'M1 .8 L9 .6 L4 9.4','8':'M5 .6 C.3 .3 .8 4.2 5 5 C11 6.8 9.4 10.2 4.6 9.6 C-.9 9 .8 6.1 5 5 C10.6 2.7 9.1 .6 5 .6',
  '9':'M8 4 C8-1.5 .6-.4 1.2 3.7 Q1.8 7 7.8 4 L6.8 9.6',
  '.':'M3 9 l.28 .1', ',':'M3.6 8.6 q0 1.8-1.6 3', '!':'M3.6 .7 L3 6.8 M3 9 l.25 .1',
  '?':'M1.3 2.3 Q5-1.6 7.4 1.6 Q9 3.3 5.3 5.1 Q4 5.8 4.1 6.9 M4 9 l.25 .1',
  '-':'M1 5.5 L8.5 5.1', '~':'M.3 5.8 Q2.5 2.4 5 5 Q7.4 7.5 9.7 4.4',
}
export function letterStrokes(letter: string): InkStroke[] {
  const path = Object.prototype.hasOwnProperty.call(latin, letter) ? latin[letter] : undefined
  if (!path) return hangulStrokes(letter)
  return path.match(/M[^M]+/g)!.map(path => ({ path, x: 0, y: .06, width: 1, height: .87 }))
}
