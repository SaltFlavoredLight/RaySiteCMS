import { describe, expect, it } from "vitest";
import processContent from "./contentProcesser";

describe("Content Processor", () => {
  it("1. processes Markdown content", () => {
    expect(processContent("Welcome to **RaySite**!", 1)).toEqual({
      html: "<p>Welcome to <strong>RaySite</strong>!</p>\n",
      style: "",
      frontmatter: {},
    });
  });

  it("2. passes a Markdown script-tag XSS attempt through as authored HTML", () => {
    const payload = `<script>alert("xss")</script>`;
    const result = processContent(payload, 1);

    expect(result.html).toBe(`<script>alert("xss")</script>`);
  });

  it("3. extracts and normalizes Markdown frontmatter", () => {
    const result = processContent(
      "---\ntitle: Test Page\n  author: Rayzhi\n---\n\n# Hello",
      1,
    );

    expect(result.frontmatter).toEqual({
      title: "Test Page",
      author: "Rayzhi",
    });
    expect(result.html).toBe('<h1>Hello</h1>\n');
  });

  it("4. parses an image onerror XSS attempt in Markdown as authored HTML", () => {
    const payload = `<img src=x onerror=alert(1)>`;
    const result = processContent(payload, 1);

    expect(result.html).toBe(payload);
  });

  it("5. extracts RaySite HTML content, styles, and frontmatter", () => {
    const result = processContent(
      `<!DOCTYPE raysite>
<raysite:frontmatter>
  <meta name="title" content="Article">
</raysite:frontmatter>
<raysite:styles><style>main { color: red; }</style></raysite:styles>
<raysite:content><main>Body</main></raysite:content>`,
      3,
    );

    expect(result).toEqual({
      html: "<main>Body</main>",
      style: "<style>main { color: red; }</style>",
      frontmatter: { title: "Article" },
    });
  });

  it("6. keeps an HTML attribute-breakout XSS attempt inside the parsed content payload", () => {
    const payload = `<input value="\" autofocus onfocus="alert('xss')">`;
    const result = processContent(
      `<raysite:content>${payload}</raysite:content>`,
      3,
    );

    expect(result.html).toBe(payload);
  });

  it("7. parses valid raw JSON content", () => {
    const result = processContent(
      JSON.stringify({
        html: "<article>Raw HTML</article>",
        style: "article { width: 100%; }",
        frontmatter: { title: "Raw Page" },
      }),
      4,
    );

    expect(result).toEqual({
      html: "<article>Raw HTML</article>",
      style: "article { width: 100%; }",
      frontmatter: { title: "Raw Page" },
    });
  });

  it("8. preserves a javascript: XSS attempt in valid raw JSON fields", () => {
    const payload = "javascript:alert(1)";
    const result = processContent(
      JSON.stringify({
        html: `<a href="${payload}">Go</a>`,
        style: "",
        frontmatter: {},
      }),
      4,
    );

    expect(result.html).toBe(`<a href="${payload}">Go</a>`);
  });

  it("9. rejects JSON content mode", () => {
    expect(() => processContent('{"title":"No JSON support"}', 2)).toThrow(
      "JSON is not supported yet!",
    );
  });

  it("10. rejects unsupported content modes", () => {
    expect(() => processContent("content", 99)).toThrow(
      "Unsupported page content mode: 99",
    );
  });

  // These 10 cases are reserved for the remaining test coverage.
  it.skip("11. reserved for additional Markdown coverage", () => {});
  it.skip("12. reserved for additional Markdown coverage", () => {});
  it.skip("13. reserved for additional frontmatter coverage", () => {});
  it.skip("14. reserved for additional HTML coverage", () => {});
  it.skip("15. reserved for additional HTML coverage", () => {});
  it.skip("16. reserved for additional raw JSON coverage", () => {});
  it.skip("17. reserved for additional raw JSON coverage", () => {});
  it.skip("18. reserved for invalid content handling", () => {});
  it.skip("19. reserved for invalid content handling", () => {});
  it.skip("20. reserved for unsupported content modes", () => {});
});
