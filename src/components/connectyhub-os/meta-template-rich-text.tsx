import { Fragment, type ReactNode } from "react";
import styles from "./meta-template-studio.module.css";

function inline(text: string, depth = 0): ReactNode {
  if (depth > 4) return text;
  return text.split(/(`[^`\n]+`|\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|\{\{[^}]+\}\})/g).map((part, i) => {
    if (/^`[^`\n]+`$/.test(part)) return <code className={styles.inlineCode} key={i}>{part.slice(1, -1)}</code>;
    if (/^\*[^*\n]+\*$/.test(part)) return <strong key={i}>{inline(part.slice(1, -1), depth + 1)}</strong>;
    if (/^_[^_\n]+_$/.test(part)) return <em key={i}>{inline(part.slice(1, -1), depth + 1)}</em>;
    if (/^~[^~\n]+~$/.test(part)) return <s key={i}>{inline(part.slice(1, -1), depth + 1)}</s>;
    if (/^\{\{[^}]+\}\}$/.test(part)) return <mark key={i}>{part}</mark>;
    return part;
  });
}

function lines(text: string) {
  const source = text.split("\n"), nodes: ReactNode[] = [];
  for (let i = 0; i < source.length; i++) {
    const line = source[i], bullet = /^[-*] (.*)$/.exec(line), number = /^(\d+)\. (.*)$/.exec(line), quote = /^> (.*)$/.exec(line);
    if (bullet || number || quote) {
      const pattern = bullet ? /^[-*] (.*)$/ : number ? /^(\d+)\. (.*)$/ : /^> (.*)$/;
      const start = i, content: ReactNode[] = [];
      while (i < source.length) {
        const match = pattern.exec(source[i]); if (!match) break;
        content.push(quote ? <Fragment key={i}>{i > start && <br/>}{inline(match[1])}</Fragment> : <li key={i} value={number ? Number(match[1]) : undefined}>{inline(match[number ? 2 : 1])}</li>);
        i++;
      }
      nodes.push(bullet ? <ul className={styles.richList} key={start}>{content}</ul> : number ? <ol className={styles.richList} start={Number(number[1])} key={start}>{content}</ol> : <blockquote className={styles.richQuote} key={start}>{content}</blockquote>);
      i--;
    } else nodes.push(<Fragment key={i}>{inline(line)}{i < source.length - 1 && <br/>}</Fragment>);
  }
  return nodes;
}

/** Render WhatsApp syntax as React text, never HTML from a template or variable. */
export function TemplateRichText({text}: {text: string}) {
  return <>{text.split(/(```[\s\S]*?```)/g).map((part, index) => <Fragment key={index}>{part.startsWith("```") && part.endsWith("```") && part.length >= 6 ? <code className={styles.richMono}>{part.slice(3, -3)}</code> : lines(part)}</Fragment>)}</>;
}
