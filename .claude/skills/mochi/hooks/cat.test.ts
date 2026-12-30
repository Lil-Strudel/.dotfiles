import { expect, mock, test } from 'claude-code/testing'

import { growthOf, momentOf, spriteOf, stageOf, type Mood, type Stage } from './cat'

const ran = (command: string, output = '', isError = false) => momentOf({ command, output, isError })

test('commits are spotted, lookalikes are not', async () => {
  for (const command of [
    'git commit -m "feat: x"',
    'yadm commit -m x',
    'cd repo && git add . && git commit -m x',
    'git -C /repo commit -m x',
    'git -c commit.gpgsign=false commit -m x',
    'GIT_EDITOR=true git commit --amend',
  ]) {
    expect(ran(command)).toBe('commit')
  }
  for (const command of ['git log --grep commit', 'echo "git commit"', 'git commit-graph write', 'git status']) {
    expect(ran(command)).toBe(null)
  }
})

test('test runs are green only when nothing failed', async () => {
  expect(ran('go test ./...', 'ok  pkg 0.1s')).toBe('green')
  expect(ran('pnpm run test:unit', '12 passed, 0 failed')).toBe('green')
  expect(ran('go test ./... | tail', 'FAIL pkg 0.1s')).toBe('fail')
  expect(ran('npx vitest run', '2 failed | 3 passed')).toBe('fail')
  expect(ran('go test ./...', '', true)).toBe('fail')
  expect(ran('ls testdata')).toBe(null)
})

test('it grows at 25 and 100 fish', async () => {
  expect([0, 24, 25, 99, 100].map(stageOf)).toEqual(['kitten', 'kitten', 'cat', 'cat', 'chonk'])
  expect(growthOf(24)).toBe('1 more to become a cat')
  expect(growthOf(60)).toBe('40 more to become a chonk')
  expect(growthOf(100)).toBe('fully chonked')
})

test('every frame is four rows that fit the sprite column', async () => {
  const stages: Stage[] = ['kitten', 'cat', 'chonk']
  const moods: Mood[] = ['idle', 'working', 'nap', 'fail', 'green', 'commit', 'pet']
  for (const stage of stages) {
    for (const mood of moods) {
      for (let tick = 0; tick < 40; tick++) {
        const rows = spriteOf(stage, mood, tick)
        expect(rows.length).toBe(4)
        expect(new Set(rows.map(({ fur }) => fur.length)).size).toBe(1)
        for (const { fur, extra } of rows) expect(fur.length + 1 + extra.length <= 24).toBe(true)
      }
    }
  }
})

const BAND = {
  plugin: 'mochi',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 20,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('a commit earns a fish, a pet purrs, and hide hides', async ($, on) => {
  mock.store(on, { fish: 24 })
  on('command.register', () => ({ value: { command: 'mochi' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {}, text: '' }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const card = async (args = '') =>
    (await $.command.run({
      command: 'mochi',
      args,
      origin: { kind: 'composer' },
      presentation: { isFullscreen: false, columns: 120 },
    })).text ?? ''
  expect(await card()).toMatch(/Mochi the kitten/)

  const ui = await $.ui.mount(BAND)
  await $.tool.call({ tool: 'Bash', command: 'git commit -m x' })
  expect(await card()).toMatch(/Mochi the cat\n25 fish/)
  expect(await ui.find({ type: 'Text', text: /nom nom nom/, in: 'mochi' })).toBeDefined()

  await ui.advance(8000)
  await ui.pointer({ type: 'down', x: 3, y: 1, button: 'left' })
  expect(await ui.find({ type: 'Text', text: /purr|prrrp|continue|mew|ears/, in: 'mochi' })).toBeDefined()

  await card('hide')
  expect(await ui.find({ type: 'Client' })).toBe(undefined)
  await ui.unmount()
})
