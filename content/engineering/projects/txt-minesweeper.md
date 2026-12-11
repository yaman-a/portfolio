---
title: "Text-based Minesweeper"
summary: "Minesweeper, but fully text based and built entirely in MATLAB"
start: "2023-03"
end: "2023-04"
tech: ["MATLAB"]
type: software
order: 2
links:
    - { label: "Source", url: "https://github.com/yaman-a/txt-minesweeper" }
---

Minesweeper, but running entirely in text. This was my first uni assignment for Computer Science. I built it in MATLAB (the course was called "MATLAB and C" believe it or not), and you play it right inside the MATLAB terminal.

## How it works

- The board is stored as layers of 2D vectors, which is what lets you interact with it from the terminal.
- I used a few optimisation tricks so the game can access all those 2D vectors quickly.
- There's a difficulty setting that changes the size of the board depending on what you pick.
