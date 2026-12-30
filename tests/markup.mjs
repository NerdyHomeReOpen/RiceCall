// What is drawn, as text, so that two screens can be compared. The names that React makes up for elements differ from one to the next.
const withoutIds = (text) => text.replace(/[«:_]r[\w]*[»:_]/g, 'id');

export function markup(node) {
  if (node.nodeType !== 1) return node.nodeValue ?? '';

  const attributes = Object.entries(node.attributes)
    .map(([name, value]) => ` ${name}="${withoutIds(value)}"`)
    .sort()
    .join('');

  const content = node.childNodes.length ? node.childNodes.map(markup).join('') : (node.textContent ?? '');
  return `<${node.nodeName}${attributes}>${content}</${node.nodeName}>`;
}
