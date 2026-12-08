---
title: "Real-Time Sobel Edge Detection on FPGA"
summary: "The Sobel edge detection filter, implemented on a live camera using an FPGA board"
year: 2026
tech: ["SystemVerilog", "C++", "Vivado", "Verilator", "Basys3 (Artix7)"]
order: 2
---

- Designed a fully pipelined Sobel edge-detection filter in SystemVerilog that processes one pixel per clock cycle.
- Built a live video system on a Basys3 FPGA that takes camera input, applies the filter and outputs 640x480 video at 60 Hz, with switchable raw, Sobel and side-by-side views.
- Met timing at 100 MHz using only ~500 LUTs, a small fraction of the chip.
- Verified each stage with self-checking Verilator testbenches and pixel-exact output comparison, injecting bugs to confirm the tests catch failures, then debugged the system on hardware.