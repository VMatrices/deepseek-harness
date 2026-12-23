/** C++ regex matching runs in a terminable source-mode worker, not on the test runner's event loop. */
import { Worker } from 'node:worker_threads'
import { expect, it } from 'vitest'
import { patchCppGrammar } from '../src/client/markdown/highlight.ts'
import { CPP_SOURCE } from './cpp-source.ts'

it('highlights a banner line whose star runs backtracked exponentially without blocking settled or streaming code', async () => {
  // The worker and highlight.ts use erasable syntax and only package-name imports, so Node loads them directly.
  const worker = new Worker(new URL('./cpp-highlighting.worker.ts', import.meta.url))
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await new Promise<unknown>((resolve, reject) => {
      const fail = (message: string): void => { reject(new Error(message)) }
      timer = setTimeout(() => { fail('C++ grammar did not load within 120 seconds') }, 120_000)
      worker.on('message', (reply: unknown) => {
        if (reply !== 'loaded') {
          resolve(reply)
          return
        }
        clearTimeout(timer)
        // Bound runaway synchronous matching once imports and grammar loading are done.
        timer = setTimeout(() => { fail('C++ highlighting did not complete within 10 seconds') }, 10_000)
      })
      worker.once('error', reject)
      worker.once('exit', (code) => { fail(`C++ highlighting worker exited before its reply: ${code}`) })
    })
    // The full text survives, so the banner line's tokens complete under the per-line budget.
    expect(result).toMatchObject({ text: CPP_SOURCE, streamingMatchesSettled: true })
    expect(result).toHaveProperty('html', expect.stringContaining('var(--shiki-'))
    // Stable lines pin their exact runs; the banner line's run grouping is timing-dependent,
    // so the text round-trip above is what covers it.
    expect(result).toHaveProperty('colored.0', ['#include:keyword', '<cstdio>:string-expression'])
    expect(result).toHaveProperty('colored.1', ['// The banner line below backtracks exponentially without the prefix patch.:comment'])
    expect(result).toHaveProperty('colored.2', ['int:keyword', 'main:function'])
    expect(result).toHaveProperty('colored.4', ['return:keyword', '0:constant'])
    expect(result).toHaveProperty('colored.5', [])
    expect(result).toHaveProperty('colored.6', ['T:function', 'operator:keyword', 'const:keyword', 'T:function', '&:keyword', 'const:keyword'])
    expect(result).toHaveProperty('colored.7', ['int*:keyword', '=:keyword', '&:keyword'])
    expect(result).toHaveProperty('colored.8', ['const:keyword', 'char*:keyword', '=:keyword', '"abc":string-expression'])
  } finally {
    clearTimeout(timer)
    await worker.terminate()
  }
}, 150_000)

it('patches exactly the vendored prefix tail and rejects a grammar without it', async () => {
  const { default: grammars } = await import('@shikijs/langs/cpp')
  const oldTail = '|\\s++|(?<=\\W)|(?=\\W)|^|\\n?$|\\A|\\Z'
  const newTail = '|\\s++|(?!(?<=\\w)(?=\\w))|\\n?$'
  // Count occurrences inside the JSON-serialized module, where every backslash is doubled.
  const countTail = (modules: typeof grammars, tail: string): number => {
    const escaped = tail.split('\\').join('\\\\')
    return JSON.stringify(modules).split(escaped).length - 1
  }
  const before = countTail(grammars, oldTail)
  expect(before).toBeGreaterThan(0)
  const patched = patchCppGrammar(grammars)
  expect(countTail(grammars, oldTail)).toBe(before) // the input module is untouched
  expect(countTail(patched, oldTail)).toBe(0)
  expect(countTail(patched, newTail)).toBe(before)
  const synthetic = [{ name: 'cpp-x', scopeName: 'source.cpp.x', patterns: [{ match: `int${oldTail}foo` }], repository: {} }]
  const patchedSynthetic = patchCppGrammar(synthetic)[0]
  expect(patchedSynthetic?.patterns[0]?.match).toBe(`int${newTail}foo`)
  expect(() => patchCppGrammar([{ name: 'cpp-empty', scopeName: 'source.cpp.empty', patterns: [], repository: {} }]))
    .toThrow('found 0')
})
