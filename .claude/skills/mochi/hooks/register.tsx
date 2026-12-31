import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Mochi, Moment } from '../types'
import type { BoardProps } from './board'
import { SPRITE_ROWS, SPRITE_WIDTH, faceOf, growthOf, lineFor, momentOf, stageOf } from './cat'

const NEWBORN: Mochi = { fish: 0, isMuted: false, isHidden: false, latest: null }
const cat = atom({ plugin: 'mochi', key: 'cat' } as const, NEWBORN)

const STORE_ATTEMPTS = 5

const HELP = '/mochi [pet | mute | unmute | hide | show]'

const countOf = (stored: unknown): number => (typeof stored === 'number' ? stored : 0)

const earnFish = async ($: EngineInterface): Promise<number> => {
  for (let attempt = 0; attempt < STORE_ATTEMPTS; attempt++) {
    const { value, version } = await $.store.get('fish', { isVersioned: true })
    const fish = countOf(value) + 1
    const { isSet } = await $.store.set('fish', fish, { ifVersion: version })
    if (isSet) return fish
  }
  return countOf(await $.store.get('fish'))
}

const react = async ($: EngineInterface, moment: Moment): Promise<void> => {
  const earned = moment === 'commit' ? await earnFish($) : null
  await update($, cat, mochi => {
    const count = (mochi.latest?.count ?? 0) + 1
    return {
      ...mochi,
      fish: earned ?? mochi.fish,
      latest: { moment, count, line: lineFor(moment, count) },
    }
  })
}

const setMuted = async ($: EngineInterface, isMuted: boolean): Promise<void> => {
  await $.store.set('isMuted', isMuted)
  await update($, cat, mochi => ({ ...mochi, isMuted }))
}

const setHidden = async ($: EngineInterface, isHidden: boolean): Promise<void> => {
  await $.store.set('isHidden', isHidden)
  await update($, cat, mochi => ({ ...mochi, isHidden }))
}

const cardOf = ({ fish, isMuted, isHidden }: Mochi): string =>
  [
    `${faceOf('idle', 0)}  Mochi the ${stageOf(fish)}`,
    `${fish} fish eaten, ${growthOf(fish)}`,
    ...(isMuted ? ['muted: /mochi unmute'] : []),
    ...(isHidden ? ['hiding: /mochi show'] : []),
    HELP,
  ].join('\n')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'mochi',
      description: 'Check on Mochi, the cat above your prompt',
      argumentHint: '[pet | mute | unmute | hide | show]',
    })
    const fish = countOf(await $.store.get('fish'))
    const isMuted = (await $.store.get('isMuted')) === true
    const isHidden = (await $.store.get('isHidden')) === true
    await update($, cat, mochi => ({ ...mochi, fish, isMuted, isHidden }))

    return next(e)
  })

  on('command.run', { command: 'mochi' }, async ($, e) => {
    switch (e.args.trim()) {
      case '':
        return { text: cardOf(await read($, cat)) }
      case 'pet':
        await react($, 'pet')
        return { text: 'purrrr' }
      case 'mute':
        await setMuted($, true)
        return { text: 'Mochi will keep quiet.' }
      case 'unmute':
        await setMuted($, false)
        return { text: 'mew!' }
      case 'hide':
        await setHidden($, true)
        return { text: 'Mochi is under the bed. /mochi show brings them back.' }
      case 'show':
        await setHidden($, false)
        return { text: 'Mochi is back.' }
      default:
        return { text: HELP }
    }
  })

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || e.run_in_background) return ran

    const moment = momentOf({ command: e.command, isError: ran.isError === true, output: ran.text ?? '' })
    const isSubagentChatter = e.agentId !== undefined && moment !== 'commit'
    if (moment && !isSubagentChatter) await react($, moment)

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.message', async ($, e, next) => {
    if (e.element !== 'mochi') return next(e)
    await react($, 'pet')
    return {}
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    const { fish, latest, isMuted, isHidden } = await read($, cat)
    if (e.surface !== 'terminal' || isHidden) return next(e)

    const { Box, Client } = $.ui.resolve(e)
    const columns = e.props.floatColumns
    const rows = e.props.floatRows
    const isCompact = rows < SPRITE_ROWS || columns < SPRITE_WIDTH
    const props: BoardProps = { fish, latest, isMuted, isWorking: e.props.isWorking, isCompact, columns, rows }

    // A zero-width cell takes no room from the prompt; the floating Box paints over the transcript instead.
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" right={0} width={columns}>
          <Client key="mochi" module="./board.tsx" width={columns} props={props} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { fish, latest, isMuted, isHidden } = await read($, cat)
    const isFloating = e.viewport?.isFullscreen === true
    if (e.surface !== 'terminal' || isFloating || isHidden || e.props.hasSurvey) return next(e)

    const { Client } = $.ui.resolve(e)
    const props: BoardProps = { fish, latest, isMuted, isWorking: e.props.isWorking, isCompact: true, columns: 0, rows: 0 }

    return <Client key="mochi" module="./board.tsx" width={e.props.bodyColumns} props={props} />
  })
}
