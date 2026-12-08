---
title: Zone.js It's Time to Be Replaced.
date: 2026-11-27 12:00:00 +0900
comments: true
categories: angular
tags: [zoneless, changedetection, ngzone, signal]
---

When data changes in Angular, the screen has to change too. The work of looking at the data and redrawing the screen is called **change detection**.

Take an order summary screen as an example. It shows the number of items in the cart and the total, plus an "Add item" button. When the button is clicked, only the count and the total need to change. But in Angular with Zone.js, a click sets off the following.

1. The user clicks the button.
2. Zone.js intercepts the click event and runs the function bound to the button.
3. When the function finishes, Zone.js tells Angular that "something finished."
4. Angular doesn't know what changed, so it checks every component on the screen, from top to bottom.

All we want is one thing: "The total changed, so redraw only the total." But Angular doesn't know what changed, so it has no choice but to check everything. **Everything in this post starts from here.**

## 1. The problem with Zone.js

Zone.js swaps browser functions such as `setTimeout`, `addEventListener`, and `fetch` for its own versions. This is called monkey-patching. It lets Zone.js tell Angular whenever an asynchronous task, such as a timer, a click, or a network response, finishes. It's convenient, but it has three problems.

- **Every component gets checked.** Angular only knows that "something finished," not what changed. So it checks thousands of components that didn't change.
- **OnPush adds a rule to follow.** Turning on `OnPush` narrows the scope, because a component is checked only when it has to be, such as when its inputs change. But Angular decides whether an input changed by asking "is this the same object?" If you modify an existing object, like `push`ing onto an array, Angular doesn't notice. So the developer has to create and pass a new object every time.
- **The swapping itself has a cost.** Zone.js code is attached to every browser function it patches, and that code takes up initial load time and memory.

These aren't three separate problems. Angular checks everything because it doesn't know what changed, it intercepts browser functions because it doesn't know when something changed, and OnPush was layered on top to ease the burden.

## 2. Signals: recording what changed

A signal is a box that holds a value. What sets it apart from an ordinary variable is that **it remembers who read the value**. `computed()` is a value calculated from other signals, and it remembers which signals it read while calculating.

```typescript
import { Component, signal, computed } from '@angular/core';

@Component({
  selector: 'app-order-summary',
  template: `
    <div class="card">
      <h2>Order Total: {{ total() }}</h2>
      <p>Items in cart: {{ itemCount() }}</p>
      <button (click)="addItem(25)">Add item</button>
    </div>
  `,
})
export class OrderSummary {
  private readonly items = signal<number[]>([]);
  protected readonly itemCount = computed(() => this.items().length);
  protected readonly total = computed(() =>
    this.items().reduce((sum, price) => sum + price, 0)
  );

  protected addItem(price: number) {
    this.items.update(items => [...items, price]);
  }
}
```

Let's follow who reads what in this component.

- `itemCount` and `total` read `items` when they calculate. So `items` remembers "read by: `itemCount`, `total`."
- The template reads `total()` and `itemCount()`. So the two computed values remember "read by: this template."

Now, when the button is clicked:

1. `addItem(25)` adds 25 to `items`.
2. `items` leaves a "value changed" mark on `itemCount` and `total`, the two that read it.
3. The mark carries on to the template that reads those two.
4. Other components carry no mark, so there's no need to check them.

Getting the mark doesn't make `total` recalculate right away. It calculates only when the template actually reads `total()`. A computed value that nobody reads is never calculated.

This is how Angular learns what changed. But as long as Zone.js is still around, so is the setup that runs a check every time an asynchronous task finishes. Zoneless removes that interception as well.

## 3. Zoneless: telling Angular when to check

Zoneless means exactly what it says: running the app without Zone.js. Turning it on takes one line.

```typescript
// app.config.ts
import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
  ],
};
```

Without Zone.js, nothing is left to report that "an asynchronous task finished." Instead, Angular schedules a check only in these five cases.

1. **A signal read by a template changes.** Example: `total` in `{{ total() }}` changes.
2. **An event bound in a template fires.** Example: `(click)="addItem(25)"`. Events declared in the component's `host` count too.
3. **The `async` pipe receives a new value.** Example: `{{ order$ | async }}`
4. **An input is set with `ComponentRef.setInput()`.** This is how you pass values to a component you created in code.
5. **`ChangeDetectorRef.markForCheck()` is called.** This is how you ask directly: "this changed, please check it."

