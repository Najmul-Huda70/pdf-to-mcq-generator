// A split file such as part-0101-0200.pdf: its page 5 is page 105 of the book.
export function bookPage(book: string, number: number) {
  const part = book.match(/part-(\d+)-\d+/i);
  return part ? Number(part[1]) + number - 1 : number;
}
