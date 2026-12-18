import { describe, expect, test } from 'vitest';
import { getOpenFence, isFenceOpen } from '../fenceState';

describe('fenceState (isFenceOpen / getOpenFence)', () => {
  test.each([
    // Label, Input, Expected open fence
    ['empty string', '', null],
    ['plain text', 'Hello world\nSecond line', null],
    ['open backtick fence', '```ts\nconst x = 1;', { char: '`', len: 3 }],
    ['open tilde fence', '~~~\ncode', { char: '~', len: 3 }],
    ['open 4-backtick fence not closed by 3', '````md\n```\nstill open', { char: '`', len: 4 }],
    ['closed backtick fence', '```js\nconst a = 1;\n```', null],
    ['closed fence with trailing spaces and tabs', '```js\nconst a = 1;\n```   \t', null],
    ['closing fence with trailing non-whitespace stays open (CommonMark §4.5)', '```js\nconst a = 1;\n``` info', { char: '`', len: 3 }],
    ['closing tilde fence with trailing spaces closes', '~~~\ncode\n~~~  ', null],
    ['closing tilde fence with trailing text stays open', '~~~\ncode\n~~~ end', { char: '~', len: 3 }],
    ['blockquote fence without space after >', '>```js\n>const a = 1;', { char: '`', len: 3 }],
    ['blockquote fence with bare > line stays open', '> ```js\n>\n> const a = 1;', { char: '`', len: 3 }],
    ['blockquote fence closed cleanly', '>```js\n>const a = 1;\n>```', null],
    ['backtick in backtick fence info string does not open fence', '```a`b\nplain text', null],
    ['tilde fence allows backticks in info string', '~~~a`b\nstill open', { char: '~', len: 3 }],
    ['CRLF line endings close fence properly', '```ts\r\nconst x = 1;\r\n```\r\n', null],
    ['mismatched fence char does not close open fence', '```js\n~~~\nstill open', { char: '`', len: 3 }],
  ])('%s', (_label, input, expected) => {
    expect(getOpenFence(input)).toEqual(expected);
    expect(isFenceOpen(input)).toBe(expected !== null);
  });
});
