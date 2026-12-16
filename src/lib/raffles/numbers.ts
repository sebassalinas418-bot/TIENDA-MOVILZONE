import { formatRaffleNumberLabel } from "@/types/raffle"

export function normalizeRaffleNumberInputs(
  numbers: string[],
  totalNumbers: number
): { labels: string[]; invalid: string[] } {
  const validSet = new Set<string>()
  for (let index = 0; index < totalNumbers; index += 1) {
    validSet.add(formatRaffleNumberLabel(index, totalNumbers))
  }

  const labels: string[] = []
  const invalid: string[] = []
  const seen = new Set<string>()

  for (const raw of numbers) {
    const trimmed = String(raw ?? "").trim()
    if (!trimmed) continue

    let label = trimmed
    if (/^\d+$/.test(trimmed)) {
      label = formatRaffleNumberLabel(Number(trimmed), totalNumbers)
    }

    if (!validSet.has(label)) {
      invalid.push(trimmed)
      continue
    }
    if (seen.has(label)) continue
    seen.add(label)
    labels.push(label)
  }

  return { labels, invalid }
}

export function whatsAppUrl(phone: string, message: string) {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return ""
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}