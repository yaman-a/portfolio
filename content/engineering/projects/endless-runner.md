---
title: "Endless Runner w/ Webcam Input (Unihack 2024)"
summary: "An endless runner with live webcam input"
start: "2024-03"
end: "2024-03"
tech: ["Godot", "GDScript", "Python"]
type: software
order: 1
links:
    - { label: "Source", url: "https://github.com/rayokamoto/unihack" }
cover: "./endless-runner/endless-runner-cover.png"
coverAlt: ""
videos:
    - { src: "https://www.youtube.com/watch?v=fq7JWJPR7vs", title: "Project Pitch"}
---

Made at Unihack 2024 with a team of 6. It's an endless runner with live webcam input. So you have to jump and duck in real life to do so in-game.

## How it works

- The game itself is built in the Godot engine with GDScript, and the obstacles are randomly generated so every run plays out differently.
- On the Python side, we used Google's MediaPipe framework to track the player's movement through the webcam.
- Then we hooked that tracking up to the game controls, so when you jump or duck, so does your character.

Check out our pitch video below!
