## Coverage example

One element from each renderer dependency. Every section below is a
positive case: it should render in the preview, with no placeholder.

Markdown prose: **bold**, *italic*, `inline code`, and a
[link](https://example.com) in a paragraph.

- a list item
- another list item

> A blockquote saying the prose path works.

### OpenUI

```openui-lang
root = Stack([card])
card = Card("Coverage: OpenUI", [text, ready])
text = Text("One openui-lang program with a badge.")
ready = Badge("ready", "success")
```

### Anchor diagram

```anchorhtml
{
  "anchor": {
    "kind": "quadrant",
    "title": "Anchor example",
    "parts": [
      {"id": "a", "label": "Alpha", "position": "top-left", "summary": "First quadrant"},
      {"id": "b", "label": "Beta", "position": "top-right", "summary": "Second quadrant"},
      {"id": "c", "label": "Gamma", "position": "bottom-left", "summary": "Third quadrant"},
      {"id": "d", "label": "Delta", "position": "bottom-right", "summary": "Fourth quadrant"}
    ],
    "axes": {"xLeft": "Less", "xRight": "More", "yTop": "High", "yBottom": "Low"}
  },
  "view": {"mode": "full"}
}
```

### Mermaid diagram

```mermaid
flowchart TD
  A[Start] --> B{Works?}
  B -->|yes| C[Diagram]
  B -->|no| D[Code text]
```

### Plain code fence

```ts
const coverage: string[] = ["markdown", "openui-lang", "anchorhtml", "mermaid", "ts"];
console.log(coverage.join(", "));
```
