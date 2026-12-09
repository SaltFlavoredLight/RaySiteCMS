import MarkdownIt from 'markdown-it'

// setup MarkdownIt
export const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
})

export const markdownToHTML = function(markdownContent: string) {
    // remove first space
    const markdown = markdownContent.replace(/^[ \t]+/gm, '').trim();

    //kick out frontmatter
    const newMarkdown = markdown.replace(/^---[\s\S]*?---\s*/, '');
    const frontmatter = markdown.match(/^---([\s\S]*?)---/);

    // get metadata
    const extractedFrontmatter: Record<string, string> = frontmatter ? frontmatter[1].split('\n').reduce((acc: any, line: string) => {
        const [key, ...rest] = line.split(':');
        if (key && rest.length > 0) {
            acc[key.trim()] = rest.join(':').trim();
        }
        return acc;
    }, {}) : null;

    // render HTML
    const html = md.render(newMarkdown)

    return {
        markdown: newMarkdown,
        html: html,
        frontmatter: extractedFrontmatter,
    }
}