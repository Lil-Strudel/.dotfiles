import type { ClientSurface } from 'claude-code'

import type { Happening } from '../types'
import { faceOf, spriteOf, stageOf, type Mood } from './cat'

export type BoardProps = {
  fish: number
  latest: Happening | null
  isMuted: boolean
  isWorking: boolean
  isCompact: boolean
}

type Clock = { tick: number; seenCount: number; happenedAt: number; awakeAt: number }

const TICK_MS = 500
const ACT_TICKS = 8
const SPEECH_TICKS = 14
const NAP_AFTER_TICKS = 600
const LONG_AGO = -SPEECH_TICKS

const SPRITE_WIDTH = 24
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

let isWorking = false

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

  if (props.isCompact) {
    return (
      <Box justifyContent="flex-end">
        <Text wrap="truncate-end">
          {line && <Text color={CREAM}>{`${line}  `}</Text>}
          <Text color={ORANGE}>{faceOf(mood, frame)}</Text>
        </Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="row" justifyContent="flex-end">
      {line && (
        <Box borderStyle="round" borderColor={ORANGE} paddingX={1} alignSelf="flex-start">
          <Text color={CREAM} wrap="truncate-end">{line}</Text>
        </Box>
      )}
      <Box flexDirection="column" width={SPRITE_WIDTH}>
        {spriteOf(stageOf(props.fish), mood, frame).map(({ fur, extra }) => (
          <Text>
            <Text color={EXTRA_COLORS[mood]}>{`${extra} `.padStart(SPRITE_WIDTH - fur.length)}</Text>
            {fur.split(CREAM_PARTS).map(part => (
              <Text color={CREAM_PARTS.test(part) ? CREAM : ORANGE}>{part}</Text>
            ))}
          </Text>
        ))}
      </Box>
    </Box>
  )
}
