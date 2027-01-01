// I get an HTML renderer - replace those RaySIte HTML to template.

export interface ParsedRaysite {
  html: string;
  style: string;
  frontmatter: Record<string, string>;
}

const getAttr = function(tag: string, attr: string): string | undefined {
  const match = tag.match(new RegExp(`\\b${attr}\\s*=\\s*["']([^"']*)["']`, "i"));
  return match ? match[1] : undefined;
}

const parseRaysite = function(source: string): ParsedRaysite {
  // 1. Extract <raysite:content> HTML
  const contentMatch = source.match(/<raysite:content>([\s\S]*?)<\/raysite:content>/i);
  const html = contentMatch ? contentMatch[1].trim() : "";

  // 2. Extract raw inner content of <raysite:styles> into style
  const styleMatch = source.match(/<raysite:styles>([\s\S]*?)<\/raysite:styles>/i);
  const style = styleMatch ? styleMatch[1].trim() : "";

  // 3. Extract <meta ...> tags inside <raysite:frontmatter> into a JSON object
  const frontmatterMatch = source.match(/<raysite:frontmatter>([\s\S]*?)<\/raysite:frontmatter>/i);
  const frontmatter: Record<string, string> = {};

  if (frontmatterMatch) {
    const metaTags = frontmatterMatch[1].match(/<meta\b[^>]*>/gi) || [];
    for (const tag of metaTags) {
      const name = getAttr(tag, "name");
      if (name) {
        frontmatter[name] = getAttr(tag, "content") ?? "";
      }
    }
  }

  return {
    html,
    style,
    frontmatter,
  };
}

export default parseRaysite

// Here is a code sample you need input:
/*
<!DOCTYPE raysite>
<raysite>
  <raysite:frontmatter>
    <meta name="title" content="The Art of Keeping Things Simple">
    <meta name="page_title" content="Minimalist Article">
    <meta name="author" content="Jane Doe">
    <meta name="date" content="2026-12-26">
    <meta name="display_date" content="December 26, 2026">
    <meta name="lang" content="en">
  </raysite:frontmatter>

  <raysite:styles>
    <style>
      main {
        font-family: system-ui, -apple-system, sans-serif;
        line-height: 1.6;
        color: #222;
        max-width: 65ch;
        margin: 2rem auto;
        padding: 0 1rem;
      }

      header {
        margin-bottom: 2rem;
        border-bottom: 1px solid #eee;
        padding-bottom: 1rem;
      }

      h1 {
        line-height: 1.2;
        margin-bottom: 0.5rem;
      }

      .meta {
        color: #666;
        font-size: 0.9rem;
      }

      blockquote {
        border-left: 3px solid #333;
        margin: 1.5rem 0;
        padding-left: 1rem;
        font-style: italic;
        color: #444;
      }
    </style>
  </raysite:styles>

  <raysite:content>
    <main>
      <article>
        <header>
          <h1>The Art of Keeping Things Simple</h1>
          <p class="meta">By Jane Doe &bull; <time datetime="2026-12-26">December 26, 2026</time></p>
        </header>

        <p>Good web design often starts with removing unnecessary clutter. When readers visit an article, their primary goal is to consume the content comfortably without distractions.</p>

        <h2>Why Typography Matters</h2>
        <p>Setting a comfortable line height and restricting the width of your text block to around 65 characters prevents eye strain and makes reading effortless across devices.</p>

        <blockquote>
          "Simplicity is about subtracting the obvious and adding the meaningful."
        </blockquote>

        <p>With just a few lines of CSS, standard HTML elements transform into a clean, publication-ready layout.</p>
      </article>
    </main>
  </raysite:content>
</raysite>
*/