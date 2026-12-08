import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";

const root = join(import.meta.dirname, "..");

/**
 * Folds the built page into one HTML file that opens straight from disk, with no
 * server and no network: the script and styles are inlined, and a Content
 * Security Policy pinned to that exact script forbids every outside request.
 */
export function singleFile(): Plugin {
  return {
    name: "standalone-calculator-single-file",
    enforce: "post",
    async generateBundle(_options, bundle) {
      const html = bundle["standalone.html"];
      if (!html || html.type !== "asset") throw new Error("No page was built.");
      let page = String(html.source);
      let script = "";
      for (const [name, chunk] of Object.entries(bundle)) {
        if (chunk.type === "chunk") {
          script += chunk.code;
          delete bundle[name];
        } else if (name.endsWith(".css")) {
          // Written once, inside the page, in place of the linked sheet.
          page = page.replace(
            /<link rel="stylesheet"[^>]*>/,
            () => `<style>${String(chunk.source)}</style>`,
          );
          delete bundle[name];
        }
      }
      // A classic script (IIFE), because file:// pages cannot load modules.
      page = page.replace(/<script type="module"[^>]*><\/script>\s*/, "");
      const inline = script.replaceAll("</script", "<\\/script");
      const hash = createHash("sha256").update(inline).digest("base64");
      const policy =
        `default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; ` +
        `img-src data:; font-src data:; connect-src 'none'; object-src 'none'; ` +
        `base-uri 'none'; form-action 'none'; frame-src 'none'`;
      page = page
        .replace(
          "<head>",
          `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        )
        .replace("</body>", () => `<script>${inline}</script>\n  </body>`);
      page = page.replace(
        "<!doctype html>",
        "<!doctype html>\n<!-- Graphing calculator from the SAT Study portal (MIT). Third-party notices: THIRD-PARTY-NOTICES.txt. Source, including the unmodified MPL-2.0 DesQuill editor: the portal repository. -->",
      );
      html.source = page;
      html.fileName = "calculator.html";

      // Notices for everything bundled in, minus libraries only the main app uses.
      const folder = join(root, "public", "licenses");
      let notices =
        "Third-party software notices for the standalone calculator.\n" +
        "The calculator's own code is MIT-licensed. DesQuill is MPL-2.0; its unmodified source is in the portal repository under vendor/desquill.\n";
      for (const file of (await readdir(folder)).sort()) {
        if (file === "index.txt" || file.startsWith("pdfjs-dist")) continue;
        notices += `\n===== ${file} =====\n${await readFile(join(folder, file), "utf8")}`;
      }
      // The notices also travel inside the page, so the one file is complete on its own.
      html.source = String(html.source).replace(
        "</body>",
        () =>
          `<script type="text/plain" id="third-party-notices">${notices.replaceAll("</script", "<\\/script")}</script>\n  </body>`,
      );
      this.emitFile({
        type: "asset",
        fileName: "THIRD-PARTY-NOTICES.txt",
        source: notices,
      });
    },
  };
}
