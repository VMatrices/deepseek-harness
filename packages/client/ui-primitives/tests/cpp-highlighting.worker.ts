/** Source-mode highlighter fixture; the parent owns termination during synchronous regex matching. */
import { parentPort } from 'node:worker_threads'
import {
  highlightLines, highlightToHtml, StreamingHighlightSession, subscribeGrammarLoaded,
} from '../src/client/markdown/highlight.ts'
import { CPP_SOURCE } from './cpp-source.ts'

const ready = Promise.withResolvers<undefined>()
const dispose = subscribeGrammarLoaded(() => {
  if (highlightLines('int main() { return 0; }', 'cpp') !== undefined) ready.resolve(undefined)
})
try {
  if (highlightLines('int main() { return 0; }', 'cpp') === undefined) await ready.promise
} finally {
  dispose()
}
// The parent times matching separately from imports and grammar loading.
parentPort?.postMessage('loaded')
const lines = highlightLines(CPP_SOURCE, 'cpp')
const stream = new StreamingHighlightSession()
stream.update(CPP_SOURCE, 'cpp')
const streamed = stream.update(CPP_SOURCE, 'cpp')
parentPort?.postMessage({
  text: lines?.map(line => line.map(span => span.text).join('')).join('\n'),
  colored: lines?.map(line => line.flatMap(span =>
    span.style.color === 'var(--shiki-foreground)' ? [] : [`${span.text}:${String(span.style.color).replace('var(--shiki-token-', '').replace(')', '')}`])),
  streamingMatchesSettled: JSON.stringify(streamed) === JSON.stringify(new StreamingHighlightSession().update(CPP_SOURCE, 'cpp')),
  html: highlightToHtml(CPP_SOURCE, 'cpp'),
})
