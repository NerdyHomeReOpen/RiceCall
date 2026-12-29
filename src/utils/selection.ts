// The text that the user selected, as long as the selection began inside the element.
export function getSelectedText(element: HTMLElement | null): string {
  const selection = window.getSelection();
  return selection && element?.contains(selection.anchorNode) ? selection.toString() : '';
}
