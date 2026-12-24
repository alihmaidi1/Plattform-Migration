/** The name itself, or the name with the next number, such as `Get2`, when it is taken. */
export function findFreeName(name: string, isTaken: (name: string) => boolean): string {
  let free = name;
  for (let number = 2; isTaken(free); number += 1) free = `${name}${String(number)}`;
  return free;
}
