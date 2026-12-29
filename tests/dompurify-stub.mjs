// DOMPurify needs a browser. This does what the tests need of it: only what is allowed stays, and the text is written anew.
import { parseFragment, serialize } from 'parse5';

// An attribute that holds one of these goes, even if it is allowed.
const DROPPED_VALUE_REGEX = /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i;

// A value has to look like an address that is allowed or like no address at all, unless its attribute is known to hold something else.
const ADDRESS_REGEX = /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i;

const NO_ADDRESS = ['alt', 'class', 'id', 'style', 'title'];

function sanitize(html, { ALLOWED_TAGS, ALLOWED_ATTR, FORBID_TAGS = [], ALLOW_DATA_ATTR = true, ALLOW_ARIA_ATTR = true, ADD_URI_SAFE_ATTR = [] }) {
  const isAllowedName = (name) => (ALLOW_DATA_ATTR && name.startsWith('data-')) || (ALLOW_ARIA_ATTR && name.startsWith('aria-'));
  const isAllowedValue = (name, value) => value === '' || [...NO_ADDRESS, ...ADD_URI_SAFE_ATTR].includes(name) || ADDRESS_REGEX.test(value.replace(/\s/g, ''));
  const isAllowed = ({ name, value }) => (isAllowedName(name) || (ALLOWED_ATTR.includes(name) && isAllowedValue(name, value))) && !DROPPED_VALUE_REGEX.test(value);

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
