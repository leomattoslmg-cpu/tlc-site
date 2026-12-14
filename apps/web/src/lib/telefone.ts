/** "+5567999998888" ou "67999998888" -> "(67) 99999-8888". */
export function formatarTelefone(v: string | null | undefined) {
  let d = (v ?? '').replace(/\D/g, '');
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  d = d.slice(0, 11);
  return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4,5})(\d{4})$/, '$1-$2');
}
