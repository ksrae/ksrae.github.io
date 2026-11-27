---
title: "Folder Structure Modification"
date: 2019-10-17 12:23:00 +0900
comments: true
categories: angular
tags: []
---


## Default Structure

Angular's default structure puts all the files for one page into a single folder.

![folder structure modification-1.PNG](/assets/img/angular/folder structure modification-1.PNG)

In other words, one folder holds everything that makes up a page: component, html, css, module, and so on.



## The Problem

When you use this structure on real projects, it causes a lot of friction.<br>
This is especially true for teams with specialized roles.<br>
<br>
For example, when work is split between publishers (markup/CSS) and front-end developers, or even more finely.<br>
Because several people work in the same folder, everyone has to wade through files they don't need.<br>

Publishers mostly work with css and html files and never touch components or modules.<br>
<br>
Front-end developers are the opposite: they work with components, modules, and sometimes html files, but not css files.<br>
<br>
Services can be used by many components, so it's hard to decide which folder they belong in.<br>
<br>
So I worked out a folder structure that is practical for real projects, and our team now uses the following structure as the default for collaboration.<br>



## The New Structure

When changing the folder structure, I considered the following:<br>

> Nobody should have to open files they don't need<br>
> Keep the folder depth as shallow as possible<br>
> Group files by their type and role<br>

The structure based on these goals is shown below.<br>

![folder structure modification-2.PNG](/assets/img/angular/folder structure modification-2.PNG)


- component: <i>Component files only, with the .component.ts extension.</i><br>
- declarations: <i> d.ts files.</i><br>
- directives: <i> Directive files.</i><br>
- guards: <i>Guard files.</i><br>
- helpers: <i>Services that are injected into other services. We call them helpers and keep them here.</i><br>
- interfaces: <i>Interface files.</i><br>
- modules: <i>Module files.</i><br>
- pipes: <i>Pipe files.</i><br>
- services: <i>Services that are injected into components.</i><br>
- styles: <i>CSS files.</i><br>
- templates: <i>HTML files.</i><br>


#### Things to Watch Out For

component / module / style / template must be easy to navigate, so they share the same folder structure to make communication between developers easy.<br>
<br>
To make that work, all files for the same page must sit at the same path within each of those folders.<br>

![folder structure modification-3.PNG](/assets/img/angular/folder structure modification-3.PNG)




## Conclusion

This structure has the following advantages:<br>

- You never have to open files you don't need, so it's easier to focus.<br>
- Files are grouped by role, so similar files are easy to find and compare.<br>
- The folder depth is shallow, so files are easy to reach.<br>

<br>
Of course, there are downsides too.<br>

- Similar folders have to be created in several places, so there are more folders overall.<br>
- component / module / style / template must keep the same folder layout, so someone needs to look after the structure.<br>
<br>

Despite these downsides, the benefits for collaboration are bigger, so I strongly recommend this structure.<br>
<br>
The end.
