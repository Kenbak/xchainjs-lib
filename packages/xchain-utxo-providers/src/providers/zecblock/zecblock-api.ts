// https://api.zecblock.com/v1/openapi.json

import { TxHash } from '@xchainjs/xchain-client'
import { BaseAmount, baseAmount } from '@xchainjs/xchain-util'
import axios from 'axios'

import {
  AddressTxsPage,
  AddressUTXO,
  AddressUTXOsPage,
  BroadcastDTO,
  Transaction,
  ZecblockResponse,
} from './zecblock-api-types'

const MAX_UTXOS_PER_PAGE = 1000
const MAX_TXS_PER_PAGE = 100

const getUTXOsPage = async ({
  baseUrl,
  address,
  limit,
  cursor,
}: {
  baseUrl: string
  address: string
  limit: number
  cursor?: string
}): Promise<AddressUTXOsPage> => {
  const response = await axios.get<ZecblockResponse<AddressUTXOsPage>>(`${baseUrl}/addresses/${address}/utxos`, {
    params: { limit, cursor },
  })
  return response.data.data
}

/** Confirmed outputs only. A failed page rejects the whole call, so a partial set is never returned. */
export const getUTXOs = async ({ baseUrl, address }: { baseUrl: string; address: string }): Promise<AddressUTXO[]> => {
  const utxos: AddressUTXO[] = []
  let cursor: string | undefined
  do {
    const page = await getUTXOsPage({ baseUrl, address, limit: MAX_UTXOS_PER_PAGE, cursor })
    utxos.push(...page.utxos)
    cursor = page.pagination.nextCursor ?? undefined
  } while (cursor)
  return utxos
}

/** Confirmed balance. Read from the UTXO endpoint, so it always matches the set that can be spent. */
export const getBalance = async ({
  baseUrl,
  address,
  assetDecimals,
}: {
  baseUrl: string
  address: string
  assetDecimals: number
}): Promise<BaseAmount> => {
  const { totalValueZat } = await getUTXOsPage({ baseUrl, address, limit: 1 })
  // baseAmount(undefined) is 0, which would hide a malformed response
  if (!totalValueZat) throw Error(`ZecBlock returned no balance for ${address}`)
  return baseAmount(totalValueZat, assetDecimals)
}

export const getTx = async ({ baseUrl, hash }: { baseUrl: string; hash: TxHash }): Promise<Transaction> => {
  const response = await axios.get<ZecblockResponse<Transaction>>(`${baseUrl}/transactions/${hash}`)
  return response.data.data
}

/** Most recent first. The address history has no inputs or outputs, so each transaction is a separate request. */
export const getTxs = async ({
  baseUrl,
  address,
  offset,
  limit,
}: {
  baseUrl: string
  address: string
  offset: number
  limit: number
}): Promise<{ transactions: Transaction[]; total: number }> => {
  const hashes: TxHash[] = []
  const pageSize = Math.min(offset + limit, MAX_TXS_PER_PAGE)
  let total: number
  let page = 1
  let cursor: string | undefined
  do {
    const response = await axios.get<ZecblockResponse<AddressTxsPage>>(`${baseUrl}/addresses/${address}`, {
      params: { limit: pageSize, page, cursor },
    })
    const { transactions, pagination } = response.data.data
    hashes.push(...transactions.map(({ txid }) => txid))
    total = pagination.total
    cursor = pagination.nextCursor ?? undefined
    page++
  } while (cursor && hashes.length < offset + limit)

  const transactions: Transaction[] = []
  for (const hash of hashes.slice(offset, offset + limit)) {
    transactions.push(await getTx({ baseUrl, hash }))
  }
  return { transactions, total }
}

export const broadcastTx = async ({ baseUrl, txHex }: { baseUrl: string; txHex: string }): Promise<TxHash> => {
  const response = await axios.post<ZecblockResponse<BroadcastDTO>>(`${baseUrl}/transactions/broadcast`, {
    rawTx: txHex,
  })
  const { txid } = response.data.data
  if (!txid) throw Error('ZecBlock did not return a transaction hash')
  return txid
}
