---
title: A Guide to State Management in Angular for Beginners
date: 2026-12-12 12:00:00 +0900
comments: true
categories: angular
tags: [signal, state, ngrx]
---

State is data that changes, and the UI reads its display values from it. The useful way to learn the options is to grow one small example through every level, from a component-local signal to a SignalStore, and watch what breaks at each step. [Maja Hendzel's guide](https://angular.love/a-guide-to-state-management-in-angular-for-beginners)

The running example is a shop cart:

```typescript
interface CartItem {
  id: number;
  name: string;
  price: number;
  qty: number;
}
```

### Level 0 — State inside a component

When exactly one component needs the data, no service is required.

```typescript
@Component({
  selector: 'app-cart',
  template: `
    <p>Items in cart: {{ count() }}</p>
    <button (click)="add(product)">Add</button>
  `,
})
export class CartComponent {
  readonly items = signal<CartItem[]>([]);
  readonly count = computed(() => this.items().length);

  add(item: CartItem) {
    this.items.update(items => [...items, item]);
  }
}
```

`signal()` stores a value. `computed()` derives one and recomputes when its source changes.

**The breaking point.** A header badge and the cart page are unrelated components that both need the item count. Threading the value through several layers with `input()` and `output()` is tedious and wrong: the intermediate components do not care about the cart.

### Level 1a — A service with BehaviorSubject

For projects on Angular before 16, or RxJS-based codebases, the shared state lives in a root-provided service.

```typescript
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly _items$ = new BehaviorSubject<CartItem[]>([]);
  readonly items$ = this._items$.asObservable();

  add(item: CartItem) {
    this._items$.next([...this._items$.value, item]);
  }
}
```

Both components inject the same instance. The cost is the async surface: `async` pipe in every template, and derived values as piped operators.

### Level 1b — A signal-based service

With several interdependent pieces of state (items, discount code, saving flag), keep them in one state object rather than loose variables.

Three parts carry the design:

1. **`initialState`** — an explicit starting point.
2. **`select`** — components read only the slice they need; derived values such as the total are computed in one place.
3. **`patch`** — one update function, so every change travels the same path and can be logged and debugged in one place.

The constraint to remember: a change must create a new object. Mutating in place leaves the reference identical and Angular sees nothing.

**The breaking point.** As the app grows, every store re-implements the same loading flags and error handling. The duplication is the maintenance cost.

### Level 2 — Classic NgRx Store

The Redux pattern: one app state, and changes only through a defined path.

```
component → dispatch(action) → reducer (new state) → selector → component
```

Async work moves to `Effects`, which listen for actions and dispatch the results.

- **Strengths.** High predictability, and Redux DevTools gives a full action history with time travel.
- **Costs.** Action, reducer, effect, and selector files for every feature. On a small app this is over-engineering, and the indirection means components never change state directly.

### Level 3 — NgRx SignalStore

Signals, with state, derivations, and updates in one definition.

```typescript
export const CartStore = signalStore(
  withState({ items: [], discount: null, saving: false }),
  withComputed(({ items, discount }) => ({
    total: computed(() =>
      items().reduce((sum, i) => sum + i.price * i.qty, 0)),
  })),
  withMethods((store) => ({
    add(item: CartItem) {
      patchState(store, { items: [...store.items(), item] });
    },
  })),
);
```

Usage is a plain inject and a signal read: `inject(CartStore)`, then `cart.total()`.

- **Strengths.** Every store has the same shape, so a new team member reads one and understands all. Extensions cover the recurring needs: `withEntities()` for CRUD, `rxMethod()` for RxJS interop, `withDevtools()` for debugging, and `signalStoreFeature()` to encapsulate repeated loading and error logic.
- **Cost.** Almost none in code volume relative to a hand-written service. The dependency on the NgRx package is the real trade-off.

### Choosing a level

| Situation | Choice |
|---|---|
| One component needs the data | Level 0 |
| Two unrelated components share it | Level 1b signal service |
| RxJS codebase, pre-16 Angular | Level 1a BehaviorSubject |
| Action history, time travel, many writers | Level 2 NgRx Store |
| Many stores, shared loading/error patterns | Level 3 SignalStore |

The guide's conclusion is the one worth keeping: the levels are not competing ideologies. Each exists because a specific size of app makes the previous one uncomfortable.

## References

- [A Guide to State Management in Angular for Beginners — Maja Hendzel](https://angular.love/a-guide-to-state-management-in-angular-for-beginners)
- [Angular Addicts #55](https://www.angularaddicts.com/p/angular-addicts-55-route-resources-complier-benchmark-error-boundaries)
