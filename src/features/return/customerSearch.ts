export type SearchableCustomer = { cliente_id: string; nome: string | null; codigo: string | null }
export type CustomerIndex<T extends SearchableCustomer> = { customer: T; haystack: string }[]

export const MAX_RESULTS = 50

// Sem acento e minúsculo: "Pão de Açúcar" casa com "pao de acucar".
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

// Feito uma vez por carteira: filtrar a cada tecla só compara texto pronto.
export function buildCustomerIndex<T extends SearchableCustomer>(customers: T[]): CustomerIndex<T> {
  return customers.map((customer) => ({ customer, haystack: normalize(`${customer.nome ?? ''} ${customer.codigo ?? ''}`) }))
}

// Todas as palavras da busca precisam aparecer, em qualquer ordem. Devolve só `limit` itens e o total que casou.
export function searchCustomers<T extends SearchableCustomer>(index: CustomerIndex<T>, query: string, limit = MAX_RESULTS) {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const items: T[] = []
  let total = 0
  for (const entry of index) {
    if (!words.every((word) => entry.haystack.includes(word))) continue
    total += 1
    if (items.length < limit) items.push(entry.customer)
  }
  return { items, total }
}
