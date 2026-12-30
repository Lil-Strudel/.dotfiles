export type Moment = 'fail' | 'green' | 'commit' | 'pet'

export type Happening = { moment: Moment; line: string; count: number }

export type Mochi = {
  fish: number
  isMuted: boolean
  isHidden: boolean
  latest: Happening | null
}

declare module 'claude-code' {
  interface PluginState {
    mochi: { cat: Mochi }
  }
}
