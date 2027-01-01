// use Data from Markdown It to run.

import md from "#/render/markdown/markdown";

const markdownToHTML = function (markdownContent: string) {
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
        html: html,
        style: "",
        frontmatter: extractedFrontmatter ?? {},
    };
};

export default markdownToHTML;