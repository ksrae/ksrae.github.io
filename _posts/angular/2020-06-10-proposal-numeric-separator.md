---
title: "Could Not Find Plugin proposal-numeric-separator"
date: 2020-06-11 14:05:00 +0900
comments: true
categories: angular
tags: [error]
---


## Cause
When a new plugin is added to `@babel/compat-data`, it conflicts with the installed version of `@babel/preset-env`.
<br>
If a plugin is not defined in `available-plugins.js`, an error is thrown.

## Solution
1) Delete package-lock.json and node_modules.

2) Pin the dependency in package.json.

```
  "resolutions": {
    "@babel/preset-env": "^7.8.0"
  }
```

3) Run npm install and build.

```
npm install
npm run build
```

* This was written for Angular 8.

### References
- [stackoverflow/could-not-find-plugin-proposal-numeric-separator](https://stackoverflow.com/questions/60780664/could-not-find-plugin-proposal-numeric-separator)


