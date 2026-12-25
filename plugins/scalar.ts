import { copyFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import type { RspressPlugin } from "@rspress/core";

export default function rspressPluginScalar(): RspressPlugin {
  return {
    name: "rspress-plugin-scalar",
    async afterBuild(config, isProd) {
      if (!isProd) return;

      // Rspress prefixes nav links with the active locale, so expose the
      // standalone API page under each locale output directory as well.
      const outDir = config.outDir ?? "doc_build";
      const defaultLang = config.lang ?? "en";
      const source = join(outDir, "scalar.html");

      for (const locale of config.locales ?? []) {
        if (locale.lang === defaultLang) continue;
        const localeDir = join(outDir, locale.lang);
        await mkdir(localeDir, { recursive: true });
        await copyFile(source, join(localeDir, "scalar.html"));
      }
    },
  };
}
