import MarkdownIt from "markdown-it";
import MarkdownItSub from "markdown-it-sub";
import MarkdownItSup from "markdown-it-sup";
import MarkdownItContainer from "markdown-it-container";
import MarkdownItFootNotes from "markdown-it-footnote";
import { full as MarkdownItEmojis } from "markdown-it-emoji";
import hljs from "highlight.js";

// Setup MarkdownIt
const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight(str: string, lang: string): string {
        if (lang && hljs.getLanguage(lang)) {
            try {
                const highlighted = hljs.highlight(str, {
                    language: lang,
                    ignoreIllegals: true,
                }).value;
                return `<pre><code class="hljs">${highlighted}</code></pre>`;
            } catch {
                // Fall back to escaped plain text if highlighting throws
            }
        }
        return `<pre><code class="hljs">${md.utils.escapeHtml(str)}</code></pre>`;
    },
});

md.use(MarkdownItSub);
md.use(MarkdownItSup);
md.use(MarkdownItContainer, "info");
md.use(MarkdownItFootNotes);
md.use(MarkdownItEmojis); // or { light as MarkdownItEmojis } / { bare as MarkdownItEmojis }

// Warm up parser
md.render("# markdown-it rulezz!");

export default md;

// Read https://markdown-it.github.io/markdown-it/

export const markdownToHTML = function (markdownContent: string) {
    // Normalize leading indentation and trim
    const markdown = markdownContent.replace(/^[ \t]+/gm, "").trim();

    // Strip frontmatter and extract metadata
    const newMarkdown = markdown.replace(/^---[\s\S]*?---\s*/, "");
    const frontmatter = markdown.match(/^---([\s\S]*?)---/);

    const extractedFrontmatter: Record<string, string> | null = frontmatter
        ? frontmatter[1].split("\n").reduce<Record<string, string>>((acc, line) => {
            const [key, ...rest] = line.split(":");
            if (key && rest.length > 0) {
                acc[key.trim()] = rest.join(":").trim();
            }
            return acc;
        }, {})
        : null;

    const html = md.render(newMarkdown);

    return {
        markdown: newMarkdown,
        html,
        frontmatter: extractedFrontmatter,
    };
};