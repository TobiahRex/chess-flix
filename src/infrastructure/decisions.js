const prefix = 'chess-flix.decision.v1.';

export function saveDecision(record) {
  localStorage.setItem(prefix + record.id, JSON.stringify(record));
}

export function readDecisions() {
  const records = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key?.startsWith(prefix)) {
      try {
        const item = JSON.parse(localStorage.getItem(key));
        if (
          item &&
          typeof item.title === 'string' &&
          typeof item.start === 'string' &&
          item.moves?.length === 2 &&
          item.moves.every(
            (line) =>
              Array.isArray(line) && line.length && line.every((move) => typeof move === 'string'),
          )
        )
          records.push(item);
      } catch {
        /* Other saved decisions are independently readable. */
      }
    }
  }
  return records;
}
