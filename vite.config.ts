import { defineConfig } from "vite";
import { me } from "./src/content";
import { esc, plainPage } from "./src/os/render";

export default defineConfig({
  base: "./",
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 3500,
    rollupOptions: { input: { city: "index.html", work: "work/index.html" } },
  },
  plugins: [{
    // The plain page is real HTML, so it works without JavaScript and search engines can read it.
    name: "plain-page",
    transformIndexHtml: (html) => html
      .replace("<!--plain-page-->", () => plainPage())
      .replace("<!--resume-->", () => (me.resume ? `<a class="wide-only" href="./${me.resume}" download>Resume</a>` : ""))
      .replace("<!--headline-->", () => esc(me.headline).replace("human", "<b>human</b>").replace("loop", "<b>loop</b>"))
      .replace("<!--story-->", () => me.story.map((s) => `<span>${esc(s)}</span>`).join(" "))
      .replace("<!--now-->", () => esc(`${me.now} ${me.looking}`)),
  }],
});
