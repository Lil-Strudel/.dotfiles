import type { Moment } from '../types'

export type Stage = 'kitten' | 'cat' | 'chonk'
export type Mood = Moment | 'idle' | 'working' | 'nap'
export type Row = { fur: string; extra: string }

export const SPRITE_ROWS = 4
export const SPRITE_WIDTH = 24

const CAT_AT = 25
const CHONK_AT = 100

export const stageOf = (fish: number): Stage =>
  fish >= CHONK_AT ? 'chonk' : fish >= CAT_AT ? 'cat' : 'kitten'

export const growthOf = (fish: number): string => {
  if (fish >= CHONK_AT) return 'fully chonked'
  const goal = fish < CAT_AT ? CAT_AT : CHONK_AT
  return `${goal - fish} more to become a ${stageOf(goal)}`
}

const COMMAND_START = String.raw`(?:^|[;&|(\n])\s*(?:\w+=\S*\s+)*`
const COMMIT = new RegExp(String.raw`${COMMAND_START}(?:git|yadm)(?:\s+--?[\w-]+(?:[= ]\S+)?)*\s+commit(?![\w-])`)
const TEST = new RegExp(
  String.raw`${COMMAND_START}(?:go test|cargo test|make test|pytest|(?:npm|pnpm|yarn|bun)(?: run)? test|(?:(?:npx|bunx|pnpm|yarn) )?(?:vitest|jest)|claude plugin test)(?![\w-])`,
)
const FAILED_TEST_OUTPUT = /\bFAIL(?:ED)?\b|\b[1-9]\d* fail(?:ed|ing|ures?)?\b/

export type Run = { command: string; isError: boolean; output: string }

export const momentOf = ({ command, isError, output }: Run): Moment | null => {
  if (isError) return 'fail'
  if (COMMIT.test(command)) return 'commit'
  if (!TEST.test(command)) return null
  return FAILED_TEST_OUTPUT.test(output) ? 'fail' : 'green'
}

const LINES: Record<Moment, readonly string[]> = {
  fail: [
    'mrrp?! what was that',
    'i did not touch it. i was napping.',
    'hisss. bad command.',
    'have you tried sitting on it?',
    'it fell off the table by itself.',
  ],
  green: [
    'caught it! all green!',
    'pounce! got every last test.',
    'green. like the good grass.',
    'purrfect run.',
    'i helped.',
  ],
  commit: [
    'a fish! for me?',
    'nom nom nom. good commit.',
    'crunchy. very well documented.',
    'mrow! ship me another.',
    'i will remember this fish.',
  ],
  pet: [
    'purrrrrr',
    'prrrp. yes. right there.',
    'you may continue.',
    'mew.',
    'behind the ears, please.',
  ],
}

export const lineFor = (moment: Moment, count: number): string => {
  const lines = LINES[moment]
  return lines[count % lines.length]!
}

const EYES: Record<Mood, string> = {
  idle: '•ω•',
  working: '•ω•',
  nap: '˘ω˘',
  fail: '°o°',
  green: '^ω^',
  commit: '•ω•',
  pet: '˘ω˘',
}

const BLINK = '˘ω˘'
const isBlinking = (mood: Mood, tick: number): boolean =>
  (mood === 'idle' || mood === 'working') && tick % 11 === 10

const FISH_BITES = ['><(((°>  ', '><(((°> ', '><(((°>', '><(((', '><(', '><', '', '♡']
const SPARKLES: Record<Mood, readonly string[]> = {
  idle: [''],
  working: [''],
  nap: ['z', 'z z', 'Z z z', ''],
  fail: ['!', '!!'],
  green: ['*', '* *', '* * ', '*  *'],
  commit: FISH_BITES,
  pet: ['♡', '♡ ♡', '♡ ♡ ', '♡  '],
}

