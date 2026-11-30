<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/header-dark.svg">
  <img alt="Mithil Mali: maker. CAD and 3D printing, mechatronics, software." src="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/header-light.svg" width="100%">
</picture>

I'm a maker from Melbourne who likes building things end to end.
I design parts in **Tinkercad** and **Blender**, 3D print them, wire them up with **Arduino**, **Raspberry Pi** and **ESP32** boards, and then write the code that makes them work.
Lately that means squeezing a neural network onto a graphing calculator.

```lua
-- mithil.lua
local mithil = {
  based_in = "Melbourne, Australia",
  builds   = { "3D-printed parts", "mechatronics", "software" },
  workflow = { "design", "print", "wire", "code", "repeat" },
  building = "Nova LLM: neural networks on a TI-Nspire calculator",
  fun_fact = "my calculator runs a 913k-parameter language model",
}

return mithil
```

## Featured build

<a href="https://github.com/MMTurtle/nova-llm">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/nova-dark.svg">
    <img alt="Nova LLM: small language models that run offline on a TI-Nspire calculator. 913k parameters, 6 GRU brains, int8 weights, 8 personalities." src="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/nova-light.svg" width="100%">
  </picture>
</a>

- **Six GRU brains**, from Tiny (51k parameters) to XXL (913k), running on the calculator's own processor. No internet and no Ndless.
- **8-bit weights** in groups that share a scale, multiplied 8 at a time straight from the bytes: about 16× less memory than one Lua number per weight.
- **A math engine written in Lua** for calculators without a CAS: derivatives, integrals, limits, equations and factoring.
- **Eight personality editions**, each with its own trained brain: a pirate, a caveman, Ye Olde Nova, a cat that tells real cat facts, and one that's wrong on purpose.

[Repository](https://github.com/MMTurtle/nova-llm) · [How it works](https://github.com/MMTurtle/nova-llm/blob/main/NOVA_LLM_GUIDE.md) · [Install it on your calculator](https://github.com/MMTurtle/nova-llm#installing-on-the-calculator)

## Toolbox

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/toolbox-dark.svg">
  <img alt="Languages: Lua, C#, JavaScript, HTML. CAD and 3D printing: Tinkercad, Blender, 3D printing. Electronics: Arduino, Raspberry Pi, ESP32." src="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/toolbox-light.svg" width="100%">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/footer-dark.svg">
  <img alt="" src="https://raw.githubusercontent.com/MMTurtle/MMTurtle/main/assets/footer-light.svg" width="100%">
</picture>
