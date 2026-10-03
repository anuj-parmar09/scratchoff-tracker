// Creates demo logins and stores in the local Firebase emulators, for trying the app with npm run dev:local
const AUTH = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1'
const FIRESTORE = 'http://127.0.0.1:8080/v1/projects/demo-scratchoff/databases/(default)/documents'
const PASSWORD = 'password1'

async function createLogin(email) {
  const response = await fetch(`${AUTH}/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  })
  return (await response.json()).localId
}

async function createStore(id, name, members) {
  await fetch(`${FIRESTORE}/stores/${id}`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        name: { stringValue: name },
        members: { arrayValue: { values: members.map((uid) => ({ stringValue: uid })) } },
      },
    }),
  })
}

const [storeA, storeB, owner] = await Promise.all(
  ['store-a@demo.local', 'store-b@demo.local', 'owner@demo.local'].map(createLogin),
)
await createStore('store-a', 'Store A', [storeA, owner])
await createStore('store-b', 'Store B', [storeB, owner])
console.log(`Demo logins (password ${PASSWORD}): store-a@demo.local, store-b@demo.local, owner@demo.local`)
