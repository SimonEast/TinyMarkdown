# Consumer Factory Call Signature and Configuration

Type: grilling
Status: resolved
Blocked by: 03

## Question

What is the preferred consumer call signature for configuring and running TinyMarkdown?

Options to resolve:
1. Curried object factory: `tinyMarkdown({ bold, italics })(markdown).html()`
2. Curried array factory: `tinyMarkdown([bold, italics])(markdown).html()`
3. Direct function with options: `tinyMarkdown(markdown, { plugins: [bold, italics] })`
4. Reusable instance / builder pattern: `const md = tinyMarkdown([bold, italics]); md.render(markdown)`

## Answer

1. **Factory Input**: The factory accepts an array or rest parameters of plugins:
   ```javascript
   const md = tinyMarkdown(bold, italics, headings);
   // or
   const md = tinyMarkdown([bold, italics, headings]);
   ```
2. **Dual-Callable Parser Instance**: The configured `md` instance is a callable function that returns a result object containing `.html()`, `.ir`, and `.toString()`:
   ```javascript
   // Curried chaining (matching brief):
   tinyMarkdown(bold)('This is **bold**.').html();

   // Reusable instance:
   const md = tinyMarkdown(bold, italics);
   const result = md('Markdown string');
   result.html();     // Serialized HTML string
   result.ir;         // Flat IR tuples (for debugging/inspection)
   result.toString(); // Alias returning html string

   // Convenience alias:
   md.render('Markdown string'); // Directly returns html string
   ```
3. **Ergonomics & Bundle Size**: Highly ergonomic, flexible across both one-shot rendering and precompiled module-level parsers, requiring minimal core engine code (~25 lines).
