# `@xchainjs/xchain-zcash`

# **ATTENTION: SUPPORT FOR T-ADDRESSES ONLY**

## Modules

- `client` - Custom client for communicating with Zcash using [BIP39](https://github.com/bitcoinjs/bip39) [zcash wallet js](https://gitlab.com/mayachain/chains/zcash/-/tree/main/js?ref_type=heads) and [WIF](https://github.com/bitcoinjs/wif)

## Installation

```
yarn add @xchainjs/xchain-zcash
```

Following peer dependencies have to be installed into your project. These are not included in `@xchainjs/xchain-doge`.

```
yarn add @xchainjs/xchain-client @xchainjs/xchain-crypto @xchainjs/xchain-util
```

## Service Providers

This package uses the following service providers:

| Function                    | Service     | Notes                                                                            |
| --------------------------- | ----------- | -------------------------------------------------------------------------------- |
| Balances                    | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |
| Transaction history         | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |
| Transaction details by hash | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |
| Transaction fees            | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |
| Transaction broadcast       | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |
| Explorer                    | Nownodes    | https://nownodes.gitbook.io/documentation/zec-zcash/blockbook                    |

Nownodes rate limits: https://nownodes.io/pricing

If Nownodes fails, balances, UTXOs, transaction history, transaction details and broadcast fall back to [ZecBlock](https://zecblock.com/docs). It needs no API key and is the only default provider for testnet. Its limits:

- Confirmed data only. Pending transactions are not included.
- 600 requests per minute, shared by all clients without a key.
- Reads and broadcast work from any origin, web pages included. A failed broadcast carries a `code`: HTTP 409 means the network already has the transaction, 400 that the node refused it, 502 that the outcome is unknown.
- The provider does not supply the consensus branch ID (the API has it, in `/v1/network/blockchain-info`). Without Nownodes or a Blockbook fallback, transactions are signed with the default branch ID of `@xchainjs/zcash-js`, and the network rejects them if that ID is out of date.
- The queried address or transaction is sent to ZecBlock. To avoid this, pass your own `dataProviders`.

## Overriding providers

You can specify own array of providers, whoch will be executed in array-order, to provide automated failover to the subsequent providers if calls to the first providers fail