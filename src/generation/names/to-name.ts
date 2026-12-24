/** Turns text into part of a C# name, such as `order-items` into `OrderItems`. */
export function toName(text: string): string {
  return text
    .split(/[^A-Za-z0-9]+/)
    .map((piece) => piece.charAt(0).toUpperCase() + piece.slice(1))
    .join("");
}

/** Takes the number away that the model puts behind a repeated name, as in `error#2`. */
export function removeNumber(name: string): string {
  return name.replace(/#\d+$/, "");
}

/** Puts a word in front of a name that is empty or starts with a digit, which C# does not allow. */
export function startWithLetter(name: string, word: string): string {
  return /^[A-Za-z]/.test(name) ? name : word + name;
}
