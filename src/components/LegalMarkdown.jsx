import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Link } from 'react-router-dom';

function LegalLink({ href = '', children, node: _node, ...props }) {
  if (href.startsWith('/') && !href.startsWith('//')) {
    return <Link to={href} {...props}>{children}</Link>;
  }
  if (/^https?:\/\//i.test(href)) {
    return <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{children}</a>;
  }
  return <a href={href} {...props}>{children}</a>;
}

const components = { a: LegalLink };

export default function LegalMarkdown({ children }) {
  return <ReactMarkdown components={components}>{children}</ReactMarkdown>;
}
