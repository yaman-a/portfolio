---
title: "HF Software-Defined Radio Receiver"
summary: "A software-defined HF radio receiver running on the RP2350 microcontroller"
start: "2026-10"
end: "Present"
tech: ["Raspberry Pi Pico 2 W", "C/C++"]
order: 1
type: electrical
---

This one is still a work in progress. I'm building a software-defined radio (SDR) receiver for the HF bands, running on a Raspberry Pi Pico 2 W with the RP2350 microcontroller.

Right now I'm still testing around with the Pico, so there's not a lot to show yet. This is the current plan:

- A quadrature mixer front end, clocked by an Si5351 clock generator, to bring the radio signal down to something the Pico can sample.
- Real-time signal processing on the Pico in C/C++. DMA-driven ADC sampling, digital filtering, and FFT spectrum analysis.
- Demodulation for AM, SSB and CW.
- Checking it all against a signal generator and an oscilloscope as I go.

I'll include the repo and some photos/videos once I start seeing some good results.
