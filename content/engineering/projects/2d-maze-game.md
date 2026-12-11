---
title: "2D Maze Exploration Game"
summary: "A 2D maze game where you have to rescue a cat"
start: "2023-09"
end: "2023-10"
tech: ["C++", "SFML"]
type: software
order: 1
links:
    - { label: "Source", url: "https://github.com/Shas-9/Labyrinth-game" }
cover: "./2d-maze-game/cat-cover.jpg"
coverAlt: "Title screen for the game"
gallery:
    - { src: "./2d-maze-game/cat-1.jpg", alt: "A demo of the game, with enemies, time, and health visible"}
---

This was also one of my first uni assignments for Computer Science. And also my first CS group assignment. I worked in a team of 3 and we built it using C++ and the SFML library. The premise of the game is simple, you spawn at the start, and find your way to the end to rescue the cat.

My part was mostly the graphics, so if you like how it looks, that was me (looking back though the graphic design could've been way better 😭)

Along the way there are enemies to watch out for, a timer counting down, and your health to keep an eye on.

## How it works

- The mazes are generated using a recursive backtracking algorithm, which carves out paths through a grid until every cell is connected.
- The graphics are all drawn with SFML, which also handles the window and the keyboard input.
- We built the whole thing around object-oriented design (biggest requirement for the assignment), which kept the game _mostly_ stable. We did have issues with the game running at different speeds depending on the OS you used, but that was something we had to ignore for the assessment.
