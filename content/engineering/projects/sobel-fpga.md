---
title: "Real-Time Sobel Edge Detection on FPGA"
summary: "The Sobel edge detection filter on a live camera feed, running on an FPGA"
start: "2026-10"
end: "2026-10"
tech: ["SystemVerilog", "C++", "Vivado", "Verilator", "Basys3 (Artix7)"]
order: 2
type: [software, electrical]
links:
    - { label: "Source", url: "https://github.com/yaman-a/sobel-accelerator" }
cover: "./sobel-fpga/board.jpg"
coverAlt: "An OV7670 connected to a Basys3 Board"
gallery:
    - { src: "./sobel-fpga/architecture.png" , alt: "Simplified architecture of the project" }
videos:
  - { src: "video/sobel-fpga/demo.mp4", title: "Live Demo", poster: "video/sobel-fpga/demo_full.gif" }
  - { src: "video/sobel-fpga/modes.mp4", title: "Showcase of the different modes", poster: "video/sobel-fpga/modes.gif" }
---

This project combines two of my favourite things, FPGAs and cameras!

I built a real-time edge detection system on a Basys3 FPGA board. An OV7670 camera feeds in live video, a Sobel filter (written in SystemVerilog) picks out the edges, and the result comes out as 640x480 video at 60 Hz. You can switch between the raw camera feed, the edge view, or both side by side.

## What I'm proud of

- The filter is fully pipelined, so it processes one pixel every clock cycle.
- It meets timing at 100 MHz and only uses around 500 LUTs, which is a tiny fraction of the chip.
- Every stage is tested with self-checking Verilator testbenches that compare the output pixel for pixel. I also added bugs on purpose to make sure the tests actually catch them.
- After that, I debugged the whole system on the real hardware.

## The hardest part

To be honest, the hardest part wasn't the filter, it was the wiring and figuring out how to get data (especially video) from the camera to the board and out to the screen. One of the biggest bugs I had was some pixels constantly flickering in the video. After a lot of digging, it turned out to be a wiring fault. Classic engineering.

The demo videos below show it running live, plus the different modes.