const sparkleOf = (mood: Mood, tick: number): string => {
  const frames = SPARKLES[mood]
  const isPlayedOnce = mood === 'commit'
  return frames[isPlayedOnce ? Math.min(tick, frames.length - 1) : tick % frames.length]!
}

type Shape = {
  width: number
  ears: string
  flickedEars: string
  face: (eyes: string) => string
  body: string
  feet: (left: string, right: string) => string
  loaf: string
}

const SHAPES: Record<Stage, Shape> = {
  kitten: {
    width: 8,
    ears: String.raw` /\_/\ `,
    flickedEars: String.raw` /\_/| `,
    face: eyes => `( ${eyes} )`,
    body: ' (≈ ≈)',
    feet: (left, right) => ` (${left}_${right})`,
    loaf: ' (___)',
  },
  cat: {
    width: 11,
    ears: String.raw`  /\_/\ `,
    flickedEars: String.raw`  /\_/| `,
    face: eyes => ` ( ${eyes} )`,
    body: '(  ≈ ≈  )',
    feet: (left, right) => `(__${left}_${right}__)`,
    loaf: '(_______)',
  },
  chonk: {
    width: 13,
    ears: String.raw`  /\___/\ `,
    flickedEars: String.raw`  /\___/| `,
    face: eyes => ` (  ${eyes}  )`,
    body: '(  ≈ ≈ ≈  )',
    feet: (left, right) => `(__${left}___${right}__)`,
    loaf: '(_________)',
  },
}

type Tail = { top: string; base: string }
const TAIL_RIGHT: Tail = { top: ' )', base: '_/' }
const TAIL_LEFT: Tail = { top: '(', base: '_)' }
const TAIL_PUFFED: Tail = { top: '}}', base: '}}' }
const TAIL_TUCKED: Tail = { top: '', base: '' }

const tailOf = (mood: Mood, tick: number): Tail => {
  if (mood === 'nap') return TAIL_TUCKED
  if (mood === 'fail') return TAIL_PUFFED
  const isSwishing = mood === 'idle' ? tick % 8 >= 6 : tick % 2 === 1
  return isSwishing ? TAIL_LEFT : TAIL_RIGHT
}

const feetOf = (shape: Shape, mood: Mood, tick: number): string => {
  if (mood === 'nap') return shape.loaf
  if (mood !== 'working') return shape.feet('u', 'u')
  return tick % 2 === 0 ? shape.feet('u', 'n') : shape.feet('n', 'u')
}

const puff = (body: string): string =>
  body.replaceAll('(', '{').replaceAll(')', '}').replaceAll('≈', '≋')

const POUNCE = [0, 2, 5, 5, 2, 0]
const leapOf = (mood: Mood, tick: number): string =>
  ' '.repeat(mood === 'green' ? POUNCE[tick % POUNCE.length]! : 0)

const eyesOf = (mood: Mood, tick: number): string =>
  isBlinking(mood, tick) ? BLINK : EYES[mood]

export const spriteOf = (stage: Stage, mood: Mood, tick: number): readonly Row[] => {
  const shape = SHAPES[stage]
  const tail = tailOf(mood, tick)
  const leap = leapOf(mood, tick)
  const place = (part: string): string => part.padEnd(shape.width) + leap
  const isFlicking = mood === 'idle' && tick % 17 === 16
  const body = mood === 'fail' ? puff(shape.body) : shape.body
  const sparkle = sparkleOf(mood, tick)
  const isEating = mood === 'commit'

  return [
    { fur: place(isFlicking ? shape.flickedEars : shape.ears), extra: isEating ? '' : sparkle },
    { fur: place(shape.face(eyesOf(mood, tick))), extra: isEating ? sparkle : '' },
    { fur: place(body + tail.top), extra: '' },
    { fur: place(feetOf(shape, mood, tick) + tail.base), extra: '' },
  ]
}

export const faceOf = (mood: Mood, tick: number): string => `=^${eyesOf(mood, tick)}^=`
