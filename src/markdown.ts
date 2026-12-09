import MarkdownIt from 'markdown-it'

// setup MarkdownIt
const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
})

export default md