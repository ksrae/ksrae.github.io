---
title: Zone.js Hijacked Your Browser for 8 Years. Here's What Replaced It.
date: 2026-11-27 12:00:00 +0900
comments: true
categories: angular
tags: [zoneless, changedetection, ngzone, signal]
---

Angular's change detection used to be a guess. Zone.js intercepted browser APIs, Angular learned that *something* happened, and the framework walked the whole component tree to find out what. Signals and zoneless mode replace that guess with a dependency graph and explicit notifications. [S M Tahosin's explanation](https://dev.to/smtahosin/zonejs-hijacked-your-browser-for-8-years-heres-what-replaced-it-20i5)

### 1. What Zone.js actually did

Zone.js monkey-patches the browser's asynchronous APIs: `setTimeout`, `addEventListener`, `fetch`, and the rest. The chain for one click looked like this.

1. The user clicks, and Zone.js intercepts the callback.
2. Zone.js runs the callback and watches the microtask queue.
3. When the queue empties, `onMicrotaskEmpty` fires.
4. Angular is notified that work finished.
5. `ApplicationRef.tick()` runs.
6. The whole component tree is traversed from the root, checking every binding.

Angular never learned *which* value changed. So it checked everything, including the thousands of components that were untouched. `OnPush` narrowed that, at the cost of telling the developer to think about object identity on every mutation.

### 2. The signal graph

A signal is a producer with a list of consumers. `computed()` registers itself as a consumer of whatever it reads. The algorithm is push-pull.

- **Push.** When a signal changes, a dirty flag propagates to its consumers.
- **Pull.** A consumer recomputes only when it actually reads the value. A computed signal nobody reads is never computed.

The dependency graph is explicit, so Angular knows exactly which views depend on which values. No traversal is needed to discover that.

### 3. Zoneless mode

Zoneless mode removes the interception and installs `ChangeDetectionScheduler`. Notifications now arrive from five explicit sources:

| Source | Trigger |
|---|---|
| Signal read in a template | Its value changes |
| Template event listener | It fires |
| `AsyncPipe` | It emits |
| `ComponentRef.setInput()` | It is called |
| `ChangeDetectorRef.markForCheck()` | It is called |

The notifications are batched into one microtask, and only the views marked dirty are checked. Untouched trees are skipped entirely.

```typescript
import { Component, computed, signal } from '@angular/core';

@Component({
  selector: 'app-order-summary',
  standalone: true,
  template: `
    <div class="card">
      <h2>Order Total: {{ total() }}</h2>
      <button (click)="add()">Add item</button>
    </div>
  `,
})
export class OrderSummaryComponent {
  readonly items = signal<number[]>([]);
  readonly total = computed(() => this.items().reduce((a, b) => a + b, 0));
  add() { this.items.update(items => [...items, 10]); }
}
```

Nothing in this component calls `markForCheck()`. The click handler is a template listener, and the template reads `total()`, so the notification and the target are both known.

### 4. What stops working for free

Zone.js notified Angular about work Angular knew nothing about. Those notifications disappear.

- A `window.setTimeout` callback that sets a plain class field, with no signal and no `markForCheck()`, no longer refreshes the view.
- Third-party libraries that mutate state through their own event emitters need an explicit notification.
- A listener added outside Angular's zone (`fromEvent` on a DOM node, a WebSocket handler) needs `ChangeDetectorRef.markForCheck()` or a signal write.

The fix is the same in every case: write to a signal, or mark the view. That is the trade. Zone.js bought convenience by paying in traversal cost and in behaviour you could not inspect.

### 5. Turning it on

```typescript
import { ApplicationConfig } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
  ],
};
```

For a gradual migration, `ngZone: 'noop'` on a component opts that component's view out of the zone, which surfaces the missing notifications one component at a time.

### 6. How to verify the switch

Run the app and look for stale views, not for exceptions. A stale view means a notification is missing. The usual audit:

1. Search for `markForCheck()` calls and ask whether a signal write would replace them.
2. Search for `subscribe` in components and check whether the emission reaches a signal.
3. Exercise every timer, socket, and third-party widget in the app while watching the bound value.

Zoneless is not a performance flag you flip. It is a change in who tells Angular that the screen is stale.

## References

- [Zone.js Hijacked Your Browser for 8 Years. Here's What Replaced It. — S M Tahosin](https://dev.to/smtahosin/zonejs-hijacked-your-browser-for-8-years-heres-what-replaced-it-20i5)
- [Angular zoneless guide](https://angular.dev/guide/signals/zoneless)
- [Angular Addicts #55](https://www.angularaddicts.com/p/angular-addicts-55-route-resources-complier-benchmark-error-boundaries)
