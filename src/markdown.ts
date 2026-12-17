import MarkdownIt from 'markdown-it'
import MarkdownItSub from 'markdown-it-sub';
import MarkdownIfSup from 'markdown-it-sup';
import MarkdownItContainer from 'markdown-it-container';
import MarkdownItFootNotes from 'markdown-it-footnote';
import MarkdownItEmojis from 'markdown-it-emoji';
import hljs from 'highlight.js'

// setup MarkdownIt
const md = new MarkdownIt({
	html: true,
	linkify: true,
	typographer: true,
	highlight: function(str, lang) {
		if (lang && hljs.getLanguage(lang)) {
			try {
				return `<pre><code class="hljs">${hljs.highlight(str,
          { language: lang, ignoreIllegals: true }).value}</code></pre>`
			} catch (__) {}
		}
		return `<pre><code class="hljs">${md.utils.escapeHtml(str)}</code></pre>`
	}
});

md.use(MarkdownItSub);
md.use(MarkdownIfSup);
md.use(MarkdownItContainer, "info");
md.use(MarkdownItFootNotes);
md.use(MarkdownItEmojis); // and add more

// run 
const result = md.render('# markdown-it rulezz!');

// Go (export)
export default md;

// read https://markdown-it.github.io/markdown-it/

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