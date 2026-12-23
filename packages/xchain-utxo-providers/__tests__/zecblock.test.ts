import { Asset, AssetType } from '@xchainjs/xchain-util'

import mock from '../__mocks__/axios-adapter'
import addressResponse from '../__mocks__/response/zecblock/address.json'
import tx50db391c from '../__mocks__/response/zecblock/tx-50db391c.json'
import tx601ead82 from '../__mocks__/response/zecblock/tx-601ead82.json'
import tx7ad5093f from '../__mocks__/response/zecblock/tx-7ad5093f.json'
import utxosEmpty from '../__mocks__/response/zecblock/utxos-empty.json'
import utxosPage1 from '../__mocks__/response/zecblock/utxos-page-1.json'
import utxosPage2 from '../__mocks__/response/zecblock/utxos-page-2.json'
import { ZecblockProvider } from '../src'

const baseUrl = 'https://api.zecblock.com/v1'
const AssetZEC: Asset = { chain: 'ZEC', symbol: 'ZEC', ticker: 'ZEC', type: AssetType.NATIVE }
const address = 't1aVCAJMxUNLNAJFPmbLfZWkPWopf8aMyu9'
const utxosUrl = `${baseUrl}/addresses/${address}/utxos`

describe('ZecblockProvider', () => {
  const provider = new ZecblockProvider(baseUrl, 'ZEC', AssetZEC, 8)

  afterEach(() => {
    mock.reset()
  })

  it('Should reject other chains', () => {
    expect(() => new ZecblockProvider(baseUrl, 'BTC', AssetZEC, 8)).toThrow('does not support chain')
  })

  it('Should follow every UTXO page', async () => {
    mock
      .onGet(utxosUrl, { params: { limit: 1000, cursor: undefined } })
      .reply(200, utxosPage1)
      .onGet(utxosUrl, { params: { limit: 1000, cursor: utxosPage1.data.pagination.nextCursor } })
      .reply(200, utxosPage2)

    const utxos = await provider.getConfirmedUnspentTxs(address)

    expect(utxos).toHaveLength(utxosPage1.data.totalCount)
    expect(utxos[0]).toEqual({
      hash: '16b8f52a5e25ba78751e9fdca7d9dca7ef4ee43c4af3b12ee6df8dd23c2a9065',
      index: 0,
      value: 134347,
    })
    expect(utxos.reduce((sum, { value }) => sum + value, 0)).toBe(535390)
  })

  it('Should reject instead of returning a partial UTXO set', async () => {
    mock.onGet(utxosUrl).replyOnce(200, utxosPage1).onGet(utxosUrl).replyOnce(503, { status: 503 })
    await expect(provider.getConfirmedUnspentTxs(address)).rejects.toThrow('503')
  })

  it('Should return confirmed UTXOs from getUnspentTxs', async () => {
    mock.onGet(utxosUrl).reply(200, utxosPage2)
    expect(await provider.getUnspentTxs(address)).toHaveLength(utxosPage2.data.utxos.length)
  })

  it('Should get the balance', async () => {
    mock.onGet(utxosUrl).reply(200, utxosPage1)
    const [{ amount, asset }] = await provider.getBalance(address)
    expect(amount.amount().toString()).toBe('535390')
    expect(amount.decimal).toBe(8)
    expect(asset).toEqual(AssetZEC)
  })

  it('Should get a zero balance and no UTXOs for an empty address', async () => {
    mock.onGet(utxosUrl).reply(200, utxosEmpty)
    expect((await provider.getBalance(address))[0].amount.amount().toString()).toBe('0')
    expect(await provider.getConfirmedUnspentTxs(address)).toEqual([])
  })

  it('Should reject instead of returning a zero balance on errors', async () => {
    mock.onGet(utxosUrl).replyOnce(503, { status: 503 })
    await expect(provider.getBalance(address)).rejects.toThrow('503')
    mock.onGet(utxosUrl).replyOnce(200, { data: {} })
    await expect(provider.getBalance(address)).rejects.toThrow('ZecBlock returned no balance')
  })

  it('Should get transaction data', async () => {
    mock.onGet(`${baseUrl}/transactions/${tx601ead82.data.txid}`).reply(200, tx601ead82)
    const tx = await provider.getTransactionData(tx601ead82.data.txid)
    expect(tx.hash).toBe(tx601ead82.data.txid)
    expect(tx.date.toISOString()).toBe('2025-04-08T17:20:05.000Z')
    expect(tx.from).toHaveLength(6)
    expect(tx.from[5].amount.amount().toString()).toBe('1031041542')
    expect(tx.to.map(({ to, amount }) => [to, amount.amount().toString()])).toEqual([
      ['t1eiZYPXWurGMxFwoTu62531s8fAiExFh88', '268682490'],
      ['t1Qfn52D2TGCAC75aBEKiWkozeJgaQsR638', '961303931'],
    ])
  })

  it('Should apply offset and limit to transactions', async () => {
    mock.onGet(`${baseUrl}/addresses/${addressResponse.data.address}`).reply(200, addressResponse)
    for (const tx of [tx50db391c, tx7ad5093f]) {
      mock.onGet(`${baseUrl}/transactions/${tx.data.txid}`).reply(200, tx)
    }
    const { total, txs } = await provider.getTransactions({
      address: addressResponse.data.address,
      offset: 1,
      limit: 2,
    })
    expect(total).toBe(12)
    expect(txs.map(({ hash }) => hash)).toEqual([tx50db391c.data.txid, tx7ad5093f.data.txid])
    // Address page, then only the two requested transactions
    expect(mock.history.get).toHaveLength(3)
  })

  it('Should reject unsupported history params', async () => {
    await expect(provider.getTransactions({ address, startTime: new Date() })).rejects.toThrow('startTime')
    await expect(provider.getTransactions({ address, limit: 101 })).rejects.toThrow('more than 100')
    await expect(provider.getTransactions({ address, offset: 1000 })).rejects.toThrow('last 1000')
  })

  it('Should broadcast a transaction', async () => {
    mock
      .onPost(`${baseUrl}/transactions/broadcast`, { rawTx: '0500' })
      .reply(200, { data: { success: true, txid: tx601ead82.data.txid } })
    expect(await provider.broadcastTx('0500')).toBe(tx601ead82.data.txid)
  })

  it('Should reject when the transaction is not accepted', async () => {
    mock.onPost(`${baseUrl}/transactions/broadcast`).replyOnce(400, { detail: 'Failed to broadcast transaction' })
    await expect(provider.broadcastTx('00')).rejects.toThrow('400')
    mock.onPost(`${baseUrl}/transactions/broadcast`).replyOnce(200, { data: {} })
    await expect(provider.broadcastTx('00')).rejects.toThrow('did not return a transaction hash')
  })

  it('Should not support fee rates', async () => {
    await expect(provider.getFeeRates()).rejects.toThrow('Zcash has flat fees')
  })
})
