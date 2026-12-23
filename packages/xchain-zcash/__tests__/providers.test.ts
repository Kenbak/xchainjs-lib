import { Network } from '@xchainjs/xchain-client'

import mock from '../__mocks__/axios-adapter'
import { Client, defaultZECParams } from '../src'

const address = 't1eiZYPXWurGMxFwoTu62531s8fAiExFh88'
const nownodesUrl = /zecbook\.nownodes\.io/
const zecblockUtxosUrl = `https://api.zecblock.com/v1/addresses/${address}/utxos`
const zecblockUtxos = {
  data: {
    totalCount: 1,
    totalValueZat: '100000',
    utxos: [
      {
        txid: 'becc3ec8a5955d551bf708348f346750d5871037ea1825a5e34ecf992db3794d',
        vout: 0,
        valueZat: '100000',
        height: 3593569,
        confirmations: 112449,
        coinbase: false,
      },
    ],
    pagination: { nextCursor: null },
  },
}

describe('Zcash default data providers', () => {
  const client = new Client(defaultZECParams)

  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    mock.reset()
    jest.restoreAllMocks()
  })

  it('Should not call ZecBlock while nownodes works', async () => {
    mock.onGet(nownodesUrl).reply(200, [])
    expect(await client.getUTXOs(address)).toEqual([])
    expect(mock.history.get).toHaveLength(1)
  })

  it('Should fall back to ZecBlock when nownodes fails', async () => {
    mock.onGet(nownodesUrl).reply(502).onGet(zecblockUtxosUrl).reply(200, zecblockUtxos)
    expect((await client.getBalance(address))[0].amount.amount().toString()).toBe('100000')
    expect(await client.getUTXOs(address)).toEqual([
      { hash: zecblockUtxos.data.utxos[0].txid, index: 0, value: 100000 },
    ])
  })

  it('Should reject when every provider fails', async () => {
    mock.onAny().reply(503)
    await expect(client.getBalance(address)).rejects.toThrow('no provider able to get balance')
    await expect(client.getUTXOs(address)).rejects.toThrow('no provider able to GetUnspentTxs')
    await expect(client.broadcastTx('00')).rejects.toThrow('no provider able to BroadcastTx')
  })

  it('Should use the testnet API on testnet', async () => {
    const testnetAddress = 'tmMcwv95YkdpA2haVUCt1eGzex54eh2i7DR'
    mock
      .onGet(`https://api.testnet.zecblock.com/v1/addresses/${testnetAddress}/utxos`)
      .reply(200, { data: { totalCount: 0, totalValueZat: '0', utxos: [], pagination: { nextCursor: null } } })
    const testnetClient = new Client({ ...defaultZECParams, network: Network.Testnet })
    expect((await testnetClient.getBalance(testnetAddress))[0].amount.amount().toString()).toBe('0')
  })
})
