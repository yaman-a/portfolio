---
title: "Real-Time Sobel Edge Detection on FPGA"
summary: "The Sobel edge detection filter, implemented on a live camera using an FPGA board"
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

- Designed a fully pipelined Sobel edge-detection filter in SystemVerilog that processes one pixel per clock cycle.
- Built a live video system on a Basys3 FPGA that takes camera input, applies the filter and outputs 640x480 video at 60 Hz, with switchable raw, Sobel and side-by-side views.
- Met timing at 100 MHz using only ~500 LUTs, a small fraction of the chip.
- Verified each stage with self-checking Verilator testbenches and pixel-exact output comparison, injecting bugs to confirm the tests catch failures, then debugged the system on hardware.