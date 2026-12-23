/** On a phone a focused field opens the keyboard over the text, so it is only done where there is a mouse. */
export const hasMouse = () => typeof window.matchMedia !== "function" || window.matchMedia("(pointer: fine)").matches;
