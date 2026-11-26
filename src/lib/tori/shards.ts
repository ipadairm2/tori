// shared by scripts/pack-tori.ts and the loader: change it and re-run `bun run data:tori`
export const EXAMPLE_SHARDS = 32
export const exampleShard = (wordId: string) => String(Number(wordId) % EXAMPLE_SHARDS).padStart(2, '0')
