# Consumer Factory Call Signature and Configuration

Type: grilling
Status: open
Blocked by: 03

## Question

What is the preferred consumer call signature for configuring and running TinyMarkdown?

Options to resolve:
1. Curried object factory: `tinyMarkdown({ bold, italics })(markdown).html()`
2. Curried array factory: `tinyMarkdown([bold, italics])(markdown).html()`
3. Direct function with options: `tinyMarkdown(markdown, { plugins: [bold, italics] })`
4. Reusable instance / builder pattern: `const md = tinyMarkdown([bold, italics]); md.render(markdown)`
