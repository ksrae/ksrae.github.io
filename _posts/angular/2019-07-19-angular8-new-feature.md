---
title: "Angular8 New Feature"
date: 2019-07-19 12:07:00 +0900
comments: true
categories: angular
tags: [svg, webworker, viewchild, formgroup]
---

Angular 8 adds the long-awaited Ivy rendering, along with many other improvements and new features.<br>
Here I've picked out and summarized the new and changed features you need to know to make the most of Angular.<br>
I may have left out things I didn't fully understand, so I'd appreciate it if you let me know in the comments.


## SVG as a Template

You can now use an SVG file, not just HTML, as a component's template.

```ts
@Component({
  selector: 'app-root',
  templateUrl: './app.svg'
})
```


## Lazy Loading Changes

The way lazy loading is declared in routing has changed.

### Before
```ts
loadChildren: './app.module#AppModule';
```

### After
```ts
loadChildren: () => import('./app.module').then(m => m.AppModule)
```

For details, see [Angular 8 New Lazy Loading Routing](https://ksrae.github.io/angular/routing-lazy-loading/).




## Generating Web Workers

Previously you had to create a web worker as a separate file outside of Angular. Now you can generate one directly with the CLI.

```bash
ng g webWorker [worker-name]
```


## New FormGroup Features

### markAllAsTouched

Marks every input in a formGroup as touched.

```ts
formGroup.markAllAsTouched()
```

Each formControl already had markAsTouched, and now there is a function that applies it to all of them. Instead of looping over the controls, you can do it in a single line.

### clear

A FormArray manages FormControls as an array. Previously you removed controls one by one (or all of them) with removeAt; now a function that removes them all at once has been added.

```ts
formArray.clear()
```


## ViewChild Changes

You can now set `static` when declaring a `ViewChild`, which makes it clear when the query is resolved; this used to be ambiguous.<br>
However, `static` does not work if the queried directive or component is rendered conditionally, for example with `ngIf`.<br>
ViewChild is now resolved before `ngAfterViewInit`.

```ts
@ViewChild(selector: directive type / querying name, {read: boolean, static: boolean})
```

The selector can be one of the following:
> A template reference variable (query {% raw %}<my-component #cmp></my-component> {% endraw %} with `@ViewChild('cmp')`)

> A provider defined in a child component (`@ViewChild(SomeService) someService: SomeService`)

> A provider defined with a string token ( `@ViewChild('someToken') someTokenVal: any`)

> TemplateRef (e.g. query {% raw %}<ng-template></ng-template> {% endraw %} with `@ViewChild(TemplateRef) template`;)




That's it. There are a few more changes, such as performance improvements and updates to testing, but I left them out because this post covers only features.
The end.


