import { DatabaseSync } from 'node:sqlite'

export function openDatabase(filename) {
  return new DatabaseSync(filename)
}
