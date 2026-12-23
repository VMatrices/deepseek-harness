/**
 * C++ source pinning the patched grammar's tokenization. Line 4 is the banner that
 * backtracked exponentially before the prefix patch: a `\n` escape followed by long
 * `*` runs inside a string literal. The remaining lines cover declaration rules that
 * carry the patched prefix.
 */
export const CPP_SOURCE = [
  '#include <cstdio>',
  '// The banner line below backtracks exponentially without the prefix patch.',
  'int main() {',
  '    printf("\\n\\n***********************UDP Packet*************************\\n");',
  '    return 0;',
  '}',
  'T operator+(const T& o) const;',
  'int* p = &x;',
  'const char* s = "abc";',
].join('\n')
