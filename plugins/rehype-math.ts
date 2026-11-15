import { fromHtml } from "hast-util-from-html";
import { toText } from "hast-util-to-text";
import katex from "katex";
import type { KatexOptions } from "katex";
import type { Element, ElementContent, Root } from "hast";
import { SKIP, visitParents } from "unist-util-visit-parents";
import type { VFile } from "vfile";

export type RehypeMathOptions = Omit<
  KatexOptions,
  "displayMode" | "throwOnError"
>;

const emptyOptions: Readonly<RehypeMathOptions> = {};

export default function rehypeMath(options?: RehypeMathOptions | null) {
  const settings = options ?? emptyOptions;

  return function transform(tree: Root, file: VFile): undefined {
    visitParents(tree, "element", (element: Element, ancestors) => {
      const classes: Array<unknown> = Array.isArray(
        element.properties.className,
      )
        ? element.properties.className
        : [];

      const languageMath = classes.includes("language-math");
      const mathDisplay = classes.includes("math-display");
      const mathInline = classes.includes("math-inline");

      if (!languageMath && !mathDisplay && !mathInline) return;

      let displayMode = mathDisplay;
      let scope: Element = element;
      let parent = ancestors[ancestors.length - 1] as Element | undefined;

      // A fenced ```math block renders as `<pre><code class="language-math">`.
      if (
        element.tagName === "code" &&
        languageMath &&
        parent?.type === "element" &&
        parent.tagName === "pre"
      ) {
        scope = parent;
        parent = ancestors[ancestors.length - 2] as Element | undefined;
        displayMode = true;
      }

      if (!parent) return;

      const value = toText(scope, { whitespace: "pre" });
      let result: Array<ElementContent> | string;

      try {
        result = katex.renderToString(value, {
          ...settings,
          displayMode,
          throwOnError: true,
        });
      } catch (error) {
        const cause = error as Error;

        file.message("Could not render math with KaTeX", {
          ancestors: [...ancestors, element],
          cause,
          place: element.position,
          ruleId: cause.name.toLowerCase(),
          source: "rehype-math",
        });

        try {
          result = katex.renderToString(value, {
            ...settings,
            displayMode,
            strict: "ignore",
            throwOnError: false,
          });
        } catch {
          result = [
            {
              type: "element",
              tagName: "span",
              properties: {
                className: ["katex-error"],
                style: "color:" + (settings.errorColor || "#cc0000"),
                title: String(error),
              },
              children: [{ type: "text", value }],
            },
          ];
        }
      }

      const children: Array<ElementContent> =
        typeof result === "string"
          ? (fromHtml(result, { fragment: true })
              .children as Array<ElementContent>)
          : result;

      const index = parent.children.indexOf(scope);
      if (index === -1) return;

      parent.children.splice(index, 1, ...children);

      return SKIP;
    });
  };
}
