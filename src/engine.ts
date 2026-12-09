import MarkdownIt from 'markdown-it'

import pageTemplate from '/src/theme/page.html?raw';

// setup MarkdownIt
const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true
})

export const renderDynamicTemplate = (template: string, data: any) => {
    return template.replace(/\{\{([\s\S]*?)\}\}/g, (match, pathString) => {
        const keys = pathString.split(':').map((k: string) => k.trim());
        let current = data;

        // Skip 'raysite' namespace prefix if it's not a root key
        if (keys.length > 0 && current && !(keys[0] in current) && keys[0].toLowerCase() === 'raysite') {
            keys.shift();
        }

        for (const key of keys) {
            if (current == null) return '';

            // Case-insensitive fallback match (e.g., 'HTML' vs 'html')
            let targetKey = key;
            if (!(key in current)) {
                const matched = Object.keys(current).find(k => k.toLowerCase() === key.toLowerCase());
                if (matched) targetKey = matched;
            }

            current = current[targetKey];
        }

        return current !== undefined && current !== null ? current : '';
    });
}

const renderEngine = function(data: any) {
    return renderDynamicTemplate(data.template, data)
};

export default renderEngine;