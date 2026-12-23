import { AssetZEC, ZECChain } from '@xchainjs/xchain-zcash/src'
import { ZecblockProvider } from '../src/providers'

const zecblockProvider = new ZecblockProvider('https://api.zecblock.com/v1', ZECChain, AssetZEC, 8)
const address = 't1aVCAJMxUNLNAJFPmbLfZWkPWopf8aMyu9'

describe('zecblock api tests', () => {
  it('Should fetch a balance equal to the sum of the UTXOs', async () => {
    const [{ amount }] = await zecblockProvider.getBalance(address)
    const utxos = await zecblockProvider.getConfirmedUnspentTxs(address)
    expect(utxos.length).toBeGreaterThan(0)
    expect(utxos.reduce((sum, { value }) => sum + value, 0)).toBe(amount.amount().toNumber())
  })
  it('Should getTransactions for an address', async () => {
    const { total, txs } = await zecblockProvider.getTransactions({ address, offset: 1, limit: 2 })
    expect(total).toBeGreaterThan(2)
    expect(txs.length).toBe(2)
  })
  it('Should getTransactionData', async () => {
    const hash = '601ead82c513ec0b0e125f86ec5ff50d115a0525786e5d10de38a9c95f61b789'
    const tx = await zecblockProvider.getTransactionData(hash)
    expect(tx.hash).toBe(hash)
    expect(tx.from.length).toBe(6)
    expect(tx.to.length).toBe(2)
  })
  it('Should reject an invalid address', async () => {
    await expect(zecblockProvider.getConfirmedUnspentTxs('t1invalid')).rejects.toThrow()
    await expect(zecblockProvider.getBalance('t1invalid')).rejects.toThrow()
  })
  it('Should reject a malformed transaction', async () => {
    await expect(zecblockProvider.broadcastTx('00')).rejects.toThrow()
  })
})
