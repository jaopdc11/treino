import { useSyncExternalStore } from 'react'
import type { State, Store } from './store'

export function useStoreState(store: Store): State {
  return useSyncExternalStore(store.subscribe, store.state)
}
