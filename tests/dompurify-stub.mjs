// DOMPurify needs a browser. This does what the tests need of it: only what is allowed stays, and the text is written anew.
import { parseFragment, serialize } from 'parse5';

// An attribute that holds one of these goes, even if it is allowed.
const DROPPED_VALUE_REGEX = /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i;

function sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, FORBID_TAGS = [] }) {
  const isAllowed = ({ name, value }) => (ALLOWED_ATTR.includes(name) || name.startsWith('data-')) && !DROPPED_VALUE_REGEX.test(value);

  const clean = (parent) => {
    parent.childNodes = parent.childNodes.flatMap((node) => {
      if (node.nodeName === '#text') return [node];
      if (!node.tagName || node.tagName === 'iframe') return [];
      clean(node);
      node.attrs = node.attrs.filter(isAllowed);
      return ALLOWED_TAGS.includes(node.tagName) && !FORBID_TAGS.includes(node.tagName) ? [node] : node.childNodes;
    });

    parent.childNodes.forEach((node) => (node.parentNode = parent));
    return parent;
  };

  return serialize(clean(parseFragment(html)));
}

export default { sanitize };
