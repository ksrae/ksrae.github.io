---
title: Angular on Vite
date: 2026-12-10 12:00:00 +0900
comments: true
categories: angular
tags: [vite, ngp, compiler]
---

`vite-plugin-ngp` is a plugin that lets you run and build an Angular app with Vite.
This post looks at the plugin because, in a published benchmark, the time until the first screen appeared dropped by more than half. <br/>
It covers how to run the existing dev server (`ng serve`) and the `vite-plugin-ngp` dev server on the same code to compare them, what to measure, and how to read the results.

---

### 1. How vite-plugin-ngp works: compiling only the files it needs

The biggest difference between the two dev servers is **when they compile**.

- **Existing dev server (`ng serve`)**: When the server starts, it compiles the whole app first and then shows the result in the browser. If the app has 100 screens, it compiles in advance even the 99 screens you won't open right now.
- **`vite-plugin-ngp`**: It doesn't compile ahead of time. When the browser requests a file, it compiles just that one file at that moment. This is called on-demand compilation.

```text
Existing dev server (ng serve)
  Server start → Compile the whole app → Show the first screen

vite-plugin-ngp
  Server start → Compile only the files the first screen needs → Show the first screen
               → On moving to another screen → Compile that screen's files → Show the screen
```

The browser requests files in this order. It first receives `index.html`, then requests the `main.ts` referenced in it. Next it requests the files that `main.ts` imports, then the files those files import, and so on, loading the files it needs one at a time. Each time a request comes in, the plugin uses `ngp`, Angular's experimental preprocessor, to turn that file into JavaScript the browser can run and sends it back.

So with `vite-plugin-ngp`, how fast the first screen appears depends **not on the size of the whole app but on how many files the first screen imports**. No matter how large the app is, the first screen appears quickly if it imports few files. Conversely, if the first screen imports many files, the advantage shrinks accordingly.

> Note: The Angular CLI's `ng serve` also uses Vite internally. It differs from `vite-plugin-ngp`, which compiles file by file, in that it first builds the whole app and then hands the result to Vite.

---

### 2. The example app and lazy imports

To keep the explanation simple, this post uses the following inventory management app as an example.

| Screen | Path | Description |
|---|---|---|
| Stock list | `/` | The first screen you see when you open the app. It has a product table and a search filter input. |
| Dashboard | `/dashboard` | A screen that shows sales charts. It opens only when you navigate to it from the menu. |

Users always see the stock list first when they open the app. So the dashboard's code isn't needed for the first screen, and ideally it is loaded when the user navigates to the dashboard. Writing code so that it is "loaded later, when needed" is called a lazy import.

```typescript
// app.routes.ts
export const routes: Routes = [
  // Stock list: needed as soon as the app opens, so the component is set directly
  { path: '', component: StockList },
  // Dashboard: the file is loaded only when navigating to /dashboard (lazy import)
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/dashboard').then(m => m.Dashboard),
  },
];
```

- **Lazy import**: The `import()` inside `loadComponent` means "load the file when navigating to this screen." Until the user navigates to the dashboard, the browser doesn't request the dashboard file, so the plugin doesn't compile it either.
- **Eager import**: The ordinary `import` statement written at the top of a file. When that file is loaded, the files it imports are loaded along with it.

### Example: an eager import that defeats the lazy import

Even if you split routes with lazy imports, the benefit disappears if the stock list's code imports the dashboard's files directly. For example, suppose you bring in `SalesChart` from the dashboard folder to show a small sales chart on the stock list screen as well.

```typescript
// stock-list.ts (stock list screen)
// Brings in the chart from the dashboard folder with an ordinary import statement (eager import)
import { SalesChart } from '../dashboard/sales-chart';

@Component({
  selector: 'app-stock-list',
  imports: [SalesChart],
  templateUrl: './stock-list.html',
})
export class StockList {}
```

Now, when the browser opens the stock list, it requests `sales-chart.ts` and every chart-related file that file imports. The route configuration hasn't changed, yet the number of files to compile for the first screen grows, and the first screen gets slower.

The same thing can happen even without a direct import. There are two typical cases.

- **Shared module**: The stock list imports a `SharedModule` in which the dashboard component is also declared. The stock list never imported the dashboard, but through the shared module it ends up loading the dashboard files too.
- **Barrel file**: An `index.ts` that re-exports several files in a folder from one place. Even if you import just one thing from this file, the browser requests every file that `index.ts` re-exports.

Hiding the dashboard link in the menu or moving it elsewhere has no effect. What gets compiled together is decided by **the import relationships in the code**, not by the menu you see on screen.

### Example: checking which files the first screen loads

The Vite dev server doesn't bundle files into one. It sends each file separately. This lets you check right in the browser which files the first screen loads.

1. Open the app with the `vite-plugin-ngp` dev server.
2. Open the Network tab in DevTools (F12) and select JS in the filter.
3. Reload the page on the stock list screen.
4. Check whether the request list contains files from the `dashboard` folder.

If you see files from the `dashboard` folder without having navigated to the dashboard, there is a path somewhere in the code that eagerly imports the dashboard.

---

### 3. Setting up the two dev servers for comparison

For a fair comparison, both servers must run **the code from the same commit**. So prepare a single project folder that can run both the existing `ng serve` and the Vite dev server.

