import type { ClientSurface } from 'claude-code'

import type { Happening } from '../types'
import { SPRITE_ROWS, faceOf, spriteOf, stageOf, type Mood, type Stage } from './cat'

export type BoardProps = {
  fish: number
  latest: Happening | null
  isMuted: boolean
  isWorking: boolean
  isCompact: boolean
  columns: number
  rows: number
}

type Clock = { tick: number; seenCount: number; happenedAt: number; awakeAt: number }

const TICK_MS = 500
const ACT_TICKS = 8
const SPEECH_TICKS = 14
const NAP_AFTER_TICKS = 600
const LONG_AGO = -SPEECH_TICKS

const BUBBLE_FRAME = 4
const BUBBLE_ROWS = 3
const GAP_COLUMNS = 1
const FRAMES_TO_MEASURE = 12
const ORANGE = '#b6927b'
const CREAM = '#c5c9c5'
const EXTRA_COLORS: Record<Mood, string> = {
  idle: CREAM,
  working: CREAM,
  nap: '#8ba4b0',
  fail: '#c4746e',
  green: '#87a987',
  commit: '#8ba4b0',
  pet: '#c4746e',
}

const CREAM_PARTS = /([•ω˘°≈≋]+)/
const SPACES = /( +)/

let isWorking = false

const widthOf = (stage: Stage, mood: Mood): number =>
  Math.max(
    ...Array.from({ length: FRAMES_TO_MEASURE }, (_, tick) => spriteOf(stage, mood, tick))
      .flat()
      .map(({ fur, extra }) => extra.length + GAP_COLUMNS + fur.length),
  )

const moodAt = (clock: Clock, props: BoardProps): Mood => {
  if (props.latest && clock.tick - clock.happenedAt < ACT_TICKS) return props.latest.moment
  if (props.isWorking) return 'working'
  return clock.tick - clock.awakeAt >= NAP_AFTER_TICKS ? 'nap' : 'idle'
}

export default function Board(props: BoardProps, surface: ClientSurface<Clock>) {
  const { Box, Text } = surface.elements
  isWorking = props.isWorking

  if (surface.state === undefined) {
    surface.setState({ tick: 0, seenCount: props.latest?.count ?? 0, happenedAt: LONG_AGO, awakeAt: 0 })
    surface.every(TICK_MS, () => {
      const clock = surface.state
      if (!clock) return
      const tick = clock.tick + 1
      surface.setState({ ...clock, tick, awakeAt: isWorking ? tick : clock.awakeAt })
    })
    surface.onPointer(event => {
      if (event.type === 'down') surface.post({ type: 'pet' })
    })
  }

  let clock = surface.state ?? { tick: 0, seenCount: props.latest?.count ?? 0, happenedAt: LONG_AGO, awakeAt: 0 }
  if (props.latest && props.latest.count !== clock.seenCount) {
    clock = { ...clock, seenCount: props.latest.count, happenedAt: clock.tick, awakeAt: clock.tick }
    surface.setState(clock)
  }

  const mood = moodAt(clock, props)
  const sinceHappening = clock.tick - clock.happenedAt
  const frame = sinceHappening < ACT_TICKS ? sinceHappening : clock.tick
  const isSpeaking = !props.isMuted && props.latest !== null && sinceHappening < SPEECH_TICKS
  const line = isSpeaking ? props.latest!.line : null
  const stage = stageOf(props.fish)
  // Measured over the whole animation, so the bubble beside the cat holds still while it plays.
  const spriteWidth = Math.max(widthOf(stage, mood), line ? widthOf(stage, props.latest!.moment) : 0)

  if (props.isCompact) {
    return (
      <Box justifyContent="flex-end">
        {line && <Text color={CREAM} wrap="truncate-end">{line}</Text>}
        {line && <Box width={2} />}
        <Text color={ORANGE}>{faceOf(mood, frame)}</Text>
      </Box>
    )
  }

  // Spaces become empty Boxes so the transcript behind the cat stays readable through its gaps.
  const inked = (art: string, colorOf: (part: string) => string) =>
    art.split(SPACES).map(run =>
      SPACES.test(run) ? (
        <Box width={run.length} />
      ) : (
        <Text>
          {run.split(CREAM_PARTS).map(part => (
            <Text color={colorOf(part)}>{part}</Text>
          ))}
        </Text>
      ),
    )

  const cat = (
    <Box flexDirection="column" flexShrink={0} width={spriteWidth}>
      {spriteOf(stage, mood, frame).map(({ fur, extra }) => (
        <Box flexDirection="row" justifyContent="flex-end" height={1}>
          {inked(extra, () => EXTRA_COLORS[mood])}
          <Box width={GAP_COLUMNS} />
          {inked(fur, part => (CREAM_PARTS.test(part) ? CREAM : ORANGE))}
        </Box>
      ))}
    </Box>
  )
  if (!line) return <Box justifyContent="flex-end">{cat}</Box>

  const lineColumns = line.length + BUBBLE_FRAME
  // Above, not beside: Claude Code caps the floating area at 40 columns, too few for most lines next to the cat.
  const isAbove = SPRITE_ROWS + BUBBLE_ROWS <= props.rows
  const bubble = (
    <Box
      borderStyle="round"
      borderColor={ORANGE}
      paddingX={1}
      flexShrink={0}
      alignSelf={isAbove ? 'flex-end' : 'flex-start'}
      width={Math.min(lineColumns, isAbove ? props.columns : props.columns - spriteWidth)}
    >
      <Text color={CREAM} wrap="wrap">{line}</Text>
    </Box>
  )

  return isAbove ? (
    <Box flexDirection="column" alignItems="flex-end">
      {bubble}
      {cat}
    </Box>
  ) : (
    <Box flexDirection="row" justifyContent="flex-end" alignItems="flex-end">
      {bubble}
      {cat}
    </Box>
  )
}
