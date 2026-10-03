import type { Store } from '../storage.ts'

type Props = {
  stores: Store[]
  onPick: (store: Store) => void
  onSignOut: () => void
}

export function StorePicker({ stores, onPick, onSignOut }: Props) {
  return (
    <main className="sign-in">
      <h1>Choose a store</h1>
      {stores.length === 0 ? (
        <p className="empty">This login isn't linked to a store yet. Ask the owner to add it in Firebase.</p>
      ) : (
        <ul className="store-list">
          {stores.map((store) => (
            <li key={store.id}>
              <button type="button" onClick={() => onPick(store)}>
                {store.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="secondary" onClick={onSignOut}>
        Sign out
      </button>
    </main>
  )
}