First, install the plugin and Vite as dev dependencies.

```bash
npm install -D @push-based/vite-plugin-ngp vite@8.3.4
```

Next, create `vite.config.ts` at the project root. `ng serve` keeps its default port, 4200, and Vite gets port 4301 of its own.

```typescript
// vite.config.ts
import { ngp } from '@push-based/vite-plugin-ngp';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [ngp()],
  // Use port 4301, and exit with an error instead of moving to another port if it's already in use
  server: { port: 4301, strictPort: true },
});
```

Now running `ng serve` opens the existing dev server at `localhost:4200`, and running `npx vite` opens the Vite dev server at `localhost:4301`.

- **Fixed port (`strictPort: true`)**: If the specified port is already in use, Vite automatically moves to the next free port, such as 4302. This shows up as a single line in the terminal, so if you miss it, you may end up measuring the wrong server in the browser. With `strictPort: true`, Vite stops with an error instead of moving to another port, which prevents this mistake.
- **Measure one at a time**: If both servers are running at once, they share the CPU and memory, and both slow down. Turn the other server off while timing.
- **Measure several times and use the median**: A single measurement can swing widely because of caching or background tasks. Repeat the same measurement several times and use the value that falls in the middle when the values are sorted by size (the median). The published benchmark also used the median of 5 runs (10 runs for edit measurements).

> Note: As of December 2026, the Getting Started guide lists Angular 22.3, Node 26, and Vite 8.3.4 as requirements. Also, because Vite doesn't read `angular.json` and uses `index.html` as its entry point, the project root must have an `index.html` that loads `/src/main.ts`. In existing Angular projects, `index.html` usually sits inside the `src/` folder, so check this first. The original article introduces the plugin as a prototype and advises using it to try out file-by-file compilation, not to ship production apps.

---

### 4. Four things to measure

On each server, measure the following four things in order with the example app.

| Item | How to measure | What it shows |
|---|---|---|
| First screen | From the moment you run the server start command until the first row of the stock list appears | How long you wait every time you start the server |
| Second screen | From the first navigation from the stock list to the dashboard until the chart appears | The compilation cost deferred from the first screen |
| Template edit | From editing and saving the stock list's template until the screen changes | The speed of the action you repeat most during development |
| State preservation | Whether the search text you entered in the filter is still there after you edit the template | Whether your workflow is interrupted on every edit |

Two of these items need a word on why they are measured.

- **Why measure the second screen separately**: `ng serve` has already compiled the dashboard at startup, so the dashboard opens right away when you navigate to it. `vite-plugin-ngp`, on the other hand, only deferred the dashboard's compilation from the first screen. It didn't eliminate it, so it pays that cost the first time you enter the dashboard. Looking only at the first screen's number hides this cost.
- **Why check state preservation separately**: If the whole page reloads when an edit is applied, the search text you entered is wiped and you have to type it again. Even if the update itself finishes in 100ms, adding the time to retype the search text every time makes real work slower.

When you edit only the template, `vite-plugin-ngp` swaps out just that component, so the search text stays. This holds whether the template is an inline `template` written inside the component or a separate `.html` file. But if you edit the component class, such as a method or an import, the whole page reloads and the search text is lost. So check state preservation for **template edits** and **class edits** separately to get results close to your real development environment.

---

### 5. How to read the benchmark numbers

The benchmark PushBased published in October 2026 targeted Ghostfolio (an open-source wealth management app organized as an Nx monorepo). The time from a fresh server start until the first screen appeared (median) dropped from 16.3 seconds with the existing Nx setup to 7.5 seconds with the plugin. In the same benchmark, however, the initial JavaScript size grew by 17% gzipped.

Initial JavaScript means the JavaScript that must be downloaded when the first screen opens. The original article doesn't explain why this size grew, so you need to check it in your own project. Produce output from both your existing build and `npx vite build`, and compare the gzipped size of the initial JavaScript.

These two numbers answer different questions, so judge them separately.

- **Development speed**: The time it takes a developer to edit code and see the result. It is a cost the development team pays every day.
- **Bundle size**: The amount of JavaScript a visitor downloads when opening the app. It is a cost every user of the app pays.

A faster dev server doesn't reduce what visitors download. So measure both numbers together on the app and screens your team actually uses, and report them together.

---

### 6. Conclusion: a dev server that doesn't wait for the whole app to compile

`vite-plugin-ngp` doesn't compile the whole app when the server starts. It compiles only the files the browser requests, as they are requested. <br/>
As a result, the dev server moves **from "compile the whole app, then show the first screen" to "compile only the files needed and show the first screen right away."** In the published benchmark, the time until the first screen appeared dropped from 16.3 seconds to 7.5 seconds, less than half. <br/>
When you edit a template, only that component is swapped out and the state you entered stays, so the whole loop of editing code and checking the result gets faster.

---

## References
- [vite-plugin-ngp: Faster Angular Development with Vite](https://push-based.io/article/vite-plugin-ngp-angular-on-vite-one-file-at-a-time)
- [vite-plugin-ngp Getting Started](https://push-based.github.io/vite-plugin-ngp/getting-started/)
- [vite-plugin-ngp: How it works](https://push-based.github.io/vite-plugin-ngp/how-it-works/)
