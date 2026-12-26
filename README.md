# Anushka's city

**Live: [anushkarajput-dev.github.io](https://anushkarajput-dev.github.io/)**

My portfolio: a monsoon-night Bengaluru you drive through in an auto-rickshaw, with a small desktop called AnushkaOS behind the backtick key.

- **The city** (`src/world`): Three.js and Rapier physics. Every building, sign and vehicle is made in code, so there are no model files to download.
- **AnushkaOS** (`src/os`): windows, a terminal, MCP-style tools and a game. `eval --run` checks my public repos, their latest test runs and the live demos from the visitor's browser.
- **The plain page** (`work/`): the same content as ordinary HTML. It works without JavaScript and prints cleanly.

All the words and numbers are in `src/content.ts`. Change them there and all three follow.

## Run it

You need Node 24.

```bash
npm install
npm run dev
```

`npm run build` writes the site to `dist/`. Every push to `main` builds it and publishes it to GitHub Pages.

## Thanks

Two portfolios gave me the idea: [Bruno Simon's](https://bruno-simon.com), where you drive a car, and [Henry Heffernan's](https://henryheffernan.com), where the work lives inside an old computer. The code here is my own.

Fonts: Rajdhani, Hind, Baloo Tamma 2 and Departure Mono, all under the SIL Open Font License.
