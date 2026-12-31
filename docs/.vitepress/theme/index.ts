import type { Theme } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import LiveMarkdownExample from './components/LiveMarkdownExample.vue';
import LiveStreamExample from './components/LiveStreamExample.vue';
import './custom.css';

const theme: Theme = {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('LiveMarkdownExample', LiveMarkdownExample);
    app.component('LiveStreamExample', LiveStreamExample);
  },
};

export default theme;
