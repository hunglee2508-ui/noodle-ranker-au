import { WORDMARK_SVG } from '../wordmarkSvg';

// The hand-lettered Noodle Ranker logo, used in the header bars (the splash has its own copy in index.html).
export function Wordmark({ className = '' }: { className?: string }) {
  return <span className={`wordmark ${className}`.trim()} role="img" aria-label="Noodle Ranker" dangerouslySetInnerHTML={{ __html: WORDMARK_SVG }} />;
}
