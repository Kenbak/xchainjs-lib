import { FeeRates, TxHash, TxHistoryParams, TxType } from '@xchainjs/xchain-client'
import { Address, Asset, Chain, assetToString, baseAmount } from '@xchainjs/xchain-util'

import { Balance, Tx, TxsPage, UTXO, UtxoOnlineDataProvider } from '../../types'

import * as zecblock from './zecblock-api'
import { Transaction } from './zecblock-api-types'

/**
 * Keyless Zcash provider. It reports confirmed data only: pending transactions are not
 * included in balances, UTXOs or history, and an output already spent by a pending
 * transaction is still listed until that transaction is mined.
 */
export class ZecblockProvider implements UtxoOnlineDataProvider {
  private baseUrl: string
  private asset: Asset
  private assetDecimals: number

  constructor(baseUrl = 'https://api.zecblock.com/v1', chain: Chain, asset: Asset, assetDecimals: number) {
    this.baseUrl = baseUrl
    this.asset = asset
    this.assetDecimals = assetDecimals
    if (chain !== 'ZEC' || asset.chain !== 'ZEC') {
      throw Error(`ZecBlock provider does not support chain or asset ${chain} ${assetToString(asset)}`)
    }
  }

  /** HTTP 409 means the network already has the transaction, 502 that the outcome is unknown. */
  async broadcastTx(txHex: string): Promise<TxHash> {
    return await zecblock.broadcastTx({ baseUrl: this.baseUrl, txHex })
  }

  async getConfirmedUnspentTxs(address: Address): Promise<UTXO[]> {
    const utxos = await zecblock.getUTXOs({ baseUrl: this.baseUrl, address })
    return utxos.map(({ txid, vout, valueZat }) => ({
      hash: txid,
      index: vout,
      value: Number(valueZat), // exact: the ZEC supply cap in zatoshis is below Number.MAX_SAFE_INTEGER
    }))
  }

  /** Same as {@link getConfirmedUnspentTxs}: unconfirmed outputs are not available. */
  async getUnspentTxs(address: Address): Promise<UTXO[]> {
    return await this.getConfirmedUnspentTxs(address)
  }

  /** Always the confirmed balance: `confirmedOnly = false` has no effect. */
  async getBalance(address: Address, _confirmedOnly?: boolean): Promise<Balance[]> {
    const amount = await zecblock.getBalance({
      baseUrl: this.baseUrl,
      address,
      assetDecimals: this.assetDecimals,
    })
    return [{ amount, asset: this.asset }]
  }

  async getTransactions(params: TxHistoryParams): Promise<TxsPage> {
    if (params.startTime) throw Error('startTime not supported on ZecBlock provider')

    const offset = params.offset ?? 0
    const limit = params.limit || 10
    if (offset < 0 || limit < 0) throw Error('offset and limit must be equal or greater than 0')
    if (limit > 100) throw Error('cannot fetch more than 100 txs at once') // one request per transaction
    if (offset + limit > 1000) throw Error('cannot fetch more than last 1000 txs')

    const { transactions, total } = await zecblock.getTxs({
      baseUrl: this.baseUrl,
      address: params.address,
      offset,
      limit,
    })
    return { total, txs: transactions.map((tx) => this.mapTransactionToTx(tx)) }
  }

  async getTransactionData(txId: string): Promise<Tx> {
    const rawTx = await zecblock.getTx({ baseUrl: this.baseUrl, hash: txId })
    return this.mapTransactionToTx(rawTx)
  }

  async getFeeRates(): Promise<FeeRates> {
    throw Error('Zcash has flat fees. Fee rates not apply')
  }

  private mapTransactionToTx(rawTx: Transaction): Tx {
    return {
      asset: this.asset,
      from: rawTx.inputs.flatMap(({ address, value }) =>
        address ? [{ from: address, amount: baseAmount(value, this.assetDecimals) }] : [],
      ),
      // OP_RETURN outputs have no address
      to: rawTx.outputs.flatMap(({ address, value }) =>
        address ? [{ to: address, amount: baseAmount(value, this.assetDecimals) }] : [],
      ),
      date: new Date(Number(rawTx.blockTime) * 1000),
      type: TxType.Transfer,
      hash: rawTx.txid,
    }
  }
}
