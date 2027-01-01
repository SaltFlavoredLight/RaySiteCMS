// types for markdown it.

declare module "markdown-it-sub" {
  import type { PluginSimple } from "markdown-it";
  const markdownItSub: PluginSimple;
  export default markdownItSub;
}

declare module "markdown-it-sup" {
  import type { PluginSimple } from "markdown-it";
  const markdownItSup: PluginSimple;
  export default markdownItSup;
}