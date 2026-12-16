/** Uma célula de CSV: aspas quando preciso e proteção contra fórmulas (=, +, -, @) ao abrir no Excel. */
export function celula(v: unknown): string {
  let t = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@]/.test(t)) t = `'${t}`;
  return /[";\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** CSV com ";" e BOM, o formato que o Excel em português abre direto (e o Google Planilhas também lê). */
export function csv(cabecalho: string[], linhas: unknown[][]): string {
  return '﻿' + [cabecalho, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n') + '\r\n';
}
