/wayfinder

I looked online for a JS module that rendered markdown into HTML that was *tiny*, lightweight, and where I could only enable the features I needed to keep it lightweight. Other ones I looked at come to 100kb or sometimes several hundred! Couldn't find one, so I'm looking at building one myself. I want the core of this to be only a couple of hundred bytes, and then users can import and attach the modules they need (we'll also provide a couple of common groups so they don't have to import every single item!).

Should be fully tree-shakable to keep it lean and efficient.

Modules:
paragraphs - probably part of the core, not a separate module
brs
bold
italics
links
images (& other embeds?)
hr
inlineCode
headings
bullets
numberedLists
tables
code (including nested code blocks)
blockquotes
html (with ability to restrict)
footnotes
commonmark (extra edge cases and HTML structure nuances to fill in the gaps where the slim, lightweight modules above don't quite meet the standard)

Extra modules (not typically included in commonmark):
headerlessTables
classes (appending CSS classes to block and inline elements)
fences (creating custom <div class="...">)
attributes
tabs
codeBlockTitles - adding filenames or titles to code blocks
codeBlockStyles - syntax highlighting - allows plugging in an external syntax highlighting library
extraHtmlControls - sanitize HTML inside markdown to only permit a limited subset (whitelist) of tags and attributes. All others are either stripped or converted to HTML entities.

Example call signature:

```
import { tinyMarkdown, bold } from 'tinyMarkdown'
tinyMarkdown
  ({ bold })
  ('This is **bold**.').html();
```

Each item is a separate module that can be optionally imported or not.

Each module has a numeric priority that determines the order in which it is run.

Suggested code path:
- Break string into paragraphs based on \n([ \t\r]*\n)+
- Make each item an array/object that has a 'tag' - everything is a 'p' by default
- Run modules one by one (in their priority order), which loop over the paragraphs and apply their specific transformation
- Modules can add/remove paragraphs, or inject new ones anywhere. Should be easy to do so.
- Solo open and close tags can be added to *wrap around* other elements. If item has no content, its assumed to be a solo open or close tag.
- Modules can decide whether <br> tags should be injected into its content or not by setting `br: false`. Br module should run late in the list to check for these.
- Bullets will be a bit trickier to handle, and will need to 
  - wrap multiple consecutive paragraphs (blank line in between)
  - wrap multiple lines (no blank line)
  - consider indentation: going in 1 level, same, or out 1 level
  - list also needs to wrap around other elements if they are indented

NOT aiming for full commonmark parity yet. Just the basic essentials that are commonly needed. May later expand to commonmark, so flag notable differences when you come across them.

<EXAMPLE>
First **line**  
Second line

- Bullet
- Bullet
  - Sub point
</EXAMPLE>

Internally gets parsed into a list similar to this:

[
  ['p', 'First **line**\nSecond line'],
  ['p', '- Bullet\n- Bullet\n  - Sub point']
]

Then after modules have each run their transformation, it becomes:

[ // Tag, innerHTML, tag-attributes
  ['p', 'First <strong>line</strong>  <br>Second line'],
  ['ul'],
  ['li', 'Bullet'],
  ['li', 'Bullet'],
  ['ul'],
  ['li', 'Sub point'],
  ['/ul'],
  ['/ul'],
]

Exmaple module code:

// BOLD
// Each module provides one or more filters/handlers, each with a priority which determines whether it runs before/after other ones
export const bold = [
  [10, paragraphs => paragraphs.each(
    p => p.replaceAll('**...**', '<strong>...</strong>')
  )]
];

These are all initial rough ideas. I want YOUR input, suggestions, and planning ability to help pull this into fruition.

Code should be SHORT, MINIMAL, not over-engineered. But well-tested, and missing edge cases documented.

One key challenge (and the reason that other md libraries can be so huge) is due to things like HTML entity conversion. For this I'd like to:
1. Use the browser's built in ability when available
2. Provide a small, lightweight

Another key challenge to plan for is handling a mix of HTML and markdown. Some libs, allow things like:

<div markdown=1>**Bold** can be injected like this.</div>

Would be good to support something akin to this if possible, in an optional module.