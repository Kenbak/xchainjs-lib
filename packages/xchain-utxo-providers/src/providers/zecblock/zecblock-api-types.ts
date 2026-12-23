/** Successful responses are wrapped in `data`. Errors use a non-2xx status. */
export type ZecblockResponse<T> = {
  data: T
}

export type AddressUTXO = {
  txid: string
  vout: number
  valueZat: string // zatoshis
  height: number
  confirmations: number
  coinbase: boolean
}

export type AddressUTXOsPage = {
  totalCount: number
  totalValueZat: string // confirmed balance of the whole set, not of the page
  utxos: AddressUTXO[]
  pagination: {
    nextCursor: string | null
  }
}

export type AddressTxsPage = {
  transactions: { txid: string }[]
  pagination: {
    total: number
    nextCursor?: string | null
  }
}

export interface TxInput {
  address: string | null
  value: string // zatoshis
}

export interface TxOutput {
  address: string | null
  value: string // zatoshis
}

export interface Transaction {
  txid: string
  blockTime: string // unix seconds
  inputs: TxInput[]
  outputs: TxOutput[]
}

export type BroadcastDTO = {
  txid: string
}