This approach has two advantages.

- **Checks are batched.** Even if one click changes three signals, the check runs only once.
- **Only what needs checking is checked.** For `OnPush` components, Angular checks only the ones carrying the "changed" mark from section 2 and skips the rest.

The order summary component from earlier needs no changes under zoneless. The click is case 2, and the total is case 1.

Put the other way around, if a value changes in any way other than these five, Angular won't notice. This is exactly where things most often break when moving to zoneless.

## 4. Watch out: values changed outside the five cases

With Zone.js, a check ran after any asynchronous task finished. So even assigning to a plain variable updated the screen on its own. Zoneless doesn't work that way.

```typescript
// ❌ Under zoneless, the screen doesn't update
@Component({
  selector: 'app-viewport',
  template: `<p>width: {{ width }}</p>`,
})
export class Viewport implements OnInit {
  protected width = window.innerWidth;

  ngOnInit() {
    window.addEventListener('resize', () => {
      this.width = window.innerWidth;
    });
  }
}
```

This code worked fine with Zone.js, but under zoneless the number stays the same when you resize the window. It doesn't fall into any of the five cases.

- An event attached directly with `window.addEventListener` is not a template event (case 2).
- `width` is a plain variable, not a signal, so it isn't case 1 either.

The easiest fix is to turn `width` into a signal. That makes it case 1.

```typescript
// ✅ Writing to a signal lets Angular notice
protected readonly width = signal(window.innerWidth);

ngOnInit() {
  window.addEventListener('resize', () => {
    this.width.set(window.innerWidth);
  });
}
```

Change the template to `{{ width() }}` as well. There are other options too.

- Declare the event on the component, as in `host: { '(window:resize)': 'onResize()' }`, and it becomes case 2.
- If you have to keep the plain variable, call `markForCheck()` after changing the value (case 5). Get `ChangeDetectorRef` ahead of time as a class field, as in `private readonly cdr = inject(ChangeDetectorRef);`. You can't call `inject()` inside an event callback.

The same problem tends to show up in these places.

- Events attached directly to `window` or `document`
- `setTimeout`, `setInterval`, `requestAnimationFrame`
- WebSocket, `MessageChannel`
- Callbacks from third-party libraries
- Code that calls `subscribe()` in a component and assigns the result to a plain variable

What they have in common is that **a callback changes a plain variable, not a signal**. The same callback is fine if it writes to a signal.

## 5. Can our project switch right away?

In the end it comes down to one question: **how much of the code that changes values on screen sits outside the five cases?**

| Situation | Verdict |
|---|---|
| New project, state managed with signals | Start with zoneless from day one |
| Every component already uses `OnPush` | Easy to switch. OnPush already redraws under almost the same conditions |
| RxJS values are shown through the `async` pipe | Works as is (case 3) |
| Plain variables are assigned inside `subscribe()` | Switch to `toSignal()` or add `markForCheck()` |
| Many third-party callbacks change values on screen | Find and fix them all before switching |
| Lots of code modifies arrays or objects directly (`push`, property assignment) | Move them into signals first, and set a new value with `update()` on every change |

## Summary

- In the Zone.js days, Angular didn't know what changed, so it checked every component whenever an asynchronous task finished.
- Signals record who read which value, so Angular can tell what changed.
- Zoneless removes Zone.js and checks only in five defined cases.
- So the work of moving to zoneless is making every piece of code that changes values on screen go through one of those five cases.

"The total changed, so redraw only the total." Angular now understands the one sentence we wanted from the start. The job of saying it, though, has moved from Zone.js to our own code.

## References

- [Zone.js Hijacked Your Browser for 8 Years. Here's What Replaced It. — S M Tahosin](https://dev.to/smtahosin/zonejs-hijacked-your-browser-for-8-years-heres-what-replaced-it-20i5)
- [Angular zoneless guide](https://angular.dev/guide/signals/zoneless)
- [Angular signals guide](https://angular.dev/guide/signals)
- [Angular Addicts #55](https://www.angularaddicts.com/p/angular-addicts-55-route-resources-complier-benchmark-error-boundaries)