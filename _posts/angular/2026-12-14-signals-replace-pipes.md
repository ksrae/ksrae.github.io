---
title: Will Signals replace the Pipes in Angular?
date: 2026-12-14 12:00:00 +0900
comments: true
categories: angular
tags: [signal, pipe]
---

Pure pipes and computed signals overlap in what they express: derive a display value from an input. <br/>
This post reviews the technique of registering a built-in pipe as an injectable and calling its `transform()` inside a `computed()`.

---

### 1. The hypothesis

A pure pipe is a class with a `transform()` method. Angular instantiates it per binding and reuses the instance, calling `transform()` again only when a pure argument changes. A computed signal is a class with a derivation function that re-runs when a tracked signal changes.

If a pipe is available through dependency injection, its `transform()` can be called from inside a computed signal. The computed signal then owns the caching, and the pipe becomes a formatting function.

### 2. Register the pipe as a provider

A built-in pipe such as `CurrencyPipe` is not registered as an injectable by default. Register it with `makeEnvironmentProviders`.

```typescript
import { CurrencyPipe } from "@angular/common";
export function provideCurrency(): EnvironmentProviders {
  return makeEnvironmentProviders([
    CurrencyPipe,
  ]);
}
```

Then add it to the application configuration.

```typescript
export const appConfig: ApplicationConfig = {
  providers: [
    // ...
    provideCurrency()
  ]
};
```

### 3. Use the pipe inside a computed signal

Inject the pipe and call `transform()` from a computed signal. The template binds the signal, not the pipe.

```typescript
@Component({
  selector: 'app-root',
  template: `
    {{ totalAmount() }}
  `,
})
export class App {
  private readonly currencyPipe = inject(CurrencyPipe);
  protected readonly value = signal(100);
  protected readonly totalAmount = computed(() =>
    this.currencyPipe.transform(this.value())
  );
}
```

### 4. Trade-offs

The approach has concrete advantages.

- **Locality.** The formatting logic is visible in the component file, next to the data it formats.
- **Shorter `imports`.** The component's `imports` array does not grow with every pipe it uses.
- **Composition.** Chaining pipes is a plain function call: pass the result of one `transform()` into the next.
- **Scale.** Several pipes from `@angular/common` can be grouped into one provider, for example `provideCommonPipes()`.

The trade-off is that the derivation is no longer declared in the template. A reader of the template sees `totalAmount()` and must open the class to learn that it is a currency format. Pipes also remain the better fit where the transformation is purely presentational and used in one binding, and where the template author, not the component author, should control the format options.

## References

- [Will Signals replace the Pipes in Angular? — Miloš Krstić](https://medium.com/@mrkrsticmilos/will-signals-replace-the-pipes-in-angular-750833859993)
