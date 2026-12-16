// Names and notes can come from public forms, so anything a spreadsheet would run as a formula is defused.
const cell = (value) => {
  const text = String(value ?? '')
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`
}

export const toCsv = (rows) => rows.map((row) => row.map(cell).join(',')).join('\n')

export function download(name, rows) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv' }))
  link.download = `${name}-${new Date().toLocaleDateString('en-CA')}.csv`
  link.click()
  URL.revokeObjectURL(link.href)
}
