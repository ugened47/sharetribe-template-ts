import { createElement, Fragment, ReactNode } from 'react';
// cjs module
import { default as unified } from 'unified';
import remarkParse from 'remark-parse';
import remark2rehype from 'remark-rehype';
// If you need to support HTML tags, remember to sanitize the output
// https://github.com/remarkjs/remark-rehype#example-supporting-html-in-markdown-properly
import rehypeSanitize from 'rehype-sanitize';
import rehypeReact from 'rehype-react';

interface ComponentsMap {
  [key: string]: React.ComponentType<any>;
}

const processor = (components: ComponentsMap = {}) => {
  return unified()
    .use(remarkParse)
    .use(remark2rehype)
    .use(rehypeSanitize)
    .use(rehypeReact, {
      createElement,
      Fragment,
      components: components as Record<string, React.ComponentType<any>>,
    } as any);
};

const renderMarkdown = (markdownText: string, components: ComponentsMap = {}): ReactNode => {
  return processor(components).processSync(markdownText).result as ReactNode;
};

export default renderMarkdown;
