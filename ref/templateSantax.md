# Dynamic Template Syntax Specification

## 1. Expressions & Path Resolution

Expressions inject values from the data source (referred to as `resource` or `data`).

* **Syntax:** `{{path:to:value}}`
* **Mapping:** Colon-separated segments map to nested object keys. For example, `{{user:info}}` maps to `resource.user.info`.
* **Whitespace:** Spaces around colons and outer braces are ignored (e.g., `{{ user : info }}` resolves the same as `{{user:info}}`).
* **Prefix rule:** If the first segment is `raysite` (case-insensitive) and `raysite` is **not** an own key on the root data object, it is automatically stripped.
* **Case-insensitivity:** Exact own-key matches take priority; if not found, keys match case-insensitively (e.g., `{{Content:HTML}}` matches `content.html`).
* **Output formatting:**
  * `null` / `undefined` / missing path → `""` (empty string)
  * Primitives (`string`, `number`, `boolean`) → `String(value)`
  * Objects / Arrays → `JSON.stringify(value)`
  * Values are HTML-escaped by default. Append `:raw` to render trusted HTML without escaping (for example, `{{raysite:content:html:raw}}`).
  * Pass `{ allowHtml: true }` to `renderEngine` or `renderDynamicTemplate` to disable HTML escaping for all interpolations. The default is `false`; `:raw` remains an explicit per-value override.
* **Not allowed:** Nested interpolation inside a placeholder such as `{{a:{{b}}}}` is invalid.

---

## 2. Core Control Flow

All block directives open with `{{#...}}` and close with `{{#end}}`. Blocks may be nested arbitrarily deep.

### 2.1 Conditionals (`#if` / `#elseIf` / `#else`)

Renders the first branch whose condition evaluates to truthy. Both `#elseIf` and `#else` are optional, and multiple `#elseIf` branches are allowed.

**Syntax:**

```text

{{#if (info:condition)}}
  Text when info.condition is truthy
{{#elseIf (info:otherCondition)}}
  Secondary text
{{#else}}
  Fallback text when all conditions are falsy
{{#end}}

```

**Notes:**

* Parentheses `(...)` wrap the condition path.
* Any standard truthy/falsy check applies (`false`, `0`, `""`, `null`, `undefined` are falsy; non-empty strings, objects, arrays, and non-zero numbers are truthy).

---

### 2.2 Loops (`#forEach`)

Iterates over an array at the given path and renders the inner body once per item.

**Syntax:**

```text
{{#forEach (condition) as (value)}}
  this is an {{value:idea}}!
{{#end}}

```

**Scoping Rules:**

* Inside the loop body, the alias (`value`) is added to the current local scope and shadows any root key with the same name.
* Root data keys remain accessible if they do not collide with the alias.
* If the target path is not an array or is empty, the loop renders `""`.

---

### 2.3 Switch (`#switch` / `#case` / `#default`)

Compares the value at `source` against each `#case` value using loose-safe string/value equality. Renders the first matching case, or `#default` if present and none match.

**Syntax:**

```text
{{#switch (source) case (1)}}
  this is an example when it's 1
{{#case (2)}}
  example 2
{{#default}}
  you can skip this
{{#end}}

```

**Notes:**

* `#default` is optional.
* Case values are compared after trimming whitespace (e.g., `case (1)` matches `1` or `"1"`, and `case (dark)` matches `"dark"`).
* Only one branch executes (no fallthrough).

---

## 3. Helpers

### 3.1 Fallback (`#fallback`)

Renders the resolved value at the path if it is non-empty; otherwise renders the block body.

**Syntax:**

```text
{{#fallback (this:is:example:source)}}
  when that is empty, display this
{{#end}}

```

**What counts as "empty":**

* `undefined`
* `null`
* `""` (empty or whitespace-only string)
* `[]` (empty array)

If the path holds a non-empty value (e.g., `"Hello"`, `42`, `false`, `0`), that value is output directly and the fallback body is skipped.

---

## 4. Nesting Example

```text
{{#if (user:isLoggedIn)}}
  Welcome, {{#fallback (user:name)}}Guest{{#end}}!
  {{#forEach (user:items) as (item)}}
    - {{#switch (item:status) case (done)}}[x]{{#default}}[ ]{{#end}} {{item:title}}
  {{#end}}
{{#else}}
  Please sign in.
{{#end}}

```

---

## 5. Error & Safety Rules

* **Prototype safety:** Only own properties are checked; `toString`, `constructor`, etc. are treated as missing.
* **Invalid/unclosed blocks:** Unclosed blocks or mismatched `#end` tags should fail gracefully (return raw text or empty output rather than crashing).
* **Empty segments:** Placeholders like `{{}}` or `{{user:}}` evaluate to `""`.
