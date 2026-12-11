---
title: "3D Geological Block Compression Tool"
summary: "A lossless compression tool for huge 3D geological block models"
start: "2025-07"
end: "2025-11"
tech: ["C++", "Python"]
type: software
order: 1
---

Block models are giant 3D grids that describe what's under the ground, and they can get big really fast. This was the Maptek project for the Software Engineering & Project course (basically our capstone course). I worked in a team of 8 on a tool to compress them, without losing a single bit of data.

## What we did

- We tried out a bunch of different compression algorithms, and profiled how fast each one ran and how much memory it used (in both C++ and Python) to work out which one to go with.
- The final version hit up to **98.98% lossless compression** on large-scale benchmark models.
- Our code was ranked on Maptek's Titan platform, and checked it with automated tests across lots of different geological datasets. 
