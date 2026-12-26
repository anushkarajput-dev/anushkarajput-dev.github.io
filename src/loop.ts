/** The neon ring around the name. Three lines sit a third of a turn apart and take turns at the front. */
const RADIUS = 2.42, SIZE = 0.25, SPACE = 0.03; // in ems of the name, so the ring scales with it

export async function buildLoop(root: HTMLElement, lines: string[]) {
  await document.fonts.load('700 100px "Rajdhani"');
  const g = document.createElement("canvas").getContext("2d")!;
  g.font = '700 100px "Rajdhani"';
  const turn = (ems: number) => (ems / RADIUS) * (180 / Math.PI);
  const letters = lines.flatMap((line, i) => {
    const all = [...line.replace(/\.$/, "").toUpperCase()];
    const widths = all.map((c) => (g.measureText(c).width / 100) * SIZE + SPACE);
    let at = -widths.reduce((a, b) => a + b, 0) / 2;
    return all.map((c, k) => {
      const mid = at + widths[k] / 2;
      at += widths[k];
      return c === " " ? "" : `<b class="line${i}" data-c="${c}" style="--a:${(i * (360 / lines.length) + turn(mid)).toFixed(2)}deg"></b>`;
    });
  });
  root.innerHTML = `<div class="tube back"><i></i><i class="haze"></i></div><div class="tube front"><i></i><i class="haze"></i></div><div class="spin">${letters.join("")}</div>`;
}
